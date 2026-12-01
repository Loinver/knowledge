"""实体库主列表的 HTTP 分页契约；仅使用隔离的内存数据库。"""

from __future__ import annotations

from collections.abc import Iterator

import pytest
from app.api.errors import install_error_handler
from app.api.v1.governance_common import governance_session
from app.api.v1.types import router
from app.core.db import Base
from app.domain.iri_service import register_namespace
from app.domain.type_service import create_entity_type, list_entity_types
from app.models.domain import BusinessDomain, DomainMember
from app.models.enums import ResourceStatus, ValidationState
from app.models.resource import ModelResource, ResourceRef
from app.models.validation import ValidationReport, ValidationResult
from app.schemas.type import DataTypePropCreate, EntityTypeCreate
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from conftest import envelope


@pytest.fixture()
def session() -> Iterator[Session]:
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    Base.metadata.create_all(engine)
    with Session(engine, expire_on_commit=False) as session:
        yield session
    engine.dispose()


@pytest.fixture()
def client(session: Session) -> Iterator[TestClient]:
    app = FastAPI()
    app.include_router(router)
    install_error_handler(app)
    app.dependency_overrides[governance_session] = lambda: session
    with TestClient(app) as client:
        yield client


def report(
    session: Session, scope: str, results: list[tuple[str | None, ValidationState]]
) -> None:
    saved = ValidationReport(scope=scope, target_id=1, target_revision=1)
    session.add(saved)
    session.flush()
    for index, (iri, state) in enumerate(results):
        session.add(
            ValidationResult(
                report_id=saved.id,
                check_code=f"CHECK{index}",
                focus_node=iri,
                state=state,
            )
        )
    session.flush()


@pytest.fixture()
def catalog(session: Session) -> tuple[int, dict[str, ModelResource]]:
    ns = register_namespace(session, "ex", "https://example.org/")
    records: dict[str, ModelResource] = {}
    for name, status in (
        ("AUnrelated", ResourceStatus.DRAFT),
        ("MatchArchived", ResourceStatus.ARCHIVED),
        ("MatchDraft", ResourceStatus.DRAFT),
        ("MatchOld", ResourceStatus.PUBLISHED),
        ("MatchOne", ResourceStatus.PUBLISHED),
        ("MatchOutside", ResourceStatus.PUBLISHED),
        ("MatchPass", ResourceStatus.PUBLISHED),
        ("MatchTwo", ResourceStatus.PUBLISHED),
    ):
        resource = create_entity_type(
            session,
            EntityTypeCreate(
                name=name,
                namespace_id=ns.id,
                label_i18n={"en-US": name},
                data_props=[DataTypePropCreate(name="code", datatype="string")]
                if name == "MatchOne"
                else [],
            ),
        )
        resource.status = status
        records[name] = resource
    domain = BusinessDomain(name="Enterprise", iri="https://example.org/domain")
    session.add(domain)
    session.flush()
    for name, resource in records.items():
        if name != "MatchOutside":
            session.add(DomainMember(domain_id=domain.id, resource_id=resource.id))
    # 同一域同时拥有与引用类型时，计数不得因成员连接而重复。
    session.add(
        DomainMember(
            domain_id=domain.id, resource_id=records["MatchOne"].id, as_ref=True
        )
    )
    session.add_all(
        [
            ResourceRef(
                source_id=records["MatchTwo"].id,
                target_id=records["MatchOne"].id,
                role=role,
            )
            for role in ("relation_domain", "relation_range")
        ]
    )
    report(session, "ontology", [(records["MatchOld"].iri, ValidationState.VIOLATION)])
    report(
        session,
        "ontology",
        [
            (records[name].iri, ValidationState.VIOLATION)
            for name in ("MatchOne", "MatchTwo", "MatchDraft", "MatchOutside")
        ]
        + [
            (records["MatchOne"].iri, ValidationState.VIOLATION),
            (records["MatchPass"].iri, ValidationState.PASS),
            (records["MatchArchived"].iri, ValidationState.NOT_RUN),
            (None, ValidationState.VIOLATION),
        ],
    )
    report(session, "graph", [(records["MatchOld"].iri, ValidationState.VIOLATION)])
    session.commit()
    return domain.id, records


def test_filters_precede_count_and_pagination(
    client: TestClient, catalog: tuple[int, dict[str, ModelResource]]
) -> None:
    domain_id, _records = catalog
    params = {
        "q": "Match",
        "domain_id": domain_id,
        "status": "PUBLISHED",
        "violation_only": "true",
        "page_size": 1,
    }
    names = []
    for page in (1, 2, 3):
        response = client.get("/entity-types/page", params={**params, "page": page})
        assert response.status_code == 200
        body = envelope(response)
        assert body["code"] == "KG.OK"
        assert body["message"] == "OK"
        data = body["data"]
        assert data["total"] == 2
        assert data["page"] == page
        assert data["page_size"] == 1
        names += [item["name"] for item in data["items"]]
        assert all(item["has_violation"] for item in data["items"])
        if page == 1:
            assert data["items"][0]["data_prop_count"] == 1
            assert data["items"][0]["relation_count"] == 1
        if page == 3:
            assert data["items"] == []
    assert names == ["MatchOne", "MatchTwo"]


def test_old_array_and_library_stats_remain_independent(
    client: TestClient, catalog: tuple[int, dict[str, ModelResource]]
) -> None:
    domain_id, _records = catalog
    old = client.get("/entity-types", params={"page": 2, "page_size": 3})
    new = client.get("/entity-types/page", params={"page": 2, "page_size": 3})
    assert isinstance(envelope(old)["data"], list)
    assert old.json() == new.json()["items"]
    assert new.json()["total"] == 8
    filtered = client.get(
        "/entity-types/page",
        params={"domain_id": domain_id, "status": "DRAFT", "violation_only": True},
    ).json()
    assert filtered["total"] == 1
    assert filtered["items"][0]["name"] == "MatchDraft"
    assert client.get("/entity-types/stats").json() == {
        "total": 8,
        "published": 5,
        "draft": 2,
        "archived": 1,
        "violation": 4,
    }


def test_absent_and_newest_empty_ontology_reports_do_not_inherit_violations(
    client: TestClient, session: Session
) -> None:
    ns = register_namespace(session, "ex", "https://example.org/")
    resource = create_entity_type(
        session,
        EntityTypeCreate(name="Person", namespace_id=ns.id, label_i18n={}),
    )
    session.commit()
    assert client.get("/entity-types/page", params={"violation_only": True}).json() == {
        "items": [],
        "total": 0,
        "page": 1,
        "page_size": 50,
    }
    report(session, "ontology", [(resource.iri, ValidationState.VIOLATION)])
    report(session, "ontology", [])
    session.commit()
    assert (
        client.get("/entity-types/page", params={"violation_only": True}).json()[
            "total"
        ]
        == 0
    )
    assert client.get("/entity-types/page").json()["items"][0]["has_violation"] is False


def test_domain_service_status_and_empty_filters(
    session: Session, catalog: tuple[int, dict[str, ModelResource]]
) -> None:
    domain_id, _records = catalog
    items, total = list_entity_types(
        session, "Match", 1, 1, domain_id, status=ResourceStatus.ARCHIVED
    )
    assert total == 1
    assert items[0].name == "MatchArchived"
    items, total = list_entity_types(
        session, "missing", 4, 1, domain_id, violation_only=True
    )
    assert (items, total) == ([], 0)


@pytest.mark.parametrize(
    "params",
    [
        {"page": 0},
        {"page_size": 0},
        {"page_size": 201},
        {"domain_id": 0},
        {"status": "INVALID"},
        {"violation_only": "INVALID"},
    ],
)
def test_page_query_validation(client: TestClient, params: dict[str, object]) -> None:
    assert client.get("/entity-types/page", params=params).status_code == 422


def test_openapi_exposes_new_page_without_changing_legacy_response(
    client: TestClient,
) -> None:
    schema = client.get("/openapi.json").json()
    page = schema["components"]["schemas"]["EntityTypePage"]
    assert set(page["required"]) == {"items", "total", "page", "page_size"}
    paths = schema["paths"]
    assert paths["/entity-types/page"]["get"]["responses"]["200"]["content"][
        "application/json"
    ]["schema"] == {"$ref": "#/components/schemas/ApiResponse_EntityTypePage_"}
    legacy = schema["components"]["schemas"]["ApiResponse_list_EntityTypeBrief__"]
    assert legacy["properties"]["data"]["anyOf"][0]["type"] == "array"
