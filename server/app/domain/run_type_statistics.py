"""按完整候选结果集聚合类型计数，不依赖画布截断或推算运行进度。"""

from __future__ import annotations

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.domain.extraction.query import get_run
from app.domain.mapping_graph_service import mapping_graph_context
from app.models.data_access import MappingRevision
from app.models.extraction import (
    DerivedEdge,
    EntityIdentity,
    GraphRevision,
    GraphTriple,
)
from app.schemas.extraction import RunTypeCount, RunTypeStatistics


def run_type_statistics(session: Session, run_id: int) -> RunTypeStatistics:
    run = get_run(session, run_id)
    result = RunTypeStatistics(
        run_id=run.id,
        state="UNAVAILABLE" if run.finished_at else "NOT_RUN",
        no_op=bool(run.counts.get("no_op")),
    )
    # Uncommitted stage data is not a complete type result or type progress.
    if run.finished_at is None:
        return result
    graph = session.scalar(select(GraphRevision).where(GraphRevision.run_id == run.id))
    if graph is None:
        return result
    context = mapping_graph_context(session, run.mapping_revision_id)
    namespace = run.cfg_snapshot.get("namespace")
    if not isinstance(namespace, str):
        return result
    revision = session.get(MappingRevision, run.mapping_revision_id)
    assert revision is not None
    entity_iris = {
        f"{namespace}{item.name}": item.iri
        for item in context.types
        if item.kind == "ENTITY"
    }
    relation_iris = {
        item.name: item.iri for item in context.types if item.kind == "RELATION"
    }
    entity_names = {
        entity_iris.get(
            f"{namespace}{item['entity_type']}", f"{namespace}{item['entity_type']}"
        ): item["entity_type"]
        for item in revision.entity_maps
        if isinstance(item.get("entity_type"), str)
    }
    relation_names = {
        relation_iris.get(item["relation_type"], item["relation_type"]): item[
            "relation_type"
        ]
        for item in revision.rel_maps
        if isinstance(item.get("relation_type"), str)
    }
    entity_counts: dict[str, int] = {}
    for iri, count in session.execute(
        select(EntityIdentity.type_iri, func.count())
        .where(EntityIdentity.graph_revision_id == graph.id)
        .group_by(EntityIdentity.type_iri)
    ):
        canonical = entity_iris.get(iri, iri)
        entity_counts[canonical] = entity_counts.get(canonical, 0) + count
    relation_counts: dict[str, int] = {}
    for predicate, count in session.execute(
        select(GraphTriple.predicate, func.count())
        .where(GraphTriple.graph_revision_id == graph.id)
        .group_by(GraphTriple.predicate)
    ):
        canonical = relation_iris.get(predicate, predicate)
        relation_counts[canonical] = relation_counts.get(canonical, 0) + count
    result.state = "AVAILABLE"
    result.result_kind = "PUBLISHED" if graph.publishable else "CANDIDATE"
    result.graph_revision_id = graph.id if graph.publishable else None
    result.entity_total = sum(entity_counts.values())
    result.relation_total = sum(relation_counts.values())
    result.derived_total = (
        session.scalar(
            select(func.count())
            .select_from(DerivedEdge)
            .where(DerivedEdge.graph_revision_id == graph.id)
        )
        or 0
    )
    result.types = [
        RunTypeCount(
            kind="ENTITY", type_iri=iri, type_name=entity_names.get(iri), count=count
        )
        for iri, count in sorted(entity_counts.items())
    ] + [
        RunTypeCount(
            kind="RELATION",
            type_iri=iri,
            type_name=relation_names.get(iri),
            count=count,
        )
        for iri, count in sorted(relation_counts.items())
    ]
    return result
