"""图谱浏览、版本与分析入口，使用既有抽取路由前缀。"""

from __future__ import annotations

from typing import Literal

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.v1.asset_audit_context import audit_asset
from app.api.v1.evidence import router as evidence_router
from app.core.db import get_session
from app.domain.extraction_service import (
    get_current_graph,
    get_entity_detail,
    list_entity_identities,
    list_graph_revisions,
    list_triples,
    resolve_graph,
    switch_current,
)
from app.domain.graph_analysis_service import diff_graph_revisions, shortest_path
from app.domain.graph_recommendation_service import recommend_layouts
from app.domain.graph_view_service import graph_view
from app.models.asset_audit import AssetAuditAction, AssetType
from app.schemas.extraction import (
    EntityDetailOut,
    EntityIdentityOut,
    EntityPage,
    GraphRevisionOut,
    GraphTripleOut,
)
from app.schemas.graph_view import GraphDiffOut, GraphRecommendationOut, PathOut
from app.schemas.response import ApiResponse

router = APIRouter()


def browse_graph(
    graph_revision_id: int | None = Query(None, ge=1),
    center: str = Query("", max_length=640),
    depth: int = Query(1, ge=1, le=2),
    excluded_types: list[str] = Query(default=[]),
    include_derived: bool = True,
    node_limit: int = Query(200, ge=1, le=500),
    edge_limit: int = Query(1000, ge=1, le=2000),
    session: Session = Depends(get_session),
) -> dict:
    return graph_view(
        session,
        graph_revision_id,
        center,
        depth,
        excluded_types,
        include_derived,
        node_limit,
        edge_limit,
    )


@router.get("/graph/current", response_model=ApiResponse[GraphRevisionOut | None])
def get_current(
    session: Session = Depends(get_session),
) -> GraphRevisionOut | None:
    gr = get_current_graph(session)
    return GraphRevisionOut.model_validate(gr) if gr else None


@router.get("/graph/revisions", response_model=ApiResponse[list[GraphRevisionOut]])
def list_revisions(
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=200),
    session: Session = Depends(get_session),
) -> list[GraphRevisionOut]:
    items, _total = list_graph_revisions(session, page, page_size)
    return [GraphRevisionOut.model_validate(i) for i in items]


@router.post(
    "/graph/{graph_revision_id}/switch", response_model=ApiResponse[GraphRevisionOut]
)
@audit_asset(
    AssetAuditAction.SWITCH_CURRENT, AssetType.GRAPH_REVISION, "graph_revision_id"
)
def switch_graph(
    graph_revision_id: int,
    session: Session = Depends(get_session),
) -> GraphRevisionOut:
    """结果集切换：任一历史成功运行可设为当前。"""
    gr = switch_current(session, graph_revision_id)
    session.commit()
    return GraphRevisionOut.model_validate(gr)


@router.get(
    "/graph/{graph_revision_id}/entities",
    response_model=ApiResponse[list[EntityIdentityOut]],
)
def list_entities(
    graph_revision_id: int,
    q: str = Query(""),
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=200),
    session: Session = Depends(get_session),
) -> list[EntityIdentityOut]:
    items, _total = list_entity_identities(
        session, graph_revision_id, q, page, page_size
    )
    return [EntityIdentityOut.model_validate(i) for i in items]


@router.get(
    "/graph/{graph_revision_id}/triples",
    response_model=ApiResponse[list[GraphTripleOut]],
)
def list_graph_triples(
    graph_revision_id: int,
    subject: str = Query(""),
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=200),
    session: Session = Depends(get_session),
) -> list[GraphTripleOut]:
    items, _total = list_triples(session, graph_revision_id, subject, page, page_size)
    return [GraphTripleOut.model_validate(i) for i in items]


@router.get("/entities", response_model=ApiResponse[EntityPage])
def search_entities(
    graph_revision_id: int | None = Query(None, ge=1),
    q: str = Query("", max_length=640),
    sort: Literal["iri", "-iri"] = "iri",
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=200),
    session: Session = Depends(get_session),
) -> EntityPage:
    gr = resolve_graph(session, graph_revision_id)
    items, total = list_entity_identities(session, gr.id, q, page, page_size, sort)
    return EntityPage(
        graph_revision_id=gr.id,
        items=[EntityIdentityOut.model_validate(item) for item in items],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.get("/entity-detail", response_model=ApiResponse[EntityDetailOut])
@router.get("/entities/{iri:path}/detail", response_model=ApiResponse[EntityDetailOut])
def entity_detail(
    iri: str,
    graph_revision_id: int | None = Query(None, ge=1),
    session: Session = Depends(get_session),
) -> dict:
    """实体详情：属性 + 出边 + 入边 + 派生边 + 证据。"""
    return get_entity_detail(session, iri, graph_revision_id)


router.include_router(evidence_router)


@router.get(
    "/graph/{base_id}/diff/{target_id}", response_model=ApiResponse[GraphDiffOut]
)
def graph_diff(
    base_id: int,
    target_id: int,
    session: Session = Depends(get_session),
) -> dict:
    """两个图谱版本的实体/三元组差异（G-24）。"""
    return diff_graph_revisions(session, base_id, target_id)


@router.get("/graph/{graph_revision_id}/path", response_model=ApiResponse[PathOut])
def graph_path(
    graph_revision_id: int,
    from_: str = Query(..., alias="from", max_length=640),
    to: str = Query(..., max_length=640),
    max_hops: int = Query(3, ge=1, le=6),
    include_derived: bool = True,
    session: Session = Depends(get_session),
) -> dict:
    """有向最短路径（G-12），直接边与派生边可分别参与。"""
    return shortest_path(
        session, graph_revision_id, from_, to, max_hops, include_derived
    )


@router.get(
    "/graph/{graph_revision_id}/layout-recommendations",
    response_model=ApiResponse[GraphRecommendationOut],
)
def graph_layout_recommendations(
    graph_revision_id: int,
    session: Session = Depends(get_session),
) -> dict:
    """从冻结本体快照的语义信号推荐图谱形态（含理由参数）。"""
    return recommend_layouts(session, graph_revision_id)
