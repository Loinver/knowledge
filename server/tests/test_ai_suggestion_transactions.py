"""BE-03: legacy inference releases HTTP transactions and rejects stale results."""

from __future__ import annotations

import json
from collections.abc import Iterator
from dataclasses import dataclass
from typing import Any

import httpx
import pytest
from app.core import llm
from app.core.db import get_session
from app.core.error_codes import ErrorCode
from app.core.errors import KGError
from app.domain import ai_suggestion_service as service
from app.domain.type_service import set_data_props
from app.models.ai_model import AiModelCapability, AiModelConfig, AiModelDefault
from app.models.data_access import (
    Datasource,
    Mapping,
    MappingRevision,
    MetadataSnapshot,
)
from app.models.domain import Ontology, OntologyResourceRef
from app.models.enums import ResourceStatus
from app.models.governance import AiSuggestion
from app.models.resource import ModelResource
from app.schemas.type import DataTypePropCreate
from sqlalchemy import delete, event, select, update
from sqlalchemy.orm import Session

from ai_model_helpers import mock_transport
from conftest import envelope
from test_ai_completion_safety import API, Harness, _candidate
from test_ai_completion_safety import h as h

_CHAT_JSON = llm.chat_json
KINDS = ("completion", "mapping", "document")


@dataclass
class Request:
    path: str
    body: dict | None
    candidate: dict
    mapping_id: int
    datasource_id: int
    snapshot_id: int


def _request(h: Harness, kind: str) -> Request:
    with h.sessions.begin() as session:
        resource = session.get(ModelResource, h.resource_ids[0])
        assert resource is not None
        set_data_props(
            session,
            resource,
            [DataTypePropCreate(name="name", datatype="string")],
        )
        datasource = Datasource(name="Offline", kind="sqlite", params={})
        mapping = Mapping(name="Offline", ontology_id=h.ontology_id)
        session.add_all([datasource, mapping])
        session.flush()
        snapshot = MetadataSnapshot(
            datasource_id=datasource.id,
            revision=1,
            catalog={
                "schemas": [
                    {
                        "schema": "main",
                        "tables": [
                            {
                                "name": "people",
                                "columns": [{"name": "id"}, {"name": "name"}],
                            }
                        ],
                    }
                ]
            },
        )
        session.add_all(
            [
                snapshot,
                MappingRevision(mapping_id=mapping.id, revision=0, onto_version=0),
            ]
        )
        session.flush()
        ids = mapping.id, datasource.id, snapshot.id
    if kind == "completion":
        path = f"{API}/ontologies/{h.ontology_id}/suggest-completion"
        body = None
        candidate = _candidate(h.resource_ids[0])
    elif kind == "mapping":
        path = f"{API}/mappings/{ids[0]}/suggest-mapping?datasource_id={ids[1]}"
        body = None
        candidate = {
            "table": "people",
            "entity_type": "First",
            "key_fields": ["id"],
            "field_maps": [{"target_attr": "name", "source_field": "name"}],
        }
    else:
        path = f"{API}/documents/extract"
        body = {"ontology_id": h.ontology_id, "text": "Ada knows Grace."}
        candidate = {
            "subject_type": "First",
            "object_type": "Second",
            "predicate": "",
            "subject_name": "Ada",
            "object_name": "Grace",
            "evidence": "Ada knows Grace.",
        }
    return Request(path, body, candidate, *ids)


def _observe_sessions(h: Harness) -> list[Session]:
    observed: list[Session] = []

    def request_session() -> Iterator[Session]:
        with h.sessions() as session:
            observed.append(session)
            yield session

    h.client.app.dependency_overrides[get_session] = request_session
    return observed


def _assert_released(h: Harness, sessions: list[Session]) -> None:
    assert sessions and all(not session.in_transaction() for session in sessions)
    assert h.engine.pool.checkedout() == 0


@pytest.mark.parametrize("kind", KINDS)
def test_http_transport_has_no_transaction_or_checked_out_connection(
    h: Harness, monkeypatch: pytest.MonkeyPatch, kind: str
) -> None:
    request = _request(h, kind)
    observed = _observe_sessions(h)
    calls = []

    def transport(_: httpx.Request) -> httpx.Response:
        _assert_released(h, observed)
        # A second writer commits while inference is pending. No metadata
        # connection or read transaction is retained by the HTTP request.
        with h.sessions.begin() as other:
            other.add(Ontology(name="Concurrent", iri="https://example.org/concurrent"))
        calls.append(True)
        return httpx.Response(
            200,
            json={
                "choices": [{"message": {"content": json.dumps([request.candidate])}}]
            },
        )

    monkeypatch.setattr(llm, "chat_json", _CHAT_JSON)
    mock_transport(monkeypatch, transport)
    response = h.client.post(request.path, json=request.body, headers=h.headers())
    assert response.status_code == 200, response.text
    assert calls == [True]
    body = envelope(response)
    assert body["code"] == "KG.OK"
    assert len(body["data"]) == 1 and body["data"][0]["status"] == "PENDING"
    with h.sessions() as session:
        assert len(list(session.scalars(select(AiSuggestion)))) == 1
        assert session.scalar(select(Ontology).where(Ontology.name == "Concurrent"))
    assert h.engine.pool.checkedout() == 0


@pytest.mark.parametrize("kind", KINDS)
@pytest.mark.parametrize(
    "change",
    ("model_revision", "model_default", "model_disabled", "member", "ontology"),
)
def test_http_rejects_changes_committed_during_inference(
    h: Harness, monkeypatch: pytest.MonkeyPatch, kind: str, change: str
) -> None:
    request = _request(h, kind)
    observed = _observe_sessions(h)

    def reply(*args: Any, **kwargs: Any) -> list[dict]:
        _assert_released(h, observed)
        with h.sessions.begin() as other:
            if change == "model_revision":
                other.execute(
                    update(AiModelConfig).values(revision=AiModelConfig.revision + 1)
                )
            elif change == "model_default":
                other.execute(
                    update(AiModelDefault)
                    .where(AiModelDefault.capability == AiModelCapability.CHAT)
                    .values(revision=AiModelDefault.revision + 1)
                )
            elif change == "model_disabled":
                other.execute(update(AiModelConfig).values(enabled=False))
            elif change == "member":
                other.execute(
                    delete(OntologyResourceRef).where(
                        OntologyResourceRef.ontology_id == h.ontology_id,
                        OntologyResourceRef.resource_id == h.resource_ids[0],
                    )
                )
            else:
                other.execute(
                    update(Ontology)
                    .where(Ontology.id == h.ontology_id)
                    .values(edit_revision=Ontology.edit_revision + 1)
                )
        return [request.candidate]

    monkeypatch.setattr(llm, "chat_json", reply)
    response = h.client.post(request.path, json=request.body, headers=h.headers())
    assert response.status_code == 409, response.text
    body = envelope(response)
    assert body["code"] == ErrorCode.SUGGESTION_NOT_APPLICABLE.value
    expected = (
        "model_configuration_changed"
        if change.startswith("model")
        else "context_changed_regenerate"
    )
    assert body["params"]["reason"] == expected
    with h.sessions() as session:
        assert list(session.scalars(select(AiSuggestion))) == []
    assert h.engine.pool.checkedout() == 0


@pytest.mark.parametrize(
    "change", ("draft", "metadata", "pin", "resource", "published")
)
def test_mapping_rechecks_draft_metadata_and_frozen_context(
    h: Harness, monkeypatch: pytest.MonkeyPatch, change: str
) -> None:
    request = _request(h, "mapping")

    def reply(*args: Any, **kwargs: Any) -> list[dict]:
        with h.sessions.begin() as other:
            if change == "draft":
                other.execute(
                    update(MappingRevision)
                    .where(MappingRevision.mapping_id == request.mapping_id)
                    .values(entity_maps=[{"table": "human-edit"}])
                )
            elif change == "metadata":
                other.execute(
                    update(MetadataSnapshot)
                    .where(MetadataSnapshot.id == request.snapshot_id)
                    .values(catalog={"schemas": []})
                )
            elif change == "pin":
                other.execute(
                    update(OntologyResourceRef)
                    .where(OntologyResourceRef.ontology_id == h.ontology_id)
                    .values(pinned_revision=1)
                )
            elif change == "resource":
                other.execute(
                    update(ModelResource)
                    .where(ModelResource.id == h.resource_ids[0])
                    .values(name="Renamed")
                )
            else:
                other.execute(
                    update(Mapping)
                    .where(Mapping.id == request.mapping_id)
                    .values(status=ResourceStatus.PUBLISHED, current_revision=1)
                )
        return [request.candidate]

    monkeypatch.setattr(llm, "chat_json", reply)
    response = h.client.post(request.path, json=request.body, headers=h.headers())
    assert response.status_code == 409, response.text
    with h.sessions() as session:
        assert list(session.scalars(select(AiSuggestion))) == []


@pytest.mark.parametrize("kind", KINDS)
@pytest.mark.parametrize("failure", ("transport", "save"))
def test_http_failure_leaves_no_suggestions_or_open_transaction(
    h: Harness, monkeypatch: pytest.MonkeyPatch, kind: str, failure: str
) -> None:
    request = _request(h, kind)
    observed = _observe_sessions(h)

    def reply(*args: Any, **kwargs: Any) -> list[dict]:
        _assert_released(h, observed)
        if failure == "transport":
            raise KGError(ErrorCode.LLM_UNAVAILABLE, {"reason": "offline_failure"})
        return [request.candidate]

    def fail_save(session: Session, _: Any, __: Any) -> None:
        if any(isinstance(row, AiSuggestion) for row in session.new):
            raise RuntimeError("offline insert failure")

    monkeypatch.setattr(llm, "chat_json", reply)
    if failure == "save":
        event.listen(h.sessions, "before_flush", fail_save)
    try:
        response = h.client.post(request.path, json=request.body, headers=h.headers())
    finally:
        if failure == "save":
            event.remove(h.sessions, "before_flush", fail_save)
    assert response.status_code == (502 if failure == "transport" else 500)
    if failure == "transport":
        body = envelope(response)
        assert body["code"] == ErrorCode.LLM_UNAVAILABLE.value
        assert body["data"] is None
    assert all(not session.in_transaction() for session in observed)
    with h.sessions() as session:
        assert list(session.scalars(select(AiSuggestion))) == []
    assert h.engine.pool.checkedout() == 0


def test_direct_domain_call_preserves_callers_uncommitted_transaction(
    h: Harness, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(
        llm, "chat_json", lambda *a, **kw: [_candidate(h.resource_ids[0])]
    )
    with h.sessions() as session:
        ontology = session.get(Ontology, h.ontology_id)
        assert ontology is not None
        ontology.name = "CallerOwned"
        transaction = session.get_transaction()
        assert service.suggest_ontology_completion(session, h.ontology_id)
        assert session.get_transaction() is transaction
        session.rollback()
    with h.sessions() as session:
        ontology = session.get(Ontology, h.ontology_id)
        assert ontology is not None and ontology.name == "CompletionSafety"
        assert list(session.scalars(select(AiSuggestion))) == []
