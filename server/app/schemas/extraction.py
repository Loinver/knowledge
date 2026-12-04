"""抽取运行（H-32）的请求/响应模型。"""

from __future__ import annotations

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, JsonValue

from app.models.enums import RunResult


class RunPublicationManifest(BaseModel):
    """已生成的图谱结果集，不包含会随切换改变的 is_current。"""

    graph_revision_id: int
    published_at: datetime


class ExtractionRunExport(BaseModel):
    """下载专用白名单；不包含连接配置、样例行或异常原文。"""

    schema_version: Literal[1] = 1
    run_id: int
    mapping_revision_id: int
    datasource_id: int | None
    ontology_revision: int | None
    status: RunResult
    counts: dict[str, int]
    fingerprint: str | None
    started_at: datetime
    finished_at: datetime | None
    publication: RunPublicationManifest | None


class ExtractionRunOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    mapping_revision_id: int
    status: str
    cfg_snapshot: dict
    fingerprint: str | None
    counts: dict
    started_at: datetime
    finished_at: datetime | None


class GraphRevisionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    run_id: int
    is_current: bool
    publishable: bool
    published_at: datetime


class EntityIdentityOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    graph_revision_id: int
    iri: str
    type_iri: str
    row_key: str
    attrs: dict


class GraphTripleOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    graph_revision_id: int
    subject: str
    predicate: str
    object_: str
    props: dict | None = None


class DerivedEdgeOut(GraphTripleOut):
    """派生边：带产出规则与参与直接事实，可解释、可展开。"""

    rule_id: str | None = None
    source_fact_ids: list[int] | None = None


class FactEvidenceOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    graph_revision_id: int
    subject: str
    predicate: str
    object_: str
    source_id: int
    table_name: str
    row_key: str
    columns: list
    # 与 columns 对齐的转换链：{column, target, transform, params}。
    # 历史行可能为 None（该列是后加的），前端按"未记录"显示。
    column_transforms: list | None = None
    run_id: int
    evidence_type: str
    mapping_revision_id: int | None = None
    ontology_revision: int | None = None
    resource_revisions: dict | None = None
    rule_revisions: dict | None = None


class QuarantineOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    run_id: int
    table_name: str
    row_key: str
    field: str
    raw_value: str | None
    transform_chain: list
    rule_id: str
    created_at: datetime


class TaskCreateRequest(BaseModel):
    mapping_revision_id: int
    datasource_id: int
    namespace: str = "https://example.org/kg/"
    incremental: bool = False
    run_after: datetime | None = None


class ExtractionTaskOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    mapping_revision_id: int
    datasource_id: int
    namespace: str
    status: str
    run_id: int | None
    incremental: bool
    run_after: datetime | None
    progress: dict
    watermark: dict | None
    error: str | None
    created_at: datetime
    started_at: datetime | None
    finished_at: datetime | None


class ExtractionTaskPage(BaseModel):
    items: list[ExtractionTaskOut]
    total: int
    page: int
    page_size: int


class RunTypeCount(BaseModel):
    kind: Literal["ENTITY", "RELATION"]
    type_iri: str
    type_name: str | None = None
    count: int


class RunTypeStatistics(BaseModel):
    run_id: int
    graph_revision_id: int | None = None
    state: Literal["AVAILABLE", "UNAVAILABLE", "NOT_RUN"]
    result_kind: Literal["PUBLISHED", "CANDIDATE", "NONE"] = "NONE"
    no_op: bool = False
    types: list[RunTypeCount] = []
    entity_total: int | None = None
    relation_total: int | None = None
    derived_total: int | None = None


class RunStartRequest(BaseModel):
    mapping_revision_id: int
    datasource_id: int
    namespace: str = "https://example.org/kg/"


class EntityPage(BaseModel):
    graph_revision_id: int
    items: list[EntityIdentityOut]
    total: int
    page: int
    page_size: int


class EntityDetailOut(BaseModel):
    entity: EntityIdentityOut
    out_edges: list[GraphTripleOut]
    in_edges: list[GraphTripleOut]
    derived_edges: list[DerivedEdgeOut]
    evidence: list[FactEvidenceOut]


class FactOut(BaseModel):
    subject: str
    predicate: str
    object: str


class EvidenceTraceItem(FactOut):
    id: int
    source_id: int
    source_name: str | None
    source_kind: str | None
    table_name: str
    row_key: str
    columns: list[str]
    column_transforms: list | None = None
    run_id: int
    evidence_type: str
    quarantined: bool
    mapping_revision_id: int | None = None
    ontology_revision: int | None = None
    resource_revisions: dict | None = None
    rule_revisions: dict | None = None


class EvidenceTraceOut(BaseModel):
    graph_revision_id: int
    evidences: list[EvidenceTraceItem]
    total_count: int
    quarantined_count: int


class FactTraceOut(EvidenceTraceOut):
    fact: FactOut


class EntityTraceIdentity(BaseModel):
    iri: str
    type_iri: str


class EntityTraceOut(EvidenceTraceOut):
    entity: EntityTraceIdentity


class GraphViewNode(EntityIdentityOut):
    distance: int


class GraphViewEdge(GraphTripleOut):
    kind: Literal["DIRECT", "DERIVED"]


class GraphTypeCount(BaseModel):
    type_iri: str
    count: int


class GraphViewOut(BaseModel):
    graph_revision_id: int
    run_id: int
    ontology_id: int | None = None
    ontology_revision: int | None = None
    instance_namespace: str | None = None
    nodes: list[GraphViewNode]
    edges: list[GraphViewEdge]
    type_counts: list[GraphTypeCount]
    entity_total: int
    quarantine_count: int
    truncated: bool


class ReverseTraceFact(BaseModel):
    subject: str
    predicate: str
    object: str
    evidence_id: int
    evidence_type: str
    run_id: int


class ReverseTraceOut(BaseModel):
    """反向追溯：来源行 → 参与的事实与实体（源行反查产出）。"""

    graph_revision_id: int
    source_id: int
    source_name: str | None
    table_name: str
    row_key: str
    facts: list[ReverseTraceFact]
    entities: list[str]


class FusionSourceRow(BaseModel):
    """融合解释：单个来源行对实体的贡献。"""

    source_id: int
    source_name: str | None
    table_name: str
    row_key: str
    # 该来源行贡献的谓词→值（按证据记录的 predicate/object 平铺）。
    contributions: list[dict[str, object]]
    quarantined: bool


class FusionConflict(BaseModel):
    """同一谓词在多个来源间出现不一致值。"""

    predicate: str
    values: list[dict[str, object]]


class FusionValueCandidate(BaseModel):
    source_id: int
    schema_name: str
    table_name: str
    row_key: str
    column: str
    priority: int
    input_value: JsonValue
    value: JsonValue
    state: Literal["VALUE", "NULL", "SKIPPED", "INVALID"]
    occurrences: int
    selected: bool


class FusionAttributeDecision(BaseModel):
    attribute: str
    state: Literal["RESOLVED", "QUARANTINED"]
    reason: Literal[
        "NO_VALUE",
        "ALL_NULL",
        "SINGLE_VALUE",
        "AGREEMENT",
        "SOURCE_PRIORITY",
        "CONFLICT_QUARANTINED",
        "PRIORITY_TIE",
        "DUPLICATE_SOURCE_CONFLICT",
        "INVALID_SOURCE",
        "ENTITY_QUARANTINED",
    ]
    conflict: bool
    final_value_present: bool
    final_value: JsonValue
    null_policy: Literal["IGNORE", "KEEP"]
    conflict_policy: Literal["PRIORITY", "QUARANTINE"]
    candidates: list[FusionValueCandidate]


class EntityFusionOut(BaseModel):
    """Run-frozen attribute choices; legacy contributions never fabricate values."""

    graph_revision_id: int
    entity: EntityTraceIdentity
    source_rows: list[FusionSourceRow]
    conflicts: list[FusionConflict]
    source_count: int
    row_count: int
    evidence_state: Literal["AVAILABLE", "LEGACY", "UNAVAILABLE"] = "UNAVAILABLE"
    entity_state: Literal["RESOLVED", "QUARANTINED", "UNKNOWN"] = "UNKNOWN"
    run_id: int | None = None
    mapping_revision_id: int | None = None
    attributes: list[FusionAttributeDecision] = []
