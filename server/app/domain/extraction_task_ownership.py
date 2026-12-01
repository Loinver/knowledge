"""Durable extraction ownership; the caller owns all transaction boundaries."""

from __future__ import annotations

from datetime import datetime

from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.models.extraction import ExtractionTask


def claim_task(
    session: Session,
    task_id: int,
    owner_id: str,
    now: datetime,
    expires_at: datetime,
) -> bool:
    return (
        session.scalar(
            update(ExtractionTask)
            .execution_options(synchronize_session="fetch")
            .where(
                ExtractionTask.id == task_id,
                ExtractionTask.status == "PENDING",
                ExtractionTask.run_after.is_(None) | (ExtractionTask.run_after <= now),
            )
            .values(
                status="RUNNING",
                started_at=now,
                owner_id=owner_id,
                lease_expires_at=expires_at,
            )
            .returning(ExtractionTask.id)
        )
        is not None
    )


def fence_task(session: Session, task_id: int, owner_id: str, now: datetime) -> bool:
    """Lock the still-owned row before publishing, in the publication transaction."""
    with session.no_autoflush:
        return (
            session.scalar(
                update(ExtractionTask)
                .execution_options(synchronize_session=False)
                .where(
                    ExtractionTask.id == task_id,
                    ExtractionTask.status == "RUNNING",
                    ExtractionTask.owner_id == owner_id,
                    ExtractionTask.lease_expires_at > now,
                )
                .values(owner_id=owner_id)
                .returning(ExtractionTask.id)
            )
            is not None
        )


def fail_owned_task(
    session: Session, task_id: int, owner_id: str, now: datetime, reason: str
) -> None:
    session.execute(
        update(ExtractionTask)
        .execution_options(synchronize_session="fetch")
        .where(
            ExtractionTask.id == task_id,
            ExtractionTask.status == "RUNNING",
            ExtractionTask.owner_id == owner_id,
        )
        .values(status="FAILED", error=reason, finished_at=now)
    )


def expire_tasks(session: Session, now: datetime) -> int:
    """Fail expired claims in bounded batches; never replay or touch legacy rows."""
    expired = (
        ExtractionTask.status == "RUNNING",
        ExtractionTask.owner_id.is_not(None),
        ExtractionTask.lease_expires_at <= now,
    )
    ids = list(
        session.scalars(
            select(ExtractionTask.id)
            .where(*expired)
            .order_by(ExtractionTask.lease_expires_at, ExtractionTask.id)
            .limit(100)
        )
    )
    if not ids:
        return 0
    return len(
        list(
            session.scalars(
                update(ExtractionTask)
                .execution_options(synchronize_session="fetch")
                .where(ExtractionTask.id.in_(ids), *expired)
                .values(status="FAILED", error="task_lease_expired", finished_at=now)
                .returning(ExtractionTask.id)
            )
        )
    )
