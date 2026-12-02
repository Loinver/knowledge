"""文档能力注入、冻结数据选择和 HTTP 组合边界。"""

from __future__ import annotations

from collections.abc import Iterator
from pathlib import Path

import pytest
from app.api.errors import install_error_handler
from app.api.v1.deps import ontology_documents
from app.api.v1.ontologies import router as ontology_router
from app.api.v1.ontology_restore import router as restore_router
from app.core.db import Base, get_session
from app.core.error_codes import ErrorCode
from app.core.errors import KGError
from app.domain.ontology_export_service import export_ontology
from app.domain.ontology_import_service import preview_import
from app.domain.ontology_restore_service import inspect_restore
from app.models.domain import Ontology, OntologyRevision
from app.schemas.ontology import OntologyExportFormat
from app.schemas.ontology_import import ImportFormat
from app.semantics.ontology_documents import (
    OntologyRdfMetadata,
    OntologyRdfResource,
    ParsedOntologyRdf,
    RestoreDocument,
)
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session

from conftest import envelope


class RecordingDocuments:
    def __init__(self, *, fail: bool = False) -> None:
        self.calls: list[str] = []
        self.fail = fail
        self.metadata: OntologyRdfMetadata | None = None
        self.rules: list[dict[str, object]] | None = None

    def record(self, name: str) -> None:
        self.calls.append(name)
        if self.fail:
            raise KGError(ErrorCode.VALIDATION_VIOLATION, {"reason": "adapter_failure"})

    def parse_import(self, rdf_format: ImportFormat, content: str) -> ParsedOntologyRdf:
        self.record("import")
        assert (rdf_format, content) == ("turtle", "opaque-document")
        return ParsedOntologyRdf("https://example.org/from-adapter", 7, [])

    def parse_restore(self, rdf_format: ImportFormat, content: str) -> RestoreDocument:
        self.record("restore")
        assert (rdf_format, content) == ("turtle", "opaque-document")
        return RestoreDocument(triple_count=11)

    def serialize(
        self,
        metadata: OntologyRdfMetadata,
        snapshots: dict[int, OntologyRdfResource],
        *,
        revision: int,
        rdf_format: OntologyExportFormat,
        rules: list[dict[str, object]] | None = None,
    ) -> str:
        self.record("export")
        assert revision == 1
        assert rdf_format == OntologyExportFormat.TURTLE
        assert snapshots == {}
        self.metadata, self.rules = metadata, rules
        return "serialized-by-adapter"


@pytest.fixture()
def session(tmp_path: Path) -> Iterator[Session]:
    engine = create_engine(f"sqlite:///{tmp_path}/documents.sqlite")
    Base.metadata.create_all(engine)
    try:
        with Session(engine, expire_on_commit=False) as db:
            yield db
    finally:
        engine.dispose()


def published(session: Session) -> Ontology:
    onto = Ontology(
        name="MutableName", iri="https://example.org/mutable", current_revision=1
    )
    session.add(onto)
    session.flush()
    session.add(
        OntologyRevision(
            ontology_id=onto.id,
            revision=1,
            resource_versions={},
            metadata_snapshot={
                "name": "FrozenName",
                "iri": "https://example.org/frozen",
                "label_i18n": None,
                "definition_i18n": None,
            },
            rules=[{"id": 8, "revision": 3}],
        )
    )
    session.commit()
    return onto


def test_preview_uses_injected_document_and_keeps_domain_conflict_checks(
    session: Session,
) -> None:
    documents = RecordingDocuments()
    preview = preview_import(session, "turtle", "opaque-document", documents=documents)
    assert preview.root_iri == "https://example.org/from-adapter"
    assert preview.triple_count == 7
    _, restore = inspect_restore(
        session, "turtle", "opaque-document", documents=documents
    )
    assert restore.triple_count == 11
    assert not restore.can_apply
    assert "MISSING_ONTOLOGY_METADATA" in {c.code for c in restore.conflicts}
    assert documents.calls == ["import", "restore"]
    assert not session.new


def test_export_passes_only_frozen_values_to_adapter(session: Session) -> None:
    onto = published(session)
    documents = RecordingDocuments()
    result = export_ontology(session, onto.id, documents=documents)
    assert result.content == "serialized-by-adapter"
    assert result.filename == "FrozenName-r1.ttl"
    assert documents.metadata is not None
    assert documents.metadata.iri == "https://example.org/frozen"
    assert documents.rules == [{"id": 8, "revision": 3}]
    assert session.in_transaction()


def test_missing_frozen_metadata_fails_before_adapter(session: Session) -> None:
    onto = published(session)
    frozen = session.scalar(select(OntologyRevision))
    assert frozen is not None
    frozen.metadata_snapshot = {}
    documents = RecordingDocuments()
    with pytest.raises(KGError) as error:
        export_ontology(session, onto.id, documents=documents)
    assert error.value.params["reason"] == "missing_ontology_metadata_snapshot"
    assert documents.calls == []


@pytest.mark.parametrize(
    ("method", "path", "operation"),
    [
        ("GET", "/ontologies/{id}/export", "export"),
        ("POST", "/ontologies/import/preview", "import"),
        ("POST", "/ontologies/{id}/import", "import"),
        ("POST", "/ontologies/import/restore-preview", "restore"),
        ("POST", "/ontologies/import/restore", "restore"),
    ],
)
def test_http_routes_use_application_document_dependency(
    session: Session, method: str, path: str, operation: str
) -> None:
    onto = published(session)
    ontology_id = onto.id
    documents = RecordingDocuments(fail=True)
    app = FastAPI()
    install_error_handler(app)
    app.include_router(restore_router)
    app.include_router(ontology_router)
    app.dependency_overrides[get_session] = lambda: session
    app.dependency_overrides[ontology_documents] = lambda: documents
    payload: dict[str, object] = {"format": "turtle", "content": "opaque-document"}
    if path == "/ontologies/{id}/import":
        payload["ontology_id"] = ontology_id
    if path.endswith("/restore"):
        payload["preview_digest"] = "a" * 64
    with TestClient(app) as client:
        response = client.request(
            method,
            path.format(id=ontology_id),
            json=payload if method == "POST" else None,
            headers={"If-Match": "1"},
        )
    assert response.status_code == 422
    assert envelope(response)["params"]["reason"] == "adapter_failure"
    assert documents.calls == [operation]
    assert session.scalar(select(Ontology.id)) == ontology_id
