"""API-01：元数据生成契约、历史 JSON 兼容与 HTTP 序列化回归。"""

from __future__ import annotations

import json
from collections.abc import Iterator
from copy import deepcopy
from pathlib import Path
from typing import Any

import pytest
from app.api.errors import install_error_handler
from app.api.v1.metadata import router
from app.core.db import Base, get_session
from app.domain.metadata_service import _build_diff
from app.models.data_access import (
    Datasource,
    Mapping,
    MappingRevision,
    MetadataSnapshot,
)
from app.models.domain import Ontology
from app.schemas.metadata import Catalog, CatalogDiff, MetadataSnapshotOut
from fastapi import FastAPI
from fastapi.testclient import TestClient
from pydantic import ValidationError
from sqlalchemy import create_engine, text
from sqlalchemy.orm import Session, sessionmaker

PREFIX = "/api/v1/datasources"


@pytest.fixture()
def sessions(tmp_path: Path) -> Iterator[sessionmaker[Session]]:
    engine = create_engine(
        f"sqlite:///{tmp_path}/metadata-contract.db",
        connect_args={"check_same_thread": False},
    )
    Base.metadata.create_all(
        engine, tables=[Datasource.__table__, MetadataSnapshot.__table__]
    )
    try:
        yield sessionmaker(engine, expire_on_commit=False)
    finally:
        engine.dispose()


@pytest.fixture()
def client(sessions: sessionmaker[Session]) -> Iterator[TestClient]:
    # 只挂真实元数据路由，跳过主应用 lifespan，不访问开发数据库。
    app = FastAPI()
    app.include_router(router, prefix="/api/v1")
    install_error_handler(app)

    def test_session() -> Iterator[Session]:
        with sessions() as session:
            yield session

    app.dependency_overrides[get_session] = test_session
    with TestClient(app) as test_client:
        yield test_client


def historical_catalog() -> dict[str, Any]:
    """0076737 与当前 _collect_catalog 共同使用的持久化 JSON 形状。"""
    return {
        "schemas": [
            {
                "schema": "analytics",
                "tables": [
                    {
                        "name": "employee",
                        "type": "table",
                        "columns": [
                            {
                                "name": "id",
                                "type": "INTEGER",
                                "nullable": False,
                                "primary_key": True,
                                "foreign_key": None,
                            },
                            {
                                "name": "company_id",
                                "type": "INTEGER",
                                "nullable": True,
                                "primary_key": False,
                                "foreign_key": "company.id",
                            },
                        ],
                    },
                    {"name": "employee_view", "type": "view", "columns": []},
                ],
            }
        ],
        "table_count": 2,
        "column_count": 2,
    }


def test_reference_http_filters_schema_and_retains_legacy_table_query(
    client: TestClient, sessions: sessionmaker[Session]
) -> None:
    with sessions() as session:
        Base.metadata.create_all(
            session.get_bind(),
            tables=[Ontology.__table__, Mapping.__table__, MappingRevision.__table__],
        )
        ontology = Ontology(name="Orders", iri="https://example.org/Orders")
        session.add(ontology)
        session.flush()
        mapping = Mapping(name="SalesOrders", ontology_id=ontology.id)
        session.add(mapping)
        session.flush()
        session.add(
            MappingRevision(
                mapping_id=mapping.id,
                revision=0,
                onto_version=1,
                entity_maps=[{"schema": "sales", "table": "orders"}],
                rel_maps=[],
            )
        )
        session.commit()
    url = f"{PREFIX}/metadata/tables/orders/references"
    for params in ({}, {"schema": "sales"}):
        response = client.get(url, params=params)
        assert response.status_code == 200
        data = response.json()
        assert data["schema"] == params.get("schema")
        assert data["scope"] == "CANDIDATE_ACROSS_DATASOURCES"
        assert data["references"][0]["schemas"] == ["sales"]
        assert data["references"][0]["revisions"] == [0]
    response = client.get(url, params={"schema": "archive"})
    assert response.status_code == 200
    assert response.json()["references"] == []
    assert client.get(url, params={"schema": ""}).status_code == 422


@pytest.mark.parametrize("has_diff", [False, True])
def test_historical_snapshot_keeps_fields_and_schema_aliases(
    client: TestClient, sessions: sessionmaker[Session], has_diff: bool
) -> None:
    catalog = historical_catalog()
    previous = deepcopy(catalog)
    previous["schemas"][0]["tables"][0]["columns"][1]["type"] = "TEXT"
    previous["schemas"][0]["tables"][0]["columns"].append(
        {
            "name": "retired",
            "type": "TEXT",
            "nullable": True,
            "primary_key": False,
            "foreign_key": None,
        }
    )
    previous["schemas"][0]["tables"][1]["name"] = "retired_view"
    diff = _build_diff(previous, catalog) if has_diff else None
    with sessions() as session:
        datasource = Datasource(name="historical-source", kind="sqlite", params={})
        session.add(datasource)
        session.flush()
        snapshot = MetadataSnapshot(
            datasource_id=datasource.id, revision=2, catalog=catalog, diff=diff
        )
        session.add(snapshot)
        session.commit()
        datasource_id, snapshot_id = datasource.id, snapshot.id
        session.expire_all()
        stored = session.get(MetadataSnapshot, snapshot_id)
        assert stored is not None
        typed = MetadataSnapshotOut.model_validate(stored)
        assert isinstance(typed.catalog, Catalog)
        assert typed.catalog.schemas[0].db_schema == "analytics"
        assert isinstance(typed.diff, CatalogDiff) if has_diff else typed.diff is None
        dumped = typed.model_dump(mode="json", by_alias=True, exclude_unset=True)
        assert dumped["catalog"] == catalog
        assert dumped["diff"] == diff

    for url in (
        f"{PREFIX}/metadata/{snapshot_id}",
        f"{PREFIX}/{datasource_id}/metadata/latest",
    ):
        response = client.get(url)
        assert response.status_code == 200
        body = json.loads(response.text)  # 绕过 conftest 的自动解包。
        assert body["code"] == "KG.OK"
        assert body["message"] == "OK"
        payload = body["data"]
        assert payload["id"] == snapshot_id
        assert payload["datasource_id"] == datasource_id
        assert payload["revision"] == 2
        assert payload["captured_at"] == dumped["captured_at"]
        assert payload["catalog"] == catalog
        if diff is None:
            assert payload["diff"] is None
        else:
            # 可选 details 在真实 HTTP 中补 null；已有字段和值完整保留。
            expected = {
                **diff,
                "tables": [{"details": None, **entry} for entry in diff["tables"]],
                "columns": [{"details": None, **entry} for entry in diff["columns"]],
            }
            assert payload["diff"] == expected
            modified = next(
                entry
                for entry in payload["diff"]["columns"]
                if entry["type"] == "modified"
            )
            assert modified["details"] == "TEXT -> INTEGER"
            assert modified["schema"] == "analytics"


def test_capture_http_keeps_tables_views_columns_and_diff(
    client: TestClient, sessions: sessionmaker[Session], tmp_path: Path
) -> None:
    source_path = tmp_path / "metadata-source.db"
    source_engine = create_engine(f"sqlite:///{source_path}")
    try:
        with source_engine.begin() as connection:
            connection.execute(text("CREATE TABLE company (id INTEGER PRIMARY KEY)"))
            connection.execute(
                text(
                    "CREATE TABLE employee (id INTEGER PRIMARY KEY, "
                    "company_id INTEGER NOT NULL REFERENCES company(id), name TEXT)"
                )
            )
            connection.execute(
                text("CREATE VIEW employee_view AS SELECT name FROM employee")
            )
        with sessions() as session:
            datasource = Datasource(
                name="capture-source",
                kind="sqlite",
                params={"database": str(source_path)},
            )
            session.add(datasource)
            session.commit()
            datasource_id = datasource.id

        response = client.post(f"{PREFIX}/{datasource_id}/metadata/capture")
        assert response.status_code == 201
        body = json.loads(response.text)
        assert body["code"] == "KG.OK"
        first = body["data"]
        assert first["diff"] is None
        assert first["revision"] == 1
        assert first["catalog"]["table_count"] == 3
        assert first["catalog"]["column_count"] == 5
        schema = first["catalog"]["schemas"][0]
        assert schema["schema"] == "main"
        assert "db_schema" not in schema
        tables = {table["name"]: table for table in schema["tables"]}
        assert tables["employee_view"]["type"] == "view"
        columns = {column["name"]: column for column in tables["employee"]["columns"]}
        assert columns["id"]["primary_key"] is True
        assert columns["name"]["nullable"] is True
        assert columns["company_id"] == {
            "name": "company_id",
            "type": "INTEGER",
            "nullable": False,
            "primary_key": False,
            "foreign_key": "company.id",
        }

        with source_engine.begin() as connection:
            connection.execute(text("ALTER TABLE employee ADD COLUMN email TEXT"))
            connection.execute(text("DROP VIEW employee_view"))
        response = client.post(f"{PREFIX}/{datasource_id}/metadata/capture")
        assert response.status_code == 201
        second = json.loads(response.text)["data"]
        assert second["revision"] == 2
        assert second["catalog"]["table_count"] == 2
        assert second["catalog"]["column_count"] == 5
        assert second["diff"]["summary"] == {
            "tables_added": 0,
            "tables_removed": 1,
            "columns_added": 1,
            "columns_removed": 1,
            "columns_modified": 0,
        }
        assert second["diff"]["tables"] == [
            {
                "name": "employee_view",
                "type": "removed",
                "schema": "main",
                "details": None,
            }
        ]
        assert any(
            entry["schema"] == "main"
            and entry["table"] == "employee"
            and entry["column"] == "email"
            and entry["type"] == "added"
            for entry in second["diff"]["columns"]
        )
        for snapshot in (first, second):
            response = client.get(f"{PREFIX}/metadata/{snapshot['id']}")
            assert response.status_code == 200
            assert json.loads(response.text)["data"] == snapshot
    finally:
        source_engine.dispose()


@pytest.mark.parametrize("invalid_field", ["column", "summary"])
def test_snapshot_rejects_invalid_nested_contract(invalid_field: str) -> None:
    catalog = historical_catalog()
    diff = _build_diff({"schemas": []}, catalog)
    if invalid_field == "column":
        catalog["schemas"][0]["tables"][0]["columns"][0]["name"] = 7
        expected_location = ("catalog", "schemas", 0, "tables", 0, "columns", 0, "name")
    else:
        diff["summary"]["tables_added"] = "invalid"
        expected_location = ("diff", "summary", "tables_added")
    with pytest.raises(ValidationError) as error:
        MetadataSnapshotOut.model_validate(
            {
                "id": 1,
                "datasource_id": 1,
                "revision": 1,
                "captured_at": "2026-12-01T00:00:00Z",
                "catalog": catalog,
                "diff": diff,
            }
        )
    assert expected_location in {item["loc"] for item in error.value.errors()}


def test_metadata_openapi_references_nested_models(client: TestClient) -> None:
    schemas = client.app.openapi()["components"]["schemas"]
    snapshot = schemas["MetadataSnapshotOut"]["properties"]
    assert snapshot["catalog"] == {"$ref": "#/components/schemas/Catalog"}
    assert snapshot["diff"]["anyOf"] == [
        {"$ref": "#/components/schemas/CatalogDiff"},
        {"type": "null"},
    ]
    assert schemas["Catalog"]["properties"]["schemas"]["items"] == {
        "$ref": "#/components/schemas/SchemaInfo"
    }
    for model in ("SchemaInfo", "DiffEntry", "DiffColumnEntry"):
        assert schemas[model]["properties"]["schema"]["type"] == "string"
        assert "db_schema" not in schemas[model]["properties"]
    summary = schemas["CatalogDiff"]["properties"]["summary"]
    assert summary["additionalProperties"] == {"type": "integer"}
