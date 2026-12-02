"""语义适配层：RDF/SHACL/OWL 适配，可替换实现。"""

from __future__ import annotations

from typing import TYPE_CHECKING

from app.semantics.backend import (
    PARSER_JSONLD,
    PARSER_TURTLE,
    SERIALIZER_JSONLD,
    SERIALIZER_TURTLE,
    ReasonReport,
    SemanticBackend,
    ValidationReport,
)

if TYPE_CHECKING:
    from app.semantics.rdflib_backend import RdflibBackend

__all__ = [
    "PARSER_JSONLD",
    "PARSER_TURTLE",
    "SERIALIZER_JSONLD",
    "SERIALIZER_TURTLE",
    "RdflibBackend",
    "ReasonReport",
    "SemanticBackend",
    "ValidationReport",
]


def __getattr__(name: str) -> object:
    """保留旧实现入口，仅在调用方显式请求时加载 RDF 依赖。"""
    if name == "RdflibBackend":
        from app.semantics.rdflib_backend import RdflibBackend

        globals()[name] = RdflibBackend
        return RdflibBackend
    raise AttributeError(f"module {__name__!r} has no attribute {name!r}")


def __dir__() -> list[str]:
    return sorted(set(globals()) | set(__all__))
