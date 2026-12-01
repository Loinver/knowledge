"""本体文档的纯数据与能力契约，不依赖 RDF 引擎或数据库。

导入预览、冻结快照导出和完整恢复共用文档表示；版本选择、冲突判断和
持久化仍属于领域服务。应用边界选择具体解析实现。
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Protocol

from pydantic import BaseModel, Field

from app.models.enums import ResourceKind
from app.schemas.enum_dictionary import EnumDictionaryInput
from app.schemas.ontology import OntologyExportFormat
from app.schemas.ontology_import import (
    ImportFormat,
    ImportResourcePreview,
    OntologyImportConflict,
)
from app.schemas.type import DataTypePropCreate, Synonym, Synonyms


class StructureRef(BaseModel):
    target_id: int
    role: str


class OntologyRdfMetadata(BaseModel):
    name: str
    iri: str
    label_i18n: dict[str, str] | None
    definition_i18n: dict[str, str] | None
    synonyms: Synonyms = Field(default_factory=list)


class OntologyRdfResource(BaseModel):
    name: str | None = None
    iri: str
    kind: ResourceKind
    label_i18n: dict[str, str] | None = None
    definition_i18n: dict[str, str] | None = None
    synonyms: Synonyms = Field(default_factory=list)
    namespace: dict[str, str]
    parent_ids: list[int]
    resource_refs: list[StructureRef]
    datatype_props: list[dict[str, object]] = Field(default_factory=list)
    object_prop: dict[str, object] | None = None


@dataclass(frozen=True)
class ParsedOntologyRdf:
    root_iri: str | None
    triple_count: int
    resources: list[ImportResourcePreview]
    root_synonyms: list[Synonym] | None = None


class RestoreRef(BaseModel):
    role: str
    target_iri: str


class RestoreEnum(BaseModel):
    iri: str
    source_revision: int
    definition: EnumDictionaryInput


class RestoreResource(BaseModel):
    iri: str
    name: str
    kind: ResourceKind
    namespace_iri: str
    namespace_prefix: str
    label_i18n: dict[str, str] | None = None
    definition_i18n: dict[str, str] | None = None
    synonyms: Synonyms = Field(default_factory=list)
    parent_iris: list[str] = Field(default_factory=list)
    refs: list[RestoreRef] = Field(default_factory=list)
    datatype: DataTypePropCreate | None = None
    enum_iri: str | None = None
    object_prop: dict[str, object] | None = None


class RestoreDocument(BaseModel):
    metadata: OntologyRdfMetadata | None = None
    source_revision: int | None = None
    resources: list[RestoreResource] = Field(default_factory=list)
    enums: list[RestoreEnum] = Field(default_factory=list)
    unsupported_triples: list[str] = Field(default_factory=list)
    issues: list[OntologyImportConflict] = Field(default_factory=list)
    triple_count: int


class OntologyDocuments(Protocol):
    """只处理纯值文档，不接收 Session 或选择资源版本。"""

    def parse_import(
        self, rdf_format: ImportFormat, content: str
    ) -> ParsedOntologyRdf: ...

    def parse_restore(
        self, rdf_format: ImportFormat, content: str
    ) -> RestoreDocument: ...

    def serialize(
        self,
        metadata: OntologyRdfMetadata,
        snapshots: dict[int, OntologyRdfResource],
        *,
        revision: int,
        rdf_format: OntologyExportFormat,
        rules: list[dict[str, object]] | None = None,
    ) -> str: ...
