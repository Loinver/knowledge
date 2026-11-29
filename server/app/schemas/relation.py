"""关系类型库（H-12）请求/响应模型。

关系是对象属性（OBJECT_PROP）。关系端点引用实体类型，按 IRI 去重。
基数注明约束方向（如每个 Employee 最多 1 个 Department）。
启用关系属性时切换到关联实体（ASSOC）模式：关系端点不直接产生三元组，
而是生成一个 ASSOC 类型的 ModelResource 承载属性清单，端点通过 role 标注。
"""

from __future__ import annotations

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.models.enums import ResourceKind, ResourceStatus
from app.schemas.type import ResourceUsagesOut, Synonyms, SynonymsUpdate


class RelationTypeUsagesOut(ResourceUsagesOut):
    """关系类型详情页「规则 / 引用与版本」两个页签的数据源。

    关系不是别的类型的定义域或值域，所以没有实体类型那一个「关联关系」页签；
    端点与基数由 GET /relations/{id} 自身返回。
    """


class CardinalitySpec(BaseModel):
    """基数约束。min/max 必须成对，方向由 spec 自身描述。

    约束方向由调用方在 domain/range 上分别提供，例如：
      domain_cardinality = {min: 0, max: 1, role: "Employee 最多 1 个 Department"}
      range_cardinality  = {min: 0, max: -1, role: "Department 可有 N 个 Employee"}
    max = -1 表示无上限。
    """

    min: int = Field(default=0, ge=0, strict=True)
    max: int = Field(default=-1, ge=-1, strict=True)
    role_label_i18n: dict[str, str] | None = None

    @model_validator(mode="after")
    def _check_bounds(self) -> CardinalitySpec:
        if self.max != -1 and self.max < self.min:
            raise ValueError("max must be -1 (unbounded) or >= min")
        return self


class OwlFeatures(BaseModel):
    """OWL 关系特征。兼容性在领域服务校验。"""

    functional: bool = False
    inverse_functional: bool = False
    symmetric: bool = False
    transitive: bool = False


class EndpointSpec(BaseModel):
    """关系端点：引用实体类型 + 在该端点的基数。"""

    type_id: int
    cardinality: CardinalitySpec = Field(default_factory=CardinalitySpec)
    role_i18n: dict[str, str] | None = None


class RelationTypeCreate(BaseModel):
    """创建关系类型。

    domain_spec / range_spec 引用实体类型 id，跨业务域可引用。
    inverse_of 指向另一个关系类型 id，可选。
    enable_attributes=True 时生成关联实体（ASSOC），承载 attribute_defs。
    """

    name: str
    namespace_id: int
    label_i18n: dict[str, str]
    definition_i18n: dict[str, str] | None = None
    synonyms: Synonyms = Field(default_factory=list)
    domain_spec: EndpointSpec
    range_spec: EndpointSpec
    inverse_of: int | None = None
    owl: OwlFeatures = Field(default_factory=OwlFeatures)
    # 保留读写字段兼容旧客户端；当前写入仅接受空列表，不支持复合构造。
    union_of: list[int] = Field(default_factory=list)
    intersection_of: list[int] = Field(default_factory=list)
    enable_attributes: bool = False
    attribute_defs: list[dict[str, object]] = Field(default_factory=list)


class AttributeDefOut(BaseModel):
    """关联实体上的属性定义（M-07 起 datatype/nullable/枚举与默认值真实落库）。"""

    name: str
    datatype: str
    synonyms: Synonyms = Field(default_factory=list)
    nullable: bool = True
    enum_dict_id: int | None = None
    enum_dict_revision: int | None = None
    default_value: str | None = None


class RelationTypeUpdate(BaseModel):
    """更新关系类型（草稿态）。带 if_match 修订号。"""

    name: str | None = None
    label_i18n: dict[str, str] | None = None
    definition_i18n: dict[str, str] | None = None
    synonyms: SynonymsUpdate = None
    domain_spec: EndpointSpec | None = None
    range_spec: EndpointSpec | None = None
    inverse_of: int | None = None
    owl: OwlFeatures | None = None
    union_of: list[int] | None = None
    intersection_of: list[int] | None = None
    # 仅允许回传当前模式；普通关系与关联实体模式之间的转换尚未支持。
    enable_attributes: bool | None = None
    attribute_defs: list[dict[str, object]] | None = None
    if_match: int
    edit_revision: int | None = Field(default=None, ge=0)


class RelationTypeOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    kind: ResourceKind
    name: str
    iri: str
    namespace_id: int
    label_i18n: dict[str, str] | None = None
    definition_i18n: dict[str, str] | None = None
    synonyms: Synonyms = Field(default_factory=list)
    status: ResourceStatus
    current_revision: int
    edit_revision: int
    domain_spec: EndpointSpec
    range_spec: EndpointSpec
    inverse_of: int | None = None
    owl: OwlFeatures
    union_of: list[int] = Field(default_factory=list)
    intersection_of: list[int] = Field(default_factory=list)
    enable_attributes: bool
    assoc_resource_id: int | None = None
    attribute_defs: list[AttributeDefOut] = Field(default_factory=list)


class RelationTypeBrief(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    iri: str
    label_i18n: dict[str, str] | None = None
    status: ResourceStatus
    current_revision: int
    enable_attributes: bool
    inverse_of: int | None = None
