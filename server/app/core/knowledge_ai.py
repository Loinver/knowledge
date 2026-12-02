"""按已解析端点创建模型客户端，不选择业务配置或计算索引版本。"""

from __future__ import annotations

from app.core.ai_client import CompatibleModel, ModelEndpoint


def embedding_client(endpoint: ModelEndpoint | None = None) -> CompatibleModel:
    return CompatibleModel(endpoint or ModelEndpoint("", "", ""))


def embedding_configured(endpoint: ModelEndpoint | None = None) -> bool:
    return endpoint is not None and endpoint.configured


def chat_client(endpoint: ModelEndpoint | None = None) -> CompatibleModel:
    return CompatibleModel(endpoint or ModelEndpoint("", "", ""))
