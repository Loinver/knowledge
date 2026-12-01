"""规则能力的真实 HTTP 注入、写入失败保护与冻结试跑边界。"""

from __future__ import annotations

import hashlib
import inspect
import json
import subprocess
import sys
from collections.abc import Callable, Iterator
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any

import pytest
from app.api.errors import install_error_handler
from app.api.v1.deps import authorize_business_request, rule_semantics
from app.api.v1.governance import router
from app.core.db import Base, get_session
from app.core.error_codes import ErrorCode
from app.core.errors import KGError
from app.domain import rule_service
from app.domain.iri_service import register_namespace
from app.domain.status_service import publish_resource
from app.domain.type_service import create_entity_type
from app.models.account import AuthToken, User
from app.models.domain import Ontology, OntologyRevision, OntologyRuleRef
from app.models.enums import AuthTokenKind, ResourceStatus, UserRole, ValidationState
from app.models.governance import Rule
from app.schemas.governance import RuleCreate
from app.schemas.type import EntityTypeCreate
from app.semantics.ontology_documents import OntologyRdfMetadata, OntologyRdfResource
from app.semantics.rules import OntologyRuleValidationResult
from fastapi import Depends, FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session, sessionmaker

URL = "/api/v1/governance/rules"
NS = "https://example.org/injected#"


def payload(**overrides: Any) -> dict[str, Any]:
    return {
        "identifier": "InjectedRule",
        "name_i18n": {"zh-CN": "注入规则"},
        "category": "integrity",
        "source_kind": "ENTERPRISE",
        "source_reference": "EXAMPLE-01",
        "target_iri": NS + "Person",
        "severity": "VIOLATION",
        "language": "SHACL",
        "expression": f"<{NS}Shape> a <http://www.w3.org/ns/shacl#NodeShape> .",
        "execution": "AUTO",
        "positive_example": f"<{NS}alice> a <{NS}Person> .",
        "negative_example": f"<{NS}bob> a <{NS}Person> .",
        **overrides,
    }


class InjectedSemantics:
    def __init__(self) -> None:
        self.inspected: list[RuleCreate] = []
        self.runs: list[RuleCreate] = []
        self.validations: list[dict[str, Any]] = []
        self.inspect_error: KGError | None = None
        self.run_error: KGError | None = None
        self.after_run: Callable[[], None] | None = None
        self.after_validate: Callable[[], None] | None = None
        self.states = (ValidationState.PASS, ValidationState.VIOLATION)

    def inspect_examples(self, definition: RuleCreate) -> None:
        self.inspected.append(definition)
        if self.inspect_error:
            raise self.inspect_error

    def run_examples(
        self, definition: RuleCreate
    ) -> tuple[dict[str, Any], dict[str, Any]]:
        self.runs.append(definition)
        if self.run_error:
            raise self.run_error
        if self.after_run:
            self.after_run()
        return (
            {"state": "PASS", "conforms": True, "report_text": "injected positive"},
            {
                "state": "VIOLATION",
                "conforms": False,
                "report_text": "injected negative",
            },
        )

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
        self.validations.append(
            {
                "metadata": metadata.model_dump(mode="json"),
                "snapshots": {
                    str(key): value.model_dump(mode="json")
                    for key, value in snapshots.items()
                },
                "rules": rules,
                "instance_graph": instance_graph,
                "revision": revision,
                "rdf_format": rdf_format,
            }
        )
        if self.after_validate:
            self.after_validate()
        return [
            OntologyRuleValidationResult(
                rule_id=record["id"],
                identifier=record["identifier"],
                revision=record["revision"],
                language=record["language"],
                state=self.states[(len(self.validations) - 1) % 2],
                detail={"engine": "injected", "ontology_revision": revision},
            )
            for record in rules
        ]


@dataclass
class Harness:
    client: TestClient
    sessions: sessionmaker[Session]
    semantics: InjectedSemantics
    headers: dict[str, str]


@pytest.fixture()
def h(tmp_path: Path) -> Iterator[Harness]:
    engine = create_engine(
        f"sqlite:///{tmp_path}/injection.db", connect_args={"check_same_thread": False}
    )
    Base.metadata.create_all(engine)
    sessions = sessionmaker(engine, expire_on_commit=False)
    with sessions.begin() as session:
        for role in (UserRole.EDITOR, UserRole.VIEWER):
            user = User(
                username=role.value.lower(),
                email=f"{role.value.lower()}@example.org",
                password_hash="unused",
                role=role,
            )
            session.add(user)
            session.flush()
            session.add(
                AuthToken(
                    user_id=user.id,
                    token_hash=hashlib.sha256(role.value.encode()).hexdigest(),
                    kind=AuthTokenKind.ACCESS,
                    expires_at=datetime.now(UTC) + timedelta(hours=1),
                )
            )
    app = FastAPI()
    app.include_router(
        router, prefix="/api/v1", dependencies=[Depends(authorize_business_request)]
    )
    install_error_handler(app)

    def session_owner() -> Iterator[Session]:
        with sessions() as session:
            yield session

    semantics = InjectedSemantics()
    app.dependency_overrides[get_session] = session_owner
    app.dependency_overrides[rule_semantics] = lambda: semantics
    try:
        with TestClient(app) as client:
            yield Harness(
                client, sessions, semantics, {"Authorization": "Bearer EDITOR"}
            )
    finally:
        engine.dispose()


def create(h: Harness, **overrides: Any) -> dict[str, Any]:
    response = h.client.post(URL, json=payload(**overrides), headers=h.headers)
    assert response.status_code == 201, response.text
    return response.json()


def trial(h: Harness, rule: dict[str, Any], revision: int = 1) -> Any:
    return h.client.post(
        f"{URL}/{rule['id']}/test", headers={**h.headers, "If-Match": str(revision)}
    )


def seed_owl(h: Harness) -> tuple[dict[str, Any], OntologyRevision]:
    rule = create(h, language="OWL")
    with h.sessions.begin() as session:
        namespace = register_namespace(session, "injected", NS)
        resource = create_entity_type(
            session,
            EntityTypeCreate(
                name="Person", namespace_id=namespace.id, label_i18n={"zh-CN": "冻结"}
            ),
        )
        publish_resource(session, resource)
        resource.status = ResourceStatus.DRAFT
        resource.label_i18n = {"zh-CN": "上游新版"}
        session.flush()
        publish_resource(session, resource)
        ontology = Ontology(
            name="WorkingOntology",
            iri="https://example.org/working",
            label_i18n={"zh-CN": "工作稿"},
            status=ResourceStatus.PUBLISHED,
            current_revision=7,
        )
        session.add(ontology)
        session.flush()
        session.add(
            OntologyRuleRef(
                ontology_id=ontology.id, rule_id=rule["id"], pinned_revision=1
            )
        )
        frozen = OntologyRevision(
            ontology_id=ontology.id,
            revision=7,
            rules=[{"rule_id": rule["id"], "revision": 1, "snapshot": rule}],
            resource_versions={str(resource.id): 1},
            metadata_snapshot={
                "name": "FrozenOntology",
                "iri": "https://example.org/frozen",
                "label_i18n": {"zh-CN": "冻结本体"},
                "definition_i18n": None,
            },
        )
        session.add_all(
            [
                frozen,
                OntologyRevision(
                    ontology_id=ontology.id,
                    revision=6,
                    rules=frozen.rules,
                    resource_versions={str(resource.id): 2},
                    metadata_snapshot={
                        **frozen.metadata_snapshot,
                        "name": "Historical",
                    },
                ),
            ]
        )
    return rule, frozen


def test_http_save_and_shacl_trial_use_injected_capability(h: Harness) -> None:
    rule = create(h)
    assert h.semantics.inspected[0].model_dump() == payload()
    response = h.client.put(
        f"{URL}/{rule['id']}",
        headers={**h.headers, "If-Match": "1"},
        json=payload(category="changed"),
    )
    assert response.status_code == 200 and response.headers["etag"] == '"2"'
    assert h.semantics.inspected[1].category == "changed"
    response = trial(h, rule, revision=2)
    assert response.status_code == 200, response.text
    result = response.json()
    assert result["state"] == "PASS" and result["revision"] == 2
    assert result["positive"]["report_text"] == "injected positive"
    assert result["negative"]["report_text"] == "injected negative"
    assert h.semantics.runs[0].category == "changed"
    assert h.semantics.validations == []
    with h.sessions() as session:
        assert rule_service.get_rule(session, rule["id"]).revision == 2


@pytest.mark.parametrize("operation", ["create", "update"])
@pytest.mark.parametrize(
    "code", [ErrorCode.INVALID_REQUEST, ErrorCode.REASONER_UNAVAILABLE]
)
def test_http_failed_inspection_does_not_write(
    h: Harness, operation: str, code: ErrorCode
) -> None:
    saved = create(h) if operation == "update" else None
    h.semantics.inspect_error = KGError(code, {"reason": "injected_failure"})
    if saved:
        response = h.client.put(
            f"{URL}/{saved['id']}",
            headers={**h.headers, "If-Match": "1"},
            json=payload(category="must_not_save"),
        )
    else:
        response = h.client.post(URL, json=payload(), headers=h.headers)
    assert response.status_code == (400 if code == ErrorCode.INVALID_REQUEST else 503)
    assert response.json()["code"] == code.value
    assert response.json()["params"] == {"reason": "injected_failure"}
    assert response.json()["data"] is None
    with h.sessions() as session:
        rules = list(session.scalars(select(Rule)))
        assert len(rules) == (1 if saved else 0)
        if saved:
            assert rules[0].revision == 1 and rules[0].category == saved["category"]


def test_http_failed_trial_preserves_saved_rule(h: Harness) -> None:
    rule = create(h)
    h.semantics.run_error = KGError(
        ErrorCode.REASONER_UNAVAILABLE, {"reason": "injected_timeout"}
    )
    response = trial(h, rule)
    assert response.status_code == 503
    assert response.json()["code"] == "KG.REASONER_UNAVAILABLE"
    assert response.json()["params"] == {"reason": "injected_timeout"}
    assert h.client.get(f"{URL}/{rule['id']}", headers=h.headers).json() == rule


def test_http_stale_revision_cannot_reach_semantics(h: Harness) -> None:
    rule = create(h)
    h.semantics.inspected.clear()
    assert trial(h, rule, 9).status_code == 409
    response = h.client.put(
        f"{URL}/{rule['id']}",
        headers={**h.headers, "If-Match": "9"},
        json=payload(category="stale"),
    )
    assert response.status_code == 409
    assert h.semantics.inspected == h.semantics.runs == h.semantics.validations == []


def test_http_owl_trial_receives_only_current_frozen_inputs(h: Harness) -> None:
    rule, frozen = seed_owl(h)
    response = trial(h, rule)
    assert response.status_code == 200, response.text
    result = response.json()
    assert result["state"] == "PASS" and result["revision"] == 1
    assert result["positive"]["state"] == "PASS"
    assert result["negative"]["state"] == "VIOLATION"
    assert json.loads(result["negative"]["report_text"])["detail"] == {
        "engine": "injected",
        "ontology_revision": 7,
    }
    assert len(h.semantics.validations) == 2 and h.semantics.runs == []
    for call, text in zip(
        h.semantics.validations,
        (rule["positive_example"], rule["negative_example"]),
        strict=True,
    ):
        assert call["revision"] == 7 and call["rdf_format"] == "turtle"
        assert call["metadata"]["name"] == frozen.metadata_snapshot["name"]
        assert call["rules"] == [rule] and call["instance_graph"] == text
        assert set(call["snapshots"]) == set(frozen.resource_versions)
        assert next(iter(call["snapshots"].values()))["label_i18n"] == {"zh-CN": "冻结"}


@pytest.mark.parametrize("state", [ValidationState.NA, ValidationState.NOT_RUN])
def test_http_unexecuted_owl_example_cannot_endorse_rule(
    h: Harness, state: ValidationState
) -> None:
    rule, _ = seed_owl(h)
    h.semantics.states = (ValidationState.PASS, state)
    response = trial(h, rule)
    assert response.status_code == 200
    assert response.json()["state"] == "NOT_RUN"
    assert response.json()["positive"] is None and response.json()["negative"] is None


@pytest.mark.parametrize("edit_after", [1, 2])
def test_http_owl_trial_rechecks_revision_after_execution(
    h: Harness, edit_after: int
) -> None:
    rule, _ = seed_owl(h)

    def concurrent_edit() -> None:
        if len(h.semantics.validations) == edit_after:
            with h.sessions.begin() as session:
                saved = rule_service.get_rule(session, rule["id"])
                saved.revision = 2
                saved.category = "concurrent_edit"

    h.semantics.after_validate = concurrent_edit
    response = trial(h, rule)
    assert response.status_code == 409, response.text
    assert response.json()["params"] == {
        "rule_id": rule["id"],
        "expected": 1,
        "actual": 2,
    }
    with h.sessions() as session:
        saved = rule_service.get_rule(session, rule["id"])
        assert saved.revision == 2 and saved.category == "concurrent_edit"


@pytest.mark.parametrize("condition", ["missing", "ambiguous", "invalid_pin", "body"])
def test_http_no_unique_matching_frozen_context_does_not_execute(
    h: Harness, condition: str
) -> None:
    rule, frozen = seed_owl(h)
    with h.sessions.begin() as session:
        stored = session.get(OntologyRevision, frozen.id)
        assert stored is not None
        if condition == "missing":
            session.delete(stored)
        elif condition == "invalid_pin":
            stored.resource_versions = {"invalid": 1}
        elif condition == "body":
            rule_service.get_rule(session, rule["id"]).positive_example += "# changed"
        else:
            other = Ontology(
                name="Other", iri="https://example.org/other", current_revision=7
            )
            session.add(other)
            session.flush()
            session.add_all(
                [
                    OntologyRuleRef(
                        ontology_id=other.id, rule_id=rule["id"], pinned_revision=1
                    ),
                    OntologyRevision(
                        ontology_id=other.id,
                        revision=7,
                        rules=stored.rules,
                        resource_versions=stored.resource_versions,
                        metadata_snapshot=stored.metadata_snapshot,
                    ),
                ]
            )
    response = trial(h, rule)
    assert response.status_code == 200 and response.json()["state"] == "NOT_RUN"
    assert h.semantics.validations == h.semantics.runs == []


def test_http_viewer_can_trial_but_cannot_save_with_injected_semantics(
    h: Harness,
) -> None:
    rule = create(h)
    viewer = {"Authorization": "Bearer VIEWER"}
    for method, path, body in (
        ("POST", URL, payload(identifier="Forbidden")),
        ("PUT", f"{URL}/{rule['id']}", payload(category="forbidden")),
        ("DELETE", f"{URL}/{rule['id']}", None),
    ):
        response = h.client.request(
            method, path, headers={**viewer, "If-Match": "1"}, json=body
        )
        assert (
            response.status_code == 403 and response.json()["code"] == "AUTH.FORBIDDEN"
        )
    assert len(h.semantics.inspected) == 1
    response = h.client.post(
        f"{URL}/{rule['id']}/test", headers={**viewer, "If-Match": "1"}
    )
    assert response.status_code == 200 and response.json()["state"] == "PASS"
    assert len(h.semantics.runs) == 1
    assert h.client.get(f"{URL}/{rule['id']}", headers=viewer).json() == rule


@pytest.mark.parametrize(
    "function",
    [rule_service.create_rule, rule_service.update_rule, rule_service.test_rule],
)
def test_rule_service_requires_explicit_keyword_capability(
    function: Callable[..., Any],
) -> None:
    parameter = inspect.signature(function).parameters["semantics"]
    assert parameter.kind is inspect.Parameter.KEYWORD_ONLY
    assert parameter.default is inspect.Parameter.empty


def test_rule_contract_adds_no_execution_or_database_ownership() -> None:
    # Existing value models import app.models, which registers ORM models. Check
    # what the new capability adds after those shared contracts are loaded.
    code = """
import sys
from unittest.mock import patch
from app.models.enums import ValidationState
from app.schemas.governance import RuleCreate
from app.semantics.ontology_documents import OntologyRdfMetadata, OntologyRdfResource

existing_modules = set(sys.modules)
with (
    patch('sqlalchemy.create_engine', side_effect=AssertionError('new engine')),
    patch('sqlalchemy.orm.Session.__init__', side_effect=AssertionError('new session')),
):
    from app.semantics.rules import RuleSemantics, OntologyRuleValidationResult
    result = OntologyRuleValidationResult(
        identifier='example', language='OWL', state=ValidationState.NOT_RUN
    )
    assert result.state is ValidationState.NOT_RUN

assert not any(n.split('.')[0] in {'rdflib', 'pyshacl', 'owlrl', 'fastapi'}
               for n in set(sys.modules) - existing_modules)
assert 'app.semantics.rule_examples' not in sys.modules
assert 'app.semantics.ontology_rule_validation' not in sys.modules
"""
    result = subprocess.run(
        [sys.executable, "-c", code],
        cwd=Path(__file__).resolve().parents[1],
        capture_output=True,
        text=True,
        check=False,
    )
    assert result.returncode == 0, result.stderr


def test_result_model_keeps_executor_import_compatible() -> None:
    from app.semantics.ontology_rule_validation import (
        OntologyRuleValidationResult as LegacyResult,
    )

    assert LegacyResult is OntologyRuleValidationResult
