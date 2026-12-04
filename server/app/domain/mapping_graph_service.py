"""只读映射图上下文，始终沿映射冻结版本解析类型与端点。"""

from __future__ import annotations

from sqlalchemy.orm import Session

from app.domain.mapping_service import get_frozen_revision, get_mapping
from app.domain.ontology_snapshot import (
    effective_datatype_props,
    load_ontology_snapshot,
    relation_endpoints,
)
from app.models.enums import ResourceKind
from app.schemas.mapping import MappingGraphContext, MappingGraphType


def mapping_graph_context(session: Session, revision_id: int) -> MappingGraphContext:
    revision = get_frozen_revision(session, revision_id)
    mapping = get_mapping(session, revision.mapping_id)
    snapshots = load_ontology_snapshot(
        session, mapping.ontology_id, revision.onto_version
    )
    iris = {rid: item.iri for rid, item in snapshots.items()}
    types: list[MappingGraphType] = []
    for item in snapshots.values():
        if item.kind in {ResourceKind.ENTITY, ResourceKind.ASSOC}:
            types.append(
                MappingGraphType(
                    id=item.id,
                    kind="ENTITY",
                    name=item.name,
                    iri=item.iri,
                    label_i18n=item.label_i18n,
                    properties=[
                        prop.name
                        for prop in effective_datatype_props(snapshots, item.id)
                    ],
                )
            )
        elif item.kind == ResourceKind.OBJECT_PROP:
            source, target = relation_endpoints(item, iris)
            types.append(
                MappingGraphType(
                    id=item.id,
                    kind="RELATION",
                    name=item.name,
                    iri=item.iri,
                    label_i18n=item.label_i18n,
                    source_iri=source,
                    target_iri=target,
                )
            )
    return MappingGraphContext(
        ontology_id=mapping.ontology_id,
        ontology_revision=revision.onto_version,
        frozen=True,
        types=types,
    )
