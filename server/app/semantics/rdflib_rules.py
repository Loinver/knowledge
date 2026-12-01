"""规则库的薄适配器，复用现有离线限时执行器及其错误和四态语义。"""

from __future__ import annotations

from typing import Any

from app.schemas.governance import RuleCreate
from app.semantics.ontology_documents import OntologyRdfMetadata, OntologyRdfResource
from app.semantics.ontology_rule_validation import validate_ontology_auto_rules
from app.semantics.rule_examples import inspect_examples, run_examples
from app.semantics.rules import OntologyRuleValidationResult


class RdflibRuleSemantics:
    def inspect_examples(self, payload: RuleCreate) -> None:
        inspect_examples(payload)

    def run_examples(
        self, payload: RuleCreate
    ) -> tuple[dict[str, Any], dict[str, Any]]:
        return run_examples(payload)

    def validate_ontology_auto_rules(
        self,
        *,
        metadata: OntologyRdfMetadata,
        snapshots: dict[int, OntologyRdfResource],
        rules: list[dict[str, Any]],
        instance_graph: str | dict[str, Any],
        revision: int,
        rdf_format: str = "turtle",
    ) -> list[OntologyRuleValidationResult]:
        return validate_ontology_auto_rules(
            metadata=metadata,
            snapshots=snapshots,
            rules=rules,
            instance_graph=instance_graph,
            revision=revision,
            rdf_format=rdf_format,
        )
