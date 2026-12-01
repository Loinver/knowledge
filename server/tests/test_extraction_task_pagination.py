"""Task pagination HTTP contract, including the legacy array endpoint."""

from __future__ import annotations

import json
from collections.abc import Iterator
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any

import pytest
from app.api.errors import install_error_handler
from app.api.v1 import extraction
from app.core.db import Base, get_session
from app.models.extraction import ExtractionTask
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker

URL = "/api/v1/extraction/tasks"


@pytest.fixture()
def sessions(tmp_path: Path) -> Iterator[sessionmaker[Session]]:
    engine = create_engine(
        f"sqlite:///{tmp_path}/pagination.db",
        connect_args={"check_same_thread": False},
    )
    Base.metadata.create_all(engine)
    yield sessionmaker(engine, expire_on_commit=False)
    engine.dispose()


@pytest.fixture()
def client(sessions: sessionmaker[Session]) -> Iterator[TestClient]:
    app = FastAPI()
    app.include_router(extraction.router, prefix="/api/v1")
    install_error_handler(app)

    def session_override() -> Iterator[Session]:
        with sessions() as session:
            yield session

    app.dependency_overrides[get_session] = session_override
    with TestClient(app) as test_client:
        yield test_client


def seed(sessions: sessionmaker[Session], count: int) -> None:
    with sessions() as session:
        session.add_all(
            ExtractionTask(
                id=task_id,
                mapping_revision_id=101,
                datasource_id=5,
                namespace="https://example.org/kg/",
                owner_id="private-owner",
                lease_expires_at=datetime.now(UTC) + timedelta(minutes=1),
            )
            for task_id in range(1, count + 1)
        )
        session.commit()


def payload(client: TestClient, url: str) -> Any:
    response = client.get(url)
    assert response.status_code == 200
    body = json.loads(response.text)
    assert body["code"] == "KG.OK"
    assert body["message"] == "OK"
    return body["data"]


def test_pages_cover_all_rows_once_and_keep_total(
    client: TestClient, sessions: sessionmaker[Session]
) -> None:
    seed(sessions, 43)
    ids = []
    for page, count in [(1, 20), (2, 20), (3, 3), (4, 0)]:
        data = payload(client, f"{URL}/page?page={page}&page_size=20")
        assert set(data) == {"items", "total", "page", "page_size"}
        assert (data["total"], data["page"], data["page_size"]) == (43, page, 20)
        assert len(data["items"]) == count
        ids.extend(item["id"] for item in data["items"])
        for item in data["items"]:
            assert "owner_id" not in item
            assert "lease_expires_at" not in item
    assert ids == list(range(43, 0, -1))


def test_empty_database_and_out_of_range_pages_keep_metadata(
    client: TestClient,
) -> None:
    for page in [1, 8]:
        assert payload(client, f"{URL}/page?page={page}&page_size=3") == {
            "items": [],
            "total": 0,
            "page": page,
            "page_size": 3,
        }


def test_default_and_maximum_page_sizes(
    client: TestClient, sessions: sessionmaker[Session]
) -> None:
    seed(sessions, 201)
    default = payload(client, f"{URL}/page")
    assert (default["page"], default["page_size"], default["total"]) == (1, 50, 201)
    assert len(default["items"]) == 50
    maximum = payload(client, f"{URL}/page?page_size=200")
    assert len(maximum["items"]) == 200
    last = payload(client, f"{URL}/page?page=201&page_size=1")
    assert [item["id"] for item in last["items"]] == [1]
    assert last["total"] == 201


@pytest.mark.parametrize("endpoint", [URL, f"{URL}/page"])
@pytest.mark.parametrize(
    "query",
    [
        "page=0",
        "page=-1",
        "page=1.5",
        "page=invalid",
        "page_size=0",
        "page_size=-1",
        "page_size=201",
        "page_size=2.5",
        "page_size=invalid",
    ],
)
def test_pagination_parameters_are_constrained(
    client: TestClient, endpoint: str, query: str
) -> None:
    response = client.get(f"{endpoint}?{query}")
    assert response.status_code == 422
    body = json.loads(response.text)
    assert body["code"] == "KG.INVALID_REQUEST"
    assert body["data"] is None


def test_legacy_array_and_detail_endpoints_remain_compatible(
    client: TestClient, sessions: sessionmaker[Session]
) -> None:
    seed(sessions, 23)
    assert len(payload(client, URL)) == 23
    for page in [1, 2, 3]:
        query = f"?page={page}&page_size=20"
        legacy = payload(client, URL + query)
        paginated = payload(client, URL + "/page" + query)
        assert isinstance(legacy, list)
        assert legacy == paginated["items"]
    assert payload(client, f"{URL}/23")["id"] == 23


def test_paginated_rows_keep_live_progress_serialization(
    client: TestClient,
    sessions: sessionmaker[Session],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    seed(sessions, 1)
    with sessions() as session:
        task = session.get(ExtractionTask, 1)
        assert task is not None
        task.status = "RUNNING"
        task.progress = {"phase": "READ"}
        session.commit()
    live = {"phase": "TRANSFORM", "entity_count": 7}
    monkeypatch.setattr(extraction, "live_progress", lambda *_args: live)
    for url in [URL, f"{URL}/page"]:
        data = payload(client, url)
        items = data if isinstance(data, list) else data["items"]
        assert items[0]["status"] == "RUNNING"
        assert items[0]["progress"] == live
