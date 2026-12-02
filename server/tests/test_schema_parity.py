"""Migration-created schemas must retain the ORM's integrity guarantees."""

from __future__ import annotations

import os
import subprocess
import sys
from pathlib import Path

import pytest
from alembic.autogenerate import compare_metadata
from alembic.migration import MigrationContext
from app.core.db import Base
from app.models.account import AuthToken, User
from app.models.enums import AuthTokenKind, UserRole, UserStatus
from app.models.extraction import GraphRevision
from sqlalchemy import Engine, create_engine, inspect, text
from sqlalchemy.dialects import postgresql, sqlite
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from sqlalchemy.schema import CreateIndex, CreateTable

SERVER = Path(__file__).resolve().parents[1]


def _migrate(
    url: str, direction: str, revision: str
) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        [sys.executable, "-m", "alembic", direction, revision],
        cwd=SERVER,
        env={
            **os.environ,
            "KG_ENVIRONMENT": "development",
            "KG_DATABASE_URL": url,
            "KG_CREATE_TABLES_ON_STARTUP": "false",
            "KG_KNOWLEDGE_WORKERS_ENABLED": "false",
        },
        capture_output=True,
        text=True,
        timeout=90,
    )


def _upgrade(url: str, revision: str = "head") -> None:
    result = _migrate(url, "upgrade", revision)
    assert result.returncode == 0, result.stderr


@pytest.fixture()
def migrated(tmp_path: Path) -> Engine:
    url = f"sqlite:///{tmp_path}/migration.sqlite"
    _upgrade(url)
    return create_engine(url)


def test_empty_migration_schema_matches_metadata(migrated: Engine) -> None:
    try:
        with migrated.connect() as connection:
            context = MigrationContext.configure(
                connection, opts={"compare_type": True}
            )
            assert compare_metadata(context, Base.metadata) == []
        for table, expected in [
            ("app_user", {"ck_user_role", "ck_user_status"}),
            ("auth_token", {"ck_token_kind"}),
        ]:
            assert {
                item["name"] for item in inspect(migrated).get_check_constraints(table)
            } == expected
    finally:
        migrated.dispose()


def test_migrated_current_graph_is_unique_and_switch_is_atomic(
    migrated: Engine,
) -> None:
    try:
        # SQLite does not enable FK enforcement on this independent fixture engine;
        # this test isolates the partial index from unrelated pipeline setup.
        with migrated.begin() as connection:
            connection.execute(
                text(
                    "INSERT INTO graph_revision (id, run_id, is_current, publishable) "
                    "VALUES (1, 1, true, true), (2, 2, false, true), "
                    "(3, 3, false, true)"
                )
            )
        with pytest.raises(IntegrityError), migrated.begin() as connection:
            connection.execute(
                text("UPDATE graph_revision SET is_current = true WHERE id = 2")
            )
        with migrated.connect() as connection:
            assert connection.execute(
                text("SELECT id FROM graph_revision WHERE is_current = true")
            ).scalars().all() == [1]
        with migrated.begin() as connection:
            connection.execute(
                text("UPDATE graph_revision SET is_current = false WHERE id = 1")
            )
            connection.execute(
                text("UPDATE graph_revision SET is_current = true WHERE id = 2")
            )
        with migrated.connect() as connection:
            assert connection.execute(
                text("SELECT id FROM graph_revision WHERE is_current = true")
            ).scalars().all() == [2]
    finally:
        migrated.dispose()


def test_duplicate_current_graph_blocks_upgrade_without_changing_rows(
    tmp_path: Path,
) -> None:
    url = f"sqlite:///{tmp_path}/duplicates.sqlite"
    _upgrade(url, "0024_ontology_synonyms")
    engine = create_engine(url)
    try:
        with engine.begin() as connection:
            connection.execute(
                text(
                    "INSERT INTO graph_revision (id, run_id, is_current, publishable) "
                    "VALUES (1, 1, true, true), (2, 2, true, true)"
                )
            )
        result = _migrate(url, "upgrade", "head")
        assert result.returncode != 0
        assert "graph_current_not_unique" in result.stderr
        with engine.connect() as connection:
            assert (
                connection.scalar(
                    text("SELECT count(*) FROM graph_revision WHERE is_current = true")
                )
                == 2
            )
            assert (
                connection.scalar(text("SELECT version_num FROM alembic_version"))
                == "0024_ontology_synonyms"
            )
    finally:
        engine.dispose()


@pytest.mark.parametrize("valid", [True, False])
def test_existing_current_graph_index_is_verified(tmp_path: Path, valid: bool) -> None:
    url = f"sqlite:///{tmp_path}/existing.sqlite"
    _upgrade(url, "0024_ontology_synonyms")
    engine = create_engine(url)
    try:
        with engine.begin() as connection:
            unique = "UNIQUE " if valid else ""
            connection.execute(
                text(
                    f"CREATE {unique}INDEX uq_graph_current "
                    "ON graph_revision (is_current) WHERE is_current = 1"
                )
            )
        result = _migrate(url, "upgrade", "head")
        assert (result.returncode == 0) is valid, result.stderr
        if not valid:
            assert "graph_current_index_mismatch" in result.stderr
    finally:
        engine.dispose()


def test_graph_index_downgrade_upgrade_retains_data(migrated: Engine) -> None:
    url = str(migrated.url)
    try:
        with migrated.begin() as connection:
            connection.execute(
                text(
                    "INSERT INTO graph_revision (id, run_id, is_current, publishable) "
                    "VALUES (1, 1, true, true)"
                )
            )
        result = _migrate(url, "downgrade", "0024_ontology_synonyms")
        assert result.returncode == 0, result.stderr
        assert "uq_graph_current" not in {
            item["name"] for item in inspect(migrated).get_indexes("graph_revision")
        }
        _upgrade(url)
        with migrated.connect() as connection:
            assert (
                connection.scalar(
                    text("SELECT is_current FROM graph_revision WHERE id = 1")
                )
                == 1
            )
    finally:
        migrated.dispose()


@pytest.mark.parametrize("dialect", [sqlite.dialect(), postgresql.dialect()])
def test_integrity_ddl_has_supported_dialect_types(dialect: object) -> None:
    for table, columns in [
        (User.__table__, ("role", "status")),
        (AuthToken.__table__, ("kind",)),
    ]:
        ddl = str(CreateTable(table).compile(dialect=dialect))
        for column in columns:
            assert f"{column} VARCHAR(16)" in ddl
    index = next(
        index
        for index in GraphRevision.__table__.indexes
        if index.name == "uq_graph_current"
    )
    ddl = str(CreateIndex(index).compile(dialect=dialect))
    assert "CREATE UNIQUE INDEX uq_graph_current" in ddl
    assert "WHERE is_current" in ddl


def test_account_enums_roundtrip_on_migrated_schema(migrated: Engine) -> None:
    try:
        with Session(migrated) as session:
            user = User(
                username="parity",
                email="parity@example.org",
                password_hash="unused",
                role=UserRole.EDITOR,
                status=UserStatus.ACTIVE,
            )
            session.add(user)
            session.commit()
            session.expire_all()
            assert user.role is UserRole.EDITOR
            assert user.status is UserStatus.ACTIVE
        assert AuthToken.__table__.c.kind.type.enums == [
            item.name for item in AuthTokenKind
        ]
    finally:
        migrated.dispose()
