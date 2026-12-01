"""候选建模的纯值语义能力；应用边界选择具体引擎和隔离执行器。"""

from __future__ import annotations

from typing import Any, Protocol


class ModelingSemantics(Protocol):
    """接收已编译计划和固定上下文，不选择版本、不持有会话或写入资产。"""

    def validate(
        self, plan: dict[str, Any], context: dict[str, Any]
    ) -> list[dict[str, Any]]: ...

    def constraint_rules(self, plan: dict[str, Any]) -> list[dict[str, Any]]: ...

    def axiom_rules(self, plan: dict[str, Any]) -> list[dict[str, Any]]: ...
