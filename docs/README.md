# 知识中台文档中心

目录与引用核对日期：2026-11-29，基于 `0076737` 及本次清理。此次仅更新现存资料入口，不代表重新完成业务验收或发布。

知识中台把业务概念、数据映射、抽取结果和证据联系起来。结构化数据形成版本化图谱，文档形成可检索的知识库，两者通过明确的证据关联协作。平台当前适合受控环境的业务试点与集成评估；生产采用还需完成目标环境验收。

## 按你的任务开始

基于固定源码快照、隔离服务及有来源资料的执行记录见[2026-12-05 全功能自动化验收](development/acceptance-2026-12-05/README.md)。该目录分别记录覆盖矩阵、实际运行证据、缺陷和受阻范围；不以测试数量宣称全功能通过。

文档批量入库、活动分块检查、范围检索和引用返回的操作与验证见[文档知识库首批完善](development/document-knowledge-improvements.md)。

映射工作台、抽取任务类型范围与结果统计的操作及当前核查见[映射与抽取类型画布](development/mapping-extraction-canvas.md)。

草稿保护、冲突恢复、对象返回路径和结果归属的当前修复范围见[2026-12-03 交互审查修复记录](development/usability-recovery-2026-12-03.md)。

分页、pageSize、表格、表单及详情链路的实施状态见[2026-12-05 前端细节审查与优化记录](development/frontend-detail-audit-2026-12-05.md)及[分页调用台账](development/frontend-pagination-inventory-2026-12-05.md)。记录保留首次审查证据，并分别列出已实施调整、实际验证范围与待验证事项。

| 读者与任务   | 阅读路径                                                                                                                                | 资料范围                                       |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| 产品评估     | [项目介绍与能力边界](../README.md)                                                                                                      | 现有能力摘要与采用边界                         |
| 安装与运维   | [部署](operations/deployment.md) → [配置](operations/configuration.md) → [故障排查](operations/troubleshooting.md)                      | 账号初始化、环境、迁移、备份与运行限制         |
| 样例数据     | [样例源库](../samples/README.md)                                                                                                        | 数据结构、只读要求与安全重建                   |
| 开发与维护   | [架构](development/architecture.md) → [贡献指南](../CONTRIBUTING.md) → [文档同步规范](../.agents/conventions/documentation.md)          | 代码边界、契约与验证入口                       |
| 本体语义评估 | [GB/T 48000.3 映射](development/ontology-standard-mapping.md) → [本体工作稿校验与 AI 候选协议](adr/0005-ontology-modeling-proposals.md) | 已记录的标准映射与设计决策                     |
| 界面维护     | [正式前端界面设计](development/frontend-design.md) → [设计令牌](../web/src/styles/tokens.css) → [组件源码](../web/src/components/ui/)   | 蓝色主题、紧凑布局、导航与验证入口             |
| 工作区设置   | [多标签、状态保留与界面偏好](development/workspace-tabs.md)                                                                             | 工作页面切换、草稿保护、列表返回、个人显示设置 |
| 闭环修复验收 | [2026-11-29 功能闭环修复记录](development/functional-closure-fixes-2026-11-29.md)                                                       | 已确认问题、行为变化、验证与环境边界           |
| CI 失败排查  | [2026-11-29 CI 检查修复记录](development/ci-check-fixes-2026-11-29.md)                                                                  | 失败基线、根因、修复与本地及远端验证边界       |
| 原型评审     | [高保真交互原型](development/knowledge-prototype.md) → [独立运行入口](../web/prototypes/atlas-studio/README.md)                         | 本地模拟页面、设计系统、操作流程与验收范围     |
| 历史决策     | [ADR 目录](adr/)                                                                                                                        | 后端选型、账户、审计、冻结恢复及本体候选协议   |
| 抽取任务恢复 | [有限租约与发布归属](adr/0006-extraction-task-ownership.md)                                                                             | 任务截止、崩溃恢复、迁移兼容及部署验证边界     |

当前仓库没有覆盖正式产品的独立台账或完整用户操作指南；闭环修复记录只覆盖该次已确认问题。正式前端界面设计说明覆盖界面落地，原型指南覆盖独立模拟原型。上述入口只指向现存资料；源码和历史 ADR 不等同于完整用户指南或当前验收证据。

## 业务主线

```mermaid
flowchart LR
  A[语义资产] --> B[本体建模与发布]
  C[只读数据接入] --> D[映射配置与发布]
  B --> D
  D --> E[抽取与校验]
  E --> F[图谱结果集]
  F --> G[证据追溯与纠正]
  G --> D
  H[文档知识库] --> I[检索与证据摘录问答]
  I --> J[人工关联已有图事实]
  F --> J
```

业务版本、当前图谱和知识库活动索引是不同对象，不能用同一个“已发布”概念代替。关键业务不变量见[架构说明](development/architecture.md#业务不变量)。

## 文档怎么判断可信度

- **实现状态**：已实现、部分实现、未实现，描述代码能力；受配置限制的能力写明条件。
- **验证状态**：源码确认、测试存在、本轮执行通过、浏览器实测、未验证分别记录。存在测试文件不等于本轮通过。
- **版本范围**：按每篇文档自己的核验日期和代码范围使用；本次目录清理不更新历史业务验收结论。
- **历史资料**：[ADR](adr/)保留原始决策日期。当前树未保留的报告不可作为可访问证据；历史测试数字、临时端口、进程号和截图不作为当前运行承诺。

API 字段和参数以运行服务的 `/openapi.json`、`/docs` 及[生成契约说明](development/architecture.md#接口与契约)为准，操作指南不维护第二份逐字段接口规范。

架构整改的显式检查入口见[前端体积预算与图布局容量基准](development/performance-budget.md)。浏览器会话的同源 HTTPS 配置、兼容窗口和验收范围见[ADR 0007](adr/0007-browser-session-storage-proposal.md)。

API 变更的 CI 基线、严格阻断及精确指纹复核流程见[API兼容性门禁](development/api-compatibility.md)。

PR #3 的前端单测、API 门禁及三个主 E2E 分片失败修复见[2026-12-05 CI 检查修复记录](development/ci-check-fixes-2026-12-05.md)。
