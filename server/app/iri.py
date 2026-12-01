"""IRI 词法工具的兼容入口；新调用方使用 app.core.iri。"""

from app.core.iri import (
    LEGACY_PROPERTY_NAME_PATTERN,
    NAME_PATTERN,
    NAMESPACE_PATTERN,
    PROPERTY_NAME_PATTERN,
    build_iri,
    build_property_iri,
    is_valid_any_uri,
    is_valid_name,
    is_valid_namespace,
    is_valid_property_name,
)

__all__ = [
    "LEGACY_PROPERTY_NAME_PATTERN",
    "NAMESPACE_PATTERN",
    "NAME_PATTERN",
    "PROPERTY_NAME_PATTERN",
    "build_iri",
    "build_property_iri",
    "is_valid_any_uri",
    "is_valid_name",
    "is_valid_namespace",
    "is_valid_property_name",
]
