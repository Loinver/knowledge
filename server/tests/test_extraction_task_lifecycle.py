"""F06：临时 SQLite 上验证跨进程恢复、引擎隔离与应用退出。"""

from __future__ import annotations

import asyncio
import json
import os
import subprocess
import sys
import threading
import time
from collections.abc import Callable, Iterator
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest
from app import main
from app.core.db import Base
from app.domain import extraction_task_service as tasks
from app.domain.extraction_service import get_current_graph, start_run
from app.models.extraction import EntityIdentity, ExtractionRun, ExtractionTask
from app.semantics.rdflib_rules import RdflibRuleSemantics
from app.semantics.rules import RuleSemantics
from sqlalchemy import Engine, create_engine, func, select
from sqlalchemy.orm import Session

from test_extraction_tasks import _make_source, _setup

SERVER = Path(__file__).resolve().parents[1]
NAMESPACE = "https://example.org/kg/"


def _wait_until(predicate: Callable[[], bool], timeout: float = 15) -> None:
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        if predicate():
            return
        time.sleep(0.01)
    raise AssertionError("extraction lifecycle condition timed out")


def _wait_terminal(engine: Engine, task_id: int) -> str:
    def terminal() -> bool:
        with Session(engine) as session:
            return session.get(ExtractionTask, task_id).status in {
                "SUCCESS",
                "FAILED",
                "CANCELLED",
                "PARTIAL",
            }

    _wait_until(terminal)
    with Session(engine) as session:
        return session.get(ExtractionTask, task_id).status


def _pending(session: Session, revision_id: int, datasource_id: int) -> int:
    task = ExtractionTask(
        mapping_revision_id=revision_id,
        datasource_id=datasource_id,
        namespace=NAMESPACE,
        status="PENDING",
        progress={},
    )
    session.add(task)
    session.commit()
    return task.id


@pytest.fixture()
def engine(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Iterator[Engine]:
    monkeypatch.setattr(tasks, "_POLL_SECONDS", 0.02)
    engine = create_engine(
        f"sqlite:///{tmp_path}/meta.sqlite",
        connect_args={"check_same_thread": False},
    )
    Base.metadata.create_all(engine)
    try:
        yield engine
    finally:
        tasks.stop_engine(engine)
        engine.dispose()


def _seed(engine: Engine, path: Path) -> tuple[int, int]:
    _make_source(str(path))
    with Session(engine, expire_on_commit=False) as session:
        revision, datasource = _setup(session, str(path))
        return revision.id, datasource.id


def _assert_released(engine: Engine, runtime: tasks._EngineRuntime) -> None:
    assert engine not in tasks._runtimes
    assert not any(bind is engine for bind, _ in tasks._controls)
    assert not any(bind is engine for bind, _ in tasks._progress_memory)
    assert runtime.scheduler is not None and not runtime.scheduler.is_alive()
    assert not any(worker.is_alive() for worker in runtime.executor._threads)


def _child(code: str, tmp_path: Path, **extra: str) -> dict:
    env = {
        **os.environ,
        "KG_ENVIRONMENT": "development",
        "KG_DATABASE_URL": f"sqlite:///{tmp_path}/meta.sqlite",
        "KG_CREATE_TABLES_ON_STARTUP": "false",
        "KG_KNOWLEDGE_WORKERS_ENABLED": "false",
        "KG_LLM_BASE_URL": "",
        "KG_LLM_API_KEY": "",
        "KG_LLM_MODEL": "",
        "KG_EMBEDDING_BASE_URL": "",
        "KG_EMBEDDING_API_KEY": "",
        "KG_EMBEDDING_MODEL": "",
        "PYTHONDONTWRITEBYTECODE": "1",
        "PYTHONPATH": os.pathsep.join((str(SERVER), str(SERVER / "tests"))),
        **extra,
    }
    result = subprocess.run(
        [sys.executable, "-B", "-c", code],
        cwd=tmp_path,
        env=env,
        capture_output=True,
        text=True,
        timeout=40,
        check=False,
    )
    assert result.returncode == 0, result.stdout + result.stderr
    return json.loads(result.stdout.strip())


@pytest.mark.parametrize("mode", ["success", "failure"])
def test_new_process_recovers_pending_without_creating_tasks(
    tmp_path: Path, mode: str
) -> None:
    seeded = _child(
        """from app.semantics.rdflib_rules import RdflibRuleSemantics

import json, os
from datetime import UTC, datetime, timedelta
from pathlib import Path
from sqlalchemy.orm import Session
from app.core.db import Base, get_engine
from app.domain import extraction_task_service as tasks
from app.domain.extraction_service import start_run, get_current_graph
from app.models.extraction import ExtractionTask
from test_extraction_tasks import _make_source, _setup

engine = get_engine()
Base.metadata.create_all(engine)
source = Path('source.sqlite').resolve()
_make_source(str(source))
tasks._ensure_scheduler = lambda: None
with Session(engine, expire_on_commit=False) as session:
    revision, ds = _setup(session, str(source))
    baseline = start_run(session, revision.id, ds.id, semantics=RdflibRuleSemantics())
    session.commit()
    graph_id = get_current_graph(session).id
    pending = tasks.create_task(session, revision.id, ds.id,
        'https://example.org/kg/',
        run_after=datetime.now(UTC) + timedelta(seconds=0.5),
        semantics=RdflibRuleSemantics())
    cancelled = tasks.create_task(session, revision.id, ds.id,
        'https://example.org/kg/',
        run_after=datetime.now(UTC) + timedelta(hours=1),
        semantics=RdflibRuleSemantics())
    stale = ExtractionTask(mapping_revision_id=revision.id, datasource_id=ds.id,
        namespace='https://example.org/kg/', status='RUNNING',
        started_at=datetime.now(UTC), error='previous_process', progress={})
    session.add(stale)
    session.commit()
    tasks.cancel_task(session, cancelled.id)
    cancelled.run_after = datetime.now(UTC)
    session.commit()
    print(json.dumps({'pending': pending.id, 'cancelled': cancelled.id,
        'stale': stale.id, 'graph_id': graph_id, 'baseline_run': baseline.id}))
tasks.stop_engine(engine)
engine.dispose()
if os.environ['MODE'] == 'failure':
    source.unlink()
""",
        tmp_path,
        MODE=mode,
    )
    code = """
import asyncio, json, os, threading, time
from sqlalchemy import func, select
from sqlalchemy.orm import Session
from app.main import app, lifespan
from app.core.db import get_engine
from app.domain import extraction_task_service as tasks
from app.domain.extraction_service import get_current_graph
from app.models.extraction import ExtractionTask, ExtractionRun, GraphRevision

seed = json.loads(os.environ['SEED'])
engine = get_engine()
assert engine not in tasks._runtimes

async def check():
    for _ in range(2):
        async with lifespan(app):
            deadline = time.monotonic() + 15
            while True:
                with Session(engine) as session:
                    task = session.get(ExtractionTask, seed['pending'])
                    if task.status in {'SUCCESS', 'FAILED', 'CANCELLED'}:
                        break
                assert time.monotonic() < deadline, 'durable PENDING not scheduled'
                await asyncio.sleep(0.02)
            with Session(engine) as session:
                task = session.get(ExtractionTask, seed['pending'])
                assert task.status == ('SUCCESS' if os.environ['MODE'] == 'success'
                    else 'FAILED'), task.error
                assert task.run_id is not None
                cancelled = session.get(ExtractionTask, seed['cancelled'])
                assert cancelled.status == 'CANCELLED'
                stale = session.get(ExtractionTask, seed['stale'])
                assert stale.status == 'RUNNING' and stale.error == 'previous_process'
                runs = select(func.count()).select_from(ExtractionRun)
                assert session.scalar(runs) == 2
                graph = get_current_graph(session)
                if os.environ['MODE'] == 'success':
                    assert graph.id != seed['graph_id'] and graph.run_id == task.run_id
                    graphs = select(func.count()).select_from(GraphRevision)
                    assert session.scalar(graphs.where(
                        GraphRevision.run_id == task.run_id)) == 1
                else:
                    assert graph.id == seed['graph_id']
                result = {'status': task.status, 'run_id': task.run_id,
                    'current': graph.id, 'run_count': 2}
        assert engine not in tasks._runtimes
        assert not any(t.name.startswith(('kg-extraction', 'kg-task-scheduler'))
            for t in threading.enumerate())
    return result

print(json.dumps(asyncio.run(check())))
"""
    recovered = _child(code, tmp_path, MODE=mode, SEED=json.dumps(seeded))
    # A third fresh process must not replay any terminal run or cancelled task.
    assert _child(code, tmp_path, MODE=mode, SEED=json.dumps(seeded)) == recovered


def test_start_stop_repeat_and_stopped_engine_does_not_dispatch(
    engine: Engine, tmp_path: Path
) -> None:
    revision_id, datasource_id = _seed(engine, tmp_path / "source.sqlite")
    with Session(engine, expire_on_commit=False) as session:
        first_id = _pending(session, revision_id, datasource_id)
    tasks.start_engine(engine, semantics=RdflibRuleSemantics())
    runtime = tasks._runtimes[engine]
    try:
        tasks.start_engine(engine, semantics=RdflibRuleSemantics())
        assert tasks._runtimes[engine] is runtime
        assert _wait_terminal(engine, first_id) == "SUCCESS"
    finally:
        tasks.stop_engine(engine)
    tasks.stop_engine(engine)
    _assert_released(engine, runtime)
    with Session(engine, expire_on_commit=False) as session:
        graph = get_current_graph(session)
        first_iris = set(
            session.scalars(
                select(EntityIdentity.iri).where(
                    EntityIdentity.graph_revision_id == graph.id
                )
            )
        )
        second_id = _pending(session, revision_id, datasource_id)
    # Both an obsolete dispatcher and direct submission must respect shutdown.
    tasks._dispatch_due_tasks()
    tasks._submit(second_id, engine)
    time.sleep(0.08)
    with Session(engine) as session:
        assert session.get(ExtractionTask, second_id).status == "PENDING"
    tasks.start_engine(engine, semantics=RdflibRuleSemantics())
    assert tasks._runtimes[engine] is not runtime
    assert _wait_terminal(engine, second_id) == "SUCCESS"
    with Session(engine) as session:
        graph = get_current_graph(session)
        assert (
            set(
                session.scalars(
                    select(EntityIdentity.iri).where(
                        EntityIdentity.graph_revision_id == graph.id
                    )
                )
            )
            == first_iris
        )
        assert session.scalar(select(func.count()).select_from(ExtractionRun)) == 2


def test_stopping_one_engine_preserves_other_scheduler(
    engine: Engine, tmp_path: Path
) -> None:
    other = create_engine(
        f"sqlite:///{tmp_path}/other.sqlite",
        connect_args={"check_same_thread": False},
    )
    Base.metadata.create_all(other)
    try:
        revision_id, datasource_id = _seed(other, tmp_path / "other-source.sqlite")
        tasks.start_engine(engine, semantics=RdflibRuleSemantics())
        tasks.start_engine(other, semantics=RdflibRuleSemantics())
        other_runtime = tasks._runtimes[other]
        tasks.stop_engine(engine)
        with Session(other, expire_on_commit=False) as session:
            task_id = _pending(session, revision_id, datasource_id)
        assert _wait_terminal(other, task_id) == "SUCCESS"
        assert tasks._runtimes[other] is other_runtime
        assert other_runtime.scheduler.is_alive()
    finally:
        tasks.stop_engine(other)
        other.dispose()


def test_slow_shutdown_does_not_delay_other_engine_cancellation(
    engine: Engine, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    other = create_engine(f"sqlite:///{tmp_path}/other.sqlite")
    engines = (engine, other)
    reached = {bind: threading.Event() for bind in engines}
    cancelled = {bind: threading.Event() for bind in engines}
    release = threading.Event()
    errors: list[BaseException] = []

    def worker(
        task_id: int, cancel: threading.Event, bind: Engine, *, semantics: RuleSemantics
    ) -> None:
        reached[bind].set()
        if cancel.wait(10):
            cancelled[bind].set()
        release.wait(10)

    def stop(bind: Engine) -> None:
        try:
            tasks.stop_engine(bind)
        except BaseException as exc:
            errors.append(exc)

    monkeypatch.setattr(tasks, "_dispatch_due_tasks", lambda engine=None: None)
    monkeypatch.setattr(tasks, "_run_task", worker)
    stopping = [threading.Thread(target=stop, args=(bind,)) for bind in engines]
    runtimes = []
    try:
        for bind in engines:
            tasks.start_engine(bind, semantics=RdflibRuleSemantics())
            runtimes.append(tasks._runtimes[bind])
            tasks._submit(1, bind)
            assert reached[bind].wait(10)
        stopping[0].start()
        assert cancelled[engine].wait(2)
        stopping[1].start()
        # B must stop accepting work before A's source operation returns.
        assert cancelled[other].wait(2)
        assert all(thread.is_alive() for thread in stopping)
        for bind in engines:
            assert tasks._runtimes[bind].stopping.is_set()
            tasks._submit(2, bind)
            assert (bind, 2) not in tasks._controls
    finally:
        release.set()
        for thread in stopping:
            if thread.ident is not None:
                thread.join(10)
                assert not thread.is_alive()
        tasks.stop_engine(other)
        other.dispose()
    assert not errors
    for bind, runtime in zip(engines, runtimes, strict=True):
        _assert_released(bind, runtime)


def test_scheduler_start_failure_cleans_up_and_next_lifespan_recovers(
    engine: Engine, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    revision_id, datasource_id = _seed(engine, tmp_path / "source.sqlite")
    with Session(engine, expire_on_commit=False) as session:
        task_id = _pending(session, revision_id, datasource_id)
    monkeypatch.setattr(main, "get_engine", lambda: engine)
    monkeypatch.setattr(
        main,
        "get_settings",
        lambda: SimpleNamespace(
            create_tables_on_startup=False, knowledge_workers_enabled=False
        ),
    )
    original_start = threading.Thread.start
    failed_runtimes = []

    def start(thread: threading.Thread) -> None:
        if thread.name == "kg-task-scheduler" and not failed_runtimes:
            failed_runtimes.append(tasks._runtimes[engine])
            raise RuntimeError("scheduler thread unavailable")
        original_start(thread)

    monkeypatch.setattr(threading.Thread, "start", start)

    async def run() -> None:
        with pytest.raises(RuntimeError, match="scheduler thread unavailable"):
            async with main.lifespan(main.app):
                pytest.fail("failed scheduler must prevent lifespan startup")
        assert engine not in tasks._runtimes
        failed = failed_runtimes[0]
        assert failed.scheduler is None
        assert failed.executor._shutdown
        assert not failed.executor._threads
        with Session(engine) as session:
            assert session.get(ExtractionTask, task_id).status == "PENDING"
        async with main.lifespan(main.app):
            runtime = tasks._runtimes[engine]
            assert runtime is not failed
            assert not runtime.stopping.is_set()
            assert runtime.scheduler is not None and runtime.scheduler.is_alive()
            assert await asyncio.to_thread(_wait_terminal, engine, task_id) == "SUCCESS"
        _assert_released(engine, runtime)

    asyncio.run(run())


def test_task_creation_during_stop_commits_without_restarting_workers(
    engine: Engine, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    revision_id, datasource_id = _seed(engine, tmp_path / "source.sqlite")
    with Session(engine, expire_on_commit=False) as session:
        first_id = _pending(session, revision_id, datasource_id)
    reached, cancelled, release, committed = (threading.Event() for _ in range(4))
    created: list[int] = []
    errors: list[BaseException] = []

    def paused_worker(
        task_id: int,
        cancel: threading.Event,
        engine: Engine,
        *,
        semantics: RuleSemantics,
    ) -> None:
        reached.set()
        if cancel.wait(10):
            cancelled.set()
        release.wait(10)

    def create() -> None:
        try:
            with Session(engine) as session:
                task = tasks.create_task(
                    session,
                    revision_id,
                    datasource_id,
                    NAMESPACE,
                    semantics=RdflibRuleSemantics(),
                )
                session.commit()
                created.append(task.id)
            committed.set()
        except BaseException as exc:
            errors.append(exc)

    monkeypatch.setattr(tasks, "_run_task", paused_worker)
    tasks.start_engine(engine, semantics=RdflibRuleSemantics())
    runtime = tasks._runtimes[engine]
    stopping = threading.Thread(target=tasks.stop_engine, args=(engine,))
    creating = threading.Thread(target=create)
    try:
        assert reached.wait(10)
        stopping.start()
        assert cancelled.wait(10)
        creating.start()
        assert committed.wait(2), errors
        assert stopping.is_alive()
    finally:
        release.set()
        for thread in (creating, stopping):
            if thread.ident is not None:
                thread.join(10)
                assert not thread.is_alive()
    assert not errors
    _assert_released(engine, runtime)
    # A late domain call also cannot revive an engine after its lifespan ended.
    create()
    assert len(created) == 2
    assert engine not in tasks._runtimes
    with Session(engine) as session:
        for task_id in (first_id, *created):
            assert session.get(ExtractionTask, task_id).status == "PENDING"


@pytest.mark.parametrize("cancel_shutdown", [False, True])
def test_lifespan_shutdown_cancels_own_worker_drains_queue_before_dispose(
    engine: Engine,
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
    cancel_shutdown: bool,
) -> None:
    monkeypatch.setattr(tasks, "_MAX_WORKERS", 1)
    monkeypatch.setattr(main, "get_engine", lambda: engine)
    monkeypatch.setattr(
        main,
        "get_settings",
        lambda: SimpleNamespace(
            create_tables_on_startup=False, knowledge_workers_enabled=False
        ),
    )
    revision_id, datasource_id = _seed(engine, tmp_path / "source.sqlite")
    with Session(engine, expire_on_commit=False) as session:
        baseline = start_run(
            session, revision_id, datasource_id, semantics=RdflibRuleSemantics()
        )
        session.commit()
        graph_id = get_current_graph(session).id
        active_id = _pending(session, revision_id, datasource_id)
        queued_id = _pending(session, revision_id, datasource_id)
    reached, cancelled, release, disposed = (threading.Event() for _ in range(4))
    original_dispose = engine.dispose

    def dispose() -> None:
        disposed.set()
        original_dispose()

    def controlled_start(*args: object, **kwargs: object) -> ExtractionRun:
        progress = kwargs["progress"]
        cancel_check = kwargs["cancel_check"]

        def checkpoint(phase: str, extra: dict) -> None:
            progress(phase, extra)  # type: ignore[operator]
            if phase == "entities":
                reached.set()
                _wait_until(cancel_check)  # type: ignore[arg-type]
                cancelled.set()
                assert release.wait(10)

        kwargs["progress"] = checkpoint
        return start_run(*args, **kwargs)  # type: ignore[arg-type]

    monkeypatch.setattr(tasks, "start_run", controlled_start)
    monkeypatch.setattr(engine, "dispose", dispose)

    async def run() -> tasks._EngineRuntime:
        context = main.lifespan(main.app)
        await context.__aenter__()
        runtime = tasks._runtimes[engine]
        stopping = None
        try:
            assert await asyncio.to_thread(reached.wait, 10)
            await asyncio.to_thread(
                _wait_until, lambda: (engine, queued_id) in tasks._controls
            )
            stopping = asyncio.create_task(context.__aexit__(None, None, None))
            assert await asyncio.to_thread(cancelled.wait, 10)
            assert not stopping.done()
            assert not disposed.is_set()
            if cancel_shutdown:
                stopping.cancel()
                await asyncio.sleep(0)
                assert not stopping.done()
                assert not disposed.is_set()
        finally:
            release.set()
            if stopping is None:
                await context.__aexit__(None, None, None)
            elif cancel_shutdown:
                with pytest.raises(asyncio.CancelledError):
                    await stopping
            else:
                await stopping
        return runtime

    runtime = asyncio.run(run())
    assert disposed.is_set()
    _assert_released(engine, runtime)
    with Session(engine) as session:
        active = session.get(ExtractionTask, active_id)
        assert active.status == "CANCELLED"
        assert active.run_id is not None and active.run_id != baseline.id
        assert session.get(ExtractionRun, active.run_id).status == "CANCELLED"
        assert get_current_graph(session).id == graph_id
        assert session.get(ExtractionTask, queued_id).status == "PENDING"
        assert session.scalar(select(func.count()).select_from(ExtractionRun)) == 2
    tasks._dispatch_due_tasks()
    time.sleep(0.08)
    with Session(engine) as session:
        assert session.get(ExtractionTask, queued_id).status == "PENDING"


@pytest.mark.parametrize("failure", ["startup", "body", "stop"])
def test_lifespan_failure_releases_extraction_runtime(
    engine: Engine, monkeypatch: pytest.MonkeyPatch, failure: str
) -> None:
    knowledge = SimpleNamespace(
        start=AsyncMock(
            side_effect=RuntimeError("startup") if failure == "startup" else None
        ),
        stop=AsyncMock(side_effect=RuntimeError("stop") if failure == "stop" else None),
    )
    monkeypatch.setattr(main, "get_engine", lambda: engine)
    monkeypatch.setattr(main, "KnowledgeRuntime", lambda factory: knowledge)
    monkeypatch.setattr(
        main,
        "get_settings",
        lambda: SimpleNamespace(
            create_tables_on_startup=False, knowledge_workers_enabled=True
        ),
    )
    runtimes = []
    original_start = main.start_engine

    def start(engine: Engine, *, semantics: RuleSemantics) -> None:
        original_start(engine, semantics=semantics)
        runtimes.append(tasks._runtimes[engine])

    monkeypatch.setattr(main, "start_engine", start)

    async def run() -> None:
        async with main.lifespan(main.app):
            if failure == "body":
                raise RuntimeError("body")

    with pytest.raises(RuntimeError, match=failure):
        asyncio.run(run())
    assert len(runtimes) == 1
    _assert_released(engine, runtimes[0])
