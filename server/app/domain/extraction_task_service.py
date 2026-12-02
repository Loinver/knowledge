"""抽取任务的持久化、状态转换与冻结增量水位。"""

from __future__ import annotations

from datetime import UTC, datetime

from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from app.core.error_codes import ErrorCode
from app.core.errors import KGError
from app.domain.extraction_incremental import invalid_incremental
from app.domain.extraction_service import _publish_graph_revision
from app.models.data_access import MappingRevision
from app.models.enums import RunResult
from app.models.extraction import ExtractionRun, ExtractionTask, GraphRevision


def create_pending_task(
    session: Session,
    mapping_revision_id: int,
    datasource_id: int,
    namespace: str,
    *,
    incremental: bool = False,
    run_after: datetime | None = None,
) -> ExtractionTask:
    """校验冻结修订并保存待调度任务。"""
    rev = session.get(MappingRevision, mapping_revision_id)
    if rev is None:
        raise KGError(
            ErrorCode.RESOURCE_NOT_FOUND, {"mapping_revision_id": mapping_revision_id}
        )
    if rev.revision == 0:
        raise KGError(
            ErrorCode.VALIDATION_VIOLATION,
            {"reason": "cannot_run_draft", "revision": mapping_revision_id},
        )
    task = ExtractionTask(
        mapping_revision_id=mapping_revision_id,
        datasource_id=datasource_id,
        namespace=namespace,
        status="PENDING",
        incremental=incremental,
        run_after=run_after,
        progress={},
    )
    session.add(task)
    session.flush()
    return task


def get_task(session: Session, task_id: int) -> ExtractionTask:
    task = session.get(ExtractionTask, task_id)
    if task is None:
        raise KGError(ErrorCode.RESOURCE_NOT_FOUND, {"task_id": task_id})
    return task


def list_tasks(
    session: Session, page: int = 1, page_size: int = 50
) -> tuple[list[ExtractionTask], int]:
    stmt = select(ExtractionTask).order_by(ExtractionTask.id.desc())
    total = session.scalar(select(func.count()).select_from(ExtractionTask)) or 0
    items = list(
        session.execute(stmt.offset((page - 1) * page_size).limit(page_size)).scalars()
    )
    return items, total


def cancel_pending_task(session: Session, task: ExtractionTask) -> bool:
    changed = session.scalar(
        update(ExtractionTask)
        .where(ExtractionTask.id == task.id, ExtractionTask.status == "PENDING")
        .values(
            status="CANCELLED",
            finished_at=datetime.now(UTC),
            error="cancelled_before_start",
        )
        .returning(ExtractionTask.id)
    )
    session.refresh(task)
    return changed is not None


def due_task_ids(
    session: Session, now: datetime, submitted: list[int], available: int
) -> list[int]:
    return list(
        session.scalars(
            select(ExtractionTask.id)
            .where(
                ExtractionTask.status == "PENDING",
                ExtractionTask.id.not_in(submitted),
                (ExtractionTask.run_after.is_(None))
                | (ExtractionTask.run_after <= now),
            )
            .order_by(
                ExtractionTask.run_after.asc().nulls_first(),
                ExtractionTask.id,
            )
            .limit(available)
        )
    )


def prepare_incremental_base(
    session: Session, task: ExtractionTask
) -> tuple[int | None, dict | None]:
    """增量运行的上次水位：同 (mapping, datasource) 最近成功任务的写出水。"""
    session.execute(
        update(MappingRevision)
        .where(MappingRevision.id == task.mapping_revision_id)
        .values(id=MappingRevision.id)
    )
    if not task.incremental:
        return None, None
    previous = session.execute(
        select(ExtractionTask, ExtractionRun, GraphRevision)
        .join(ExtractionRun, ExtractionRun.id == ExtractionTask.run_id)
        .join(GraphRevision, GraphRevision.run_id == ExtractionRun.id)
        .where(
            ExtractionTask.mapping_revision_id == task.mapping_revision_id,
            ExtractionTask.datasource_id == task.datasource_id,
            ExtractionTask.namespace == task.namespace,
            ExtractionTask.status == "SUCCESS",
            ExtractionRun.status == RunResult.SUCCESS,
            GraphRevision.publishable.is_(True),
            ExtractionTask.id != task.id,
        )
        .order_by(ExtractionTask.finished_at.desc(), ExtractionTask.id.desc())
        .limit(1)
    ).first()
    if previous is None:
        return None, None
    predecessor, run, graph = previous
    if (
        predecessor.incremental
        and (run.cfg_snapshot.get("incremental") or {}).get("version") != 1
    ):
        raise invalid_incremental("incremental_base_requires_full_rebuild")
    frozen_watermark = run.cfg_snapshot.get("output_watermarks")
    if (
        not isinstance(frozen_watermark, dict)
        or frozen_watermark != predecessor.watermark
    ):
        raise invalid_incremental("incremental_watermark_mismatch")
    return graph.id, frozen_watermark


def finalize_task(
    session: Session,
    task: ExtractionTask,
    outcome: str,
    watermark_out: dict,
    *,
    cancelled: bool,
) -> None:
    run = session.get(ExtractionRun, task.run_id) if task.run_id else None
    if cancelled:
        task.status = "CANCELLED"
        task.error = "cancelled_by_request"
        if run is not None:
            run.status = RunResult.CANCELLED
            run.finished_at = datetime.now(UTC)
            run.counts = {**run.counts, "error": "extraction_cancelled"}
    elif (
        outcome in ("SUCCESS", "PARTIAL")
        and run is not None
        and run.status in (RunResult.SUCCESS, RunResult.PARTIAL)
    ):
        if not run.counts.get("no_op"):
            _publish_graph_revision(session, run)
        task.progress = {"phase": "done", **run.counts}
        task.watermark = watermark_out or None
    elif outcome == "FAILED" and run is not None:
        run.status = RunResult.FAILED
        run.finished_at = datetime.now(UTC)
    if not cancelled:
        task.status = outcome
    task.finished_at = datetime.now(UTC)
    session.flush()
