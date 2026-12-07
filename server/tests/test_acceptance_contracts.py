"""2026-12-05 acceptance gaps: full API denial surface and real file ingestion.

Every case owns an empty temporary metadata database. Model defaults are absent;
the keyword worker never needs a network model. No application lifespan runs.
"""

from __future__ import annotations

import asyncio
import json
import re
import sqlite3
from collections.abc import Iterator
from dataclasses import dataclass
from pathlib import Path

import pytest
from app.api.knowledge_runtime import KnowledgeRuntime
from app.core.db import Base, bound_scope, get_session
from app.domain import knowledge_service
from app.domain.account_service import issue_session
from app.main import app
from app.models.account import User
from app.models.enums import UserRole
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker

API = "/api/v1"
PUBLIC_AUTH = {
    "/auth/config",
    "/auth/register",
    "/auth/login",
    "/auth/refresh",
    "/auth/forgot-password",
    "/auth/reset-password",
}
METHODS = {"get", "post", "put", "patch", "delete"}
# Enumerate all actual operations, including routes accidentally lacking a
# security declaration. Only explicit public/auth-cookie contracts are exempt.
OPERATIONS = sorted(
    (method.upper(), path)
    for path, item in app.openapi()["paths"].items()
    if path.startswith(API)
    and path != API + "/health"
    and path.removeprefix(API) not in PUBLIC_AUTH
    and not path.startswith(API + "/auth/browser/")
    for method in item
    if method in METHODS
)


def concrete_path(path: str) -> str:
    return re.sub(r"\{[^}]+\}", "999999", path)


def viewer_read_post(method: str, path: str) -> bool:
    """User-visible read operations; no persistence is allowed by this list."""
    return method == "POST" and (
        path in {API + "/datasources/test-connection", API + "/datasources/preview"}
        or re.fullmatch(API + r"/knowledge-bases/\{kb_id\}/(?:search|answer)", path)
        is not None
        or (path.startswith(API + "/governance/rules/") and path.endswith("/test"))
    )


def admin_only(path: str) -> bool:
    return (
        path in {API + "/users", API + "/roles", API + "/audit-logs"}
        or (
            path.startswith(API + "/users/") and not path.startswith(API + "/users/me/")
        )
        or path.startswith(API + "/ai/model-configs")
        or path.startswith(API + "/ai/model-defaults")
        or path == API + "/asset-audit-logs"
    )


DENIALS = (
    [(method, path, "ANONYMOUS", 401) for method, path in OPERATIONS]
    + [
        (method, path, "VIEWER", 403)
        for method, path in OPERATIONS
        if admin_only(path)
        or (
            not path.startswith(API + "/auth/")
            and not path.startswith(API + "/users/me/")
            and method not in {"GET", "HEAD", "OPTIONS"}
            and not viewer_read_post(method, path)
        )
    ]
    + [(method, path, "EDITOR", 403) for method, path in OPERATIONS if admin_only(path)]
)


@dataclass
class AcceptanceHarness:
    client: TestClient
    factory: sessionmaker[Session]
    tokens: dict[str, str]

    def headers(self, role: str) -> dict[str, str]:
        return (
            {}
            if role == "ANONYMOUS"
            else {"Authorization": "Bearer " + self.tokens[role]}
        )


@pytest.fixture()
def acceptance_harness(tmp_path: Path) -> Iterator[AcceptanceHarness]:
    engine = create_engine(
        f"sqlite:///{tmp_path}/acceptance.sqlite",
        connect_args={"check_same_thread": False},
    )
    Base.metadata.create_all(engine)
    factory = sessionmaker(engine, expire_on_commit=False)
    tokens: dict[str, str] = {}
    with factory.begin() as session:
        for role in UserRole:
            user = User(
                username="acceptance_" + role.value.lower(),
                email=role.value.lower() + "@example.org",
                password_hash="unused-acceptance-hash",
                role=role,
            )
            session.add(user)
            session.flush()
            tokens[role.value] = issue_session(session, user).access_token

    def request_session() -> Iterator[Session]:
        with factory() as session:
            yield session

    previous = app.dependency_overrides.get(get_session)
    app.dependency_overrides[get_session] = request_session
    client = TestClient(app)  # No context manager: no global workers/lifespan.
    try:
        yield AcceptanceHarness(client, factory, tokens)
    finally:
        client.close()
        if previous is None:
            app.dependency_overrides.pop(get_session, None)
        else:
            app.dependency_overrides[get_session] = previous
        engine.dispose()


@pytest.mark.parametrize(
    "method,path,role,status",
    DENIALS,
    ids=[f"{role}-{method}-{path}" for method, path, role, _ in DENIALS],
)
def test_every_protected_operation_rejects_direct_access(
    acceptance_harness: AcceptanceHarness,
    method: str,
    path: str,
    role: str,
    status: int,
) -> None:
    """Denial must precede body validation and all business side effects."""
    h = acceptance_harness
    response = h.client.request(method, concrete_path(path), headers=h.headers(role))
    body = json.loads(response.text)
    assert response.status_code == status, response.text
    assert body["code"] == ("AUTH.TOKEN_EXPIRED" if status == 401 else "AUTH.FORBIDDEN")
    assert body["data"] is None


@pytest.mark.parametrize(
    "filename,content",
    [
        ("notes.txt", b"Acceptance maintenance every month."),
        ("notes.md", b"# Maintenance\n\nAcceptance maintenance every month."),
        ("notes.csv", b"id,description\n1,Acceptance maintenance every month.\n"),
    ],
    ids=["TXT", "Markdown", "CSV"],
)
def test_supported_formats_reach_keyword_evidence_without_models(
    acceptance_harness: AcceptanceHarness, filename: str, content: bytes
) -> None:
    """Real HTTP -> queue -> parser -> active index -> source-backed search."""
    h = acceptance_harness
    created = h.client.post(
        API + "/knowledge-bases",
        headers=h.headers("EDITOR"),
        json={"name": "Acceptance documents"},
    )
    assert created.status_code == 201, created.text
    kb = json.loads(created.text)["data"]["id"]
    uploaded = h.client.post(
        f"{API}/knowledge-bases/{kb}/documents",
        params={"filename": filename},
        content=content,
        headers={**h.headers("EDITOR"), "Content-Type": "application/octet-stream"},
    )
    assert uploaded.status_code == 201, uploaded.text
    with bound_scope(h.factory) as session:
        owned = knowledge_service.claim_task(session, "acceptance-worker")
        assert owned is not None
    asyncio.run(KnowledgeRuntime(h.factory).process_claim(owned))
    found = h.client.post(
        f"{API}/knowledge-bases/{kb}/search",
        headers=h.headers("VIEWER"),
        json={"q": "Acceptance", "mode": "KEYWORD"},
    )
    assert found.status_code == 200, found.text
    data = json.loads(found.text)["data"]
    assert data["items"] and data["coverage"]["searchable_documents"] == 1
    assert data["coverage"]["semantic_documents"] == 0
    hit = data["items"][0]
    source = h.client.get(
        f"{API}/knowledge-bases/{kb}/evidence/{hit['chunk_id']}",
        headers=h.headers("VIEWER"),
    )
    assert source.status_code == 200, source.text
    evidence = json.loads(source.text)["data"]
    assert evidence["hit"]["chunk_id"] == hit["chunk_id"]
    assert evidence["hit"]["text"] == hit["text"]
    location = evidence["hit"]["location"]
    assert (
        evidence["normalized_text"][location["start_offset"] : location["end_offset"]]
        == hit["text"]
    )


@pytest.mark.parametrize("filename", ["notes.pdf", "notes.docx", "notes.png"])
def test_unsupported_formats_do_not_create_documents_or_tasks(
    acceptance_harness: AcceptanceHarness, filename: str
) -> None:
    """Unsupported document families fail before queueing."""
    h = acceptance_harness
    created = h.client.post(
        API + "/knowledge-bases",
        headers=h.headers("EDITOR"),
        json={"name": "Acceptance unsupported"},
    )
    assert created.status_code == 201, created.text
    kb = json.loads(created.text)["data"]["id"]
    response = h.client.post(
        f"{API}/knowledge-bases/{kb}/documents",
        params={"filename": filename},
        content=b"fixture",
        headers={**h.headers("EDITOR"), "Content-Type": "application/octet-stream"},
    )
    assert response.status_code == 400, response.text
    assert (
        json.loads(response.text)["params"]["reason"]
        == "knowledge_unsupported_extension"
    )
    listed = h.client.get(
        f"{API}/knowledge-bases/{kb}/documents", headers=h.headers("VIEWER")
    )
    assert json.loads(listed.text)["data"]["total"] == 0
    with bound_scope(h.factory) as session:
        assert knowledge_service.claim_task(session, "acceptance-worker") is None


def test_same_endpoints_keep_two_associative_business_records(
    acceptance_harness: AcceptanceHarness, tmp_path: Path
) -> None:
    """Two business rows for one endpoint pair stay distinct in graph and trace."""
    from app.domain.extraction_service import get_current_graph, start_run
    from app.domain.graph_view_service import graph_view
    from app.domain.mapping_service import create_mapping, publish_mapping, save_draft
    from app.domain.metadata_service import capture_metadata
    from app.domain.source_service import create_datasource
    from app.models.extraction import FactEvidence, GraphTriple
    from app.schemas.datasource import DatasourceCreate
    from app.schemas.mapping import (
        EntityMapCreate,
        FieldMap,
        MappingCreate,
        MappingRevisionCreate,
        RelEndpointSpec,
        RelMapCreate,
    )
    from app.semantics.rdflib_rules import RdflibRuleSemantics
    from sqlalchemy import select

    from test_m3_extraction import _setup_onto

    path = tmp_path / "source.sqlite"
    with sqlite3.connect(path) as source:
        source.executescript(
            "CREATE TABLE enterprise(id INTEGER PRIMARY KEY, name TEXT);"
            "CREATE TABLE employee(id INTEGER PRIMARY KEY, name TEXT);"
            "CREATE TABLE participation(id INTEGER PRIMARY KEY, company_id INTEGER,"
            " employee_id INTEGER, role TEXT);"
            "INSERT INTO enterprise VALUES(1, 'Example company');"
            "INSERT INTO employee VALUES(1, 'Example employee');"
            "INSERT INTO participation VALUES(101, 1, 1, 'reviewer');"
            "INSERT INTO participation VALUES(102, 1, 1, 'author');"
        )
    source.close()
    with acceptance_harness.factory() as session:
        onto = _setup_onto(session)
        datasource = create_datasource(
            session,
            DatasourceCreate(
                name="Acceptance source", kind="sqlite", params={"database": str(path)}
            ),
        )
        session.flush()
        capture_metadata(session, datasource.id)
        mapping = create_mapping(
            session, MappingCreate(name="Acceptance association", ontology_id=onto.id)
        )
        save_draft(
            session,
            mapping.id,
            MappingRevisionCreate(
                entity_maps=[
                    EntityMapCreate(
                        entity_type=entity_type,
                        table=table,
                        key_fields=["id"],
                        field_maps=[FieldMap(target_attr="name", source_field="name")],
                    )
                    for entity_type, table in [
                        ("Enterprise", "enterprise"),
                        ("Employee", "employee"),
                    ]
                ],
                rel_maps=[
                    RelMapCreate(
                        relation_type="participates",
                        mode="ASSOCIATIVE",
                        table="participation",
                        source=RelEndpointSpec(
                            field="company_id", ref_table="enterprise", ref_field="id"
                        ),
                        target=RelEndpointSpec(
                            field="employee_id", ref_table="employee", ref_field="id"
                        ),
                        attributes=[{"attr": "role", "field": "role"}],
                    )
                ],
            ),
            if_match=0,
        )
        revision = publish_mapping(session, mapping.id, if_match=0)
        session.commit()
        run = start_run(
            session, revision.id, datasource.id, semantics=RdflibRuleSemantics()
        )
        session.commit()
        assert run.status == "SUCCESS"
        graph = get_current_graph(session)
        assert graph is not None
        triples = list(
            session.scalars(
                select(GraphTriple).where(
                    GraphTriple.graph_revision_id == graph.id,
                    GraphTriple.predicate == "participates",
                )
            )
        )
        assert len(triples) == 2
        assert len({(item.subject, item.object_) for item in triples}) == 1
        assert len({item.id for item in triples}) == 2
        assert {item.props["role"] for item in triples} == {"reviewer", "author"}
        edges = [
            edge
            for edge in graph_view(session, graph.id)["edges"]
            if edge["predicate"] == "participates"
        ]
        assert len(edges) == 2
        evidence = list(
            session.scalars(
                select(FactEvidence).where(
                    FactEvidence.run_id == run.id,
                    FactEvidence.table_name == "participation",
                )
            )
        )
        assert {item.row_key for item in evidence} == {"101", "102"}


def test_idempotent_rerun_preserves_nonzero_quarantine_and_relation_counts(
    acceptance_harness: AcceptanceHarness, tmp_path: Path
) -> None:
    """Same frozen batch keeps entity IRIs, two relations and one rejected row."""
    from app.domain.extraction_service import get_current_graph, start_run
    from app.domain.mapping_service import create_mapping, publish_mapping, save_draft
    from app.domain.metadata_service import capture_metadata
    from app.domain.source_service import create_datasource
    from app.models.extraction import EntityIdentity, Quarantine
    from app.schemas.datasource import DatasourceCreate
    from app.schemas.mapping import (
        EntityMapCreate,
        FieldMap,
        MappingCreate,
        MappingRevisionCreate,
        RelMapCreate,
    )
    from app.semantics.rdflib_rules import RdflibRuleSemantics
    from sqlalchemy import select

    from test_m3_extraction import _setup_onto

    path = tmp_path / "source.sqlite"
    with sqlite3.connect(path) as source:
        source.executescript(
            "CREATE TABLE enterprise(id INTEGER PRIMARY KEY, name TEXT);"
            "CREATE TABLE employee(id INTEGER PRIMARY KEY, name TEXT,"
            " company_id INTEGER);"
            "INSERT INTO enterprise VALUES(1, 'Example company'), (2, NULL);"
            "INSERT INTO employee VALUES(101, 'Example first', 1),"
            " (102, 'Example second', 1);"
        )
    source.close()
    with acceptance_harness.factory() as session:
        onto = _setup_onto(session)
        datasource = create_datasource(
            session,
            DatasourceCreate(
                name="Idempotent source", kind="sqlite", params={"database": str(path)}
            ),
        )
        session.flush()
        capture_metadata(session, datasource.id)
        mapping = create_mapping(
            session, MappingCreate(name="Idempotent mapping", ontology_id=onto.id)
        )
        save_draft(
            session,
            mapping.id,
            MappingRevisionCreate(
                entity_maps=[
                    EntityMapCreate(
                        entity_type=kind,
                        table=table,
                        key_fields=["id"],
                        field_maps=[
                            FieldMap(
                                target_attr="name",
                                source_field="name",
                                null_policy="REQUIRED",
                            )
                        ],
                    )
                    for kind, table in [
                        ("Enterprise", "enterprise"),
                        ("Employee", "employee"),
                    ]
                ],
                rel_maps=[
                    RelMapCreate(
                        relation_type="works_for",
                        mode="FK",
                        table="employee",
                        fk_field="company_id",
                    )
                ],
            ),
            if_match=0,
        )
        revision = publish_mapping(session, mapping.id, if_match=0)
        session.commit()
        observations = []
        instance_namespace = "https://example.org/acceptance-idempotency/"
        expected_iris = {
            instance_namespace + value
            for value in (
                "Enterprise/1",
                "Enterprise/2",
                "Employee/101",
                "Employee/102",
            )
        }
        for _ in range(2):
            run = start_run(
                session,
                revision.id,
                datasource.id,
                namespace=instance_namespace,
                semantics=RdflibRuleSemantics(),
            )
            session.commit()
            assert run.status == "PARTIAL"
            # REQUIRED rejects an attribute. Whole-entity isolation belongs to
            # the explicit fusion QUARANTINE policy. This case tests rerun
            # stability without assuming that a rejected attribute deletes IRI.
            assert run.counts["entity_count"] == 4
            assert run.counts["triple_count"] == 2
            assert run.counts["quarantine_count"] == 1
            graph = get_current_graph(session)
            assert graph is not None
            iris = set(
                session.scalars(
                    select(EntityIdentity.iri).where(
                        EntityIdentity.graph_revision_id == graph.id
                    )
                )
            )
            assert iris == expected_iris
            rejects = list(
                session.scalars(select(Quarantine).where(Quarantine.run_id == run.id))
            )
            assert [(row.table_name, row.row_key, row.field) for row in rejects] == [
                ("enterprise", "2", "name")
            ]
            observations.append(
                (
                    iris,
                    run.counts["entity_count"],
                    run.counts["triple_count"],
                    run.counts["quarantine_count"],
                )
            )
        assert observations[0] == observations[1]
