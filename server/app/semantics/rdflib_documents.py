"""复用现有受限 RDF 解析和序列化实现的本体文档适配器。"""

from __future__ import annotations

from app.schemas.ontology import OntologyExportFormat
from app.schemas.ontology_import import ImportFormat
from app.semantics.ontology_documents import (
    OntologyRdfMetadata,
    OntologyRdfResource,
    ParsedOntologyRdf,
    RestoreDocument,
)
from app.semantics.ontology_rdf import parse_ontology_rdf, serialize_ontology_rdf
from app.semantics.ontology_restore import parse_restore_document


class RdflibOntologyDocuments:
    def parse_import(self, rdf_format: ImportFormat, content: str) -> ParsedOntologyRdf:
        return parse_ontology_rdf(rdf_format, content)

    def parse_restore(self, rdf_format: ImportFormat, content: str) -> RestoreDocument:
        return parse_restore_document(rdf_format, content)

    def serialize(
        self,
        metadata: OntologyRdfMetadata,
        snapshots: dict[int, OntologyRdfResource],
        *,
        revision: int,
        rdf_format: OntologyExportFormat,
        rules: list[dict[str, object]] | None = None,
    ) -> str:
        return serialize_ontology_rdf(
            metadata, snapshots, revision=revision, rdf_format=rdf_format, rules=rules
        )
