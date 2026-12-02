"""业务域新旧发布入口的原始 HTTP、冻结与编辑令牌契约。"""

from __future__ import annotations

import json
from collections.abc import Iterator
from pathlib import Path

import httpx
import pytest
from app.api.errors import install_error_handler
from app.api.v1 import domains
from app.core.db import Base, get_session
from app.domain.domain_service import add_member, create_domain
from app.domain.iri_service import register_namespace
from app.domain.resource_lifecycle import unpublish_resource
from app.domain.status_service import publish_resource
from app.domain.type_service import create_entity_type, update_entity_type
from app.models.domain import BusinessDomain, DomainMember, DomainRevision
from app.models.enums import ResourceStatus
from app.models.resource import ModelResource, ResourceRevision
from app.schemas.domain import DomainCreate, DomainMemberAdd
from app.schemas.type import EntityTypeCreate, EntityTypeUpdate
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session, sessionmaker


@pytest.fixture()
def sessions(tmp_path: Path) -> Iterator[sessionmaker[Session]]:
    engine = create_engine(
        f"sqlite:///{tmp_path}/domain-contract.db",
        connect_args={"check_same_thread": False},
    )
    Base.metadata.create_all(engine)
    try:
        yield sessionmaker(engine, expire_on_commit=False)
    finally:
        engine.dispose()


@pytest.fixture()
def client(sessions: sessionmaker[Session]) -> Iterator[TestClient]:
    app = FastAPI()
    app.include_router(domains.router, prefix="/api/v1")
    install_error_handler(app)

    def session_override() -> Iterator[Session]:
        with sessions() as session:
            yield session

    app.dependency_overrides[get_session] = session_override
    with TestClient(app) as client:
        yield client


def seed(sessions: sessionmaker[Session], *, member: bool = True) -> tuple[int, int]:
    with sessions() as session:
        domain = create_domain(
            session,
            DomainCreate(
                name="HR",
                iri="https://example.org/domain/HR",
                label_i18n={"en-US": "Human Resources"},
            ),
        )
        if member:
            namespace = register_namespace(
                session, "types", "https://example.org/types/"
            )
            entity = create_entity_type(
                session,
                EntityTypeCreate(
                    name="Employee",
                    namespace_id=namespace.id,
                    label_i18n={"en-US": "Employee"},
                ),
            )
            publish_resource(session, entity)
            add_member(session, domain.id, DomainMemberAdd(resource_id=entity.id))
        session.commit()
        return domain.id, domain.edit_revision


def business_state(
    sessions: sessionmaker[Session],
) -> dict[str, list[dict[str, object]]]:
    """读取独立夹具库中的业务行，避免会话缓存掩盖失败请求的写入。"""
    with sessions() as session:
        return {
            model.__tablename__: [
                dict(row)
                for row in session.execute(
                    select(model.__table__).order_by(model.id)
                ).mappings()
            ]
            for model in (
                BusinessDomain,
                DomainMember,
                DomainRevision,
                ModelResource,
                ResourceRevision,
            )
        }


def assert_publish_result(
    response: httpx.Response,
    endpoint: str,
    revision: int,
    edit_revision: int,
) -> None:
    payload = {"revision": revision, "edit_revision": edit_revision}
    expected = (
        {"code": "KG.OK", "message": "OK", "data": payload}
        if endpoint == "publications"
        else payload
    )
    assert response.status_code == 200
    # Response.json() 被公共 conftest 解包，传输断言必须读取原始 JSON。
    assert json.loads(response.text) == expected


@pytest.mark.parametrize(
    ("endpoint", "with_token"),
    [("publish", False), ("publish", True), ("publications", True)],
)
def test_publish_success_preserves_response_and_freezes_members(
    client: TestClient,
    sessions: sessionmaker[Session],
    endpoint: str,
    with_token: bool,
) -> None:
    domain_id, edit_revision = seed(sessions)
    response = client.post(
        f"/api/v1/domains/{domain_id}/{endpoint}",
        headers={"If-Edit-Match": str(edit_revision)} if with_token else {},
    )
    assert_publish_result(response, endpoint, 1, edit_revision + 1)
    with sessions() as session:
        domain = session.get(BusinessDomain, domain_id)
        assert domain is not None and domain.status == ResourceStatus.PUBLISHED
        assert domain.current_revision == 1
        assert domain.edit_revision == edit_revision + 1
        revisions = session.scalars(
            select(DomainRevision).where(DomainRevision.domain_id == domain_id)
        ).all()
        assert len(revisions) == 1 and revisions[0].revision == 1
        resource = session.scalar(select(ModelResource))
        assert resource is not None and resource.current_revision == 1
        frozen_payload = revisions[0].payload
        assert frozen_payload == {
            "name": "HR",
            "iri": "https://example.org/domain/HR",
            "label_i18n": {"en-US": "Human Resources"},
            "members": [
                {
                    "resource_id": resource.id,
                    "as_ref": False,
                    "pinned_revision": 1,
                }
            ],
        }
        resource_id = resource.id
        unpublish_resource(session, resource)
        update_entity_type(
            session,
            resource,
            EntityTypeUpdate(
                if_match=resource.current_revision,
                edit_revision=resource.edit_revision,
                label_i18n={"en-US": "Employee v2"},
            ),
        )
        publish_resource(session, resource)
        session.commit()

    with sessions() as session:
        resource = session.get(ModelResource, resource_id)
        assert resource is not None and resource.current_revision == 2
        assert resource.label_i18n == {"en-US": "Employee v2"}
        revision = session.scalar(
            select(DomainRevision).where(DomainRevision.domain_id == domain_id)
        )
        assert revision is not None and revision.payload == frozen_payload
        domain = session.get(BusinessDomain, domain_id)
        assert domain is not None and domain.status == ResourceStatus.PUBLISHED
        assert (domain.current_revision, domain.edit_revision) == (1, edit_revision + 1)


@pytest.mark.parametrize("endpoint", ["publish", "publications"])
@pytest.mark.parametrize("problem", ["empty", "missing"])
def test_publish_errors_preserve_envelope_and_do_not_advance_revision(
    client: TestClient,
    sessions: sessionmaker[Session],
    endpoint: str,
    problem: str,
) -> None:
    domain_id, edit_revision = seed(sessions, member=problem != "empty")
    target = domain_id + 100 if problem == "missing" else domain_id
    before = business_state(sessions)
    response = client.post(
        f"/api/v1/domains/{target}/{endpoint}",
        headers={"If-Edit-Match": str(edit_revision)},
    )
    expected = {
        "empty": (422, "KG.VALIDATION_VIOLATION"),
        "missing": (404, "KG.RESOURCE_NOT_FOUND"),
    }[problem]
    body = json.loads(response.text)
    assert (response.status_code, body["code"]) == expected
    assert set(body) == {"code", "message", "params", "data"}
    assert isinstance(body["message"], str)
    assert body["data"] is None and isinstance(body["params"], dict)
    assert business_state(sessions) == before


@pytest.mark.parametrize(
    ("token", "issue_type"),
    [
        (None, "missing"),
        ("", "int_parsing"),
        ("-1", "greater_than_equal"),
        ("invalid", "int_parsing"),
        ("1.5", "int_parsing"),
        ("true", "int_parsing"),
    ],
    ids=["missing", "empty", "negative", "text", "fraction", "boolean"],
)
def test_publications_rejects_missing_or_invalid_token_without_business_writes(
    client: TestClient,
    sessions: sessionmaker[Session],
    token: str | None,
    issue_type: str,
) -> None:
    domain_id, _ = seed(sessions)
    before = business_state(sessions)
    response = client.post(
        f"/api/v1/domains/{domain_id}/publications",
        headers={} if token is None else {"If-Edit-Match": token},
    )
    assert response.status_code == 422
    body = json.loads(response.text)
    assert body == {
        "code": "KG.INVALID_REQUEST",
        "message": "KG.INVALID_REQUEST",
        "params": {
            "reason": "invalid_request",
            "issues": [{"field": "if-edit-match", "type": issue_type}],
        },
        "data": None,
    }
    assert business_state(sessions) == before


@pytest.mark.parametrize("endpoint", ["publish", "publications"])
def test_publish_rejects_token_made_stale_by_committed_edit(
    client: TestClient,
    sessions: sessionmaker[Session],
    endpoint: str,
) -> None:
    domain_id, edit_revision = seed(sessions)
    url = f"/api/v1/domains/{domain_id}"
    labels = {"en-US": "Updated Human Resources"}
    edited = client.put(
        url,
        json={
            "if_match": 0,
            "if_edit_match": edit_revision,
            "label_i18n": labels,
        },
    )
    assert edited.status_code == 200
    assert json.loads(edited.text)["data"]["edit_revision"] == edit_revision + 1
    before = business_state(sessions)
    assert before["business_domain"][0]["label_i18n"] == labels
    assert before["business_domain"][0]["edit_revision"] == edit_revision + 1
    assert before["domain_revision"] == []

    response = client.post(
        f"{url}/{endpoint}", headers={"If-Edit-Match": str(edit_revision)}
    )
    assert response.status_code == 409
    body = json.loads(response.text)
    assert body == {
        "code": "KG.REVISION_CONFLICT",
        "message": "KG.REVISION_CONFLICT",
        "params": {
            "resource": "HR",
            "expected": edit_revision,
            "actual": edit_revision + 1,
        },
        "data": None,
    }
    assert business_state(sessions) == before


@pytest.mark.parametrize("first_endpoint", ["publish", "publications"])
@pytest.mark.parametrize(
    ("second_endpoint", "token_mode"),
    [
        ("publish", "stale"),
        ("publications", "stale"),
        ("publish", "current"),
        ("publications", "current"),
        ("publish", "omitted"),
    ],
)
def test_repeated_and_cross_entry_publish_preserves_business_contract(
    client: TestClient,
    sessions: sessionmaker[Session],
    first_endpoint: str,
    second_endpoint: str,
    token_mode: str,
) -> None:
    domain_id, edit_revision = seed(sessions)
    url = f"/api/v1/domains/{domain_id}"
    first = client.post(
        f"{url}/{first_endpoint}", headers={"If-Edit-Match": str(edit_revision)}
    )
    assert_publish_result(first, first_endpoint, 1, edit_revision + 1)
    before = business_state(sessions)
    tokens = {"stale": edit_revision, "current": edit_revision + 1}
    response = client.post(
        f"{url}/{second_endpoint}",
        headers={}
        if token_mode == "omitted"
        else {"If-Edit-Match": str(tokens[token_mode])},
    )
    if token_mode == "stale":
        assert response.status_code == 409
        body = json.loads(response.text)
        assert body == {
            "code": "KG.REVISION_CONFLICT",
            "message": "KG.REVISION_CONFLICT",
            "params": {
                "resource": "HR",
                "expected": edit_revision,
                "actual": edit_revision + 1,
            },
            "data": None,
        }
        assert business_state(sessions) == before
    else:
        # 业务域允许再次发布，最新令牌或旧入口省略令牌均创建下一版本。
        assert_publish_result(response, second_endpoint, 2, edit_revision + 2)
        after = business_state(sessions)
        assert after["business_domain"][0]["status"] == ResourceStatus.PUBLISHED
        assert after["business_domain"][0]["current_revision"] == 2
        assert after["business_domain"][0]["edit_revision"] == edit_revision + 2
        assert [row["revision"] for row in after["domain_revision"]] == [1, 2]
        assert after["domain_revision"][0] == before["domain_revision"][0]
        assert (
            after["domain_revision"][1]["payload"]
            == before["domain_revision"][0]["payload"]
        )
        for table in ("domain_member", "model_resource", "resource_revision"):
            assert after[table] == before[table]


@pytest.mark.parametrize("endpoint", ["publish", "publications"])
def test_publish_openapi_declares_response_and_edit_token(
    client: TestClient, endpoint: str
) -> None:
    document = json.loads(client.get("/openapi.json").text)
    operation = document["paths"][f"/api/v1/domains/{{domain_id}}/{endpoint}"]["post"]
    assert "201" not in operation["responses"]
    response = operation["responses"]["200"]["content"]["application/json"]["schema"]
    result_ref = {"$ref": "#/components/schemas/DomainPublishResult"}
    if endpoint == "publications":
        assert response == {
            "$ref": "#/components/schemas/ApiResponse_DomainPublishResult_"
        }
        wrapper = document["components"]["schemas"]["ApiResponse_DomainPublishResult_"]
        assert set(wrapper["properties"]) == {"code", "message", "data"}
        assert wrapper["properties"]["code"]["default"] == "KG.OK"
        assert wrapper["properties"]["message"]["default"] == "OK"
        assert wrapper["properties"]["data"]["anyOf"] == [
            result_ref,
            {"type": "null"},
        ]
        for status in ("401", "403", "404", "409", "422"):
            error = operation["responses"][status]["content"]["application/json"][
                "schema"
            ]
            assert error == {"$ref": "#/components/schemas/ErrorResponse"}
        error_model = document["components"]["schemas"]["ErrorResponse"]
        assert set(error_model["properties"]) == {"code", "message", "params", "data"}
        assert error_model["properties"]["data"]["type"] == "null"
    else:
        assert response == result_ref
    result = document["components"]["schemas"]["DomainPublishResult"]
    assert set(result["required"]) == {"revision", "edit_revision"}
    assert set(result["properties"]) == {"revision", "edit_revision"}
    assert all(item["type"] == "integer" for item in result["properties"].values())
    token = next(
        item
        for item in operation["parameters"]
        if item["name"].lower() == "if-edit-match"
    )
    assert token["in"] == "header"
    assert token["required"] is (endpoint == "publications")
    if endpoint == "publications":
        assert token["schema"]["type"] == "integer"
        assert token["schema"]["minimum"] == 0
    else:
        assert token["schema"]["anyOf"] == [
            {"type": "integer", "minimum": 0},
            {"type": "null"},
        ]
