"""抽取运行、结果集、图谱事实与证据查询；不修改 current。"""

from __future__ import annotations

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.error_codes import ErrorCode
from app.core.errors import KGError
from app.models.extraction import (
    DerivedEdge,
    EntityIdentity,
    ExtractionRun,
    FactEvidence,
    GraphRevision,
    GraphTriple,
    Quarantine,
)


def get_run(session: Session, run_id: int) -> ExtractionRun:
    run = session.get(ExtractionRun, run_id)
    if run is None:
        raise KGError(ErrorCode.RESOURCE_NOT_FOUND, {"run_id": run_id})
    return run


def list_runs(
    session: Session, page: int = 1, page_size: int = 50
) -> tuple[list[ExtractionRun], int]:
    stmt = select(ExtractionRun).order_by(ExtractionRun.id.desc())
    total = session.scalar(select(func.count()).select_from(ExtractionRun)) or 0
    items = list(
        session.execute(stmt.offset((page - 1) * page_size).limit(page_size)).scalars()
    )
    return items, total


def get_current_graph(session: Session) -> GraphRevision | None:
    return (
        session.execute(select(GraphRevision).where(GraphRevision.is_current.is_(True)))
        .scalars()
        .first()
    )


def list_graph_revisions(
    session: Session, page: int = 1, page_size: int = 50
) -> tuple[list[GraphRevision], int]:
    """列出所有图谱版本（含历史），按发布时间倒序。"""
    stmt = select(GraphRevision).order_by(GraphRevision.published_at.desc())
    total = session.scalar(select(func.count()).select_from(GraphRevision)) or 0
    items = list(
        session.execute(stmt.offset((page - 1) * page_size).limit(page_size)).scalars()
    )
    return items, total


def list_entity_identities(
    session: Session,
    gr_id: int,
    q: str = "",
    page: int = 1,
    page_size: int = 50,
    sort: str = "iri",
) -> tuple[list[EntityIdentity], int]:
    stmt = select(EntityIdentity).where(EntityIdentity.graph_revision_id == gr_id)
    if q:
        stmt = stmt.where(
            EntityIdentity.iri.icontains(q, autoescape=True)
            | EntityIdentity.type_iri.icontains(q, autoescape=True)
            | EntityIdentity.row_key.icontains(q, autoescape=True)
            | EntityIdentity.attrs["name"].as_string().icontains(q, autoescape=True)
        )
    total = session.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    order = EntityIdentity.iri.desc() if sort == "-iri" else EntityIdentity.iri.asc()
    items = list(
        session.execute(
            stmt.order_by(order).offset((page - 1) * page_size).limit(page_size)
        ).scalars()
    )
    return items, total


def list_triples(
    session: Session, gr_id: int, subject: str = "", page: int = 1, page_size: int = 50
) -> tuple[list[GraphTriple], int]:
    stmt = select(GraphTriple).where(GraphTriple.graph_revision_id == gr_id)
    if subject:
        stmt = stmt.where(GraphTriple.subject == subject)
    total = session.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    items = list(
        session.execute(stmt.offset((page - 1) * page_size).limit(page_size)).scalars()
    )
    return items, total


def get_evidence(
    session: Session,
    subject: str,
    predicate: str,
    object_: str,
    graph_revision_id: int | None = None,
) -> list[FactEvidence]:
    gr = resolve_graph(session, graph_revision_id)
    return list(
        session.execute(
            select(FactEvidence).where(
                FactEvidence.subject == subject,
                FactEvidence.predicate == predicate,
                FactEvidence.object_ == object_,
                FactEvidence.graph_revision_id == gr.id,
            )
        )
        .scalars()
        .all()
    )


def resolve_graph(
    session: Session, graph_revision_id: int | None = None
) -> GraphRevision:
    """固定到显式结果集；未指定时才解析当前结果集。"""
    gr = (
        session.get(GraphRevision, graph_revision_id)
        if graph_revision_id is not None
        else get_current_graph(session)
    )
    if gr is None:
        raise KGError(
            ErrorCode.RESOURCE_NOT_FOUND,
            {"reason": "graph_not_found", "graph_revision_id": graph_revision_id},
        )
    return gr


def get_entity_detail(
    session: Session, iri: str, graph_revision_id: int | None = None
) -> dict:
    """实体详情：属性 + 出边 + 入边 + 派生边 + 证据。"""
    gr = resolve_graph(session, graph_revision_id)
    entity = (
        session.execute(
            select(EntityIdentity).where(
                EntityIdentity.iri == iri, EntityIdentity.graph_revision_id == gr.id
            )
        )
        .scalars()
        .first()
    )
    if entity is None:
        raise KGError(ErrorCode.RESOURCE_NOT_FOUND, {"iri": iri})
    out_edges = list(
        session.execute(
            select(GraphTriple).where(
                GraphTriple.subject == iri, GraphTriple.graph_revision_id == gr.id
            )
        )
        .scalars()
        .all()
    )
    in_edges = list(
        session.execute(
            select(GraphTriple).where(
                GraphTriple.object_ == iri, GraphTriple.graph_revision_id == gr.id
            )
        )
        .scalars()
        .all()
    )
    derived = list(
        session.execute(
            select(DerivedEdge).where(
                (DerivedEdge.subject == iri) | (DerivedEdge.object_ == iri),
                DerivedEdge.graph_revision_id == gr.id,
            )
        )
        .scalars()
        .all()
    )
    evidence = list(
        session.execute(
            select(FactEvidence).where(
                (FactEvidence.subject == iri) | (FactEvidence.object_ == iri),
                FactEvidence.graph_revision_id == gr.id,
            )
        )
        .scalars()
        .all()
    )
    return {
        "entity": entity,
        "out_edges": out_edges,
        "in_edges": in_edges,
        "derived_edges": derived,
        "evidence": evidence,
    }


def list_quarantine(session: Session, run_id: int) -> list[Quarantine]:
    return list(
        session.execute(
            select(Quarantine)
            .where(Quarantine.run_id == run_id)
            .order_by(Quarantine.id)
        )
        .scalars()
        .all()
    )
