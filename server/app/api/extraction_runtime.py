"""异步抽取任务（第三批 P1-04）：后台执行、取消、调度与增量水位。

执行模型：进程内线程池（默认 2 并发）+ 调度线程轮询 PENDING 任务。
任务在阶段边界协作式取消（ExtractionCancelledError），失败不发布结果集；
SUCCESS/PARTIAL 后按来源表记录增量字段最大值，供下次增量运行过滤。
"""

from __future__ import annotations

import logging
import threading
import time
import uuid
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass, field
from datetime import UTC, datetime, timedelta
from weakref import WeakKeyDictionary, WeakSet

from sqlalchemy import Engine
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import get_settings
from app.core.db import bound_scope
from app.core.error_codes import ErrorCode
from app.core.errors import KGError
from app.domain import extraction_task_ownership as ownership
from app.domain.extraction_service import (
    ExtractionCancelledError,
    start_run,
)
from app.domain.extraction_task_service import (
    cancel_pending_task,
    create_pending_task,
    due_task_ids,
    finalize_task,
    get_task,
    prepare_incremental_base,
)
from app.models.extraction import ExtractionTask
from app.semantics.rules import RuleSemantics

_POLL_SECONDS = 2.0
_MAX_WORKERS = 2


class _OwnershipLostError(Exception):
    """A replaced or expired worker cannot publish or overwrite its successor."""


class _DeadlineExceededError(Exception):
    """Roll back the candidate before recording the task timeout."""


@dataclass
class _TaskControl:
    cancel: threading.Event
    lock: threading.RLock = field(default_factory=threading.RLock)
    finished: bool = False
    owner_id: str = field(default_factory=lambda: uuid.uuid4().hex)


@dataclass
class _EngineRuntime:
    engine: Engine
    semantics: RuleSemantics
    # At most one waiting slot per worker; additional work stays durable PENDING.
    capacity: int = field(default_factory=lambda: _MAX_WORKERS * 2)
    stopping: threading.Event = field(default_factory=threading.Event)
    executor: ThreadPoolExecutor = field(
        default_factory=lambda: ThreadPoolExecutor(
            max_workers=_MAX_WORKERS, thread_name_prefix="kg-extraction"
        )
    )
    scheduler: threading.Thread | None = None

    def start(self) -> None:
        if self.scheduler is not None or self.stopping.is_set():
            return
        scheduler = threading.Thread(
            target=self._loop, name="kg-task-scheduler", daemon=True
        )
        scheduler.start()
        # 启动失败不能留下不可 join 的线程，退出时仍需释放 executor。
        self.scheduler = scheduler

    def _loop(self) -> None:
        while not self.stopping.is_set():
            try:
                _dispatch_due_tasks(self.engine)
            except Exception:
                logging.getLogger(__name__).warning(
                    "task scheduler dispatch failed", exc_info=True
                )
            self.stopping.wait(_POLL_SECONDS)


_controls: dict[tuple[Engine, int], _TaskControl] = {}
_runtime_lock = threading.Lock()
# 每个元库独立持有调度线程和线程池；关闭应用不会关坏其他 fixture 引擎。
_runtimes: dict[Engine, _EngineRuntime] = {}
# 关闭后禁止领域懒启动复活；只有下一次显式应用 startup 才重新启用。
_stopped_engines: WeakSet[Engine] = WeakSet()
# 运行中任务的实时进度（进程内）：SQLite 下跨连接写进度会与工作事务抢锁，
# 因此进度驻留内存，任务结束前的最终计数以 run.counts 落库为准。
_progress_memory: dict[tuple[Engine, int], dict] = {}
_lifecycle_locks: WeakKeyDictionary[Engine, threading.Lock] = WeakKeyDictionary()


def _engine_lifecycle_lock(engine: Engine) -> threading.Lock:
    # 同一引擎的启停串行化；等待 worker 时不阻挡其他引擎停止接单和取消。
    with _runtime_lock:
        lock = _lifecycle_locks.get(engine)
        if lock is None:
            lock = threading.Lock()
            _lifecycle_locks[engine] = lock
        return lock


def _register_engine(
    engine: Engine, *, semantics: RuleSemantics
) -> _EngineRuntime | None:
    """首次注册固定能力；既有运行时沿用原实例，关闭并重启后才可重新注入。"""
    with _runtime_lock:
        if engine in _stopped_engines:
            return None
        runtime = _runtimes.get(engine)
        if runtime is None:
            runtime = _EngineRuntime(engine, semantics)
            _runtimes[engine] = runtime
        return runtime


def start_engine(engine: Engine, *, semantics: RuleSemantics) -> None:
    """注册并扫描 PENDING；重复启动保留首次能力实例及既有线程。"""
    with _engine_lifecycle_lock(engine):
        with _runtime_lock:
            _stopped_engines.discard(engine)
        runtime = _register_engine(engine, semantics=semantics)
        assert runtime is not None
        with _runtime_lock:
            runtime.start()


def stop_engine(engine: Engine) -> None:
    """停止本引擎调度、协作取消并等待自身 worker，再释放运行资源。

    未开始的排队任务保留 PENDING；没有本进程控制对象的 RUNNING 不重置。
    等候阶段可能阻塞，异步应用边界应在线程中调用，完成后才能 dispose。
    """
    with _engine_lifecycle_lock(engine):
        with _runtime_lock:
            _stopped_engines.add(engine)
            runtime = _runtimes.get(engine)
            if runtime is None:
                return
            runtime.stopping.set()
            controls = [
                control for (bind, _), control in _controls.items() if bind is engine
            ]
        for control in controls:
            with control.lock:
                if not control.finished:
                    control.cancel.set()
        if runtime.scheduler is not None:
            runtime.scheduler.join()
        runtime.executor.shutdown(wait=True, cancel_futures=True)
        with _runtime_lock:
            _runtimes.pop(engine, None)
            for key in [key for key in _controls if key[0] is engine]:
                _controls.pop(key, None)
            for key in [key for key in _progress_memory if key[0] is engine]:
                _progress_memory.pop(key, None)


def create_task(
    session: Session,
    mapping_revision_id: int,
    datasource_id: int,
    namespace: str,
    *,
    semantics: RuleSemantics,
    incremental: bool = False,
    run_after: datetime | None = None,
) -> ExtractionTask:
    """创建任务并懒注册；既有 engine 保留首次能力，run_after 到期执行。"""
    task = create_pending_task(
        session,
        mapping_revision_id,
        datasource_id,
        namespace,
        incremental=incremental,
        run_after=run_after,
    )
    bind = session.get_bind()
    assert isinstance(bind, Engine)
    _register_engine(bind, semantics=semantics)
    # 提交后由调度线程统一分发（含立即执行的任务，轮询间隔见 _POLL_SECONDS）；
    # 在创建事务提交前直接投递会读不到未提交行。
    _ensure_scheduler()
    return task


def cancel_task(session: Session, task_id: int) -> ExtractionTask:
    """取消任务：PENDING 直接取消；RUNNING 置协作标志，阶段边界生效。"""
    task = get_task(session, task_id)
    if task.status == "PENDING" and cancel_pending_task(session, task):
        return task
    if task.status == "RUNNING":
        bind = session.get_bind()
        assert isinstance(bind, Engine)
        with _runtime_lock:
            control = _controls.get((bind, task.id))
        if control is None:
            raise KGError(
                ErrorCode.INVALID_REQUEST,
                {"reason": "task_worker_not_available", "task_id": task.id},
            )
        with control.lock:
            # A queued control exists before its worker has won the database claim.
            session.refresh(task, attribute_names=["status", "owner_id"])
            if task.status == "RUNNING" and task.owner_id != control.owner_id:
                raise KGError(
                    ErrorCode.INVALID_REQUEST,
                    {"reason": "task_worker_not_available", "task_id": task.id},
                )
            if task.status == "RUNNING" and not control.finished:
                control.cancel.set()
                return task
    raise KGError(
        ErrorCode.VALIDATION_VIOLATION,
        {"reason": "task_not_cancellable", "status": task.status, "task_id": task.id},
    )


def _submit(task_id: int, engine: Engine) -> bool:
    key = (engine, task_id)
    with _runtime_lock:
        runtime = _runtimes.get(engine)
        if runtime is None or runtime.stopping.is_set() or key in _controls:
            return False
        if sum(bind is engine for bind, _ in _controls) >= runtime.capacity:
            return False
        control = _TaskControl(threading.Event())
        _controls[key] = control
        try:
            runtime.executor.submit(
                _run_task, task_id, control.cancel, engine, semantics=runtime.semantics
            )
        except Exception:
            # submit() may enqueue before Thread.start() fails. Quarantine this
            # executor instead of releasing a slot whose work may already exist.
            # Keep bounded controls until stop_engine joins and clears them.
            runtime.stopping.set()
            control.cancel.set()
            runtime.executor.shutdown(wait=False, cancel_futures=True)
            raise
        return True


def _ensure_scheduler() -> None:
    """保留领域调用的懒启动入口；应用启动直接注册自己的引擎。"""
    # 创建任务仍持有调用方事务，不能在这里等候关闭线程/worker。
    with _runtime_lock:
        for runtime in _runtimes.values():
            runtime.start()


def _dispatch_due_tasks(engine: Engine | None = None) -> None:
    """把到期 PENDING 任务提交线程池。

    调度语义：run_after 为空视为立即执行；非空则到期后执行。
    已接纳但未开始的任务仍是 PENDING；排除其 ID 并按剩余容量查询。
    """
    now = datetime.now(UTC)
    with _runtime_lock:
        runtimes = [
            runtime
            for bind, runtime in _runtimes.items()
            if (engine is None or bind is engine) and not runtime.stopping.is_set()
        ]
    for runtime in runtimes:
        engine = runtime.engine
        try:
            with bound_scope(sessionmaker(bind=engine)) as session:
                ownership.expire_tasks(session, now)
        except Exception:
            # A locked/unavailable engine must not block another engine's queue.
            logging.getLogger(__name__).warning(
                "task lease recovery failed", exc_info=True
            )
            continue
        with _runtime_lock:
            if runtime.stopping.is_set() or _runtimes.get(engine) is not runtime:
                continue
            submitted = [task_id for (bind, task_id) in _controls if bind is engine]
            available = runtime.capacity - len(submitted)
        if available <= 0:
            continue
        try:
            with sessionmaker(bind=engine, expire_on_commit=False)() as session:
                due = due_task_ids(session, now, submitted, available)
        except Exception:
            # 单个引擎不可用（如测试库已析构）不影响其他引擎的分发
            continue
        for task_id in due:
            _submit(task_id, engine)


def _run_task(
    task_id: int,
    cancel_flag: threading.Event,
    engine: Engine,
    *,
    semantics: RuleSemantics,
) -> None:
    """Claim in a short transaction; serialize cancellation with the final commit."""
    key = (engine, task_id)
    factory = sessionmaker(bind=engine, expire_on_commit=False)
    with _runtime_lock:
        control = _controls.setdefault(key, _TaskControl(cancel_flag))
    claimed = False
    timeout = get_settings().extraction_task_timeout_seconds
    started = datetime.now(UTC)
    expires_at = started + timedelta(seconds=timeout)
    deadline = time.monotonic() + timeout

    def expired() -> bool:
        return time.monotonic() >= deadline or datetime.now(UTC) >= expires_at

    try:
        if cancel_flag.is_set():
            return
        with bound_scope(factory) as session:
            claimed = ownership.claim_task(
                session, task_id, control.owner_id, started, expires_at
            )
        if not claimed:
            return

        watermark_out: dict = {}
        outcome = "FAILED"

        def finalize(session: Session) -> None:
            if expired():
                raise _DeadlineExceededError
            if not ownership.fence_task(
                session, task_id, control.owner_id, datetime.now(UTC)
            ):
                raise _OwnershipLostError
            task = get_task(session, task_id)
            finalize_task(
                session, task, outcome, watermark_out, cancelled=control.cancel.is_set()
            )
            if expired():
                raise _DeadlineExceededError
            control.finished = True

        with bound_scope(
            factory, commit_guard=control.lock, before_commit=finalize
        ) as session:
            task = get_task(session, task_id)
            _progress_memory[key] = {"phase": "entities"}

            def progress(phase: str, extra: dict) -> None:
                _progress_memory[key] = {"phase": phase, **extra}
                if expired():
                    raise _DeadlineExceededError

            try:
                base_id, watermarks = prepare_incremental_base(session, task)
                run = start_run(
                    session,
                    task.mapping_revision_id,
                    task.datasource_id,
                    task.namespace,
                    semantics=semantics,
                    progress=progress,
                    cancel_check=lambda: control.cancel.is_set() or expired(),
                    watermarks=watermarks,
                    watermark_out=watermark_out,
                    publish=False,
                    incremental=task.incremental,
                    base_graph_revision_id=base_id,
                )
                task.run_id = run.id
                outcome = run.status.value
            except KGError as exc:
                run_id = exc.params.get("run_id")
                task.run_id = run_id if isinstance(run_id, int) else None
                outcome = (
                    "CANCELLED"
                    if isinstance(exc, ExtractionCancelledError)
                    else "FAILED"
                )
                task.error = str(exc.params.get("reason", exc.code.value))
    except _OwnershipLostError:
        # The fenced transaction rolled back; the current owner is authoritative.
        pass
    except Exception:
        # The candidate transaction has rolled back. Persist an honest terminal
        # status in a fresh transaction, including commit/database failures.
        if claimed:
            with bound_scope(factory) as session:
                ownership.fail_owned_task(
                    session,
                    task_id,
                    control.owner_id,
                    datetime.now(UTC),
                    "task_deadline_exceeded" if expired() else "task_execution_failed",
                )
    finally:
        if claimed:
            _progress_memory.pop(key, None)
        with _runtime_lock:
            if _controls.get(key) is control and (
                claimed or control.cancel is cancel_flag
            ):
                _controls.pop(key, None)


def live_progress(task_id: int, engine: object) -> dict | None:
    """运行中任务的内存进度；任务结束或不存在返回 None。"""
    return (
        _progress_memory.get((engine, task_id)) if isinstance(engine, Engine) else None
    )
