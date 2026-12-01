"""业务域管理（H-10）的请求/响应模型。"""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from app.models.enums import ResourceStatus


class DomainMemberAdd(BaseModel):
    """添加成员。as_ref=True 表示跨域引用。"""

    resource_id: int
    as_ref: bool = False
    owner_domain_id: int | None = None
    if_edit_match: int | None = Field(default=None, ge=0)


class DomainMemberOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    domain_id: int
    resource_id: int
    as_ref: bool
    owner_domain_id: int | None = None


class DomainCreate(BaseModel):
    name: str
    iri: str
    label_i18n: dict[str, str]
    definition_i18n: dict[str, str] | None = None
    member_ids: list[int] = Field(default_factory=list)
    # 可选父域，用于域树；不填即平铺
    parent_id: int | None = Field(default=None, gt=0)


class DomainUpdate(BaseModel):
    label_i18n: dict[str, str] | None = None
    definition_i18n: dict[str, str] | None = None
    parent_id: int | None = Field(default=None, gt=0)
    if_match: int
    if_edit_match: int | None = Field(default=None, ge=0)


class DomainOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    iri: str
    label_i18n: dict[str, str] | None = None
    definition_i18n: dict[str, str] | None = None
    status: ResourceStatus
    current_revision: int
    edit_revision: int
    parent_id: int | None = None


class DomainBrief(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    iri: str
    label_i18n: dict[str, str] | None = None
    status: ResourceStatus
    current_revision: int
    edit_revision: int
    parent_id: int | None = None


class DomainPublishIssue(BaseModel):
    code: Literal[
        "empty", "missing", "unpublished", "revisionMissing", "dependency", "cycle"
    ]
    resource_id: int | None = None


class DomainPublishResult(BaseModel):
    """旧发布端点的裸响应，保持字段位置与编辑令牌含义。"""

    revision: int
    edit_revision: int


class PublishCheckResult(BaseModel):
    """发布前检查结果。"""

    member_exists: bool
    versions_available: bool
    dependencies_complete: bool
    no_circular_ref: bool
    can_publish: bool
    issues: list[str] = Field(default_factory=list)
    issue_details: list[DomainPublishIssue] = Field(default_factory=list)
