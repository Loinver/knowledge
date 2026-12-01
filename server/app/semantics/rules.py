"""规则库的纯值语义能力；版本、冻结上下文和持久化由领域层所有。"""

from __future__ import annotations

from typing import Any, Protocol

from pydantic import BaseModel, Field

from app.models.enums import ValidationState
from app.schemas.governance import RuleCreate
from app.semantics.ontology_documents import OntologyRdfMetadata, OntologyRdfResource


class OntologyRuleValidationResult(BaseModel):
    rule_id: int | None = None
    identifier: str
    revision: int | None = None
    language: str
    state: ValidationState
    hits: list[dict[str, Any]] = Field(default_factory=list)
    reason: str | None = None
    detail: dict[str, Any] = Field(default_factory=dict)


class RuleSemantics(Protocol):
    """仅接收规则与固定数据，不持有会话、不选择版本或创建执行器。"""

    def inspect_examples(self, payload: RuleCreate) -> None: ...

    def run_examples(
        self, payload: RuleCreate
    ) -> tuple[dict[str, Any], dict[str, Any]]: ...

    def validate_ontology_auto_rules(
        self,
        *,
        metadata: OntologyRdfMetadata,
        snapshots: dict[int, OntologyRdfResource],
        rules: list[dict[str, Any]],
        instance_graph: str | dict[str, Any],
        revision: int,
        rdf_format: str = "turtle",
    ) -> list[OntologyRuleValidationResult]: ...
