"""候选结果集发布与历史 current 切换；调用方统一提交或回滚。"""

from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.error_codes import ErrorCode
from app.core.errors import KGError
from app.models.enums import RunResult
from app.models.extraction import ExtractionRun, GraphRevision


def publish_graph_revision(
    session: Session, run: ExtractionRun
) -> GraphRevision | None:
    """成功运行创建 graph_revision 并设 is_current。失败不动 is_current。"""
    gr = (
        session.execute(select(GraphRevision).where(GraphRevision.run_id == run.id))
        .scalars()
        .first()
    )
    if gr is None:
        return None
    gr.publishable = True
    # 清除旧的 is_current
    old_current = (
        session.execute(select(GraphRevision).where(GraphRevision.is_current.is_(True)))
        .scalars()
        .all()
    )
    for o in old_current:
        o.is_current = False
    session.flush()  # 先落旧 current=False，避免部分唯一索引冲突
    gr.is_current = True
    session.flush()
    return gr


def switch_current(session: Session, graph_revision_id: int) -> GraphRevision:
    """结果集切换：任一历史成功运行可设为当前。"""
    gr = session.get(GraphRevision, graph_revision_id)
    if gr is None:
        raise KGError(
            ErrorCode.RESOURCE_NOT_FOUND, {"graph_revision_id": graph_revision_id}
        )
    run = session.get(ExtractionRun, gr.run_id)
    if (
        not gr.publishable
        or run is None
        or run.status not in (RunResult.SUCCESS, RunResult.PARTIAL)
    ):
        raise KGError(
            ErrorCode.VALIDATION_VIOLATION,
            {
                "reason": "cannot_switch_failed_run",
                "graph_revision_id": graph_revision_id,
            },
        )
    old_current = (
        session.execute(select(GraphRevision).where(GraphRevision.is_current.is_(True)))
        .scalars()
        .all()
    )
    for o in old_current:
        o.is_current = False
    session.flush()  # 先落旧 current=False，避免部分唯一索引冲突
    gr.is_current = True
    session.flush()
    return gr
