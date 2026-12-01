"""复用现有离线校验进程与 RDF 规则编译器的建模适配器。"""

from __future__ import annotations

from typing import Any

from app.semantics.ontology_modeling import axiom_rules, constraint_rules
from app.semantics.ontology_modeling_validation import validate_candidate_semantics


class RdflibModelingSemantics:
    def validate(
        self, plan: dict[str, Any], context: dict[str, Any]
    ) -> list[dict[str, Any]]:
        return validate_candidate_semantics(plan, context)

    def constraint_rules(self, plan: dict[str, Any]) -> list[dict[str, Any]]:
        return constraint_rules(plan)

    def axiom_rules(self, plan: dict[str, Any]) -> list[dict[str, Any]]:
        return axiom_rules(plan)
