"""类型发布须冻结页面已查看的编辑修订，兼容无令牌的旧调用方。"""

from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor
from threading import Barrier
from typing import Any

import pytest
from app.core.error_codes import ErrorCode
from app.core.errors import KGError
from app.domain.status_service import publish_resource
from app.models.enums import ResourceStatus
from app.models.resource import ModelResource, ResourceRevision
from sqlalchemy import func, select

from test_asset_audit import Harness
from test_asset_audit import h as h


def create_target(harness: Harness, kind: str) -> tuple[str, dict[str, Any]]:
    namespace = harness.call(
        "POST",
        "/namespaces",
        json={"prefix": "review", "iri": "https://example.org/review#"},
    )
    assert namespace.status_code == 201, namespace.text
    namespace_id = namespace.json()["id"]
    entity = harness.call(
        "POST",
        "/entity-types",
        json={
            "name": "ReviewEntity",
            "namespace_id": namespace_id,
            "label_i18n": {"en-US": "Reviewed content"},
            "data_props": [{"name": "title", "datatype": "string"}],
        },
    )
    assert entity.status_code == 201, entity.text
    if kind == "entity":
        return "entity-types", entity.json()
    relation = harness.call(
        "POST",
        "/relations",
        json={
            "name": "ReviewRelation",
            "namespace_id": namespace_id,
            "label_i18n": {"en-US": "Reviewed content"},
            "domain_spec": {"type_id": entity.json()["id"]},
            "range_spec": {"type_id": entity.json()["id"]},
            "enable_attributes": kind == "association",
            "attribute_defs": [{"name": "title", "datatype": "string"}]
            if kind == "association"
            else [],
        },
    )
    assert relation.status_code == 201, relation.text
    return "relations", relation.json()


def publish(harness: Harness, path: str, token: int | str | None) -> Any:
    headers = harness.headers()
    if token is not None:
        headers["If-Edit-Match"] = str(token)
    return harness.client.post(f"/api/v1/{path}/publish", headers=headers)


@pytest.mark.parametrize("kind", ["entity", "relation", "association"])
def test_stale_publish_leaves_draft_and_owned_snapshots_unchanged(
    h: Harness,
    kind: str,
) -> None:
    area, original = create_target(h, kind)
    path = f"{area}/{original['id']}"
    changed = h.call(
        "PUT",
        f"/{path}",
        json={
            "if_match": original["current_revision"],
            "edit_revision": original["edit_revision"],
            "label_i18n": {"en-US": "Changed by the other session"},
        },
    )
    assert changed.status_code == 200, changed.text
    latest = changed.json()
    response = publish(h, path, original["edit_revision"])
    assert response.status_code == 409, response.text
    assert response.json()["code"] == "KG.REVISION_CONFLICT"
    assert response.json()["params"]["expected"] == original["edit_revision"]
    assert response.json()["params"]["actual"] == latest["edit_revision"]
    with h.sessions() as session:
        resource = session.get(ModelResource, original["id"])
        assert resource is not None
        assert resource.status == ResourceStatus.DRAFT
        assert resource.current_revision == 0
        assert resource.edit_revision == latest["edit_revision"]
        assert session.scalar(select(func.count()).select_from(ResourceRevision)) == 0
    # Reading does not replay publication; this explicit request publishes it.
    reviewed = h.call("GET", f"/{path}").json()
    published = publish(h, path, reviewed["edit_revision"])
    assert published.status_code == 200, published.text
    with h.sessions() as session:
        snapshot = session.scalar(
            select(ResourceRevision).where(
                ResourceRevision.resource_id == original["id"],
                ResourceRevision.revision == published.json()["revision"],
            )
        )
        assert snapshot is not None
        assert snapshot.payload["label_i18n"] == latest["label_i18n"]
    repeated = publish(h, path, reviewed["edit_revision"])
    assert repeated.status_code == 409
    assert repeated.json()["code"] == "KG.ALREADY_PUBLISHED"


@pytest.mark.parametrize("kind", ["entity", "relation"])
def test_legacy_publish_without_header_preserves_compatibility(
    h: Harness, kind: str
) -> None:
    area, original = create_target(h, kind)
    path = f"{area}/{original['id']}"
    edited = h.call(
        "PUT",
        f"/{path}",
        json={
            "if_match": 0,
            "edit_revision": original["edit_revision"],
            "label_i18n": {"en-US": "Legacy latest"},
        },
    )
    assert edited.status_code == 200
    response = publish(h, path, None)
    assert response.status_code == 200, response.text
    assert response.json()["revision"] == 1


@pytest.mark.parametrize("kind", ["entity", "relation"])
@pytest.mark.parametrize("token", ["-1", "invalid"])
def test_invalid_header_cannot_publish(h: Harness, kind: str, token: str) -> None:
    area, original = create_target(h, kind)
    response = publish(h, f"{area}/{original['id']}", token)
    assert response.status_code == 422, response.text
    with h.sessions() as session:
        assert session.scalar(select(func.count()).select_from(ResourceRevision)) == 0


@pytest.mark.parametrize("kind", ["entity", "relation", "association"])
def test_atomic_claim_rejects_stale_loaded_resource(h: Harness, kind: str) -> None:
    area, original = create_target(h, kind)
    with h.sessions() as stale:
        resource = stale.get(ModelResource, original["id"])
        assert resource is not None
        stale.commit()
        response = h.call(
            "PUT",
            f"/{area}/{resource.id}",
            json={
                "if_match": 0,
                "edit_revision": original["edit_revision"],
                "label_i18n": {"en-US": "Concurrent edit"},
            },
        )
        assert response.status_code == 200
        # The ORM object still carries the old value; SQL must check the live row.
        assert resource.edit_revision == original["edit_revision"]
        with pytest.raises(KGError) as exc:
            publish_resource(stale, resource, if_edit_match=original["edit_revision"])
        assert exc.value.code == ErrorCode.REVISION_CONFLICT
        stale.rollback()


@pytest.mark.parametrize("kind", ["entity", "relation"])
def test_concurrent_publishers_create_one_snapshot(h: Harness, kind: str) -> None:
    _, original = create_target(h, kind)
    barrier = Barrier(2)

    def attempt() -> str:
        with h.sessions() as session:
            resource = session.get(ModelResource, original["id"])
            assert resource is not None
            session.commit()
            barrier.wait(timeout=5)
            try:
                publish_resource(
                    session, resource, if_edit_match=original["edit_revision"]
                )
                session.commit()
                return "PUBLISHED"
            except KGError as cause:
                session.rollback()
                return cause.code.value

    with ThreadPoolExecutor(max_workers=2) as pool:
        outcomes = list(pool.map(lambda _: attempt(), range(2)))
    assert sorted(outcomes) == ["KG.ALREADY_PUBLISHED", "PUBLISHED"]
    with h.sessions() as session:
        count = session.scalar(
            select(func.count())
            .select_from(ResourceRevision)
            .where(
                ResourceRevision.resource_id == original["id"],
            )
        )
        assert count == 1


def test_publish_header_is_optional_in_openapi(h: Harness) -> None:
    spec = h.client.app.openapi()
    for path in (
        "/api/v1/entity-types/{type_id}/publish",
        "/api/v1/relations/{relation_id}/publish",
    ):
        parameter = next(
            p
            for p in spec["paths"][path]["post"]["parameters"]
            if p["name"] == "If-Edit-Match"
        )
        assert parameter["in"] == "header"
        assert parameter["required"] is False
