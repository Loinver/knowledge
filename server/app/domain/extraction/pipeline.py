"""抽取运行与四阶段编排；使用调用方 Session，不拥有事务。"""

from __future__ import annotations

import hashlib
from collections.abc import Callable
from copy import deepcopy
from datetime import UTC, datetime

from sqlalchemy import delete, update
from sqlalchemy.orm import Session

from app.core.error_codes import ErrorCode
from app.core.errors import ExtractionCancelledError, KGError
from app.domain.derivation_service import run_derivation_stage
from app.domain.extraction_incremental import (
    clone_incremental_base,
    invalid_incremental,
    validate_incremental_mapping,
)
from app.domain.extraction_rule_stage import load_frozen_rule_snapshots, run_rule_stage
from app.domain.fusion_policy import validate_fusion_policies
from app.domain.fusion_service import freeze_fusion
from app.domain.metadata_service import get_latest_snapshot
from app.domain.source_service import datasource_engine, get_datasource
from app.models.data_access import Datasource, Mapping, MappingRevision
from app.models.enums import RunResult
from app.models.extraction import EntityIdentity, ExtractionRun, GraphRevision
from app.semantics.rules import RuleSemantics

from . import publication, source_stages


def _load_frozen_pins(session: Session, rev: MappingRevision) -> dict:
    """抽取运行级冻结引用：映射/本体/资源/规则版本，写入每条证据。

    规则钉扎取本体发布时的 pinned_revision；资源版本取本体版本的
    resource_versions 快照。上游改版不会静默改变证据解释口径。
    """
    mapping = session.get(Mapping, rev.mapping_id)
    if mapping is None:
        raise KGError(ErrorCode.RESOURCE_NOT_FOUND, {"mapping_id": rev.mapping_id})
    onto_rev, frozen_rules = load_frozen_rule_snapshots(session, rev)
    resource_versions: dict = dict(onto_rev.resource_versions or {})
    rule_revisions: dict[str, int] = {}
    for item in frozen_rules:
        identifier = item.get("identifier")
        revision = item.get("revision")
        rule_id = item.get("rule_id")
        if type(revision) is int and revision > 0:
            key = (
                identifier
                if isinstance(identifier, str) and identifier
                else f"rule:{rule_id}"
            )
            rule_revisions[key] = revision
    return {
        "mapping_revision_id": rev.id,
        "ontology_revision": rev.onto_version,
        "ontology_id": mapping.ontology_id,
        "resource_versions": resource_versions,
        "rule_revisions": rule_revisions,
    }


def start_run(
    session: Session,
    mapping_revision_id: int,
    datasource_id: int,
    namespace: str = "https://example.org/kg/",
    *,
    semantics: RuleSemantics,
    progress: Callable[[str, dict], None] | None = None,
    cancel_check: Callable[[], bool] | None = None,
    watermarks: dict | None = None,
    watermark_out: dict | None = None,
    publish: bool = True,
    incremental: bool = False,
    base_graph_revision_id: int | None = None,
) -> ExtractionRun:
    """启动抽取运行。同步执行四阶段，状态机落库。

    progress / cancel_check / watermarks 供异步任务使用：进度按阶段
    回调，取消在阶段边界协作生效，水位用于增量过滤与新水位写出。
    """
    # Serializes runs of one frozen mapping before choosing/publishing a base.
    session.execute(
        update(MappingRevision)
        .where(MappingRevision.id == mapping_revision_id)
        .values(id=MappingRevision.id)
    )
    rev = session.get(MappingRevision, mapping_revision_id)
    if rev is None:
        raise KGError(
            ErrorCode.RESOURCE_NOT_FOUND,
            {"mapping_revision_id": mapping_revision_id},
        )
    if rev.revision == 0:
        raise KGError(
            ErrorCode.VALIDATION_VIOLATION,
            {"reason": "cannot_run_draft", "revision": mapping_revision_id},
        )
    ds = get_datasource(session, datasource_id)
    snap = get_latest_snapshot(session, datasource_id)
    if snap is None:
        raise KGError(
            ErrorCode.INVALID_REQUEST,
            {"datasource_id": datasource_id, "reason": "no_metadata_snapshot"},
        )

    pins = _load_frozen_pins(session, rev)
    cfg = {
        "mapping_revision_id": mapping_revision_id,
        "datasource_id": datasource_id,
        "namespace": namespace,
        "onto_version": rev.onto_version,
        "pins": pins,
    }
    if watermarks and (not incremental or base_graph_revision_id is None):
        raise invalid_incremental("incremental_base_required")
    if incremental:
        validate_incremental_mapping(rev, snap.catalog)
        if base_graph_revision_id is not None:
            for em in rev.entity_maps:
                entry = (watermarks or {}).get(em["table"])
                if (
                    not isinstance(entry, dict)
                    or entry.get("field") != em["incremental_field"]
                    or "value" not in entry
                    or (entry["value"] is not None and type(entry["value"]) is not int)
                ):
                    raise invalid_incremental("incremental_watermark_incomplete")
        cfg["incremental"] = {
            "version": 1,
            "base_graph_revision_id": base_graph_revision_id,
            "mode": "APPEND_ONLY" if base_graph_revision_id else "INITIAL_FULL",
            "input_watermarks": deepcopy(watermarks or {}),
            "relation_scan_mode": "FULL",
        }
    staged_watermarks = deepcopy(watermarks or {})
    # Legacy frozen revisions remain readable, but cannot silently keep first-row wins.
    validate_fusion_policies(rev.entity_maps)
    run = ExtractionRun(
        mapping_revision_id=mapping_revision_id,
        status=RunResult.PARTIAL,
        cfg_snapshot=cfg,
        fingerprint=None,
        counts={},
    )
    session.add(run)
    session.flush()

    try:
        counts = _execute_four_phases(
            session,
            run,
            rev,
            ds,
            snap.catalog,
            namespace,
            semantics=semantics,
            progress=progress,
            cancel_check=cancel_check,
            watermarks=watermarks,
            watermark_out=staged_watermarks,
        )
    except KGError as exc:
        run.status = (
            RunResult.CANCELLED
            if isinstance(exc, ExtractionCancelledError)
            else RunResult.FAILED
        )
        run.finished_at = datetime.now(UTC)
        run.counts = {"error": exc.params.get("reason", exc.code.value)}
        exc.params = {**exc.params, "run_id": run.id}
        session.flush()
        raise
    except Exception:
        run.status = RunResult.FAILED
        run.finished_at = datetime.now(UTC)
        run.counts = {"error": "source_execution_failed"}
        session.flush()
        raise KGError(
            ErrorCode.SOURCE_UNREACHABLE,
            {"run_id": run.id, "reason": "source_execution_failed"},
        ) from None

    run.counts = counts
    run.fingerprint = _compute_fingerprint(cfg, counts)
    # 失败保护：零产出判 FAILED
    zero_output = (
        counts.get("entity_count", 0) == 0 and counts.get("triple_count", 0) == 0
    )
    only_quarantine = (
        counts.get("quarantine_count", 0) > 0 and counts.get("entity_count", 0) == 0
    )
    if counts.get("no_op"):
        run.status = RunResult.SUCCESS
    elif (
        zero_output
        or only_quarantine
        or (incremental and counts.get("quarantine_count", 0))
    ):
        run.status = RunResult.FAILED
    else:
        run.status = (
            RunResult.SUCCESS
            if counts.get("quarantine_count", 0) == 0
            else RunResult.PARTIAL
        )
    run.finished_at = datetime.now(UTC)
    session.flush()

    # 成功才创建 graph_revision 并设 is_current（失败不覆盖）
    if run.status == RunResult.SUCCESS:
        run.cfg_snapshot = {
            **run.cfg_snapshot,
            "output_watermarks": deepcopy(staged_watermarks),
        }
        if watermark_out is not None:
            watermark_out.update(staged_watermarks)
    if (
        publish
        and not counts.get("no_op")
        and run.status in (RunResult.SUCCESS, RunResult.PARTIAL)
    ):
        publication.publish_graph_revision(session, run)
    return run


def _execute_four_phases(
    session: Session,
    run: ExtractionRun,
    rev: MappingRevision,
    ds: Datasource,
    catalog: dict,
    namespace: str,
    *,
    semantics: RuleSemantics,
    progress: Callable[[str, dict], None] | None = None,
    cancel_check: Callable[[], bool] | None = None,
    watermarks: dict | None = None,
    watermark_out: dict | None = None,
) -> dict:
    """四阶段执行。返回计数。

    阶段1/2 在源库上抽取；阶段3 规则校验与阶段4 派生推导在本库
    刚建好的候选图（gr）上执行，不回读源库。
    """
    table_set = source_stages._index_catalog_tables(catalog)
    # 先建一个临时 graph_revision 给 entity/triple 挂（run 结束时统一发布）
    gr = GraphRevision(run_id=run.id, is_current=False, publishable=False)
    session.add(gr)
    session.flush()

    entity_iri_index: dict[str, dict] = {}  # IRI -> {type, row_key}
    # (table, row_key) / ("type:<entity_type>", 业务键) -> IRI，端点解析索引
    key_index: dict[tuple[str, str], str] = {}
    incremental_cfg = run.cfg_snapshot.get("incremental") or {}
    inherited_entities = 0
    inherited_evidence = 0
    base_id = incremental_cfg.get("base_graph_revision_id")
    if base_id is not None:
        inherited_entities, inherited_evidence = clone_incremental_base(
            session, base_id, run, gr, rev, entity_iri_index, key_index
        )

    def _check_cancel() -> None:
        if cancel_check is not None and cancel_check():
            raise ExtractionCancelledError()

    def _report(phase: str, extra: dict) -> None:
        if progress is not None:
            progress(
                phase,
                {
                    "entity_count": len(entity_iri_index),
                    "triple_count": triple_count,
                    "quarantine_count": quarantine_count,
                    **extra,
                },
            )

    quarantine_count = 0
    evidence_count = 0
    fusion_groups: dict[str, dict] = {}
    rejected_keys: set[tuple[str, str]] = set()

    triple_count = 0
    rel_evidence = 0
    with datasource_engine(ds) as engine:
        _check_cancel()
        # 阶段1：实体映射
        for em in rev.entity_maps or []:
            n, q = source_stages._phase1_entity(
                session,
                run,
                gr,
                em,
                engine,
                table_set,
                namespace,
                entity_iri_index,
                key_index,
                watermarks=watermarks,
                watermark_out=watermark_out,
                fusion_groups=fusion_groups,
                rejected_keys=rejected_keys,
            )
            quarantine_count += q
            evidence_count += n
        blocked, fusion_quarantine = freeze_fusion(
            session, run, gr, fusion_groups, entity_iri_index
        )
        quarantine_count += fusion_quarantine
        _report("entities", {"evidence_count": evidence_count})

        _check_cancel()
        if base_id is not None and evidence_count == 0 and quarantine_count == 0:
            return {
                "entity_count": 0,
                "triple_count": 0,
                "quarantine_count": 0,
                "evidence_count": 0,
                "derived_edge_count": 0,
                "no_op": 1,
                "inherited_entity_count": inherited_entities,
                "new_entity_row_count": 0,
            }
        # 阶段2：关系映射
        for rm in rev.rel_maps or []:
            t, q, e = source_stages._phase2_relation(
                session,
                run,
                gr,
                rm,
                engine,
                table_set,
                namespace,
                entity_iri_index,
                key_index,
                rejected_keys=rejected_keys,
                fusion_tables={
                    em["table"] for em in rev.entity_maps or [] if em.get("match_keys")
                },
            )
            triple_count += t
            quarantine_count += q
            rel_evidence += e
        _report("relations", {"evidence_count": evidence_count + rel_evidence})

    if blocked:
        session.execute(
            delete(EntityIdentity).where(
                EntityIdentity.graph_revision_id == gr.id,
                EntityIdentity.iri.in_(blocked),
            )
        )
        for iri in blocked:
            entity_iri_index.pop(iri, None)

    entity_count = len(entity_iri_index)

    _check_cancel()
    # 阶段3：规则校验（实例校验报告 + DATA 规则执行，命中写隔离）
    rule_stage = run_rule_stage(session, run, gr, rev, semantics=semantics)
    quarantine_count += rule_stage["quarantined_by_rule"]
    _report("rules", {"evidence_count": evidence_count + rel_evidence})

    _check_cancel()
    # 阶段4：派生推导（DERIVATION 规则执行，写 DerivedEdge）
    derived_count = run_derivation_stage(session, run, gr, rev)
    _report("derivation", {"evidence_count": evidence_count + rel_evidence})
    _check_cancel()

    counts = {
        "entity_count": entity_count,
        "triple_count": triple_count,
        "quarantine_count": quarantine_count,
        "evidence_count": inherited_evidence + evidence_count + rel_evidence,
        "derived_edge_count": derived_count,
        "rule_violation_count": rule_stage["rule_violation_count"],
        "validation_summary": rule_stage["validation_summary"],
        "rule_results": rule_stage["rule_results"],
    }
    if incremental_cfg:
        counts.update(
            inherited_entity_count=inherited_entities,
            inherited_evidence_count=inherited_evidence,
            new_entity_row_count=evidence_count,
            new_entity_count=entity_count - inherited_entities,
        )
    return counts


def _compute_fingerprint(cfg: dict, counts: dict) -> str:
    """幂等指纹：基于配置 + 实体 IRI 数 + 三元组数。"""
    raw = f"{cfg}|{counts.get('entity_count', 0)}|{counts.get('triple_count', 0)}"
    return hashlib.sha256(raw.encode()).hexdigest()[:16]
