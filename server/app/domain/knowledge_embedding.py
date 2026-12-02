"""知识库索引与查询共用的嵌入版本身份策略。

保持已持久化索引的摘要格式；凭据轮转不改变语义版本，端点、模型或
显式版本变化会使旧索引与当前查询不再匹配。
"""

from __future__ import annotations

import hashlib
import json

from app.core.ai_client import ModelEndpoint


def embedding_version(endpoint: ModelEndpoint | None = None) -> str:
    if endpoint is None:
        return ""
    identity = json.dumps(
        [endpoint.base_url.rstrip("/"), endpoint.model, endpoint.version]
    )
    return hashlib.sha256(identity.encode()).hexdigest()[:24]
