"""Finite leases reject stale publication and recover only known expired claims."""

from __future__ import annotations

import threading
from collections.abc import Iterator
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta
from pathlib import Path
from types import SimpleNamespace
from typing import Any

import pytest
from app.api import extraction_runtime as tasks
from app.core.db import Base
from app.core.errors import ErrorCode, KGError
from app.domain import extraction_task_ownership as ownership
from app.domain import extraction_task_service as task_service
from app.domain.extraction_service import get_current_graph, start_run
from app.models.extraction import ExtractionRun, ExtractionTask
from app.semantics.rdflib_rules import RdflibRuleSemantics
from sqlalchemy import Engine, create_engine, func, inspect, select, text, update
from sqlalchemy.orm import Session

from test_extraction_task_lifecycle import _child, _pending, _seed
from test_schema_parity import _migrate, _upgrade

type Seeded = tuple[Engine, int, int, int]


@pytest.fixture()
def seeded(tmp_path: Path) -> Iterator[Seeded]:
    engine = create_engine(f"sqlite:///{tmp_path}/meta.sqlite")
    Base.metadata.create_all(engine)
    revision, source = _seed(engine, tmp_path / "source.sqlite")
    with Session(engine) as session:
        baseline = start_run(session, revision, source, semantics=RdflibRuleSemantics())
        session.commit()
        baseline_id = baseline.id
        graph_id = get_current_graph(session).id
        task_id = _pending(session, revision, source)
    try:
        yield engine, task_id, baseline_id, graph_id
    finally:
        tasks.stop_engine(engine)
        engine.dispose()


def test_independent_engines_compete_for_one_durable_claim(seeded: Seeded) -> None:
    engine, task_id, _, _ = seeded
    barrier = threading.Barrier(2)
    now = datetime.now(UTC)

    def claim(owner: str) -> bool:
        independent = create_engine(engine.url)
        try:
            with Session(independent) as session:
                barrier.wait(timeout=5)
                won = ownership.claim_task(
                    session, task_id, owner, now, now + timedelta(minutes=1)
                )
                session.commit()
                return won
        finally:
            independent.dispose()

    with ThreadPoolExecutor(max_workers=2) as pool:
        results = list(pool.map(claim, ["first", "second"]))
    assert sorted(results) == [False, True]
    with Session(engine) as session:
        task = session.get(ExtractionTask, task_id)
        assert task.status == "RUNNING"
        assert task.owner_id == ["first", "second"][results.index(True)]


def test_only_claiming_engine_can_cancel_before_publication(
    seeded: Seeded, monkeypatch: pytest.MonkeyPatch
) -> None:
    engine, task_id, _, graph_id = seeded
    other = create_engine(engine.url)
    candidate_ready = threading.Event()
    release = threading.Event()
    semantics = RdflibRuleSemantics()
    # A second scheduler can have accepted this ID before the first worker claimed it.
    queued = tasks._TaskControl(threading.Event())
    monkeypatch.setitem(tasks._controls, (other, task_id), queued)

    def pause_after_candidate(*args: Any, **kwargs: Any) -> ExtractionRun:
        run = start_run(*args, **kwargs)
        candidate_ready.set()
        assert release.wait(10)
        return run

    monkeypatch.setattr(tasks, "start_run", pause_after_candidate)
    try:
        with ThreadPoolExecutor(max_workers=1) as pool:
            worker = pool.submit(
                tasks._run_task, task_id, threading.Event(), engine, semantics=semantics
            )
            try:
                assert candidate_ready.wait(10)
                with Session(other) as observer, pytest.raises(KGError) as rejected:
                    tasks.cancel_task(observer, task_id)
                assert rejected.value.code == ErrorCode.INVALID_REQUEST
                assert rejected.value.params == {
                    "reason": "task_worker_not_available",
                    "task_id": task_id,
                }
                assert not queued.cancel.is_set()
                with Session(engine) as owner:
                    assert tasks.cancel_task(owner, task_id).status == "RUNNING"
                    owner.commit()
            finally:
                release.set()
            worker.result(timeout=10)
    finally:
        other.dispose()
    with Session(engine) as session:
        task = tasks.get_task(session, task_id)
        assert task.status == "CANCELLED"
        assert task.run_id is not None
        assert session.get(ExtractionRun, task.run_id).status == "CANCELLED"
        assert get_current_graph(session).id == graph_id
        assert task.watermark is None


@pytest.mark.parametrize("late_stage", ["candidate", "publication"])
def test_deadline_rolls_back_candidate_and_preserves_current(
    seeded: Seeded, monkeypatch: pytest.MonkeyPatch, late_stage: str
) -> None:
    engine, task_id, baseline_id, graph_id = seeded
    clock = [0.0]
    monkeypatch.setattr(tasks, "time", SimpleNamespace(monotonic=lambda: clock[0]))
    monkeypatch.setattr(
        tasks,
        "get_settings",
        lambda: SimpleNamespace(extraction_task_timeout_seconds=1),
    )
    original = (
        tasks.start_run
        if late_stage == "candidate"
        else task_service._publish_graph_revision
    )

    def late(*args: Any, **kwargs: Any) -> Any:
        result = original(*args, **kwargs)
        clock[0] = 2.0
        return result

    monkeypatch.setattr(
        tasks if late_stage == "candidate" else task_service,
        "start_run" if late_stage == "candidate" else "_publish_graph_revision",
        late,
    )
    tasks._run_task(task_id, threading.Event(), engine, semantics=RdflibRuleSemantics())
    with Session(engine) as session:
        task = session.get(ExtractionTask, task_id)
        assert task.status == "FAILED"
        assert task.error == "task_deadline_exceeded"
        assert task.run_id is None and task.watermark is None
        assert get_current_graph(session).id == graph_id
        assert session.scalars(select(ExtractionRun.id)).all() == [baseline_id]
    assert (engine, task_id) not in tasks._controls
    assert (engine, task_id) not in tasks._progress_memory


@pytest.mark.parametrize("fail_before_publish", [False, True])
def test_stale_worker_neither_publishes_nor_overwrites_new_owner(
    seeded: Seeded, monkeypatch: pytest.MonkeyPatch, fail_before_publish: bool
) -> None:
    engine, task_id, baseline_id, graph_id = seeded
    original = tasks.get_task
    replaced = False

    def get_then_replace(session: Session, value: int) -> ExtractionTask:
        nonlocal replaced
        task = original(session, value)
        if not replaced:
            replaced = True
            with Session(engine) as replacement:
                replacement.execute(
                    update(ExtractionTask)
                    .where(ExtractionTask.id == value)
                    .values(owner_id="replacement")
                )
                replacement.commit()
            if fail_before_publish:
                raise RuntimeError("candidate_failed")
        return task

    monkeypatch.setattr(tasks, "get_task", get_then_replace)
    tasks._run_task(task_id, threading.Event(), engine, semantics=RdflibRuleSemantics())
    with Session(engine) as session:
        task = session.get(ExtractionTask, task_id)
        assert task.status == "RUNNING" and task.owner_id == "replacement"
        assert task.error is None and task.run_id is None
        assert get_current_graph(session).id == graph_id
        assert session.scalars(select(ExtractionRun.id)).all() == [baseline_id]


def test_failed_outcome_cannot_publish_an_otherwise_successful_candidate(
    seeded: Seeded, monkeypatch: pytest.MonkeyPatch
) -> None:
    engine, task_id, _, graph_id = seeded

    def fail_after_run(*args: Any, **kwargs: Any) -> None:
        run = start_run(*args, **kwargs)
        raise KGError(
            ErrorCode.INTERNAL_ERROR, {"run_id": run.id, "reason": "test_failure"}
        )

    monkeypatch.setattr(tasks, "start_run", fail_after_run)
    tasks._run_task(task_id, threading.Event(), engine, semantics=RdflibRuleSemantics())
    with Session(engine) as session:
        task = session.get(ExtractionTask, task_id)
        assert task.status == "FAILED" and task.error == "test_failure"
        assert session.get(ExtractionRun, task.run_id).status == "FAILED"
        assert task.watermark is None
        assert get_current_graph(session).id == graph_id


def test_recovery_keeps_live_legacy_terminal_and_future_tasks(seeded: Seeded) -> None:
    engine, task_id, _, graph_id = seeded
    now = datetime.now(UTC)
    with Session(engine) as session:
        task = session.get(ExtractionTask, task_id)
        revision, source = task.mapping_revision_id, task.datasource_id
        assert ownership.claim_task(
            session, task_id, "expired", now, now - timedelta(seconds=1)
        )
        ids = {}
        for label, status, owner, expires in [
            ("live", "RUNNING", "live", now + timedelta(minutes=1)),
            ("legacy", "RUNNING", None, None),
            ("terminal", "SUCCESS", "old", now - timedelta(minutes=1)),
            ("future", "PENDING", None, None),
        ]:
            item = ExtractionTask(
                mapping_revision_id=revision,
                datasource_id=source,
                namespace=task.namespace,
                status=status,
                owner_id=owner,
                lease_expires_at=expires,
                run_after=now + timedelta(hours=1),
            )
            session.add(item)
            session.flush()
            ids[label] = item.id
        session.commit()
        assert ownership.expire_tasks(session, now) == 1
        session.commit()
        assert ownership.expire_tasks(session, now) == 0
        task = session.get(ExtractionTask, task_id)
        assert task.status == "FAILED" and task.error == "task_lease_expired"
        assert get_current_graph(session).id == graph_id
        assert [session.get(ExtractionTask, ids[label]).status for label in ids] == [
            "RUNNING",
            "RUNNING",
            "SUCCESS",
            "PENDING",
        ]
        assert not ownership.claim_task(
            session, ids["future"], "early", now, now + timedelta(minutes=1)
        )
        assert not ownership.fence_task(session, task_id, "expired", now)


def test_fresh_process_recovers_expired_lease_without_replaying(
    seeded: Seeded, tmp_path: Path
) -> None:
    engine, task_id, _, graph_id = seeded
    with Session(engine) as session:
        now = datetime.now(UTC)
        assert ownership.claim_task(
            session, task_id, "crashed", now, now - timedelta(seconds=1)
        )
        session.commit()
    result = _child(
        """from app.semantics.rdflib_rules import RdflibRuleSemantics

import json, time
from sqlalchemy.orm import Session
from app.core.db import get_engine
from app.api import extraction_runtime as tasks
from app.models.extraction import ExtractionTask
engine = get_engine()
tasks.start_engine(engine, semantics=RdflibRuleSemantics())
try:
    deadline = time.monotonic() + 5
    while True:
        with Session(engine) as session:
            task = session.get(ExtractionTask, 1)
            if task.status == 'FAILED':
                print(json.dumps({'status': task.status, 'error': task.error}))
                break
        assert time.monotonic() < deadline
        time.sleep(0.02)
finally:
    tasks.stop_engine(engine)
    engine.dispose()
""",
        tmp_path,
    )
    assert result == {"status": "FAILED", "error": "task_lease_expired"}
    with Session(engine) as session:
        assert session.scalar(select(func.count()).select_from(ExtractionRun)) == 1
        assert get_current_graph(session).id == graph_id


def test_lease_migration_preserves_existing_rows_and_roundtrips(tmp_path: Path) -> None:
    url = f"sqlite:///{tmp_path}/lease.sqlite"
    _upgrade(url, "0025_graph_current_unique")
    engine = create_engine(url)
    try:
        with engine.begin() as connection:
            connection.execute(
                text(
                    "INSERT INTO extraction_task (id, mapping_revision_id, "
                    "datasource_id, namespace, status, incremental, progress) "
                    "VALUES (1, 1, 1, 'https://example.org/', "
                    "'RUNNING', false, '{}')"
                )
            )
        _upgrade(url)
        with engine.connect() as connection:
            assert connection.execute(
                text(
                    "SELECT status, owner_id, lease_expires_at "
                    "FROM extraction_task WHERE id=1"
                )
            ).one() == ("RUNNING", None, None)
        assert "ix_task_lease" in {
            i["name"] for i in inspect(engine).get_indexes("extraction_task")
        }
        result = _migrate(url, "downgrade", "0025_graph_current_unique")
        assert result.returncode == 0, result.stderr
        with engine.connect() as connection:
            assert (
                connection.scalar(text("SELECT status FROM extraction_task WHERE id=1"))
                == "RUNNING"
            )
        _upgrade(url)
    finally:
        engine.dispose()
