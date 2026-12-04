"""抽取运行与任务路由，继续承载已有 /extraction URL。"""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query, Response
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.api.extraction_runtime import (
    cancel_task,
    create_task,
    live_progress,
)
from app.api.v1.deps import rule_semantics
from app.api.v1.graph import browse_graph
from app.api.v1.graph import router as graph_router
from app.core.db import get_session
from app.domain.extraction_service import (
    get_current_graph,
    get_run,
    list_quarantine,
    list_runs,
    start_run,
)
from app.domain.extraction_task_service import get_task, list_tasks
from app.domain.run_export_service import export_run
from app.domain.run_type_statistics import run_type_statistics
from app.schemas.extraction import (
    ExtractionRunExport,
    ExtractionRunOut,
    ExtractionTaskOut,
    ExtractionTaskPage,
    GraphRevisionOut,
    GraphViewOut,
    QuarantineOut,
    RunStartRequest,
    RunTypeStatistics,
    TaskCreateRequest,
)
from app.schemas.response import ApiResponse
from app.semantics.rules import RuleSemantics

router = APIRouter(prefix="/extraction", tags=["extraction"])
router.get("/graph-view", response_model=ApiResponse[GraphViewOut])(browse_graph)


class RunStartResponse(BaseModel):
    run: ExtractionRunOut
    graph_revision: GraphRevisionOut | None


@router.post("/runs", response_model=ApiResponse[RunStartResponse], status_code=201)
def create_run(
    payload: RunStartRequest,
    session: Session = Depends(get_session),
    semantics: RuleSemantics = Depends(rule_semantics),
) -> RunStartResponse:
    """启动抽取运行。同步执行四阶段，返回 run + graph_revision。"""
    run = start_run(
        session,
        payload.mapping_revision_id,
        payload.datasource_id,
        payload.namespace,
        semantics=semantics,
    )
    session.commit()
    gr = get_current_graph(session)
    return RunStartResponse(
        run=ExtractionRunOut.model_validate(run),
        graph_revision=GraphRevisionOut.model_validate(gr) if gr else None,
    )


@router.post("/tasks", response_model=ApiResponse[ExtractionTaskOut], status_code=202)
def create_extraction_task(
    payload: TaskCreateRequest,
    session: Session = Depends(get_session),
    semantics: RuleSemantics = Depends(rule_semantics),
) -> ExtractionTaskOut:
    """创建异步抽取任务（run_after 为空即调度器尽快执行）。"""
    task = create_task(
        session,
        payload.mapping_revision_id,
        payload.datasource_id,
        payload.namespace,
        semantics=semantics,
        incremental=payload.incremental,
        run_after=payload.run_after,
    )
    session.commit()
    return _task_out(task, session)


def _task_out(task: object, session: Session) -> ExtractionTaskOut:
    data = ExtractionTaskOut.model_validate(task)
    if data.status == "RUNNING":
        live = live_progress(data.id, session.get_bind())
        if live is not None:
            data = data.model_copy(update={"progress": live})
    return data


@router.get("/tasks", response_model=ApiResponse[list[ExtractionTaskOut]])
def list_extraction_tasks(
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=200),
    session: Session = Depends(get_session),
) -> list[ExtractionTaskOut]:
    items, _total = list_tasks(session, page, page_size)
    return [_task_out(item, session) for item in items]


@router.get("/tasks/page", response_model=ApiResponse[ExtractionTaskPage])
def list_extraction_task_page(
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=200),
    session: Session = Depends(get_session),
) -> ExtractionTaskPage:
    """按任务 ID 倒序分页；total 为全部任务数，超出末页返回空 items。"""
    items, total = list_tasks(session, page, page_size)
    return ExtractionTaskPage(
        items=[_task_out(item, session) for item in items],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.get("/tasks/{task_id}", response_model=ApiResponse[ExtractionTaskOut])
def get_extraction_task(
    task_id: int, session: Session = Depends(get_session)
) -> ExtractionTaskOut:
    return _task_out(get_task(session, task_id), session)


@router.post("/tasks/{task_id}/cancel", response_model=ApiResponse[ExtractionTaskOut])
def cancel_extraction_task(
    task_id: int, session: Session = Depends(get_session)
) -> ExtractionTaskOut:
    """取消任务：PENDING 直接取消；RUNNING 在阶段边界协作生效。"""
    task = cancel_task(session, task_id)
    session.commit()
    return _task_out(task, session)


@router.get("/runs", response_model=ApiResponse[list[ExtractionRunOut]])
def list_all_runs(
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=200),
    session: Session = Depends(get_session),
) -> list[ExtractionRunOut]:
    items, _total = list_runs(session, page, page_size)
    return [ExtractionRunOut.model_validate(i) for i in items]


@router.get("/runs/{run_id}", response_model=ApiResponse[ExtractionRunOut])
def get_one_run(
    run_id: int, session: Session = Depends(get_session)
) -> ExtractionRunOut:
    return ExtractionRunOut.model_validate(get_run(session, run_id))


@router.get(
    "/runs/{run_id}/type-statistics", response_model=ApiResponse[RunTypeStatistics]
)
def get_run_type_statistics(
    run_id: int, session: Session = Depends(get_session)
) -> RunTypeStatistics:
    return run_type_statistics(session, run_id)


@router.get("/runs/{run_id}/export", response_model=ExtractionRunExport)
def download_run_report(
    run_id: int, session: Session = Depends(get_session)
) -> Response:
    """下载运行报告与图谱发布清单；文件响应不套 API 外壳。"""
    report = export_run(session, run_id)
    return Response(
        content=report.model_dump_json(),
        media_type="application/json",
        headers={
            "Content-Disposition": f'attachment; filename="run-{run_id}.json"',
            "Cache-Control": "no-store",
        },
    )


@router.get(
    "/runs/{run_id}/quarantine", response_model=ApiResponse[list[QuarantineOut]]
)
def get_run_quarantine(
    run_id: int, session: Session = Depends(get_session)
) -> list[QuarantineOut]:
    return [QuarantineOut.model_validate(q) for q in list_quarantine(session, run_id)]


router.include_router(graph_router)
