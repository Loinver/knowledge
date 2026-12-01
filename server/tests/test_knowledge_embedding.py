"""嵌入版本策略保持现存索引身份，避免结构调整使索引整体失效。"""

from __future__ import annotations

from dataclasses import replace

import pytest
from app.core.ai_client import ModelEndpoint
from app.domain.knowledge_embedding import embedding_version

ENDPOINT = ModelEndpoint("https://example.org/v1", "test-key", "embedding-model")


def test_persisted_identity_remains_compatible() -> None:
    assert embedding_version(ENDPOINT) == "ee3b9cc9140d882fbe9076ef"
    assert embedding_version(None) == ""


def test_credentials_transport_timeout_and_trailing_slash_do_not_reindex() -> None:
    rotated = replace(
        ENDPOINT,
        api_key="rotated-test-key",
        timeout_seconds=90,
        base_url="https://example.org/v1/",
    )
    assert embedding_version(rotated) == embedding_version(ENDPOINT)


@pytest.mark.parametrize(
    "changed",
    [
        replace(ENDPOINT, base_url="https://example.org/another"),
        replace(ENDPOINT, model="another-model"),
        replace(ENDPOINT, version="2"),
    ],
)
def test_semantic_configuration_changes_invalidate_the_index(
    changed: ModelEndpoint,
) -> None:
    assert embedding_version(changed) != embedding_version(ENDPOINT)
