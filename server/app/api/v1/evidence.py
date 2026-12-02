"""事实、实体融合与来源行的证据追溯入口。"""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.db import get_session
from app.domain.evidence_service import (
    trace_entity_evidence,
    trace_entity_fusion,
    trace_source_rows,
)
from app.domain.evidence_service import trace_fact as trace_fact_evidence
from app.domain.extraction_service import get_evidence
from app.schemas.extraction import (
    EntityFusionOut,
    EntityTraceOut,
    FactEvidenceOut,
    FactTraceOut,
    ReverseTraceOut,
)
from app.schemas.response import ApiResponse

router = APIRouter()


@router.get("/evidence", response_model=ApiResponse[list[FactEvidenceOut]])
def evidence(
    subject: str = Query(...),
    predicate: str = Query(...),
    object_: str = Query(..., alias="object"),
    graph_revision_id: int | None = Query(None, ge=1),
    session: Session = Depends(get_session),
) -> list[FactEvidenceOut]:
    return [
        FactEvidenceOut.model_validate(e)
        for e in get_evidence(session, subject, predicate, object_, graph_revision_id)
    ]


@router.get("/evidence/trace", response_model=ApiResponse[FactTraceOut])
def trace_fact(
    subject: str = Query(...),
    predicate: str = Query(...),
    object_: str = Query(..., alias="object"),
    graph_revision_id: int | None = Query(None, ge=1),
    session: Session = Depends(get_session),
) -> dict:
    """从一条事实反查完整追溯链：来源连接/表/行键/字段/运行批次/证据类型。"""
    return trace_fact_evidence(session, subject, predicate, object_, graph_revision_id)


@router.get("/evidence/trace/entity", response_model=ApiResponse[EntityTraceOut])
@router.get(
    "/evidence/trace/entity/{iri:path}", response_model=ApiResponse[EntityTraceOut]
)
def trace_entity(
    iri: str,
    graph_revision_id: int | None = Query(None, ge=1),
    session: Session = Depends(get_session),
) -> dict:
    """实体维度的证据汇总。"""
    return trace_entity_evidence(session, iri, graph_revision_id)


@router.get("/evidence/fusion", response_model=ApiResponse[EntityFusionOut])
@router.get("/evidence/fusion/{iri:path}", response_model=ApiResponse[EntityFusionOut])
def trace_entity_fusion_route(
    iri: str,
    graph_revision_id: int | None = Query(None, ge=1),
    session: Session = Depends(get_session),
) -> dict:
    """实体融合解释（G-29）：来源行贡献与冲突值。"""
    return trace_entity_fusion(session, iri, graph_revision_id)


@router.get("/evidence/trace/reverse", response_model=ApiResponse[ReverseTraceOut])
def trace_reverse(
    source_id: int = Query(..., ge=1),
    table: str = Query(..., max_length=128),
    row_key: str = Query(..., max_length=256),
    graph_revision_id: int | None = Query(None, ge=1),
    session: Session = Depends(get_session),
) -> dict:
    """反向追溯：来源行 → 参与的事实与产出实体。"""
    return trace_source_rows(session, source_id, table, row_key, graph_revision_id)
