"""抽取边界注入：同步 override、真实 worker、冻结输入和失败保护。"""

from __future__ import annotations

import threading
from collections.abc import Callable, Iterator
from copy import deepcopy
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import pytest
from app.api.errors import install_error_handler
from app.api.v1.deps import rule_semantics
from app.api.v1.extraction import router
from app.core.db import Base, get_session
from app.core.error_codes import ErrorCode
from app.core.errors import KGError
from app.domain import extraction_task_service as tasks
from app.domain.extraction_service import get_current_graph, start_run
from app.domain.ontology_service import publish_ontology
from app.domain.status_service import _checksum
from app.models.data_access import Mapping
from app.models.domain import Ontology, OntologyRevision, OntologyRuleRef
from app.models.enums import ValidationState
from app.models.extraction import ExtractionRun, ExtractionTask, GraphRevision
from app.models.governance import Rule
from app.models.resource import ModelResource, ResourceRevision
from app.schemas.governance import RuleCreate
from app.semantics.ontology_documents import OntologyRdfMetadata, OntologyRdfResource
from app.semantics.rdflib_backend import RdflibBackend
from app.semantics.rdflib_documents import RdflibOntologyDocuments
from app.semantics.rules import OntologyRuleValidationResult
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import Engine, create_engine, select
from sqlalchemy.orm import Session, sessionmaker

from test_extraction_task_lifecycle import _wait_terminal
from test_extraction_tasks import _make_source, _setup

URL = "/api/v1/extraction"


class InjectedSemantics:
    def __init__(self) -> None:
        self.calls: list[dict[str, Any]] = []
        self.error: Exception | None = None
        self.state = ValidationState.PASS
        self.omit_results = False
        self.checkpoint: Callable[[], None] | None = None

    def inspect_examples(self, payload: RuleCreate) -> None:
        raise AssertionError("extraction must not inspect examples")

    def run_examples(self, payload: RuleCreate) -> tuple[dict, dict]:
        raise AssertionError("extraction must not run examples")

    def validate_ontology_auto_rules(
        self,
        *,
        metadata: OntologyRdfMetadata,
        snapshots: dict[int, OntologyRdfResource],
        rules: list[dict[str, Any]],
        instance_graph: str | dict[str, Any],
        revision: int,
        rdf_format: str = "turtle",
    ) -> list[OntologyRuleValidationResult]:
        self.calls.append(
            deepcopy(
                {
                    "metadata": metadata.model_dump(mode="json"),
                    "snapshots": {
                        str(rid): value.model_dump(mode="json")
                        for rid, value in snapshots.items()
                    },
                    "rules": rules,
                    "instance_graph": instance_graph,
                    "revision": revision,
                }
            )
        )
        if self.checkpoint:
            self.checkpoint()
        if self.error:
            raise self.error
        if self.omit_results:
            return []
        return [
            OntologyRuleValidationResult(
                identifier=rule["identifier"],
                language=rule["language"],
                state=self.state,
                reason="injected_unavailable"
                if self.state == ValidationState.NOT_RUN
                else None,
                detail={"engine": "injected"},
            )
            for rule in rules
        ]


@dataclass
class Harness:
    application: FastAPI
    client: TestClient
    engine: Engine
    sessions: sessionmaker[Session]
    semantics: InjectedSemantics
    request: dict[str, Any]
    frozen: dict[str, Any]
    ontology_id: int
    rule_id: int


@pytest.fixture()
def h(tmp_path: Path) -> Iterator[Harness]:
    engine = create_engine(
        f"sqlite:///{tmp_path}/meta.sqlite", connect_args={"check_same_thread": False}
    )
    Base.metadata.create_all(engine)
    sessions = sessionmaker(engine, expire_on_commit=False)
    source = str(tmp_path / "source.sqlite")
    _make_source(source)
    with sessions() as session:
        revision, ds = _setup(session, source)
        mapping = session.get(Mapping, revision.mapping_id)
        assert mapping is not None
        onto = session.get(Ontology, mapping.ontology_id)
        assert onto is not None
        target = "https://example.org/ot#DeltaItem"
        expression = (
            "@prefix sh: <http://www.w3.org/ns/shacl#> . "
            f"[] a sh:NodeShape; sh:targetClass <{target}>; "
            f"sh:property [ sh:path <{target}/name>; sh:minCount 2 ] ."
        )
        rule = Rule(
            identifier="INJECTED-SHACL",
            name_i18n={"zh-CN": "注入规则", "en-US": "Injected rule"},
            category="test",
            source_kind="ENTERPRISE",
            source_reference="EXAMPLE-01",
            target_iri=target,
            severity="VIOLATION",
            language="SHACL",
            expression=expression,
            execution="AUTO",
            positive_example=(
                f'<{target}/valid> a <{target}>; <{target}/name> "A", "B" .'
            ),
            negative_example=f'<{target}/invalid> a <{target}>; <{target}/name> "A" .',
            revision=1,
        )
        session.add(rule)
        session.flush()
        session.add(
            OntologyRuleRef(ontology_id=onto.id, rule_id=rule.id, pinned_revision=1)
        )
        revision.onto_version = publish_ontology(
            session, onto, documents=RdflibOntologyDocuments(), backend=RdflibBackend()
        )
        session.commit()
        frozen = session.scalar(
            select(OntologyRevision).where(
                OntologyRevision.ontology_id == onto.id,
                OntologyRevision.revision == revision.onto_version,
            )
        )
        assert frozen is not None
        expected = {
            "metadata": OntologyRdfMetadata.model_validate(
                frozen.metadata_snapshot
            ).model_dump(mode="json"),
            "snapshots": {
                rid: OntologyRdfResource.model_validate(
                    session.scalar(
                        select(ResourceRevision).where(
                            ResourceRevision.resource_id == int(rid),
                            ResourceRevision.revision == pin,
                        )
                    ).payload
                ).model_dump(mode="json")
                for rid, pin in frozen.resource_versions.items()
            },
            "rules": [deepcopy(frozen.rules[0]["snapshot"])],
            "revision": frozen.revision,
        }
        request = {
            "mapping_revision_id": revision.id,
            "datasource_id": ds.id,
            "namespace": "https://example.org/ot#",
        }
        ontology_id, rule_id = onto.id, rule.id
    application = FastAPI()
    application.include_router(router, prefix="/api/v1")
    install_error_handler(application)

    def session_owner() -> Iterator[Session]:
        with sessions() as session:
            yield session

    semantics = InjectedSemantics()
    application.dependency_overrides[get_session] = session_owner
    application.dependency_overrides[rule_semantics] = lambda: semantics
    try:
        with TestClient(application) as client:
            yield Harness(
                application,
                client,
                engine,
                sessions,
                semantics,
                request,
                expected,
                ontology_id,
                rule_id,
            )
    finally:
        tasks.stop_engine(engine)
        engine.dispose()


def _advance_live_inputs(h: Harness) -> None:
    with h.sessions.begin() as session:
        onto = session.get(Ontology, h.ontology_id)
        rule = session.get(Rule, h.rule_id)
        assert onto is not None and rule is not None
        onto.name = "LiveOntology"
        rule.revision, rule.execution, rule.expression = (
            2,
            "MANUAL",
            "invalid live rule",
        )
        for resource in session.scalars(select(ModelResource)):
            old = session.scalar(
                select(ResourceRevision).where(
                    ResourceRevision.resource_id == resource.id,
                    ResourceRevision.revision == resource.current_revision,
                )
            )
            assert old is not None
            resource.current_revision += 1
            resource.label_i18n = {"en-US": "Live resource"}
            payload = {**old.payload, "label_i18n": resource.label_i18n}
            session.add(
                ResourceRevision(
                    resource_id=resource.id,
                    revision=resource.current_revision,
                    payload=payload,
                    checksum=_checksum(payload),
                )
            )

        previous = session.scalar(
            select(OntologyRevision).where(
                OntologyRevision.ontology_id == onto.id,
                OntologyRevision.revision == onto.current_revision,
            )
        )
        assert previous is not None
        onto.current_revision += 1
        session.add(
            OntologyRevision(
                ontology_id=onto.id,
                revision=onto.current_revision,
                ref_domains=previous.ref_domains,
                ref_types=previous.ref_types,
                resource_versions={
                    rid: pin + 1 for rid, pin in previous.resource_versions.items()
                },
                metadata_snapshot={**previous.metadata_snapshot, "name": onto.name},
                rules=[],
            )
        )


def _assert_frozen_call(h: Harness, index: int = 0) -> None:
    call = h.semantics.calls[index]
    assert {key: call[key] for key in h.frozen} == h.frozen
    assert len(call["instance_graph"]["entities"]) == 1
    entity = call["instance_graph"]["entities"][0]
    assert entity["type_iri"] == h.request["namespace"] + "DeltaItem"
    assert entity["attrs"]["name"] == "甲"
    assert all(
        t["predicate"] != "_entity_attrs" for t in call["instance_graph"]["triples"]
    )


def test_sync_depends_override_receives_frozen_inputs_and_candidate(h: Harness) -> None:
    _advance_live_inputs(h)
    response = h.client.post(f"{URL}/runs", json=h.request)
    assert response.status_code == 201, response.text
    run = response.json()["run"]
    assert run["status"] == "SUCCESS"
    assert run["counts"]["rule_results"][0]["detail"] == {"engine": "injected"}
    assert run["counts"]["rule_results"][0]["state"] == "PASS"
    assert len(h.semantics.calls) == 1
    _assert_frozen_call(h)


@pytest.mark.parametrize("startup", [False, True])
def test_worker_uses_injected_engine_capability_with_lazy_or_explicit_start(
    h: Harness, startup: bool
) -> None:
    _advance_live_inputs(h)
    if startup:
        tasks.start_engine(h.engine, semantics=h.semantics)
    response = h.client.post(f"{URL}/tasks", json=h.request)
    assert response.status_code == 202, response.text
    task_id = response.json()["id"]
    assert tasks._runtimes[h.engine].semantics is h.semantics
    assert _wait_terminal(h.engine, task_id) == "SUCCESS"
    assert len(h.semantics.calls) == 1
    _assert_frozen_call(h)
    with h.sessions() as session:
        task = session.get(ExtractionTask, task_id)
        assert task is not None and task.run_id is not None
        run = session.get(ExtractionRun, task.run_id)
        assert run is not None
        assert run.counts["rule_results"][0]["detail"] == {"engine": "injected"}
        assert get_current_graph(session).run_id == run.id


def test_engine_keeps_first_injection_during_work_and_changes_only_after_stop(
    h: Harness,
) -> None:
    reached, release = threading.Event(), threading.Event()

    def checkpoint() -> None:
        reached.set()
        assert release.wait(10)

    h.semantics.checkpoint = checkpoint
    response = h.client.post(f"{URL}/tasks", json=h.request)
    assert response.status_code == 202, response.text
    first_id = response.json()["id"]
    replacement = InjectedSemantics()
    try:
        assert reached.wait(10)
        runtime = tasks._runtimes[h.engine]
        tasks.start_engine(h.engine, semantics=replacement)
        assert tasks._runtimes[h.engine] is runtime
        assert runtime.semantics is h.semantics
    finally:
        release.set()
    assert _wait_terminal(h.engine, first_id) == "SUCCESS"
    h.semantics.checkpoint = None
    h.application.dependency_overrides[rule_semantics] = lambda: replacement
    second = h.client.post(f"{URL}/tasks", json=h.request)
    assert second.status_code == 202, second.text
    assert _wait_terminal(h.engine, second.json()["id"]) == "SUCCESS"
    assert len(h.semantics.calls) == 2 and replacement.calls == []
    tasks.stop_engine(h.engine)
    tasks.start_engine(h.engine, semantics=replacement)
    third = h.client.post(f"{URL}/tasks", json=h.request)
    assert third.status_code == 202, third.text
    assert _wait_terminal(h.engine, third.json()["id"]) == "SUCCESS"
    assert len(replacement.calls) == 1


@pytest.mark.parametrize("mode", ["sync", "worker"])
@pytest.mark.parametrize(
    "unavailable", ["metadata", "frozen_rule", "error", "missing_result", "not_run"]
)
def test_unavailable_semantics_stays_not_run(
    h: Harness, mode: str, unavailable: str
) -> None:
    if unavailable in {"metadata", "frozen_rule"}:
        with h.sessions.begin() as session:
            frozen = session.scalar(
                select(OntologyRevision).where(
                    OntologyRevision.ontology_id == h.ontology_id,
                    OntologyRevision.revision == h.frozen["revision"],
                )
            )
            assert frozen is not None
            if unavailable == "metadata":
                frozen.metadata_snapshot = {}
            else:
                frozen.rules = [
                    {
                        key: value
                        for key, value in frozen.rules[0].items()
                        if key != "snapshot"
                    }
                ]
    elif unavailable == "error":
        h.semantics.error = KGError(
            ErrorCode.VALIDATION_VIOLATION, {"reason": "injected_unavailable"}
        )
    elif unavailable == "missing_result":
        h.semantics.omit_results = True
    else:
        h.semantics.state = ValidationState.NOT_RUN
    if mode == "sync":
        response = h.client.post(f"{URL}/runs", json=h.request)
        assert response.status_code == 201, response.text
        result = response.json()["run"]["counts"]["rule_results"][0]
    else:
        response = h.client.post(f"{URL}/tasks", json=h.request)
        assert response.status_code == 202, response.text
        task_id = response.json()["id"]
        assert _wait_terminal(h.engine, task_id) == "SUCCESS"
        with h.sessions() as session:
            task = session.get(ExtractionTask, task_id)
            assert task is not None
            run = session.get(ExtractionRun, task.run_id)
            assert run is not None
            result = run.counts["rule_results"][0]
    assert result["state"] == "NOT_RUN" and result["hits"] == 0
    expected_reason = {
        "metadata": "invalid_semantic_snapshot",
        "frozen_rule": "rule_snapshot_unavailable",
        "error": "injected_unavailable",
        "missing_result": "semantic_result_unavailable",
        "not_run": "injected_unavailable",
    }[unavailable]
    assert result["reason"] == expected_reason
    assert len(h.semantics.calls) == (
        0 if unavailable in {"metadata", "frozen_rule"} else 1
    )


@pytest.mark.parametrize("mode", ["sync", "worker"])
def test_default_boundary_semantics_executes_without_override(
    h: Harness, mode: str
) -> None:
    h.application.dependency_overrides.pop(rule_semantics)
    if mode == "sync":
        response = h.client.post(f"{URL}/runs", json=h.request)
        assert response.status_code == 201, response.text
        run = response.json()["run"]
        state, results = run["status"], run["counts"]["rule_results"]
    else:
        response = h.client.post(f"{URL}/tasks", json=h.request)
        assert response.status_code == 202, response.text
        task_id = response.json()["id"]
        state = _wait_terminal(h.engine, task_id)
        with h.sessions() as session:
            task = session.get(ExtractionTask, task_id)
            assert task is not None and task.run_id is not None
            stored = session.get(ExtractionRun, task.run_id)
            assert stored is not None
            results = stored.counts["rule_results"]
    assert state == "PARTIAL"
    assert results[0]["state"] == "VIOLATION" and results[0]["hits"] > 0
    assert h.semantics.calls == []


@pytest.mark.parametrize("mode", ["sync", "worker"])
def test_semantic_execution_failure_preserves_previous_current_graph(
    h: Harness, mode: str
) -> None:
    with h.sessions.begin() as session:
        baseline = start_run(session, **h.request, semantics=h.semantics)
        graph_id = get_current_graph(session).id
        baseline_id = baseline.id
    h.semantics.error = RuntimeError("injected engine failed")
    if mode == "sync":
        response = h.client.post(f"{URL}/runs", json=h.request)
        assert response.status_code == 503, response.text
        assert response.json()["code"] == ErrorCode.SOURCE_UNREACHABLE.value
    else:
        response = h.client.post(f"{URL}/tasks", json=h.request)
        assert response.status_code == 202, response.text
        task_id = response.json()["id"]
        assert _wait_terminal(h.engine, task_id) == "FAILED"
        with h.sessions() as session:
            task = session.get(ExtractionTask, task_id)
            assert task is not None and task.run_id != baseline_id
            assert task.error == "source_execution_failed" and task.watermark is None
            run = session.get(ExtractionRun, task.run_id)
            assert run is not None and run.status == "FAILED"
    with h.sessions() as session:
        assert get_current_graph(session).id == graph_id
        assert session.scalars(
            select(GraphRevision.id).where(GraphRevision.publishable.is_(True))
        ).all() == [graph_id]
