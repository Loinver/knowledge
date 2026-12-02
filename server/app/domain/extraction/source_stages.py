"""源库实体/关系映射阶段及其身份、隔离和来源证据写入。"""

from __future__ import annotations

from sqlalchemy import bindparam, inspect, literal_column, quoted_name
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session

from app.connectors.sql import select_source_rows
from app.domain.extraction_incremental import invalid_incremental
from app.domain.fusion_service import collect_fusion_row
from app.domain.mapping_compiler import _apply_transform
from app.models.extraction import (
    EntityIdentity,
    ExtractionRun,
    FactEvidence,
    GraphRevision,
    GraphTriple,
    Quarantine,
)


def _index_catalog_tables(catalog: dict) -> set[str]:
    tables: set[str] = set()
    for s in catalog.get("schemas", []):
        sname = s.get("schema", "main")
        for t in s.get("tables", []):
            tables.add(f"{sname}:{t['name']}")
            tables.add(t["name"])
    return tables


def _table_in_catalog(table: str, schema: str, table_set: set[str]) -> bool:
    return table in table_set or f"{schema}:{table}" in table_set


def _greater_value(candidate: object, incumbent: object | None) -> bool:
    """水位取 max：数值按数值比较，其余按字符串；类型混排时保守取候选。"""
    if incumbent is None:
        return True
    if isinstance(candidate, int | float) and isinstance(incumbent, int | float):
        return candidate > incumbent
    return str(candidate) > str(incumbent)


def _stable_iri(namespace: str, entity_type: str, row_key: str) -> str:
    """稳定 IRI：namespace + entity_type + '-' + row_key。幂等基础。"""
    safe_key = str(row_key).replace(" ", "_").replace("|", "-")
    return f"{namespace}{entity_type}/{safe_key}"


def _phase1_entity(
    session: Session,
    run: ExtractionRun,
    gr: GraphRevision,
    em: dict,
    engine: Engine,
    table_set: set[str],
    namespace: str,
    entity_iri_index: dict,
    key_index: dict[tuple[str, str], str],
    *,
    watermarks: dict | None = None,
    watermark_out: dict | None = None,
    fusion_groups: dict[str, dict] | None = None,
    rejected_keys: set[tuple[str, str]] | None = None,
) -> tuple[int, int]:
    """阶段1：实体映射。返回 (evidence_count, quarantine_count)。

    match_keys 存在时按业务键生成 IRI：多张来源表映射到同一 entity_type
    且业务键值相同 → 融合为同一实体，但每张来源表各自保留证据。
    """
    table = em.get("table", "")
    schema = em.get("schema", "main")
    entity_type = em.get("entity_type", "")
    field_maps = em.get("field_maps", [])
    key_fields = em.get("key_fields", [])
    match_keys = em.get("match_keys") or []
    incremental_field = em.get("incremental_field")
    watermark: object | None = None
    if watermarks and incremental_field:
        entry = watermarks.get(table) or {}
        if entry.get("field") == incremental_field:
            watermark = entry.get("value")
    watermark_max: object | None = None
    evidence_n = 0
    quarantine_n = 0

    if not _table_in_catalog(table, schema, table_set):
        session.add(
            _make_quarantine(
                run,
                table,
                "N/A",
                "_table",
                None,
                ["table_check"],
                "table_not_in_catalog",
            )
        )
        return 0, 1

    sql = select_source_rows(table, schema)
    query_params: dict = {}
    if watermark is not None and incremental_field:
        sql = sql.where(
            literal_column(quoted_name(incremental_field, True))
            > bindparam("kg_watermark")
        )
        query_params["kg_watermark"] = watermark
    try:
        with engine.connect() as conn:
            result = conn.execute(sql, query_params)
            raw_rows = [dict(r._mapping) for r in result.fetchall()]
    except Exception:
        session.add(
            _make_quarantine(
                run, table, "N/A", "_query", None, ["query"], "query_failed"
            )
        )
        return 0, 1

    for idx, raw in enumerate(raw_rows):
        if run.cfg_snapshot.get("incremental") and (
            type(raw.get(incremental_field)) is not int
            or any(type(raw.get(key)) is not int for key in key_fields)
        ):
            raise invalid_incremental("incremental_requires_integer_values")
        # row_key
        if key_fields:
            key_parts = [str(raw.get(k)) for k in key_fields if raw.get(k) is not None]
            row_key = "|".join(key_parts) if key_parts else f"row-{idx}"
        else:
            row_key = f"row-{idx}"

        if incremental_field:
            current = raw.get(incremental_field)
            if current is not None and _greater_value(current, watermark_max):
                watermark_max = current

        # 空键检查
        empty_keys = [k for k in key_fields if raw.get(k) is None or raw.get(k) == ""]
        for ek in empty_keys:
            session.add(
                _make_quarantine(
                    run,
                    table,
                    row_key,
                    ek,
                    str(raw.get(ek)),
                    ["key_check"],
                    "empty_key",
                )
            )
            quarantine_n += 1

        # 业务键（跨表融合）检查与 IRI 选择
        match_value = ""
        invalid_match_key = False
        for mk in match_keys:
            value = raw.get(mk)
            if value is None or value == "":
                invalid_match_key = True
                session.add(
                    _make_quarantine(
                        run,
                        table,
                        row_key,
                        mk,
                        str(value),
                        ["match_key"],
                        "empty_business_key",
                    )
                )
                quarantine_n += 1
            else:
                match_value = f"{match_value}|{value}" if match_value else str(value)
        if match_keys and (empty_keys or invalid_match_key):
            if rejected_keys is not None:
                rejected_keys.add((table, row_key))
                if match_value and not invalid_match_key:
                    rejected_keys.add((f"type:{entity_type}", match_value))
            continue
        identity_key = match_value if match_value else row_key
        iri = _stable_iri(namespace, entity_type, identity_key)
        if run.cfg_snapshot.get("incremental") and (table, row_key) in key_index:
            raise invalid_incremental("incremental_row_update_unsupported")
        if run.cfg_snapshot.get("incremental") and iri in entity_iri_index:
            raise invalid_incremental("incremental_identity_collision")
        key_index[(table, row_key)] = iri
        if match_value:
            key_index[(f"type:{entity_type}", match_value)] = iri
        # 转换字段
        attrs: dict = {}
        invalid_fields: set[str] = set()
        for fm in field_maps:
            target = fm.get("target_attr", "")
            source = fm.get("source_field", "")
            transform = fm.get("transform", "IDENTITY")
            params = fm.get("transform_params") or {}
            null_policy = fm.get("null_policy", "NULLABLE")
            default_value = fm.get("default_value")
            raw_value = raw.get(source)
            is_empty = raw_value is None or raw_value == ""
            if is_empty:
                if null_policy == "REQUIRED":
                    invalid_fields.add(target)
                    session.add(
                        _make_quarantine(
                            run,
                            table,
                            row_key,
                            source,
                            str(raw_value),
                            ["transform"],
                            "required_violation",
                        )
                    )
                    quarantine_n += 1
                    continue
                elif null_policy == "DEFAULT":
                    attrs[target] = default_value
                elif null_policy == "SKIP":
                    continue
                else:
                    attrs[target] = None
            else:
                converted, conv_err = _apply_transform(
                    transform, params, raw_value, target, idx, entity_type
                )
                if conv_err:
                    invalid_fields.add(target)
                    session.add(
                        _make_quarantine(
                            run,
                            table,
                            row_key,
                            source,
                            str(raw_value),
                            ["transform:" + transform],
                            conv_err.get("code", "transform_failed"),
                        )
                    )
                    quarantine_n += 1
                else:
                    attrs[target] = converted

        if match_keys and fusion_groups is not None:
            collect_fusion_row(
                fusion_groups,
                iri,
                em,
                run.cfg_snapshot["datasource_id"],
                row_key,
                raw,
                attrs,
                invalid_fields,
            )

        # 存 EntityIdentity（幂等：同 IRI 更新）
        if iri not in entity_iri_index:
            ei = EntityIdentity(
                graph_revision_id=gr.id,
                iri=iri,
                type_iri=f"{namespace}{entity_type}",
                row_key=row_key,
                attrs={} if match_keys else attrs,
            )
            session.add(ei)
            entity_iri_index[iri] = {
                "type": entity_type,
                "row_key": row_key,
                "table": table,
            }
        # 证据
        session.add(
            _make_evidence(
                gr,
                run,
                iri,
                "_entity_attrs",
                iri,
                table,
                row_key,
                [fm.get("source_field") for fm in field_maps],
                "ENTITY",
                [
                    {
                        "column": fm.get("source_field"),
                        "target": fm.get("target_attr"),
                        "transform": fm.get("transform", "IDENTITY"),
                        "params": fm.get("transform_params") or {},
                    }
                    for fm in field_maps
                ],
            )
        )
        evidence_n += 1
    session.flush()
    if (
        watermark_out is not None
        and incremental_field
        and (watermark_max is not None or table not in watermark_out)
    ):
        watermark_out[table] = {"field": incremental_field, "value": watermark_max}
    return evidence_n, quarantine_n


def _phase2_relation(
    session: Session,
    run: ExtractionRun,
    gr: GraphRevision,
    rm: dict,
    engine: Engine,
    table_set: set[str],
    namespace: str,
    entity_iri_index: dict,
    key_index: dict[tuple[str, str], str],
    *,
    rejected_keys: set[tuple[str, str]] | None = None,
    fusion_tables: set[str] | None = None,
) -> tuple[int, int, int]:
    """阶段2：关系映射。返回 (triple_count, quarantine_count, evidence_count)。

    端点支持多候选（多态）：candidates 按列非空或 type_field 判别值选表，
    如股东表按 shareholder_type 决定引用自然人表或企业表。
    ASSOCIATIVE 关联属性写入边 props，使持股比例/金额/角色在图上可读。
    """
    table = rm.get("table", "")
    schema = rm.get("schema", "main")
    rel_type = rm.get("relation_type", "")
    mode = rm.get("mode", "")
    triple_n = 0
    quarantine_n = 0
    evidence_n = 0
    rejected = rejected_keys or set()

    def endpoint_blocked(
        table_name: str, key: object, entity_type: str | None = None
    ) -> bool:
        keys = [(table_name, str(key))]
        if entity_type:
            keys.append((f"type:{entity_type}", str(key)))
        return (
            table_name in (fusion_tables or set())
            and not any(item in key_index for item in keys)
        ) or any(
            item in rejected
            or entity_iri_index.get(key_index.get(item), {}).get("fusion_quarantined")
            for item in keys
        )

    def quarantine_endpoint(row: str) -> None:
        session.add(
            _make_quarantine(
                run,
                table,
                row,
                "_endpoint",
                None,
                ["fusion"],
                "fusion_endpoint_quarantined",
            )
        )

    if not _table_in_catalog(table, schema, table_set):
        session.add(
            _make_quarantine(
                run,
                table,
                "N/A",
                "_table",
                None,
                ["table_check"],
                "table_not_in_catalog",
            )
        )
        return 0, 1, 0

    sql = select_source_rows(table, schema)
    try:
        with engine.connect() as conn:
            key_fields = (
                inspect(conn)
                .get_pk_constraint(table, schema=None if schema == "main" else schema)
                .get("constrained_columns", [])
            )
            foreign_keys = (
                inspect(conn).get_foreign_keys(
                    table, schema=None if schema == "main" else schema
                )
                if mode == "FK"
                else []
            )
            result = conn.execute(sql)
            raw_rows = [dict(r._mapping) for r in result.fetchall()]
    except Exception:
        session.add(
            _make_quarantine(
                run, table, "N/A", "_query", None, ["query"], "query_failed"
            )
        )
        return 0, 1, 0

    attr_fields = [
        a.get("field", "") for a in rm.get("attributes", []) if a.get("field")
    ]
    # 二跳端点：预先把经由表整表载入（多态股东等结构），键为连接值
    src_via_rows = _load_via_rows(engine, rm.get("source"), table_set)
    tgt_via_rows = _load_via_rows(engine, rm.get("target"), table_set)

    def _quarantine_via_table(table_name: str) -> tuple[int, int, int]:
        # 经由表不在目录：整表隔离，不逐行报
        session.add(
            _make_quarantine(
                run,
                table_name,
                "N/A",
                "_table",
                None,
                ["table_check"],
                "table_not_in_catalog",
            )
        )
        return triple_n, quarantine_n + 1, evidence_n

    if isinstance(src_via_rows, str):
        return _quarantine_via_table(src_via_rows)
    if isinstance(tgt_via_rows, str):
        return _quarantine_via_table(tgt_via_rows)

    for idx, raw in enumerate(raw_rows):
        row_key = (
            "|".join(str(raw[key]) for key in key_fields)
            if key_fields
            else f"row-{idx}"
        )
        if mode == "FK":
            fk_field = rm.get("fk_field", "")
            src_val = raw.get(fk_field)
            if src_val is None or src_val == "":
                session.add(
                    _make_quarantine(
                        run,
                        table,
                        row_key,
                        fk_field,
                        str(src_val),
                        ["fk"],
                        "empty_endpoint",
                    )
                )
                quarantine_n += 1
                continue
            # FK: subject 是当前表实体，object 是被引用表实体
            subject_key = (
                row_key
                if run.cfg_snapshot.get("incremental")
                else str(raw.get("id", f"fk-{idx}"))
            )
            targets = [
                fk for fk in foreign_keys if fk.get("constrained_columns") == [fk_field]
            ]
            target_table = targets[0]["referred_table"] if len(targets) == 1 else None
            known_targets = [
                iri
                for iri, info in entity_iri_index.items()
                if info.get("row_key") == str(src_val)
                and not info.get("fusion_quarantined")
            ]
            # A rejection from an unrelated table with the same key must never
            # poison a known FK target. Prefer the source's actual FK metadata.
            target_blocked = (
                endpoint_blocked(target_table, src_val)
                if target_table is not None
                else len(known_targets) > 1
                or (
                    not known_targets
                    and (
                        any(key == str(src_val) for _, key in rejected)
                        or any(
                            info.get("row_key") == str(src_val)
                            and info.get("fusion_quarantined")
                            for info in entity_iri_index.values()
                        )
                    )
                )
            )
            # Reject both endpoints before either lookup can create a stub.
            if endpoint_blocked(table, subject_key) or target_blocked:
                quarantine_endpoint(row_key)
                quarantine_n += 1
                continue
            subject_iri = _lookup_or_stub(
                entity_iri_index, namespace, table, subject_key, session, gr, key_index
            )
            if run.cfg_snapshot.get("incremental"):
                if len(targets) != 1:
                    raise invalid_incremental("incremental_fk_target_unknown")
                object_iri = key_index.get((targets[0]["referred_table"], str(src_val)))
                if object_iri is None:
                    raise invalid_incremental("incremental_fk_endpoint_missing")
            elif target_table is not None:
                object_iri = _lookup_or_stub(
                    entity_iri_index,
                    namespace,
                    target_table,
                    str(src_val),
                    session,
                    gr,
                    key_index,
                )
            elif len(known_targets) == 1:
                object_iri = known_targets[0]
            else:
                object_iri = _resolve_ref_iri(
                    entity_iri_index, namespace, src_val, session, gr
                )
            if _quarantine_fusion_endpoint(
                session, run, entity_iri_index, table, row_key, subject_iri, object_iri
            ):
                quarantine_n += 1
                continue
            triple = GraphTriple(
                graph_revision_id=gr.id,
                subject=subject_iri,
                predicate=rel_type,
                object_=object_iri,
            )
            session.add(triple)
            session.add(
                _make_evidence(
                    gr,
                    run,
                    subject_iri,
                    rel_type,
                    object_iri,
                    table,
                    row_key,
                    [fk_field],
                    "RELATION",
                    [
                        {
                            "column": fk_field,
                            "target": None,
                            "transform": "IDENTITY",
                            "params": {},
                        }
                    ],
                )
            )
            triple_n += 1
            evidence_n += 1
        else:  # JUNCTION / ASSOCIATIVE
            src = rm.get("source") or {}
            tgt = rm.get("target") or {}
            src_eval = _endpoint_eval_row(src, raw, src_via_rows)
            tgt_eval = _endpoint_eval_row(tgt, raw, tgt_via_rows)
            src_cand = _pick_endpoint(src, src_eval) if src_eval else None
            tgt_cand = _pick_endpoint(tgt, tgt_eval) if tgt_eval else None
            if src_cand is None or tgt_cand is None:
                missing_spec = src if src_cand is None else tgt
                missing_eval = src_eval if src_cand is None else tgt_eval
                field = (
                    missing_spec.get("type_field")
                    or _endpoint_candidates(missing_spec)[0]["field"]
                )
                session.add(
                    _make_quarantine(
                        run,
                        table,
                        row_key,
                        field,
                        str(missing_eval.get(field)) if missing_eval else None,
                        ["endpoint"],
                        "empty_endpoint",
                    )
                )
                quarantine_n += 1
                continue
            src_val = src_eval.get(src_cand["field"]) if src_eval else None
            tgt_val = tgt_eval.get(tgt_cand["field"]) if tgt_eval else None
            if endpoint_blocked(
                src_cand["ref_table"], src_val, src_cand.get("ref_entity_type")
            ) or endpoint_blocked(
                tgt_cand["ref_table"], tgt_val, tgt_cand.get("ref_entity_type")
            ):
                quarantine_endpoint(row_key)
                quarantine_n += 1
                continue
            src_iri = _lookup_or_stub(
                entity_iri_index,
                namespace,
                src_cand["ref_table"],
                str(src_val),
                session,
                gr,
                key_index,
                src_cand.get("ref_entity_type"),
            )
            tgt_iri = _lookup_or_stub(
                entity_iri_index,
                namespace,
                tgt_cand["ref_table"],
                str(tgt_val),
                session,
                gr,
                key_index,
                tgt_cand.get("ref_entity_type"),
            )
            if _quarantine_fusion_endpoint(
                session, run, entity_iri_index, table, row_key, src_iri, tgt_iri
            ):
                quarantine_n += 1
                continue
            props: dict = {}
            if mode == "ASSOCIATIVE":
                for a in rm.get("attributes", []):
                    af = a.get("field", "")
                    if af and raw.get(af) is not None:
                        props[a.get("attr", af)] = raw.get(af)
            triple = GraphTriple(
                graph_revision_id=gr.id,
                subject=src_iri,
                predicate=rel_type,
                object_=tgt_iri,
                props=props or None,
            )
            session.add(triple)
            cols = [src_cand["field"], tgt_cand["field"]]
            if src.get("type_field"):
                cols.append(src["type_field"])
            if tgt.get("type_field"):
                cols.append(tgt["type_field"])
            cols.extend(f for f in attr_fields if f not in cols)
            session.add(
                _make_evidence(
                    gr,
                    run,
                    src_iri,
                    rel_type,
                    tgt_iri,
                    table,
                    row_key,
                    cols,
                    "RELATION",
                    # 多态端点用的是原始外键值与判别列，这一路没有值转换。
                    [
                        {
                            "column": col,
                            "target": None,
                            "transform": "IDENTITY",
                            "params": {},
                        }
                        for col in cols
                    ],
                )
            )
            triple_n += 1
            evidence_n += 1
    session.flush()
    return triple_n, quarantine_n, evidence_n


def _quarantine_fusion_endpoint(
    session: Session,
    run: ExtractionRun,
    entity_index: dict,
    table: str,
    row_key: str,
    subject: str,
    object_: str,
) -> bool:
    if not any(
        entity_index.get(iri, {}).get("fusion_quarantined")
        for iri in (subject, object_)
    ):
        return False
    session.add(
        _make_quarantine(
            run,
            table,
            row_key,
            "_endpoint",
            None,
            ["fusion"],
            "fusion_endpoint_quarantined",
        )
    )
    return True


def _endpoint_candidates(spec: dict) -> list[dict]:
    """端点候选归一：显式 candidates 优先，缺省回退单候选 field/ref_table。"""
    cands = spec.get("candidates") or []
    if cands:
        return list(cands)
    return [
        {
            "field": spec.get("field", ""),
            "ref_table": spec.get("ref_table", ""),
            "ref_field": spec.get("ref_field") or None,
            "when": None,
            "ref_entity_type": None,
        }
    ]


def _pick_endpoint(spec: dict, raw: dict) -> dict | None:
    """按判别字段或列非空顺序选出本行端点候选；无可用候选返回 None。"""
    cands = _endpoint_candidates(spec)
    type_field = spec.get("type_field")
    if type_field:
        type_value = raw.get(type_field)
        for cand in cands:
            if cand.get("when") == str(type_value) and raw.get(
                cand.get("field", "")
            ) not in (
                None,
                "",
            ):
                return cand
        return None
    for cand in cands:
        if raw.get(cand.get("field", "")) not in (None, ""):
            return cand
    return None


def _load_via_rows(
    engine: Engine, spec: dict | None, table_set: set[str]
) -> dict[str, dict] | str | None:
    """预载二跳端点的经由表：{连接值: 经由行}。

    返回 None 表示无 via；返回字符串表示经由表不在目录（调用方整表隔离）。
    """
    via = (spec or {}).get("via") if spec else None
    if not via:
        return None
    via_table = via.get("table", "")
    via_schema = "main"
    if not _table_in_catalog(via_table, via_schema, table_set):
        return via_table
    sql = select_source_rows(via_table, via_schema)
    try:
        with engine.connect() as conn:
            result = conn.execute(sql)
            rows = [dict(r._mapping) for r in result.fetchall()]
    except Exception:
        return via_table
    ref_field = via.get("ref_field", "id") or "id"
    return {str(row.get(ref_field)): row for row in rows}


def _endpoint_eval_row(
    spec: dict, raw: dict, via_rows: dict[str, dict] | None
) -> dict | None:
    """二跳端点求值行：有 via 时取经由行，无 via 用本行；找不到经行返回 None。"""
    via = (spec or {}).get("via") if spec else None
    if not via or via_rows is None:
        return raw
    join_value = raw.get(via.get("field", ""))
    if join_value is None:
        return None
    return via_rows.get(str(join_value))


def _lookup_or_stub(
    entity_index: dict,
    namespace: str,
    table: str,
    key: str,
    session: Session,
    gr: GraphRevision,
    key_index: dict[tuple[str, str], str] | None = None,
    ref_entity_type: str | None = None,
) -> str:
    """查已建实体 IRI：优先 (表, 行键) / (类型, 业务键) 索引，找不到建 stub。"""
    key_str = str(key)
    idx = key_index if key_index is not None else {}
    iri = idx.get((table, key_str))
    if iri is None and ref_entity_type:
        iri = idx.get((f"type:{ref_entity_type}", key_str))
    if iri is None:
        # 兼容旧路径：线性扫描（索引未覆盖的历史条目）
        for iri_ex, info in entity_index.items():
            if info.get("table") == table and info.get("row_key") == key_str:
                return iri_ex
        safe_key = key_str.replace(" ", "_")
        iri = f"{namespace}{table}/{safe_key}"
    if iri not in entity_index:
        ei = EntityIdentity(
            graph_revision_id=gr.id,
            iri=iri,
            type_iri=f"{namespace}{table}",
            row_key=key_str,
            attrs={},
        )
        # session 由调用方传入
        session.add(ei)
        entity_index[iri] = {
            "type": table,
            "row_key": key_str,
            "table": table,
            "stub": True,
        }
        idx[(table, key_str)] = iri
    return iri


def _resolve_ref_iri(
    entity_index: dict,
    namespace: str,
    val: object,
    session: Session,
    gr: GraphRevision,
) -> str:
    """FK 模式：在已建实体里按 row_key 匹配引用值，找不到建 stub。"""
    val_str = str(val)
    for iri_ex, info in entity_index.items():
        if info.get("row_key") == val_str:
            return iri_ex
    safe_val = val_str.replace(" ", "_")
    iri = f"{namespace}ref/{safe_val}"
    if iri not in entity_index:
        ei = EntityIdentity(
            graph_revision_id=gr.id,
            iri=iri,
            type_iri=f"{namespace}ref",
            row_key=val_str,
            attrs={},
        )
        session.add(ei)
        entity_index[iri] = {
            "type": "ref",
            "row_key": val_str,
            "table": "ref",
            "stub": True,
        }
    return iri


def _make_quarantine(
    run: ExtractionRun,
    table: str,
    row_key: str,
    field: str,
    raw_value: object,
    chain: list[str],
    rule_id: str,
) -> Quarantine:
    return Quarantine(
        run_id=run.id,
        table_name=table,
        row_key=str(row_key),
        field=str(field),
        raw_value=str(raw_value) if raw_value is not None else None,
        transform_chain=list(chain),
        rule_id=str(rule_id),
    )


def _make_evidence(
    gr: GraphRevision,
    run: ExtractionRun,
    subject: str,
    predicate: str,
    object_: str,
    table: str,
    row_key: str,
    columns: list[str],
    ev_type: str,
    column_transforms: list[dict] | None = None,
) -> FactEvidence:
    """构造证据行并冻结当时的映射/本体/资源/规则版本。

    column_transforms 与 columns 对齐，记录每个来源列的转换与落点；
    没传就留空，读回时按"未记录"处理而不是伪造成 IDENTITY。
    """
    cfg = run.cfg_snapshot if isinstance(run.cfg_snapshot, dict) else {}
    pins = cfg.get("pins") or {}
    return FactEvidence(
        graph_revision_id=gr.id,
        subject=subject,
        predicate=predicate,
        object_=object_,
        source_id=cfg.get("datasource_id", 0),
        table_name=table,
        row_key=str(row_key),
        columns=list(columns),
        column_transforms=list(column_transforms) if column_transforms else None,
        run_id=run.id,
        evidence_type=ev_type,
        mapping_revision_id=pins.get("mapping_revision_id"),
        ontology_revision=pins.get("ontology_revision"),
        resource_revisions=pins.get("resource_versions") or None,
        rule_revisions=pins.get("rule_revisions") or None,
    )
