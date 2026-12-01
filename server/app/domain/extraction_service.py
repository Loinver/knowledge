"""抽取服务兼容入口。

运行编排由 extraction.pipeline 承接，发布/切换由 extraction.publication
承接，读查询由 extraction.query 承接。API 与任务保持既有导入方式，
所有实现继续使用调用方 Session；调用方负责事务提交与回滚。
"""

from __future__ import annotations

from app.core.errors import ExtractionCancelledError as ExtractionCancelledError
from app.domain.extraction.pipeline import start_run as start_run
from app.domain.extraction.publication import (
    publish_graph_revision as _publish_graph_revision,
)
from app.domain.extraction.publication import switch_current as switch_current
from app.domain.extraction.query import get_current_graph as get_current_graph
from app.domain.extraction.query import get_entity_detail as get_entity_detail
from app.domain.extraction.query import get_evidence as get_evidence
from app.domain.extraction.query import get_run as get_run
from app.domain.extraction.query import list_entity_identities as list_entity_identities
from app.domain.extraction.query import list_graph_revisions as list_graph_revisions
from app.domain.extraction.query import list_quarantine as list_quarantine
from app.domain.extraction.query import list_runs as list_runs
from app.domain.extraction.query import list_triples as list_triples
from app.domain.extraction.query import resolve_graph as resolve_graph

# 显式兼容导出：异步任务仍使用 _publish_graph_revision 与取消异常。
__all__ = [
    "ExtractionCancelledError",
    "_publish_graph_revision",
    "get_current_graph",
    "get_entity_detail",
    "get_evidence",
    "get_run",
    "list_entity_identities",
    "list_graph_revisions",
    "list_quarantine",
    "list_runs",
    "list_triples",
    "resolve_graph",
    "start_run",
    "switch_current",
]
