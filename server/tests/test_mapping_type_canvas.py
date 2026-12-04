"""冻结映射画布与完整结果类型统计的只读回归。"""

from __future__ import annotations

from collections.abc import Iterator
from datetime import UTC, datetime

import pytest
from app.api.errors import install_error_handler
from app.api.v1.extraction import router as extraction_router
from app.api.v1.mappings import router as mappings_router
from app.core.db import Base, get_session
from app.core.errors import KGError
from app.domain.mapping_graph_service import mapping_graph_context
from app.domain.run_type_statistics import run_type_statistics
from app.models.data_access import Mapping, MappingRevision
from app.models.domain import Ontology, OntologyRevision
from app.models.enums import ResourceKind, ResourceStatus
from app.models.extraction import (
    DerivedEdge,
    EntityIdentity,
    ExtractionRun,
    GraphRevision,
    GraphTriple,
)
from app.models.resource import ModelResource, Namespace, ResourceRevision
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool


@pytest.fixture()
def session() -> Iterator[Session]:
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    Base.metadata.create_all(engine)
    with Session(engine) as db:
        namespace = Namespace(prefix="canvas", iri="https://example.org/model/")
        db.add(namespace)
        db.flush()
        for rid, name, kind in [
            (1, "Person", ResourceKind.ENTITY),
            (2, "Company", ResourceKind.ENTITY),
            (3, "WorksFor", ResourceKind.OBJECT_PROP),
        ]:
            db.add(
                ModelResource(
                    id=rid,
                    name=name,
                    kind=kind,
                    namespace_id=namespace.id,
                    iri=f"{namespace.iri}{name}",
                    current_revision=2,
                    status=ResourceStatus.PUBLISHED,
                    label_i18n={"zh-CN": "已修改的当前名称"},
                )
            )
            db.add(
                ResourceRevision(
                    resource_id=rid,
                    revision=1,
                    checksum="0" * 64,
                    payload={
                        "name": name,
                        "kind": kind.value,
                        "iri": f"{namespace.iri}{name}",
                        "namespace": {"prefix": namespace.prefix, "iri": namespace.iri},
                        "label_i18n": {"zh-CN": f"冻结{name}", "en-US": name},
                        "parent_ids": [],
                        "datatype_props": [],
                        "resource_refs": [
                            {"target_id": 1, "role": "relation_domain"},
                            {"target_id": 2, "role": "relation_range"},
                        ]
                        if rid == 3
                        else [],
                    },
                )
            )
        db.add(
            Ontology(
                id=1, name="Canvas", iri="https://example.org/onto", current_revision=2
            )
        )
        db.add(
            OntologyRevision(
                ontology_id=1,
                revision=1,
                ref_domains=[],
                ref_types=[1, 2, 3],
                rules=[],
                resource_versions={"1": 1, "2": 1, "3": 1},
            )
        )
        db.add(Mapping(id=1, name="Subset", ontology_id=1, current_revision=1))
        db.flush()
        db.add(
            MappingRevision(
                id=1,
                mapping_id=1,
                revision=1,
                onto_version=1,
                entity_maps=[{"entity_type": "Person", "table": "people"}],
                rel_maps=[],
            )
        )
        db.flush()
        db.commit()
        yield db
    engine.dispose()


def make_run(
    session: Session, status: str = "SUCCESS", finished: bool = True
) -> ExtractionRun:
    run = ExtractionRun(
        mapping_revision_id=1,
        status=status,
        cfg_snapshot={"namespace": "urn:instance:"},
        finished_at=datetime.now(UTC) if finished else None,
    )
    session.add(run)
    session.flush()
    return run


def test_frozen_context_includes_unmapped_types_and_frozen_endpoints(
    session: Session,
) -> None:
    context = mapping_graph_context(session, 1)
    assert context.frozen is True and context.ontology_revision == 1
    assert [item.name for item in context.types] == ["Person", "Company", "WorksFor"]
    assert context.types[0].label_i18n == {"zh-CN": "冻结Person", "en-US": "Person"}
    assert context.types[2].source_iri == "https://example.org/model/Person"
    assert context.types[2].target_iri == "https://example.org/model/Company"


def test_draft_is_not_interpreted_as_frozen_and_missing_snapshot_fails(
    session: Session,
) -> None:
    session.add(MappingRevision(id=2, mapping_id=1, revision=0, onto_version=0))
    session.flush()
    with pytest.raises(KGError):
        mapping_graph_context(session, 2)
    revision = session.get(MappingRevision, 1)
    assert revision is not None
    revision.onto_version = 99
    with pytest.raises(KGError):
        mapping_graph_context(session, 1)


def test_statistics_count_complete_results_parallel_relations_and_inherited_entities(
    session: Session,
) -> None:
    run = make_run(session)
    graph = GraphRevision(run_id=run.id, publishable=True, is_current=True)
    session.add(graph)
    session.flush()
    session.add_all(
        [
            EntityIdentity(
                graph_revision_id=graph.id,
                iri=f"person:{i}",
                type_iri="urn:instance:Person",
                row_key=str(i),
                attrs={},
            )
            for i in range(251)
        ]
    )
    # Existing result rows and inherited rows share the same result-set semantics.
    session.add(
        EntityIdentity(
            graph_revision_id=graph.id,
            iri="company:1",
            type_iri="urn:instance:Company",
            row_key="1",
            attrs={},
        )
    )
    session.add_all(
        [
            GraphTriple(
                graph_revision_id=graph.id,
                subject="person:0",
                predicate="WorksFor",
                object_="company:1",
            )
            for _ in range(3)
        ]
    )
    session.add(
        DerivedEdge(
            graph_revision_id=graph.id,
            subject="person:0",
            predicate="Derived",
            object_="company:1",
        )
    )
    session.flush()
    result = run_type_statistics(session, run.id)
    assert result.entity_total == 252 and result.relation_total == 3
    assert result.derived_total == 1 and result.result_kind == "PUBLISHED"
    assert result.graph_revision_id == graph.id
    assert {(item.kind, item.type_iri): item.count for item in result.types} == {
        ("ENTITY", "https://example.org/model/Person"): 251,
        ("ENTITY", "https://example.org/model/Company"): 1,
        ("RELATION", "https://example.org/model/WorksFor"): 3,
    }
    assert graph.is_current is True


@pytest.mark.parametrize("status", ["FAILED", "CANCELLED", "PARTIAL", "SUCCESS"])
def test_empty_candidate_counts_are_real_zero_and_do_not_imply_publication(
    session: Session, status: str
) -> None:
    run = make_run(session, status)
    session.add(GraphRevision(run_id=run.id, publishable=False, is_current=False))
    session.flush()
    result = run_type_statistics(session, run.id)
    assert result.state == "AVAILABLE"
    assert result.entity_total == result.relation_total == 0
    assert result.result_kind == "CANDIDATE" and result.graph_revision_id is None


def test_unfinished_and_missing_results_do_not_claim_zero(session: Session) -> None:
    run = make_run(session, "PARTIAL", finished=False)
    session.add(GraphRevision(run_id=run.id, publishable=False))
    session.flush()
    result = run_type_statistics(session, run.id)
    assert result.state == "NOT_RUN" and result.entity_total is None
    failed = make_run(session, "FAILED")
    missing = run_type_statistics(session, failed.id)
    assert missing.state == "UNAVAILABLE" and missing.relation_total is None


def test_incremental_no_op_exposes_candidate_counts_without_current_switch(
    session: Session,
) -> None:
    run = make_run(session)
    run.counts = {"no_op": 1}
    session.add(GraphRevision(run_id=run.id, publishable=False))
    session.flush()
    result = run_type_statistics(session, run.id)
    assert result.no_op and result.result_kind == "CANDIDATE"


def test_legacy_mapping_type_names_and_missing_namespace_remain_honest(
    session: Session,
) -> None:
    revision = session.get(MappingRevision, 1)
    assert revision is not None
    revision.rel_maps = [{"relation_type": "LegacyRelation", "table": "links"}]
    run = make_run(session)
    graph = GraphRevision(run_id=run.id, publishable=True)
    session.add(graph)
    session.flush()
    session.add(
        GraphTriple(
            graph_revision_id=graph.id,
            subject="a",
            predicate="LegacyRelation",
            object_="b",
        )
    )
    session.flush()
    result = run_type_statistics(session, run.id)
    assert result.types[0].type_name == "LegacyRelation"
    assert result.types[0].count == 1
    run.cfg_snapshot = {}
    missing = run_type_statistics(session, run.id)
    assert missing.state == "UNAVAILABLE" and missing.entity_total is None


def test_read_endpoints_use_generated_response_contract(session: Session) -> None:
    app = FastAPI()
    install_error_handler(app)
    app.include_router(mappings_router, prefix="/api/v1")
    app.include_router(extraction_router, prefix="/api/v1")
    app.dependency_overrides[get_session] = lambda: session
    run = make_run(session, "FAILED")
    with TestClient(app) as client:
        graph = client.get("/api/v1/mappings/revisions/1/graph-context")
        assert graph.status_code == 200
        assert graph.json()["types"][2]["kind"] == "RELATION"
        stats = client.get(f"/api/v1/extraction/runs/{run.id}/type-statistics")
        assert stats.status_code == 200 and stats.json()["state"] == "UNAVAILABLE"
