"""业务域发布的旧裸 JSON 响应与编辑令牌兼容契约。"""

from __future__ import annotations

import json
from collections.abc import Iterator
from pathlib import Path

import pytest
from app.api.errors import install_error_handler
from app.api.v1 import domains
from app.core.db import Base, get_session
from app.domain.domain_service import add_member, create_domain
from app.domain.iri_service import register_namespace
from app.domain.status_service import publish_resource
from app.domain.type_service import create_entity_type
from app.models.domain import BusinessDomain, DomainRevision
from app.models.enums import ResourceStatus
from app.schemas.domain import DomainCreate, DomainMemberAdd
from app.schemas.type import EntityTypeCreate
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, func, select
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


@pytest.mark.parametrize("with_token", [False, True])
def test_publish_keeps_legacy_raw_payload_and_freezes_members(
    client: TestClient,
    sessions: sessionmaker[Session],
    with_token: bool,
) -> None:
    domain_id, edit_revision = seed(sessions)
    response = client.post(
        f"/api/v1/domains/{domain_id}/publish",
        headers={"If-Edit-Match": str(edit_revision)} if with_token else {},
    )
    assert response.status_code == 200
    assert json.loads(response.text) == {
        "revision": 1,
        "edit_revision": edit_revision + 1,
    }
    with sessions() as session:
        domain = session.get(BusinessDomain, domain_id)
        assert domain is not None and domain.status == ResourceStatus.PUBLISHED
        assert domain.current_revision == 1
        assert domain.edit_revision == edit_revision + 1
        revision = session.scalar(select(DomainRevision))
        assert revision is not None
        assert revision.payload["members"][0]["pinned_revision"] == 1


@pytest.mark.parametrize("problem", ["stale", "empty", "missing"])
def test_publish_errors_preserve_envelope_and_do_not_advance_revision(
    client: TestClient,
    sessions: sessionmaker[Session],
    problem: str,
) -> None:
    domain_id, edit_revision = seed(sessions, member=problem != "empty")
    target = domain_id + 100 if problem == "missing" else domain_id
    token = edit_revision + 1 if problem == "stale" else edit_revision
    response = client.post(
        f"/api/v1/domains/{target}/publish",
        headers={"If-Edit-Match": str(token)},
    )
    expected = {
        "stale": (409, "KG.REVISION_CONFLICT"),
        "empty": (422, "KG.VALIDATION_VIOLATION"),
        "missing": (404, "KG.RESOURCE_NOT_FOUND"),
    }[problem]
    body = json.loads(response.text)
    assert (response.status_code, body["code"]) == expected
    assert body["data"] is None and isinstance(body["params"], dict)
    with sessions() as session:
        domain = session.get(BusinessDomain, domain_id)
        assert domain is not None and domain.status == ResourceStatus.DRAFT
        assert domain.current_revision == 0
        assert domain.edit_revision == edit_revision
        assert session.scalar(select(func.count()).select_from(DomainRevision)) == 0


def test_publish_openapi_declares_both_revision_fields(client: TestClient) -> None:
    document = json.loads(client.get("/openapi.json").text)
    operation = document["paths"]["/api/v1/domains/{domain_id}/publish"]["post"]
    response = operation["responses"]["200"]["content"]["application/json"]["schema"]
    assert response == {"$ref": "#/components/schemas/DomainPublishResult"}
    result = document["components"]["schemas"]["DomainPublishResult"]
    assert set(result["required"]) == {"revision", "edit_revision"}
    assert set(result["properties"]) == {"revision", "edit_revision"}
    assert all(item["type"] == "integer" for item in result["properties"].values())
    token = next(
        item for item in operation["parameters"] if item["name"] == "if-edit-match"
    )
    assert token["in"] == "header" and not token["required"]
