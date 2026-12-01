"""The scheduler bounds admission, not only the number of executing threads."""

from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta
from pathlib import Path
from threading import Thread

import pytest
from app.core.db import Base
from app.domain import extraction_task_service as tasks
from app.models.extraction import ExtractionTask
from app.semantics.rdflib_rules import RdflibRuleSemantics
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session


class HeldExecutor:
    def __init__(self, **kwargs: object) -> None:
        self.submitted: list[int] = []
        self.fail = False

    def submit(self, fn: object, task_id: int, *args: object, **kwargs: object) -> None:
        if self.fail:
            raise RuntimeError("executor unavailable")
        self.submitted.append(task_id)

    def shutdown(self, **kwargs: object) -> None:
        pass


def test_dispatch_bounds_pending_backlog_and_refills_released_slots(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(tasks, "ThreadPoolExecutor", HeldExecutor)
    engine = create_engine(f"sqlite:///{tmp_path}/dispatch.sqlite")
    Base.metadata.create_all(engine)
    runtime = tasks._register_engine(engine, semantics=RdflibRuleSemantics())
    assert runtime is not None
    try:
        with Session(engine) as session:
            for task_id in range(1, 41):
                session.add(
                    ExtractionTask(
                        id=task_id,
                        mapping_revision_id=1,
                        datasource_id=1,
                        namespace="https://example.org/",
                        status="PENDING",
                        progress={},
                    )
                )
            session.add(
                ExtractionTask(
                    id=41,
                    mapping_revision_id=1,
                    datasource_id=1,
                    namespace="https://example.org/",
                    status="PENDING",
                    progress={},
                    run_after=datetime.now(UTC) + timedelta(days=1),
                )
            )
            session.commit()
        # Concurrent callers cannot each admit a full batch from the same snapshot.
        with ThreadPoolExecutor(max_workers=4) as callers:
            list(callers.map(lambda _: tasks._dispatch_due_tasks(engine), range(8)))
        assert runtime.executor.submitted == [1, 2, 3, 4]
        assert (
            len([key for key in tasks._controls if key[0] is engine])
            == runtime.capacity
        )
        assert not tasks._submit(5, engine)
        with Session(engine) as session:
            assert set(session.scalars(select(ExtractionTask.status))) == {"PENDING"}
            completed = session.get(ExtractionTask, 1)
            assert completed is not None
            completed.status = "CANCELLED"
            session.commit()
        with tasks._runtime_lock:
            tasks._controls.pop((engine, 1))
        tasks._dispatch_due_tasks(engine)
        assert runtime.executor.submitted == [1, 2, 3, 4, 5]
        assert (engine, 41) not in tasks._controls
        tasks.stop_engine(engine)
        tasks._dispatch_due_tasks(engine)
        assert runtime.executor.submitted == [1, 2, 3, 4, 5]
        assert not any(bind is engine for bind, _ in tasks._controls)
    finally:
        tasks.stop_engine(engine)
        engine.dispose()


def test_submit_failure_stops_admission_until_explicit_restart(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(tasks, "ThreadPoolExecutor", HeldExecutor)
    engine = create_engine(f"sqlite:///{tmp_path}/failure.sqlite")
    runtime = tasks._register_engine(engine, semantics=RdflibRuleSemantics())
    assert runtime is not None
    try:
        runtime.executor.fail = True
        with pytest.raises(RuntimeError, match="executor unavailable"):
            tasks._submit(1, engine)
        assert runtime.stopping.is_set()
        assert tasks._controls[(engine, 1)].cancel.is_set()
        runtime.executor.fail = False
        assert not tasks._submit(1, engine)
        assert not tasks._submit(2, engine)
        assert runtime.executor.submitted == []
        tasks.stop_engine(engine)
        assert not any(bind is engine for bind, _ in tasks._controls)
    finally:
        tasks.stop_engine(engine)
        engine.dispose()


def test_real_executor_thread_start_failure_cannot_accumulate_untracked_work(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    engine = create_engine(f"sqlite:///{tmp_path}/thread-start.sqlite")
    Base.metadata.create_all(engine)
    runtime = tasks._register_engine(engine, semantics=RdflibRuleSemantics())
    assert runtime is not None
    attempts: list[str] = []

    def fail_start(thread: Thread) -> None:
        attempts.append(thread.name)
        raise RuntimeError("thread start unavailable")

    try:
        with monkeypatch.context() as failure:
            failure.setattr(Thread, "start", fail_start)
            with pytest.raises(RuntimeError, match="thread start unavailable"):
                tasks._submit(1, engine)
            assert runtime.stopping.is_set()
            for task_id in range(1, 20):
                assert not tasks._submit(task_id, engine)
            assert len(attempts) == 1
            assert len([key for key in tasks._controls if key[0] is engine]) == 1
        # A healthy Thread.start cannot revive the quarantined executor or the
        # work item enqueued by its failed submission.
        with pytest.raises(RuntimeError, match="after shutdown"):
            runtime.executor.submit(lambda: None)
        tasks.stop_engine(engine)
        assert not any(bind is engine for bind, _ in tasks._controls)
        tasks.start_engine(engine, semantics=RdflibRuleSemantics())
        assert tasks._runtimes[engine] is not runtime
        assert not tasks._runtimes[engine].stopping.is_set()
    finally:
        tasks.stop_engine(engine)
        engine.dispose()
