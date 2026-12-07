# 前端功能与断言验收矩阵（2026-12-05）

补测基线说明：本文件保留首次逐项审阅的22完整/229部分/3无断言快照；后续已审阅的新增测试映射在 `e2e/acceptance/*-coverage-mapping.json`，由 `report.py` 按逐断言、逐角色联合覆盖并对接实际结果。当前状态请看 [覆盖矩阵](coverage-matrix.md)，不要将本基线缺口当作补测后的最终执行状态。

状态：`REVIEW_COMPLETE_WITH_COVERAGE_GAPS`。254/254场景已逐行审阅，22完整、229部分、3无断言；这不是产品全部通过。

业务场景211：22完整、187部分、2无断言。页壳43：42部分、1无断言。43页壳不代表业务操作通过。全部执行状态仍为 `NOT_RUN`，由主会话 `report.py` 合并证据。

## 基线、范围与机器契约

产品基线：`1f91d90e46a7d36f892184d8bce4d8c1a8241ee5`；读取固定快照 `/var/folders/d1/_yn079nd0r71qv00pvyk27s80000gn/T/knowledge-acceptance-checkout-mw0i08ol`。工作区并发产品改动不混入本次。测试overlay按精确路径、完整标题、配置和SHA-256区分；行号只用于定位。

执行者：花无缺 / EX-FRONTEND，按项目linyer规则完成静态盘点与断言对账。只维护本JSON和Markdown，不运行E2E、不修改产品或已有测试、不提交。

JSON保留稳定 `scenarios`、`source`、`routes`。S/E均为1起编号；S1/S2是准备条件，必需步骤由 `required_step_numbers` 列明。`covers` 仅列完整断言的步骤/预期/角色；片段另记 `covered_fragments`。多测试通过 `joint_coverage` 联合对账，未完整满足全部必需断言与角色的场景不能整体PASS。

候选检索线索仍可保留为 `CANDIDATE_ONLY`，不参与覆盖证明。`ASSERTION_VERIFIED`表示已读且范围完整，仍不是运行PASS。`PARTIAL_ASSERTIONS`均有逐编号、逐角色缺口。页壳E2为范围声明，不是产品断言。

运行证据只指向 `docs/acceptance-runs/2026-12-05/`；持久矩阵为 [docs/development/acceptance-2026-12-05/frontend-inventory.json](../../../docs/development/acceptance-2026-12-05/frontend-inventory.json)。不依赖默认可清空的测试输出目录。官方 `features.json` 缺失，官方登记检查保持NOT_RUN；本地ID不冒充稳定功能编号。

## 路由、页面、菜单与动作对账

43具名页面路由 / 43页面SFC / 50路由记录（含包装和重定向）；26菜单叶子、8菜单组、7隐藏详情或工具入口、5公开页、4管理员页。源码清单348项，动作census覆盖112个页面及相关组件文件；动作来源含事件、函数、表单绑定和权限条件，未由测试反推功能。

| 页面路由              | 入口                          | 角色                | 业务场景                                                                                                                                                                                           | 页壳 | 源码                                                                                                                                                                                          |
| --------------------- | ----------------------------- | ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| login                 | /login                        | ANONYMOUS           | 0001,0002,0003                                                                                                                                                                                     | 0033 | [web/src/views/auth/LoginPage.vue](../../../web/src/views/auth/LoginPage.vue)                                                                                                                 |
| register              | /register                     | ANONYMOUS           | 0004,0005                                                                                                                                                                                          | 0034 | [web/src/views/auth/RegisterPage.vue](../../../web/src/views/auth/RegisterPage.vue)                                                                                                           |
| identity-unavailable  | /identity-unavailable         | ANONYMOUS           | 0030                                                                                                                                                                                               | 0035 | [web/src/views/errors/IdentityUnavailablePage.vue](../../../web/src/views/errors/IdentityUnavailablePage.vue)                                                                                 |
| forgot-password       | /forgot-password              | ANONYMOUS           | 0006                                                                                                                                                                                               | 0036 | [web/src/views/auth/ForgotPasswordPage.vue](../../../web/src/views/auth/ForgotPasswordPage.vue)                                                                                               |
| reset-password        | /reset-password               | ANONYMOUS           | 0007                                                                                                                                                                                               | 0037 | [web/src/views/auth/ResetPasswordPage.vue](../../../web/src/views/auth/ResetPasswordPage.vue)                                                                                                 |
| dashboard             | /                             | ADMIN/EDITOR/VIEWER | 0014,0015,0016,0017                                                                                                                                                                                | 0038 | [web/src/views/dashboard/DashboardPage.vue](../../../web/src/views/dashboard/DashboardPage.vue)                                                                                               |
| knowledge-bases       | /knowledge-bases              | ADMIN/EDITOR/VIEWER | 0175,0176                                                                                                                                                                                          | 0039 | [web/src/views/knowledge/KnowledgeBaseListPage.vue](../../../web/src/views/knowledge/KnowledgeBaseListPage.vue)                                                                               |
| knowledge-base-detail | /knowledge-bases/:id          | ADMIN/EDITOR/VIEWER | 0177,0178,0179,0180,0181,0182,0267                                                                                                                                                                 | 0040 | [web/src/views/knowledge/KnowledgeBaseDetailPage.vue](../../../web/src/views/knowledge/KnowledgeBaseDetailPage.vue)                                                                           |
| knowledge-base-search | /knowledge-bases/:id/search   | ADMIN/EDITOR/VIEWER | 0183,0184,0185,0186,0187,0188,0268                                                                                                                                                                 | 0041 | [web/src/views/knowledge/KnowledgeSearchPage.vue](../../../web/src/views/knowledge/KnowledgeSearchPage.vue)                                                                                   |
| ontologies            | /ontology/ontologies          | ADMIN/EDITOR/VIEWER | 0109,0110,0111                                                                                                                                                                                     | 0042 | [web/src/views/ontology/ontologies/OntologiesPage.vue](../../../web/src/views/ontology/ontologies/OntologiesPage.vue)                                                                         |
| namespaces            | /ontology/namespaces          | ADMIN/EDITOR/VIEWER | 0076,0077                                                                                                                                                                                          | 0043 | [web/src/views/semantic-assets/namespaces/NamespacesPage.vue](../../../web/src/views/semantic-assets/namespaces/NamespacesPage.vue)                                                           |
| entity-types          | /ontology/entity-types        | ADMIN/EDITOR/VIEWER | 0078,0079,0080,0081                                                                                                                                                                                | 0044 | [web/src/views/semantic-assets/entity-types/EntityTypesPage.vue](../../../web/src/views/semantic-assets/entity-types/EntityTypesPage.vue)                                                     |
| entity-detail         | /ontology/entity-types/:id    | ADMIN/EDITOR/VIEWER | 0082,0083,0084,0085,0086,0087,0256,0257                                                                                                                                                            | 0045 | [web/src/views/semantic-assets/entity-types/EntityTypeDetailPage.vue](../../../web/src/views/semantic-assets/entity-types/EntityTypeDetailPage.vue)                                           |
| relation-types        | /ontology/relation-types      | ADMIN/EDITOR/VIEWER | 0088,0089,0090,0091,0092,0249,0250,0251                                                                                                                                                            | 0046 | [web/src/views/semantic-assets/relation-types/RelationTypesPage.vue](../../../web/src/views/semantic-assets/relation-types/RelationTypesPage.vue)                                             |
| relation-detail       | /ontology/relation-types/:id  | ADMIN/EDITOR/VIEWER | 0093,0094,0095                                                                                                                                                                                     | 0047 | [web/src/views/semantic-assets/relation-types/RelationTypeDetailPage.vue](../../../web/src/views/semantic-assets/relation-types/RelationTypeDetailPage.vue)                                   |
| domains               | /ontology/domains             | ADMIN/EDITOR/VIEWER | 0096,0097,0098,0099,0252,0253                                                                                                                                                                      | 0048 | [web/src/views/semantic-assets/business-domains/BusinessDomainsPage.vue](../../../web/src/views/semantic-assets/business-domains/BusinessDomainsPage.vue)                                     |
| designer              | /ontology/designer            | ADMIN/EDITOR/VIEWER | 0112,0113,0114,0115,0116,0117,0118,0119,0120,0121,0122,0123,0124,0264,0269                                                                                                                         | 0049 | [web/src/views/ontology/designer/DesignerPage.vue](../../../web/src/views/ontology/designer/DesignerPage.vue)                                                                                 |
| datasources           | /datasources                  | ADMIN/EDITOR/VIEWER | 0131,0132,0133,0258                                                                                                                                                                                | 0050 | [web/src/views/data-integration/sources/DataSourcesPage.vue](../../../web/src/views/data-integration/sources/DataSourcesPage.vue)                                                             |
| data-catalog          | /datasources/catalog          | ADMIN/EDITOR/VIEWER | 0134,0135,0136                                                                                                                                                                                     | 0051 | [web/src/views/data-integration/catalog/DataCatalogPage.vue](../../../web/src/views/data-integration/catalog/DataCatalogPage.vue)                                                             |
| sample-preview        | /datasources/preview          | ADMIN/EDITOR/VIEWER | 0137,0138                                                                                                                                                                                          | 0052 | [web/src/views/data-integration/catalog/preview/SamplePreviewPage.vue](../../../web/src/views/data-integration/catalog/preview/SamplePreviewPage.vue)                                         |
| mapping-wizard        | /extraction                   | ADMIN/EDITOR/VIEWER | 0139,0140,0141,0142,0143,0144,0145,0146,0147,0148,0260                                                                                                                                             | 0053 | [web/src/views/data-integration/mapping/MappingWorkbenchPage.vue](../../../web/src/views/data-integration/mapping/MappingWorkbenchPage.vue)                                                   |
| extraction-runs       | /extraction/runs              | ADMIN/EDITOR/VIEWER | 0152,0153,0154,0227,0228,0261,0262                                                                                                                                                                 | 0054 | [web/src/views/data-integration/runs/ExtractionRunsPage.vue](../../../web/src/views/data-integration/runs/ExtractionRunsPage.vue)                                                             |
| extraction-tasks      | /extraction/tasks             | ADMIN/EDITOR/VIEWER | 0149,0150,0151,0259                                                                                                                                                                                | 0055 | [web/src/views/data-integration/tasks/ExtractionTasksPage.vue](../../../web/src/views/data-integration/tasks/ExtractionTasksPage.vue)                                                         |
| ai-assist             | /extraction/ai-assist         | ADMIN/EDITOR/VIEWER | 0155                                                                                                                                                                                               | 0056 | [web/src/views/data-integration/mapping/ai-assist/AiAssistPage.vue](../../../web/src/views/data-integration/mapping/ai-assist/AiAssistPage.vue)                                               |
| graph-browse          | /graph                        | ADMIN/EDITOR/VIEWER | 0156,0157,0158,0159,0160,0161,0162,0163,0164,0165,0166,0167,0203,0204,0205,0206,0207,0208,0209,0210,0211,0212,0213,0214,0215,0216,0217,0218,0219,0220,0221,0222,0223,0224,0225,0226,0229,0232,0263 | 0057 | [web/src/views/graph/browse/GraphBrowsePage.vue](../../../web/src/views/graph/browse/GraphBrowsePage.vue)                                                                                     |
| graph-entities        | /graph/entities               | ADMIN/EDITOR/VIEWER | 0168                                                                                                                                                                                               | 0058 | [web/src/views/graph/entities/GraphEntitiesPage.vue](../../../web/src/views/graph/entities/GraphEntitiesPage.vue)                                                                             |
| graph-entity-detail   | /graph/entities/:id           | ADMIN/EDITOR/VIEWER | 0169,0170,0171                                                                                                                                                                                     | 0059 | [web/src/views/graph/entities/GraphEntityDetailPage.vue](../../../web/src/views/graph/entities/GraphEntityDetailPage.vue)                                                                     |
| graph-evidence        | /graph/evidence               | ADMIN/EDITOR/VIEWER | 0172,0173,0174,0230                                                                                                                                                                                | 0060 | [web/src/views/graph/evidence/GraphEvidencePage.vue](../../../web/src/views/graph/evidence/GraphEvidencePage.vue)                                                                             |
| graph-reports         | /graph/reports                | ADMIN/EDITOR/VIEWER | 0125,0126,0233                                                                                                                                                                                     | 0061 | [web/src/views/ontology/validation/ValidationReportsPage.vue](../../../web/src/views/ontology/validation/ValidationReportsPage.vue)                                                           |
| governance-rules      | /governance/rules             | ADMIN/EDITOR/VIEWER | 0191,0192,0193                                                                                                                                                                                     | 0062 | [web/src/views/governance/rules/GovernanceRulesPage.vue](../../../web/src/views/governance/rules/GovernanceRulesPage.vue)                                                                     |
| governance-clauses    | /governance/clauses           | ADMIN/EDITOR/VIEWER | 0189,0190                                                                                                                                                                                          | 0063 | [web/src/views/governance/clauses/StandardClausesPage.vue](../../../web/src/views/governance/clauses/StandardClausesPage.vue)                                                                 |
| enum-dictionaries     | /governance/enum-dictionaries | ADMIN/EDITOR/VIEWER | 0100,0101,0102,0103,0255                                                                                                                                                                           | 0064 | [web/src/views/semantic-assets/configuration/enum-dictionaries/EnumDictionariesPage.vue](../../../web/src/views/semantic-assets/configuration/enum-dictionaries/EnumDictionariesPage.vue)     |
| assembly-templates    | /governance/templates         | ADMIN/EDITOR/VIEWER | 0104,0105,0106,0107,0108,0254                                                                                                                                                                      | 0065 | [web/src/views/semantic-assets/configuration/assembly-templates/AssemblyTemplatesPage.vue](../../../web/src/views/semantic-assets/configuration/assembly-templates/AssemblyTemplatesPage.vue) |
| ontology-export       | /governance/export            | ADMIN/EDITOR/VIEWER | 0127,0128,0129,0130,0231                                                                                                                                                                           | 0066 | [web/src/views/governance/exchange/OntologyExchangePage.vue](../../../web/src/views/governance/exchange/OntologyExchangePage.vue)                                                             |
| account-profile       | /account/profile              | ADMIN/EDITOR/VIEWER | 0008,0009                                                                                                                                                                                          | 0067 | [web/src/views/account/ProfilePage.vue](../../../web/src/views/account/ProfilePage.vue)                                                                                                       |
| account-security      | /account/security             | ADMIN/EDITOR/VIEWER | 0010                                                                                                                                                                                               | 0068 | [web/src/views/account/SecurityPage.vue](../../../web/src/views/account/SecurityPage.vue)                                                                                                     |
| account-preferences   | /account/preferences          | ADMIN/EDITOR/VIEWER | 0011,0012,0013,0266                                                                                                                                                                                | 0069 | [web/src/views/account/PreferencesPage.vue](../../../web/src/views/account/PreferencesPage.vue)                                                                                               |
| system-users          | /system/users                 | ADMIN               | 0194,0195,0196                                                                                                                                                                                     | 0070 | [web/src/views/system/users/UsersPage.vue](../../../web/src/views/system/users/UsersPage.vue)                                                                                                 |
| system-roles          | /system/roles                 | ADMIN               | 0197                                                                                                                                                                                               | 0071 | [web/src/views/system/roles/RolesPage.vue](../../../web/src/views/system/roles/RolesPage.vue)                                                                                                 |
| system-audit-logs     | /system/audit-logs            | ADMIN               | 0198,0199                                                                                                                                                                                          | 0072 | [web/src/views/system/audit-logs/AuditLogsPage.vue](../../../web/src/views/system/audit-logs/AuditLogsPage.vue)                                                                               |
| system-ai-models      | /system/ai-models             | ADMIN               | 0200,0201,0202                                                                                                                                                                                     | 0073 | [web/src/views/system/ai-models/AiModelsPage.vue](../../../web/src/views/system/ai-models/AiModelsPage.vue)                                                                                   |
| forbidden             | /forbidden                    | ADMIN/EDITOR/VIEWER | 0031                                                                                                                                                                                               | 0074 | [web/src/views/errors/ForbiddenPage.vue](../../../web/src/views/errors/ForbiddenPage.vue)                                                                                                     |
| not-found             | /:pathMatch(._)_              | ADMIN/EDITOR/VIEWER | 0032                                                                                                                                                                                               | 0075 | [web/src/views/errors/NotFoundPage.vue](../../../web/src/views/errors/NotFoundPage.vue)                                                                                                       |

其余7条记录为5个公开页包装、应用根包装和 `/ontology` 重定向；不增加页面数。每页均关联业务行与页壳行。42页有确切路由测试，`identity-unavailable` 没有对应路由E2E。

## 三个已审阅的无断言场景

| 局部ID              | 角色                | 具体缺口                                                                                                                                                                                                                            |
| ------------------- | ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FE-AC-20261205-0024 | ADMIN/EDITOR/VIEWER | 已核对WorkspaceTabs的Arrow/Home/End、原生button Enter、title、滚动与操作下拉实现；现有workspace测试核对缓存/草稿，frontend-detail测试核对表格键盘而非标签栏，navigation测试核对命令面板。缺标签栏专属键盘/长标题/窄屏侧栏联合断言。 |
| FE-AC-20261205-0197 | ADMIN               | 固定基线RolesPage读取/roles并展示code/member_count，只有用户管理/刷新动作。已读现有页面状态与权限用例仅覆盖标题、loading/错误、VIEWER拒绝；未断言精确三角色能力值/member_count和点击用户管理，无动态编辑入口也未作负向断言。        |
| FE-AC-20261205-0035 | ANONYMOUS           | identity-unavailable不在42页route E2E矩阵；身份恢复组件断言见0030，不能冒充真实深链接/刷新/返回冒烟。                                                                                                                               |

## 模块与主线对账

| 模块                   | 总场景 | 完整 | 部分 | 无断言 |
| ---------------------- | -----: | ---: | ---: | -----: |
| 登录与账号             |     11 |    0 |   11 |      0 |
| 个人设置               |     10 |    1 |    9 |      0 |
| 工作台                 |      5 |    0 |    5 |      0 |
| 导航、工作区与通用交互 |     13 |    1 |   11 |      1 |
| 错误与身份恢复         |      6 |    0 |    5 |      1 |
| 语义资产               |     37 |    7 |   30 |      0 |
| 资产配置               |     13 |    2 |   11 |      0 |
| 本体装配与建模         |     20 |    2 |   18 |      0 |
| 校验与质量             |      4 |    0 |    4 |      0 |
| 版本与交换             |      6 |    0 |    6 |      0 |
| 数据接入               |     12 |    1 |   11 |      0 |
| 映射与抽取             |     25 |    4 |   21 |      0 |
| AI抽取辅助             |      2 |    0 |    2 |      0 |
| 图谱与证据             |     51 |    1 |   50 |      0 |
| 文档知识库             |     19 |    2 |   17 |      0 |
| 规则与条款             |      7 |    0 |    7 |      0 |
| 系统管理               |     13 |    1 |   11 |      1 |

A结构化知识、B版本与失败保护、C文档知识、D权限管理、E业务变体均在JSON `requirement_reconciliation` 关联现有场景；12关键检查见 `critical_assertion_reconciliation`。项目测试约定原清单为7项，本次拆分失败/冻结并补权限、格式和模型边界为12项，均不是官方编号。

## 配置与额外能力边界

| 开关/配置                                                                  | 关联场景                 | 边界                                                     |
| -------------------------------------------------------------------------- | ------------------------ | -------------------------------------------------------- |
| multiTabs                                                                  | 0011,0021,0022,0023      | 仅既有四资产页保留实例；忙碌和草稿离开守卫另验           |
| density / defaultPageSize                                                  | 0012,0028                | URL/列表偏好/个人默认的优先级与不可用存储缺口保留        |
| theme / locale                                                             | 0013,0020,0165           | 机器名/IRI不翻译；SVG及多角色范围见场景缺口              |
| KG_ALLOW_PUBLIC_REGISTRATION / KG_EXPOSE_RESET_TOKEN                       | 0004,0005,0006,0007      | 开发令牌不等于邮件投递                                   |
| VITE_BROWSER_SESSION / KG_BROWSER_SESSION_ORIGIN / KG_E2E_SESSION_ROLLBACK | 0002,0003                | 同源HTTPS、锁和存储条件；回退专项需独立配置              |
| enabled / default CHAT / default EMBEDDING                                 | 0184,0185,0200,0201,0202 | 本地协议夹具不代表外部模型效果，真实效果需端点/授权/预算 |
| KG_KNOWLEDGE_WORKERS_ENABLED / KG_EXTRACTION_TASK_TIMEOUT_SECONDS          | 0149,0150,0178,0181      | 调度与租约依赖服务配置，生产HA不计本次适用场景           |
| KG_DESIGN_EVIDENCE_DIR / PHASE                                             |                          | 专项缺配置不是产品阻塞；主会话负责配置及运行             |

以下15项是能力对账，不加入254场景分母。PDF/Word拒绝仍为0177必测；实际质量叠加开关和融合解释仍在0167、0170、0174适用场景中。SSO/MFA、多租户、生产HA/容量等额外未支持能力不能污染原请求分母。

| 能力                                       | 实现状态               | 限制与契约来源                                                                                                                                                                                                                                                                                           |
| ------------------------------------------ | ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 任务级实体/关系子集选择                    | NOT_IMPLEMENTED        | 抽取任务只接冻结映射/源/namespace/incremental/run_after；画布筛选不改变任务范围；来源：[server/app/schemas/extraction.py](../../../server/app/schemas/extraction.py)、[docs/development/mapping-extraction-canvas.md](../../../docs/development/mapping-extraction-canvas.md)                            |
| 标准数字化Profile和固定核心语义资产        | NOT_IMPLEMENTED        | 没有已批准官方namespace/核心包；通用类型和名称清单不能代表GB/T核心34对象属性或认证；来源：[docs/development/ontology-standard-mapping.md](../../../docs/development/ontology-standard-mapping.md)、[docs/adr/0005-ontology-modeling-proposals.md](../../../docs/adr/0005-ontology-modeling-proposals.md) |
| 完整OWL/SHACL无损恢复、任意SPARQL控制台    | PARTIALLY_IMPLEMENTED  | 导出/恢复仅支持完整可消费RDF子集；外部context/imports不联网，复杂规则/命名图不恢复；无任意SPARQL工作台；来源：[docs/adr/0004-frozen-restore-and-fusion.md](../../../docs/adr/0004-frozen-restore-and-fusion.md)、[docs/development/architecture.md](../../../docs/development/architecture.md)           |
| PDF/Word/OCR及自动资料抓取                 | NOT_IMPLEMENTED        | 知识库只支持UTF-8 TXT/Markdown/CSV；AI建模只接受明确授权文本片段；不内置标准原文；来源：[README.md](../../../README.md)、[docs/adr/0005-ontology-modeling-proposals.md](../../../docs/adr/0005-ontology-modeling-proposals.md)                                                                           |
| 细粒度ACL、多租户、动态角色、SSO/MFA       | NOT_IMPLEMENTED        | 仅ADMIN/EDITOR/VIEWER全局单角色；没有逐库ACL、多角色权限点、SSO/MFA和商业计费SLA；来源：[README.md](../../../README.md)、[docs/adr/0002-account-auth.md](../../../docs/adr/0002-account-auth.md)                                                                                                         |
| 邮件、验证码、会话列表与登出其他设备       | NOT_IMPLEMENTED        | 有管理员重置链接/开发找回令牌和服务端吊销，不等于邮件投递/验证码/设备会话管理UI；来源：[docs/adr/0002-account-auth.md](../../../docs/adr/0002-account-auth.md)                                                                                                                                           |
| 工作页面恢复、业务草稿持久化和任意页面缓存 | NOT_IMPLEMENTED        | 仅四资产页实例保留；无重新登录自动恢复、草稿跨刷新持久化、任意页面缓存或自动保存；来源：[docs/development/workspace-tabs.md](../../../docs/development/workspace-tabs.md)                                                                                                                                |
| 精确隔离实体图谱质量叠加                   | PARTIALLY_IMPLEMENTED  | 开关存在但flaggedIris为空，GraphViewNode缺来源身份；不按相同行键误标；来源：[web/src/views/graph/browse/GraphBrowsePage.vue](../../../web/src/views/graph/browse/GraphBrowsePage.vue)                                                                                                                    |
| 真实CHAT/EMBEDDING模型效果与过期向量重处理 | EXTERNAL_CONFIGURATION | 需显式配置默认服务、可用网络和材料传输授权；保存配置不发模型请求；本地合成协议不证明真实质量；来源：[docs/operations/configuration.md](../../../docs/operations/configuration.md)                                                                                                                        |
| MySQL/PostgreSQL源库驱动与生产元数据库     | EXTERNAL_CONFIGURATION | 连接器存在但目标驱动/网络/只读能力需目标环境；生产PostgreSQL与源连接器不是同一驱动；来源：[README.md](../../../README.md)、[docs/operations/deployment.md](../../../docs/operations/deployment.md)                                                                                                       |
| 后台worker、有限租约、计划时间与高可用     | EXTERNAL_CONFIGURATION | KG_KNOWLEDGE_WORKERS_ENABLED/抽取timeout影响处理；进程内调度非分布式cron，过期失败不自动重跑；生产高可用未承诺；来源：[docs/adr/0006-extraction-task-ownership.md](../../../docs/adr/0006-extraction-task-ownership.md)、[docs/operations/configuration.md](../../../docs/operations/configuration.md)   |
| 浏览器会话同源HTTPS和回退条件              | EXTERNAL_CONFIGURATION | VITE_BROWSER_SESSION与精确KG_BROWSER_SESSION_ORIGIN同时生效，依赖Web Locks/可用存储；生产域名/代理/跨域另验；来源：[docs/adr/0007-browser-session-storage-proposal.md](../../../docs/adr/0007-browser-session-storage-proposal.md)                                                                       |
| 大规模分页/图谱/导出与设备辅助技术         | EXTERNAL_CONFIGURATION | 本地图上限、有限样例、50命中不能当全库容量；无生产规模/所有读屏/触控/IME承诺；来源：[docs/development/performance-budget.md](../../../docs/development/performance-budget.md)、[docs/development/frontend-detail-audit-2026-12-05.md](../../../docs/development/frontend-detail-audit-2026-12-05.md)     |
| 官方稳定功能登记                           | NOT_IMPLEMENTED        | features.json缺失；本矩阵是本次验收局部ID和手工对账，自动官方功能覆盖保持NOT_RUN；来源：[.agents/conventions/documentation.md](../../../.agents/conventions/documentation.md)                                                                                                                            |
| 知识库自动抽取为图事实与完整语义规则集     | PARTIALLY_IMPLEMENTED  | 知识库只检索/摘录问答并人工关联已有直接事实；标准hasKey/通用唯一元组/日期先后等完整闭环仍缺失；来源：[README.md](../../../README.md)、[docs/development/ontology-standard-mapping.md](../../../docs/development/ontology-standard-mapping.md)                                                            |

## 场景与断言明细

每行对应JSON原局部ID；编号空缺是此前能力边界移出所保留的历史空位，不重新编号。完整场景仍须主会话的实际执行证据。所有部分/无断言行的具体缺失如下；未列入已读映射的候选仅在JSON保留检索线索。

### FE-AC-20261205-0001 · 用户名或邮箱登录、校验与安全返回

模块：登录与账号；层：BUSINESS / BUSINESS_GROUP；角色：ANONYMOUS。

入口：`/login`（`login`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；独立有效账号；内部redirect含query/hash。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：提交空值及错误密码
4. S4：更正为用户名/邮箱后登录
5. S5：检查返回目标与再次访问登录页

预期：

1. E1：必填错误可聚焦
2. E2：失败保留输入
3. E3：仅一次待处理请求
4. E4：登录成功恢复安全内部目标，已登录登录/注册页回工作台

源码：[web/src/views/auth/LoginPage.vue](../../../web/src/views/auth/LoginPage.vue)（行76）。

契约文档：[docs/adr/0002-account-auth.md](../../../docs/adr/0002-account-auth.md)；[docs/operations/configuration.md](../../../docs/operations/configuration.md)；[docs/adr/0007-browser-session-storage-proposal.md](../../../docs/adr/0007-browser-session-storage-proposal.md)。

已读测试映射：

- [e2e/design-system-c4-account.spec.ts](../../../e2e/design-system-c4-account.spec.ts) · `design-system-c4-account.spec.ts › auth: keyboard validation, failed login retains input, one pending request, and missing reset token`；E2E / PARTIAL_ASSERTIONS；S[2] / E[1, 2, 3] / 角色['ANONYMOUS']；正文行20–76；SHA-256 `8c7088c3e7af9421060fde07e208a5c9868981a8223c733d1fcfe39cb6d5aced`。
  局部已验：S3仅空值与503；S4仅已有用户名；E4仅/account/profile返回。
  范围限制：缺用户名与邮箱两种登录、错误密码、已登录重访及query/hash返回；现有失败为注入503。

具体未覆盖：

- S3 · ANONYMOUS：待补的具体行为/结果：以ANONYMOUS身份完成并断言“提交空值及错误密码”。 本项仅已验证这些片段：S3仅空值与503；S4仅已有用户名；E4仅/account/profile返回。
- S4 · ANONYMOUS：待补的具体行为/结果：以ANONYMOUS身份完成并断言“更正为用户名/邮箱后登录”。 本项仅已验证这些片段：S3仅空值与503；S4仅已有用户名；E4仅/account/profile返回。
- S5 · ANONYMOUS：待补的具体行为/结果：以ANONYMOUS身份完成并断言“检查返回目标与再次访问登录页”。
- E4 · ANONYMOUS：待补的具体行为/结果：以ANONYMOUS身份完成并断言“登录成功恢复安全内部目标，已登录登录/注册页回工作台”。 本项仅已验证这些片段：S3仅空值与503；S4仅已有用户名；E4仅/account/profile返回。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0001`；本矩阵未合并运行结果。

### FE-AC-20261205-0002 · 会话续期、离线退出与跨浏览器标签同步

模块：登录与账号；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/login`（`login`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；隔离账号的两真实浏览器标签；可控访问令牌到期。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：使访问凭据过期后读取页面
4. S4：在另一浏览器标签改密或退出
5. S5：恢复网络并再次登录

预期：

1. E1：正常轮转保留身份
2. E2：401真实失效跳登录
3. E3：跨标签退出清理保护页面
4. E4：离线退出不自动恢复旧身份

源码：[web/src/views/auth/LoginPage.vue](../../../web/src/views/auth/LoginPage.vue)（行76）；[web/src/stores/auth.ts](../../../web/src/stores/auth.ts)（行1）；[web/src/api/tokens.ts](../../../web/src/api/tokens.ts)（行1）；[web/src/api/client.ts](../../../web/src/api/client.ts)（行1）；[web/src/main.ts](../../../web/src/main.ts)（行1）。

契约文档：[docs/adr/0002-account-auth.md](../../../docs/adr/0002-account-auth.md)；[docs/operations/configuration.md](../../../docs/operations/configuration.md)；[docs/adr/0007-browser-session-storage-proposal.md](../../../docs/adr/0007-browser-session-storage-proposal.md)。

已读测试映射：

- [e2e/functional-closure.spec.ts](../../../e2e/functional-closure.spec.ts) · `functional-closure.spec.ts › F09 password change installs a renewable current pair and revokes another device`；E2E / PARTIAL_ASSERTIONS；S[] / E[1] / 角色['EDITOR']；正文行216–272；SHA-256 `25345d1f53258fde3212cf5dad5aa603b05ebfdfd9d6b09f1c0f6c711e3cac60`。
  范围限制：测试显式调用refresh，不是访问凭据自然过期；其他设备401未驱动该设备UI清理；缺离线/跨标签流程。

具体未覆盖：

- S3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“使访问凭据过期后读取页面”。
- S4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“在另一浏览器标签改密或退出”。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“恢复网络并再次登录”。
- E1 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“正常轮转保留身份”的完整断言。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“401真实失效跳登录”。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“跨标签退出清理保护页面”。
- E4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“离线退出不自动恢复旧身份”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS；浏览器标签与应用工作页面标签是不同对象。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0002`；本矩阵未合并运行结果。

### FE-AC-20261205-0003 · 同源HTTPS浏览器会话启用与回退清理

模块：登录与账号；层：BUSINESS / BUSINESS_GROUP；角色：ANONYMOUS。

入口：`/login`（`login`）；实现：`EXTERNAL_CONFIGURATION`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；VITE_BROWSER_SESSION=true与KG_BROWSER_SESSION_ORIGIN精确匹配；另测默认JSON模式。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：用HTTPS模式登录并刷新页面
4. S4：检查无Web Locks/不可用存储的错误入口
5. S5：退回JSON前端后使用清理浏览器会话按钮

预期：

1. E1：refresh仅通过HttpOnly Cookie签发，access仅在标签内存
2. E2：缺锁不发凭据
3. E3：回退显式清理旧cookie后允许JSON登录

源码：[web/src/views/auth/LoginPage.vue](../../../web/src/views/auth/LoginPage.vue)（行59）；[web/src/api/tokens.ts](../../../web/src/api/tokens.ts)（行1）；[docs/adr/0007-browser-session-storage-proposal.md](../../../docs/adr/0007-browser-session-storage-proposal.md)（行1）。

契约文档：[docs/adr/0002-account-auth.md](../../../docs/adr/0002-account-auth.md)；[docs/operations/configuration.md](../../../docs/operations/configuration.md)；[docs/adr/0007-browser-session-storage-proposal.md](../../../docs/adr/0007-browser-session-storage-proposal.md)。

已读测试映射：

- [e2e/browser-session.browser.ts](../../../e2e/browser-session.browser.ts) · `browser-session.browser.ts › a browser without Web Locks explains the unavailable login and sends no credentials`；E2E / PARTIAL_ASSERTIONS；S[] / E[2] / 角色['ANONYMOUS']；正文行183–198；SHA-256 `cb1aa776d1f7eed18e495a50d6941826508eac8652f9ba470b44ca90ad55fbc5`。
  局部已验：S4仅缺Web Locks分支；不可用存储未验证。
- [e2e/browser-session.browser.ts](../../../e2e/browser-session.browser.ts) · `browser-session.browser.ts › HTTPS login, cookie rotation, two-tab recovery, password change and logout`；E2E / PARTIAL_ASSERTIONS；S[1, 2, 3] / E[1] / 角色['ANONYMOUS']；正文行200–284；SHA-256 `cb1aa776d1f7eed18e495a50d6941826508eac8652f9ba470b44ca90ad55fbc5`。
  范围限制：真实HTTPS登录、cookie属性/轮换与双页恢复；未注入不可用存储
- [e2e/browser-session.browser.ts](../../../e2e/browser-session.browser.ts) · `browser-session.browser.ts › legacy rollback clears an outstanding browser cookie and enables JSON sign-in`；E2E / PARTIAL_ASSERTIONS；S[5] / E[3] / 角色['ANONYMOUS']；正文行13–56；SHA-256 `cb1aa776d1f7eed18e495a50d6941826508eac8652f9ba470b44ca90ad55fbc5`。
  范围限制：回退模式独立配置；离线清理失败仍禁登录，恢复网络后清cookie并JSON登录

具体未覆盖：

- S4 · ANONYMOUS：待补的具体行为/结果：以ANONYMOUS身份完成并断言“检查无Web Locks/不可用存储的错误入口”。 本项仅已验证这些片段：S4仅缺Web Locks分支；不可用存储未验证。

限制：本执行者未运行E2E/业务单测；候选不等于PASS；需主会话专项HTTPS配置；本轮不更改配置或创建证书。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0003`；本矩阵未合并运行结果。

### FE-AC-20261205-0004 · 公开注册配置读取、关闭与错误重试

模块：登录与账号；层：BUSINESS / BUSINESS_GROUP；角色：ANONYMOUS。

入口：`/register`（`register`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；分别提供registration_enabled关闭/开启/读取失败。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：打开注册页
4. S4：延迟或失败配置读取并重试
5. S5：在关闭与开启配置间重进页面

预期：

1. E1：loading、error及关闭注册分开
2. E2：关闭不出现可写注册表单
3. E3：失败保留重试入口

源码：[web/src/views/auth/RegisterPage.vue](../../../web/src/views/auth/RegisterPage.vue)（行45）；[server/app/core/config.py](../../../server/app/core/config.py)（行1）。

契约文档：[docs/adr/0002-account-auth.md](../../../docs/adr/0002-account-auth.md)；[docs/operations/configuration.md](../../../docs/operations/configuration.md)；[docs/adr/0007-browser-session-storage-proposal.md](../../../docs/adr/0007-browser-session-storage-proposal.md)。

已读测试映射：

- [e2e/ui-redesign-states.spec.ts](../../../e2e/ui-redesign-states.spec.ts) · `ui-redesign-states.spec.ts › auth register: config loading, visible failure and retry to real capability`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[3] / 角色['ANONYMOUS']；正文行839–887；SHA-256 `cfaa5a72100618c240c43c246622075d24092b368d191ab1d2b1405799074bb8`。
  范围限制：真实配置registration=true；未执行关闭配置分支，不能计E1/E2完整。

具体未覆盖：

- S5 · ANONYMOUS：待补的具体行为/结果：以ANONYMOUS身份完成并断言“在关闭与开启配置间重进页面”。
- E1 · ANONYMOUS：待补的具体行为/结果：以ANONYMOUS身份完成并断言“loading、error及关闭注册分开”。
- E2 · ANONYMOUS：待补的具体行为/结果：以ANONYMOUS身份完成并断言“关闭不出现可写注册表单”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS；默认公开注册关闭；测试开启不是部署默认。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0004`；本矩阵未合并运行结果。

### FE-AC-20261205-0005 · 注册字段校验与单次提交

模块：登录与账号；层：BUSINESS / BUSINESS_GROUP；角色：ANONYMOUS。

入口：`/register`（`register`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；隔离环境明确开启公开注册；虚构用户名/邮箱。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：输入重复邮箱、无效用户名及不一致密码
4. S4：修正后提交并重复触发
5. S5：核对成功身份和跳转

预期：

1. E1：字段错误阻止请求
2. E2：冲突可理解
3. E3：失败保留输入
4. E4：成功按当前注册协议登录/跳转

源码：[web/src/views/auth/RegisterPage.vue](../../../web/src/views/auth/RegisterPage.vue)（行105）。

契约文档：[docs/adr/0002-account-auth.md](../../../docs/adr/0002-account-auth.md)；[docs/operations/configuration.md](../../../docs/operations/configuration.md)；[docs/adr/0007-browser-session-storage-proposal.md](../../../docs/adr/0007-browser-session-storage-proposal.md)。

已读测试映射：

- [e2e/ui-redesign-states.spec.ts](../../../e2e/ui-redesign-states.spec.ts) · `ui-redesign-states.spec.ts › auth register: config loading, visible failure and retry to real capability`；E2E / PARTIAL_ASSERTIONS；S[] / E[] / 角色['ANONYMOUS']；正文行839–887；SHA-256 `cfaa5a72100618c240c43c246622075d24092b368d191ab1d2b1405799074bb8`。
  范围限制：只有空用户名/邮箱可见错误；无提交计数、重复邮箱、密码不符及成功注册。
- [e2e/ui-redesign-auxiliary.spec.ts](../../../e2e/ui-redesign-auxiliary.spec.ts) · `ui-redesign-auxiliary.spec.ts › register configuration loading and failure are distinct from disabled registration`；E2E / PARTIAL_ASSERTIONS；S[] / E[2, 3] / 角色['ANONYMOUS']；正文行202–241；SHA-256 `5c3299f709c9d6a9c996bddae4b7a080b508c21406bdd6e11d0293c66ca25cf0`。
  局部已验：S3覆盖空表单必填与用户名重复409；非重复邮箱；S4输入合法表单并Enter提交，只有一次触发，不证明双触发去重。
  范围限制：409 USERNAME_EXISTS明确显示且保留用户名，Enter挂起期间busy且一次请求；缺重复邮箱、非法用户名、密码不符、更正重试及重复触发计数。
- [e2e/m3-browser-flow.spec.ts](../../../e2e/m3-browser-flow.spec.ts) · `m3-browser-flow.spec.ts › M3 browser flow, failure protection and responsive route smoke`；E2E / PARTIAL_ASSERTIONS；S[5] / E[4] / 角色['ANONYMOUS']；正文行376–396；SHA-256 `8ab21df28b126e0667b06085a863ba603976d8f91b711ceb28d2b5a76fc98b39`。
  范围限制：注册获得VIEWER身份并到工作台；缺非法/冲突/重复提交。

具体未覆盖：

- S3 · ANONYMOUS：待补的具体行为/结果：以ANONYMOUS身份完成并断言“输入重复邮箱、无效用户名及不一致密码”。 本项仅已验证这些片段：S3覆盖空表单必填与用户名重复409；非重复邮箱。
- S4 · ANONYMOUS：待补的具体行为/结果：以ANONYMOUS身份完成并断言“修正后提交并重复触发”。 本项仅已验证这些片段：S4输入合法表单并Enter提交，只有一次触发，不证明双触发去重。
- E1 · ANONYMOUS：待补的具体行为/结果：以ANONYMOUS身份完成并断言“字段错误阻止请求”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0005`；本矩阵未合并运行结果。

### FE-AC-20261205-0006 · 自助找回配置、失败与本地令牌跳转

模块：登录与账号；层：BUSINESS / BUSINESS_GROUP；角色：ANONYMOUS。

入口：`/forgot-password`（`forgot-password`）；实现：`EXTERNAL_CONFIGURATION`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；password_reset_enabled关闭/开启；隔离KG_EXPOSE_RESET_TOKEN=true仅开发。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：打开找回页并失败配置读取
4. S4：重试后输入邮箱提交
5. S5：检查返回开发令牌或无令牌的已发送状态

预期：

1. E1：无邮件能力时说明不可用
2. E2：配置错误不是关闭
3. E3：有开发令牌进入重置页
4. E4：完成状态阻止重复提交

源码：[web/src/views/auth/ForgotPasswordPage.vue](../../../web/src/views/auth/ForgotPasswordPage.vue)（行40）；[web/src/views/auth/ForgotPasswordPage.vue](../../../web/src/views/auth/ForgotPasswordPage.vue)（行64）；[server/app/core/config.py](../../../server/app/core/config.py)（行1）。

契约文档：[docs/adr/0002-account-auth.md](../../../docs/adr/0002-account-auth.md)；[docs/operations/configuration.md](../../../docs/operations/configuration.md)；[docs/adr/0007-browser-session-storage-proposal.md](../../../docs/adr/0007-browser-session-storage-proposal.md)。

已读测试映射：

- [e2e/ui-redesign-states.spec.ts](../../../e2e/ui-redesign-states.spec.ts) · `ui-redesign-states.spec.ts › auth forgot-password: config loading, visible failure and retry to real capability`；E2E / PARTIAL_ASSERTIONS；S[3] / E[1, 2] / 角色['ANONYMOUS']；正文行839–887；SHA-256 `cfaa5a72100618c240c43c246622075d24092b368d191ab1d2b1405799074bb8`。
  范围限制：配置重试得到password_reset_enabled=false；缺开启时邮箱提交、开发token和完成去重。
- [e2e/ui-redesign-auxiliary.spec.ts](../../../e2e/ui-redesign-auxiliary.spec.ts) · `ui-redesign-auxiliary.spec.ts › forgot password enabled form preserves errors and disables repeated completed requests`；E2E / PARTIAL_ASSERTIONS；S[] / E[4] / 角色['ANONYMOUS']；正文行243–267；SHA-256 `5c3299f709c9d6a9c996bddae4b7a080b508c21406bdd6e11d0293c66ca25cf0`。
  局部已验：S4开启配置下填写邮箱、失败后重试提交；S5仅无token成功分支。
  范围限制：开启找回后邮箱必填，503保留邮箱，重试null-token响应后按钮禁用；缺开发令牌分支与配置失败后重新开启。

具体未覆盖：

- S4 · ANONYMOUS：待补的具体行为/结果：以ANONYMOUS身份完成并断言“重试后输入邮箱提交”。 本项仅已验证这些片段：S4开启配置下填写邮箱、失败后重试提交。
- S5 · ANONYMOUS：待补的具体行为/结果：以ANONYMOUS身份完成并断言“检查返回开发令牌或无令牌的已发送状态”。 本项仅已验证这些片段：S5仅无token成功分支。
- E3 · ANONYMOUS：待补的具体行为/结果：以ANONYMOUS身份完成并断言“有开发令牌进入重置页”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS；邮件发送尚未实现；生产禁止暴露重置令牌。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0006`；本矩阵未合并运行结果。

### FE-AC-20261205-0007 · 重置缺失、过期、已消费令牌及新密码

模块：登录与账号；层：BUSINESS / BUSINESS_GROUP；角色：ANONYMOUS。

入口：`/reset-password`（`reset-password`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；隔离一次性令牌；分别无token、无效token和有效token。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：无token打开页面
4. S4：输入不一致/短密码
5. S5：用有效token重置后再尝试相同token

预期：

1. E1：无token不请求
2. E2：失败保留密码
3. E3：成功使用一次，后续重用失败，旧会话失效

源码：[web/src/views/auth/ResetPasswordPage.vue](../../../web/src/views/auth/ResetPasswordPage.vue)（行54）。

契约文档：[docs/adr/0002-account-auth.md](../../../docs/adr/0002-account-auth.md)；[docs/operations/configuration.md](../../../docs/operations/configuration.md)；[docs/adr/0007-browser-session-storage-proposal.md](../../../docs/adr/0007-browser-session-storage-proposal.md)。

已读测试映射：

- [e2e/ui-redesign-auxiliary.spec.ts](../../../e2e/ui-redesign-auxiliary.spec.ts) · `ui-redesign-auxiliary.spec.ts › reset password missing token, pending request and failed token preserve form`；E2E / PARTIAL_ASSERTIONS；S[] / E[2] / 角色['ANONYMOUS']；正文行269–293；SHA-256 `5c3299f709c9d6a9c996bddae4b7a080b508c21406bdd6e11d0293c66ca25cf0`。
  范围限制：无token禁用；注入RESET_TOKEN_INVALID保留密码并重试跳登录；未真实过期/重复消费、短密码、不符或旧会话失效。
- [e2e/account-admin-ui.spec.ts](../../../e2e/account-admin-ui.spec.ts) · `account-admin-ui.spec.ts › account profile, admin user lifecycle, reset link and password change`；E2E / PARTIAL_ASSERTIONS；S[] / E[] / 角色['ANONYMOUS']；正文行36–123；SHA-256 `e1a30356d7d2e7269914a29b044eb5de91ec5e94301c403c67b786b87b599912`。
  局部已验：E3首次重置后可用新密码登录。
  范围限制：仅有效token重置、登录成功；无重复消费、过期及不一致密码。
- [e2e/design-system-c4-account.spec.ts](../../../e2e/design-system-c4-account.spec.ts) · `design-system-c4-account.spec.ts › auth: keyboard validation, failed login retains input, one pending request, and missing reset token`；E2E / PARTIAL_ASSERTIONS；S[3] / E[] / 角色['ANONYMOUS']；正文行20–76；SHA-256 `8c7088c3e7af9421060fde07e208a5c9868981a8223c733d1fcfe39cb6d5aced`。
  局部已验：E1缺token时输入与提交disabled，未统计零请求。
  范围限制：缺请求计数、短密码、不一致、过期/复用token与旧会话失效。
- [e2e/ui-redesign-states.spec.ts](../../../e2e/ui-redesign-states.spec.ts) · `ui-redesign-states.spec.ts › auth reset: missing token explains disabled submit without request`；E2E / PARTIAL_ASSERTIONS；S[3] / E[1] / 角色['ANONYMOUS']；正文行890–909；SHA-256 `cfaa5a72100618c240c43c246622075d24092b368d191ab1d2b1405799074bb8`。
  范围限制：真实明确零reset请求；过期、短密码、不符、一次性及旧会话缺口保留。

具体未覆盖：

- S4 · ANONYMOUS：待补的具体行为/结果：以ANONYMOUS身份完成并断言“输入不一致/短密码”。
- S5 · ANONYMOUS：待补的具体行为/结果：以ANONYMOUS身份完成并断言“用有效token重置后再尝试相同token”。
- E3 · ANONYMOUS：待补的具体行为/结果：以ANONYMOUS身份完成并断言“成功使用一次，后续重用失败，旧会话失效”。 本项仅已验证这些片段：E3首次重置后可用新密码登录。

限制：本执行者未运行E2E/业务单测；候选不等于PASS；并发原子消费需后端集成补证。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0007`；本矩阵未合并运行结果。

### FE-AC-20261205-0008 · 本人资料、显示名与头像编辑/清空

模块：个人设置；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/account/profile`（`account-profile`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；本人已登录；有效与无效头像URL。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：查看身份字段
4. S4：编辑显示名和头像并提交非法值
5. S5：改正并清空头像后保存

预期：

1. E1：用户名/邮箱/角色只读
2. E2：本人可改显示名和头像
3. E3：无效输入阻止写
4. E4：清空发送null
5. E5：成功重读当前身份

源码：[web/src/views/account/ProfilePage.vue](../../../web/src/views/account/ProfilePage.vue)（行97）；[web/src/views/account/ProfilePage.vue](../../../web/src/views/account/ProfilePage.vue)（行42）。

契约文档：[docs/development/workspace-tabs.md](../../../docs/development/workspace-tabs.md)；[docs/adr/0002-account-auth.md](../../../docs/adr/0002-account-auth.md)。

已读测试映射：

- [e2e/design-system-c4-account.spec.ts](../../../e2e/design-system-c4-account.spec.ts) · `design-system-c4-account.spec.ts › profile: real validation, failure preservation, duplicate protection, null clear, themes and viewports`；E2E / PARTIAL_ASSERTIONS；S[4, 5] / E[3, 4, 5] / 角色['ADMIN']；正文行78–153；SHA-256 `8c7088c3e7af9421060fde07e208a5c9868981a8223c733d1fcfe39cb6d5aced`。
  局部已验：E2展示名保存与头像清空；缺合法头像URL。
  范围限制：未断言身份字段只读；头像仅非法及清空，未核对合法头像编辑；EDITOR/VIEWER未在该测试执行。
- [e2e/account-admin-ui.spec.ts](../../../e2e/account-admin-ui.spec.ts) · `account-admin-ui.spec.ts › account profile, admin user lifecycle, reset link and password change`；E2E / PARTIAL_ASSERTIONS；S[] / E[] / 角色['ADMIN']；正文行36–123；SHA-256 `e1a30356d7d2e7269914a29b044eb5de91ec5e94301c403c67b786b87b599912`。
  局部已验：E2仅displayName；E5页面刷新持久化。
  范围限制：显示名持久化重读有断言；头像和身份只读由其他测试或待补。
- [e2e/ui-redesign-states.spec.ts](../../../e2e/ui-redesign-states.spec.ts) · `ui-redesign-states.spec.ts › VIEWER special pages and own profile › profile: own edit allowed, cancel, pending, error and real save retry`；E2E / PARTIAL_ASSERTIONS；S[] / E[5] / 角色['VIEWER']；正文行743–788；SHA-256 `cfaa5a72100618c240c43c246622075d24092b368d191ab1d2b1405799074bb8`。
  范围限制：仅display_name写入并刷新保持；合法头像、null及身份只读未覆盖。

具体未覆盖：

- S3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“查看身份字段”。
- S4 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“编辑显示名和头像并提交非法值”的完整断言。
- S5 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“改正并清空头像后保存”的完整断言。
- E1 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“用户名/邮箱/角色只读”。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“本人可改显示名和头像”。 本项仅已验证这些片段：E2展示名保存与头像清空；缺合法头像URL；E2仅displayName；E5页面刷新持久化。
- E3 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“无效输入阻止写”的完整断言。
- E4 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“清空发送null”的完整断言。
- E5 · EDITOR：已在ADMIN/VIEWER角色核对本项；仍缺EDITOR角色下“成功重读当前身份”的完整断言。 本项仅已验证这些片段：E2仅displayName；E5页面刷新持久化。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0008`；本矩阵未合并运行结果。

### FE-AC-20261205-0009 · 资料草稿、失败保存、取消和退出保护

模块：个人设置；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/account/profile`（`account-profile`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；已打开个人资料编辑；可延迟/失败写入。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：修改资料后取消或退出登录并拒绝丢弃
4. S4：保存失败后重试
5. S5：保存中触发重复提交

预期：

1. E1：拒绝离开保留输入
2. E2：失败可重试
3. E3：忙碌只发一个写入
4. E4：成功关闭且草稿基线清理

源码：[web/src/views/account/ProfilePage.vue](../../../web/src/views/account/ProfilePage.vue)（行97）；[web/src/views/account/ProfilePage.vue](../../../web/src/views/account/ProfilePage.vue)（行42）；[web/src/composables/useDraftGuard.ts](../../../web/src/composables/useDraftGuard.ts)（行1）。

契约文档：[docs/development/workspace-tabs.md](../../../docs/development/workspace-tabs.md)；[docs/adr/0002-account-auth.md](../../../docs/adr/0002-account-auth.md)。

已读测试映射：

- [e2e/ui-redesign-states.spec.ts](../../../e2e/ui-redesign-states.spec.ts) · `ui-redesign-states.spec.ts › VIEWER special pages and own profile › profile: own edit allowed, cancel, pending, error and real save retry`；E2E / PARTIAL_ASSERTIONS；S[4] / E[2] / 角色['VIEWER']；正文行743–788；SHA-256 `cfaa5a72100618c240c43c246622075d24092b368d191ab1d2b1405799074bb8`。
  范围限制：VIEWER取消恢复原值、503保留后重试；未拒绝退出、重复提交/基线清理。
- [e2e/design-system-c4-account.spec.ts](../../../e2e/design-system-c4-account.spec.ts) · `design-system-c4-account.spec.ts › profile: real validation, failure preservation, duplicate protection, null clear, themes and viewports`；E2E / PARTIAL_ASSERTIONS；S[4, 5] / E[2, 3] / 角色['ADMIN']；正文行78–153；SHA-256 `8c7088c3e7af9421060fde07e208a5c9868981a8223c733d1fcfe39cb6d5aced`。
  范围限制：未核对取消/拒绝退出及草稿基线；资料是页面表单，无关闭断言。

具体未覆盖：

- S3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“修改资料后取消或退出登录并拒绝丢弃”。
- S4 · EDITOR：已在ADMIN/VIEWER角色核对本项；仍缺EDITOR角色下“保存失败后重试”的完整断言。
- S5 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“保存中触发重复提交”的完整断言。
- E1 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“拒绝离开保留输入”。
- E2 · EDITOR：已在ADMIN/VIEWER角色核对本项；仍缺EDITOR角色下“失败可重试”的完整断言。
- E3 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“忙碌只发一个写入”的完整断言。
- E4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“成功关闭且草稿基线清理”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0009`；本矩阵未合并运行结果。

### FE-AC-20261205-0010 · 旧密码校验、改密续期和其他设备吊销

模块：个人设置；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/account/security`（`account-security`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；本人账号；隔离第二会话；不能使用部署凭据。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：错误旧密码与不一致新密码提交
4. S4：延迟改密后重试
5. S5：成功改密后触发续期并访问另一会话

预期：

1. E1：失败保留密码
2. E2：成功清空表单并安装可续期当前凭据对
3. E3：其他设备凭据失效

源码：[web/src/views/account/SecurityPage.vue](../../../web/src/views/account/SecurityPage.vue)（行76）；[web/src/stores/auth.ts](../../../web/src/stores/auth.ts)（行1）。

契约文档：[docs/development/workspace-tabs.md](../../../docs/development/workspace-tabs.md)；[docs/adr/0002-account-auth.md](../../../docs/adr/0002-account-auth.md)。

已读测试映射：

- [e2e/functional-closure.spec.ts](../../../e2e/functional-closure.spec.ts) · `functional-closure.spec.ts › F09 password change installs a renewable current pair and revokes another device`；E2E / PARTIAL_ASSERTIONS；S[5] / E[2, 3] / 角色['EDITOR']；正文行216–272；SHA-256 `25345d1f53258fde3212cf5dad5aa603b05ebfdfd9d6b09f1c0f6c711e3cac60`。
  范围限制：缺错误旧密码、不一致密码、失败保留及延迟重试；ADMIN/VIEWER凭据续期未在此用例覆盖。
- [e2e/ui-redesign-auxiliary.spec.ts](../../../e2e/ui-redesign-auxiliary.spec.ts) · `ui-redesign-auxiliary.spec.ts › security pending failure retains passwords and successful response clears them`；E2E / PARTIAL_ASSERTIONS；S[4] / E[1] / 角色['ADMIN']；正文行165–200；SHA-256 `5c3299f709c9d6a9c996bddae4b7a080b508c21406bdd6e11d0293c66ca25cf0`。
  局部已验：E；2；仅；成；功；清；空；表；单；；；注；入；的；是；旧；凭；据；对；，；不；证；明；续；期；安；装。
  范围限制：ADMIN注入503→重试，密码保留/清空；成功为既有pair夹具，不能代表真实改密/新凭据续期/其他设备吊销。

具体未覆盖：

- S3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“错误旧密码与不一致新密码提交”。
- S4 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“延迟改密后重试”的完整断言。
- S5 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“成功改密后触发续期并访问另一会话”的完整断言。
- E1 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“失败保留密码”的完整断言。
- E2 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“成功清空表单并安装可续期当前凭据对”的完整断言。
- E3 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“其他设备凭据失效”的完整断言。

限制：本执行者未运行E2E/业务单测；候选不等于PASS；浏览器会话模式另测Cookie轮转；不能只检查成功提示。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0010`；本矩阵未合并运行结果。

### FE-AC-20261205-0011 · 多标签开关、隐藏草稿与忙碌阻断

模块：个人设置；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/account/preferences`（`account-preferences`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；多标签默认开启；有隐藏的脏资产表单和进行中写入。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：打开界面偏好
4. S4：关闭多标签并取消确认
5. S5：等待写入结束后确认关闭再开启

预期：

1. E1：所有角色可访问
2. E2：取消保留草稿
3. E3：忙碌禁止销毁
4. E4：只改变既有四页缓存策略

源码：[web/src/views/account/PreferencesPage.vue](../../../web/src/views/account/PreferencesPage.vue)（行1）；[web/src/layout/workspace/useWorkspace.ts](../../../web/src/layout/workspace/useWorkspace.ts)（行1）。

契约文档：[docs/development/workspace-tabs.md](../../../docs/development/workspace-tabs.md)；[docs/adr/0002-account-auth.md](../../../docs/adr/0002-account-auth.md)。

已读测试映射：

- [e2e/workspace-tabs.spec.ts](../../../e2e/workspace-tabs.spec.ts) · `workspace-tabs.spec.ts › disabling tabs confirms a hidden dirty form and cancellation preserves the draft @workspace`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[2] / 角色['ADMIN']；正文行112–135；SHA-256 `bd5ec0021cdab4e540ccc14ee3574004a73fb4a9542b647af944d74ddbcdfae1`。
  范围限制：只有关闭取消/确认，缺忙碌关闭、重开及四页缓存策略全范围。
- [e2e/workspace-tabs.spec.ts](../../../e2e/workspace-tabs.spec.ts) · `workspace-tabs.spec.ts › viewer workspace › personal preferences are available without system administration privileges @workspace`；E2E / PARTIAL_ASSERTIONS；S[3] / E[1] / 角色['VIEWER']；正文行223–229；SHA-256 `bd5ec0021cdab4e540ccc14ee3574004a73fb4a9542b647af944d74ddbcdfae1`。
  范围限制：仅VIEWER进入偏好，未操作关闭/开启；EDITOR未覆盖。

具体未覆盖：

- S3 · EDITOR：已在ADMIN/VIEWER角色核对本项；仍缺EDITOR角色下“打开界面偏好”的完整断言。
- S4 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“关闭多标签并取消确认”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“等待写入结束后确认关闭再开启”。
- E1 · ADMIN/EDITOR：已在VIEWER角色核对本项；仍缺ADMIN/EDITOR角色下“所有角色可访问”的完整断言。
- E2 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“取消保留草稿”的完整断言。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“忙碌禁止销毁”。
- E4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“只改变既有四页缓存策略”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0011`；本矩阵未合并运行结果。

### FE-AC-20261205-0012 · 舒适/紧凑密度和个人默认容量

模块：个人设置；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/account/preferences`（`account-preferences`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；可用与不可用localStorage各一环境；合法URL size与列表偏好。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：切换舒适/紧凑
4. S4：设置默认容量10/20/50/100后打开列表
5. S5：刷新并比较URL/列表/默认值优先级

预期：

1. E1：密度即时且持久化
2. E2：初始紧凑/20
3. E3：合法URL容量优先于列表偏好再优于个人默认
4. E4：存储不可用仍内存可用

源码：[web/src/views/account/PreferencesPage.vue](../../../web/src/views/account/PreferencesPage.vue)（行1）；[web/src/stores/ui.ts](../../../web/src/stores/ui.ts)（行1）；[web/src/composables/useListPageSize.ts](../../../web/src/composables/useListPageSize.ts)（行1）。

契约文档：[docs/development/workspace-tabs.md](../../../docs/development/workspace-tabs.md)；[docs/adr/0002-account-auth.md](../../../docs/adr/0002-account-auth.md)。

已读测试映射：

- [e2e/workspace-tabs.spec.ts](../../../e2e/workspace-tabs.spec.ts) · `workspace-tabs.spec.ts › preferences apply density and theme and remain usable at desktop sizes @workspace`；E2E / PARTIAL_ASSERTIONS；S[3] / E[1] / 角色['ADMIN']；正文行66–110；SHA-256 `bd5ec0021cdab4e540ccc14ee3574004a73fb4a9542b647af944d74ddbcdfae1`。
  范围限制：comfortable切换并刷新验证；缺默认compact/20、容量URL优先级及禁用存储。

具体未覆盖：

- S3 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“切换舒适/紧凑”的完整断言。
- S4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“设置默认容量10/20/50/100后打开列表”。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“刷新并比较URL/列表/默认值优先级”。
- E1 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“密度即时且持久化”的完整断言。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“初始紧凑/20”。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“合法URL容量优先于列表偏好再优于个人默认”。
- E4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“存储不可用仍内存可用”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS；图谱/样例有专用范围；不承诺各表相同容量。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0012`；本矩阵未合并运行结果。

### FE-AC-20261205-0013 · 明暗主题、中文/英文即时切换与刷新

模块：个人设置；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/account/preferences`（`account-preferences`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；有双语与缺英文标签资源；有效及无效旧偏好。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：切明暗及中英文
4. S4：检查页头、菜单、面包屑、document.title、表单和SVG
5. S5：刷新页面

预期：

1. E1：初始浅色
2. E2：已存light/dark保持
3. E3：领域缺译明确标注
4. E4：机器名、IRI和对象ID不随语言变化

源码：[web/src/views/account/PreferencesPage.vue](../../../web/src/views/account/PreferencesPage.vue)（行1）；[web/src/stores/ui.ts](../../../web/src/stores/ui.ts)（行1）；[web/src/stores/locale.ts](../../../web/src/stores/locale.ts)（行1）；[web/src/i18n/index.ts](../../../web/src/i18n/index.ts)（行1）。

契约文档：[docs/development/workspace-tabs.md](../../../docs/development/workspace-tabs.md)；[docs/adr/0002-account-auth.md](../../../docs/adr/0002-account-auth.md)。

已读测试映射：

- [e2e/workspace-tabs.spec.ts](../../../e2e/workspace-tabs.spec.ts) · `workspace-tabs.spec.ts › preferences apply density and theme and remain usable at desktop sizes @workspace`；E2E / PARTIAL_ASSERTIONS；S[3, 5] / E[] / 角色['ADMIN']；正文行66–110；SHA-256 `bd5ec0021cdab4e540ccc14ee3574004a73fb4a9542b647af944d74ddbcdfae1`。
  局部已验：S4仅html主题与偏好文案。
  范围限制：dark/en-US及持久化；E2需light一起核对，未覆盖缺译、机器名/IRI/SVG。
- [e2e/navigation-migration.spec.ts](../../../e2e/navigation-migration.spec.ts) · `navigation-migration.spec.ts › test_default_light_and_both_saved_theme_preferences_survive_reload @navigation @real-api`；E2E / PARTIAL_ASSERTIONS；S[5] / E[1, 2] / 角色['ADMIN']；正文行541–558；SHA-256 `ada2e511d8ebba2e0f0562ab3516a6edd39c80df3a5c9a906bff2cf12add6415`。
  范围限制：实际清默认及两种存储值刷新；缺语言缺译、原始身份及其他角色。
- [e2e/navigation-migration.spec.ts](../../../e2e/navigation-migration.spec.ts) · `navigation-migration.spec.ts › test_language_synchronizes_heading_menu_breadcrumb_search_and_document_title @navigation @real-api`；E2E / PARTIAL_ASSERTIONS；S[5] / E[] / 角色['ADMIN']；正文行428–455；SHA-256 `ada2e511d8ebba2e0f0562ab3516a6edd39c80df3a5c9a906bff2cf12add6415`。
  局部已验：S3仅语言，S4页头/菜单/面包屑/title。
  范围限制：中英即时同步与刷新持久；缺SVG/表单及缺译与机器身份。
- [e2e/frozen-evidence-labels.spec.ts](../../../e2e/frozen-evidence-labels.spec.ts) · `frozen-evidence-labels.spec.ts › detail and evidence show frozen labels, preserve raw fact links and recover catalog failures`；E2E / PARTIAL_ASSERTIONS；S[] / E[3] / 角色['ADMIN']；正文行60–118；SHA-256 `3229b8166235858465df3896c90542155658f0b0ec1344710eb6ea1ca529457a`。
  范围限制：受控真实冻结catalog失败显示原predicate+未翻译；缺机器名/ID全量及SVG。

具体未覆盖：

- S3 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“切明暗及中英文”的完整断言。 本项仅已验证这些片段：S3仅语言，S4页头/菜单/面包屑/title。
- S4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“检查页头、菜单、面包屑、document.title、表单和SVG”。 本项仅已验证这些片段：S4仅html主题与偏好文案；S3仅语言，S4页头/菜单/面包屑/title。
- S5 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“刷新页面”的完整断言。
- E1 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“初始浅色”的完整断言。
- E2 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“已存light/dark保持”的完整断言。
- E3 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“领域缺译明确标注”的完整断言。
- E4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“机器名、IRI和对象ID不随语言变化”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS；所有页面视觉矩阵另列；键存在不证明全部翻译质量。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0013`；本矩阵未合并运行结果。

### FE-AC-20261205-0014 · 工作台全库数量、loading/error/零值与重试

模块：工作台；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/`（`dashboard`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；隔离空库与超过列表上限的数据；可控摘要失败。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：打开工作台
4. S4：延迟/失败摘要后重试
5. S5：切到真实空数据

预期：

1. E1：全库统计不由当前页推算
2. E2：error不显示健康零值
3. E3：真实零值提供下一步

源码：[web/src/views/dashboard/DashboardPage.vue](../../../web/src/views/dashboard/DashboardPage.vue)（行1）；[web/src/views/dashboard/components/CurrentResult.vue](../../../web/src/views/dashboard/components/CurrentResult.vue)（行1）。

契约文档：[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)；[docs/development/usability-recovery-2026-12-03.md](../../../docs/development/usability-recovery-2026-12-03.md)。

已读测试映射：

- [e2e/ui-redesign-auxiliary.spec.ts](../../../e2e/ui-redesign-auxiliary.spec.ts) · `ui-redesign-auxiliary.spec.ts › dashboard loading failure recovery and zero assets retain a clear next step`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[] / 角色['ADMIN']；正文行140–163；SHA-256 `5c3299f709c9d6a9c996bddae4b7a080b508c21406bdd6e11d0293c66ca25cf0`。
  局部已验：S5/E3零统计夹具下显示设计器href；不是空数据库实际汇总；E2失败有重试；没有明确断言错误时健康0值不可见。
  范围限制：ADMIN延迟loading、失败重试恢复6流水线；0计数是注入响应而非真实空库，仅下一步入口断言。
- [e2e/m3-browser-flow.spec.ts](../../../e2e/m3-browser-flow.spec.ts) · `m3-browser-flow.spec.ts › M3 browser flow, failure protection and responsive route smoke`；E2E / PARTIAL_ASSERTIONS；S[] / E[1] / 角色['EDITOR']；正文行414–423；SHA-256 `8ab21df28b126e0667b06085a863ba603976d8f91b711ceb28d2b5a76fc98b39`。
  范围限制：UI计数逐一等于dashboard/stats；未注入loading/error/empty及ADMIN/VIEWER。

具体未覆盖：

- S3 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“打开工作台”的完整断言。
- S4 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“延迟/失败摘要后重试”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“切到真实空数据”。 本项仅已验证这些片段：S5/E3零统计夹具下显示设计器href；不是空数据库实际汇总。
- E1 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“全库统计不由当前页推算”的完整断言。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“error不显示健康零值”。 本项仅已验证这些片段：E2失败有重试；没有明确断言错误时健康0值不可见。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“真实零值提供下一步”。 本项仅已验证这些片段：S5/E3零统计夹具下显示设计器href；不是空数据库实际汇总。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0014`；本矩阵未合并运行结果。

### FE-AC-20261205-0015 · 流水线及七类资产入口跳转

模块：工作台；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/`（`dashboard`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；各资产已有数据及零计数。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：逐个点击建模/接入/映射/运行/图谱/治理入口
4. S4：逐个打开实体、关系、域、本体、数据源、映射、运行摘要
5. S5：浏览器返回

预期：

1. E1：每一目标为真实路由，零计数仍有可用入口
2. E2：角色写入限制保持

源码：[web/src/views/dashboard/DashboardPage.vue](../../../web/src/views/dashboard/DashboardPage.vue)（行1）。

契约文档：[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)；[docs/development/usability-recovery-2026-12-03.md](../../../docs/development/usability-recovery-2026-12-03.md)。

已读测试映射：

- [e2e/ai-evidence-ux.spec.ts](../../../e2e/ai-evidence-ux.spec.ts) · `ai-evidence-ux.spec.ts › VIEWER dashboard asset navigation › all seven asset links open their lists with real and controlled zero counts`；E2E / PARTIAL_ASSERTIONS；S[4] / E[] / 角色['VIEWER']；正文行31–94；SHA-256 `5767c3f07a0ce937b3d10b67f0d0e06e404193ffd4394a7f58a50ccae93d7e76`。
  范围限制：七资产真实与零值导航；缺六流水线逐跳及角色写边界。

具体未覆盖：

- S3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“逐个点击建模/接入/映射/运行/图谱/治理入口”。
- S4 · ADMIN/EDITOR：已在VIEWER角色核对本项；仍缺ADMIN/EDITOR角色下“逐个打开实体、关系、域、本体、数据源、映射、运行摘要”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“浏览器返回”。
- E1 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“每一目标为真实路由，零计数仍有可用入口”。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“角色写入限制保持”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0015`；本矩阵未合并运行结果。

### FE-AC-20261205-0016 · 继续工作草稿入口、筛选与历史恢复

模块：工作台；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/`（`dashboard`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；各资源有草稿/发布版本；存在本体与域草稿。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：打开继续工作条目
4. S4：进入本体或域并检查status筛选
5. S5：刷新及前进后退

预期：

1. E1：返回真实对象和工作修订
2. E2：草稿状态被目标页消费
3. E3：缺更新时间显示未记录

源码：[web/src/views/dashboard/DashboardPage.vue](../../../web/src/views/dashboard/DashboardPage.vue)（行1）；[web/src/views/dashboard/components/DraftWork.vue](../../../web/src/views/dashboard/components/DraftWork.vue)（行1）。

契约文档：[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)；[docs/development/usability-recovery-2026-12-03.md](../../../docs/development/usability-recovery-2026-12-03.md)。

已读测试映射：

- [e2e/functional-closure.spec.ts](../../../e2e/functional-closure.spec.ts) · `functional-closure.spec.ts › F12 dashboard draft entries filter ontology and domain destinations, including refresh and history`；E2E / PARTIAL_ASSERTIONS；S[3, 4, 5] / E[2] / 角色['ADMIN']；正文行274–323；SHA-256 `25345d1f53258fde3212cf5dad5aa603b05ebfdfd9d6b09f1c0f6c711e3cac60`。
  局部已验：E1只检查草稿对象与发布对象过滤，未断言工作修订。
  范围限制：缺工作修订/对象详情和无更新时间文案；EDITOR/VIEWER未执行。

具体未覆盖：

- S3 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“打开继续工作条目”的完整断言。
- S4 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“进入本体或域并检查status筛选”的完整断言。
- S5 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“刷新及前进后退”的完整断言。
- E1 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“返回真实对象和工作修订”。 本项仅已验证这些片段：E1只检查草稿对象与发布对象过滤，未断言工作修订。
- E2 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“草稿状态被目标页消费”的完整断言。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“缺更新时间显示未记录”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0016`；本矩阵未合并运行结果。

### FE-AC-20261205-0017 · 当前结果、冻结版本链与独立读取失败

模块：工作台；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/`（`dashboard`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；历史成功结果及当前指针；冻结链可故障注入。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：打开当前结果和最近运行
4. S4：独立失败当前结果详情读取并重试
5. S5：跳图谱/运行/本体冻结版本

预期：

1. E1：当前指针与冻结运行版本一致
2. E2：失败不抹去独立全库计数
3. E3：缺链显式不可用

源码：[web/src/views/dashboard/DashboardPage.vue](../../../web/src/views/dashboard/DashboardPage.vue)（行1）；[web/src/views/dashboard/components/CurrentResult.vue](../../../web/src/views/dashboard/components/CurrentResult.vue)（行1）；[web/src/views/dashboard/components/RecentRuns.vue](../../../web/src/views/dashboard/components/RecentRuns.vue)（行1）。

契约文档：[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)；[docs/development/usability-recovery-2026-12-03.md](../../../docs/development/usability-recovery-2026-12-03.md)。

已读测试映射：

- [e2e/workbench-dashboard.spec.ts](../../../e2e/workbench-dashboard.spec.ts) · `workbench-dashboard.spec.ts › failed current result metadata has an independent retry and retains global counts @workbench @real-api`；E2E / PARTIAL_ASSERTIONS；S[4] / E[2] / 角色['ADMIN']；正文行56–73；SHA-256 `2df652c32dd518eae421cbbb822561fe231d7c3a389d966fa3106ef194956162`。
  范围限制：详情失败保持七全库计数且独立重试；缺完整冻结链及缺链状态。
- [e2e/workbench-dashboard.spec.ts](../../../e2e/workbench-dashboard.spec.ts) · `workbench-dashboard.spec.ts › workbench keeps the current result, frozen run and useful destinations together @workbench @real-api`；E2E / PARTIAL_ASSERTIONS；S[] / E[] / 角色['ADMIN']；正文行11–54；SHA-256 `2df652c32dd518eae421cbbb822561fe231d7c3a389d966fa3106ef194956162`。
  范围限制：current graph和run链接明确；未onto冻结版及缺链状态。

具体未覆盖：

- S3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“打开当前结果和最近运行”。
- S4 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“独立失败当前结果详情读取并重试”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“跳图谱/运行/本体冻结版本”。
- E1 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“当前指针与冻结运行版本一致”。
- E2 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“失败不抹去独立全库计数”的完整断言。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“缺链显式不可用”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0017`；本矩阵未合并运行结果。

### FE-AC-20261205-0018 · 模块菜单展开、折叠、三级导航与隐藏入口归属

模块：导航、工作区与通用交互；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`应用布局/跨页面`（`None`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；展开、折叠侧栏及375px环境；菜单外详情/工具。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：展开各模块和资产配置子组
4. S4：折叠后从浮层导航
5. S5：由详情/工具检查激活菜单与返回入口

预期：

1. E1：组只展开，叶子进入路由
2. E2：隐藏工具归所属模块
3. E3：系统模块仅ADMIN可见
4. E4：全部菜单叶子可达

源码：[web/src/layout/AdminLayout.vue](../../../web/src/layout/AdminLayout.vue)（行1）；[web/src/layout/navigation/menuConfig.ts](../../../web/src/layout/navigation/menuConfig.ts)（行1）；[web/src/layout/components/AppSider.vue](../../../web/src/layout/components/AppSider.vue)（行1）；[web/src/layout/components/ModuleNavigation.vue](../../../web/src/layout/components/ModuleNavigation.vue)（行1）。

契约文档：[docs/development/workspace-tabs.md](../../../docs/development/workspace-tabs.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)；[docs/development/frontend-detail-audit-2026-12-05.md](../../../docs/development/frontend-detail-audit-2026-12-05.md)。

已读测试映射：

- [e2e/navigation-migration.spec.ts](../../../e2e/navigation-migration.spec.ts) · `navigation-migration.spec.ts › test_expandable_navigation_selection_and_hidden_tools @navigation @real-api`；E2E / PARTIAL_ASSERTIONS；S[] / E[] / 角色['ADMIN']；正文行143–184；SHA-256 `ada2e511d8ebba2e0f0562ab3516a6edd39c80df3a5c9a906bff2cf12add6415`。
  局部已验：S3三层部分；E2AI/预览不在数据源菜单。
  范围限制：核对九顶层组、词典/模板/知识库与隐藏工具；未逐一进入26叶子或断言全部组不导航。
- [e2e/navigation-migration.spec.ts](../../../e2e/navigation-migration.spec.ts) · `navigation-migration.spec.ts › test_375_drawer_expands_three_levels_closes_on_destination_and_backdrop @navigation @real-api`；E2E / PARTIAL_ASSERTIONS；S[4] / E[] / 角色['ADMIN']；正文行560–591；SHA-256 `ada2e511d8ebba2e0f0562ab3516a6edd39c80df3a5c9a906bff2cf12add6415`。
  范围限制：375抽屉三层、目的地/背板/Escape关闭；缺所有组和叶子。
- [e2e/navigation-migration.spec.ts](../../../e2e/navigation-migration.spec.ts) · `navigation-migration.spec.ts › test_object_breadcrumbs_use_loaded_identity_and_link_to_owner @navigation @real-api`；E2E / PARTIAL_ASSERTIONS；S[5] / E[2] / 角色['ADMIN']；正文行186–267；SHA-256 `ada2e511d8ebba2e0f0562ab3516a6edd39c80df3a5c9a906bff2cf12add6415`。
  范围限制：实体/关系/图实体、知识资料/搜索的所属菜单已断言；其余角色未全遍历。
- [e2e/navigation-migration.spec.ts](../../../e2e/navigation-migration.spec.ts) · `navigation-migration.spec.ts › EDITOR navigation permissions › test_editor_rejects_system_users_url_and_search @navigation @real-api`；E2E / PARTIAL_ASSERTIONS；S[] / E[3] / 角色['EDITOR']；正文行294–325；SHA-256 `ada2e511d8ebba2e0f0562ab3516a6edd39c80df3a5c9a906bff2cf12add6415`。
  范围限制：角色化body覆盖系统菜单不可见；其他叶子仍缺。
- [e2e/navigation-migration.spec.ts](../../../e2e/navigation-migration.spec.ts) · `navigation-migration.spec.ts › VIEWER navigation permissions › test_viewer_rejects_system_users_url_and_search @navigation @real-api`；E2E / PARTIAL_ASSERTIONS；S[] / E[3] / 角色['VIEWER']；正文行294–325；SHA-256 `ada2e511d8ebba2e0f0562ab3516a6edd39c80df3a5c9a906bff2cf12add6415`。
  范围限制：角色化body覆盖系统菜单不可见；其他叶子仍缺。

具体未覆盖：

- S3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“展开各模块和资产配置子组”。 本项仅已验证这些片段：S3三层部分。
- S4 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“折叠后从浮层导航”的完整断言。
- S5 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“由详情/工具检查激活菜单与返回入口”的完整断言。
- E1 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“组只展开，叶子进入路由”。
- E2 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“隐藏工具归所属模块”的完整断言。 本项仅已验证这些片段：E2AI/预览不在数据源菜单。
- E3 · ADMIN：已在EDITOR/VIEWER角色核对本项；仍缺ADMIN角色下“系统模块仅ADMIN可见”的完整断言。
- E4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“全部菜单叶子可达”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0018`；本矩阵未合并运行结果。

### FE-AC-20261205-0019 · 全局页面搜索、别名、Ctrl/⌘K和键盘

模块：导航、工作区与通用交互；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`应用布局/跨页面`（`None`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；无弹窗与已打开编辑弹窗两环境；非ADMIN账号。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：Ctrl/⌘K打开搜索
4. S4：输入菜单/工具/账户及旧别名
5. S5：方向键Enter选择与Escape关闭

预期：

1. E1：只展示允许路由
2. E2：对象无ID搜索返回安全列表
3. E3：知识检索保持明确意图
4. E4：编辑弹窗时快捷键不抢焦点

源码：[web/src/layout/AdminLayout.vue](../../../web/src/layout/AdminLayout.vue)（行1）；[web/src/layout/components/QuickSearch.vue](../../../web/src/layout/components/QuickSearch.vue)（行1）；[web/src/layout/navigation/searchIndex.ts](../../../web/src/layout/navigation/searchIndex.ts)（行1）。

契约文档：[docs/development/workspace-tabs.md](../../../docs/development/workspace-tabs.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)；[docs/development/frontend-detail-audit-2026-12-05.md](../../../docs/development/frontend-detail-audit-2026-12-05.md)。

已读测试映射：

- [e2e/navigation-migration.spec.ts](../../../e2e/navigation-migration.spec.ts) · `navigation-migration.spec.ts › test_command_palette_tools_accounts_aliases_and_keyboard_navigation @navigation @real-api`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[] / 角色['ADMIN']；正文行330–400；SHA-256 `ada2e511d8ebba2e0f0562ab3516a6edd39c80df3a5c9a906bff2cf12add6415`。
  局部已验：S5Arrow+Enter已读，Escape见语言切换测试。
  范围限制：Enter/Arrow上下及旧别名有断言；本测试无Escape与编辑弹窗快捷键；其余角色另列。
- [e2e/navigation-migration.spec.ts](../../../e2e/navigation-migration.spec.ts) · `navigation-migration.spec.ts › EDITOR navigation permissions › test_editor_rejects_system_users_url_and_search @navigation @real-api`；E2E / PARTIAL_ASSERTIONS；S[] / E[1] / 角色['EDITOR']；正文行294–325；SHA-256 `ada2e511d8ebba2e0f0562ab3516a6edd39c80df3a5c9a906bff2cf12add6415`。
  范围限制：所有四系统入口未过滤/名称/本地化查询都不可见；缺编辑弹窗快捷键与其他搜索分支。
- [e2e/navigation-migration.spec.ts](../../../e2e/navigation-migration.spec.ts) · `navigation-migration.spec.ts › EDITOR navigation permissions › test_editor_can_search_tools_and_own_account @navigation @real-api`；E2E / PARTIAL_ASSERTIONS；S[3] / E[] / 角色['EDITOR']；正文行272–292；SHA-256 `ada2e511d8ebba2e0f0562ab3516a6edd39c80df3a5c9a906bff2cf12add6415`。
  范围限制：可检索工具及本人账户；旧别名/Arrow/Escape/弹窗焦点未覆盖。
- [e2e/navigation-migration.spec.ts](../../../e2e/navigation-migration.spec.ts) · `navigation-migration.spec.ts › VIEWER navigation permissions › test_viewer_rejects_system_users_url_and_search @navigation @real-api`；E2E / PARTIAL_ASSERTIONS；S[] / E[1] / 角色['VIEWER']；正文行294–325；SHA-256 `ada2e511d8ebba2e0f0562ab3516a6edd39c80df3a5c9a906bff2cf12add6415`。
  范围限制：所有四系统入口未过滤/名称/本地化查询都不可见；缺编辑弹窗快捷键与其他搜索分支。
- [e2e/navigation-migration.spec.ts](../../../e2e/navigation-migration.spec.ts) · `navigation-migration.spec.ts › VIEWER navigation permissions › test_viewer_can_search_tools_and_own_account @navigation @real-api`；E2E / PARTIAL_ASSERTIONS；S[3] / E[] / 角色['VIEWER']；正文行272–292；SHA-256 `ada2e511d8ebba2e0f0562ab3516a6edd39c80df3a5c9a906bff2cf12add6415`。
  范围限制：可检索工具及本人账户；旧别名/Arrow/Escape/弹窗焦点未覆盖。
- [e2e/navigation-migration.spec.ts](../../../e2e/navigation-migration.spec.ts) · `navigation-migration.spec.ts › test_detail_search_entries_resolve_to_safe_owner_lists @navigation @real-api`；E2E / PARTIAL_ASSERTIONS；S[] / E[2, 3] / 角色['ADMIN']；正文行402–426；SHA-256 `ada2e511d8ebba2e0f0562ab3516a6edd39c80df3a5c9a906bff2cf12add6415`。
  范围限制：五详情搜索安全owner列表含intent=search；缺角色全范围。

具体未覆盖：

- S4 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“输入菜单/工具/账户及旧别名”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“方向键Enter选择与Escape关闭”。 本项仅已验证这些片段：S5Arrow+Enter已读，Escape见语言切换测试。
- E1 · ADMIN：已在EDITOR/VIEWER角色核对本项；仍缺ADMIN角色下“只展示允许路由”的完整断言。
- E2 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“对象无ID搜索返回安全列表”的完整断言。
- E3 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“知识检索保持明确意图”的完整断言。
- E4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“编辑弹窗时快捷键不抢焦点”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0019`；本矩阵未合并运行结果。

### FE-AC-20261205-0020 · 深链接、面包屑、query/hash及编码IRI

模块：导航、工作区与通用交互；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`应用布局/跨页面`（`None`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；实体、关系、图IRI详情及工具链接带全部筛选参数。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：直接打开深链接并刷新
4. S4：通过面包屑返回
5. S5：浏览器前进/后退和语言切换

预期：

1. E1：路由/对象身份稳定
2. E2：编码IRI与合法query/hash保留
3. E3：标签、菜单、页头、面包屑和标题同步

源码：[web/src/layout/AdminLayout.vue](../../../web/src/layout/AdminLayout.vue)（行1）；[web/src/layout/navigation/routeIdentity.ts](../../../web/src/layout/navigation/routeIdentity.ts)（行1）；[web/src/layout/navigation/usePageIdentity.ts](../../../web/src/layout/navigation/usePageIdentity.ts)（行1）。

契约文档：[docs/development/workspace-tabs.md](../../../docs/development/workspace-tabs.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)；[docs/development/frontend-detail-audit-2026-12-05.md](../../../docs/development/frontend-detail-audit-2026-12-05.md)。

已读测试映射：

- [e2e/navigation-migration.spec.ts](../../../e2e/navigation-migration.spec.ts) · `navigation-migration.spec.ts › test_legacy_deep_links_keep_query_hash_iri_reload_back_and_forward @navigation @real-api`；E2E / PARTIAL_ASSERTIONS；S[3] / E[1, 2] / 角色['ADMIN']；正文行486–539；SHA-256 `ada2e511d8ebba2e0f0562ab3516a6edd39c80df3a5c9a906bff2cf12add6415`。
  局部已验：S5只前后退，语言在另用例。
  范围限制：query/hash/编码IRI刷新前后退完整；缺其他角色及标签/标题联动。
- [e2e/navigation-migration.spec.ts](../../../e2e/navigation-migration.spec.ts) · `navigation-migration.spec.ts › test_object_breadcrumbs_use_loaded_identity_and_link_to_owner @navigation @real-api`；E2E / PARTIAL_ASSERTIONS；S[4] / E[] / 角色['ADMIN']；正文行186–267；SHA-256 `ada2e511d8ebba2e0f0562ab3516a6edd39c80df3a5c9a906bff2cf12add6415`。
  范围限制：对象标签/IRI/owner及知识doc层级有断言；不含工作区标签和文档标题全联动。
- [e2e/navigation-migration.spec.ts](../../../e2e/navigation-migration.spec.ts) · `navigation-migration.spec.ts › test_language_synchronizes_heading_menu_breadcrumb_search_and_document_title @navigation @real-api`；E2E / PARTIAL_ASSERTIONS；S[] / E[] / 角色['ADMIN']；正文行428–455；SHA-256 `ada2e511d8ebba2e0f0562ab3516a6edd39c80df3a5c9a906bff2cf12add6415`。
  范围限制：页头/菜单/面包屑/搜索/document.title同步；无工作区标签同步，不能计E3全部。

具体未覆盖：

- S3 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“直接打开深链接并刷新”的完整断言。
- S4 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“通过面包屑返回”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“浏览器前进/后退和语言切换”。 本项仅已验证这些片段：S5只前后退，语言在另用例。
- E1 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“路由/对象身份稳定”的完整断言。
- E2 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“编码IRI与合法query/hash保留”的完整断言。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“标签、菜单、页头、面包屑和标题同步”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0020`；本矩阵未合并运行结果。

### FE-AC-20261205-0021 · 工作页面身份合并、12页上限与固定工作台

模块：导航、工作区与通用交互；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`应用布局/跨页面`（`None`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；多标签开启；同一/不同资产对象和非缓存工作台。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：打开不同详情和同对象不同筛选
4. S4：打开至12页再尝试新增
5. S5：切换及尝试关闭工作台

预期：

1. E1：同对象合并、不同保留对象分离
2. E2：非缓存工作台按页面合并
3. E3：上限明确提示
4. E4：工作台不可关闭

源码：[web/src/layout/AdminLayout.vue](../../../web/src/layout/AdminLayout.vue)（行1）；[web/src/layout/workspace/useWorkspace.ts](../../../web/src/layout/workspace/useWorkspace.ts)（行1）；[web/src/layout/workspace/workspaceModel.ts](../../../web/src/layout/workspace/workspaceModel.ts)（行1）；[web/src/layout/workspace/WorkspaceTabs.vue](../../../web/src/layout/workspace/WorkspaceTabs.vue)（行1）。

契约文档：[docs/development/workspace-tabs.md](../../../docs/development/workspace-tabs.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)；[docs/development/frontend-detail-audit-2026-12-05.md](../../../docs/development/frontend-detail-audit-2026-12-05.md)。

已读测试映射：

- [web/src/layout/workspace/**tests**/workspace.test.mjs](../../../web/src/layout/workspace/__tests__/workspace.test.mjs) · `tab identity separates objects but merges filters and page numbers`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[3] / E[1, 2] / 角色['EDITOR']；正文行126–142；SHA-256 `f20194e287da6b9ae6401deb5d2608788da22664fd14f112949a55afa9b99288`。
  范围限制：挂载真实workspace，映射工作页不同mapping ID合并；未点击固定工作台关闭
- [web/src/layout/workspace/**tests**/workspace.test.mjs](../../../web/src/layout/workspace/__tests__/workspace.test.mjs) · `bounded open tabs never silently evict dirty pages`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[4] / E[3] / 角色['EDITOR']；正文行235–245；SHA-256 `f20194e287da6b9ae6401deb5d2608788da22664fd14f112949a55afa9b99288`。

具体未覆盖：

- S3 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“打开不同详情和同对象不同筛选”的完整断言。
- S4 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“打开至12页再尝试新增”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“切换及尝试关闭工作台”。
- E1 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“同对象合并、不同保留对象分离”的完整断言。
- E2 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“非缓存工作台按页面合并”的完整断言。
- E3 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“上限明确提示”的完整断言。
- E4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“工作台不可关闭”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0021`；本矩阵未合并运行结果。

### FE-AC-20261205-0022 · 四资产页缓存草稿、停用浮层与回访新鲜度

模块：导航、工作区与通用交互；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR。

入口：`应用布局/跨页面`（`None`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；实体/关系列表和详情均有打开的编辑器；后台数据变化。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：在两个详情分别输入草稿
4. S4：切换到其他标签再返回
5. S5：关闭编辑器后回访和刷新

预期：

1. E1：草稿互相隔离，停用浮层隐藏
2. E2：回访不覆盖打开的编辑器
3. E3：无编辑/忙碌才重读
4. E4：普通页面不保留实例

源码：[web/src/layout/AdminLayout.vue](../../../web/src/layout/AdminLayout.vue)（行1）；[web/src/layout/workspace/WorkspacePage.vue](../../../web/src/layout/workspace/WorkspacePage.vue)（行1）；[web/src/composables/pageLifetime.ts](../../../web/src/composables/pageLifetime.ts)（行1）。

契约文档：[docs/development/workspace-tabs.md](../../../docs/development/workspace-tabs.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)；[docs/development/frontend-detail-audit-2026-12-05.md](../../../docs/development/frontend-detail-audit-2026-12-05.md)。

已读测试映射：

- [e2e/workspace-tabs.spec.ts](../../../e2e/workspace-tabs.spec.ts) · `workspace-tabs.spec.ts › retained object drafts stay isolated, hide overlays and survive tab switching @workspace`；E2E / PARTIAL_ASSERTIONS；S[4] / E[] / 角色['ADMIN']；正文行10–64；SHA-256 `bd5ec0021cdab4e540ccc14ee3574004a73fb4a9542b647af944d74ddbcdfae1`。
  局部已验：E1验证Alpha浮层停用隐藏与再激活草稿；非两份草稿；E2Alpha重访保留。
  范围限制：只entity detail的Alpha草稿，Beta未编辑；缺四资产页、双草稿隔离、无编辑重读及普通页释放。

具体未覆盖：

- S3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“在两个详情分别输入草稿”。
- S4 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“切换到其他标签再返回”的完整断言。
- S5 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“关闭编辑器后回访和刷新”。
- E1 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“草稿互相隔离，停用浮层隐藏”。 本项仅已验证这些片段：E1验证Alpha浮层停用隐藏与再激活草稿；非两份草稿。
- E2 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“回访不覆盖打开的编辑器”。 本项仅已验证这些片段：E2Alpha重访保留。
- E3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“无编辑/忙碌才重读”。
- E4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“普通页面不保留实例”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0022`；本矩阵未合并运行结果。

### FE-AC-20261205-0023 · 关闭当前/其他/已保存页面和刷新当前

模块：导航、工作区与通用交互；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR。

入口：`应用布局/跨页面`（`None`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；可用关闭操作菜单；多个脏/净页面。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：逐项触发关闭当前/其他/已保存和刷新
4. S4：取消脏草稿确认
5. S5：确认后在导航失败及草稿再次变化时观察

预期：

1. E1：取消不丢草稿
2. E2：忙碌阻断销毁
3. E3：导航失败不删标签
4. E4：确认后的版本重核阻止新变化被销毁

源码：[web/src/layout/AdminLayout.vue](../../../web/src/layout/AdminLayout.vue)（行1）；[web/src/layout/workspace/useWorkspace.ts](../../../web/src/layout/workspace/useWorkspace.ts)（行1）；[web/src/composables/draftRegistry.ts](../../../web/src/composables/draftRegistry.ts)（行1）。

契约文档：[docs/development/workspace-tabs.md](../../../docs/development/workspace-tabs.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)；[docs/development/frontend-detail-audit-2026-12-05.md](../../../docs/development/frontend-detail-audit-2026-12-05.md)。

已读测试映射：

- [e2e/workspace-tabs.spec.ts](../../../e2e/workspace-tabs.spec.ts) · `workspace-tabs.spec.ts › deleting a row blocks refresh and close until its write completes @workspace`；E2E / PARTIAL_ASSERTIONS；S[] / E[2] / 角色['ADMIN']；正文行232–264；SHA-256 `bd5ec0021cdab4e540ccc14ee3574004a73fb4a9542b647af944d74ddbcdfae1`。
  范围限制：删除中刷新/关闭禁用与完成恢复；缺其余批量关闭命令、失败导航及确认竞态。
- [e2e/workspace-tabs.spec.ts](../../../e2e/workspace-tabs.spec.ts) · `workspace-tabs.spec.ts › retained object drafts stay isolated, hide overlays and survive tab switching @workspace`；E2E / PARTIAL_ASSERTIONS；S[4] / E[1] / 角色['ADMIN']；正文行10–64；SHA-256 `bd5ec0021cdab4e540ccc14ee3574004a73fb4a9542b647af944d74ddbcdfae1`。
  范围限制：只关闭Alpha的取消与确认；未覆盖关闭其他/已保存、导航失败与确认后版本复核。

具体未覆盖：

- S3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“逐项触发关闭当前/其他/已保存和刷新”。
- S4 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“取消脏草稿确认”的完整断言。
- S5 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“确认后在导航失败及草稿再次变化时观察”。
- E1 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“取消不丢草稿”的完整断言。
- E2 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“忙碌阻断销毁”的完整断言。
- E3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“导航失败不删标签”。
- E4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“确认后的版本重核阻止新变化被销毁”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0023`；本矩阵未合并运行结果。

### FE-AC-20261205-0024 · 标签栏键盘、长标题与窄屏隐藏

模块：导航、工作区与通用交互；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`应用布局/跨页面`（`None`）；实现：`IMPLEMENTED`；断言：`NO_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；12个工作页面含长对象标题；767/768边界。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：用方向键/Home/End/Enter切换
4. S4：查看溢出标签菜单和提示
5. S5：缩窄后通过侧栏导航

预期：

1. E1：单行标签、长标题可读
2. E2：键盘可操作
3. E3：窄屏隐藏栏但设置仍影响实例策略

源码：[web/src/layout/AdminLayout.vue](../../../web/src/layout/AdminLayout.vue)（行1）；[web/src/layout/workspace/WorkspaceTabs.vue](../../../web/src/layout/workspace/WorkspaceTabs.vue)（行1）；[web/src/styles/ui.css](../../../web/src/styles/ui.css)（行1）。

契约文档：[docs/development/workspace-tabs.md](../../../docs/development/workspace-tabs.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)；[docs/development/frontend-detail-audit-2026-12-05.md](../../../docs/development/frontend-detail-audit-2026-12-05.md)。

已读测试映射：

- 无足够断言；已审阅，不等于未处理。

具体未覆盖：

- S3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“用方向键/Home/End/Enter切换”。
- S4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“查看溢出标签菜单和提示”。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“缩窄后通过侧栏导航”。
- E1 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“单行标签、长标题可读”。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“键盘可操作”。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“窄屏隐藏栏但设置仍影响实例策略”。

缺口结论：已核对WorkspaceTabs的Arrow/Home/End、原生button Enter、title、滚动与操作下拉实现；现有workspace测试核对缓存/草稿，frontend-detail测试核对表格键盘而非标签栏，navigation测试核对命令面板。缺标签栏专属键盘/长标题/窄屏侧栏联合断言。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0024`；本矩阵未合并运行结果。

### FE-AC-20261205-0025 · 列表页面与内部表格滚动返回

模块：导航、工作区与通用交互；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`应用布局/跨页面`（`None`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；实体/关系页含分页、筛选、视图和横纵滚动；多标签两模式。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：滚动列表/表格并进入详情
4. S4：返回原列表
5. S5：数据减少后重访

预期：

1. E1：恢复地址和内存滚动且夹紧到有效范围
2. E2：页面query变化不产生新标签
3. E3：浏览器刷新不承诺内存恢复

源码：[web/src/layout/AdminLayout.vue](../../../web/src/layout/AdminLayout.vue)（行1）；[web/src/layout/workspace/WorkspacePage.vue](../../../web/src/layout/workspace/WorkspacePage.vue)（行1）。

契约文档：[docs/development/workspace-tabs.md](../../../docs/development/workspace-tabs.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)；[docs/development/frontend-detail-audit-2026-12-05.md](../../../docs/development/frontend-detail-audit-2026-12-05.md)。

已读测试映射：

- [e2e/workspace-tabs.spec.ts](../../../e2e/workspace-tabs.spec.ts) · `workspace-tabs.spec.ts › list position and page survive detail return with tabs enabled or disabled @workspace`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[] / 角色['ADMIN']；正文行137–181；SHA-256 `bd5ec0021cdab4e540ccc14ee3574004a73fb4a9542b647af944d74ddbcdfae1`。
  局部已验：E1地址和表格滚动恢复，未夹紧。
  范围限制：真实表格scrollTop和page2双模式返回；没有数据减少夹紧、页query标签合并及刷新契约。

具体未覆盖：

- S3 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“滚动列表/表格并进入详情”的完整断言。
- S4 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“返回原列表”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“数据减少后重访”。
- E1 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“恢复地址和内存滚动且夹紧到有效范围”。 本项仅已验证这些片段：E1地址和表格滚动恢复，未夹紧。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“页面query变化不产生新标签”。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“浏览器刷新不承诺内存恢复”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0025`；本矩阵未合并运行结果。

### FE-AC-20261205-0026 · 主动退出、401失效与身份/角色变更清理

模块：导航、工作区与通用交互；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`应用布局/跨页面`（`None`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；有可编辑草稿与缓存页；另一会话可吊销账号。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：主动退出并取消确认
4. S4：实际失效或角色变更
5. S5：普通凭据刷新后观察工作页面

预期：

1. E1：主动取消保留草稿
2. E2：真实失效清理当前及缓存保护页且不重挂载
3. E3：普通续期保留工作状态

源码：[web/src/layout/AdminLayout.vue](../../../web/src/layout/AdminLayout.vue)（行1）；[web/src/layout/components/UserDropdown.vue](../../../web/src/layout/components/UserDropdown.vue)（行1）；[web/src/layout/workspace/useWorkspace.ts](../../../web/src/layout/workspace/useWorkspace.ts)（行1）；[web/src/api/client.ts](../../../web/src/api/client.ts)（行1）。

契约文档：[docs/development/workspace-tabs.md](../../../docs/development/workspace-tabs.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)；[docs/development/frontend-detail-audit-2026-12-05.md](../../../docs/development/frontend-detail-audit-2026-12-05.md)。

已读测试映射：

- [e2e/workspace-tabs.spec.ts](../../../e2e/workspace-tabs.spec.ts) · `workspace-tabs.spec.ts › session invalidation removes active and retained protected pages without remounting @workspace`；E2E / PARTIAL_ASSERTIONS；S[] / E[] / 角色['ADMIN']；正文行266–291；SHA-256 `bd5ec0021cdab4e540ccc14ee3574004a73fb4a9542b647af944d74ddbcdfae1`。
  局部已验：E2清理活动/缓存页且detailReads=0；触发条件为clearTokens。
  范围限制：通过clearTokens驱动清理，未模拟服务端401/角色变化；缺主动退出取消和正常轮转保留。

具体未覆盖：

- S3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“主动退出并取消确认”。
- S4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“实际失效或角色变更”。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“普通凭据刷新后观察工作页面”。
- E1 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“主动取消保留草稿”。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“真实失效清理当前及缓存保护页且不重挂载”。 本项仅已验证这些片段：E2清理活动/缓存页且detailReads=0；触发条件为clearTokens。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“普通续期保留工作状态”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0026`；本矩阵未合并运行结果。

### FE-AC-20261205-0027 · 通用表单校验、Enter/IME、焦点与值类型

模块：导航、工作区与通用交互；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR。

入口：`应用布局/跨页面`（`None`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；真实业务表单含0/false/null、动态字段与中文输入。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：提交非法数据并检查第一个错误焦点
4. S4：使用Enter和IME组合Enter
5. S5：更正兄弟字段及删除动态行

预期：

1. E1：非法不写
2. E2：IME不误提交
3. E3：0/false/string数值不被强转为空
4. E4：关联错误清理
5. E5：失焦与错误不遮蔽首个按钮

源码：[web/src/layout/AdminLayout.vue](../../../web/src/layout/AdminLayout.vue)（行1）；[web/src/components/business/FormContainer.vue](../../../web/src/components/business/FormContainer.vue)（行1）；[web/src/components/business/FormField.vue](../../../web/src/components/business/FormField.vue)（行1）。

契约文档：[docs/development/workspace-tabs.md](../../../docs/development/workspace-tabs.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)；[docs/development/frontend-detail-audit-2026-12-05.md](../../../docs/development/frontend-detail-audit-2026-12-05.md)。

已读测试映射：

- [e2e/frontend-detail-refinements.spec.ts](../../../e2e/frontend-detail-refinements.spec.ts) · `frontend-detail-refinements.spec.ts › delete waits and retains failures; form Enter submits and labels can retry`；E2E / PARTIAL_ASSERTIONS；S[] / E[] / 角色['ADMIN']；正文行355–414；SHA-256 `91d636cb17eff74dc3275027b76c442967b0fdcd47af09b9503cff41c334eaec`。
  局部已验：S4只有本体创建Enter成功；无IME。
  范围限制：删除失败保留确认框/输入回车新建，不包含IME或动态行错误清理
- [web/src/components/business/**tests**/form-validation.test.mjs](../../../web/src/components/business/__tests__/form-validation.test.mjs) · `Field validation distinguishes empty values, zero and false with nested paths`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[] / E[3] / 角色[]；正文行6–25；SHA-256 `ea971d0ce5863616649c945fadc4784a7593a1607ed4be5346fadda1df0b68cb`。
  范围限制：纯函数无角色夹具；验证0/false不空，字符串0不接受为number

具体未覆盖：

- S3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“提交非法数据并检查第一个错误焦点”。
- S4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“使用Enter和IME组合Enter”。 本项仅已验证这些片段：S4只有本体创建Enter成功；无IME。
- S5 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“更正兄弟字段及删除动态行”。
- E1 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“非法不写”。
- E2 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“IME不误提交”。
- E3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“0/false/string数值不被强转为空”。
- E4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“关联错误清理”。
- E5 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“失焦与错误不遮蔽首个按钮”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS；IME真实操作系统及读屏需人工补证。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0027`；本矩阵未合并运行结果。

### FE-AC-20261205-0028 · 通用分页输入、末页、容量和真假总数

模块：导航、工作区与通用交互；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`应用布局/跨页面`（`None`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；页数大于5；非法page/size URL；未知total数组与真实total集合。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：输入负数、小数、NaN、无穷及越界页码
4. S4：切容量后删除末页记录
5. S5：对未知total进入空尾批再返回

预期：

1. E1：按合法边界纠正
2. E2：只有成功读取后夹紧
3. E3：失败保留已接受页
4. E4：本地完整集合与服务端分页不同
5. E5：无total不伪造总量

源码：[web/src/layout/AdminLayout.vue](../../../web/src/layout/AdminLayout.vue)（行1）；[web/src/components/ui/UiPagination.vue](../../../web/src/components/ui/UiPagination.vue)（行1）；[web/src/components/business/SearchTable.vue](../../../web/src/components/business/SearchTable.vue)（行1）；[web/src/composables/useListPageSize.ts](../../../web/src/composables/useListPageSize.ts)（行1）。

契约文档：[docs/development/workspace-tabs.md](../../../docs/development/workspace-tabs.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)；[docs/development/frontend-detail-audit-2026-12-05.md](../../../docs/development/frontend-detail-audit-2026-12-05.md)。

已读测试映射：

- [web/src/components/business/**tests**/table-search.test.mjs](../../../web/src/components/business/__tests__/table-search.test.mjs) · `remote page rows are never sliced, sorted, or filtered again; zero total is exact`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[] / E[4] / 角色[]；正文行31–55；SHA-256 `261b1b18c0fe20c617f4c15a4ab79cfd2649c29c7fb2336535674dfc4755c2fe`。
  范围限制：通用组件无角色夹具；不是业务删除末页或空尾批恢复
- [web/src/components/business/**tests**/table-search.test.mjs](../../../web/src/components/business/__tests__/table-search.test.mjs) · `local complete collections clamp boundaries and pagination config notifies the consumer`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[] / E[] / 角色[]；正文行57–92；SHA-256 `261b1b18c0fe20c617f4c15a4ab79cfd2649c29c7fb2336535674dfc4755c2fe`。
  范围限制：通用组件无角色夹具；不是业务删除末页或空尾批恢复
- [web/src/components/business/**tests**/table-search.test.mjs](../../../web/src/components/business/__tests__/table-search.test.mjs) · `remote count stays unknown while pending or failed and preserves the requested page`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[] / E[3] / 角色[]；正文行259–284；SHA-256 `261b1b18c0fe20c617f4c15a4ab79cfd2649c29c7fb2336535674dfc4755c2fe`。
  范围限制：通用组件无角色夹具；不是业务删除末页或空尾批恢复
- [web/src/components/business/**tests**/table-search.test.mjs](../../../web/src/components/business/__tests__/table-search.test.mjs) · `unknown remote total preserves the requested page and never invents page count`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[] / E[5] / 角色[]；正文行566–590；SHA-256 `261b1b18c0fe20c617f4c15a4ab79cfd2649c29c7fb2336535674dfc4755c2fe`。
  范围限制：通用组件无角色夹具；不是业务删除末页或空尾批恢复

具体未覆盖：

- S3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“输入负数、小数、NaN、无穷及越界页码”。
- S4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“切容量后删除末页记录”。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“对未知total进入空尾批再返回”。
- E1 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“按合法边界纠正”。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“只有成功读取后夹紧”。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“失败保留已接受页”。
- E4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“本地完整集合与服务端分页不同”。
- E5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“无total不伪造总量”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0028`；本矩阵未合并运行结果。

### FE-AC-20261205-0029 · 错误诊断复制、提示和失效清理

模块：导航、工作区与通用交互；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`应用布局/跨页面`（`None`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；可控带correlation_id错误与Clipboard成功/失败环境。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：触发一次真实错误
4. S4：打开诊断并复制
5. S5：切换页面/语言后观察提示

预期：

1. E1：有用户可理解信息和重试
2. E2：仅复制脱敏诊断，不能含URL查询、表单数据、令牌或密钥
3. E3：复制失败可见

源码：[web/src/layout/AdminLayout.vue](../../../web/src/layout/AdminLayout.vue)（行1）；[web/src/components/ApiErrorDiagnostics.vue](../../../web/src/components/ApiErrorDiagnostics.vue)（行1）；[web/src/api/errorDiagnostics.ts](../../../web/src/api/errorDiagnostics.ts)（行1）。

契约文档：[docs/development/workspace-tabs.md](../../../docs/development/workspace-tabs.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)；[docs/development/frontend-detail-audit-2026-12-05.md](../../../docs/development/frontend-detail-audit-2026-12-05.md)。

已读测试映射：

- [web/src/components/**tests**/api-error-diagnostics.test.mjs](../../../web/src/components/__tests__/api-error-diagnostics.test.mjs) · `a real correlated error enables sanitized copy and releases its subscriptions on unmount`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[4] / E[] / 角色[]；正文行6–64；SHA-256 `27e60164bd198a4278afc59906f8b5eca117c8125b7dbd48e96a295ff2244af8`。
  局部已验：E2核对复制无params/api_key/synthetic-secret，未逐一注入URL查询/token等全部敏感项。
  范围限制：模拟关联错误与剪贴板；验证卸载释放2订阅，无复制拒绝分支

具体未覆盖：

- S3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“触发一次真实错误”。
- S4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“打开诊断并复制”。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“切换页面/语言后观察提示”。
- E1 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“有用户可理解信息和重试”。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“仅复制脱敏诊断，不能含URL查询、表单数据、令牌或密钥”。 本项仅已验证这些片段：E2核对复制无params/api_key/synthetic-secret，未逐一注入URL查询/token等全部敏感项。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“复制失败可见”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS；Clipboard与系统权限本轮未执行。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0029`；本矩阵未合并运行结果。

### FE-AC-20261205-0030 · 身份暂不可读重试、重新登录及安全恢复目标

模块：错误与身份恢复；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/identity-unavailable`（`identity-unavailable`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；存在凭据但me读取503；安全与外部/循环redirect。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：进入保护页面触发身份不可用
4. S4：点击重试
5. S5：失败后重新登录并检查redirect校验

预期：

1. E1：暂不可用区别未登录
2. E2：可重试恢复原业务地址
3. E3：不接受外部、反斜线及错误循环目标

源码：[web/src/views/errors/IdentityUnavailablePage.vue](../../../web/src/views/errors/IdentityUnavailablePage.vue)（行22）；[web/src/views/errors/IdentityUnavailablePage.vue](../../../web/src/views/errors/IdentityUnavailablePage.vue)（行37）；[web/src/views/errors/recoveryTarget.ts](../../../web/src/views/errors/recoveryTarget.ts)（行1）。

契约文档：[docs/development/usability-recovery-2026-12-03.md](../../../docs/development/usability-recovery-2026-12-03.md)。

已读测试映射：

- [web/src/views/errors/**tests**/identity-recovery.test.mjs](../../../web/src/views/errors/__tests__/identity-recovery.test.mjs) · `identity recovery ignores an obsolete page completion`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[] / E[] / 角色['ADMIN']；正文行84–110；SHA-256 `4f14eb98df06dc0974a1188d75691cb42009649b0d2a22f8c50ff36f6b92fc7c`。
  局部已验：S4重试后卸载，迟到成功不得路由replace；未覆盖成功留页恢复。
- [web/src/views/errors/**tests**/identity-recovery.test.mjs](../../../web/src/views/errors/__tests__/identity-recovery.test.mjs) · `recovery rejects external, malformed and error-loop destinations and preserves an internal query`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[] / E[3] / 角色[]；正文行22–52；SHA-256 `4f14eb98df06dc0974a1188d75691cb42009649b0d2a22f8c50ff36f6b92fc7c`。
  范围限制：纯安全恢复地址函数；无完整UI重登录

具体未覆盖：

- S3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“进入保护页面触发身份不可用”。
- S4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“点击重试”。 本项仅已验证这些片段：S4重试后卸载，迟到成功不得路由replace；未覆盖成功留页恢复。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“失败后重新登录并检查redirect校验”。
- E1 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“暂不可用区别未登录”。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“可重试恢复原业务地址”。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“不接受外部、反斜线及错误循环目标”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS；42页设计矩阵遗漏本入口，其他恢复测试有候选。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0030`；本矩阵未合并运行结果。

### FE-AC-20261205-0031 · 403权限刷新、未变更说明和返回工作台

模块：错误与身份恢复；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/forbidden`（`forbidden`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；普通角色直接访问system页；可控身份失败或授权变更。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：访问无权页
4. S4：刷新权限并分别返回失败/同角色/新ADMIN
5. S5：返回工作台

预期：

1. E1：权限未变与网络错误分开
2. E2：仅真实获得权限后恢复安全目标
3. E3：不能用按钮可见代替服务端授权

源码：[web/src/views/errors/ForbiddenPage.vue](../../../web/src/views/errors/ForbiddenPage.vue)（行26）。

契约文档：[docs/development/usability-recovery-2026-12-03.md](../../../docs/development/usability-recovery-2026-12-03.md)。

已读测试映射：

- [e2e/navigation-migration.spec.ts](../../../e2e/navigation-migration.spec.ts) · `navigation-migration.spec.ts › EDITOR navigation permissions › test_editor_rejects_system_users_url_and_search @navigation @real-api`；E2E / PARTIAL_ASSERTIONS；S[3] / E[] / 角色['EDITOR']；正文行294–325；SHA-256 `ada2e511d8ebba2e0f0562ab3516a6edd39c80df3a5c9a906bff2cf12add6415`。
  范围限制：权限刷新后仍403并保留redirect，无管理数据请求；未刷新失败/获得ADMIN/回工作台，也不是直接API拒绝断言。
- [e2e/navigation-migration.spec.ts](../../../e2e/navigation-migration.spec.ts) · `navigation-migration.spec.ts › VIEWER navigation permissions › test_viewer_rejects_system_users_url_and_search @navigation @real-api`；E2E / PARTIAL_ASSERTIONS；S[3] / E[] / 角色['VIEWER']；正文行294–325；SHA-256 `ada2e511d8ebba2e0f0562ab3516a6edd39c80df3a5c9a906bff2cf12add6415`。
  范围限制：权限刷新后仍403并保留redirect，无管理数据请求；未刷新失败/获得ADMIN/回工作台，也不是直接API拒绝断言。

具体未覆盖：

- S3 · ADMIN：已在EDITOR/VIEWER角色核对本项；仍缺ADMIN角色下“访问无权页”的完整断言。
- S4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“刷新权限并分别返回失败/同角色/新ADMIN”。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“返回工作台”。
- E1 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“权限未变与网络错误分开”。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“仅真实获得权限后恢复安全目标”。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“不能用按钮可见代替服务端授权”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0031`；本矩阵未合并运行结果。

### FE-AC-20261205-0032 · 未知路由显示及返回

模块：错误与身份恢复；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/:pathMatch(.*)*`（`not-found`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；已登录，访问不存在的内部路径。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：进入未知路径
4. S4：检查实际路径展示
5. S5：返回工作台

预期：

1. E1：明确404与实际路径
2. E2：回工作台可用
3. E3：未登录仍遵守守卫

源码：[web/src/views/errors/NotFoundPage.vue](../../../web/src/views/errors/NotFoundPage.vue)（行1）。

契约文档：[docs/development/usability-recovery-2026-12-03.md](../../../docs/development/usability-recovery-2026-12-03.md)。

已读测试映射：

- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1440x900 › @routes @real-api › test_E02_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3] / E[] / 角色['ADMIN']；正文行234–292；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  局部已验：E1明确404标题，E2返回工作台按钮可见；未点击返回也未断言路径文本/未登录守卫。

具体未覆盖：

- S3 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“进入未知路径”的完整断言。
- S4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“检查实际路径展示”。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“返回工作台”。
- E1 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“明确404与实际路径”。 本项仅已验证这些片段：E1明确404标题，E2返回工作台按钮可见；未点击返回也未断言路径文本/未登录守卫。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“回工作台可用”。 本项仅已验证这些片段：E1明确404标题，E2返回工作台按钮可见；未点击返回也未断言路径文本/未登录守卫。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“未登录仍遵守守卫”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0032`；本矩阵未合并运行结果。

### FE-AC-20261205-0076 · 创建命名空间及父表单内嵌创建

模块：语义资产；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR。

入口：`/ontology/namespaces`（`namespaces`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；虚构独立前缀/IRI；实体或关系创建表单已打开。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：填无效前缀/IRI再更正
4. S4：保存新命名空间
5. S5：从内嵌窗口返回父表单

预期：

1. E1：非法/重复前缀或IRI阻止创建
2. E2：成功刷新选项并选中新namespace
3. E3：父草稿保留

源码：[web/src/views/semantic-assets/namespaces/NamespacesPage.vue](../../../web/src/views/semantic-assets/namespaces/NamespacesPage.vue)（行102）；[web/src/views/semantic-assets/components/NamespaceCreateModal.vue](../../../web/src/views/semantic-assets/components/NamespaceCreateModal.vue)（行1）。

契约文档：[docs/development/workspace-tabs.md](../../../docs/development/workspace-tabs.md)；[docs/development/ontology-standard-mapping.md](../../../docs/development/ontology-standard-mapping.md)。

已读测试映射：

- [e2e/m3-ui-modeling-flow.spec.ts](../../../e2e/m3-ui-modeling-flow.spec.ts) · `m3-ui-modeling-flow.spec.ts › 建模链全程走界面：命名空间 → 实体类型 → 关系类型 → 业务域 → 本体`；E2E / PARTIAL_ASSERTIONS；S[4] / E[] / 角色['ADMIN']；正文行259–269；SHA-256 `24eaa6203626b26bacd3d8c5173514f1d22cc04636183389874d8a460e0c7a0b`。
  范围限制：独立页登记成功，缺非法重复/内嵌/父草稿

具体未覆盖：

- S3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“填无效前缀/IRI再更正”。
- S4 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“保存新命名空间”的完整断言。
- S5 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“从内嵌窗口返回父表单”。
- E1 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“非法/重复前缀或IRI阻止创建”。
- E2 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“成功刷新选项并选中新namespace”。
- E3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“父草稿保留”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0076`；本矩阵未合并运行结果。

### FE-AC-20261205-0077 · 删除保护命名空间和使用中冲突

模块：语义资产；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR。

入口：`/ontology/namespaces`（`namespaces`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；受保护、被资源引用及未使用namespace各一。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：分别尝试删除三类namespace
4. S4：确认未使用项删除
5. S5：失败后重试

预期：

1. E1：保护/使用中说明真实原因
2. E2：不可删除项不发送危险写入
3. E3：未使用项成功消失
4. E4：失败不伪装成功

源码：[web/src/views/semantic-assets/namespaces/NamespacesPage.vue](../../../web/src/views/semantic-assets/namespaces/NamespacesPage.vue)（行71）；[web/src/views/semantic-assets/namespaces/NamespacesPage.vue](../../../web/src/views/semantic-assets/namespaces/NamespacesPage.vue)（行78）。

契约文档：[docs/development/workspace-tabs.md](../../../docs/development/workspace-tabs.md)；[docs/development/ontology-standard-mapping.md](../../../docs/development/ontology-standard-mapping.md)。

已读测试映射：

- [web/src/views/semantic-assets/namespaces/**tests**/namespaces.test.mjs](../../../web/src/views/semantic-assets/namespaces/__tests__/namespaces.test.mjs) · `namespace list explains blocked deletes and keeps in-use conflicts readable`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[4, 5] / E[1, 3, 4] / 角色['EDITOR']；正文行330–368；SHA-256 `401f5990ec9cba26c20f1dd5208971be0c2542f4286a55639ca8fcfe76f65801`。
  范围限制：受控API：protected/in-use文案、在用冲突、未使用项删除成功；没有实际点击两个阻断按钮并断言零请求

具体未覆盖：

- S3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“分别尝试删除三类namespace”。
- S4 · ADMIN：已在EDITOR角色核对本项；仍缺ADMIN角色下“确认未使用项删除”的完整断言。
- S5 · ADMIN：已在EDITOR角色核对本项；仍缺ADMIN角色下“失败后重试”的完整断言。
- E1 · ADMIN：已在EDITOR角色核对本项；仍缺ADMIN角色下“保护/使用中说明真实原因”的完整断言。
- E2 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“不可删除项不发送危险写入”。
- E3 · ADMIN：已在EDITOR角色核对本项；仍缺ADMIN角色下“未使用项成功消失”的完整断言。
- E4 · ADMIN：已在EDITOR角色核对本项；仍缺ADMIN角色下“失败不伪装成功”的完整断言。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0077`；本矩阵未合并运行结果。

### FE-AC-20261205-0078 · 创建实体类型并维护双语标签

模块：语义资产；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR。

入口：`/ontology/entity-types`（`entity-types`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；已存在命名空间；虚构未用机器名。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：打开创建填写namespace/机器名/中文标签
4. S4：提交无效或重复名
5. S5：更正保存并查看新类型

预期：

1. E1：机器名格式与唯一性校验
2. E2：中文必填英文可缺且标记
3. E3：创建DRAFT，不隐式发布

源码：[web/src/views/semantic-assets/entity-types/EntityTypesPage.vue](../../../web/src/views/semantic-assets/entity-types/EntityTypesPage.vue)（行551）。

契约文档：[docs/development/workspace-tabs.md](../../../docs/development/workspace-tabs.md)；[docs/development/ontology-standard-mapping.md](../../../docs/development/ontology-standard-mapping.md)。

已读测试映射：

- [e2e/m3-ui-modeling-flow.spec.ts](../../../e2e/m3-ui-modeling-flow.spec.ts) · `m3-ui-modeling-flow.spec.ts › 建模链全程走界面：命名空间 → 实体类型 → 关系类型 → 业务域 → 本体`；E2E / PARTIAL_ASSERTIONS；S[3] / E[] / 角色['ADMIN']；正文行271–275；SHA-256 `24eaa6203626b26bacd3d8c5173514f1d22cc04636183389874d8a460e0c7a0b`。
  范围限制：合法创建，缺DRAFT/缺译/非法重复

具体未覆盖：

- S3 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“打开创建填写namespace/机器名/中文标签”的完整断言。
- S4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“提交无效或重复名”。
- S5 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“更正保存并查看新类型”。
- E1 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“机器名格式与唯一性校验”。
- E2 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“中文必填英文可缺且标记”。
- E3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“创建DRAFT，不隐式发布”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0078`；本矩阵未合并运行结果。

### FE-AC-20261205-0079 · 实体库筛选、统计、表格/卡片及全量分页

模块：语义资产；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/ontology/entity-types`（`entity-types`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；超过两页实体，含域/状态/违反及缺译。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：按关键词、域、状态/仅违反组合筛选
4. S4：切卡片/表格和pageSize
5. S5：清空关键词、重置与刷新返回

预期：

1. E1：全库total与窗口正确
2. E2：清空和重置语义分开
3. E3：容量不伪造全量
4. E4：URL保留q/域/状态/view/page/size

源码：[web/src/views/semantic-assets/entity-types/EntityTypesPage.vue](../../../web/src/views/semantic-assets/entity-types/EntityTypesPage.vue)（行602）；[web/src/views/semantic-assets/entity-types/EntityTypesPage.vue](../../../web/src/views/semantic-assets/entity-types/EntityTypesPage.vue)（行196）；[web/src/views/semantic-assets/entity-types/EntityTypesPage.vue](../../../web/src/views/semantic-assets/entity-types/EntityTypesPage.vue)（行439）。

契约文档：[docs/development/workspace-tabs.md](../../../docs/development/workspace-tabs.md)；[docs/development/ontology-standard-mapping.md](../../../docs/development/ontology-standard-mapping.md)。

已读测试映射：

- [web/src/views/semantic-assets/entity-types/**tests**/pagination.test.mjs](../../../web/src/views/semantic-assets/entity-types/__tests__/pagination.test.mjs) · `server total and server rows survive paging; each filter interaction reads once and resets page`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[3] / E[1, 2, 3] / 角色['EDITOR']；正文行129–174；SHA-256 `e470bdbc4dd8e99d401755e4ebe00e667494912817589167ae38cf0d6bfbe812`。
  局部已验：S4只view切换，未size；S5clear/reset已验，刷新未验。
  范围限制：API窗口total81独立stats1000，filter每次1请求、不对服务器页再过滤；卡片切换不请求
- [web/src/views/semantic-assets/entity-types/**tests**/pagination.test.mjs](../../../web/src/views/semantic-assets/entity-types/__tests__/pagination.test.mjs) · `route query initializes, changes and restores all remote filters and page without duplicate reads`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[] / E[] / 角色['EDITOR']；正文行176–220；SHA-256 `e470bdbc4dd8e99d401755e4ebe00e667494912817589167ae38cf0d6bfbe812`。
  局部已验：E4 q/domain/status/violation/page/view/preview初始化和back恢复；size未覆盖。

具体未覆盖：

- S3 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“按关键词、域、状态/仅违反组合筛选”的完整断言。
- S4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“切卡片/表格和pageSize”。 本项仅已验证这些片段：S4只view切换，未size；S5clear/reset已验，刷新未验。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“清空关键词、重置与刷新返回”。 本项仅已验证这些片段：S4只view切换，未size；S5clear/reset已验，刷新未验。
- E1 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“全库total与窗口正确”的完整断言。
- E2 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“清空和重置语义分开”的完整断言。
- E3 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“容量不伪造全量”的完整断言。
- E4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“URL保留q/域/状态/view/page/size”。 本项仅已验证这些片段：E4 q/domain/status/violation/page/view/preview初始化和back恢复；size未覆盖。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0079`；本矩阵未合并运行结果。

### FE-AC-20261205-0080 · 资产检视、完整详情及固定引用检查

模块：语义资产；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/ontology/entity-types`（`entity-types`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；资产被本体与业务域引用；独立usage/历史故障。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：点当前页资产打开检视
4. S4：检查属性/关系/引用/历史并重试usage
5. S5：进入完整详情并返回

预期：

1. E1：检视只读且跟随当前对象
2. E2：usage失败不抹去属性
3. E3：可核对固定本体修订，返回保留列表上下文

源码：[web/src/views/semantic-assets/entity-types/EntityTypesPage.vue](../../../web/src/views/semantic-assets/entity-types/EntityTypesPage.vue)（行192）；[web/src/views/semantic-assets/entity-types/EntityTypesPage.vue](../../../web/src/views/semantic-assets/entity-types/EntityTypesPage.vue)（行425）；[web/src/views/semantic-assets/components/AssetInspectionContent.vue](../../../web/src/views/semantic-assets/components/AssetInspectionContent.vue)（行1）。

契约文档：[docs/development/workspace-tabs.md](../../../docs/development/workspace-tabs.md)；[docs/development/ontology-standard-mapping.md](../../../docs/development/ontology-standard-mapping.md)。

已读测试映射：

- [e2e/studio-assets.spec.ts](../../../e2e/studio-assets.spec.ts) · `studio-assets.spec.ts › object inspector keeps current fields across selection races and retries usages independently @studio @real-api`；E2E / PARTIAL_ASSERTIONS；S[1, 2, 3] / E[1, 2] / 角色['ADMIN']；正文行110–168；SHA-256 `fbec71e6bff8e6cf4a1567312039e01063a751715915f1af3ba4cb34559fb67a`。
  范围限制：只实体检视及usage独立重试；关系/历史完整tabs缺口保留
- [e2e/studio-assets.spec.ts](../../../e2e/studio-assets.spec.ts) · `studio-assets.spec.ts › asset revision preserves the published ontology pin and exposes the working copy @studio @real-api`；E2E / PARTIAL_ASSERTIONS；S[5] / E[3] / 角色['ADMIN']；正文行170–223；SHA-256 `fbec71e6bff8e6cf4a1567312039e01063a751715915f1af3ba4cb34559fb67a`。
  范围限制：实际固定引用r1、进入详情修订并返回检视，API再核固定r1

具体未覆盖：

- S3 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“点当前页资产打开检视”的完整断言。
- S4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“检查属性/关系/引用/历史并重试usage”。
- S5 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“进入完整详情并返回”的完整断言。
- E1 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“检视只读且跟随当前对象”的完整断言。
- E2 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“usage失败不抹去属性”的完整断言。
- E3 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“可核对固定本体修订，返回保留列表上下文”的完整断言。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0080`；本矩阵未合并运行结果。

### FE-AC-20261205-0081 · 实体删除确认、等待与末页恢复

模块：语义资产；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR。

入口：`/ontology/entity-types`（`entity-types`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；可删除草稿、使用中资源及末页唯一项。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：打开删除确认并取消
4. S4：延迟/失败确认删除后重试
5. S5：删除末页项

预期：

1. E1：取消不写
2. E2：等待不关闭确认
3. E3：失败保留重试
4. E4：受引用保护
5. E5：成功刷新total并纠正最后有效页

源码：[web/src/views/semantic-assets/entity-types/EntityTypesPage.vue](../../../web/src/views/semantic-assets/entity-types/EntityTypesPage.vue)（行483）。

契约文档：[docs/development/workspace-tabs.md](../../../docs/development/workspace-tabs.md)；[docs/development/ontology-standard-mapping.md](../../../docs/development/ontology-standard-mapping.md)。

已读测试映射：

- [e2e/m3-ui-modeling-flow.spec.ts](../../../e2e/m3-ui-modeling-flow.spec.ts) · `m3-ui-modeling-flow.spec.ts › 建模链全程走界面：命名空间 → 实体类型 → 关系类型 → 业务域 → 本体`；E2E / PARTIAL_ASSERTIONS；S[] / E[] / 角色['ADMIN']；正文行271–275；SHA-256 `24eaa6203626b26bacd3d8c5173514f1d22cc04636183389874d8a460e0c7a0b`。
  范围限制：删除成功，缺取消/失败/引用/末页

具体未覆盖：

- S3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“打开删除确认并取消”。
- S4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“延迟/失败确认删除后重试”。
- S5 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“删除末页项”。
- E1 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“取消不写”。
- E2 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“等待不关闭确认”。
- E3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“失败保留重试”。
- E4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“受引用保护”。
- E5 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“成功刷新total并纠正最后有效页”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0081`；本矩阵未合并运行结果。

### FE-AC-20261205-0082 · 修改实体基本信息、定义、同义词与父类

模块：语义资产；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR。

入口：`/ontology/entity-types/:id`（`entity-detail`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；可写DRAFT；已发布父类型及无效/循环父选择。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：打开基本编辑填双语标签/定义和父类型
4. S4：清空父类并提交
5. S5：制造过期edit_revision冲突后修正

预期：

1. E1：基本字段和父类归该对象
2. E2：可清空
3. E3：自引用/无效依赖拒绝
4. E4：失败保留草稿
5. E5：属性集合不被覆盖

源码：[web/src/views/semantic-assets/entity-types/EntityTypeDetailPage.vue](../../../web/src/views/semantic-assets/entity-types/EntityTypeDetailPage.vue)（行305）；[web/src/views/semantic-assets/entity-types/EntityTypeDetailPage.vue](../../../web/src/views/semantic-assets/entity-types/EntityTypeDetailPage.vue)（行336）。

契约文档：[docs/development/workspace-tabs.md](../../../docs/development/workspace-tabs.md)；[docs/development/ontology-standard-mapping.md](../../../docs/development/ontology-standard-mapping.md)。

已读测试映射：

- [e2e/functional-closure.spec.ts](../../../e2e/functional-closure.spec.ts) · `functional-closure.spec.ts › F07 basic draft survives declined ID navigation and browser back/forward in single-page mode`；E2E / PARTIAL_ASSERTIONS；S[] / E[] / 角色['ADMIN']；正文行103–182；SHA-256 `25345d1f53258fde3212cf5dad5aa603b05ebfdfd9d6b09f1c0f6c711e3cac60`。
  局部已验：S3打开基本编辑填中文标签；导航取消保留草稿，不含父类/双语定义/冲突提交。

具体未覆盖：

- S3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“打开基本编辑填双语标签/定义和父类型”。 本项仅已验证这些片段：S3打开基本编辑填中文标签；导航取消保留草稿，不含父类/双语定义/冲突提交。
- S4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“清空父类并提交”。
- S5 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“制造过期edit_revision冲突后修正”。
- E1 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“基本字段和父类归该对象”。
- E2 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“可清空”。
- E3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“自引用/无效依赖拒绝”。
- E4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“失败保留草稿”。
- E5 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“属性集合不被覆盖”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS；同义词或复杂集合表达能力需按实际表单另列边界。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0082`；本矩阵未合并运行结果。

### FE-AC-20261205-0083 · 草稿机器名改名与IRI身份

模块：语义资产；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR。

入口：`/ontology/entity-types/:id`（`entity-detail`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；DRAFT与PUBLISHED类型；重复机器名。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：在DRAFT改名为重复名
4. S4：改为有效名称保存
5. S5：查看发布态改名入口

预期：

1. E1：重复/非法改名失败且无部分写
2. E2：成功名字与IRI按服务端契约更新
3. E3：发布态只读，不能直接改冻结身份

源码：[web/src/views/semantic-assets/entity-types/EntityTypeDetailPage.vue](../../../web/src/views/semantic-assets/entity-types/EntityTypeDetailPage.vue)（行275）；[web/src/views/semantic-assets/entity-types/EntityTypeDetailPage.vue](../../../web/src/views/semantic-assets/entity-types/EntityTypeDetailPage.vue)（行282）。

契约文档：[docs/development/workspace-tabs.md](../../../docs/development/workspace-tabs.md)；[docs/development/ontology-standard-mapping.md](../../../docs/development/ontology-standard-mapping.md)。

已读测试映射：

- [e2e/functional-closure.spec.ts](../../../e2e/functional-closure.spec.ts) · `functional-closure.spec.ts › F07 rename draft survives declined ID navigation and browser back/forward in single-page mode`；E2E / PARTIAL_ASSERTIONS；S[] / E[] / 角色['ADMIN']；正文行103–182；SHA-256 `25345d1f53258fde3212cf5dad5aa603b05ebfdfd9d6b09f1c0f6c711e3cac60`。
  局部已验：改名草稿仅导航守卫；无重复名拒绝、成功IRI或发布态保护断言。

具体未覆盖：

- S3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“在DRAFT改名为重复名”。
- S4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“改为有效名称保存”。
- S5 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“查看发布态改名入口”。
- E1 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“重复/非法改名失败且无部分写”。
- E2 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“成功名字与IRI按服务端契约更新”。
- E3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“发布态只读，不能直接改冻结身份”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0083`；本矩阵未合并运行结果。

### FE-AC-20261205-0084 · 新增/编辑/删除数据属性

模块：语义资产；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR。

入口：`/ontology/entity-types/:id`（`entity-detail`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；DRAFT；已有多个属性。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：新增属性含机器名/双语标签/类型
4. S4：编辑默认值/nullable/基数/值域/来源条款
5. S5：确认删除指定属性

预期：

1. E1：校验非法值且聚焦
2. E2：保留0/false/null及原数值字符串
3. E3：成功只改目标属性，其他属性保留

源码：[web/src/views/semantic-assets/entity-types/EntityTypeDetailPage.vue](../../../web/src/views/semantic-assets/entity-types/EntityTypeDetailPage.vue)（行449）；[web/src/views/semantic-assets/entity-types/EntityTypeDetailPage.vue](../../../web/src/views/semantic-assets/entity-types/EntityTypeDetailPage.vue)（行535）；[web/src/views/semantic-assets/entity-types/EntityTypeDetailPage.vue](../../../web/src/views/semantic-assets/entity-types/EntityTypeDetailPage.vue)（行605）；[web/src/views/semantic-assets/entity-types/propertyValidation.ts](../../../web/src/views/semantic-assets/entity-types/propertyValidation.ts)（行1）。

契约文档：[docs/development/workspace-tabs.md](../../../docs/development/workspace-tabs.md)；[docs/development/ontology-standard-mapping.md](../../../docs/development/ontology-standard-mapping.md)。

已读测试映射：

- [e2e/design-system-c1-fields.spec.ts](../../../e2e/design-system-c1-fields.spec.ts) · `design-system-c1-fields.spec.ts › entity property validates cardinalities and exact decimal bounds before writing its original string values`；E2E / PARTIAL_ASSERTIONS；S[] / E[1] / 角色['ADMIN']；正文行239–308；SHA-256 `cf4d3b4c4c10e43e39288731ddc9e490c3f58bac97f635bbbb1bae79ac84d4c6`。
  范围限制：decimal原字符串和0；缺false/null/删除与其他属性保留
- [e2e/design-system-c1-fields.spec.ts](../../../e2e/design-system-c1-fields.spec.ts) · `design-system-c1-fields.spec.ts › existing URI property rejects malformed defaults and preserves a relative Unicode reference`；E2E / PARTIAL_ASSERTIONS；S[] / E[1] / 角色['ADMIN']；正文行310–369；SHA-256 `cf4d3b4c4c10e43e39288731ddc9e490c3f58bac97f635bbbb1bae79ac84d4c6`。
  范围限制：URI非法与相对Unicode默认；不代表其他数据类型及删除
- [e2e/m3-ui-modeling-flow.spec.ts](../../../e2e/m3-ui-modeling-flow.spec.ts) · `m3-ui-modeling-flow.spec.ts › 建模链全程走界面：命名空间 → 实体类型 → 关系类型 → 业务域 → 本体`；E2E / PARTIAL_ASSERTIONS；S[] / E[] / 角色['ADMIN']；正文行277–291；SHA-256 `24eaa6203626b26bacd3d8c5173514f1d22cc04636183389874d8a460e0c7a0b`。
  范围限制：新增string属性可见，缺编辑删除及其他属性

具体未覆盖：

- S3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“新增属性含机器名/双语标签/类型”。
- S4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“编辑默认值/nullable/基数/值域/来源条款”。
- S5 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“确认删除指定属性”。
- E1 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“校验非法值且聚焦”的完整断言。
- E2 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“保留0/false/null及原数值字符串”。
- E3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“成功只改目标属性，其他属性保留”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0084`；本矩阵未合并运行结果。

### FE-AC-20261205-0085 · 属性绑定枚举字典固定版本与默认值

模块：语义资产；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR。

入口：`/ontology/entity-types/:id`（`entity-detail`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；已有字典两版且有使用中条目；DRAFT属性。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：选择字典与特定版本
4. S4：设置合法/非法默认词条
5. S5：字典升级后重读该属性

预期：

1. E1：固定版本而非自动最新
2. E2：非法默认值拒绝
3. E3：升级提示但不静默换版本
4. E4：失败读取可重试

源码：[web/src/views/semantic-assets/entity-types/EntityTypeDetailPage.vue](../../../web/src/views/semantic-assets/entity-types/EntityTypeDetailPage.vue)（行397）；[web/src/views/semantic-assets/entity-types/EntityTypeDetailPage.vue](../../../web/src/views/semantic-assets/entity-types/EntityTypeDetailPage.vue)（行416）；[web/src/views/semantic-assets/entity-types/EntityTypeDetailPage.vue](../../../web/src/views/semantic-assets/entity-types/EntityTypeDetailPage.vue)（行433）；[web/src/views/semantic-assets/entity-types/EntityTypeDetailPage.vue](../../../web/src/views/semantic-assets/entity-types/EntityTypeDetailPage.vue)（行535）。

契约文档：[docs/development/workspace-tabs.md](../../../docs/development/workspace-tabs.md)；[docs/development/ontology-standard-mapping.md](../../../docs/development/ontology-standard-mapping.md)。

已读测试映射：

- [web/src/views/semantic-assets/entity-types/**tests**/property-validation.test.mjs](../../../web/src/views/semantic-assets/entity-types/__tests__/property-validation.test.mjs) · `legal legacy names survive editing while duplicate names, enum pin and default constraints remain enforced`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[] / E[2] / 角色['EDITOR']；正文行343–383；SHA-256 `68123d11670b9fe818e01e6df70e84c3dce76629d812ec7c5df1e27c8aab8671`。
  范围限制：缺pin/错pin/非法默认值零额外写
- [web/src/views/semantic-assets/configuration/**tests**/enum-dictionaries.test.mjs](../../../web/src/views/semantic-assets/configuration/__tests__/enum-dictionaries.test.mjs) · `property resave pins the original version and sends edit CAS; upgrading validates the default`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[3, 4, 5] / E[1, 2, 3] / 角色['EDITOR']；正文行492–534；SHA-256 `9888a412047b3670ef047d4efc218730e6b27e8fd91a1472ed6c745aaa394bf7`。
  范围限制：rev2出现仍保留rev1；明确升级后非法默认阻止写，CLOSED成功升级；无读失败重试

具体未覆盖：

- S3 · ADMIN：已在EDITOR角色核对本项；仍缺ADMIN角色下“选择字典与特定版本”的完整断言。
- S4 · ADMIN：已在EDITOR角色核对本项；仍缺ADMIN角色下“设置合法/非法默认词条”的完整断言。
- S5 · ADMIN：已在EDITOR角色核对本项；仍缺ADMIN角色下“字典升级后重读该属性”的完整断言。
- E1 · ADMIN：已在EDITOR角色核对本项；仍缺ADMIN角色下“固定版本而非自动最新”的完整断言。
- E2 · ADMIN：已在EDITOR角色核对本项；仍缺ADMIN角色下“非法默认值拒绝”的完整断言。
- E3 · ADMIN：已在EDITOR角色核对本项；仍缺ADMIN角色下“升级提示但不静默换版本”的完整断言。
- E4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“失败读取可重试”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0085`；本矩阵未合并运行结果。

### FE-AC-20261205-0086 · 发布资源、新工作修订与下游冻结不变

模块：语义资产；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR。

入口：`/ontology/entity-types/:id`（`entity-detail`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；有效DRAFT；本体已钉旧已发布版本。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：发布有效DRAFT
4. S4：从PUBLISHED启动新修订并改属性
5. S5：核查旧本体固定版本与历史

预期：

1. E1：发布推进不可变资源版
2. E2：新工作稿可编辑
3. E3：旧本体固定资源快照保持
4. E4：发布冲突明确拒绝

源码：[web/src/views/semantic-assets/entity-types/EntityTypeDetailPage.vue](../../../web/src/views/semantic-assets/entity-types/EntityTypeDetailPage.vue)（行231）；[web/src/views/semantic-assets/entity-types/EntityTypeDetailPage.vue](../../../web/src/views/semantic-assets/entity-types/EntityTypeDetailPage.vue)（行255）。

契约文档：[docs/development/workspace-tabs.md](../../../docs/development/workspace-tabs.md)；[docs/development/ontology-standard-mapping.md](../../../docs/development/ontology-standard-mapping.md)。

已读测试映射：

- [e2e/m3-ui-modeling-flow.spec.ts](../../../e2e/m3-ui-modeling-flow.spec.ts) · `m3-ui-modeling-flow.spec.ts › 建模链全程走界面：命名空间 → 实体类型 → 关系类型 → 业务域 → 本体`；E2E / PARTIAL_ASSERTIONS；S[3] / E[] / 角色['ADMIN']；正文行293–295；SHA-256 `24eaa6203626b26bacd3d8c5173514f1d22cc04636183389874d8a460e0c7a0b`。
  范围限制：已发布UI；缺不可变版本/下游冻结/冲突

具体未覆盖：

- S3 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“发布有效DRAFT”的完整断言。
- S4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“从PUBLISHED启动新修订并改属性”。
- S5 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“核查旧本体固定版本与历史”。
- E1 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“发布推进不可变资源版”。
- E2 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“新工作稿可编辑”。
- E3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“旧本体固定资源快照保持”。
- E4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“发布冲突明确拒绝”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0086`；本矩阵未合并运行结果。

### FE-AC-20261205-0087 · 层级、关系、规则、引用与版本历史只读

模块：语义资产；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/ontology/entity-types/:id`（`entity-detail`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；当前实体有父类/关系/规则/域/本体及历史。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：逐个打开基本/属性/层级/关系/规则/引用/历史区
4. S4：点关联对象
5. S5：重试独立标签/usage错误

预期：

1. E1：显示真实固定信息和缺失状态
2. E2：原始ID/IRI不被翻译替换
3. E3：未知引用不伪造
4. E4：长属性滚动可达

源码：[web/src/views/semantic-assets/entity-types/EntityTypeDetailPage.vue](../../../web/src/views/semantic-assets/entity-types/EntityTypeDetailPage.vue)（行203）；[web/src/views/semantic-assets/entity-types/EntityTypeDetailPage.vue](../../../web/src/views/semantic-assets/entity-types/EntityTypeDetailPage.vue)（行218）。

契约文档：[docs/development/workspace-tabs.md](../../../docs/development/workspace-tabs.md)；[docs/development/ontology-standard-mapping.md](../../../docs/development/ontology-standard-mapping.md)。

已读测试映射：

- [e2e/frontend-detail-refinements.spec.ts](../../../e2e/frontend-detail-refinements.spec.ts) · `frontend-detail-refinements.spec.ts › a bounded 200-field detail keeps every field readable and reachable without list pagination`；E2E / PARTIAL_ASSERTIONS；S[] / E[4] / 角色['ADMIN']；正文行210–245；SHA-256 `91d636cb17eff74dc3275027b76c442967b0fdcd47af09b9503cff41c334eaec`。
  范围限制：200字段全部渲染、无列表分页、末字段视口可达；其他标签不外推

具体未覆盖：

- S3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“逐个打开基本/属性/层级/关系/规则/引用/历史区”。
- S4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“点关联对象”。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“重试独立标签/usage错误”。
- E1 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“显示真实固定信息和缺失状态”。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“原始ID/IRI不被翻译替换”。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“未知引用不伪造”。
- E4 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“长属性滚动可达”的完整断言。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0087`；本矩阵未合并运行结果。

### FE-AC-20261205-0088 · 创建直接/带属性关系及端点约束

模块：语义资产；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR。

入口：`/ontology/relation-types`（`relation-types`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；两个已发布实体端点与可用namespace。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：选择端点并创建直接关系
4. S4：另建带属性关系
5. S5：填错误基数/双语字段后更正

预期：

1. E1：端点与上下限校验
2. E2：直接/带属性模式按资源初始契约保存
3. E3：创建草稿不发布

源码：[web/src/views/semantic-assets/relation-types/RelationTypesPage.vue](../../../web/src/views/semantic-assets/relation-types/RelationTypesPage.vue)（行772）；[web/src/views/semantic-assets/relation-types/components/RelationSemanticFields.vue](../../../web/src/views/semantic-assets/relation-types/components/RelationSemanticFields.vue)（行1）。

契约文档：[docs/development/workspace-tabs.md](../../../docs/development/workspace-tabs.md)；[docs/development/ontology-standard-mapping.md](../../../docs/development/ontology-standard-mapping.md)。

已读测试映射：

- [e2e/m3-ui-modeling-flow.spec.ts](../../../e2e/m3-ui-modeling-flow.spec.ts) · `m3-ui-modeling-flow.spec.ts › 建模链全程走界面：命名空间 → 实体类型 → 关系类型 → 业务域 → 本体`；E2E / PARTIAL_ASSERTIONS；S[3] / E[] / 角色['ADMIN']；正文行297–314；SHA-256 `24eaa6203626b26bacd3d8c5173514f1d22cc04636183389874d8a460e0c7a0b`。
  范围限制：直接关系端点与创建；缺带属性及非法基数

具体未覆盖：

- S3 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“选择端点并创建直接关系”的完整断言。
- S4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“另建带属性关系”。
- S5 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“填错误基数/双语字段后更正”。
- E1 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“端点与上下限校验”。
- E2 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“直接/带属性模式按资源初始契约保存”。
- E3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“创建草稿不发布”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0088`；本矩阵未合并运行结果。

### FE-AC-20261205-0089 · 编辑关系基数、OWL特征、逆关系与定义

模块：语义资产；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR。

入口：`/ontology/relation-types`（`relation-types`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；DRAFT关系；可用逆关系；当前edit_revision。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：修改双端基数和functional/inverseFunctional/symmetric/transitive
4. S4：设置逆关系及定义
5. S5：非法兄弟字段修正后保存

预期：

1. E1：保持基数与OWL语义独立
2. E2：更正两端错误可清理
3. E3：一次保存
4. E4：失败保留输入
5. E5：不改不可变带属性模式

源码：[web/src/views/semantic-assets/relation-types/RelationTypesPage.vue](../../../web/src/views/semantic-assets/relation-types/RelationTypesPage.vue)（行833）；[web/src/views/semantic-assets/relation-types/RelationTypesPage.vue](../../../web/src/views/semantic-assets/relation-types/RelationTypesPage.vue)（行897）；[web/src/views/semantic-assets/relation-types/components/RelationSemanticFields.vue](../../../web/src/views/semantic-assets/relation-types/components/RelationSemanticFields.vue)（行1）。

契约文档：[docs/development/workspace-tabs.md](../../../docs/development/workspace-tabs.md)；[docs/development/ontology-standard-mapping.md](../../../docs/development/ontology-standard-mapping.md)。

已读测试映射：

- [e2e/relation-edit-lifecycle.spec.ts](../../../e2e/relation-edit-lifecycle.spec.ts) · `relation-edit-lifecycle.spec.ts › relation cardinality corrections clear both field errors before a single valid write`；E2E / PARTIAL_ASSERTIONS；S[5] / E[2, 3] / 角色['ADMIN']；正文行8–58；SHA-256 `a70f55f7e9140aafbf9a0b07ae46714d174167d267566b1b96c5f5c6e4cbc05a`。
  范围限制：仅基数双字段清错/单写；OWL、逆关系、不可变模式及EDITOR未覆盖

具体未覆盖：

- S3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“修改双端基数和functional/inverseFunctional/symmetric/transitive”。
- S4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“设置逆关系及定义”。
- S5 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“非法兄弟字段修正后保存”的完整断言。
- E1 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“保持基数与OWL语义独立”。
- E2 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“更正两端错误可清理”的完整断言。
- E3 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“一次保存”的完整断言。
- E4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“失败保留输入”。
- E5 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“不改不可变带属性模式”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0089`；本矩阵未合并运行结果。

### FE-AC-20261205-0090 · 关系编辑迟到读取、改名事务与忙碌保护

模块：语义资产；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR。

入口：`/ontology/relation-types`（`relation-types`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；两个关系编辑窗口按先后切换；可控保存失败。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：快速开A/B编辑并释放旧A响应
4. S4：提交重名同时修改其他字段
5. S5：保存中关闭再修正重试

预期：

1. E1：只接受B
2. E2：改名失败没有部分字段落库
3. E3：忙碌不能关闭
4. E4：重试归原resource/edit_revision

源码：[web/src/views/semantic-assets/relation-types/RelationTypesPage.vue](../../../web/src/views/semantic-assets/relation-types/RelationTypesPage.vue)（行833）；[web/src/views/semantic-assets/relation-types/RelationTypesPage.vue](../../../web/src/views/semantic-assets/relation-types/RelationTypesPage.vue)（行897）。

契约文档：[docs/development/workspace-tabs.md](../../../docs/development/workspace-tabs.md)；[docs/development/ontology-standard-mapping.md](../../../docs/development/ontology-standard-mapping.md)。

已读测试映射：

- [e2e/relation-edit-lifecycle.spec.ts](../../../e2e/relation-edit-lifecycle.spec.ts) · `relation-edit-lifecycle.spec.ts › late relation edit reads preserve the selected draft and save only its resource`；E2E / PARTIAL_ASSERTIONS；S[3] / E[1] / 角色['ADMIN']；正文行188–251；SHA-256 `a70f55f7e9140aafbf9a0b07ae46714d174167d267566b1b96c5f5c6e4cbc05a`。
  范围限制：A/B迟到读与仅写B；缺忙碌关闭
- [e2e/relation-edit-lifecycle.spec.ts](../../../e2e/relation-edit-lifecycle.spec.ts) · `relation-edit-lifecycle.spec.ts › F03 failed rename saves no partial fields and a corrected name retries with the same edit revision`；E2E / PARTIAL_ASSERTIONS；S[4] / E[2, 4] / 角色['ADMIN']；正文行129–186；SHA-256 `a70f55f7e9140aafbf9a0b07ae46714d174167d267566b1b96c5f5c6e4cbc05a`。
  范围限制：重名422无部分更新且同token纠正；缺保存中关闭及EDITOR

具体未覆盖：

- S3 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“快速开A/B编辑并释放旧A响应”的完整断言。
- S4 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“提交重名同时修改其他字段”的完整断言。
- S5 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“保存中关闭再修正重试”。
- E1 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“只接受B”的完整断言。
- E2 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“改名失败没有部分字段落库”的完整断言。
- E3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“忙碌不能关闭”。
- E4 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“重试归原resource/edit_revision”的完整断言。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0090`；本矩阵未合并运行结果。

### FE-AC-20261205-0091 · 关系筛选、发布刷新、卡片详情分页

模块：语义资产；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/ontology/relation-types`（`relation-types`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；超过40关系且域成员跨页；有端点标签读取错误。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：搜索/域/状态筛选及清空重置
4. S4：切表格/卡片和容量
5. S5：重试当前窗口详情与刷新发布信息

预期：

1. E1：只加载当前真实窗口详情
2. E2：域响应迟到不污染
3. E3：错误可重试不伪造端点
4. E4：筛选与URL上下文保留

源码：[web/src/views/semantic-assets/relation-types/RelationTypesPage.vue](../../../web/src/views/semantic-assets/relation-types/RelationTypesPage.vue)（行679）；[web/src/views/semantic-assets/relation-types/RelationTypesPage.vue](../../../web/src/views/semantic-assets/relation-types/RelationTypesPage.vue)（行724）；[web/src/views/semantic-assets/relation-types/RelationTypesPage.vue](../../../web/src/views/semantic-assets/relation-types/RelationTypesPage.vue)（行1017）。

契约文档：[docs/development/workspace-tabs.md](../../../docs/development/workspace-tabs.md)；[docs/development/ontology-standard-mapping.md](../../../docs/development/ontology-standard-mapping.md)。

已读测试映射：

- [e2e/frontend-detail-refinements.spec.ts](../../../e2e/frontend-detail-refinements.spec.ts) · `frontend-detail-refinements.spec.ts › corrects pages, retains return context and loads the current relation card window`；E2E / PARTIAL_ASSERTIONS；S[4] / E[] / 角色['ADMIN']；正文行247–297；SHA-256 `91d636cb17eff74dc3275027b76c442967b0fdcd47af09b9503cff41c334eaec`。
  局部已验：E1卡片20/20/5窗口和50容量45条，末页端点无问号；未验证只发当前页请求。

具体未覆盖：

- S3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“搜索/域/状态筛选及清空重置”。
- S4 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“切表格/卡片和容量”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“重试当前窗口详情与刷新发布信息”。
- E1 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“只加载当前真实窗口详情”。 本项仅已验证这些片段：E1卡片20/20/5窗口和50容量45条，末页端点无问号；未验证只发当前页请求。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“域响应迟到不污染”。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“错误可重试不伪造端点”。
- E4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“筛选与URL上下文保留”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0091`；本矩阵未合并运行结果。

### FE-AC-20261205-0092 · 关系发布和删除

模块：语义资产；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR。

入口：`/ontology/relation-types`（`relation-types`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；有效DRAFT、被引用关系及未使用关系。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：发布有效关系
4. S4：对引用关系尝试删除
5. S5：确认未使用关系删除并刷新

预期：

1. E1：发布冻结端点和语义
2. E2：引用删除拒绝
3. E3：未使用资源删成功
4. E4：失败可理解并保留列表

源码：[web/src/views/semantic-assets/relation-types/RelationTypesPage.vue](../../../web/src/views/semantic-assets/relation-types/RelationTypesPage.vue)（行970）；[web/src/views/semantic-assets/relation-types/RelationTypesPage.vue](../../../web/src/views/semantic-assets/relation-types/RelationTypesPage.vue)（行997）。

契约文档：[docs/development/workspace-tabs.md](../../../docs/development/workspace-tabs.md)；[docs/development/ontology-standard-mapping.md](../../../docs/development/ontology-standard-mapping.md)。

已读测试映射：

- [e2e/m3-ui-modeling-flow.spec.ts](../../../e2e/m3-ui-modeling-flow.spec.ts) · `m3-ui-modeling-flow.spec.ts › 建模链全程走界面：命名空间 → 实体类型 → 关系类型 → 业务域 → 本体`；E2E / PARTIAL_ASSERTIONS；S[3, 5] / E[3] / 角色['ADMIN']；正文行305–314；SHA-256 `24eaa6203626b26bacd3d8c5173514f1d22cc04636183389874d8a460e0c7a0b`。
  范围限制：发布及未引用删除；缺语义冻结/引用/失败

具体未覆盖：

- S3 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“发布有效关系”的完整断言。
- S4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“对引用关系尝试删除”。
- S5 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“确认未使用关系删除并刷新”的完整断言。
- E1 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“发布冻结端点和语义”。
- E2 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“引用删除拒绝”。
- E3 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“未使用资源删成功”的完整断言。
- E4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“失败可理解并保留列表”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0092`；本矩阵未合并运行结果。

### FE-AC-20261205-0093 · 关系详情端点、属性、OWL、规则与冻结引用

模块：语义资产；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/ontology/relation-types/:id`（`relation-detail`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；直接/带属性关系；父端点/usage缺失可控。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：逐项查看双语定义、端点、基数/OWL和属性
4. S4：查看规则、域/本体引用与历史
5. S5：故障重试端点标签与usage

预期：

1. E1：类型标签故障不阻塞其他详情
2. E2：属性与完整约束可达
3. E3：固定版本明确
4. E4：已发布只读

源码：[web/src/views/semantic-assets/relation-types/RelationTypeDetailPage.vue](../../../web/src/views/semantic-assets/relation-types/RelationTypeDetailPage.vue)（行124）；[web/src/views/semantic-assets/relation-types/RelationTypeDetailPage.vue](../../../web/src/views/semantic-assets/relation-types/RelationTypeDetailPage.vue)（行157）。

契约文档：[docs/development/workspace-tabs.md](../../../docs/development/workspace-tabs.md)；[docs/development/ontology-standard-mapping.md](../../../docs/development/ontology-standard-mapping.md)。

已读测试映射：

- [e2e/ui-polish.spec.ts](../../../e2e/ui-polish.spec.ts) · `ui-polish.spec.ts › long relation details retain all fields in a narrow desktop`；E2E / PARTIAL_ASSERTIONS；S[] / E[] / 角色['ADMIN']；正文行470–509；SHA-256 `bebbe89762ee89a0c509ede9757c896ac8fd8f7ffad1d3fad5c1a3d075daada9`。
  局部已验：长关系label在1024视口无水平溢出；不代表OWL/规则/属性全部覆盖。
- [e2e/frontend-detail-refinements.spec.ts](../../../e2e/frontend-detail-refinements.spec.ts) · `frontend-detail-refinements.spec.ts › delete waits and retains failures; form Enter submits and labels can retry`；E2E / PARTIAL_ASSERTIONS；S[] / E[1] / 角色['ADMIN']；正文行355–414；SHA-256 `91d636cb17eff74dc3275027b76c442967b0fdcd47af09b9503cff41c334eaec`。
  局部已验：S5关系类型标签503、独立重试消失且恢复标签；usage未覆盖。

具体未覆盖：

- S3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“逐项查看双语定义、端点、基数/OWL和属性”。
- S4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“查看规则、域/本体引用与历史”。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“故障重试端点标签与usage”。 本项仅已验证这些片段：S5关系类型标签503、独立重试消失且恢复标签；usage未覆盖。
- E1 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“类型标签故障不阻塞其他详情”的完整断言。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“属性与完整约束可达”。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“固定版本明确”。
- E4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“已发布只读”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0093`；本矩阵未合并运行结果。

### FE-AC-20261205-0094 · 详情编辑跳转与返回不重复编辑命令

模块：语义资产；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR。

入口：`/ontology/relation-types/:id`（`relation-detail`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；可写DRAFT；来源列表含完整筛选和edit参数。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：从详情编辑进入列表编辑器
4. S4：保存或取消后返回详情
5. S5：返回来源列表

预期：

1. E1：edit指令被消费
2. E2：不会返回又重复打开
3. E3：原q/status/domain/page/size/view保留

源码：[web/src/views/semantic-assets/relation-types/RelationTypeDetailPage.vue](../../../web/src/views/semantic-assets/relation-types/RelationTypeDetailPage.vue)（行1）。

契约文档：[docs/development/workspace-tabs.md](../../../docs/development/workspace-tabs.md)；[docs/development/ontology-standard-mapping.md](../../../docs/development/ontology-standard-mapping.md)。

已读测试映射：

- [e2e/relation-edit-lifecycle.spec.ts](../../../e2e/relation-edit-lifecycle.spec.ts) · `relation-edit-lifecycle.spec.ts › a saving relation editor blocks closing and completes the submitted rename on the original resource`；E2E / PARTIAL_ASSERTIONS；S[] / E[] / 角色['ADMIN']；正文行60–127；SHA-256 `a70f55f7e9140aafbf9a0b07ae46714d174167d267566b1b96c5f5c6e4cbc05a`。
  局部已验：列表进入编辑、保存中禁关、原资源改名成功；不是详情edit命令消费/返回流程。

具体未覆盖：

- S3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“从详情编辑进入列表编辑器”。
- S4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“保存或取消后返回详情”。
- S5 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“返回来源列表”。
- E1 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“edit指令被消费”。
- E2 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“不会返回又重复打开”。
- E3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“原q/status/domain/page/size/view保留”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0094`；本矩阵未合并运行结果。

### FE-AC-20261205-0095 · 详情发布与新修订

模块：语义资产；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR。

入口：`/ontology/relation-types/:id`（`relation-detail`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；有效草稿和已发布关系各一。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：发布草稿
4. S4：启动已发布关系新修订
5. S5：核对历史本体固定引用

预期：

1. E1：新工作修订可编辑
2. E2：发布史不覆写
3. E3：冻结引用不自动升级
4. E4：冲突拒绝

源码：[web/src/views/semantic-assets/relation-types/RelationTypeDetailPage.vue](../../../web/src/views/semantic-assets/relation-types/RelationTypeDetailPage.vue)（行199）；[web/src/views/semantic-assets/relation-types/RelationTypeDetailPage.vue](../../../web/src/views/semantic-assets/relation-types/RelationTypeDetailPage.vue)（行221）。

契约文档：[docs/development/workspace-tabs.md](../../../docs/development/workspace-tabs.md)；[docs/development/ontology-standard-mapping.md](../../../docs/development/ontology-standard-mapping.md)。

已读测试映射：

- [web/src/views/semantic-assets/relation-types/**tests**/c1-migration.test.mjs](../../../web/src/views/semantic-assets/relation-types/__tests__/c1-migration.test.mjs) · `relation detail publication finishes loading after refresh and an obsolete revision cannot unlock a newer write`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[3, 4] / E[] / 角色['EDITOR']；正文行255–300；SHA-256 `02c475548d31a23c1b9301fea5261297aa12db2de85cc3ff102b91c37e184a77`。
  局部已验：E4旧关系修订409被正确隔离；未测试当前关系409拒绝后的可见状态。
  范围限制：EDITOR启动关系1的新修订，导航关系2发布，旧409不能清理新busy/error；不证明新修订可编辑、历史发布不覆写或下游pin不变。

具体未覆盖：

- S3 · ADMIN：已在EDITOR角色核对本项；仍缺ADMIN角色下“发布草稿”的完整断言。
- S4 · ADMIN：已在EDITOR角色核对本项；仍缺ADMIN角色下“启动已发布关系新修订”的完整断言。
- S5 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“核对历史本体固定引用”。
- E1 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“新工作修订可编辑”。
- E2 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“发布史不覆写”。
- E3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“冻结引用不自动升级”。
- E4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“冲突拒绝”。 本项仅已验证这些片段：E4旧关系修订409被正确隔离；未测试当前关系409拒绝后的可见状态。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0095`；本矩阵未合并运行结果。

### FE-AC-20261205-0096 · 创建层级业务域与修改双语元数据

模块：语义资产；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR。

入口：`/ontology/domains`（`domains`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；父域存在；虚构新域机器名。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：创建子域并填双语定义
4. S4：编辑当前域基本信息
5. S5：输入重复/非法名或无效父域

预期：

1. E1：元数据校验
2. E2：机器名创建后不可改
3. E3：父关系正确
4. E4：失败保留草稿且只更新当前选中域

源码：[web/src/views/semantic-assets/business-domains/BusinessDomainsPage.vue](../../../web/src/views/semantic-assets/business-domains/BusinessDomainsPage.vue)（行478）；[web/src/views/semantic-assets/business-domains/BusinessDomainsPage.vue](../../../web/src/views/semantic-assets/business-domains/BusinessDomainsPage.vue)（行529）。

契约文档：[docs/development/workspace-tabs.md](../../../docs/development/workspace-tabs.md)；[docs/development/ontology-standard-mapping.md](../../../docs/development/ontology-standard-mapping.md)。

已读测试映射：

- [e2e/m3-ui-modeling-flow.spec.ts](../../../e2e/m3-ui-modeling-flow.spec.ts) · `m3-ui-modeling-flow.spec.ts › 建模链全程走界面：命名空间 → 实体类型 → 关系类型 → 业务域 → 本体`；E2E / PARTIAL_ASSERTIONS；S[] / E[] / 角色['ADMIN']；正文行316–321；SHA-256 `24eaa6203626b26bacd3d8c5173514f1d22cc04636183389874d8a460e0c7a0b`。
  范围限制：顶级域创建；缺子域/编辑/非法父关系

具体未覆盖：

- S3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“创建子域并填双语定义”。
- S4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“编辑当前域基本信息”。
- S5 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“输入重复/非法名或无效父域”。
- E1 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“元数据校验”。
- E2 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“机器名创建后不可改”。
- E3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“父关系正确”。
- E4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“失败保留草稿且只更新当前选中域”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0096`；本矩阵未合并运行结果。

### FE-AC-20261205-0097 · 域成员添加/移除及引用成员标志

模块：语义资产；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR。

入口：`/ontology/domains`（`domains`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；已发布实体/关系可加入；当前域DRAFT。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：选实体/关系加入并切as_ref
4. S4：移除指定成员并取消/确认
5. S5：另一会话修改后再操作

预期：

1. E1：成员身份/引用标志正确
2. E2：用最新detail token
3. E3：过期冲突保留输入并可刷新
4. E4：不丢其他成员

源码：[web/src/views/semantic-assets/business-domains/BusinessDomainsPage.vue](../../../web/src/views/semantic-assets/business-domains/BusinessDomainsPage.vue)（行306）；[web/src/views/semantic-assets/business-domains/BusinessDomainsPage.vue](../../../web/src/views/semantic-assets/business-domains/BusinessDomainsPage.vue)（行323）；[web/src/views/semantic-assets/business-domains/BusinessDomainsPage.vue](../../../web/src/views/semantic-assets/business-domains/BusinessDomainsPage.vue)（行221）。

契约文档：[docs/development/workspace-tabs.md](../../../docs/development/workspace-tabs.md)；[docs/development/ontology-standard-mapping.md](../../../docs/development/ontology-standard-mapping.md)。

已读测试映射：

- [e2e/domain-member-revision.spec.ts](../../../e2e/domain-member-revision.spec.ts) · `domain-member-revision.spec.ts › API-02 a domain changed after list display supplies the fresh detail token to page member additions @real-api`；E2E / PARTIAL_ASSERTIONS；S[] / E[2] / 角色['ADMIN']；正文行85–151；SHA-256 `989448262a0b4afdc1640ec60118300839df1fe71cc03f5598599bb960cb2e71`。
  范围限制：实体成员最新detail token；缺关系/as_ref/移除及其他成员保留
- [e2e/m3-ui-modeling-flow.spec.ts](../../../e2e/m3-ui-modeling-flow.spec.ts) · `m3-ui-modeling-flow.spec.ts › 建模链全程走界面：命名空间 → 实体类型 → 关系类型 → 业务域 → 本体`；E2E / PARTIAL_ASSERTIONS；S[] / E[] / 角色['ADMIN']；正文行322–347；SHA-256 `24eaa6203626b26bacd3d8c5173514f1d22cc04636183389874d8a460e0c7a0b`。
  范围限制：加入三成员可见；缺as_ref/移除/并发

具体未覆盖：

- S3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“选实体/关系加入并切as_ref”。
- S4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“移除指定成员并取消/确认”。
- S5 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“另一会话修改后再操作”。
- E1 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“成员身份/引用标志正确”。
- E2 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“用最新detail token”的完整断言。
- E3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“过期冲突保留输入并可刷新”。
- E4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“不丢其他成员”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0097`；本矩阵未合并运行结果。

### FE-AC-20261205-0098 · 域发布检查、空域阻断与固定版本发布

模块：语义资产；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR。

入口：`/ontology/domains`（`domains`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；空域与含有效已发布成员域。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：检查空域并尝试发布
4. S4：添加已发布成员后检查
5. S5：发布并读固定成员版本

预期：

1. E1：空域明确缺前提
2. E2：校验结果真实
3. E3：发布冻结成员版，不能拿列表旧token冒充最新

源码：[web/src/views/semantic-assets/business-domains/BusinessDomainsPage.vue](../../../web/src/views/semantic-assets/business-domains/BusinessDomainsPage.vue)（行348）；[web/src/views/semantic-assets/business-domains/BusinessDomainsPage.vue](../../../web/src/views/semantic-assets/business-domains/BusinessDomainsPage.vue)（行348）。

契约文档：[docs/development/workspace-tabs.md](../../../docs/development/workspace-tabs.md)；[docs/development/ontology-standard-mapping.md](../../../docs/development/ontology-standard-mapping.md)。

已读测试映射：

- [e2e/functional-closure.spec.ts](../../../e2e/functional-closure.spec.ts) · `functional-closure.spec.ts › F04 an empty domain reports the missing prerequisite and can publish after adding a published member`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1, 2] / 角色['ADMIN']；正文行72–101；SHA-256 `25345d1f53258fde3212cf5dad5aa603b05ebfdfd9d6b09f1c0f6c711e3cac60`。
  范围限制：空域检查失败，添加已发布成员后检查/发布成功；未读取固定成员版本。
- [e2e/domain-member-revision.spec.ts](../../../e2e/domain-member-revision.spec.ts) · `domain-member-revision.spec.ts › API-02 another session changes displayed members, stale publication returns 409 without a version and requires refresh @real-api`；E2E / PARTIAL_ASSERTIONS；S[] / E[] / 角色['ADMIN']；正文行205–318；SHA-256 `989448262a0b4afdc1640ec60118300839df1fe71cc03f5598599bb960cb2e71`。
  范围限制：发布409/零版本/刷新后发布；未读固定成员版本payload

具体未覆盖：

- S3 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“检查空域并尝试发布”的完整断言。
- S4 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“添加已发布成员后检查”的完整断言。
- S5 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“发布并读固定成员版本”。
- E1 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“空域明确缺前提”的完整断言。
- E2 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“校验结果真实”的完整断言。
- E3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“发布冻结成员版，不能拿列表旧token冒充最新”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0098`；本矩阵未合并运行结果。

### FE-AC-20261205-0099 · 域树选择、删除与并发归属

模块：语义资产；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/ontology/domains`（`domains`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；多层域树；存在被引用/可删域。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：切换域与刷新成员
4. S4：写角色对受引用域和未引用域删除
5. S5：释放旧选择响应

预期：

1. E1：树选中身份/字段归当前域
2. E2：被引用拒绝
3. E3：成功删除后选择恢复合理
4. E4：迟到请求不覆盖

源码：[web/src/views/semantic-assets/business-domains/BusinessDomainsPage.vue](../../../web/src/views/semantic-assets/business-domains/BusinessDomainsPage.vue)（行412）；[web/src/views/semantic-assets/business-domains/BusinessDomainsPage.vue](../../../web/src/views/semantic-assets/business-domains/BusinessDomainsPage.vue)（行259）；[web/src/views/semantic-assets/business-domains/BusinessDomainsPage.vue](../../../web/src/views/semantic-assets/business-domains/BusinessDomainsPage.vue)（行328）。

契约文档：[docs/development/workspace-tabs.md](../../../docs/development/workspace-tabs.md)；[docs/development/ontology-standard-mapping.md](../../../docs/development/ontology-standard-mapping.md)。

已读测试映射：

- [e2e/m3-ui-modeling-flow.spec.ts](../../../e2e/m3-ui-modeling-flow.spec.ts) · `m3-ui-modeling-flow.spec.ts › 建模链全程走界面：命名空间 → 实体类型 → 关系类型 → 业务域 → 本体`；E2E / PARTIAL_ASSERTIONS；S[] / E[] / 角色['ADMIN']；正文行348–355；SHA-256 `24eaa6203626b26bacd3d8c5173514f1d22cc04636183389874d8a460e0c7a0b`。
  范围限制：域删除成功通知；缺保护/选择/迟到请求

具体未覆盖：

- S3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“切换域与刷新成员”。
- S4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“写角色对受引用域和未引用域删除”。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“释放旧选择响应”。
- E1 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“树选中身份/字段归当前域”。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“被引用拒绝”。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“成功删除后选择恢复合理”。
- E4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“迟到请求不覆盖”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS；VIEWER仅可选择与读取，删除需写角色。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0099`；本矩阵未合并运行结果。

### FE-AC-20261205-0100 · 创建/编辑动态词条与双语定义

模块：资产配置；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR。

入口：`/governance/enum-dictionaries`（`enum-dictionaries`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；可写字典；动态entries含至少一项。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：填重复值及缺必填标签
4. S4：新增/删除动态行并修正
5. S5：提交失败后保存

预期：

1. E1：重复/缺项不写
2. E2：删除动态行清理兄弟错误
3. E3：机器名不可变
4. E4：失败保留输入
5. E5：成功生成新字典版

源码：[web/src/views/semantic-assets/configuration/enum-dictionaries/EnumDictionariesPage.vue](../../../web/src/views/semantic-assets/configuration/enum-dictionaries/EnumDictionariesPage.vue)（行247）；[web/src/views/semantic-assets/configuration/enum-dictionaries/EnumDictionariesPage.vue](../../../web/src/views/semantic-assets/configuration/enum-dictionaries/EnumDictionariesPage.vue)（行262）；[web/src/views/semantic-assets/configuration/enum-dictionaries/EnumDictionariesPage.vue](../../../web/src/views/semantic-assets/configuration/enum-dictionaries/EnumDictionariesPage.vue)（行310）；[web/src/views/semantic-assets/configuration/enum-dictionaries/EnumDictionariesPage.vue](../../../web/src/views/semantic-assets/configuration/enum-dictionaries/EnumDictionariesPage.vue)（行343）。

契约文档：[docs/development/ontology-standard-mapping.md](../../../docs/development/ontology-standard-mapping.md)；[docs/adr/0004-frozen-restore-and-fusion.md](../../../docs/adr/0004-frozen-restore-and-fusion.md)。

已读测试映射：

- [e2e/design-system-c1-fields.spec.ts](../../../e2e/design-system-c1-fields.spec.ts) · `design-system-c1-fields.spec.ts › dictionary dynamic fields focus invalid input, clear duplicates after row removal and retain failed drafts`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1, 2, 4] / 角色['ADMIN']；正文行177–237；SHA-256 `cf4d3b4c4c10e43e39288731ddc9e490c3f58bac97f635bbbb1bae79ac84d4c6`。
  范围限制：动态行重复/必填与失败保留；无成功版本和机器名不可变

具体未覆盖：

- S3 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“填重复值及缺必填标签”的完整断言。
- S4 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“新增/删除动态行并修正”的完整断言。
- S5 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“提交失败后保存”。
- E1 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“重复/缺项不写”的完整断言。
- E2 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“删除动态行清理兄弟错误”的完整断言。
- E3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“机器名不可变”。
- E4 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“失败保留输入”的完整断言。
- E5 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“成功生成新字典版”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0100`；本矩阵未合并运行结果。

### FE-AC-20261205-0101 · 字典历史版本与引用属性

模块：资产配置；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/governance/enum-dictionaries`（`enum-dictionaries`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；字典有历史版本与绑定属性。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：打开详情/编辑抽屉各页签
4. S4：查看当前词条与历史版
5. S5：检查资源属性固定版本和最新版本提示

预期：

1. E1：历史不可修改
2. E2：绑定版与最新不同明确展示
3. E3：详情读取失败可重试，不能静默替代历史

源码：[web/src/views/semantic-assets/configuration/enum-dictionaries/EnumDictionariesPage.vue](../../../web/src/views/semantic-assets/configuration/enum-dictionaries/EnumDictionariesPage.vue)（行262）。

契约文档：[docs/development/ontology-standard-mapping.md](../../../docs/development/ontology-standard-mapping.md)；[docs/adr/0004-frozen-restore-and-fusion.md](../../../docs/adr/0004-frozen-restore-and-fusion.md)。

已读测试映射：

- [e2e/governance-redesign.browser.ts](../../../e2e/governance-redesign.browser.ts) · `governance-redesign.browser.ts › EDITOR sees grouped clauses, frozen enum history, and template preview before creation`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['EDITOR']；正文行206–257；SHA-256 `1f810948979e7d03587a4b5594e05b887e94bb0ce0e9d7578592b9fc9ee0f3fc`。
  范围限制：历史只读无save；未属性固定版本提示/读取故障。

具体未覆盖：

- S3 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“打开详情/编辑抽屉各页签”的完整断言。
- S4 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“查看当前词条与历史版”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“检查资源属性固定版本和最新版本提示”。
- E1 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“历史不可修改”的完整断言。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“绑定版与最新不同明确展示”。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“详情读取失败可重试，不能静默替代历史”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0101`；本矩阵未合并运行结果。

### FE-AC-20261205-0102 · 字典删除和使用中词条保护

模块：资产配置；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR。

入口：`/governance/enum-dictionaries`（`enum-dictionaries`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；被引用字典及正在使用的词条；未引用字典。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：删除在用词条
4. S4：删除整个被引用字典
5. S5：确认删除未引用字典

预期：

1. E1：引用保护明确拒绝
2. E2：不能删后伪造成功
3. E3：未引用删除可刷新

源码：[web/src/views/semantic-assets/configuration/enum-dictionaries/EnumDictionariesPage.vue](../../../web/src/views/semantic-assets/configuration/enum-dictionaries/EnumDictionariesPage.vue)（行310）；[web/src/views/semantic-assets/configuration/enum-dictionaries/EnumDictionariesPage.vue](../../../web/src/views/semantic-assets/configuration/enum-dictionaries/EnumDictionariesPage.vue)（行310）。

契约文档：[docs/development/ontology-standard-mapping.md](../../../docs/development/ontology-standard-mapping.md)；[docs/adr/0004-frozen-restore-and-fusion.md](../../../docs/adr/0004-frozen-restore-and-fusion.md)。

已读测试映射：

- [web/src/views/semantic-assets/configuration/**tests**/enum-dictionaries.test.mjs](../../../web/src/views/semantic-assets/configuration/__tests__/enum-dictionaries.test.mjs) · `dictionary create/update/delete use current saved revision and expose in-use conflicts`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[4] / E[] / 角色['EDITOR']；正文行404–438；SHA-256 `9888a412047b3670ef047d4efc218730e6b27e8fd91a1472ed6c745aaa394bf7`。
  局部已验：E1字典在用拒绝可读；未删除在用词条或未引用字典。

具体未覆盖：

- S3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“删除在用词条”。
- S4 · ADMIN：已在EDITOR角色核对本项；仍缺ADMIN角色下“删除整个被引用字典”的完整断言。
- S5 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“确认删除未引用字典”。
- E1 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“引用保护明确拒绝”。 本项仅已验证这些片段：E1字典在用拒绝可读；未删除在用词条或未引用字典。
- E2 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“不能删后伪造成功”。
- E3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“未引用删除可刷新”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0102`；本矩阵未合并运行结果。

### FE-AC-20261205-0103 · 字典搜索、排序、分页及URL恢复

模块：资产配置；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/governance/enum-dictionaries`（`enum-dictionaries`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；多页字典；q/sort/page/size与不相关query。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：筛选排序切容量
4. S4：清空与重置
5. S5：刷新和前进后退

预期：

1. E1：真实远端total
2. E2：清空保留其他条件，重置恢复默认
3. E3：URL非法容量纠正
4. E4：迟到读不覆盖

源码：[web/src/views/semantic-assets/configuration/enum-dictionaries/EnumDictionariesPage.vue](../../../web/src/views/semantic-assets/configuration/enum-dictionaries/EnumDictionariesPage.vue)（行222）；[web/src/views/semantic-assets/configuration/enum-dictionaries/EnumDictionariesPage.vue](../../../web/src/views/semantic-assets/configuration/enum-dictionaries/EnumDictionariesPage.vue)（行235）；[web/src/views/semantic-assets/configuration/enum-dictionaries/EnumDictionariesPage.vue](../../../web/src/views/semantic-assets/configuration/enum-dictionaries/EnumDictionariesPage.vue)（行424）。

契约文档：[docs/development/ontology-standard-mapping.md](../../../docs/development/ontology-standard-mapping.md)；[docs/adr/0004-frozen-restore-and-fusion.md](../../../docs/adr/0004-frozen-restore-and-fusion.md)。

已读测试映射：

- [web/src/views/semantic-assets/configuration/**tests**/enum-dictionaries.test.mjs](../../../web/src/views/semantic-assets/configuration/__tests__/enum-dictionaries.test.mjs) · `obsolete dictionary list successes and errors cannot overwrite the current search or loading state`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[] / E[4] / 角色['EDITOR']；正文行235–267；SHA-256 `9888a412047b3670ef047d4efc218730e6b27e8fd91a1472ed6c745aaa394bf7`。
  范围限制：精确API参数和route query；无非法容量纠正与刷新/前进后退
- [web/src/views/semantic-assets/configuration/**tests**/enum-dictionaries.test.mjs](../../../web/src/views/semantic-assets/configuration/__tests__/enum-dictionaries.test.mjs) · `dictionary reset handler clears query, sort and page in one request and preserves unrelated route state`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[4] / E[] / 角色['EDITOR']；正文行289–312；SHA-256 `9888a412047b3670ef047d4efc218730e6b27e8fd91a1472ed6c745aaa394bf7`。
  范围限制：精确API参数和route query；无非法容量纠正与刷新/前进后退
- [web/src/views/semantic-assets/configuration/**tests**/enum-dictionaries.test.mjs](../../../web/src/views/semantic-assets/configuration/__tests__/enum-dictionaries.test.mjs) · `dictionary clear and submit handlers retain the original sort and load once per action`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[4] / E[2] / 角色['EDITOR']；正文行343–377；SHA-256 `9888a412047b3670ef047d4efc218730e6b27e8fd91a1472ed6c745aaa394bf7`。
  范围限制：精确API参数和route query；无非法容量纠正与刷新/前进后退

具体未覆盖：

- S3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“筛选排序切容量”。
- S4 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“清空与重置”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“刷新和前进后退”。
- E1 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“真实远端total”。
- E2 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“清空保留其他条件，重置恢复默认”的完整断言。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“URL非法容量纠正”。
- E4 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“迟到读不覆盖”的完整断言。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0103`；本矩阵未合并运行结果。

### FE-AC-20261205-0104 · 创建模板、来源本体与固定资源清单

模块：资产配置；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR。

入口：`/governance/templates`（`assembly-templates`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；已发布本体/资源；虚构新模板。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：从本体创建模板或手动填写元数据
4. S4：添加/移除资源并选择固定版本
5. S5：修正必填/过期引用后保存

预期：

1. E1：来源本体修订与资源版本被钉住
2. E2：未知依赖拒绝
3. E3：保存失败保留草稿
4. E4：不自动装配本体

源码：[web/src/views/semantic-assets/configuration/assembly-templates/AssemblyTemplatesPage.vue](../../../web/src/views/semantic-assets/configuration/assembly-templates/AssemblyTemplatesPage.vue)（行368）；[web/src/views/semantic-assets/configuration/assembly-templates/AssemblyTemplatesPage.vue](../../../web/src/views/semantic-assets/configuration/assembly-templates/AssemblyTemplatesPage.vue)（行385）；[web/src/views/semantic-assets/configuration/assembly-templates/AssemblyTemplatesPage.vue](../../../web/src/views/semantic-assets/configuration/assembly-templates/AssemblyTemplatesPage.vue)（行436）。

契约文档：[docs/development/ontology-standard-mapping.md](../../../docs/development/ontology-standard-mapping.md)；[docs/adr/0004-frozen-restore-and-fusion.md](../../../docs/adr/0004-frozen-restore-and-fusion.md)。

已读测试映射：

- [e2e/design-system-c1-fields.spec.ts](../../../e2e/design-system-c1-fields.spec.ts) · `design-system-c1-fields.spec.ts › template metadata fields block invalid writes and retain the draft after a failed save`；E2E / PARTIAL_ASSERTIONS；S[] / E[3] / 角色['ADMIN']；正文行11–71；SHA-256 `cf4d3b4c4c10e43e39288731ddc9e490c3f58bac97f635bbbb1bae79ac84d4c6`。
  局部已验：S3手动空资源模板创建；S5缺名/超长零写→503保留→重试成功；未覆盖过期引用。
- [web/src/views/semantic-assets/configuration/**tests**/assembly-templates.test.mjs](../../../web/src/views/semantic-assets/configuration/__tests__/assembly-templates.test.mjs) · `resource and ontology selections retain numeric versions; missing member versions prevent instantiation`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[] / E[] / 角色['EDITOR']；正文行262–300；SHA-256 `8a64b0f0b04ec9281d00eca06f304543f5f07e3d236004345a0a47b067bbf709`。
  局部已验：S4资源11固定rev2；S3来源本体5/rev4；缺资源rev99阻止实例化，非创建保存拒绝。

具体未覆盖：

- S3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“从本体创建模板或手动填写元数据”。 本项仅已验证这些片段：S3手动空资源模板创建；S5缺名/超长零写→503保留→重试成功；未覆盖过期引用；S4资源11固定rev2；S3来源本体5/rev4；缺资源rev99阻止实例化，非创建保存拒绝。
- S4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“添加/移除资源并选择固定版本”。 本项仅已验证这些片段：S4资源11固定rev2；S3来源本体5/rev4；缺资源rev99阻止实例化，非创建保存拒绝。
- S5 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“修正必填/过期引用后保存”。 本项仅已验证这些片段：S3手动空资源模板创建；S5缺名/超长零写→503保留→重试成功；未覆盖过期引用。
- E1 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“来源本体修订与资源版本被钉住”。
- E2 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“未知依赖拒绝”。
- E3 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“保存失败保留草稿”的完整断言。
- E4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“不自动装配本体”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0104`；本矩阵未合并运行结果。

### FE-AC-20261205-0105 · 模板预览、复制、内置只读与引用保护

模块：资产配置；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/governance/templates`（`assembly-templates`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；内置/用户模板；已有使用引用。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：预览组成和缺成员信息
4. S4：写角色复制内置模板为可编辑稿
5. S5：尝试删除引用中模板

预期：

1. E1：内置只读
2. E2：复制不改原模板
3. E3：缺资源说明真实
4. E4：使用中删除拒绝

源码：[web/src/views/semantic-assets/configuration/assembly-templates/AssemblyTemplatesPage.vue](../../../web/src/views/semantic-assets/configuration/assembly-templates/AssemblyTemplatesPage.vue)（行368）；[web/src/views/semantic-assets/configuration/assembly-templates/AssemblyTemplatesPage.vue](../../../web/src/views/semantic-assets/configuration/assembly-templates/AssemblyTemplatesPage.vue)（行522）。

契约文档：[docs/development/ontology-standard-mapping.md](../../../docs/development/ontology-standard-mapping.md)；[docs/adr/0004-frozen-restore-and-fusion.md](../../../docs/adr/0004-frozen-restore-and-fusion.md)。

已读测试映射：

- [e2e/governance-redesign.browser.ts](../../../e2e/governance-redesign.browser.ts) · `governance-redesign.browser.ts › EDITOR sees grouped clauses, frozen enum history, and template preview before creation`；E2E / PARTIAL_ASSERTIONS；S[] / E[] / 角色['EDITOR']；正文行206–257；SHA-256 `1f810948979e7d03587a4b5594e05b887e94bb0ce0e9d7578592b9fc9ee0f3fc`。
  范围限制：只preview非实例化，缺内置复制/缺资源/引用保护。

具体未覆盖：

- S3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“预览组成和缺成员信息”。
- S4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“写角色复制内置模板为可编辑稿”。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“尝试删除引用中模板”。
- E1 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“内置只读”。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“复制不改原模板”。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“缺资源说明真实”。
- E4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“使用中删除拒绝”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0105`；本矩阵未合并运行结果。

### FE-AC-20261205-0106 · 模板核心名称/种类清单检查

模块：资产配置；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/governance/templates`（`assembly-templates`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；模板及用户定义requirements/条款。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：添加预期实体/关系名称及条款
4. S4：运行检查
5. S5：观察缺项与未运行

预期：

1. E1：只检查当前支持的名称/种类要求
2. E2：四态真实
3. E3：不等于国标固定核心Profile或认证

源码：[web/src/views/semantic-assets/configuration/assembly-templates/AssemblyTemplatesPage.vue](../../../web/src/views/semantic-assets/configuration/assembly-templates/AssemblyTemplatesPage.vue)（行1）；[web/src/views/semantic-assets/configuration/assembly-templates/components/TemplateCoreCheck.vue](../../../web/src/views/semantic-assets/configuration/assembly-templates/components/TemplateCoreCheck.vue)（行1）。

契约文档：[docs/development/ontology-standard-mapping.md](../../../docs/development/ontology-standard-mapping.md)；[docs/adr/0004-frozen-restore-and-fusion.md](../../../docs/adr/0004-frozen-restore-and-fusion.md)。

已读测试映射：

- [e2e/audit-correction-flow.spec.ts](../../../e2e/audit-correction-flow.spec.ts) · `audit-correction-flow.spec.ts › UI modeling, frozen evidence, correction and history switch`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行400–439；SHA-256 `a7b6d64c825e69eedfdfd6e0b0da96cf642a7af293b6396e6bc622af119adf7b`。
  局部已验：S5现有名称显示r1，MissingAuditResource显示缺失；并非完整四态。
- [web/src/views/semantic-assets/configuration/**tests**/assembly-templates.test.mjs](../../../web/src/views/semantic-assets/configuration/__tests__/assembly-templates.test.mjs) · `core checks preserve NOT_RUN and VIOLATION and ignore results after requirement identity changes`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[] / E[3] / 角色['EDITOR']；正文行337–395；SHA-256 `8a64b0f0b04ec9281d00eca06f304543f5f07e3d236004345a0a47b067bbf709`。
  局部已验：E2传回NOT_RUN/VIOLATION分别保留；all_core_present true不推断认证PASS。

具体未覆盖：

- S3 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“添加预期实体/关系名称及条款”的完整断言。
- S4 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“运行检查”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“观察缺项与未运行”。 本项仅已验证这些片段：S5现有名称显示r1，MissingAuditResource显示缺失；并非完整四态。
- E1 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“只检查当前支持的名称/种类要求”的完整断言。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“四态真实”。 本项仅已验证这些片段：E2传回NOT_RUN/VIOLATION分别保留；all_core_present true不推断认证PASS。
- E3 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“不等于国标固定核心Profile或认证”的完整断言。

限制：本执行者未运行E2E/业务单测；候选不等于PASS；通用核心清单检查不能证明GB/T核心语义完整。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0106`；本矩阵未合并运行结果。

### FE-AC-20261205-0107 · 模板实例化前预览与单次创建本体

模块：资产配置；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR。

入口：`/governance/templates`（`assembly-templates`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；固定模板及有效命名空间；未用本体机器名。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：预览待实例化成员
4. S4：填写本体名/双语标签/定义
5. S5：非法阻断后修正并确认创建

预期：

1. E1：保持所选模板固定修订
2. E2：仅显式确认后创建一次
3. E3：失败保留元数据
4. E4：成功跳新本体，不能隐式升级成员版

源码：[web/src/views/semantic-assets/configuration/assembly-templates/AssemblyTemplatesPage.vue](../../../web/src/views/semantic-assets/configuration/assembly-templates/AssemblyTemplatesPage.vue)（行540）；[web/src/views/semantic-assets/configuration/assembly-templates/AssemblyTemplatesPage.vue](../../../web/src/views/semantic-assets/configuration/assembly-templates/AssemblyTemplatesPage.vue)（行552）；[web/src/views/semantic-assets/configuration/assembly-templates/AssemblyTemplatesPage.vue](../../../web/src/views/semantic-assets/configuration/assembly-templates/AssemblyTemplatesPage.vue)（行565）。

契约文档：[docs/development/ontology-standard-mapping.md](../../../docs/development/ontology-standard-mapping.md)；[docs/adr/0004-frozen-restore-and-fusion.md](../../../docs/adr/0004-frozen-restore-and-fusion.md)。

已读测试映射：

- [e2e/design-system-c1-fields.spec.ts](../../../e2e/design-system-c1-fields.spec.ts) · `design-system-c1-fields.spec.ts › template instantiation keeps its pinned template while validating metadata before a single write`；E2E / PARTIAL_ASSERTIONS；S[] / E[1, 2] / 角色['ADMIN']；正文行73–127；SHA-256 `cf4d3b4c4c10e43e39288731ddc9e490c3f58bac97f635bbbb1bae79ac84d4c6`。
  范围限制：校验元数据/单写/模板If-Match；缺失败保留/新本体跳转/成员版本
- [e2e/governance-redesign.browser.ts](../../../e2e/governance-redesign.browser.ts) · `governance-redesign.browser.ts › EDITOR sees grouped clauses, frozen enum history, and template preview before creation`；E2E / PARTIAL_ASSERTIONS；S[3] / E[] / 角色['EDITOR']；正文行206–257；SHA-256 `1f810948979e7d03587a4b5594e05b887e94bb0ce0e9d7578592b9fc9ee0f3fc`。
  范围限制：预览后配置再空值提交零写；缺有效元数据创建和固定修订。

具体未覆盖：

- S3 · ADMIN：已在EDITOR角色核对本项；仍缺ADMIN角色下“预览待实例化成员”的完整断言。
- S4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“填写本体名/双语标签/定义”。
- S5 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“非法阻断后修正并确认创建”。
- E1 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“保持所选模板固定修订”的完整断言。
- E2 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“仅显式确认后创建一次”的完整断言。
- E3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“失败保留元数据”。
- E4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“成功跳新本体，不能隐式升级成员版”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0107`；本矩阵未合并运行结果。

### FE-AC-20261205-0108 · 模板列表搜索、类型、容量与失败恢复

模块：资产配置；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/governance/templates`（`assembly-templates`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；多页内置/用户/来源模板。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：搜索并切kind与pageSize
4. S4：清空/重置和刷新
5. S5：失败后重试

预期：

1. E1：远端total及当前窗口正确
2. E2：URL原子恢复
3. E3：读取失败保留已接受页，不作为空集合夹紧

源码：[web/src/views/semantic-assets/configuration/assembly-templates/AssemblyTemplatesPage.vue](../../../web/src/views/semantic-assets/configuration/assembly-templates/AssemblyTemplatesPage.vue)（行644）；[web/src/views/semantic-assets/configuration/assembly-templates/AssemblyTemplatesPage.vue](../../../web/src/views/semantic-assets/configuration/assembly-templates/AssemblyTemplatesPage.vue)（行660）；[web/src/views/semantic-assets/configuration/assembly-templates/AssemblyTemplatesPage.vue](../../../web/src/views/semantic-assets/configuration/assembly-templates/AssemblyTemplatesPage.vue)（行708）。

契约文档：[docs/development/ontology-standard-mapping.md](../../../docs/development/ontology-standard-mapping.md)；[docs/adr/0004-frozen-restore-and-fusion.md](../../../docs/adr/0004-frozen-restore-and-fusion.md)。

已读测试映射：

- [web/src/views/semantic-assets/configuration/**tests**/assembly-templates.test.mjs](../../../web/src/views/semantic-assets/configuration/__tests__/assembly-templates.test.mjs) · `template remote pages retain server total; search, clear and kind filters reset page before loading`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[] / E[1] / 角色['EDITOR']；正文行56–90；SHA-256 `8a64b0f0b04ec9281d00eca06f304543f5f07e3d236004345a0a47b067bbf709`。
  局部已验：S3搜索/kind/page已验但未切size；S4只清空未完整reset/reload。
- [web/src/views/semantic-assets/configuration/**tests**/assembly-templates.test.mjs](../../../web/src/views/semantic-assets/configuration/__tests__/assembly-templates.test.mjs) · `obsolete template list successes and errors cannot replace the latest remote query`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[] / E[] / 角色['EDITOR']；正文行92–117；SHA-256 `8a64b0f0b04ec9281d00eca06f304543f5f07e3d236004345a0a47b067bbf709`。
  局部已验：旧读被abort且迟到失败不覆盖新61/81 total；非当前页失败恢复。

具体未覆盖：

- S3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“搜索并切kind与pageSize”。 本项仅已验证这些片段：S3搜索/kind/page已验但未切size；S4只清空未完整reset/reload。
- S4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“清空/重置和刷新”。 本项仅已验证这些片段：S3搜索/kind/page已验但未切size；S4只清空未完整reset/reload。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“失败后重试”。
- E1 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“远端total及当前窗口正确”的完整断言。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“URL原子恢复”。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“读取失败保留已接受页，不作为空集合夹紧”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0108`；本矩阵未合并运行结果。

### FE-AC-20261205-0109 · 创建/编辑本体元数据与删除保护

模块：本体装配与建模；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR。

入口：`/ontology/ontologies`（`ontologies`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；虚构新本体；有被引用/候选历史本体。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：创建并填写机器名/IRI/双语字段
4. S4：编辑标签和定义后保存
5. S5：删除可删本体并对引用中本体尝试删除

预期：

1. E1：必填/唯一校验
2. E2：既有机器名不可改
3. E3：失败保留
4. E4：引用或建模历史保护
5. E5：只删除允许对象

源码：[web/src/views/ontology/ontologies/OntologiesPage.vue](../../../web/src/views/ontology/ontologies/OntologiesPage.vue)（行351）；[web/src/views/ontology/ontologies/OntologiesPage.vue](../../../web/src/views/ontology/ontologies/OntologiesPage.vue)（行427）；[web/src/views/ontology/ontologies/OntologiesPage.vue](../../../web/src/views/ontology/ontologies/OntologiesPage.vue)（行322）。

契约文档：[docs/adr/0005-ontology-modeling-proposals.md](../../../docs/adr/0005-ontology-modeling-proposals.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [e2e/m3-ui-modeling-flow.spec.ts](../../../e2e/m3-ui-modeling-flow.spec.ts) · `m3-ui-modeling-flow.spec.ts › 建模链全程走界面：命名空间 → 实体类型 → 关系类型 → 业务域 → 本体`；E2E / PARTIAL_ASSERTIONS；S[3] / E[5] / 角色['ADMIN']；正文行348–355；SHA-256 `24eaa6203626b26bacd3d8c5173514f1d22cc04636183389874d8a460e0c7a0b`。
  范围限制：创建允许删除；缺编辑/唯一性/失败/保护

具体未覆盖：

- S3 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“创建并填写机器名/IRI/双语字段”的完整断言。
- S4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“编辑标签和定义后保存”。
- S5 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“删除可删本体并对引用中本体尝试删除”。
- E1 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“必填/唯一校验”。
- E2 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“既有机器名不可改”。
- E3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“失败保留”。
- E4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“引用或建模历史保护”。
- E5 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“只删除允许对象”的完整断言。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0109`；本矩阵未合并运行结果。

### FE-AC-20261205-0110 · 本体列表搜索、状态、容量与设计器入口

模块：本体装配与建模；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/ontology/ontologies`（`ontologies`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；多页DRAFT/PUBLISHED本体与过滤参数。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：搜索/状态切换及容量分页
4. S4：清空/重置并刷新
5. S5：从行进入指定本体设计器

预期：

1. E1：列表身份和URL恢复
2. E2：失败不夹紧成功页
3. E3：设计器收到选中本体ID

源码：[web/src/views/ontology/ontologies/OntologiesPage.vue](../../../web/src/views/ontology/ontologies/OntologiesPage.vue)（行491）；[web/src/views/ontology/ontologies/OntologiesPage.vue](../../../web/src/views/ontology/ontologies/OntologiesPage.vue)（行501）；[web/src/views/ontology/ontologies/OntologiesPage.vue](../../../web/src/views/ontology/ontologies/OntologiesPage.vue)（行193）。

契约文档：[docs/adr/0005-ontology-modeling-proposals.md](../../../docs/adr/0005-ontology-modeling-proposals.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [web/src/views/ontology/ontologies/**tests**/list-context.test.mjs](../../../web/src/views/ontology/ontologies/__tests__/list-context.test.mjs) · `ontology URL restores page and size together without clamping while the first read is pending`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[] / E[1] / 角色['EDITOR']；正文行28–45；SHA-256 `30c495a9de069fbd77ab1aa52a3adc9ccd881ebc807a503a32165ead730c843f`。
  局部已验：S3/page-size/q/status URL恢复且pending不夹紧；未覆盖失败后已接受页。

具体未覆盖：

- S3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“搜索/状态切换及容量分页”。 本项仅已验证这些片段：S3/page-size/q/status URL恢复且pending不夹紧；未覆盖失败后已接受页。
- S4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“清空/重置并刷新”。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“从行进入指定本体设计器”。
- E1 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“列表身份和URL恢复”的完整断言。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“失败不夹紧成功页”。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“设计器收到选中本体ID”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0110`；本矩阵未合并运行结果。

### FE-AC-20261205-0111 · 本体发布冻结资源、规则与模板

模块：本体装配与建模；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR。

入口：`/ontology/ontologies`（`ontologies`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；成员已发布且必需检查可执行；无效装配另测。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：发布有效装配
4. S4：用缺成员/VIOLATION/NOT_RUN装配尝试发布
5. S5：读发布修订及上游升级后旧修订

预期：

1. E1：仅有效固定输入发布
2. E2：必需违反/未跑阻断
3. E3：冻结依赖闭包/规则正文/模板清单
4. E4：上游不静默改变历史

源码：[web/src/views/ontology/ontologies/OntologiesPage.vue](../../../web/src/views/ontology/ontologies/OntologiesPage.vue)（行304）。

契约文档：[docs/adr/0005-ontology-modeling-proposals.md](../../../docs/adr/0005-ontology-modeling-proposals.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [e2e/acceptance/real-knowledge.browser.ts](../../../e2e/acceptance/real-knowledge.browser.ts) · `real-knowledge.browser.ts › test_real_knowledge_ui_structured_to_document_acceptance`；E2E / PARTIAL_ASSERTIONS；S[3] / E[4] / 角色['ADMIN']；正文行774–863；SHA-256 `f460ec7d432d60e0a169d21a1bb18f7e86e91d2da1021d2163bfc902bcc7ea21`。
  范围限制：来源于主会话独占测试；资源/本体/映射上游升级冻结。未验证规则正文/模板闭包或所有发布前提

具体未覆盖：

- S3 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“发布有效装配”的完整断言。
- S4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“用缺成员/VIOLATION/NOT_RUN装配尝试发布”。
- S5 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“读发布修订及上游升级后旧修订”。
- E1 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“仅有效固定输入发布”。
- E2 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“必需违反/未跑阻断”。
- E3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“冻结依赖闭包/规则正文/模板清单”。
- E4 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“上游不静默改变历史”的完整断言。

限制：本执行者未运行E2E/业务单测；候选不等于PASS；冻结闭包必须由真实API/后端集成补证。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0111`；本矩阵未合并运行结果。

### FE-AC-20261205-0112 · 选择本体及工作/历史冻结版本

模块：本体装配与建模；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/ontology/designer`（`designer`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；本体有工作稿和至少两发布修订。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：用query选本体
4. S4：切WORKING/PUBLISHED版本
5. S5：冻结读取失败后重试

预期：

1. E1：URL和对象一致
2. E2：历史只读且读取固定快照
3. E3：缺快照不能回填当前资源
4. E4：切换清理旧异步结果

源码：[web/src/views/ontology/designer/DesignerPage.vue](../../../web/src/views/ontology/designer/DesignerPage.vue)（行836）；[web/src/views/ontology/designer/DesignerPage.vue](../../../web/src/views/ontology/designer/DesignerPage.vue)（行644）；[web/src/views/ontology/designer/DesignerPage.vue](../../../web/src/views/ontology/designer/DesignerPage.vue)（行907）。

契约文档：[docs/adr/0005-ontology-modeling-proposals.md](../../../docs/adr/0005-ontology-modeling-proposals.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [e2e/design-system-graph.spec.ts](../../../e2e/design-system-graph.spec.ts) · `design-system-graph.spec.ts › Designer frozen: selection and camera remain available without editing positions`；E2E / PARTIAL_ASSERTIONS；S[4] / E[2] / 角色['EDITOR']；正文行624–662；SHA-256 `69931a72c24108d147e1734b627b35adc92d24e10b52693dd1bcc0253a742d8f`。
  范围限制：冻结内容由受控快照提供且布局禁写；未缺快照错误和切换迟到响应。

具体未覆盖：

- S3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“用query选本体”。
- S4 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“切WORKING/PUBLISHED版本”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“冻结读取失败后重试”。
- E1 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“URL和对象一致”。
- E2 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“历史只读且读取固定快照”的完整断言。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“缺快照不能回填当前资源”。
- E4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“切换清理旧异步结果”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0112`；本矩阵未合并运行结果。

### FE-AC-20261205-0113 · 资源池搜索、加入类型/关系/域成员

模块：本体装配与建模；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR。

入口：`/ontology/designer`（`designer`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；工作装配；可用实体/关系/域及域成员。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：搜索资源池
4. S4：加入单资源及整个业务域
5. S5：检查重复加入与无配置资源

预期：

1. E1：搜索按标签/机器名
2. E2：加入保持资源ID/类型，域成员加入
3. E3：重复不产生副本
4. E4：未配置状态明确

源码：[web/src/views/ontology/designer/DesignerPage.vue](../../../web/src/views/ontology/designer/DesignerPage.vue)（行687）；[web/src/views/ontology/designer/DesignerPage.vue](../../../web/src/views/ontology/designer/DesignerPage.vue)（行1446）；[web/src/views/ontology/designer/DesignerPage.vue](../../../web/src/views/ontology/designer/DesignerPage.vue)（行1439）；[web/src/views/ontology/designer/components/ResourcePool.vue](../../../web/src/views/ontology/designer/components/ResourcePool.vue)（行1）。

契约文档：[docs/adr/0005-ontology-modeling-proposals.md](../../../docs/adr/0005-ontology-modeling-proposals.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [e2e/m3-ui-modeling-flow.spec.ts](../../../e2e/m3-ui-modeling-flow.spec.ts) · `m3-ui-modeling-flow.spec.ts › 建模链全程走界面：命名空间 → 实体类型 → 关系类型 → 业务域 → 本体`；E2E / PARTIAL_ASSERTIONS；S[] / E[] / 角色['ADMIN']；正文行348–355；SHA-256 `24eaa6203626b26bacd3d8c5173514f1d22cc04636183389874d8a460e0c7a0b`。
  范围限制：加入域2节点1边；缺搜索/重复/未配置

具体未覆盖：

- S3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“搜索资源池”。
- S4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“加入单资源及整个业务域”。
- S5 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“检查重复加入与无配置资源”。
- E1 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“搜索按标签/机器名”。
- E2 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“加入保持资源ID/类型，域成员加入”。
- E3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“重复不产生副本”。
- E4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“未配置状态明确”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0113`；本矩阵未合并运行结果。

### FE-AC-20261205-0114 · 画布创建资源与移出装配

模块：本体装配与建模；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR。

入口：`/ontology/designer`（`designer`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；工作装配；可用namespace与资源。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：从画布创建实体/关系或命名空间
4. S4：修正非法创建字段
5. S5：选资源移出装配

预期：

1. E1：创建为草稿并正确加入
2. E2：取消/失败保留
3. E3：移出只改装配而非全库删除
4. E4：冻结版禁写

源码：[web/src/views/ontology/designer/DesignerPage.vue](../../../web/src/views/ontology/designer/DesignerPage.vue)（行1506）；[web/src/views/ontology/designer/DesignerPage.vue](../../../web/src/views/ontology/designer/DesignerPage.vue)（行1527）；[web/src/views/ontology/designer/DesignerPage.vue](../../../web/src/views/ontology/designer/DesignerPage.vue)（行1598）。

契约文档：[docs/adr/0005-ontology-modeling-proposals.md](../../../docs/adr/0005-ontology-modeling-proposals.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [web/src/views/ontology/designer/**tests**/resource-pool.test.mjs](../../../web/src/views/ontology/designer/__tests__/resource-pool.test.mjs) · `test_designer_inspector_close_reopen_and_remove_use_parent_selection_focus_and_revision`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[5] / E[3] / 角色['EDITOR']；正文行404–443；SHA-256 `d88424520a716e160cadfedfce93ceac9aa4673bb5ca05d1094e3c1d86439246`。
  范围限制：仅调用remove(ontology1,resource20,edit7)，非delete资源

具体未覆盖：

- S3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“从画布创建实体/关系或命名空间”。
- S4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“修正非法创建字段”。
- S5 · ADMIN：已在EDITOR角色核对本项；仍缺ADMIN角色下“选资源移出装配”的完整断言。
- E1 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“创建为草稿并正确加入”。
- E2 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“取消/失败保留”。
- E3 · ADMIN：已在EDITOR角色核对本项；仍缺ADMIN角色下“移出只改装配而非全库删除”的完整断言。
- E4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“冻结版禁写”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0114`；本矩阵未合并运行结果。

### FE-AC-20261205-0115 · 选择节点/关系、检视与资源详情

模块：本体装配与建模；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/ontology/designer`（`designer`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；实体/关系/域节点与多条同端点边。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：鼠标和键盘选择每类节点及关系
4. S4：开检视查看身份/属性/域成员/验证
5. S5：关闭检视恢复焦点

预期：

1. E1：选中业务ID准确
2. E2：节点和边独立
3. E3：属性/未配置/错误真实
4. E4：关闭回触发点

源码：[web/src/views/ontology/designer/DesignerPage.vue](../../../web/src/views/ontology/designer/DesignerPage.vue)（行1257）；[web/src/views/ontology/designer/DesignerPage.vue](../../../web/src/views/ontology/designer/DesignerPage.vue)（行1404）；[web/src/views/ontology/designer/DesignerPage.vue](../../../web/src/views/ontology/designer/DesignerPage.vue)（行135）；[web/src/views/ontology/designer/components/DesignerInspector.vue](../../../web/src/views/ontology/designer/components/DesignerInspector.vue)（行1）。

契约文档：[docs/adr/0005-ontology-modeling-proposals.md](../../../docs/adr/0005-ontology-modeling-proposals.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [e2e/design-system-graph.spec.ts](../../../e2e/design-system-graph.spec.ts) · `design-system-graph.spec.ts › Designer 1440: empty inspector space, focus, fold and single-layer Escape`；E2E / PARTIAL_ASSERTIONS；S[3, 5] / E[1, 2, 4] / 角色['EDITOR']；正文行665–754；SHA-256 `69931a72c24108d147e1734b627b35adc92d24e10b52693dd1bcc0253a742d8f`。
  范围限制：节点及关系鼠标/键盘与焦点恢复；缺域节点、完整属性/异常说明及其他角色。

具体未覆盖：

- S3 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“鼠标和键盘选择每类节点及关系”的完整断言。
- S4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“开检视查看身份/属性/域成员/验证”。
- S5 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“关闭检视恢复焦点”的完整断言。
- E1 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“选中业务ID准确”的完整断言。
- E2 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“节点和边独立”的完整断言。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“属性/未配置/错误真实”。
- E4 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“关闭回触发点”的完整断言。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0115`；本矩阵未合并运行结果。

### FE-AC-20261205-0116 · 手动拖拽、取消与布局保存

模块：本体装配与建模；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR。

入口：`/ontology/designer`（`designer`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；WORKING可写布局；pointer/touch输入环境。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：拖动超过阈值后释放
4. S4：Escape或pointercancel取消
5. S5：保存布局并重载

预期：

1. E1：仅位置变化被保存
2. E2：取消恢复原坐标
3. E3：capture失效不误选择
4. E4：冻结版不能编辑位置

源码：[web/src/views/ontology/designer/DesignerPage.vue](../../../web/src/views/ontology/designer/DesignerPage.vue)（行1273）；[web/src/views/ontology/designer/DesignerPage.vue](../../../web/src/views/ontology/designer/DesignerPage.vue)（行1301）；[web/src/views/ontology/designer/DesignerPage.vue](../../../web/src/views/ontology/designer/DesignerPage.vue)（行1324）；[web/src/views/ontology/designer/DesignerPage.vue](../../../web/src/views/ontology/designer/DesignerPage.vue)（行1331）；[web/src/views/ontology/designer/DesignerPage.vue](../../../web/src/views/ontology/designer/DesignerPage.vue)（行1000）。

契约文档：[docs/adr/0005-ontology-modeling-proposals.md](../../../docs/adr/0005-ontology-modeling-proposals.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [e2e/graph-capacity.spec.ts](../../../e2e/graph-capacity.spec.ts) · `graph-capacity.spec.ts › Designer real mouse PointerEvents: threshold, capture, Escape, cancel and layout-only save`；E2E / PARTIAL_ASSERTIONS；S[] / E[1] / 角色['ADMIN']；正文行543–581；SHA-256 `d6da0053c36c98134ba50c3d709a1710dce4c048af91100ddbcb9ec55456c4d7`。
  范围限制：layout-only坐标持久化；仅Escape恢复，未pointercancel/capture及冻结
- [e2e/design-system-graph.spec.ts](../../../e2e/design-system-graph.spec.ts) · `design-system-graph.spec.ts › Designer frozen: selection and camera remain available without editing positions`；E2E / PARTIAL_ASSERTIONS；S[] / E[4] / 角色['EDITOR']；正文行624–662；SHA-256 `69931a72c24108d147e1734b627b35adc92d24e10b52693dd1bcc0253a742d8f`。
  范围限制：冻结drag不改坐标、禁保存、零写；未验证ADMIN。

具体未覆盖：

- S3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“拖动超过阈值后释放”。
- S4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“Escape或pointercancel取消”。
- S5 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“保存布局并重载”。
- E1 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“仅位置变化被保存”的完整断言。
- E2 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“取消恢复原坐标”。
- E3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“capture失效不误选择”。
- E4 · ADMIN：已在EDITOR角色核对本项；仍缺ADMIN角色下“冻结版不能编辑位置”的完整断言。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0116`；本矩阵未合并运行结果。

### FE-AC-20261205-0117 · 自动布局、停止、视口适配与手势

模块：本体装配与建模；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/ontology/designer`（`designer`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；有多节点画布；写角色另测布局保存。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：启动自动布局及中途取消
4. S4：普通滚轮/拖空白平移
5. S5：按钮或Ctrl/⌘缩放及方向键/0适配

预期：

1. E1：普通滚轮不缩放
2. E2：取消布局可恢复
3. E3：视口适配不改业务资源
4. E4：只读仍可视口导航

源码：[web/src/views/ontology/designer/DesignerPage.vue](../../../web/src/views/ontology/designer/DesignerPage.vue)（行1026）；[web/src/views/ontology/designer/DesignerPage.vue](../../../web/src/views/ontology/designer/DesignerPage.vue)（行126）；[web/src/views/ontology/designer/DesignerPage.vue](../../../web/src/views/ontology/designer/DesignerPage.vue)（行1079）；[web/src/views/ontology/designer/DesignerPage.vue](../../../web/src/views/ontology/designer/DesignerPage.vue)（行1391）；[web/src/views/ontology/designer/DesignerPage.vue](../../../web/src/views/ontology/designer/DesignerPage.vue)（行1366）。

契约文档：[docs/adr/0005-ontology-modeling-proposals.md](../../../docs/adr/0005-ontology-modeling-proposals.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [web/src/views/ontology/designer/**tests**/designer-interactions.test.mjs](../../../web/src/views/ontology/designer/__tests__/designer-interactions.test.mjs) · `designer ordinary wheel pans; modifier zoom stays anchored and does not change positions`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[] / E[1] / 角色['EDITOR']；正文行396–421；SHA-256 `1ee86e4a36099885bef3bb7e777c852226243a285322d012526391173f29a574`。
  局部已验：S4普通wheel平移；S5Ctrl定点缩放；positions不变，但未全部键盘/按钮。
- [web/src/views/ontology/designer/**tests**/designer-interactions.test.mjs](../../../web/src/views/ontology/designer/__tests__/designer-interactions.test.mjs) · `designer layout drafts cancel, survive failed writes and require confirmation before switching`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[3] / E[2] / 角色['EDITOR']；正文行439–465；SHA-256 `1ee86e4a36099885bef3bb7e777c852226243a285322d012526391173f29a574`。
  范围限制：同步autoLayout后cancel恢复positions；失败保存保留layoutDirty，非真实长耗时worker取消

具体未覆盖：

- S3 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“启动自动布局及中途取消”的完整断言。
- S4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“普通滚轮/拖空白平移”。 本项仅已验证这些片段：S4普通wheel平移；S5Ctrl定点缩放；positions不变，但未全部键盘/按钮。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“按钮或Ctrl/⌘缩放及方向键/0适配”。 本项仅已验证这些片段：S4普通wheel平移；S5Ctrl定点缩放；positions不变，但未全部键盘/按钮。
- E1 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“普通滚轮不缩放”的完整断言。
- E2 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“取消布局可恢复”的完整断言。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“视口适配不改业务资源”。
- E4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“只读仍可视口导航”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0117`；本矩阵未合并运行结果。

### FE-AC-20261205-0118 · 资源栏、图例、检视栏与焦点模式

模块：本体装配与建模；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/ontology/designer`（`designer`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；宽/窄屏与两主题；打开多个面板。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：折叠资源/检视和开图例
4. S4：进入焦点模式
5. S5：依次Escape关闭当前层并退出

预期：

1. E1：面板可达、焦点限制合理
2. E2：Escape一次只处理一层
3. E3：焦点恢复
4. E4：狭窄屏不遮挡工具栏

源码：[web/src/views/ontology/designer/DesignerPage.vue](../../../web/src/views/ontology/designer/DesignerPage.vue)（行77）；[web/src/views/ontology/designer/DesignerPage.vue](../../../web/src/views/ontology/designer/DesignerPage.vue)（行81）；[web/src/views/ontology/designer/DesignerPage.vue](../../../web/src/views/ontology/designer/DesignerPage.vue)（行1338）。

契约文档：[docs/adr/0005-ontology-modeling-proposals.md](../../../docs/adr/0005-ontology-modeling-proposals.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [e2e/design-system-graph.spec.ts](../../../e2e/design-system-graph.spec.ts) · `design-system-graph.spec.ts › Designer 1023: empty inspector space, focus, fold and single-layer Escape`；E2E / PARTIAL_ASSERTIONS；S[3] / E[2, 3] / 角色['EDITOR']；正文行665–754；SHA-256 `69931a72c24108d147e1734b627b35adc92d24e10b52693dd1bcc0253a742d8f`。
  范围限制：拖动/图例/检视分层Escape与焦点；未进入焦点模式或断言完整资源栏/工具栏遮挡。
- [e2e/design-system-graph.spec.ts](../../../e2e/design-system-graph.spec.ts) · `design-system-graph.spec.ts › Designer 1024: empty inspector space, focus, fold and single-layer Escape`；E2E / PARTIAL_ASSERTIONS；S[3] / E[2, 3] / 角色['EDITOR']；正文行665–754；SHA-256 `69931a72c24108d147e1734b627b35adc92d24e10b52693dd1bcc0253a742d8f`。
  范围限制：拖动/图例/检视分层Escape与焦点；未进入焦点模式或断言完整资源栏/工具栏遮挡。
- [e2e/design-system-graph.spec.ts](../../../e2e/design-system-graph.spec.ts) · `design-system-graph.spec.ts › Designer 1440: empty inspector space, focus, fold and single-layer Escape`；E2E / PARTIAL_ASSERTIONS；S[3] / E[2, 3] / 角色['EDITOR']；正文行665–754；SHA-256 `69931a72c24108d147e1734b627b35adc92d24e10b52693dd1bcc0253a742d8f`。
  范围限制：拖动/图例/检视分层Escape与焦点；未进入焦点模式或断言完整资源栏/工具栏遮挡。
- [e2e/design-system-graph.spec.ts](../../../e2e/design-system-graph.spec.ts) · `design-system-graph.spec.ts › Designer 768: empty inspector space, focus, fold and single-layer Escape`；E2E / PARTIAL_ASSERTIONS；S[3] / E[2, 3] / 角色['EDITOR']；正文行665–754；SHA-256 `69931a72c24108d147e1734b627b35adc92d24e10b52693dd1bcc0253a742d8f`。
  范围限制：拖动/图例/检视分层Escape与焦点；未进入焦点模式或断言完整资源栏/工具栏遮挡。
- [e2e/design-system-graph.spec.ts](../../../e2e/design-system-graph.spec.ts) · `design-system-graph.spec.ts › Designer 767: empty inspector space, focus, fold and single-layer Escape`；E2E / PARTIAL_ASSERTIONS；S[3] / E[2, 3] / 角色['EDITOR']；正文行665–754；SHA-256 `69931a72c24108d147e1734b627b35adc92d24e10b52693dd1bcc0253a742d8f`。
  范围限制：拖动/图例/检视分层Escape与焦点；未进入焦点模式或断言完整资源栏/工具栏遮挡。

具体未覆盖：

- S3 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“折叠资源/检视和开图例”的完整断言。
- S4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“进入焦点模式”。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“依次Escape关闭当前层并退出”。
- E1 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“面板可达、焦点限制合理”。
- E2 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“Escape一次只处理一层”的完整断言。
- E3 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“焦点恢复”的完整断言。
- E4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“狭窄屏不遮挡工具栏”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0118`；本矩阵未合并运行结果。

### FE-AC-20261205-0119 · 装配规则编辑与保存草稿

模块：本体装配与建模；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR。

入口：`/ontology/designer`（`designer`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；工作本体；规则库已有可用规则。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：打开规则选择器新增/移除规则
4. S4：保存装配
5. S5：制造edit_revision冲突后保留草稿重试

预期：

1. E1：只改当前本体规则引用
2. E2：失败不改已接受基线
3. E3：旧对象响应不覆盖当前
4. E4：冻结版禁写

源码：[web/src/views/ontology/designer/DesignerPage.vue](../../../web/src/views/ontology/designer/DesignerPage.vue)（行233）；[web/src/views/ontology/designer/DesignerPage.vue](../../../web/src/views/ontology/designer/DesignerPage.vue)（行257）；[web/src/views/ontology/designer/DesignerPage.vue](../../../web/src/views/ontology/designer/DesignerPage.vue)（行994）。

契约文档：[docs/adr/0005-ontology-modeling-proposals.md](../../../docs/adr/0005-ontology-modeling-proposals.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [web/src/views/ontology/designer/**tests**/designer-interactions.test.mjs](../../../web/src/views/ontology/designer/__tests__/designer-interactions.test.mjs) · `designer rule cancellation restores saved selection and all four validation states remain distinct`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[] / E[] / 角色['EDITOR']；正文行549–569；SHA-256 `1ee86e4a36099885bef3bb7e777c852226243a285322d012526391173f29a574`。
  局部已验：S3打开规则选择器改selectedRules，取消拒绝保留，再确认丢弃回saved[1]；未保存/冲突。

具体未覆盖：

- S3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“打开规则选择器新增/移除规则”。 本项仅已验证这些片段：S3打开规则选择器改selectedRules，取消拒绝保留，再确认丢弃回saved[1]；未保存/冲突。
- S4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“保存装配”。
- S5 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“制造edit_revision冲突后保留草稿重试”。
- E1 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“只改当前本体规则引用”。
- E2 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“失败不改已接受基线”。
- E3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“旧对象响应不覆盖当前”。
- E4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“冻结版禁写”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0119`；本矩阵未合并运行结果。

### FE-AC-20261205-0120 · 工作/冻结本体校验与发布

模块：本体装配与建模；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR。

入口：`/ontology/designer`（`designer`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；有效/无效工作稿及固定发布修订。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：分别在工作与冻结版运行校验
4. S4：查看四态结果
5. S5：工作版发布后核对固定内容

预期：

1. E1：请求明确WORKING/PUBLISHED及revision
2. E2：报告绑定当前装配
3. E3：VIOLATION/必需NOT_RUN阻断发布

源码：[web/src/views/ontology/designer/DesignerPage.vue](../../../web/src/views/ontology/designer/DesignerPage.vue)（行1646）；[web/src/views/ontology/designer/DesignerPage.vue](../../../web/src/views/ontology/designer/DesignerPage.vue)（行1604）。

契约文档：[docs/adr/0005-ontology-modeling-proposals.md](../../../docs/adr/0005-ontology-modeling-proposals.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [e2e/functional-closure.spec.ts](../../../e2e/functional-closure.spec.ts) · `functional-closure.spec.ts › F05 validation rejects a newer remote draft, then accepts the refreshed and frozen contexts`；E2E / PARTIAL_ASSERTIONS；S[3] / E[2] / 角色['ADMIN']；正文行12–63；SHA-256 `25345d1f53258fde3212cf5dad5aa603b05ebfdfd9d6b09f1c0f6c711e3cac60`。
  范围限制：过期报告拒绝、刷新与冻结context；缺请求payload、四态与NOT_RUN阻断。

具体未覆盖：

- S3 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“分别在工作与冻结版运行校验”的完整断言。
- S4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“查看四态结果”。
- S5 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“工作版发布后核对固定内容”。
- E1 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“请求明确WORKING/PUBLISHED及revision”。
- E2 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“报告绑定当前装配”的完整断言。
- E3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“VIOLATION/必需NOT_RUN阻断发布”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0120`；本矩阵未合并运行结果。

### FE-AC-20261205-0121 · 旧AI补全建议生成、采纳/拒绝及上下文失效

模块：本体装配与建模；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR。

入口：`/ontology/designer`（`designer`）；实现：`EXTERNAL_CONFIGURATION`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；CHAT默认模型；固定目标及编辑基线。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：生成标签/定义补全
4. S4：审核单条后采纳或拒绝
5. S5：切目标/改草稿后释放旧响应

预期：

1. E1：只应用原固定目标和基线
2. E2：重复应用幂等
3. E3：冲突说明
4. E4：建议不是自动发布或验证通过

源码：[web/src/views/ontology/designer/DesignerPage.vue](../../../web/src/views/ontology/designer/DesignerPage.vue)（行1）；[web/src/views/ontology/designer/components/AiSuggestions.vue](../../../web/src/views/ontology/designer/components/AiSuggestions.vue)（行1）；[web/src/views/ontology/designer/components/useAiSuggestions.ts](../../../web/src/views/ontology/designer/components/useAiSuggestions.ts)（行1）。

契约文档：[docs/adr/0005-ontology-modeling-proposals.md](../../../docs/adr/0005-ontology-modeling-proposals.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [web/src/views/ontology/designer/components/**tests**/ai-suggestions.test.mjs](../../../web/src/views/ontology/designer/components/__tests__/ai-suggestions.test.mjs) · `duplicate actions and generate during a write do not start extra requests`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[] / E[] / 角色['EDITOR']；正文行280–305；SHA-256 `257256d39882ae7e2684e30671e62bba32b66b76e008014cbc701a8df190b9e5`。
  局部已验：S3生成补全、S4只采纳1；重复apply/discard/generate无额外请求。只前端去重，不证明服务端幂等。
- [web/src/views/ontology/designer/components/**tests**/ai-suggestions.test.mjs](../../../web/src/views/ontology/designer/components/__tests__/ai-suggestions.test.mjs) · `writes during generate, unknown IDs and review-only mode cannot call mutation APIs`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[] / E[] / 角色['EDITOR']；正文行307–324；SHA-256 `257256d39882ae7e2684e30671e62bba32b66b76e008014cbc701a8df190b9e5`。
  局部已验：生成中/未知ID/reviewOnly禁mutation；未验证目标切换及冲突。

具体未覆盖：

- S3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“生成标签/定义补全”。 本项仅已验证这些片段：S3生成补全、S4只采纳1；重复apply/discard/generate无额外请求。只前端去重，不证明服务端幂等。
- S4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“审核单条后采纳或拒绝”。 本项仅已验证这些片段：S3生成补全、S4只采纳1；重复apply/discard/generate无额外请求。只前端去重，不证明服务端幂等。
- S5 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“切目标/改草稿后释放旧响应”。
- E1 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“只应用原固定目标和基线”。
- E2 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“重复应用幂等”。
- E3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“冲突说明”。
- E4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“建议不是自动发布或验证通过”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS；真实模型效果需外部授权；本地协议夹具不代表真实服务。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0121`；本矩阵未合并运行结果。

### FE-AC-20261205-0122 · AI建模材料授权、生成候选与列表分页

模块：本体装配与建模；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR。

入口：`/ontology/designer`（`designer`）；实现：`EXTERNAL_CONFIGURATION`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；服务端能力目录及本体DRAFT；CHAT默认服务。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：输入需求和明确授权文本片段
4. S4：生成候选并查看来源/hash/问题
5. S5：切候选页与容量并失败重试

预期：

1. E1：只传授权片段
2. E2：保留来源
3. E3：程序能力按服务端
4. E4：失败保留候选/旧页
5. E5：不发布资源

源码：[web/src/views/ontology/designer/DesignerPage.vue](../../../web/src/views/ontology/designer/DesignerPage.vue)（行979）；[web/src/views/ontology/designer/components/modeling/AiModeling.vue](../../../web/src/views/ontology/designer/components/modeling/AiModeling.vue)（行1）；[web/src/views/ontology/designer/components/modeling/useAiModeling.ts](../../../web/src/views/ontology/designer/components/modeling/useAiModeling.ts)（行1）。

契约文档：[docs/adr/0005-ontology-modeling-proposals.md](../../../docs/adr/0005-ontology-modeling-proposals.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [e2e/ontology-modeling.browser.ts](../../../e2e/ontology-modeling.browser.ts) · `ontology-modeling.browser.ts › real backend with local synthetic model: generate validate confirm apply and refresh draft references`；E2E / PARTIAL_ASSERTIONS；S[1, 2, 3] / E[] / 角色['ADMIN']；正文行58–111；SHA-256 `43dac8a683a90f1343bd231a60a04c3f09f68cbacf9c322f35f592ba8730ef88`。
  局部已验：S4生成3资源候选且显示未翻译；未明确检查来源/hash。
  范围限制：本地合成模型协议，不是外部模型质量；授权checkbox与空输入零POST已验
- [e2e/frontend-detail-refinements.spec.ts](../../../e2e/frontend-detail-refinements.spec.ts) · `frontend-detail-refinements.spec.ts › failed proposal page-size changes preserve the previous page until successful recovery`；E2E / PARTIAL_ASSERTIONS；S[5] / E[4] / 角色['ADMIN']；正文行18–85；SHA-256 `91d636cb17eff74dc3275027b76c442967b0fdcd47af09b9503cff41c334eaec`。
  范围限制：合成候选列表；page2 size20→size50失败仍保持旧窗口/条目→重试成功

具体未覆盖：

- S3 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“输入需求和明确授权文本片段”的完整断言。
- S4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“生成候选并查看来源/hash/问题”。 本项仅已验证这些片段：S4生成3资源候选且显示未翻译；未明确检查来源/hash。
- S5 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“切候选页与容量并失败重试”的完整断言。
- E1 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“只传授权片段”。
- E2 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“保留来源”。
- E3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“程序能力按服务端”。
- E4 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“失败保留候选/旧页”的完整断言。
- E5 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“不发布资源”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS；没有自动文件/OCR或隐式知识库材料授权。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0122`；本矩阵未合并运行结果。

### FE-AC-20261205-0123 · AI候选编辑、保存修订、校验和计划确认

模块：本体装配与建模；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR。

入口：`/ontology/designer`（`designer`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；生成候选含临时ID/复用版本；本体工作基线未变。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：人工编辑候选JSON并保存
4. S4：校验结构/引用/依赖/TBox/形状/实例
5. S5：查看变更计划并明确确认

预期：

1. E1：候选人工修订不可变
2. E2：未保存结果不应用
3. E3：程序未支持/未跑明确NOT_RUN阻断
4. E4：计划摘要一致才确认

源码：[web/src/views/ontology/designer/DesignerPage.vue](../../../web/src/views/ontology/designer/DesignerPage.vue)（行1）；[web/src/views/ontology/designer/components/modeling/AiModeling.vue](../../../web/src/views/ontology/designer/components/modeling/AiModeling.vue)（行1）。

契约文档：[docs/adr/0005-ontology-modeling-proposals.md](../../../docs/adr/0005-ontology-modeling-proposals.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [e2e/ontology-modeling.browser.ts](../../../e2e/ontology-modeling.browser.ts) · `ontology-modeling.browser.ts › real backend with local synthetic model: generate validate confirm apply and refresh draft references`；E2E / PARTIAL_ASSERTIONS；S[5] / E[4] / 角色['ADMIN']；正文行103–141；SHA-256 `43dac8a683a90f1343bd231a60a04c3f09f68cbacf9c322f35f592ba8730ef88`。
  范围限制：计划摘要/If-Match/幂等key；缺候选人工编辑与全校验层

具体未覆盖：

- S3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“人工编辑候选JSON并保存”。
- S4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“校验结构/引用/依赖/TBox/形状/实例”。
- S5 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“查看变更计划并明确确认”的完整断言。
- E1 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“候选人工修订不可变”。
- E2 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“未保存结果不应用”。
- E3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“程序未支持/未跑明确NOT_RUN阻断”。
- E4 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“计划摘要一致才确认”的完整断言。

限制：本执行者未运行E2E/业务单测；候选不等于PASS；标准数字化Profile仍不可用，不能把核心名称清单当国标认证。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0123`；本矩阵未合并运行结果。

### FE-AC-20261205-0124 · AI应用收据、答复丢失恢复与草稿保护

模块：本体装配与建模；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR。

入口：`/ontology/designer`（`designer`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；有效已确认计划；可控应用提交后响应丢失。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：应用已确认候选
4. S4：在结果不明时按原key查询或同key重试
5. S5：关闭/离开并取消丢弃未保存候选

预期：

1. E1：仅写草稿
2. E2：原幂等key查询成功收据，不自动新key重建
3. E3：结果不明不判失败
4. E4：取消保留输入，忙碌禁销毁

源码：[web/src/views/ontology/designer/DesignerPage.vue](../../../web/src/views/ontology/designer/DesignerPage.vue)（行1726）；[web/src/views/ontology/designer/DesignerPage.vue](../../../web/src/views/ontology/designer/DesignerPage.vue)（行111）；[web/src/views/ontology/designer/components/modeling/useAiModeling.ts](../../../web/src/views/ontology/designer/components/modeling/useAiModeling.ts)（行1）。

契约文档：[docs/adr/0005-ontology-modeling-proposals.md](../../../docs/adr/0005-ontology-modeling-proposals.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [e2e/ontology-modeling.browser.ts](../../../e2e/ontology-modeling.browser.ts) · `ontology-modeling.browser.ts › real backend with local synthetic model: generate validate confirm apply and refresh draft references`；E2E / PARTIAL_ASSERTIONS；S[3] / E[1] / 角色['ADMIN']；正文行103–141；SHA-256 `43dac8a683a90f1343bd231a60a04c3f09f68cbacf9c322f35f592ba8730ef88`。
  范围限制：仅APPLIED_TO_DRAFT；缺丢失响应恢复/取消草稿/忙碌

具体未覆盖：

- S3 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“应用已确认候选”的完整断言。
- S4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“在结果不明时按原key查询或同key重试”。
- S5 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“关闭/离开并取消丢弃未保存候选”。
- E1 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“仅写草稿”的完整断言。
- E2 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“原幂等key查询成功收据，不自动新key重建”。
- E3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“结果不明不判失败”。
- E4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“取消保留输入，忙碌禁销毁”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0124`；本矩阵未合并运行结果。

### FE-AC-20261205-0125 · 图谱与本体工作/冻结校验前提及执行

模块：校验与质量；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR。

入口：`/graph/reports`（`graph-reports`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；历史图结果及可选本体；无结果另测。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：选择GRAPH或ONTOLOGY
4. S4：选择WORKING或PUBLISHED及revision
5. S5：运行有效与缺前提校验

预期：

1. E1：无结果/无发布版禁执行
2. E2：请求目标明确
3. E3：旧报告不能覆盖新选择
4. E4：失败可重试

源码：[web/src/views/ontology/validation/ValidationReportsPage.vue](../../../web/src/views/ontology/validation/ValidationReportsPage.vue)（行119）。

契约文档：[.agents/conventions/testing.md](../../../.agents/conventions/testing.md)；[docs/adr/0005-ontology-modeling-proposals.md](../../../docs/adr/0005-ontology-modeling-proposals.md)。

已读测试映射：

- [web/src/views/ontology/validation/**tests**/validation-reports.test.mjs](../../../web/src/views/ontology/validation/__tests__/validation-reports.test.mjs) · `working and selected frozen ontology validation send explicit target and revision`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[4] / E[2] / 角色['EDITOR']；正文行55–68；SHA-256 `a792c2c0b1d15910c39826009e505872262dcdd83856a49b8a6c970a3e05fc55`。
- [web/src/views/ontology/validation/**tests**/validation-reports.test.mjs](../../../web/src/views/ontology/validation/__tests__/validation-reports.test.mjs) · `late graph validation cannot replace a new ontology report or clear its busy state`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[3] / E[3] / 角色['EDITOR']；正文行70–95；SHA-256 `a792c2c0b1d15910c39826009e505872262dcdd83856a49b8a6c970a3e05fc55`。

具体未覆盖：

- S3 · ADMIN：已在EDITOR角色核对本项；仍缺ADMIN角色下“选择GRAPH或ONTOLOGY”的完整断言。
- S4 · ADMIN：已在EDITOR角色核对本项；仍缺ADMIN角色下“选择WORKING或PUBLISHED及revision”的完整断言。
- S5 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“运行有效与缺前提校验”。
- E1 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“无结果/无发布版禁执行”。
- E2 · ADMIN：已在EDITOR角色核对本项；仍缺ADMIN角色下“请求目标明确”的完整断言。
- E3 · ADMIN：已在EDITOR角色核对本项；仍缺ADMIN角色下“旧报告不能覆盖新选择”的完整断言。
- E4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“失败可重试”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0125`；本矩阵未合并运行结果。

### FE-AC-20261205-0126 · 四态筛选、报告详情与对象定位

模块：校验与质量；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/graph/reports`（`graph-reports`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；报告含PASS/VIOLATION/NA/NOT_RUN及focusNode。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：逐个切四态筛选
4. S4：查看检查码/信息/规则/focusNode详情
5. S5：从报告回对应图谱/本体

预期：

1. E1：四态计数和详情一致
2. E2：未跑不是通过
3. E3：定位保持报告所属对象和版本
4. E4：读取失败不变成功空集合

源码：[web/src/views/ontology/validation/ValidationReportsPage.vue](../../../web/src/views/ontology/validation/ValidationReportsPage.vue)（行97）。

契约文档：[.agents/conventions/testing.md](../../../.agents/conventions/testing.md)；[docs/adr/0005-ontology-modeling-proposals.md](../../../docs/adr/0005-ontology-modeling-proposals.md)。

已读测试映射：

- [web/src/views/ontology/validation/**tests**/validation-reports.test.mjs](../../../web/src/views/ontology/validation/__tests__/validation-reports.test.mjs) · `four-state readouts are unknown before a report and filters retain focus and evidence detail`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[3] / E[1, 2] / 角色['EDITOR']；正文行123–145；SHA-256 `a792c2c0b1d15910c39826009e505872262dcdd83856a49b8a6c970a3e05fc55`。
  范围限制：模拟四态结构含focus_node/rule_id/evidence；仅状态过滤相等，不是UI详情跳转

具体未覆盖：

- S3 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“逐个切四态筛选”的完整断言。
- S4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“查看检查码/信息/规则/focusNode详情”。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“从报告回对应图谱/本体”。
- E1 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“四态计数和详情一致”的完整断言。
- E2 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“未跑不是通过”的完整断言。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“定位保持报告所属对象和版本”。
- E4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“读取失败不变成功空集合”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0126`；本矩阵未合并运行结果。

### FE-AC-20261205-0127 · 选择本体历史修订并导出Turtle/JSON-LD

模块：版本与交换；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/governance/export`（`ontology-export`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；本体至少两发布修订；浏览器下载可用。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：选本体与指定revision
4. S4：分别下载Turtle/JSON-LD
5. S5：切语言后检查原选择与文件内容

预期：

1. E1：下载固定版本及双语字面量，保持原ID
2. E2：二进制与MIME正确
3. E3：失败显示错误不宣称导出成功

源码：[web/src/views/governance/exchange/OntologyExchangePage.vue](../../../web/src/views/governance/exchange/OntologyExchangePage.vue)（行64）；[web/src/views/governance/exchange/OntologyExchangePage.vue](../../../web/src/views/governance/exchange/OntologyExchangePage.vue)（行88）。

契约文档：[docs/adr/0004-frozen-restore-and-fusion.md](../../../docs/adr/0004-frozen-restore-and-fusion.md)；[docs/development/ontology-standard-mapping.md](../../../docs/development/ontology-standard-mapping.md)。

已读测试映射：

- [e2e/ontology-restore-flow.spec.ts](../../../e2e/ontology-restore-flow.spec.ts) · `ontology-restore-flow.spec.ts › UI export, restore into an independent database, and semantic reexport`；E2E / PARTIAL_ASSERTIONS；S[] / E[] / 角色['ADMIN']；正文行55–60；SHA-256 `4d937eb609dfb4f2b7fea817d9401abd955bf98ad0d40869204e8d886ffc611b`。
  范围限制：只TTL r1下载；缺JSON-LD/MIME/语言/失败。

具体未覆盖：

- S3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“选本体与指定revision”。
- S4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“分别下载Turtle/JSON-LD”。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“切语言后检查原选择与文件内容”。
- E1 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“下载固定版本及双语字面量，保持原ID”。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“二进制与MIME正确”。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“失败显示错误不宣称导出成功”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0127`；本矩阵未合并运行结果。

### FE-AC-20261205-0128 · 历史资源/规则正文与固定依赖检查

模块：版本与交换；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/governance/export`（`ontology-export`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；发布快照含父类/属性/字典/关系/规则；旧快照缺失另测。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：选择历史revision
4. S4：点资源/规则/父类/关系端点查看
5. S5：切版本并读取缺失快照

预期：

1. E1：只读固定payload/IRI/checksum/引用
2. E2：旧规则正文缺失显UNAVAILABLE
3. E3：不回查当前数据补历史

源码：[web/src/views/governance/exchange/OntologyExchangePage.vue](../../../web/src/views/governance/exchange/OntologyExchangePage.vue)（行1）；[web/src/views/governance/exchange/components/OntologyHistory.vue](../../../web/src/views/governance/exchange/components/OntologyHistory.vue)（行1）。

契约文档：[docs/adr/0004-frozen-restore-and-fusion.md](../../../docs/adr/0004-frozen-restore-and-fusion.md)；[docs/development/ontology-standard-mapping.md](../../../docs/development/ontology-standard-mapping.md)。

已读测试映射：

- [web/src/views/governance/exchange/**tests**/ontology-transfer.test.mjs](../../../web/src/views/governance/exchange/__tests__/ontology-transfer.test.mjs) · `frozen detail requests stay bound to resource and ontology revision`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[] / E[] / 角色['EDITOR']；正文行145–194；SHA-256 `7a83195e1a2273f11406aed830d467c55269004a08622137ac4da5dd2eacbd7a`。
  局部已验：S3/S5切revision1→2取消旧资源，旧成功不回填；未测试规则UNAVAILABLE和checksum。

具体未覆盖：

- S3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“选择历史revision”。 本项仅已验证这些片段：S3/S5切revision1→2取消旧资源，旧成功不回填；未测试规则UNAVAILABLE和checksum。
- S4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“点资源/规则/父类/关系端点查看”。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“切版本并读取缺失快照”。 本项仅已验证这些片段：S3/S5切revision1→2取消旧资源，旧成功不回填；未测试规则UNAVAILABLE和checksum。
- E1 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“只读固定payload/IRI/checksum/引用”。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“旧规则正文缺失显UNAVAILABLE”。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“不回查当前数据补历史”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0128`；本矩阵未合并运行结果。

### FE-AC-20261205-0129 · 恢复导入预检、摘要与显式事务应用

模块：版本与交换；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR。

入口：`/governance/export`（`ontology-export`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；独立空安装库；授权Turtle/JSON-LD输入。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：选择/粘贴文件并预检
4. S4：查看摘要/依赖/不支持项
5. S5：保持内容不变后确认应用

预期：

1. E1：预检不写
2. E2：只完整支持子集可应用
3. E3：IRI保留而本地ID/版本重新分配
4. E4：一次事务无部分恢复

源码：[web/src/views/governance/exchange/OntologyExchangePage.vue](../../../web/src/views/governance/exchange/OntologyExchangePage.vue)（行132）；[web/src/views/governance/exchange/components/OntologyRestore.vue](../../../web/src/views/governance/exchange/components/OntologyRestore.vue)（行1）。

契约文档：[docs/adr/0004-frozen-restore-and-fusion.md](../../../docs/adr/0004-frozen-restore-and-fusion.md)；[docs/development/ontology-standard-mapping.md](../../../docs/development/ontology-standard-mapping.md)。

已读测试映射：

- [e2e/ontology-restore-flow.spec.ts](../../../e2e/ontology-restore-flow.spec.ts) · `ontology-restore-flow.spec.ts › UI export, restore into an independent database, and semantic reexport`；E2E / PARTIAL_ASSERTIONS；S[3, 5] / E[] / 角色['ADMIN']；正文行123–159；SHA-256 `4d937eb609dfb4f2b7fea817d9401abd955bf98ad0d40869204e8d886ffc611b`。
  局部已验：E3IRI同构与本地r1；未比较重新分配ID。
  范围限制：独立库预检/应用、本地r1、同构再导出；缺预检零写、完整支持子集与事务失败注入。

具体未覆盖：

- S3 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“选择/粘贴文件并预检”的完整断言。
- S4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“查看摘要/依赖/不支持项”。
- S5 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“保持内容不变后确认应用”的完整断言。
- E1 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“预检不写”。
- E2 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“只完整支持子集可应用”。
- E3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“IRI保留而本地ID/版本重新分配”。 本项仅已验证这些片段：E3IRI同构与本地r1；未比较重新分配ID。
- E4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“一次事务无部分恢复”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS；完整OWL/SHACL规则、命名图及外部上下文不支持恢复。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0129`；本矩阵未合并运行结果。

### FE-AC-20261205-0130 · 恢复内容变化、冲突、外链与权限拒绝

模块：版本与交换；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/governance/export`（`ontology-export`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；64KiB/2000三元组边界；已有同名/IRI；外部context/imports。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：预检成功后改输入
4. S4：导入重复身份或未消费三元组/外部上下文
5. S5：VIEWER尝试预检/应用写入

预期：

1. E1：改变内容撤销预检授权
2. E2：重复或不支持全拒绝且无部分写
3. E3：不联网解析
4. E4：VIEWER禁应用

源码：[web/src/views/governance/exchange/OntologyExchangePage.vue](../../../web/src/views/governance/exchange/OntologyExchangePage.vue)（行1）；[web/src/views/governance/exchange/components/OntologyRestore.vue](../../../web/src/views/governance/exchange/components/OntologyRestore.vue)（行1）。

契约文档：[docs/adr/0004-frozen-restore-and-fusion.md](../../../docs/adr/0004-frozen-restore-and-fusion.md)；[docs/development/ontology-standard-mapping.md](../../../docs/development/ontology-standard-mapping.md)。

已读测试映射：

- [e2e/ontology-restore-flow.spec.ts](../../../e2e/ontology-restore-flow.spec.ts) · `ontology-restore-flow.spec.ts › UI export, restore into an independent database, and semantic reexport`；E2E / PARTIAL_ASSERTIONS；S[] / E[] / 角色['ADMIN']；正文行164–179；SHA-256 `4d937eb609dfb4f2b7fea817d9401abd955bf98ad0d40869204e8d886ffc611b`。
  范围限制：重复RESOURCE_EXISTS禁apply；缺内容变化/外链/零部分写/VIEWER。
- [e2e/governance-redesign.browser.ts](../../../e2e/governance-redesign.browser.ts) · `governance-redesign.browser.ts › VIEWER uses governance read paths and rule test only; API rejects other writes`；E2E / PARTIAL_ASSERTIONS；S[5] / E[4] / 角色['VIEWER']；正文行135–204；SHA-256 `1f810948979e7d03587a4b5594e05b887e94bb0ce0e9d7578592b9fc9ee0f3fc`。
  范围限制：预检/应用UI禁用且预检API403；未直接restore apply API请求，保留此局部边界。

具体未覆盖：

- S3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“预检成功后改输入”。
- S4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“导入重复身份或未消费三元组/外部上下文”。
- S5 · ADMIN/EDITOR：已在VIEWER角色核对本项；仍缺ADMIN/EDITOR角色下“VIEWER尝试预检/应用写入”的完整断言。
- E1 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“改变内容撤销预检授权”。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“重复或不支持全拒绝且无部分写”。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“不联网解析”。
- E4 · ADMIN/EDITOR：已在VIEWER角色核对本项；仍缺ADMIN/EDITOR角色下“VIEWER禁应用”的完整断言。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0130`；本矩阵未合并运行结果。

### FE-AC-20261205-0131 · SQLite/MySQL/PostgreSQL连接配置与创建前测试

模块：数据接入；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR。

入口：`/datasources`（`datasources`）；实现：`EXTERNAL_CONFIGURATION`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；虚构只读源；网络驱动分别存在/缺失。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：选择连接种类填路径或host/port/database/user/credential
4. S4：非法字段校验
5. S5：测试连接再创建

预期：

1. E1：按种类展示字段
2. E2：隐式端口正确
3. E3：仅当前参数测试结果有效
4. E4：失败保留输入
5. E5：不回显秘密

源码：[web/src/views/data-integration/sources/DataSourcesPage.vue](../../../web/src/views/data-integration/sources/DataSourcesPage.vue)（行334）；[web/src/views/data-integration/sources/DataSourcesPage.vue](../../../web/src/views/data-integration/sources/DataSourcesPage.vue)（行365）；[web/src/views/data-integration/sources/sourceForm.ts](../../../web/src/views/data-integration/sources/sourceForm.ts)（行1）。

契约文档：[docs/operations/configuration.md](../../../docs/operations/configuration.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [e2e/ui-polish.spec.ts](../../../e2e/ui-polish.spec.ts) · `ui-polish.spec.ts › connection feedback belongs to the current parameters and ignores delayed results`；E2E / PARTIAL_ASSERTIONS；S[] / E[3] / 角色['ADMIN']；正文行109–153；SHA-256 `bebbe89762ee89a0c509ede9757c896ac8fd8f7ffad1d3fad5c1a3d075daada9`。
  局部已验：SQLite真实连接成功后参数改动清反馈；A→B→A晚成功忽略，重试成功；未创建三种连接。
- [web/src/views/data-integration/sources/**tests**/sources-form.test.mjs](../../../web/src/views/data-integration/sources/__tests__/sources-form.test.mjs) · `real number/password fields preserve null defaults, zero and credential whitespace`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[] / E[2] / 角色['EDITOR']；正文行65–102；SHA-256 `e8d6b0dedddf8760badcdb35115ba7d8dd3dfdb0d962db6d74bc1a56d6e3448a`。
  局部已验：mysql默认3306、postgresql5432；显式0不强制默认；空credential省略，空table_count不显示0。
  范围限制：表单API夹具，不是外部MySQL/PostgreSQL真实连通

具体未覆盖：

- S3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“选择连接种类填路径或host/port/database/user/credential”。
- S4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“非法字段校验”。
- S5 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“测试连接再创建”。
- E1 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“按种类展示字段”。
- E2 · ADMIN：已在EDITOR角色核对本项；仍缺ADMIN角色下“隐式端口正确”的完整断言。
- E3 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“仅当前参数测试结果有效”的完整断言。
- E4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“失败保留输入”。
- E5 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“不回显秘密”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS；MySQL/PostgreSQL源需额外驱动/网络授权；SQLite仅隔离虚构源。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0131`；本矩阵未合并运行结果。

### FE-AC-20261205-0132 · 已保存连接测试、编辑秘密保留及删除

模块：数据接入；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR。

入口：`/datasources`（`datasources`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；存储连接含秘密；可控测试/保存/删除失败。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：测试已有连接
4. S4：编辑显示名且留空秘密再保存
5. S5：取消/确认删除

预期：

1. E1：空秘密省略表示保留
2. E2：不提交掩码参数
3. E3：单行锁防冲突
4. E4：失败保留原对象
5. E5：成功才刷新

源码：[web/src/views/data-integration/sources/DataSourcesPage.vue](../../../web/src/views/data-integration/sources/DataSourcesPage.vue)（行448）；[web/src/views/data-integration/sources/DataSourcesPage.vue](../../../web/src/views/data-integration/sources/DataSourcesPage.vue)（行392）；[web/src/views/data-integration/sources/DataSourcesPage.vue](../../../web/src/views/data-integration/sources/DataSourcesPage.vue)（行428）。

契约文档：[docs/operations/configuration.md](../../../docs/operations/configuration.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [e2e/design-system-c2-forms.spec.ts](../../../e2e/design-system-c2-forms.spec.ts) · `design-system-c2-forms.spec.ts › sources: real field validation, failed save, draft protection, local pages and credential omission`；E2E / PARTIAL_ASSERTIONS；S[] / E[] / 角色['ADMIN']；正文行208–220；SHA-256 `ab414b20cc3d9b053a66a8ecb1107b83cff644ef42763328bf83ba2aaa839dc3`。
  范围限制：仅credential留空省略及改名；缺秘密替换/删除保护

具体未覆盖：

- S3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“测试已有连接”。
- S4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“编辑显示名且留空秘密再保存”。
- S5 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“取消/确认删除”。
- E1 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“空秘密省略表示保留”。
- E2 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“不提交掩码参数”。
- E3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“单行锁防冲突”。
- E4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“失败保留原对象”。
- E5 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“成功才刷新”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0132`；本矩阵未合并运行结果。

### FE-AC-20261205-0133 · 连接反馈归属与源库列表筛选

模块：数据接入；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/datasources`（`datasources`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；连接A/B/A参数变化；多页源列表。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：按名称/kind/status筛选并清空重置
4. S4：修改测试参数后释放旧测试响应
5. S5：刷新列表

预期：

1. E1：筛选身份不被语言改变
2. E2：错误不伪造连接成功
3. E3：旧反馈清除且不释放新busy
4. E4：VIEWER只读

源码：[web/src/views/data-integration/sources/DataSourcesPage.vue](../../../web/src/views/data-integration/sources/DataSourcesPage.vue)（行317）；[web/src/views/data-integration/sources/DataSourcesPage.vue](../../../web/src/views/data-integration/sources/DataSourcesPage.vue)（行328）；[web/src/views/data-integration/sources/DataSourcesPage.vue](../../../web/src/views/data-integration/sources/DataSourcesPage.vue)（行272）。

契约文档：[docs/operations/configuration.md](../../../docs/operations/configuration.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [e2e/ui-polish.spec.ts](../../../e2e/ui-polish.spec.ts) · `ui-polish.spec.ts › connection feedback belongs to the current parameters and ignores delayed results`；E2E / PARTIAL_ASSERTIONS；S[4] / E[] / 角色['ADMIN']；正文行109–153；SHA-256 `bebbe89762ee89a0c509ede9757c896ac8fd8f7ffad1d3fad5c1a3d075daada9`。
  局部已验：E3旧结果清除且test可用；没有新并行busy断言。
- [e2e/design-system-c2-forms.spec.ts](../../../e2e/design-system-c2-forms.spec.ts) · `design-system-c2-forms.spec.ts › source filter preserves identity through locale changes and clearing, while reset removes it`；E2E / PARTIAL_ASSERTIONS；S[] / E[1] / 角色['ADMIN']；正文行19–53；SHA-256 `ab414b20cc3d9b053a66a8ecb1107b83cff644ef42763328bf83ba2aaa839dc3`。
  局部已验：S3 status筛选/名称搜索/clear保留status/reset清status；kind未覆盖。

具体未覆盖：

- S3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“按名称/kind/status筛选并清空重置”。 本项仅已验证这些片段：S3 status筛选/名称搜索/clear保留status/reset清status；kind未覆盖。
- S4 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“修改测试参数后释放旧测试响应”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“刷新列表”。
- E1 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“筛选身份不被语言改变”的完整断言。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“错误不伪造连接成功”。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“旧反馈清除且不释放新busy”。 本项仅已验证这些片段：E3旧结果清除且test可用；没有新并行busy断言。
- E4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“VIEWER只读”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0133`；本矩阵未合并运行结果。

### FE-AC-20261205-0134 · 采集元数据、快照版本及结构差异

模块：数据接入；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR。

入口：`/datasources/catalog`（`data-catalog`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；可只读访问源；两次源结构有变化。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：选择源并采集
4. S4：选择旧/新快照
5. S5：查看表/列/主外键及差异

预期：

1. E1：只采集结构
2. E2：快照revision准确
3. E3：diff增删改真实
4. E4：缺快照、连接失败、加载与空结构分开

源码：[web/src/views/data-integration/catalog/DataCatalogPage.vue](../../../web/src/views/data-integration/catalog/DataCatalogPage.vue)（行494）；[web/src/views/data-integration/catalog/DataCatalogPage.vue](../../../web/src/views/data-integration/catalog/DataCatalogPage.vue)（行385）；[web/src/views/data-integration/catalog/DataCatalogPage.vue](../../../web/src/views/data-integration/catalog/DataCatalogPage.vue)（行254）。

契约文档：[docs/operations/configuration.md](../../../docs/operations/configuration.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [web/src/views/data-integration/catalog/**tests**/catalog-migration.test.mjs](../../../web/src/views/data-integration/catalog/__tests__/catalog-migration.test.mjs) · `catalog preserves removed columns and every removed table in an absent schema`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[] / E[] / 角色['EDITOR']；正文行216–245；SHA-256 `2e704de734dec5626e190ef931015d2f69284cdd99c4074077f76a938ea01ee8`。
  局部已验：E3受控diff展示removed schema两表与gone列；未验证真实采集后新增/修改diff。
- [web/src/views/data-integration/catalog/**tests**/catalog-migration.test.mjs](../../../web/src/views/data-integration/catalog/__tests__/catalog-migration.test.mjs) · `catalog no_snapshot is empty while ordinary failure remains an error`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[] / E[] / 角色['EDITOR']；正文行276–290；SHA-256 `2e704de734dec5626e190ef931015d2f69284cdd99c4074077f76a938ea01ee8`。
  局部已验：E4no_snapshot无error，普通失败有error；loading/空结构未全部核对。

具体未覆盖：

- S3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“选择源并采集”。
- S4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“选择旧/新快照”。
- S5 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“查看表/列/主外键及差异”。
- E1 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“只采集结构”。
- E2 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“快照revision准确”。
- E3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“diff增删改真实”。 本项仅已验证这些片段：E3受控diff展示removed schema两表与gone列；未验证真实采集后新增/修改diff。
- E4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“缺快照、连接失败、加载与空结构分开”。 本项仅已验证这些片段：E4no_snapshot无error，普通失败有error；loading/空结构未全部核对。

限制：本执行者未运行E2E/业务单测；候选不等于PASS；元数据采集是写快照，VIEWER只能读取既有快照。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0134`；本矩阵未合并运行结果。

### FE-AC-20261205-0135 · 目录树、列检视、按需五行样例与映射引用

模块：数据接入；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/datasources/catalog`（`data-catalog`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；多schema/table；对应映射及5行以上源。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：展开目录树并选表/列
4. S4：显式请求样例后换表/快照
5. S5：查看该表映射引用并进入工作台

预期：

1. E1：列详情选中正确
2. E2：不自动取样
3. E3：样例最多5行且是实时源非冻结快照
4. E4：引用展示依赖与变更警告

源码：[web/src/views/data-integration/catalog/DataCatalogPage.vue](../../../web/src/views/data-integration/catalog/DataCatalogPage.vue)（行378）；[web/src/views/data-integration/catalog/DataCatalogPage.vue](../../../web/src/views/data-integration/catalog/DataCatalogPage.vue)（行362）；[web/src/views/data-integration/catalog/DataCatalogPage.vue](../../../web/src/views/data-integration/catalog/DataCatalogPage.vue)（行341）；[web/src/views/data-integration/catalog/DataCatalogPage.vue](../../../web/src/views/data-integration/catalog/DataCatalogPage.vue)（行594）；[web/src/views/data-integration/catalog/components/CatalogSamples.vue](../../../web/src/views/data-integration/catalog/components/CatalogSamples.vue)（行1）。

契约文档：[docs/operations/configuration.md](../../../docs/operations/configuration.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [web/src/views/data-integration/catalog/**tests**/catalog-samples.test.mjs](../../../web/src/views/data-integration/catalog/__tests__/catalog-samples.test.mjs) · `catalog samples are explicitly requested, bounded, and discarded on table or snapshot changes`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[4] / E[2] / 角色['EDITOR']；正文行14–61；SHA-256 `66706f3fea1feacd4dadc3323cf33489ae38d6eb846963d6f12fcc3b93208330`。
  局部已验：E3请求limit5/offset0绑定当前源schema/table，不传snapshot；未运行真实源验证5行上限。

具体未覆盖：

- S3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“展开目录树并选表/列”。
- S4 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“显式请求样例后换表/快照”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“查看该表映射引用并进入工作台”。
- E1 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“列详情选中正确”。
- E2 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“不自动取样”的完整断言。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“样例最多5行且是实时源非冻结快照”。 本项仅已验证这些片段：E3请求limit5/offset0绑定当前源schema/table，不传snapshot；未运行真实源验证5行上限。
- E4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“引用展示依赖与变更警告”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0135`；本矩阵未合并运行结果。

### FE-AC-20261205-0136 · 源/快照切换竞态与独立重试

模块：数据接入；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/datasources/catalog`（`data-catalog`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；A/B两源及多快照；可控迟到/失败。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：A→B→A并延迟旧读取
4. S4：独立失败目录或引用
5. S5：重试当前对象

预期：

1. E1：仅接受当前快照/源
2. E2：error不变空
3. E3：独立重试保留其他有效结构
4. E4：未配置源说明前提

源码：[web/src/views/data-integration/catalog/DataCatalogPage.vue](../../../web/src/views/data-integration/catalog/DataCatalogPage.vue)（行423）；[web/src/views/data-integration/catalog/DataCatalogPage.vue](../../../web/src/views/data-integration/catalog/DataCatalogPage.vue)（行391）；[web/src/views/data-integration/catalog/DataCatalogPage.vue](../../../web/src/views/data-integration/catalog/DataCatalogPage.vue)（行590）。

契约文档：[docs/operations/configuration.md](../../../docs/operations/configuration.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [e2e/ui-redesign-states.spec.ts](../../../e2e/ui-redesign-states.spec.ts) · `ui-redesign-states.spec.ts › catalog: metadata loading, failure, retry and real table selection`；E2E / PARTIAL_ASSERTIONS；S[4, 5] / E[2] / 角色['ADMIN']；正文行448–477；SHA-256 `cfaa5a72100618c240c43c246622075d24092b368d191ab1d2b1405799074bb8`。
  范围限制：只有目录metadata503→重试→真实enterprise表；不是引用错误
- [web/src/views/data-integration/catalog/**tests**/catalog-migration.test.mjs](../../../web/src/views/data-integration/catalog/__tests__/catalog-migration.test.mjs) · `catalog snapshot A to B to A retains the latest A and rejects stale finalizers`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[3] / E[1] / 角色['EDITOR']；正文行100–125；SHA-256 `2e704de734dec5626e190ef931015d2f69284cdd99c4074077f76a938ea01ee8`。
  范围限制：同A回返仍拒绝旧A；新版revision99才接受
- [web/src/views/data-integration/catalog/**tests**/catalog-migration.test.mjs](../../../web/src/views/data-integration/catalog/__tests__/catalog-migration.test.mjs) · `references A to B to A ignore stale success, error and finally`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[] / E[] / 角色['EDITOR']；正文行127–151；SHA-256 `2e704de734dec5626e190ef931015d2f69284cdd99c4074077f76a938ea01ee8`。
  局部已验：引用请求独立取消且只接受最新mapping3；没有当前引用失败重试。

具体未覆盖：

- S3 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“A→B→A并延迟旧读取”的完整断言。
- S4 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“独立失败目录或引用”的完整断言。
- S5 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“重试当前对象”的完整断言。
- E1 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“仅接受当前快照/源”的完整断言。
- E2 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“error不变空”的完整断言。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“独立重试保留其他有效结构”。
- E4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“未配置源说明前提”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0136`；本矩阵未合并运行结果。

### FE-AC-20261205-0137 · 实时样例查询、schema/table与offset窗口

模块：数据接入；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/datasources/preview`（`sample-preview`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；元数据存在；源记录含0/false/null；恰20/40行。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：选源/schema/table与limit后预览
4. S4：上一/下一窗口
5. S5：精确整批末尾进入空尾批并返回

预期：

1. E1：只读查询
2. E2：0/false/null区分
3. E3：URL选择/offset保留
4. E4：没有total不宣称精确页数
5. E5：空尾返回最后有效窗口

源码：[web/src/views/data-integration/catalog/preview/SamplePreviewPage.vue](../../../web/src/views/data-integration/catalog/preview/SamplePreviewPage.vue)（行311）；[web/src/views/data-integration/catalog/preview/SamplePreviewPage.vue](../../../web/src/views/data-integration/catalog/preview/SamplePreviewPage.vue)（行367）。

契约文档：[docs/operations/configuration.md](../../../docs/operations/configuration.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [web/src/views/data-integration/catalog/preview/**tests**/batch-page-size.test.mjs](../../../web/src/views/data-integration/catalog/preview/__tests__/batch-page-size.test.mjs) · `test_failed_tail_retry_restores_cached_samples_and_errors_keep_interpolation_params`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[5] / E[5] / 角色['EDITOR']；正文行70–95；SHA-256 `f7d6a35b88ced80609b9725fe8b560acdc8d36039e6a6793127932bfc92db689`。
  范围限制：20条成功→offset20失败→重试空尾恢复缓存，3次请求无refetch
- [web/src/views/data-integration/catalog/**tests**/catalog-migration.test.mjs](../../../web/src/views/data-integration/catalog/__tests__/catalog-migration.test.mjs) · `preview cells preserve zero, false, null, missing and source row-number fields`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[] / E[2] / 角色['EDITOR']；正文行450–474；SHA-256 `2e704de734dec5626e190ef931015d2f69284cdd99c4074077f76a938ea01ee8`。

具体未覆盖：

- S3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“选源/schema/table与limit后预览”。
- S4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“上一/下一窗口”。
- S5 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“精确整批末尾进入空尾批并返回”的完整断言。
- E1 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“只读查询”。
- E2 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“0/false/null区分”的完整断言。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“URL选择/offset保留”。
- E4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“没有total不宣称精确页数”。
- E5 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“空尾返回最后有效窗口”的完整断言。

限制：本执行者未运行E2E/业务单测；候选不等于PASS；预览容量≤100、offset≤10000；truncated不等于全库精确hasMore。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0137`；本矩阵未合并运行结果。

### FE-AC-20261205-0138 · 缺元数据采集、失败保留与并发阻断

模块：数据接入；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/datasources/preview`（`sample-preview`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；无源/无快照/读取失败；写角色可采集。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：无快照打开预览
4. S4：写角色采集或读取latest
5. S5：延迟查询重复提交后失败重试

预期：

1. E1：未满足前提禁查询
2. E2：VIEWER禁采集
3. E3：pending只一次
4. E4：错误可恢复且不跨表显示旧数据

源码：[web/src/views/data-integration/catalog/preview/SamplePreviewPage.vue](../../../web/src/views/data-integration/catalog/preview/SamplePreviewPage.vue)（行258）；[web/src/views/data-integration/catalog/preview/SamplePreviewPage.vue](../../../web/src/views/data-integration/catalog/preview/SamplePreviewPage.vue)（行234）；[web/src/views/data-integration/catalog/preview/SamplePreviewPage.vue](../../../web/src/views/data-integration/catalog/preview/SamplePreviewPage.vue)（行311）。

契约文档：[docs/operations/configuration.md](../../../docs/operations/configuration.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [e2e/ui-redesign-states.spec.ts](../../../e2e/ui-redesign-states.spec.ts) · `ui-redesign-states.spec.ts › preview: loading, duplicate prevention, error and retry to real rows`；E2E / PARTIAL_ASSERTIONS；S[5] / E[3] / 角色['ADMIN']；正文行504–548；SHA-256 `cfaa5a72100618c240c43c246622075d24092b368d191ab1d2b1405799074bb8`。
  局部已验：E4本表503可重试恢复真实行数；未切表。
- [web/src/views/data-integration/catalog/**tests**/catalog-migration.test.mjs](../../../web/src/views/data-integration/catalog/__tests__/catalog-migration.test.mjs) · `both pages reject VIEWER capture even when called directly`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[] / E[2] / 角色['VIEWER']；正文行292–313；SHA-256 `2e704de734dec5626e190ef931015d2f69284cdd99c4074077f76a938ea01ee8`。

具体未覆盖：

- S3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“无快照打开预览”。
- S4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“写角色采集或读取latest”。
- S5 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“延迟查询重复提交后失败重试”的完整断言。
- E1 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“未满足前提禁查询”。
- E2 · ADMIN/EDITOR：已在VIEWER角色核对本项；仍缺ADMIN/EDITOR角色下“VIEWER禁采集”的完整断言。
- E3 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“pending只一次”的完整断言。
- E4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“错误可恢复且不跨表显示旧数据”。 本项仅已验证这些片段：E4本表503可重试恢复真实行数；未切表。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0138`；本矩阵未合并运行结果。

### FE-AC-20261205-0139 · 新建/选择/复制/删除映射及地址步骤

模块：映射与抽取；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR。

入口：`/extraction`（`mapping-wizard`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；有效本体和已发布映射；新草稿。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：创建新映射填写名称
4. S4：选择已有或复制已发布为草稿
5. S5：切步骤/刷新并尝试删除草稿

预期：

1. E1：选中mapping/source/step恢复
2. E2：复制保留冻结规则但为独立草稿
3. E3：删除确认和引用保护
4. E4：新映射不误承接旧草稿

源码：[web/src/views/data-integration/mapping/MappingWorkbenchPage.vue](../../../web/src/views/data-integration/mapping/MappingWorkbenchPage.vue)（行1148）；[web/src/views/data-integration/mapping/MappingWorkbenchPage.vue](../../../web/src/views/data-integration/mapping/MappingWorkbenchPage.vue)（行1201）；[web/src/views/data-integration/mapping/MappingWorkbenchPage.vue](../../../web/src/views/data-integration/mapping/MappingWorkbenchPage.vue)（行1274）；[web/src/views/data-integration/mapping/MappingWorkbenchPage.vue](../../../web/src/views/data-integration/mapping/MappingWorkbenchPage.vue)（行1181）。

契约文档：[docs/development/mapping-extraction-canvas.md](../../../docs/development/mapping-extraction-canvas.md)；[docs/adr/0006-extraction-task-ownership.md](../../../docs/adr/0006-extraction-task-ownership.md)。

已读测试映射：

- [web/src/views/data-integration/mapping/**tests**/mapping-wizard.test.mjs](../../../web/src/views/data-integration/mapping/__tests__/mapping-wizard.test.mjs) · `mapping URL follows selected saved object and restores source and safe step`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[] / E[1] / 角色['EDITOR']；正文行271–297；SHA-256 `f4cbeaee099359e354616aba34e55c01ebd1eab1553b495bc4c411ef69eb8f39`。
  局部已验：S4已有mapping选择；S5路由恢复源和safe step并保留KB返回；无复制/删除。
- [e2e/fusion-policy.spec.ts](../../../e2e/fusion-policy.spec.ts) · `fusion-policy.spec.ts › UI policies select and quarantine conflicting values with frozen source explanations`；E2E / PARTIAL_ASSERTIONS；S[3] / E[] / 角色['ADMIN']；正文行99–138；SHA-256 `81e55b387fb98f0d73460c1a5e070e102fb1729feca14b2b261a2ced1c2f5c02`。
  局部已验：S4已发布copy新草稿后priority仍1/2；没有删除引用保护。

具体未覆盖：

- S3 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“创建新映射填写名称”的完整断言。
- S4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“选择已有或复制已发布为草稿”。 本项仅已验证这些片段：S4已有mapping选择；S5路由恢复源和safe step并保留KB返回；无复制/删除；S4已发布copy新草稿后priority仍1/2；没有删除引用保护。
- S5 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“切步骤/刷新并尝试删除草稿”。 本项仅已验证这些片段：S4已有mapping选择；S5路由恢复源和safe step并保留KB返回；无复制/删除。
- E1 · ADMIN：已在EDITOR角色核对本项；仍缺ADMIN角色下“选中mapping/source/step恢复”的完整断言。
- E2 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“复制保留冻结规则但为独立草稿”。
- E3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“删除确认和引用保护”。
- E4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“新映射不误承接旧草稿”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0139`；本矩阵未合并运行结果。

### FE-AC-20261205-0140 · 源选择、元数据更新、20条样例与来源摘要

模块：映射与抽取；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/extraction`（`mapping-wizard`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；有本体资源；源有/无快照；历史映射无当前连接。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：选择源和表
4. S4：读取latest或写角色采集
5. S5：获取样例并本地搜索分页

预期：

1. E1：映射发布钉本体而非源连接
2. E2：新会话未选择源显示真实前提
3. E3：样例最多20条，pageSize只分本次样例

源码：[web/src/views/data-integration/mapping/MappingWorkbenchPage.vue](../../../web/src/views/data-integration/mapping/MappingWorkbenchPage.vue)（行1477）；[web/src/views/data-integration/mapping/MappingWorkbenchPage.vue](../../../web/src/views/data-integration/mapping/MappingWorkbenchPage.vue)（行1457）；[web/src/views/data-integration/mapping/MappingWorkbenchPage.vue](../../../web/src/views/data-integration/mapping/MappingWorkbenchPage.vue)（行1505）。

契约文档：[docs/development/mapping-extraction-canvas.md](../../../docs/development/mapping-extraction-canvas.md)；[docs/adr/0006-extraction-task-ownership.md](../../../docs/adr/0006-extraction-task-ownership.md)。

已读测试映射：

- [web/src/views/data-integration/mapping/**tests**/mapping-wizard.test.mjs](../../../web/src/views/data-integration/mapping/__tests__/mapping-wizard.test.mjs) · `sample search applies only on submit, preserves zero false null and resets the page`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[] / E[] / 角色['EDITOR']；正文行1141–1168；SHA-256 `f4cbeaee099359e354616aba34e55c01ebd1eab1553b495bc4c411ef69eb8f39`。
  局部已验：S5本次样例0/false/null提交搜索与reset/page1；没有真实请求20条上限。

具体未覆盖：

- S3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“选择源和表”。
- S4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“读取latest或写角色采集”。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“获取样例并本地搜索分页”。 本项仅已验证这些片段：S5本次样例0/false/null提交搜索与reset/page1；没有真实请求20条上限。
- E1 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“映射发布钉本体而非源连接”。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“新会话未选择源显示真实前提”。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“样例最多20条，pageSize只分本次样例”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS；发布映射可只读预览，采集/修改需写权限。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0140`；本矩阵未合并运行结果。

### FE-AC-20261205-0141 · 实体字段映射、转换、空值和默认值

模块：映射与抽取；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR。

入口：`/extraction`（`mapping-wizard`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；可写草稿；来源表列与目标数据属性。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：新增实体映射选目标/表
4. S4：逐字段选择来源、transform、nullPolicy/default
5. S5：切目标或表后检查配置

预期：

1. E1：只保存当前表/目标可用字段
2. E2：转换/空值/默认保留0/false/null
3. E3：不存在字段阻断
4. E4：修改撤销预览

源码：[web/src/views/data-integration/mapping/MappingWorkbenchPage.vue](../../../web/src/views/data-integration/mapping/MappingWorkbenchPage.vue)（行906）；[web/src/views/data-integration/mapping/MappingWorkbenchPage.vue](../../../web/src/views/data-integration/mapping/MappingWorkbenchPage.vue)（行787）；[web/src/views/data-integration/mapping/MappingWorkbenchPage.vue](../../../web/src/views/data-integration/mapping/MappingWorkbenchPage.vue)（行835）；[web/src/views/data-integration/mapping/MappingWorkbenchPage.vue](../../../web/src/views/data-integration/mapping/MappingWorkbenchPage.vue)（行915）；[web/src/views/data-integration/mapping/components/EntityMappingEditor.vue](../../../web/src/views/data-integration/mapping/components/EntityMappingEditor.vue)（行1）。

契约文档：[docs/development/mapping-extraction-canvas.md](../../../docs/development/mapping-extraction-canvas.md)；[docs/adr/0006-extraction-task-ownership.md](../../../docs/adr/0006-extraction-task-ownership.md)。

已读测试映射：

- [web/src/views/data-integration/mapping/**tests**/mapping-editors.test.mjs](../../../web/src/views/data-integration/mapping/__tests__/mapping-editors.test.mjs) · `test_entity_field_patches_preserve_props_and_original_form_indices`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[4] / E[] / 角色[]；正文行168–207；SHA-256 `10bf5cab7614159573fc86efaaed1b3d996b82ed3b29c22a244ac40986f2bac2`。
  局部已验：source_field/UPPER/SKIP/Fallback按原field index发patch，不改prop；未保存到API或验证0/false/null转换。
- [web/src/views/data-integration/mapping/**tests**/mapping-preview.test.mjs](../../../web/src/views/data-integration/mapping/__tests__/mapping-preview.test.mjs) · `preview sends one bounded cancellable request and accepts only the current clean result`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[] / E[4] / 角色[]；正文行45–64；SHA-256 `26039e09b654035d67adee052ebee84b90060e4890d5ba793bf062ade36b858f`。
  范围限制：修改draft签名立即currentPreviewIsClean=false，invalidate清preview

具体未覆盖：

- S3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“新增实体映射选目标/表”。
- S4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“逐字段选择来源、transform、nullPolicy/default”。
- S5 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“切目标或表后检查配置”。
- E1 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“只保存当前表/目标可用字段”。
- E2 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“转换/空值/默认保留0/false/null”。
- E3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“不存在字段阻断”。
- E4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“修改撤销预览”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0141`；本矩阵未合并运行结果。

### FE-AC-20261205-0142 · 稳定源键、增量字段、业务匹配键与融合策略

模块：映射与抽取；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR。

入口：`/extraction`（`mapping-wizard`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；来源稳定主键；多来源映射同目标；可用增量列。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：选择key_fields和incremental_field
4. S4：选择match_keys并配置来源优先级/null/conflict策略
5. S5：预览不同策略

预期：

1. E1：键和增量字段显式保存
2. E2：业务键融合必须显式策略
3. E3：更小优先级更高
4. E4：冲突/空值按策略，不能靠顺序选值

源码：[web/src/views/data-integration/mapping/MappingWorkbenchPage.vue](../../../web/src/views/data-integration/mapping/MappingWorkbenchPage.vue)（行857）；[web/src/views/data-integration/mapping/MappingWorkbenchPage.vue](../../../web/src/views/data-integration/mapping/MappingWorkbenchPage.vue)（行863）；[web/src/views/data-integration/mapping/MappingWorkbenchPage.vue](../../../web/src/views/data-integration/mapping/MappingWorkbenchPage.vue)（行791）；[web/src/views/data-integration/mapping/components/FusionPolicyEditor.vue](../../../web/src/views/data-integration/mapping/components/FusionPolicyEditor.vue)（行1）。

契约文档：[docs/development/mapping-extraction-canvas.md](../../../docs/development/mapping-extraction-canvas.md)；[docs/adr/0006-extraction-task-ownership.md](../../../docs/adr/0006-extraction-task-ownership.md)。

已读测试映射：

- [web/src/views/data-integration/mapping/**tests**/mapping-ai.test.mjs](../../../web/src/views/data-integration/mapping/__tests__/mapping-ai.test.mjs) · `fusion editor keeps numeric zero for validation and clears stale display on external null`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[] / E[] / 角色['EDITOR']；正文行95–121；SHA-256 `caf71b4719258e95e37845534e6bfad9c7fd67bd23268597838728ed007f6a1e`。
  局部已验：S4优先级0/null策略KEEP事件保留；外部null清所有旧策略。无真实融合执行或键保存。
- [e2e/fusion-policy.spec.ts](../../../e2e/fusion-policy.spec.ts) · `fusion-policy.spec.ts › UI policies select and quarantine conflicting values with frozen source explanations`；E2E / PARTIAL_ASSERTIONS；S[4, 5] / E[3] / 角色['ADMIN']；正文行99–193；SHA-256 `81e55b387fb98f0d73460c1a5e070e102fb1729feca14b2b261a2ced1c2f5c02`。
  局部已验：S3两个来源id行键/code业务键，未incremental；优先级1选First，改QUARANTINE变PARTIAL；无null真实数据故E4未全覆盖。

具体未覆盖：

- S3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“选择key_fields和incremental_field”。 本项仅已验证这些片段：S3两个来源id行键/code业务键，未incremental；优先级1选First，改QUARANTINE变PARTIAL；无null真实数据故E4未全覆盖。
- S4 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“选择match_keys并配置来源优先级/null/conflict策略”的完整断言。 本项仅已验证这些片段：S4优先级0/null策略KEEP事件保留；外部null清所有旧策略。无真实融合执行或键保存。
- S5 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“预览不同策略”的完整断言。
- E1 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“键和增量字段显式保存”。
- E2 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“业务键融合必须显式策略”。
- E3 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“更小优先级更高”的完整断言。
- E4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“冲突/空值按策略，不能靠顺序选值”。 本项仅已验证这些片段：S3两个来源id行键/code业务键，未incremental；优先级1选First，改QUARANTINE变PARTIAL；无null真实数据故E4未全覆盖。

限制：本执行者未运行E2E/业务单测；候选不等于PASS；业务键融合与增量追加的组合尚不支持。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0142`；本矩阵未合并运行结果。

### FE-AC-20261205-0143 · FK/JUNCTION/ASSOCIATIVE关系及端点候选/经由

模块：映射与抽取；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR。

入口：`/extraction`（`mapping-wizard`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；直接与带属性关系；FK/中间表/多态端点可用。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：分别配置三种关系模式
4. S4：设置双端引用字段、辨别字段、候选条件和via路径
5. S5：配置关联属性并删除候选

预期：

1. E1：模式和端点配置完整保存
2. E2：同端点多业务关系身份不合并
3. E3：非法/缺字段阻断
4. E4：删除只改目标候选

源码：[web/src/views/data-integration/mapping/MappingWorkbenchPage.vue](../../../web/src/views/data-integration/mapping/MappingWorkbenchPage.vue)（行921）；[web/src/views/data-integration/mapping/MappingWorkbenchPage.vue](../../../web/src/views/data-integration/mapping/MappingWorkbenchPage.vue)（行795）；[web/src/views/data-integration/mapping/MappingWorkbenchPage.vue](../../../web/src/views/data-integration/mapping/MappingWorkbenchPage.vue)（行869）；[web/src/views/data-integration/mapping/MappingWorkbenchPage.vue](../../../web/src/views/data-integration/mapping/MappingWorkbenchPage.vue)（行874）；[web/src/views/data-integration/mapping/MappingWorkbenchPage.vue](../../../web/src/views/data-integration/mapping/MappingWorkbenchPage.vue)（行808）；[web/src/views/data-integration/mapping/components/RelationMappingEditor.vue](../../../web/src/views/data-integration/mapping/components/RelationMappingEditor.vue)（行1）。

契约文档：[docs/development/mapping-extraction-canvas.md](../../../docs/development/mapping-extraction-canvas.md)；[docs/adr/0006-extraction-task-ownership.md](../../../docs/adr/0006-extraction-task-ownership.md)。

已读测试映射：

- [web/src/views/data-integration/mapping/**tests**/mapping-editors.test.mjs](../../../web/src/views/data-integration/mapping/__tests__/mapping-editors.test.mjs) · `test_relation_fk_and_join_emit_patches_and_candidate_actions_without_mutating_props`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[4] / E[] / 角色[]；正文行250–345；SHA-256 `10bf5cab7614159573fc86efaaed1b3d996b82ed3b29c22a244ac40986f2bac2`。
  局部已验：S3 FK→JOIN；S5候选remove(side,index1)/add，props不变；未持久保存。
- [web/src/views/data-integration/mapping/**tests**/mapping-editors.test.mjs](../../../web/src/views/data-integration/mapping/__tests__/mapping-editors.test.mjs) · `test_relation_parent_updates_preserve_independent_via_gates_and_associative_fields`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[] / E[] / 角色[]；正文行347–388；SHA-256 `10bf5cab7614159573fc86efaaed1b3d996b82ed3b29c22a244ac40986f2bac2`。
  局部已验：S3 ASSOCIATIVE父prop转换；S5关联属性patch、source/target via独立禁用；未真实抽取。

具体未覆盖：

- S3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“分别配置三种关系模式”。 本项仅已验证这些片段：S3 FK→JOIN；S5候选remove(side,index1)/add，props不变；未持久保存；S3 ASSOCIATIVE父prop转换；S5关联属性patch、source/target via独立禁用；未真实抽取。
- S4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“设置双端引用字段、辨别字段、候选条件和via路径”。
- S5 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“配置关联属性并删除候选”。 本项仅已验证这些片段：S3 FK→JOIN；S5候选remove(side,index1)/add，props不变；未持久保存；S3 ASSOCIATIVE父prop转换；S5关联属性patch、source/target via独立禁用；未真实抽取。
- E1 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“模式和端点配置完整保存”。
- E2 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“同端点多业务关系身份不合并”。
- E3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“非法/缺字段阻断”。
- E4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“删除只改目标候选”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0143`；本矩阵未合并运行结果。

### FE-AC-20261205-0144 · 实体/关系配置删除与失效预览

模块：映射与抽取；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR。

入口：`/extraction`（`mapping-wizard`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；已有多实体/关系映射与成功预览。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：删指定实体或关系map
4. S4：保留其他配置并编辑字段
5. S5：再尝试发布

预期：

1. E1：精确删除本map
2. E2：其他map保留
3. E3：任何草稿变更撤销预览与旧报告资格
4. E4：空实体配置阻断写入

源码：[web/src/views/data-integration/mapping/MappingWorkbenchPage.vue](../../../web/src/views/data-integration/mapping/MappingWorkbenchPage.vue)（行941）；[web/src/views/data-integration/mapping/MappingWorkbenchPage.vue](../../../web/src/views/data-integration/mapping/MappingWorkbenchPage.vue)（行945）；[web/src/views/data-integration/mapping/MappingWorkbenchPage.vue](../../../web/src/views/data-integration/mapping/MappingWorkbenchPage.vue)（行772）。

契约文档：[docs/development/mapping-extraction-canvas.md](../../../docs/development/mapping-extraction-canvas.md)；[docs/adr/0006-extraction-task-ownership.md](../../../docs/adr/0006-extraction-task-ownership.md)。

已读测试映射：

- [e2e/design-system-c2-forms.spec.ts](../../../e2e/design-system-c2-forms.spec.ts) · `design-system-c2-forms.spec.ts › mapping: empty entity collection focuses add action and rejects writes`；E2E / PARTIAL_ASSERTIONS；S[] / E[4] / 角色['ADMIN']；正文行55–111；SHA-256 `ab414b20cc3d9b053a66a8ecb1107b83cff644ef42763328bf83ba2aaa839dc3`。
  范围限制：空实体零写；缺多个map精确删除、其他map及旧预览失效

具体未覆盖：

- S3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“删指定实体或关系map”。
- S4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“保留其他配置并编辑字段”。
- S5 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“再尝试发布”。
- E1 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“精确删除本map”。
- E2 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“其他map保留”。
- E3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“任何草稿变更撤销预览与旧报告资格”。
- E4 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“空实体配置阻断写入”的完整断言。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0144`；本矩阵未合并运行结果。

### FE-AC-20261205-0145 · 草稿保存、编译预览与问题修正定位

模块：映射与抽取；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR。

入口：`/extraction`（`mapping-wizard`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；合法/非法草稿；固定本体及样例限制。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：保存草稿后运行compile/preview
4. S4：点字段/关系错误定位编辑行
5. S5：修正后重新预览

预期：

1. E1：只当前干净基线接受结果
2. E2：错误定位精确来源索引
3. E3：失败保留草稿
4. E4：PASS/NOT_RUN不失真

源码：[web/src/views/data-integration/mapping/MappingWorkbenchPage.vue](../../../web/src/views/data-integration/mapping/MappingWorkbenchPage.vue)（行1358）；[web/src/views/data-integration/mapping/MappingWorkbenchPage.vue](../../../web/src/views/data-integration/mapping/MappingWorkbenchPage.vue)（行1538）；[web/src/views/data-integration/mapping/MappingWorkbenchPage.vue](../../../web/src/views/data-integration/mapping/MappingWorkbenchPage.vue)（行812）；[web/src/views/data-integration/mapping/MappingWorkbenchPage.vue](../../../web/src/views/data-integration/mapping/MappingWorkbenchPage.vue)（行823）；[web/src/views/data-integration/mapping/composables/useMappingPreview.ts](../../../web/src/views/data-integration/mapping/composables/useMappingPreview.ts)（行1）。

契约文档：[docs/development/mapping-extraction-canvas.md](../../../docs/development/mapping-extraction-canvas.md)；[docs/adr/0006-extraction-task-ownership.md](../../../docs/adr/0006-extraction-task-ownership.md)。

已读测试映射：

- [web/src/views/data-integration/mapping/**tests**/mapping-preview.test.mjs](../../../web/src/views/data-integration/mapping/__tests__/mapping-preview.test.mjs) · `preview sends one bounded cancellable request and accepts only the current clean result`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[] / E[1] / 角色[]；正文行45–64；SHA-256 `26039e09b654035d67adee052ebee84b90060e4890d5ba793bf062ade36b858f`。
- [web/src/views/data-integration/mapping/**tests**/mapping-preview.test.mjs](../../../web/src/views/data-integration/mapping/__tests__/mapping-preview.test.mjs) · `current failures retain draft inputs and retry replaces the error; unmount rejects late results`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[] / E[3] / 角色[]；正文行104–122；SHA-256 `26039e09b654035d67adee052ebee84b90060e4890d5ba793bf062ade36b858f`。
- [web/src/views/data-integration/mapping/**tests**/mapping-wizard.test.mjs](../../../web/src/views/data-integration/mapping/__tests__/mapping-wizard.test.mjs) · `canvas issue location focuses the matching field in the exact source mapping`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[] / E[2] / 角色['EDITOR']；正文行464–497；SHA-256 `f4cbeaee099359e354616aba34e55c01ebd1eab1553b495bc4c411ef69eb8f39`。
  局部已验：S4字段错误定位到第二同类型来源mapIndex1和localId:name；未关系错误。

具体未覆盖：

- S3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“保存草稿后运行compile/preview”。
- S4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“点字段/关系错误定位编辑行”。 本项仅已验证这些片段：S4字段错误定位到第二同类型来源mapIndex1和localId:name；未关系错误。
- S5 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“修正后重新预览”。
- E1 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“只当前干净基线接受结果”。
- E2 · ADMIN：已在EDITOR角色核对本项；仍缺ADMIN角色下“错误定位精确来源索引”的完整断言。
- E3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“失败保留草稿”。
- E4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“PASS/NOT_RUN不失真”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0145`；本矩阵未合并运行结果。

### FE-AC-20261205-0146 · 发布映射冻结本体并从工作台运行

模块：映射与抽取；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR。

入口：`/extraction`（`mapping-wizard`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；本体已发布；有效当前预览；只读源和namespace。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：发布映射
4. S4：选择运行namespace启动
5. S5：查看运行返回并进入当前或保留结果

预期：

1. E1：冻结所选本体修订
2. E2：未发布本体/有误预览阻断
3. E3：运行失败不改当前成功图指针
4. E4：成功导航携run/graph

源码：[web/src/views/data-integration/mapping/MappingWorkbenchPage.vue](../../../web/src/views/data-integration/mapping/MappingWorkbenchPage.vue)（行1580）；[web/src/views/data-integration/mapping/MappingWorkbenchPage.vue](../../../web/src/views/data-integration/mapping/MappingWorkbenchPage.vue)（行1622）。

契约文档：[docs/development/mapping-extraction-canvas.md](../../../docs/development/mapping-extraction-canvas.md)；[docs/adr/0006-extraction-task-ownership.md](../../../docs/adr/0006-extraction-task-ownership.md)。

已读测试映射：

- [web/src/views/data-integration/mapping/**tests**/mapping-review-run.test.mjs](../../../web/src/views/data-integration/mapping/__tests__/mapping-review-run.test.mjs) · `failed run distinguishes a retained graph from this run publication`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[5] / E[] / 角色['EDITOR']；正文行354–379；SHA-256 `cd5b916ad232159ac86c6dc1d89416797094eadc822a9729ca87813494aca891`。
  局部已验：E3仅UI区分run42失败保留graph76/run41，非后端current保护；成功graph77事件正确。
- [web/src/views/data-integration/mapping/**tests**/mapping-wizard.test.mjs](../../../web/src/views/data-integration/mapping/__tests__/mapping-wizard.test.mjs) · `saving and publishing use the saved mapping and advance only its edit token`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[3] / E[] / 角色['EDITOR']；正文行637–651；SHA-256 `f4cbeaee099359e354616aba34e55c01ebd1eab1553b495bc4c411ef69eb8f39`。
  范围限制：save token0/1→publish token2→rev1/edit3；不能据此推断冻结本体内容

具体未覆盖：

- S3 · ADMIN：已在EDITOR角色核对本项；仍缺ADMIN角色下“发布映射”的完整断言。
- S4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“选择运行namespace启动”。
- S5 · ADMIN：已在EDITOR角色核对本项；仍缺ADMIN角色下“查看运行返回并进入当前或保留结果”的完整断言。
- E1 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“冻结所选本体修订”。
- E2 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“未发布本体/有误预览阻断”。
- E3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“运行失败不改当前成功图指针”。 本项仅已验证这些片段：E3仅UI区分run42失败保留graph76/run41，非后端current保护；成功graph77事件正确。
- E4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“成功导航携run/graph”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS；真实完整抽取及幂等不靠预览mock证明。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0146`；本矩阵未合并运行结果。

### FE-AC-20261205-0147 · 草稿/冻结图表切换、筛选、定位及视口

模块：映射与抽取；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/extraction`（`mapping-wizard`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；多来源/未映射类型/关系端点；可控冻结缺失。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：切图/表
4. S4：搜索按kind/映射状态/问题筛选
5. S5：选来源节点定位配置、关闭后键盘与滚轮导航

预期：

1. E1：展示筛选不改变抽取范围
2. E2：关系保留端点上下文
3. E3：来源精确
4. E4：冻结只读
5. E5：普通滚轮平移

源码：[web/src/views/data-integration/mapping/MappingWorkbenchPage.vue](../../../web/src/views/data-integration/mapping/MappingWorkbenchPage.vue)（行255）；[web/src/views/data-integration/components/MappingTypeCanvas.vue](../../../web/src/views/data-integration/components/MappingTypeCanvas.vue)（行1）；[web/src/views/data-integration/components/FrozenMappingCanvas.vue](../../../web/src/views/data-integration/components/FrozenMappingCanvas.vue)（行1）。

契约文档：[docs/development/mapping-extraction-canvas.md](../../../docs/development/mapping-extraction-canvas.md)；[docs/adr/0006-extraction-task-ownership.md](../../../docs/adr/0006-extraction-task-ownership.md)。

已读测试映射：

- [e2e/mapping-type-canvas.spec.ts](../../../e2e/mapping-type-canvas.spec.ts) · `mapping-type-canvas.spec.ts › frozen mapping graph shows partial scope, keyboard selection and viewport controls @real-api`；E2E / PARTIAL_ASSERTIONS；S[3, 5] / E[2, 3, 5] / 角色['ADMIN']；正文行12–70；SHA-256 `4ef96c85249edc6b5de6a6df2fa71ead0936b8520367fb7876e031f85a994297`。
  局部已验：S4只搜索relation机读名，kind/状态/问题filter缺；E4冻结标识但无写请求计数。

具体未覆盖：

- S3 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“切图/表”的完整断言。
- S4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“搜索按kind/映射状态/问题筛选”。 本项仅已验证这些片段：S4只搜索relation机读名，kind/状态/问题filter缺；E4冻结标识但无写请求计数。
- S5 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“选来源节点定位配置、关闭后键盘与滚轮导航”的完整断言。
- E1 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“展示筛选不改变抽取范围”。
- E2 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“关系保留端点上下文”的完整断言。
- E3 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“来源精确”的完整断言。
- E4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“冻结只读”。 本项仅已验证这些片段：S4只搜索relation机读名，kind/状态/问题filter缺；E4冻结标识但无写请求计数。
- E5 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“普通滚轮平移”的完整断言。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0147`；本矩阵未合并运行结果。

### FE-AC-20261205-0148 · 映射AI建议审核、来源定位与冲突再生成

模块：映射与抽取；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR。

入口：`/extraction`（`mapping-wizard`）；实现：`EXTERNAL_CONFIGURATION`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；已保存mapping及当前source；CHAT模型或合成协议。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：生成建议后选中具体项
4. S4：定位来源字段并采纳/拒绝
5. S5：草稿变化或冲突后再生成

预期：

1. E1：建议不覆盖现有转换/融合/端点配置
2. E2：上下文失效禁止应用
3. E3：重复请求不多写
4. E4：VIEWER禁写

源码：[web/src/views/data-integration/mapping/MappingWorkbenchPage.vue](../../../web/src/views/data-integration/mapping/MappingWorkbenchPage.vue)（行1）；[web/src/views/data-integration/mapping/components/ExtractionSuggestions.vue](../../../web/src/views/data-integration/mapping/components/ExtractionSuggestions.vue)（行1）。

契约文档：[docs/development/mapping-extraction-canvas.md](../../../docs/development/mapping-extraction-canvas.md)；[docs/adr/0006-extraction-task-ownership.md](../../../docs/adr/0006-extraction-task-ownership.md)。

已读测试映射：

- [web/src/views/data-integration/mapping/**tests**/mapping-ai.test.mjs](../../../web/src/views/data-integration/mapping/__tests__/mapping-ai.test.mjs) · `conflict recovery requires reviewing again and obsolete recovery cannot mutate a new context`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[] / E[2] / 角色['EDITOR']；正文行178–208；SHA-256 `caf71b4719258e95e37845534e6bfad9c7fd67bd23268597838728ed007f6a1e`。
  局部已验：S5冲突重读原建议并清选择，切target后旧重读无效；未实际再生成。

具体未覆盖：

- S3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“生成建议后选中具体项”。
- S4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“定位来源字段并采纳/拒绝”。
- S5 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“草稿变化或冲突后再生成”。 本项仅已验证这些片段：S5冲突重读原建议并清选择，切target后旧重读无效；未实际再生成。
- E1 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“建议不覆盖现有转换/融合/端点配置”。
- E2 · ADMIN：已在EDITOR角色核对本项；仍缺ADMIN角色下“上下文失效禁止应用”的完整断言。
- E3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“重复请求不多写”。
- E4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“VIEWER禁写”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS；真实模型需单独验收，旧标签补全与新建模协议分开。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0148`；本矩阵未合并运行结果。

### FE-AC-20261205-0149 · 创建立即/计划/增量任务及冻结范围只读

模块：映射与抽取；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR。

入口：`/extraction/tasks`（`extraction-tasks`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；已发布mapping revision；源/namespace；成功增量基线。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：选择mapping并查看冻结类型图
4. S4：输入立即或future run_after与incremental
5. S5：非法日期/前提阻断后创建

预期：

1. E1：提交最新已发布revision与5项任务上下文
2. E2：bool/date类型准确
3. E3：任务范围来自映射
4. E4：没有任务级类型选择

源码：[web/src/views/data-integration/tasks/ExtractionTasksPage.vue](../../../web/src/views/data-integration/tasks/ExtractionTasksPage.vue)（行345）；[web/src/views/data-integration/tasks/ExtractionTasksPage.vue](../../../web/src/views/data-integration/tasks/ExtractionTasksPage.vue)（行365）。

契约文档：[docs/development/mapping-extraction-canvas.md](../../../docs/development/mapping-extraction-canvas.md)；[docs/adr/0006-extraction-task-ownership.md](../../../docs/adr/0006-extraction-task-ownership.md)。

已读测试映射：

- [e2e/design-system-c2-forms.spec.ts](../../../e2e/design-system-c2-forms.spec.ts) · `design-system-c2-forms.spec.ts › tasks: validated frozen revision, scheduled date and boolean survive failed creation and retry`；E2E / PARTIAL_ASSERTIONS；S[] / E[2] / 角色['ADMIN']；正文行245–319；SHA-256 `ab414b20cc3d9b053a66a8ecb1107b83cff644ef42763328bf83ba2aaa839dc3`。
  范围限制：计划run_after/false/冻结映射/源及重试；缺立即/true/完整五上下文

具体未覆盖：

- S3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“选择mapping并查看冻结类型图”。
- S4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“输入立即或future run_after与incremental”。
- S5 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“非法日期/前提阻断后创建”。
- E1 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“提交最新已发布revision与5项任务上下文”。
- E2 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“bool/date类型准确”的完整断言。
- E3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“任务范围来自映射”。
- E4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“没有任务级类型选择”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0149`；本矩阵未合并运行结果。

### FE-AC-20261205-0150 · 任务刷新、分页、进度与取消请求

模块：映射与抽取；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/extraction/tasks`（`extraction-tasks`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；PENDING/RUNNING/终态任务；写角色取消。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：切任务页和容量
4. S4：打开任务详情后任务离开列表页再刷新
5. S5：写角色取消PENDING/RUNNING

预期：

1. E1：详情保持自身实时状态
2. E2：进度仅已记录阶段
3. E3：运行中取消先显示请求中，worker确认后才CANCELLED
4. E4：终态禁取消

源码：[web/src/views/data-integration/tasks/ExtractionTasksPage.vue](../../../web/src/views/data-integration/tasks/ExtractionTasksPage.vue)（行270）；[web/src/views/data-integration/tasks/ExtractionTasksPage.vue](../../../web/src/views/data-integration/tasks/ExtractionTasksPage.vue)（行93）；[web/src/views/data-integration/tasks/ExtractionTasksPage.vue](../../../web/src/views/data-integration/tasks/ExtractionTasksPage.vue)（行423）。

契约文档：[docs/development/mapping-extraction-canvas.md](../../../docs/development/mapping-extraction-canvas.md)；[docs/adr/0006-extraction-task-ownership.md](../../../docs/adr/0006-extraction-task-ownership.md)。

已读测试映射：

- [web/src/views/data-integration/tasks/**tests**/extraction-tasks.test.mjs](../../../web/src/views/data-integration/tasks/__tests__/extraction-tasks.test.mjs) · `an inspected task keeps its live state when it leaves the current result page`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[4] / E[1] / 角色['EDITOR']；正文行132–148；SHA-256 `3fb49864e259959ba51b4b18d2e60142b3bda2f0a0820e10d31f575b2946bb0e`。
- [web/src/views/data-integration/tasks/**tests**/extraction-tasks.test.mjs](../../../web/src/views/data-integration/tasks/__tests__/extraction-tasks.test.mjs) · `test_capacity_resets_task_page_and_cancels_prior_reads_without_accepting_server_size_drift`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[3] / E[] / 角色['EDITOR']；正文行644–674；SHA-256 `3fb49864e259959ba51b4b18d2e60142b3bda2f0a0820e10d31f575b2946bb0e`。
  范围限制：page3→size50重置page1，旧response999忽略，新total101正确
- [web/src/views/data-integration/tasks/**tests**/extraction-tasks.test.mjs](../../../web/src/views/data-integration/tasks/__tests__/extraction-tasks.test.mjs) · `VIEWER handlers cannot open, create or cancel and worker cancellation remains pending`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[] / E[3] / 角色['EDITOR', 'VIEWER']；正文行757–788；SHA-256 `3fb49864e259959ba51b4b18d2e60142b3bda2f0a0820e10d31f575b2946bb0e`。
  局部已验：S5 RUNNING取消请求登记但不预报CANCELLED；下一次读确认后清请求。未单独PENDING和终态取消。

具体未覆盖：

- S3 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“切任务页和容量”的完整断言。
- S4 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“打开任务详情后任务离开列表页再刷新”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“写角色取消PENDING/RUNNING”。 本项仅已验证这些片段：S5 RUNNING取消请求登记但不预报CANCELLED；下一次读确认后清请求。未单独PENDING和终态取消。
- E1 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“详情保持自身实时状态”的完整断言。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“进度仅已记录阶段”。
- E3 · ADMIN：已在EDITOR/VIEWER角色核对本项；仍缺ADMIN角色下“运行中取消先显示请求中，worker确认后才CANCELLED”的完整断言。
- E4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“终态禁取消”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS；租约/超时跨进程恢复由后端补证，不能仅从UI判成功。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0150`；本矩阵未合并运行结果。

### FE-AC-20261205-0151 · 任务冻结类型图、未运行/候选/结果统计和运行跳转

模块：映射与抽取；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/extraction/tasks`（`extraction-tasks`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；未运行、启动前取消、运行中、失败及成功任务。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：打开任务行冻结图
4. S4：查看类型统计与候选/发布范围
5. S5：从run_id进入运行详情

预期：

1. E1：没有逐类型进度显示未记录
2. E2：启动前取消可表示未运行
3. E3：完整统计不由截断节点推算
4. E4：跳转run身份正确

源码：[web/src/views/data-integration/tasks/ExtractionTasksPage.vue](../../../web/src/views/data-integration/tasks/ExtractionTasksPage.vue)（行93）；[web/src/views/data-integration/tasks/ExtractionTasksPage.vue](../../../web/src/views/data-integration/tasks/ExtractionTasksPage.vue)（行444）；[web/src/views/data-integration/components/FrozenMappingCanvas.vue](../../../web/src/views/data-integration/components/FrozenMappingCanvas.vue)（行1）。

契约文档：[docs/development/mapping-extraction-canvas.md](../../../docs/development/mapping-extraction-canvas.md)；[docs/adr/0006-extraction-task-ownership.md](../../../docs/adr/0006-extraction-task-ownership.md)。

已读测试映射：

- [e2e/mapping-type-canvas.spec.ts](../../../e2e/mapping-type-canvas.spec.ts) · `mapping-type-canvas.spec.ts › run graph presents complete result totals and existing entity browser entry @real-api`；E2E / PARTIAL_ASSERTIONS；S[] / E[3] / 角色['ADMIN']；正文行126–145；SHA-256 `4ef96c85249edc6b5de6a6df2fa71ead0936b8520367fb7876e031f85a994297`。
  范围限制：完整API total非截断节点；缺任务取消/未运行及跳run

具体未覆盖：

- S3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“打开任务行冻结图”。
- S4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“查看类型统计与候选/发布范围”。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“从run_id进入运行详情”。
- E1 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“没有逐类型进度显示未记录”。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“启动前取消可表示未运行”。
- E3 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“完整统计不由截断节点推算”的完整断言。
- E4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“跳转run身份正确”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0151`；本矩阵未合并运行结果。

### FE-AC-20261205-0152 · 状态筛选、未知总数批次、容量和尾批恢复

模块：映射与抽取；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/extraction/runs`（`extraction-runs`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；SUCCESS/PARTIAL/FAILED/CANCELLED；恰20/40行。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：按状态筛选运行
4. S4：切capacity和下一批到空尾
5. S5：失败后重试/返回上一有效批

预期：

1. E1：状态与筛选正确
2. E2：无total不伪造总页数
3. E3：只成功空尾恢复
4. E4：失败保留原批次，迟到读不能污染

源码：[web/src/views/data-integration/runs/ExtractionRunsPage.vue](../../../web/src/views/data-integration/runs/ExtractionRunsPage.vue)（行90）；[web/src/views/data-integration/runs/ExtractionRunsPage.vue](../../../web/src/views/data-integration/runs/ExtractionRunsPage.vue)（行156）。

契约文档：[docs/development/mapping-extraction-canvas.md](../../../docs/development/mapping-extraction-canvas.md)；[docs/adr/0006-extraction-task-ownership.md](../../../docs/adr/0006-extraction-task-ownership.md)。

已读测试映射：

- [web/src/views/data-integration/runs/**tests**/run-manifest.browser.mjs](../../../web/src/views/data-integration/runs/__tests__/run-manifest.browser.mjs) · `run-manifest.browser.mjs › array-only run pages restore the previous successful batch after an empty tail without refetch`；E2E / PARTIAL_ASSERTIONS；S[] / E[2, 3] / 角色['ADMIN']；正文行185–213；SHA-256 `3205b89c6cdcc67e5471f143024a81de55d6b96464595d8cc309bab60c13d4b5`。
  范围限制：main独占测试修订：20行→空尾恢复20行、提示/prev/next禁用、请求[1,2]；缺状态筛选/容量/网络失败/乱序。尚未按新hash执行。

具体未覆盖：

- S3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“按状态筛选运行”。
- S4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“切capacity和下一批到空尾”。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“失败后重试/返回上一有效批”。
- E1 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“状态与筛选正确”。
- E2 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“无total不伪造总页数”的完整断言。
- E3 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“只成功空尾恢复”的完整断言。
- E4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“失败保留原批次，迟到读不能污染”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0152`；本矩阵未合并运行结果。

### FE-AC-20261205-0153 · 运行摘要、阶段、冻结链与候选/发布结果

模块：映射与抽取；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/extraction/runs`（`extraction-runs`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；运行中/未发布/成功及失败运行；固定链。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：查看运行摘要及阶段记录
4. S4：读取完整类型统计和固定mapping/onto/source
5. S5：跳转图谱/实体/历史

预期：

1. E1：阶段/候选与正式结果分开
2. E2：没有发布不提供伪结果
3. E3：错误不掩盖
4. E4：历史身份保持

源码：[web/src/views/data-integration/runs/ExtractionRunsPage.vue](../../../web/src/views/data-integration/runs/ExtractionRunsPage.vue)（行216）。

契约文档：[docs/development/mapping-extraction-canvas.md](../../../docs/development/mapping-extraction-canvas.md)；[docs/adr/0006-extraction-task-ownership.md](../../../docs/adr/0006-extraction-task-ownership.md)。

已读测试映射：

- [web/src/views/data-integration/runs/**tests**/run-manifest.browser.mjs](../../../web/src/views/data-integration/runs/__tests__/run-manifest.browser.mjs) · `run-manifest.browser.mjs › real run summary links the published snapshot, keeps kbReturn and exports loaded quarantine`；E2E / PARTIAL_ASSERTIONS；S[5] / E[4] / 角色['ADMIN']；正文行20–91；SHA-256 `3205b89c6cdcc67e5471f143024a81de55d6b96464595d8cc309bab60c13d4b5`。
  范围限制：published graph/kbReturn/历史入口核对，未所有冻结链和阶段准确性。
- [e2e/mapping-type-canvas.spec.ts](../../../e2e/mapping-type-canvas.spec.ts) · `mapping-type-canvas.spec.ts › run graph presents complete result totals and existing entity browser entry @real-api`；E2E / PARTIAL_ASSERTIONS；S[] / E[] / 角色['ADMIN']；正文行126–145；SHA-256 `4ef96c85249edc6b5de6a6df2fa71ead0936b8520367fb7876e031f85a994297`。
  范围限制：完整type-statistics total和graph实体链接；缺阶段/完整冻结链
- [e2e/mapping-type-canvas.spec.ts](../../../e2e/mapping-type-canvas.spec.ts) · `mapping-type-canvas.spec.ts › draft graph links configuration and a failed empty result stays explicit @real-api`；E2E / PARTIAL_ASSERTIONS；S[] / E[2] / 角色['ADMIN']；正文行147–216；SHA-256 `4ef96c85249edc6b5de6a6df2fa71ead0936b8520367fb7876e031f85a994297`。
  范围限制：FAILED候选0实体无发布链接；缺阶段/全部错误/历史链
- [web/src/views/data-integration/runs/**tests**/run-manifest.browser.mjs](../../../web/src/views/data-integration/runs/__tests__/run-manifest.browser.mjs) · `run-manifest.browser.mjs › real failed run retains the current graph, has no fabricated publication and exports nonempty quarantine`；E2E / PARTIAL_ASSERTIONS；S[] / E[2] / 角色['ADMIN']；正文行93–183；SHA-256 `3205b89c6cdcc67e5471f143024a81de55d6b96464595d8cc309bab60c13d4b5`。
  范围限制：FAILED无伪发布链接，真实隔离JSON；其他摘要阶段仍缺。

具体未覆盖：

- S3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“查看运行摘要及阶段记录”。
- S4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“读取完整类型统计和固定mapping/onto/source”。
- S5 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“跳转图谱/实体/历史”的完整断言。
- E1 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“阶段/候选与正式结果分开”。
- E2 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“没有发布不提供伪结果”的完整断言。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“错误不掩盖”。
- E4 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“历史身份保持”的完整断言。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0153`；本矩阵未合并运行结果。

### FE-AC-20261205-0154 · 运行manifest与隔离记录下载

模块：映射与抽取；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/extraction/runs`（`extraction-runs`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；有run的报告与quarantine；下载成功/失败可控。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：下载run manifest
4. S4：打开隔离项查看行键/字段/原因/转换
5. S5：下载已加载隔离记录JSON并重试故障

预期：

1. E1：manifest归指定run且不含凭据
2. E2：隔离记录不混run
3. E3：导出数据范围明确
4. E4：失败不显示成功下载

源码：[web/src/views/data-integration/runs/ExtractionRunsPage.vue](../../../web/src/views/data-integration/runs/ExtractionRunsPage.vue)（行289）；[web/src/views/data-integration/runs/ExtractionRunsPage.vue](../../../web/src/views/data-integration/runs/ExtractionRunsPage.vue)（行212）；[web/src/views/data-integration/runs/components/RunQuarantine.vue](../../../web/src/views/data-integration/runs/components/RunQuarantine.vue)（行1）。

契约文档：[docs/development/mapping-extraction-canvas.md](../../../docs/development/mapping-extraction-canvas.md)；[docs/adr/0006-extraction-task-ownership.md](../../../docs/adr/0006-extraction-task-ownership.md)。

已读测试映射：

- [web/src/views/data-integration/runs/**tests**/run-manifest.browser.mjs](../../../web/src/views/data-integration/runs/__tests__/run-manifest.browser.mjs) · `run-manifest.browser.mjs › real run summary links the published snapshot, keeps kbReturn and exports loaded quarantine`；E2E / PARTIAL_ASSERTIONS；S[] / E[2, 3] / 角色['ADMIN']；正文行20–91；SHA-256 `3205b89c6cdcc67e5471f143024a81de55d6b96464595d8cc309bab60c13d4b5`。
  范围限制：导出实际是loaded quarantine JSON，不是CSV；manifest本段API读取且未验证秘密字段白名单/故障下载。

具体未覆盖：

- S3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“下载run manifest”。
- S4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“打开隔离项查看行键/字段/原因/转换”。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“下载已加载隔离记录JSON并重试故障”。
- E1 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“manifest归指定run且不含凭据”。
- E2 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“隔离记录不混run”的完整断言。
- E3 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“导出数据范围明确”的完整断言。
- E4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“失败不显示成功下载”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0154`；本矩阵未合并运行结果。

### FE-AC-20261205-0155 · 文档文本、目标选择、建议证据定位与审核

模块：AI抽取辅助；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR。

入口：`/extraction/ai-assist`（`ai-assist`）；实现：`EXTERNAL_CONFIGURATION`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；授权虚构文本；本体目标及CHAT模型。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：填文本并生成抽取建议
4. S4：按原文定位证据
5. S5：审核后采纳/拒绝并返回编辑

预期：

1. E1：原文完整保留且转义显示
2. E2：精确证据匹配
3. E3：目标/文本切换失效旧建议
4. E4：不能不审核写事实

源码：[web/src/views/data-integration/mapping/ai-assist/AiAssistPage.vue](../../../web/src/views/data-integration/mapping/ai-assist/AiAssistPage.vue)（行34）；[web/src/views/data-integration/mapping/ai-assist/AiAssistPage.vue](../../../web/src/views/data-integration/mapping/ai-assist/AiAssistPage.vue)（行61）；[web/src/views/data-integration/mapping/ai-assist/AiAssistPage.vue](../../../web/src/views/data-integration/mapping/ai-assist/AiAssistPage.vue)（行81）；[web/src/views/data-integration/mapping/components/ExtractionSuggestions.vue](../../../web/src/views/data-integration/mapping/components/ExtractionSuggestions.vue)（行1）。

契约文档：[docs/operations/configuration.md](../../../docs/operations/configuration.md)；[docs/development/usability-recovery-2026-12-03.md](../../../docs/development/usability-recovery-2026-12-03.md)。

已读测试映射：

- [e2e/ai-evidence-ux.spec.ts](../../../e2e/ai-evidence-ux.spec.ts) · `ai-evidence-ux.spec.ts › document evidence uses literal escaped source, accessible focus and retained edits across contexts`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1, 2, 3, 4] / 角色['ADMIN']；正文行98–207；SHA-256 `5767c3f07a0ce937b3d10b67f0d0e06e404193ffd4394a7f58a50ccae93d7e76`。
  范围限制：受控候选包含恶意/不存在/空片段；精确转义定位、切文本/目标清建议、零apply/discard；未手动采纳/拒绝。

具体未覆盖：

- S3 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“填文本并生成抽取建议”的完整断言。
- S4 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“按原文定位证据”的完整断言。
- S5 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“审核后采纳/拒绝并返回编辑”。
- E1 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“原文完整保留且转义显示”的完整断言。
- E2 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“精确证据匹配”的完整断言。
- E3 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“目标/文本切换失效旧建议”的完整断言。
- E4 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“不能不审核写事实”的完整断言。

限制：本执行者未运行E2E/业务单测；候选不等于PASS；手工文本辅助不是文件导入/OCR或自动材料授权。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0155`；本矩阵未合并运行结果。

### FE-AC-20261205-0156 · 结果集选择、历史查看与设置当前

模块：图谱与证据；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/graph`（`graph-browse`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；至少两成功历史图及一失败候选；写角色可切当前。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：选择历史图查看
4. S4：写角色显式设历史成功图为当前
5. S5：重读图谱和证据

预期：

1. E1：查看历史不改当前指针
2. E2：设置当前只允许有效成功结果且证据随之改变
3. E3：失败不移动指针

源码：[web/src/views/graph/browse/GraphBrowsePage.vue](../../../web/src/views/graph/browse/GraphBrowsePage.vue)（行410）；[web/src/views/graph/browse/GraphBrowsePage.vue](../../../web/src/views/graph/browse/GraphBrowsePage.vue)（行791）。

契约文档：[docs/adr/0004-frozen-restore-and-fusion.md](../../../docs/adr/0004-frozen-restore-and-fusion.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [e2e/acceptance/real-knowledge.browser.ts](../../../e2e/acceptance/real-knowledge.browser.ts) · `real-knowledge.browser.ts › test_real_knowledge_ui_structured_to_document_acceptance`；E2E / PARTIAL_ASSERTIONS；S[4, 5] / E[] / 角色['ADMIN']；正文行924–985；SHA-256 `f460ec7d432d60e0a169d21a1bb18f7e86e91d2da1021d2163bfc902bcc7ea21`。
  局部已验：本次主会话修订已读：first/upgraded/repeated逐个设current；实际渲染Name/Order/SourceUrl字段名和值随固定图变化，随后证据来源run一致。
  范围限制：UI设current及旧来源run同步；不包含只查看不改指针、失败或无效结果拒绝。

具体未覆盖：

- S3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“选择历史图查看”。
- S4 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“写角色显式设历史成功图为当前”的完整断言。
- S5 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“重读图谱和证据”的完整断言。
- E1 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“查看历史不改当前指针”。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“设置当前只允许有效成功结果且证据随之改变”。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“失败不移动指针”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS；VIEWER可历史读取但不能设置当前。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0156`；本矩阵未合并运行结果。

### FE-AC-20261205-0157 · 实体/类型探索、1/2度邻域和隐藏类型

模块：图谱与证据；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/graph`（`graph-browse`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；含多类型、孤立节点及跨隐藏类型路径。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：搜索实体/类型进入中心
4. S4：切1/2度和all总览
5. S5：排除类型并展开/折叠节点邻域

预期：

1. E1：类型/IRI身份正确
2. E2：隐藏类型不作为不可见桥
3. E3：all含孤点
4. E4：折叠保留共享分支节点

源码：[web/src/views/graph/browse/GraphBrowsePage.vue](../../../web/src/views/graph/browse/GraphBrowsePage.vue)（行362）；[web/src/views/graph/browse/GraphBrowsePage.vue](../../../web/src/views/graph/browse/GraphBrowsePage.vue)（行396）；[web/src/views/graph/browse/GraphBrowsePage.vue](../../../web/src/views/graph/browse/GraphBrowsePage.vue)（行265）；[web/src/views/graph/browse/GraphBrowsePage.vue](../../../web/src/views/graph/browse/GraphBrowsePage.vue)（行294）；[web/src/views/graph/components/graphWorkspace.ts](../../../web/src/views/graph/components/graphWorkspace.ts)（行1）。

契约文档：[docs/adr/0004-frozen-restore-and-fusion.md](../../../docs/adr/0004-frozen-restore-and-fusion.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [web/src/views/graph/browse/**tests**/graph-workspace.test.mjs](../../../web/src/views/graph/browse/__tests__/graph-workspace.test.mjs) · `selection is local and shared branch nodes survive collapse`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[] / E[4] / 角色['EDITOR']；正文行300–332；SHA-256 `d36c71a24dd3f94f5cb3d558277b8976ffc0c3336b286d3ddf8081bb2ceeb61d`。
  局部已验：S5展开a/b后折叠a保留共享a,b,c,d，边3/4；无1/2度、隐藏桥或all孤点。

具体未覆盖：

- S3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“搜索实体/类型进入中心”。
- S4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“切1/2度和all总览”。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“排除类型并展开/折叠节点邻域”。 本项仅已验证这些片段：S5展开a/b后折叠a保留共享a,b,c,d，边3/4；无1/2度、隐藏桥或all孤点。
- E1 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“类型/IRI身份正确”。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“隐藏类型不作为不可见桥”。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“all含孤点”。
- E4 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“折叠保留共享分支节点”的完整断言。

限制：本执行者未运行E2E/业务单测；候选不等于PASS；展示上限500节点/2000边，截断必须明确。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0157`；本矩阵未合并运行结果。

### FE-AC-20261205-0158 · 实体/事实精确选择、平行/反向/自环与聚合边

模块：图谱与证据；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/graph`（`graph-browse`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；相同端点不同业务ID及DIRECT/DERIVED数字ID相同。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：逐个点击/键盘选择平行、反向、自环事实
4. S4：切聚合/分区布局
5. S5：查看检视选择变化

预期：

1. E1：按kind:id保持业务事实
2. E2：命中区互不抢占
3. E3：聚合边不能伪装单事实证据
4. E4：布局切换清理不适用选择

源码：[web/src/views/graph/browse/GraphBrowsePage.vue](../../../web/src/views/graph/browse/GraphBrowsePage.vue)（行217）；[web/src/views/graph/browse/GraphBrowsePage.vue](../../../web/src/views/graph/browse/GraphBrowsePage.vue)（行229）；[web/src/views/graph/browse/GraphBrowsePage.vue](../../../web/src/views/graph/browse/GraphBrowsePage.vue)（行237）；[web/src/views/graph/browse/components/GraphCanvas.vue](../../../web/src/views/graph/browse/components/GraphCanvas.vue)（行1）。

契约文档：[docs/adr/0004-frozen-restore-and-fusion.md](../../../docs/adr/0004-frozen-restore-and-fusion.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [e2e/design-system-graph.spec.ts](../../../e2e/design-system-graph.spec.ts) · `design-system-graph.spec.ts › force: formal renderer wheel, anchored zoom, keyboard and business identity`；E2E / PARTIAL_ASSERTIONS；S[3] / E[1, 2] / 角色['EDITOR']；正文行460–621；SHA-256 `69931a72c24108d147e1734b627b35adc92d24e10b52693dd1bcc0253a742d8f`。
  范围限制：force夹具平行/反向/自环及DIRECT/DERIVED键；缺布局切换清理与其他角色。
- [e2e/design-system-graph.spec.ts](../../../e2e/design-system-graph.spec.ts) · `design-system-graph.spec.ts › schema: formal renderer wheel, anchored zoom, keyboard and business identity`；E2E / PARTIAL_ASSERTIONS；S[] / E[3] / 角色['EDITOR']；正文行460–621；SHA-256 `69931a72c24108d147e1734b627b35adc92d24e10b52693dd1bcc0253a742d8f`。
  范围限制：聚合边显示类型/count且追溯禁用、零evidenceReads；未切布局清理。

具体未覆盖：

- S3 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“逐个点击/键盘选择平行、反向、自环事实”的完整断言。
- S4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“切聚合/分区布局”。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“查看检视选择变化”。
- E1 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“按kind:id保持业务事实”的完整断言。
- E2 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“命中区互不抢占”的完整断言。
- E3 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“聚合边不能伪装单事实证据”的完整断言。
- E4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“布局切换清理不适用选择”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0158`；本矩阵未合并运行结果。

### FE-AC-20261205-0159 · 手势、适配、恢复视口、缩略图与图例

模块：图谱与证据；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/graph`（`graph-browse`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；多节点和长标题；键盘/触控环境。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：滚轮/拖动平移与Ctrl/⌘锚定缩放
4. S4：使用缩放、fit/restore与缩略图
5. S5：开关图例和键盘导航

预期：

1. E1：普通滚轮平移
2. E2：视口不误写业务
3. E3：Escape/焦点恢复
4. E4：节点在视野
5. E5：缩略图仅已加载部分

源码：[web/src/views/graph/browse/GraphBrowsePage.vue](../../../web/src/views/graph/browse/GraphBrowsePage.vue)（行1）；[web/src/views/graph/browse/components/GraphCanvas.vue](../../../web/src/views/graph/browse/components/GraphCanvas.vue)（行1）。

契约文档：[docs/adr/0004-frozen-restore-and-fusion.md](../../../docs/adr/0004-frozen-restore-and-fusion.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [e2e/design-system-graph.spec.ts](../../../e2e/design-system-graph.spec.ts) · `design-system-graph.spec.ts › force: formal renderer wheel, anchored zoom, keyboard and business identity`；E2E / PARTIAL_ASSERTIONS；S[] / E[1, 2] / 角色['EDITOR']；正文行460–621；SHA-256 `69931a72c24108d147e1734b627b35adc92d24e10b52693dd1bcc0253a742d8f`。
  范围限制：wheel平移与Ctrl/Meta锚定缩放/Arrow/Home/零写；缺minimap/restore/图例/Escape完整流程。

具体未覆盖：

- S3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“滚轮/拖动平移与Ctrl/⌘锚定缩放”。
- S4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“使用缩放、fit/restore与缩略图”。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“开关图例和键盘导航”。
- E1 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“普通滚轮平移”的完整断言。
- E2 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“视口不误写业务”的完整断言。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“Escape/焦点恢复”。
- E4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“节点在视野”。
- E5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“缩略图仅已加载部分”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0159`；本矩阵未合并运行结果。

### FE-AC-20261205-0160 · 事实表、实体详情与证据检视跳转

模块：图谱与证据；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/graph`（`graph-browse`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；直接事实、派生边、实体属性与知识检索返回地址。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：选节点或直接事实开检视
4. S4：打开事实表和证据链
5. S5：跳实体/证据后返回知识检索

预期：

1. E1：携原subject/predicate/object和固定graph
2. E2：派生单独解释
3. E3：KB安全返回保持
4. E4：未知标签不修改原事实IRI

源码：[web/src/views/graph/browse/GraphBrowsePage.vue](../../../web/src/views/graph/browse/GraphBrowsePage.vue)（行688）；[web/src/views/graph/components/GraphFactTable.vue](../../../web/src/views/graph/components/GraphFactTable.vue)（行1）；[web/src/views/graph/browse/components/EvidenceInspector.vue](../../../web/src/views/graph/browse/components/EvidenceInspector.vue)（行1）。

契约文档：[docs/adr/0004-frozen-restore-and-fusion.md](../../../docs/adr/0004-frozen-restore-and-fusion.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [e2e/frozen-evidence-labels.spec.ts](../../../e2e/frozen-evidence-labels.spec.ts) · `frozen-evidence-labels.spec.ts › detail and evidence show frozen labels, preserve raw fact links and recover catalog failures`；E2E / PARTIAL_ASSERTIONS；S[4] / E[] / 角色['ADMIN']；正文行60–144；SHA-256 `3229b8166235858465df3896c90542155658f0b0ec1344710eb6ea1ca529457a`。
  局部已验：E3合法kbReturn保留且外部返回隐藏；不穷举全部安全形式；E4原predicate不变。
  范围限制：controlled fact与真实冻结标签；predicate/graph/kbReturn核对，但subject/object没有完整断言；派生未覆盖。

具体未覆盖：

- S3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“选节点或直接事实开检视”。
- S4 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“打开事实表和证据链”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“跳实体/证据后返回知识检索”。
- E1 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“携原subject/predicate/object和固定graph”。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“派生单独解释”。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“KB安全返回保持”。 本项仅已验证这些片段：E3合法kbReturn保留且外部返回隐藏；不穷举全部安全形式。
- E4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“未知标签不修改原事实IRI”。 本项仅已验证这些片段：E4原predicate不变。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0160`；本矩阵未合并运行结果。

### FE-AC-20261205-0161 · 布局选择与语义字段绑定

模块：图谱与证据；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/graph`（`graph-browse`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；固定本体目录包含层级关系/度量/UTC时间/WGS84坐标。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：选择语义布局并明确绑定IRI
4. S4：用缺失/同名歧义/非法值配置
5. S5：切换本体固定修订

预期：

1. E1：不猜字段名
2. E2：缺绑定/过期显示准确原因
3. E3：非法层级/时间/坐标拒绝或明确剔除
4. E4：不虚构甘特时间区间

源码：[web/src/views/graph/browse/GraphBrowsePage.vue](../../../web/src/views/graph/browse/GraphBrowsePage.vue)（行418）；[web/src/views/graph/browse/GraphBrowsePage.vue](../../../web/src/views/graph/browse/GraphBrowsePage.vue)（行477）；[web/src/views/graph/browse/components/SemanticViewConfig.vue](../../../web/src/views/graph/browse/components/SemanticViewConfig.vue)（行1）；[web/src/views/graph/browse/components/layouts/index.ts](../../../web/src/views/graph/browse/components/layouts/index.ts)（行1）。

契约文档：[docs/adr/0004-frozen-restore-and-fusion.md](../../../docs/adr/0004-frozen-restore-and-fusion.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [web/src/views/graph/browse/**tests**/semanticView.test.mjs](../../../web/src/views/graph/browse/__tests__/semanticView.test.mjs) · `same-named inherited properties require an exact IRI attribute`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[] / E[1] / 角色[]；正文行58–79；SHA-256 `3bef29fd95a6a2771d54106d4a94b13bee0572e59dc27982aa7a2ea2a5902af9`。
  范围限制：纯语义函数：同名父子属性只接受精确IRI
- [web/src/views/graph/browse/**tests**/semanticView.test.mjs](../../../web/src/views/graph/browse/__tests__/semanticView.test.mjs) · `missing and unsupported configuration has explicit notices; only legacy retains heuristics`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[] / E[2] / 角色[]；正文行226–239；SHA-256 `3bef29fd95a6a2771d54106d4a94b13bee0572e59dc27982aa7a2ea2a5902af9`。
  局部已验：布局模型算法不是UI选择和固定版切换。
  范围限制：missing/stale/unsupported明确；legacy单独
- [web/src/views/graph/browse/**tests**/semanticView.test.mjs](../../../web/src/views/graph/browse/__tests__/semanticView.test.mjs) · `configured hierarchy rejects cyclic and ambiguous parent relations explicitly`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[] / E[] / 角色[]；正文行148–156；SHA-256 `3bef29fd95a6a2771d54106d4a94b13bee0572e59dc27982aa7a2ea2a5902af9`。
  局部已验：E3环/多父层级拒绝。
- [web/src/views/graph/browse/**tests**/semanticView.test.mjs](../../../web/src/views/graph/browse/__tests__/semanticView.test.mjs) · `WGS84 uses explicit numeric fields with fixed world projection and rejects bad coordinates`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[] / E[] / 角色[]；正文行208–224；SHA-256 `3bef29fd95a6a2771d54106d4a94b13bee0572e59dc27982aa7a2ea2a5902af9`。
  局部已验：E3非法纬度91/文本经度和null/false/NaN/Infinity/±181拒绝，0坐标保留。

具体未覆盖：

- S3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“选择语义布局并明确绑定IRI”。
- S4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“用缺失/同名歧义/非法值配置”。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“切换本体固定修订”。
- E1 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“不猜字段名”。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“缺绑定/过期显示准确原因”。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“非法层级/时间/坐标拒绝或明确剔除”。 本项仅已验证这些片段：E3环/多父层级拒绝；E3非法纬度91/文本经度和null/false/NaN/Infinity/±181拒绝，0坐标保留。
- E4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“不虚构甘特时间区间”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0161`；本矩阵未合并运行结果。

### FE-AC-20261205-0162 · 图视图模板保存、适用性、应用与删除

模块：图谱与证据；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/graph`（`graph-browse`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；固定本体版；模板同版/异版/旧版；写角色可保存删。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：写角色命名保存当前布局/筛选/语义配置
4. S4：应用同版及尝试过期模板
5. S5：重载URL后写角色删除所选模板

预期：

1. E1：只保存指定固定版配置
2. E2：应用重新读适用性
3. E3：stale禁用而非伪成功
4. E4：URL恢复模板
5. E5：删除不改本体/图数据

源码：[web/src/views/graph/browse/GraphBrowsePage.vue](../../../web/src/views/graph/browse/GraphBrowsePage.vue)（行547）；[web/src/views/graph/browse/GraphBrowsePage.vue](../../../web/src/views/graph/browse/GraphBrowsePage.vue)（行593）；[web/src/views/graph/browse/GraphBrowsePage.vue](../../../web/src/views/graph/browse/GraphBrowsePage.vue)（行660）。

契约文档：[docs/adr/0004-frozen-restore-and-fusion.md](../../../docs/adr/0004-frozen-restore-and-fusion.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [web/src/views/graph/browse/**tests**/semanticView-page.test.mjs](../../../web/src/views/graph/browse/__tests__/semanticView-page.test.mjs) · `stale templates cannot apply, and applying rereads eligibility from the server`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[4] / E[2, 3] / 角色['EDITOR']；正文行90–110；SHA-256 `a795763eac98c10998cae655a7004a763a84bd90348606ed3147e870fd419e56`。
- [web/src/views/graph/browse/**tests**/semanticView-page.test.mjs](../../../web/src/views/graph/browse/__tests__/semanticView-page.test.mjs) · `save/apply preserves explicit configuration; replay uses only the configured UTC field`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[] / E[] / 角色['EDITOR']；正文行149–174；SHA-256 `a795763eac98c10998cae655a7004a763a84bd90348606ed3147e870fd419e56`。
  局部已验：S3保存名称及time_property_iri/semantic_version再应用；没有全布局/筛选保存。
- [web/src/views/graph/browse/**tests**/semanticView-page.test.mjs](../../../web/src/views/graph/browse/__tests__/semanticView-page.test.mjs) · `page reload restores the explicit pinned template from its query parameter`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[] / E[4] / 角色['EDITOR']；正文行188–200；SHA-256 `a795763eac98c10998cae655a7004a763a84bd90348606ed3147e870fd419e56`。
  范围限制：以query挂载真实页面恢复template1配置；没有UI删除

具体未覆盖：

- S3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“写角色命名保存当前布局/筛选/语义配置”。 本项仅已验证这些片段：S3保存名称及time_property_iri/semantic_version再应用；没有全布局/筛选保存。
- S4 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“应用同版及尝试过期模板”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“重载URL后写角色删除所选模板”。
- E1 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“只保存指定固定版配置”。
- E2 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“应用重新读适用性”的完整断言。
- E3 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“stale禁用而非伪成功”的完整断言。
- E4 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“URL恢复模板”的完整断言。
- E5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“删除不改本体/图数据”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS；VIEWER可应用读取，保存/删除需写权限。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0162`；本矩阵未合并运行结果。

### FE-AC-20261205-0163 · 最短路径查询及无路径/参数错误

模块：图谱与证据；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/graph`（`graph-browse`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；当前图存在可达/不可达节点和多跳关系。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：填起终点IRI及maxHops
4. S4：用非法IRI/跳数提交
5. S5：查看可达和无路径结果

预期：

1. E1：参数错误不请求
2. E2：结果归当前固定图
3. E3：无路径明确
4. E4：派生边和上限范围按当前契约

源码：[web/src/views/graph/browse/GraphBrowsePage.vue](../../../web/src/views/graph/browse/GraphBrowsePage.vue)（行743）。

契约文档：[docs/adr/0004-frozen-restore-and-fusion.md](../../../docs/adr/0004-frozen-restore-and-fusion.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [web/src/views/graph/browse/**tests**/graph-workspace.test.mjs](../../../web/src/views/graph/browse/__tests__/graph-workspace.test.mjs) · `late evidence and path responses cannot replace a newer selection or endpoint`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[] / E[] / 角色['EDITOR']；正文行367–414；SHA-256 `d36c71a24dd3f94f5cb3d558277b8976ffc0c3336b286d3ddf8081bb2ceeb61d`。
  局部已验：请求a→b期间endpoint改c，旧found=true响应取消不污染；未maxHops/非法IRI/无路径。

具体未覆盖：

- S3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“填起终点IRI及maxHops”。
- S4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“用非法IRI/跳数提交”。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“查看可达和无路径结果”。
- E1 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“参数错误不请求”。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“结果归当前固定图”。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“无路径明确”。
- E4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“派生边和上限范围按当前契约”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0163`；本矩阵未合并运行结果。

### FE-AC-20261205-0164 · 版本差异、矩阵和度中心性分析

模块：图谱与证据；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/graph`（`graph-browse`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；两个历史成功结果；加载视图含多类型关系。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：选择base/target运行diff
4. S4：打开类型矩阵
5. S5：查看in/out/total中心性并进入实体

预期：

1. E1：diff新增/移除/修改归两指定版本
2. E2：矩阵/中心性仅已加载范围，截断明确
3. E3：不是全库统计承诺

源码：[web/src/views/graph/browse/GraphBrowsePage.vue](../../../web/src/views/graph/browse/GraphBrowsePage.vue)（行846）；[web/src/views/graph/browse/GraphBrowsePage.vue](../../../web/src/views/graph/browse/GraphBrowsePage.vue)（行688）。

契约文档：[docs/adr/0004-frozen-restore-and-fusion.md](../../../docs/adr/0004-frozen-restore-and-fusion.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [e2e/acceptance/real-knowledge.browser.ts](../../../e2e/acceptance/real-knowledge.browser.ts) · `real-knowledge.browser.ts › test_real_knowledge_ui_structured_to_document_acceptance`；E2E / PARTIAL_ASSERTIONS；S[3] / E[1] / 角色['ADMIN']；正文行864–883；SHA-256 `f460ec7d432d60e0a169d21a1bb18f7e86e91d2da1021d2163bfc902bcc7ea21`。
  范围限制：diff精确0/0/2及0/0；矩阵/中心性未覆盖；diff为只读API核验而非UI抽屉。

具体未覆盖：

- S3 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“选择base/target运行diff”的完整断言。
- S4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“打开类型矩阵”。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“查看in/out/total中心性并进入实体”。
- E1 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“diff新增/移除/修改归两指定版本”的完整断言。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“矩阵/中心性仅已加载范围，截断明确”。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“不是全库统计承诺”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS；矩阵和中心性是加载视图口径；不能用它替代完整结果集统计。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0164`；本矩阵未合并运行结果。

### FE-AC-20261205-0165 · 图谱SVG/PNG/CSV导出与主题独立性

模块：图谱与证据；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/graph`（`graph-browse`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；已加载视图和直接/派生/证据选项；下载可用。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：选择导出范围/格式
4. S4：下载SVG/PNG/CSV
5. S5：离开应用独立打开并检查深浅主题和编码

预期：

1. E1：文件保留画布样式/原事实字段
2. E2：PNG可独立解码
3. E3：导出范围明确
4. E4：失败可见不宣称成功

源码：[web/src/views/graph/browse/GraphBrowsePage.vue](../../../web/src/views/graph/browse/GraphBrowsePage.vue)（行876）；[web/src/views/graph/browse/GraphBrowsePage.vue](../../../web/src/views/graph/browse/GraphBrowsePage.vue)（行1060）；[web/src/views/graph/browse/components/graphExport.ts](../../../web/src/views/graph/browse/components/graphExport.ts)（行1）。

契约文档：[docs/adr/0004-frozen-restore-and-fusion.md](../../../docs/adr/0004-frozen-restore-and-fusion.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [e2e/ui-redesign-auxiliary.spec.ts](../../../e2e/ui-redesign-auxiliary.spec.ts) · `ui-redesign-auxiliary.spec.ts › downloaded graph SVG retains light and dark paint and PNG decodes independently`；E2E / PARTIAL_ASSERTIONS；S[] / E[2] / 角色['ADMIN']；正文行86–138；SHA-256 `5c3299f709c9d6a9c996bddae4b7a080b508c21406bdd6e11d0293c66ca25cf0`。
  局部已验：S4 SVG/PNG真实下载，S5独立页解码并比较浅/深主题paint；CSV/范围/错误分支未覆盖。

具体未覆盖：

- S3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“选择导出范围/格式”。
- S4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“下载SVG/PNG/CSV”。 本项仅已验证这些片段：S4 SVG/PNG真实下载，S5独立页解码并比较浅/深主题paint；CSV/范围/错误分支未覆盖。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“离开应用独立打开并检查深浅主题和编码”。 本项仅已验证这些片段：S4 SVG/PNG真实下载，S5独立页解码并比较浅/深主题paint；CSV/范围/错误分支未覆盖。
- E1 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“文件保留画布样式/原事实字段”。
- E2 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“PNG可独立解码”的完整断言。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“导出范围明确”。
- E4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“失败可见不宣称成功”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS；浏览器画布导出与服务端完整图事实导出范围不同。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0165`；本矩阵未合并运行结果。

### FE-AC-20261205-0166 · 资源/检视/历史抽屉与焦点模式

模块：图谱与证据；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/graph`（`graph-browse`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；长内容、多面板和767/768边界。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：开关资源、检视和历史面板
4. S4：进入焦点模式
5. S5：依次Escape并调整尺寸

预期：

1. E1：不跨层一次全关
2. E2：关闭恢复节点/按钮焦点
3. E3：窄屏工具与长内容可达

源码：[web/src/views/graph/browse/GraphBrowsePage.vue](../../../web/src/views/graph/browse/GraphBrowsePage.vue)（行153）；[web/src/views/graph/browse/GraphBrowsePage.vue](../../../web/src/views/graph/browse/GraphBrowsePage.vue)（行157）；[web/src/views/graph/browse/GraphBrowsePage.vue](../../../web/src/views/graph/browse/GraphBrowsePage.vue)（行255）。

契约文档：[docs/adr/0004-frozen-restore-and-fusion.md](../../../docs/adr/0004-frozen-restore-and-fusion.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [e2e/ui-polish.spec.ts](../../../e2e/ui-polish.spec.ts) · `ui-polish.spec.ts › graph panel Escape preserves selection and closing inspector restores node focus`；E2E / PARTIAL_ASSERTIONS；S[] / E[1, 2] / 角色['ADMIN']；正文行420–468；SHA-256 `bebbe89762ee89a0c509ede9757c896ac8fd8f7ffad1d3fad5c1a3d075daada9`。
  局部已验：S3图例/小地图/检视与证据返回，S5Escape分层及取消拖拽；无历史/焦点模式/resize。

具体未覆盖：

- S3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“开关资源、检视和历史面板”。 本项仅已验证这些片段：S3图例/小地图/检视与证据返回，S5Escape分层及取消拖拽；无历史/焦点模式/resize。
- S4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“进入焦点模式”。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“依次Escape并调整尺寸”。 本项仅已验证这些片段：S3图例/小地图/检视与证据返回，S5Escape分层及取消拖拽；无历史/焦点模式/resize。
- E1 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“不跨层一次全关”的完整断言。
- E2 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“关闭恢复节点/按钮焦点”的完整断言。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“窄屏工具与长内容可达”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0166`；本矩阵未合并运行结果。

### FE-AC-20261205-0167 · 图谱质量叠加的不可用标记能力

模块：图谱与证据；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/graph`（`graph-browse`）；实现：`PARTIALLY_IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；有隔离记录且源表不同行有相同行键。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：开启质量叠加
4. S4：查看说明和标记
5. S5：对照实体完整来源身份

预期：

1. E1：当前flaggedIris为空，不能声称有隔离实体高亮
2. E2：不得仅按相同行键误标其他来源

源码：[web/src/views/graph/browse/GraphBrowsePage.vue](../../../web/src/views/graph/browse/GraphBrowsePage.vue)（行1）。

契约文档：[docs/adr/0004-frozen-restore-and-fusion.md](../../../docs/adr/0004-frozen-restore-and-fusion.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [e2e/m3-browser-flow.spec.ts](../../../e2e/m3-browser-flow.spec.ts) · `m3-browser-flow.spec.ts › M3 browser flow, failure protection and responsive route smoke`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1, 2] / 角色['ADMIN']；正文行710–722；SHA-256 `8ab21df28b126e0667b06085a863ba603976d8f91b711ceb28d2b5a76fc98b39`。
  范围限制：真实隔离计数与零quality-flag；缺多源同row_key夹具及其他角色

具体未覆盖：

- S3 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“开启质量叠加”的完整断言。
- S4 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“查看说明和标记”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“对照实体完整来源身份”。
- E1 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“当前flaggedIris为空，不能声称有隔离实体高亮”的完整断言。
- E2 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“不得仅按相同行键误标其他来源”的完整断言。

限制：本执行者未运行E2E/业务单测；候选不等于PASS；GraphViewNode没有来源身份，UI开关存在但精确隔离实体标记未接入。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0167`；本矩阵未合并运行结果。

### FE-AC-20261205-0168 · 实体台账查询、类型、排序、分页及证据出口

模块：图谱与证据；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/graph/entities`（`graph-entities`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；固定graph中多类型/多页；安全KB返回上下文。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：按关键词/type筛选并排序
4. S4：切page/size和清空重置
5. S5：进入详情/证据并返回

预期：

1. E1：远端窗口不再次本地切片
2. E2：total真实
3. E3：固定graph与原q/type/sort/page/size及KB返回不丢

源码：[web/src/views/graph/entities/GraphEntitiesPage.vue](../../../web/src/views/graph/entities/GraphEntitiesPage.vue)（行125）；[web/src/views/graph/entities/GraphEntitiesPage.vue](../../../web/src/views/graph/entities/GraphEntitiesPage.vue)（行133）；[web/src/views/graph/entities/GraphEntitiesPage.vue](../../../web/src/views/graph/entities/GraphEntitiesPage.vue)（行120）；[web/src/views/graph/entities/GraphEntitiesPage.vue](../../../web/src/views/graph/entities/GraphEntitiesPage.vue)（行138）。

契约文档：[docs/adr/0004-frozen-restore-and-fusion.md](../../../docs/adr/0004-frozen-restore-and-fusion.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [e2e/ui-redesign-auxiliary.spec.ts](../../../e2e/ui-redesign-auxiliary.spec.ts) · `ui-redesign-auxiliary.spec.ts › entity evidence failure keeps attributes and returns through detail to the exact list query`；E2E / PARTIAL_ASSERTIONS；S[5] / E[] / 角色['ADMIN']；正文行295–330；SHA-256 `5c3299f709c9d6a9c996bddae4b7a080b508c21406bdd6e11d0293c66ca25cf0`。
  局部已验：E3返回保留graph/q/page/size/sort；未type/KB return，未列表远端total/切页。

具体未覆盖：

- S3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“按关键词/type筛选并排序”。
- S4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“切page/size和清空重置”。
- S5 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“进入详情/证据并返回”的完整断言。
- E1 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“远端窗口不再次本地切片”。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“total真实”。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“固定graph与原q/type/sort/page/size及KB返回不丢”。 本项仅已验证这些片段：E3返回保留graph/q/page/size/sort；未type/KB return，未列表远端total/切页。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0168`；本矩阵未合并运行结果。

### FE-AC-20261205-0169 · 实体属性与出入/派生/证据四分视图

模块：图谱与证据；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/graph/entities/:id`（`graph-entity-detail`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；实体含属性、平行直接关系、派生及固定关系标签。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：查看属性
4. S4：切out/in/derived/evidence
5. S5：进入原事实证据与返回

预期：

1. E1：属性0/null不混
2. E2：同端点多事实独立
3. E3：固定标签不改IRI
4. E4：派生与直接分开
5. E5：所有事实可达

源码：[web/src/views/graph/entities/GraphEntityDetailPage.vue](../../../web/src/views/graph/entities/GraphEntityDetailPage.vue)（行121）；[web/src/views/graph/components/GraphFactTable.vue](../../../web/src/views/graph/components/GraphFactTable.vue)（行1）。

契约文档：[docs/adr/0004-frozen-restore-and-fusion.md](../../../docs/adr/0004-frozen-restore-and-fusion.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [e2e/frozen-evidence-labels.spec.ts](../../../e2e/frozen-evidence-labels.spec.ts) · `frozen-evidence-labels.spec.ts › detail and evidence show frozen labels, preserve raw fact links and recover catalog failures`；E2E / PARTIAL_ASSERTIONS；S[] / E[3] / 角色['ADMIN']；正文行60–144；SHA-256 `3229b8166235858465df3896c90542155658f0b0ec1344710eb6ea1ca529457a`。
  范围限制：出边与证据标签不改变原predicate，未out/in/derived/evidence全范围、null/多事实。

具体未覆盖：

- S3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“查看属性”。
- S4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“切out/in/derived/evidence”。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“进入原事实证据与返回”。
- E1 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“属性0/null不混”。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“同端点多事实独立”。
- E3 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“固定标签不改IRI”的完整断言。
- E4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“派生与直接分开”。
- E5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“所有事实可达”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0169`；本矩阵未合并运行结果。

### FE-AC-20261205-0170 · 融合来源、候选值、冲突与隔离解释

模块：图谱与证据；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/graph/entities/:id`（`graph-entity-detail`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；有融合证据、被隔离或旧LEGACY运行。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：查看融合来源及贡献
4. S4：打开候选/最终值/优先级/选择理由
5. S5：切旧无证据结果

预期：

1. E1：依据运行快照解释，不回查当前源造历史
2. E2：旧证据缺失明确
3. E3：隔离原因保留原值/转换值与计次

源码：[web/src/views/graph/entities/GraphEntityDetailPage.vue](../../../web/src/views/graph/entities/GraphEntityDetailPage.vue)（行85）；[web/src/views/graph/evidence/components/FusionEvidence.vue](../../../web/src/views/graph/evidence/components/FusionEvidence.vue)（行1）。

契约文档：[docs/adr/0004-frozen-restore-and-fusion.md](../../../docs/adr/0004-frozen-restore-and-fusion.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [e2e/fusion-policy.spec.ts](../../../e2e/fusion-policy.spec.ts) · `fusion-policy.spec.ts › UI policies select and quarantine conflicting values with frozen source explanations`；E2E / PARTIAL_ASSERTIONS；S[1, 2, 3, 4] / E[] / 角色['ADMIN']；正文行32–193；SHA-256 `81e55b387fb98f0d73460c1a5e070e102fb1729feca14b2b261a2ced1c2f5c02`。
  局部已验：E1两次真实run后旧固定图仍First；未修改源后证明无当前源回查。E3不同值整个实体隔离、两候选、未产出；未验证转换值/计次。S5LEGACY/UNAVAILABLE缺口。

具体未覆盖：

- S3 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“查看融合来源及贡献”的完整断言。
- S4 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“打开候选/最终值/优先级/选择理由”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“切旧无证据结果”。 本项仅已验证这些片段：E1两次真实run后旧固定图仍First；未修改源后证明无当前源回查。E3不同值整个实体隔离、两候选、未产出；未验证转换值/计次。S5LEGACY/UNAVAILABLE缺口。
- E1 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“依据运行快照解释，不回查当前源造历史”。 本项仅已验证这些片段：E1两次真实run后旧固定图仍First；未修改源后证明无当前源回查。E3不同值整个实体隔离、两候选、未产出；未验证转换值/计次。S5LEGACY/UNAVAILABLE缺口。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“旧证据缺失明确”。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“隔离原因保留原值/转换值与计次”。 本项仅已验证这些片段：E1两次真实run后旧固定图仍First；未修改源后证明无当前源回查。E3不同值整个实体隔离、两候选、未产出；未验证转换值/计次。S5LEGACY/UNAVAILABLE缺口。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0170`；本矩阵未合并运行结果。

### FE-AC-20261205-0171 · 属性证据链和独立读取失败恢复

模块：图谱与证据；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/graph/entities/:id`（`graph-entity-detail`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；有系统属性与普通数据属性；可控标签/链失败。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：点具体属性/事实证据
4. S4：故障重试标签/evidence/fusion
5. S5：返回来源列表/KB搜索

预期：

1. E1：打开精确冻结来源链
2. E2：独立失败不抹属性
3. E3：return参数仅内部合法KB地址
4. E4：版本不变

源码：[web/src/views/graph/entities/GraphEntityDetailPage.vue](../../../web/src/views/graph/entities/GraphEntityDetailPage.vue)（行121）；[web/src/views/graph/entities/GraphEntityDetailPage.vue](../../../web/src/views/graph/entities/GraphEntityDetailPage.vue)（行85）。

契约文档：[docs/adr/0004-frozen-restore-and-fusion.md](../../../docs/adr/0004-frozen-restore-and-fusion.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [e2e/frozen-evidence-labels.spec.ts](../../../e2e/frozen-evidence-labels.spec.ts) · `frozen-evidence-labels.spec.ts › detail and evidence show frozen labels, preserve raw fact links and recover catalog failures`；E2E / PARTIAL_ASSERTIONS；S[] / E[] / 角色['ADMIN']；正文行60–144；SHA-256 `3229b8166235858465df3896c90542155658f0b0ec1344710eb6ea1ca529457a`。
  范围限制：label catalog503显错/重试保留IRI及安全kbReturn；缺属性/fusion独立失败与精确全链。

具体未覆盖：

- S3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“点具体属性/事实证据”。
- S4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“故障重试标签/evidence/fusion”。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“返回来源列表/KB搜索”。
- E1 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“打开精确冻结来源链”。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“独立失败不抹属性”。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“return参数仅内部合法KB地址”。
- E4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“版本不变”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0171`；本矩阵未合并运行结果。

### FE-AC-20261205-0172 · 按实体/事实/源行反向证据查询

模块：图谱与证据；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/graph/evidence`（`graph-evidence`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；指定graph/IRI/triple；合法sourceId/table/rowKey。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：分别用三模式查询
4. S4：填非法/空值后修正
5. S5：反向无graph查询并打开返回结果

预期：

1. E1：必填/数值校验
2. E2：原始triple与源身份完整
3. E3：反向链接用实际返回graph
4. E4：无证据显不完整

源码：[web/src/views/graph/evidence/GraphEvidencePage.vue](../../../web/src/views/graph/evidence/GraphEvidencePage.vue)（行207）；[web/src/views/graph/evidence/GraphEvidencePage.vue](../../../web/src/views/graph/evidence/GraphEvidencePage.vue)（行168）。

契约文档：[docs/adr/0004-frozen-restore-and-fusion.md](../../../docs/adr/0004-frozen-restore-and-fusion.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [e2e/frozen-evidence-labels.spec.ts](../../../e2e/frozen-evidence-labels.spec.ts) · `frozen-evidence-labels.spec.ts › unversioned reverse trace links to its returned result set and displays frozen labels`；E2E / PARTIAL_ASSERTIONS；S[5] / E[3] / 角色['ADMIN']；正文行147–201；SHA-256 `3229b8166235858465df3896c90542155658f0b0ec1344710eb6ea1ca529457a`。
  范围限制：受控reverse返回真实graph并链接；缺其余模式/非法参数/无证据。

具体未覆盖：

- S3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“分别用三模式查询”。
- S4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“填非法/空值后修正”。
- S5 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“反向无graph查询并打开返回结果”的完整断言。
- E1 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“必填/数值校验”。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“原始triple与源身份完整”。
- E3 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“反向链接用实际返回graph”的完整断言。
- E4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“无证据显不完整”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0172`；本矩阵未合并运行结果。

### FE-AC-20261205-0173 · 完整冻结来源链与纠正映射入口

模块：图谱与证据；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/graph/evidence`（`graph-evidence`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；来源连接已删/保留；运行固定mapping/onto/resource/rules。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：打开某证据链
4. S4：逐项查看来源表/行键/字段/转换/运行和固定版本
5. S5：进入冻结映射、纠正草稿或导出本体

预期：

1. E1：来源删除不伪造
2. E2：链只读固定版
3. E3：纠正进入独立草稿不改历史
4. E4：下载固定本体

源码：[web/src/views/graph/evidence/GraphEvidencePage.vue](../../../web/src/views/graph/evidence/GraphEvidencePage.vue)（行255）。

契约文档：[docs/adr/0004-frozen-restore-and-fusion.md](../../../docs/adr/0004-frozen-restore-and-fusion.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [e2e/functional-closure.spec.ts](../../../e2e/functional-closure.spec.ts) · `functional-closure.spec.ts › F08 entity attribute evidence opens the exact frozen source chain`；E2E / PARTIAL_ASSERTIONS；S[3] / E[] / 角色['ADMIN']；正文行184–214；SHA-256 `25345d1f53258fde3212cf5dad5aa603b05ebfdfd9d6b09f1c0f6c711e3cac60`。
  局部已验：E2URL携准确entity/graph/evidence，链enterprise/_entity_attrs、mapping与ontology revision1，reload保留；完整来源字段/转换/删除/纠正/下载缺。

具体未覆盖：

- S3 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“打开某证据链”的完整断言。
- S4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“逐项查看来源表/行键/字段/转换/运行和固定版本”。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“进入冻结映射、纠正草稿或导出本体”。
- E1 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“来源删除不伪造”。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“链只读固定版”。 本项仅已验证这些片段：E2URL携准确entity/graph/evidence，链enterprise/_entity_attrs、mapping与ontology revision1，reload保留；完整来源字段/转换/删除/纠正/下载缺。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“纠正进入独立草稿不改历史”。
- E4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“下载固定本体”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS；纠正映射及重新抽取需写角色，查看证据不授予写权限。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0173`；本矩阵未合并运行结果。

### FE-AC-20261205-0174 · 融合证据、隔离/派生说明与上下文返回

模块：图谱与证据；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/graph/evidence`（`graph-evidence`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；融合与派生证据；KB搜索/实体返回参数。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：查看fusion和隔离警告
4. S4：查询派生事实解释
5. S5：返回实体或KB搜索

预期：

1. E1：直接来源与派生推理范围分开
2. E2：历史版本保留
3. E3：仅合法内部返回
4. E4：缺证据不显示PASS

源码：[web/src/views/graph/evidence/GraphEvidencePage.vue](../../../web/src/views/graph/evidence/GraphEvidencePage.vue)（行75）；[web/src/views/graph/evidence/components/FusionEvidence.vue](../../../web/src/views/graph/evidence/components/FusionEvidence.vue)（行1）。

契约文档：[docs/adr/0004-frozen-restore-and-fusion.md](../../../docs/adr/0004-frozen-restore-and-fusion.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [e2e/fusion-policy.spec.ts](../../../e2e/fusion-policy.spec.ts) · `fusion-policy.spec.ts › UI policies select and quarantine conflicting values with frozen source explanations`；E2E / PARTIAL_ASSERTIONS；S[] / E[2] / 角色['ADMIN']；正文行138–193；SHA-256 `81e55b387fb98f0d73460c1a5e070e102fb1729feca14b2b261a2ced1c2f5c02`。
  局部已验：S3 fusion候选/隔离警告；旧graph解释不变。无派生推理解释、返回KB或缺证据状态。

具体未覆盖：

- S3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“查看fusion和隔离警告”。 本项仅已验证这些片段：S3 fusion候选/隔离警告；旧graph解释不变。无派生推理解释、返回KB或缺证据状态。
- S4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“查询派生事实解释”。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“返回实体或KB搜索”。
- E1 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“直接来源与派生推理范围分开”。
- E2 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“历史版本保留”的完整断言。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“仅合法内部返回”。
- E4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“缺证据不显示PASS”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0174`；本矩阵未合并运行结果。

### FE-AC-20261205-0175 · 创建/编辑知识库与冲突后显式核对最新

模块：文档知识库；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR。

入口：`/knowledge-bases`（`knowledge-bases`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；全局知识库访问；虚构新库；另会话可修改。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：创建库填名称/描述
4. S4：编辑后制造revision冲突
5. S5：读取最新内容并确认保留草稿再保存

预期：

1. E1：必填/长度校验
2. E2：失败保留
3. E3：冲突不静默覆盖
4. E4：核对最新后显式确认
5. E5：所有库仍为全局权限

源码：[web/src/views/knowledge/KnowledgeBaseListPage.vue](../../../web/src/views/knowledge/KnowledgeBaseListPage.vue)（行123）；[web/src/views/knowledge/components/BaseEditor.vue](../../../web/src/views/knowledge/components/BaseEditor.vue)（行1）。

契约文档：[README.md](../../../README.md)；[docs/operations/configuration.md](../../../docs/operations/configuration.md)；[docs/development/usability-recovery-2026-12-03.md](../../../docs/development/usability-recovery-2026-12-03.md)。

已读测试映射：

- [e2e/knowledge-base.spec.ts](../../../e2e/knowledge-base.spec.ts) · `knowledge-base.spec.ts › real default-service flow: create, raw upload, keyword evidence, VIEWER and archive/restore`；E2E / PARTIAL_ASSERTIONS；S[] / E[] / 角色['ADMIN']；正文行69–88；SHA-256 `d69d98badeb22092cc631e62eada24ad4fe023e17ad686180f4f098c18578d5d`。
  范围限制：库编辑成功、确认丢弃不更改保存值；缺revision冲突/核对最新与字段校验。

具体未覆盖：

- S3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“创建库填名称/描述”。
- S4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“编辑后制造revision冲突”。
- S5 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“读取最新内容并确认保留草稿再保存”。
- E1 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“必填/长度校验”。
- E2 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“失败保留”。
- E3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“冲突不静默覆盖”。
- E4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“核对最新后显式确认”。
- E5 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“所有库仍为全局权限”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0175`；本矩阵未合并运行结果。

### FE-AC-20261205-0176 · 知识库卡片/表格、筛选、统计及检索入口

模块：文档知识库；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/knowledge-bases`（`knowledge-bases`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；多页活动/归档知识库及零匹配。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：切卡片/表格
4. S4：按名称/status/sort筛选及容量
5. S5：进入库详情/检索后返回

预期：

1. E1：远端total与文档统计真实
2. E2：失败不显示尚无知识库
3. E3：URL和返回原窗口保持
4. E4：归档不允许检索写入

源码：[web/src/views/knowledge/KnowledgeBaseListPage.vue](../../../web/src/views/knowledge/KnowledgeBaseListPage.vue)（行101）；[web/src/views/knowledge/KnowledgeBaseListPage.vue](../../../web/src/views/knowledge/KnowledgeBaseListPage.vue)（行117）；[web/src/views/knowledge/KnowledgeBaseListPage.vue](../../../web/src/views/knowledge/KnowledgeBaseListPage.vue)（行39）。

契约文档：[README.md](../../../README.md)；[docs/operations/configuration.md](../../../docs/operations/configuration.md)；[docs/development/usability-recovery-2026-12-03.md](../../../docs/development/usability-recovery-2026-12-03.md)。

已读测试映射：

- [e2e/design-system-pilot.spec.ts](../../../e2e/design-system-pilot.spec.ts) · `design-system-pilot.spec.ts › knowledge table uses actual remote totals and resets server pagination after sorting @design-system`；E2E / PARTIAL_ASSERTIONS；S[3] / E[] / 角色['ADMIN']；正文行92–138；SHA-256 `bd77237aabb5f8df92f09fbdcd7b4d156e68c0f6fc7455019ae60abfaded7e60`。
  局部已验：S3 name搜索/sort/分页25条20+5；未status/size全部条件；E1真实列表total25但doc统计未核。
- [web/src/views/knowledge/**tests**/c4-render.test.mjs](../../../web/src/views/knowledge/__tests__/c4-render.test.mjs) · `knowledge directory renders both views and suppresses stale counts during loading or failure`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[] / E[2] / 角色[]；正文行15–97；SHA-256 `cbe2e10bfefd3015971922fdfd2ba769092b24833397dd84e4694e9ac63dcf59`。
  局部已验：S3受控SSR两种视图两语言，非点击；total23/0仅成功或empty展示，失败显示error。

具体未覆盖：

- S3 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“切卡片/表格”的完整断言。 本项仅已验证这些片段：S3 name搜索/sort/分页25条20+5；未status/size全部条件；E1真实列表total25但doc统计未核；S3受控SSR两种视图两语言，非点击；total23/0仅成功或empty展示，失败显示error。
- S4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“按名称/status/sort筛选及容量”。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“进入库详情/检索后返回”。
- E1 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“远端total与文档统计真实”。 本项仅已验证这些片段：S3 name搜索/sort/分页25条20+5；未status/size全部条件；E1真实列表total25但doc统计未核。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“失败不显示尚无知识库”。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“URL和返回原窗口保持”。
- E4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“归档不允许检索写入”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0176`；本矩阵未合并运行结果。

### FE-AC-20261205-0177 · TXT/Markdown/CSV原始上传及额度/格式拒绝

模块：文档知识库；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR。

入口：`/knowledge-bases/:id`（`knowledge-base-detail`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；未归档知识库；授权UTF-8虚构文件；超过额度/非法UTF-8另测。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：选择三个支持格式上传
4. S4：输入PDF/Word或损坏编码
5. S5：重复相同文件上传

预期：

1. E1：原字节保存和去重真实
2. E2：非法格式/编码/额度错误明确
3. E3：不能将失败称成功空文档
4. E4：不提供OCR

源码：[web/src/views/knowledge/KnowledgeBaseDetailPage.vue](../../../web/src/views/knowledge/KnowledgeBaseDetailPage.vue)（行197）；[web/src/views/knowledge/KnowledgeBaseDetailPage.vue](../../../web/src/views/knowledge/KnowledgeBaseDetailPage.vue)（行202）；[web/src/views/knowledge/KnowledgeBaseDetailPage.vue](../../../web/src/views/knowledge/KnowledgeBaseDetailPage.vue)（行184）。

契约文档：[README.md](../../../README.md)；[docs/operations/configuration.md](../../../docs/operations/configuration.md)；[docs/development/usability-recovery-2026-12-03.md](../../../docs/development/usability-recovery-2026-12-03.md)。

已读测试映射：

- [e2e/knowledge-base.spec.ts](../../../e2e/knowledge-base.spec.ts) · `knowledge-base.spec.ts › CSV partial parsing, duplicate ingestion and document archive/restore preserve honest task state`；E2E / PARTIAL_ASSERTIONS；S[] / E[] / 角色['ADMIN']；正文行221–270；SHA-256 `d69d98badeb22092cc631e62eada24ad4fe023e17ad686180f4f098c18578d5d`。
  范围限制：CSV部分解析与去重；缺TXT/MD原字节及PDF/Word/编码/额度联合拒绝
- [e2e/knowledge-base.spec.ts](../../../e2e/knowledge-base.spec.ts) · `knowledge-base.spec.ts › loading, immutable invalid UTF-8 retry and empty search stay truthful`；E2E / PARTIAL_ASSERTIONS；S[] / E[3] / 角色['ADMIN']；正文行304–351；SHA-256 `d69d98badeb22092cc631e62eada24ad4fe023e17ad686180f4f098c18578d5d`。
  范围限制：无效UTF8失败/不可检索、原字节不可变重处理仍失败；缺PDF/Word/额度及支持格式全部。

具体未覆盖：

- S3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“选择三个支持格式上传”。
- S4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“输入PDF/Word或损坏编码”。
- S5 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“重复相同文件上传”。
- E1 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“原字节保存和去重真实”。
- E2 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“非法格式/编码/额度错误明确”。
- E3 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“不能将失败称成功空文档”的完整断言。
- E4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“不提供OCR”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS；格式与配额按后端当前固定限制，非任意可配开关。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0177`；本矩阵未合并运行结果。

### FE-AC-20261205-0178 · 文档台账筛选、处理状态、轮询与重试

模块：文档知识库；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/knowledge-bases/:id`（`knowledge-base-detail`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；含排队/运行/失败/部分解析/可检索文档。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：按q/status/sort/page/size查文档
4. S4：开详情后观察任务轮询
5. S5：故障后手动刷新

预期：

1. E1：文档总数、可检索、处理中、失败/部分分别展示
2. E2：poll暂停有说明
3. E3：失败保留当前有效页不伪装零文档

源码：[web/src/views/knowledge/KnowledgeBaseDetailPage.vue](../../../web/src/views/knowledge/KnowledgeBaseDetailPage.vue)（行139）；[web/src/views/knowledge/KnowledgeBaseDetailPage.vue](../../../web/src/views/knowledge/KnowledgeBaseDetailPage.vue)（行155）；[web/src/views/knowledge/KnowledgeBaseDetailPage.vue](../../../web/src/views/knowledge/KnowledgeBaseDetailPage.vue)（行146）。

契约文档：[README.md](../../../README.md)；[docs/operations/configuration.md](../../../docs/operations/configuration.md)；[docs/development/usability-recovery-2026-12-03.md](../../../docs/development/usability-recovery-2026-12-03.md)。

已读测试映射：

- [e2e/knowledge-base.spec.ts](../../../e2e/knowledge-base.spec.ts) · `knowledge-base.spec.ts › explicitly injected document-list service failure remains visible and retry recovers real data`；E2E / PARTIAL_ASSERTIONS；S[5] / E[] / 角色['ADMIN']；正文行272–302；SHA-256 `d69d98badeb22092cc631e62eada24ad4fe023e17ad686180f4f098c18578d5d`。
  范围限制：初始列表503非空态、重试真空；未已有接受页保留和统计/轮询暂停。

具体未覆盖：

- S3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“按q/status/sort/page/size查文档”。
- S4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“开详情后观察任务轮询”。
- S5 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“故障后手动刷新”的完整断言。
- E1 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“文档总数、可检索、处理中、失败/部分分别展示”。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“poll暂停有说明”。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“失败保留当前有效页不伪装零文档”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0178`；本矩阵未合并运行结果。

### FE-AC-20261205-0179 · 知识库归档/恢复与入口限制

模块：文档知识库；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR。

入口：`/knowledge-bases/:id`（`knowledge-base-detail`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；有索引/文档的库；活动/归档两状态。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：取消/确认归档
4. S4：在归档库尝试上传/检索/编辑
5. S5：确认恢复

预期：

1. E1：归档需明确确认
2. E2：保留历史索引/文档
3. E3：归档禁止相应操作
4. E4：恢复重新可用，不创建替代库

源码：[web/src/views/knowledge/KnowledgeBaseDetailPage.vue](../../../web/src/views/knowledge/KnowledgeBaseDetailPage.vue)（行165）；[web/src/views/knowledge/KnowledgeBaseDetailPage.vue](../../../web/src/views/knowledge/KnowledgeBaseDetailPage.vue)（行161）。

契约文档：[README.md](../../../README.md)；[docs/operations/configuration.md](../../../docs/operations/configuration.md)；[docs/development/usability-recovery-2026-12-03.md](../../../docs/development/usability-recovery-2026-12-03.md)。

已读测试映射：

- [e2e/knowledge-base.spec.ts](../../../e2e/knowledge-base.spec.ts) · `knowledge-base.spec.ts › real default-service flow: create, raw upload, keyword evidence, VIEWER and archive/restore`；E2E / PARTIAL_ASSERTIONS；S[5] / E[1, 2, 4] / 角色['ADMIN']；正文行205–218；SHA-256 `d69d98badeb22092cc631e62eada24ad4fe023e17ad686180f4f098c18578d5d`。
  范围限制：确认归档/恢复、历史证据保留并可恢复检索；未取消和归档上传/编辑/检索拒绝全分支。

具体未覆盖：

- S3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“取消/确认归档”。
- S4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“在归档库尝试上传/检索/编辑”。
- S5 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“确认恢复”的完整断言。
- E1 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“归档需明确确认”的完整断言。
- E2 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“保留历史索引/文档”的完整断言。
- E3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“归档禁止相应操作”。
- E4 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“恢复重新可用，不创建替代库”的完整断言。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0179`；本矩阵未合并运行结果。

### FE-AC-20261205-0180 · 文档抽屉原文下载、索引、片段与任务历史

模块：文档知识库；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/knowledge-bases/:id`（`knowledge-base-detail`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；文档多代索引及多页任务；窄屏/宽屏。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：打开doc抽屉
4. S4：下载原文件并查看chunks/index/task分栏
5. S5：分页任务与关闭/返回

预期：

1. E1：原始字节不由规范化片段重造
2. E2：活动索引与最新任务不同
3. E3：任务真实状态/代次
4. E4：抽屉保持文档ID/焦点

源码：[web/src/views/knowledge/KnowledgeBaseDetailPage.vue](../../../web/src/views/knowledge/KnowledgeBaseDetailPage.vue)（行1）；[web/src/views/knowledge/components/DocumentDrawer.vue](../../../web/src/views/knowledge/components/DocumentDrawer.vue)（行1）。

契约文档：[README.md](../../../README.md)；[docs/operations/configuration.md](../../../docs/operations/configuration.md)；[docs/development/usability-recovery-2026-12-03.md](../../../docs/development/usability-recovery-2026-12-03.md)。

已读测试映射：

- [e2e/knowledge-base.spec.ts](../../../e2e/knowledge-base.spec.ts) · `knowledge-base.spec.ts › CSV partial parsing, duplicate ingestion and document archive/restore preserve honest task state`；E2E / PARTIAL_ASSERTIONS；S[3] / E[4] / 角色['ADMIN']；正文行222–270；SHA-256 `d69d98badeb22092cc631e62eada24ad4fe023e17ad686180f4f098c18578d5d`。
  局部已验：E3只latest task部分完成与文档可检索，未任务历史/代次分页；S5只关panel/返回焦点；无原始文件下载/索引分栏。

具体未覆盖：

- S3 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“打开doc抽屉”的完整断言。
- S4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“下载原文件并查看chunks/index/task分栏”。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“分页任务与关闭/返回”。 本项仅已验证这些片段：E3只latest task部分完成与文档可检索，未任务历史/代次分页；S5只关panel/返回焦点；无原始文件下载/索引分栏。
- E1 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“原始字节不由规范化片段重造”。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“活动索引与最新任务不同”。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“任务真实状态/代次”。 本项仅已验证这些片段：E3只latest task部分完成与文档可检索，未任务历史/代次分页；S5只关panel/返回焦点；无原始文件下载/索引分栏。
- E4 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“抽屉保持文档ID/焦点”的完整断言。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0180`；本矩阵未合并运行结果。

### FE-AC-20261205-0181 · 文档重处理、取消/失败保留旧活动索引

模块：文档知识库；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR。

入口：`/knowledge-bases/:id`（`knowledge-base-detail`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；已有成功活动索引；可失败/取消的重处理。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：从文档详情重处理
4. S4：取消或注入处理错误
5. S5：查看旧活动索引/最新任务

预期：

1. E1：重处理失败/取消不发布替代索引
2. E2：活动索引仍可检索
3. E3：任务代次与最终状态真实
4. E4：重复写入受控

源码：[web/src/views/knowledge/KnowledgeBaseDetailPage.vue](../../../web/src/views/knowledge/KnowledgeBaseDetailPage.vue)（行1）；[web/src/views/knowledge/components/DocumentDrawer.vue](../../../web/src/views/knowledge/components/DocumentDrawer.vue)（行1）。

契约文档：[README.md](../../../README.md)；[docs/operations/configuration.md](../../../docs/operations/configuration.md)；[docs/development/usability-recovery-2026-12-03.md](../../../docs/development/usability-recovery-2026-12-03.md)。

已读测试映射：

- [e2e/knowledge-base.spec.ts](../../../e2e/knowledge-base.spec.ts) · `knowledge-base.spec.ts › real default-service flow: create, raw upload, keyword evidence, VIEWER and archive/restore`；E2E / PARTIAL_ASSERTIONS；S[3] / E[3] / 角色['ADMIN']；正文行89–100；SHA-256 `d69d98badeb22092cc631e62eada24ad4fe023e17ad686180f4f098c18578d5d`。
  范围限制：正常重处理代次2成功；未取消或失败保留旧活动索引。
- [e2e/knowledge-base.spec.ts](../../../e2e/knowledge-base.spec.ts) · `knowledge-base.spec.ts › loading, immutable invalid UTF-8 retry and empty search stay truthful`；E2E / PARTIAL_ASSERTIONS；S[3] / E[3] / 角色['ADMIN']；正文行304–351；SHA-256 `d69d98badeb22092cc631e62eada24ad4fe023e17ad686180f4f098c18578d5d`。
  范围限制：无活动索引的非法UTF8重处理仍失败；不能证明有旧活动索引时保护。

具体未覆盖：

- S3 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“从文档详情重处理”的完整断言。
- S4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“取消或注入处理错误”。
- S5 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“查看旧活动索引/最新任务”。
- E1 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“重处理失败/取消不发布替代索引”。
- E2 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“活动索引仍可检索”。
- E3 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“任务代次与最终状态真实”的完整断言。
- E4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“重复写入受控”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS；worker开关和模型变化影响完成；默认E2E不验真实外部模型。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0181`；本矩阵未合并运行结果。

### FE-AC-20261205-0182 · 文档归档/恢复与权限变更归属

模块：文档知识库；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR。

入口：`/knowledge-bases/:id`（`knowledge-base-detail`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；文档有旧索引；另一会话可降权/换账号。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：归档文档并尝试检索
4. S4：恢复文档
5. S5：写入等待中切身份/文档

预期：

1. E1：归档后不进入活动检索
2. E2：恢复保持历史
3. E3：晚到旧操作不得刷新/关闭新文档或报告旧结果

源码：[web/src/views/knowledge/KnowledgeBaseDetailPage.vue](../../../web/src/views/knowledge/KnowledgeBaseDetailPage.vue)（行1）；[web/src/views/knowledge/components/DocumentDrawer.vue](../../../web/src/views/knowledge/components/DocumentDrawer.vue)（行1）。

契约文档：[README.md](../../../README.md)；[docs/operations/configuration.md](../../../docs/operations/configuration.md)；[docs/development/usability-recovery-2026-12-03.md](../../../docs/development/usability-recovery-2026-12-03.md)。

已读测试映射：

- [e2e/knowledge-base.spec.ts](../../../e2e/knowledge-base.spec.ts) · `knowledge-base.spec.ts › CSV partial parsing, duplicate ingestion and document archive/restore preserve honest task state`；E2E / PARTIAL_ASSERTIONS；S[4] / E[2] / 角色['ADMIN']；正文行221–270；SHA-256 `d69d98badeb22092cc631e62eada24ad4fe023e17ad686180f4f098c18578d5d`。
  范围限制：恢复旧文档后可搜索；缺归档时查询和迟到身份切换

具体未覆盖：

- S3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“归档文档并尝试检索”。
- S4 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“恢复文档”的完整断言。
- S5 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“写入等待中切身份/文档”。
- E1 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“归档后不进入活动检索”。
- E2 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“恢复保持历史”的完整断言。
- E3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“晚到旧操作不得刷新/关闭新文档或报告旧结果”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0182`；本矩阵未合并运行结果。

### FE-AC-20261205-0183 · 关键词检索、清空/重置、分页与同查询失败重试

模块：文档知识库；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/knowledge-bases/:id/search`（`knowledge-base-search`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；无模型也可关键词检索；有原始文档索引。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：提交关键词查询
4. S4：切命中page/size后同查询故障重试
5. S5：清空和重置或新查询

预期：

1. E1：关键词无需模型
2. E2：同查询失败保留已接受命中与页并说明
3. E3：新查询不借用旧命中
4. E4：清空/重置语义分开

源码：[web/src/views/knowledge/KnowledgeSearchPage.vue](../../../web/src/views/knowledge/KnowledgeSearchPage.vue)（行172）；[web/src/views/knowledge/KnowledgeSearchPage.vue](../../../web/src/views/knowledge/KnowledgeSearchPage.vue)（行195）；[web/src/views/knowledge/KnowledgeSearchPage.vue](../../../web/src/views/knowledge/KnowledgeSearchPage.vue)（行149）。

契约文档：[README.md](../../../README.md)；[docs/operations/configuration.md](../../../docs/operations/configuration.md)；[docs/development/usability-recovery-2026-12-03.md](../../../docs/development/usability-recovery-2026-12-03.md)。

已读测试映射：

- [e2e/knowledge-base.spec.ts](../../../e2e/knowledge-base.spec.ts) · `knowledge-base.spec.ts › real default-service flow: create, raw upload, keyword evidence, VIEWER and archive/restore`；E2E / PARTIAL_ASSERTIONS；S[3] / E[1] / 角色['ADMIN']；正文行114–159；SHA-256 `d69d98badeb22092cc631e62eada24ad4fe023e17ad686180f4f098c18578d5d`。
  范围限制：未配置模型时关键词命中/恢复query；缺同查询分页失败、新查询隔离与清空重置。

具体未覆盖：

- S3 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“提交关键词查询”的完整断言。
- S4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“切命中page/size后同查询故障重试”。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“清空和重置或新查询”。
- E1 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“关键词无需模型”的完整断言。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“同查询失败保留已接受命中与页并说明”。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“新查询不借用旧命中”。
- E4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“清空/重置语义分开”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS；本次最多50条命中分页，不是全库完整结果分页。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0183`；本矩阵未合并运行结果。

### FE-AC-20261205-0184 · 语义/混合模式、阈值、取消与模型不可用

模块：文档知识库；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/knowledge-bases/:id/search`（`knowledge-base-search`）；实现：`EXTERNAL_CONFIGURATION`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；已配置EMBEDDING及活动向量；缺模型/旧向量另测。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：选择SEMANTIC/HYBRID和相似度含0
4. S4：运行/取消
5. S5：模型失效后重试或切关键词

预期：

1. E1：阈值-1..1与0准确
2. E2：向量过期/模型缺失明确禁用
3. E3：取消归当前请求
4. E4：不掩盖成成功空数据

源码：[web/src/views/knowledge/KnowledgeSearchPage.vue](../../../web/src/views/knowledge/KnowledgeSearchPage.vue)（行172）。

契约文档：[README.md](../../../README.md)；[docs/operations/configuration.md](../../../docs/operations/configuration.md)；[docs/development/usability-recovery-2026-12-03.md](../../../docs/development/usability-recovery-2026-12-03.md)。

已读测试映射：

- [e2e/knowledge-ai.browser.ts](../../../e2e/knowledge-ai.browser.ts) · `knowledge-ai.browser.ts › isolated model protocol: semantic hybrid citations error cancellation and graph references`；E2E / PARTIAL_ASSERTIONS；S[4] / E[3, 4] / 角色['ADMIN']；正文行37–115；SHA-256 `80bd48857e05321039a285a869556c6f3654f5e2b274aa04fe660785c843a240`。
  范围限制：仅本地HTTP协议夹具，semantic/hybrid/限流重试/取消迟到不覆盖新词；阈值0/模型禁用与真实效果未覆盖。
- [e2e/knowledge-base.spec.ts](../../../e2e/knowledge-base.spec.ts) · `knowledge-base.spec.ts › real default-service flow: create, raw upload, keyword evidence, VIEWER and archive/restore`；E2E / PARTIAL_ASSERTIONS；S[] / E[] / 角色['ADMIN']；正文行114–120；SHA-256 `d69d98badeb22092cc631e62eada24ad4fe023e17ad686180f4f098c18578d5d`。
  范围限制：嵌入/问答缺配置文案可见；缺disabled直接断言、向量过期和阈值。

具体未覆盖：

- S3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“选择SEMANTIC/HYBRID和相似度含0”。
- S4 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“运行/取消”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“模型失效后重试或切关键词”。
- E1 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“阈值-1..1与0准确”。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“向量过期/模型缺失明确禁用”。
- E3 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“取消归当前请求”的完整断言。
- E4 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“不掩盖成成功空数据”的完整断言。

限制：本执行者未运行E2E/业务单测；候选不等于PASS；模型协议可本地合成验证，真实模型质量/容量需独立环境。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0184`；本矩阵未合并运行结果。

### FE-AC-20261205-0185 · 证据摘录问答、引用与证据不足

模块：文档知识库；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/knowledge-bases/:id/search`（`knowledge-base-search`）；实现：`EXTERNAL_CONFIGURATION`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；CHAT+检索依赖可用；有证据和无证据两查询。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：选择answer并提交
4. S4：查看每条citation并打开原文
5. S5：无足够证据时观察结果

预期：

1. E1：答复附可追溯引用与原始代次
2. E2：无证据明确INSUFFICIENT_EVIDENCE
3. E3：不宣称自由事实生成
4. E4：失败/取消不发布伪答案

源码：[web/src/views/knowledge/KnowledgeSearchPage.vue](../../../web/src/views/knowledge/KnowledgeSearchPage.vue)（行172）；[web/src/views/knowledge/KnowledgeSearchPage.vue](../../../web/src/views/knowledge/KnowledgeSearchPage.vue)（行215）。

契约文档：[README.md](../../../README.md)；[docs/operations/configuration.md](../../../docs/operations/configuration.md)；[docs/development/usability-recovery-2026-12-03.md](../../../docs/development/usability-recovery-2026-12-03.md)。

已读测试映射：

- [e2e/knowledge-ai.browser.ts](../../../e2e/knowledge-ai.browser.ts) · `knowledge-ai.browser.ts › isolated model protocol: semantic hybrid citations error cancellation and graph references`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[] / 角色['ADMIN']；正文行78–115；SHA-256 `80bd48857e05321039a285a869556c6f3654f5e2b274aa04fe660785c843a240`。
  范围限制：引用原文与本地模型答复；缺INSUFFICIENT_EVIDENCE、原代次及问答本身失败/取消。

具体未覆盖：

- S3 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“选择answer并提交”的完整断言。
- S4 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“查看每条citation并打开原文”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“无足够证据时观察结果”。
- E1 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“答复附可追溯引用与原始代次”。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“无证据明确INSUFFICIENT_EVIDENCE”。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“不宣称自由事实生成”。
- E4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“失败/取消不发布伪答案”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS；并非生产真实模型正确性保证。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0185`；本矩阵未合并运行结果。

### FE-AC-20261205-0186 · 证据抽屉、原文行号/CSV行及历史代次

模块：文档知识库；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/knowledge-bases/:id/search`（`knowledge-base-search`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；多代文档和归档证据；词条中含HTML字符。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：点搜索命中/答复引用证据
4. S4：看原文定位与规范化片段并下载
5. S5：关闭抽屉返回原焦点

预期：

1. E1：文本转义
2. E2：行号/段落/行与generation准确
3. E3：历史/归档明确
4. E4：下载原始文档
5. E5：关闭不丢查询

源码：[web/src/views/knowledge/KnowledgeSearchPage.vue](../../../web/src/views/knowledge/KnowledgeSearchPage.vue)（行215）；[web/src/views/knowledge/KnowledgeSearchPage.vue](../../../web/src/views/knowledge/KnowledgeSearchPage.vue)（行219）；[web/src/views/knowledge/components/EvidenceDrawer.vue](../../../web/src/views/knowledge/components/EvidenceDrawer.vue)（行1）。

契约文档：[README.md](../../../README.md)；[docs/operations/configuration.md](../../../docs/operations/configuration.md)；[docs/development/usability-recovery-2026-12-03.md](../../../docs/development/usability-recovery-2026-12-03.md)。

已读测试映射：

- [e2e/knowledge-base.spec.ts](../../../e2e/knowledge-base.spec.ts) · `knowledge-base.spec.ts › real default-service flow: create, raw upload, keyword evidence, VIEWER and archive/restore`；E2E / PARTIAL_ASSERTIONS；S[5] / E[1, 5] / 角色['ADMIN']；正文行124–159；SHA-256 `d69d98badeb22092cc631e62eada24ad4fe023e17ad686180f4f098c18578d5d`。
  范围限制：转义/关闭焦点/查询保留；缺行代次/下载/历史归档
- [e2e/knowledge-ai.browser.ts](../../../e2e/knowledge-ai.browser.ts) · `knowledge-ai.browser.ts › isolated model protocol: semantic hybrid citations error cancellation and graph references`；E2E / PARTIAL_ASSERTIONS；S[] / E[3] / 角色['ADMIN']；正文行166–223；SHA-256 `80bd48857e05321039a285a869556c6f3654f5e2b274aa04fe660785c843a240`。
  范围限制：重处理后历史代次标记/原证据，归档引用隐藏；其他原行/下载仍缺。

具体未覆盖：

- S3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“点搜索命中/答复引用证据”。
- S4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“看原文定位与规范化片段并下载”。
- S5 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“关闭抽屉返回原焦点”的完整断言。
- E1 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“文本转义”的完整断言。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“行号/段落/行与generation准确”。
- E3 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“历史/归档明确”的完整断言。
- E4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“下载原始文档”。
- E5 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“关闭不丢查询”的完整断言。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0186`；本矩阵未合并运行结果。

### FE-AC-20261205-0187 · 人工关联已有图实体/直接事实及上下文重核

模块：文档知识库；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR。

入口：`/knowledge-bases/:id/search`（`knowledge-base-search`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；已读取文档证据；已有成功图与直接事实；归档/代次变更另测。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：打开添加关联选graph/entity/direct fact
4. S4：证据重处理后刷新上下文并明确确认
5. S5：保存关联后探索图并返回

预期：

1. E1：只能关联已有直接事实
2. E2：不造新事实/不冒充抽取来源
3. E3：证据与图版本一致才写
4. E4：保留选择直到显式重核

源码：[web/src/views/knowledge/KnowledgeSearchPage.vue](../../../web/src/views/knowledge/KnowledgeSearchPage.vue)（行1）；[web/src/views/knowledge/components/GraphLinkForm.vue](../../../web/src/views/knowledge/components/GraphLinkForm.vue)（行1）。

契约文档：[README.md](../../../README.md)；[docs/operations/configuration.md](../../../docs/operations/configuration.md)；[docs/development/usability-recovery-2026-12-03.md](../../../docs/development/usability-recovery-2026-12-03.md)。

已读测试映射：

- [e2e/knowledge-ai.browser.ts](../../../e2e/knowledge-ai.browser.ts) · `knowledge-ai.browser.ts › isolated model protocol: semantic hybrid citations error cancellation and graph references`；E2E / PARTIAL_ASSERTIONS；S[] / E[] / 角色['ADMIN']；正文行120–222；SHA-256 `80bd48857e05321039a285a869556c6f3654f5e2b274aa04fe660785c843a240`。
  局部已验：S5现有关联由API创建，UI图→证据→KB返回和旧代次保留；未UI选graph/entity/direct fact并保存。
  范围限制：本地合成模型协议；不证明外部模型效果
- [web/src/views/knowledge/**tests**/ux-recovery-navigation.test.mjs](../../../web/src/views/knowledge/__tests__/ux-recovery-navigation.test.mjs) · `partial context refresh failure keeps reference disabled until a complete refresh is reviewed`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[] / E[4] / 角色['EDITOR']；正文行359–395；SHA-256 `ac0f1c036b1dc59c0e02aad90d1c7a395a004a9fc1356984e03f1b533011d5dd`。
  局部已验：409后上下文刷新一半失败不能再次写，完整刷新后显式confirm才canSave；非真实重处理闭环。
- [e2e/acceptance/real-knowledge.browser.ts](../../../e2e/acceptance/real-knowledge.browser.ts) · `real-knowledge.browser.ts › test_real_knowledge_ui_structured_to_document_acceptance`；E2E / PARTIAL_ASSERTIONS；S[3] / E[1, 2] / 角色['ADMIN']；正文行643–677；SHA-256 `f460ec7d432d60e0a169d21a1bb18f7e86e91d2da1021d2163bfc902bcc7ea21`。
  局部已验：S；5；人；工；关；联；保；存；与；刷；新；持；久；存；在；；；未；本；段；执；行；图；谱；探；索；并；返；回。
  范围限制：主会话新断言已读：真实UI选graph/entity/direct fact并保存，刷新后原文段落精确excerpt与fact_id/graph/entity持久化一致；缺重处理后完整重核和保存后的图谱往返全部角色。

具体未覆盖：

- S3 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“打开添加关联选graph/entity/direct fact”的完整断言。
- S4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“证据重处理后刷新上下文并明确确认”。
- S5 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“保存关联后探索图并返回”。 本项仅已验证这些片段：S5现有关联由API创建，UI图→证据→KB返回和旧代次保留；未UI选graph/entity/direct fact并保存。
- E1 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“只能关联已有直接事实”的完整断言。
- E2 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“不造新事实/不冒充抽取来源”的完整断言。
- E3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“证据与图版本一致才写”。
- E4 · ADMIN：已在EDITOR角色核对本项；仍缺ADMIN角色下“保留选择直到显式重核”的完整断言。

限制：本执行者未运行E2E/业务单测；候选不等于PASS；全局角色，无逐知识库ACL。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0187`；本矩阵未合并运行结果。

### FE-AC-20261205-0188 · 从证据图谱探索及完整检索返回

模块：文档知识库；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/knowledge-bases/:id/search`（`knowledge-base-search`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；证据含人工图关联；搜索带q/mode/kind/min_similarity/page/size。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：从证据进入固定图或实体/事实
4. S4：沿证据链跳转
5. S5：返回原检索

预期：

1. E1：返回只接受当前库安全内部路径
2. E2：全部已提交查询参数与图版本保持
3. E3：历史关联不冒充当前来源

源码：[web/src/views/knowledge/KnowledgeSearchPage.vue](../../../web/src/views/knowledge/KnowledgeSearchPage.vue)（行1）；[web/src/views/knowledge/components/EvidenceDrawer.vue](../../../web/src/views/knowledge/components/EvidenceDrawer.vue)（行1）；[web/src/views/graph/browse/components/KnowledgeGraphReferences.vue](../../../web/src/views/graph/browse/components/KnowledgeGraphReferences.vue)（行1）。

契约文档：[README.md](../../../README.md)；[docs/operations/configuration.md](../../../docs/operations/configuration.md)；[docs/development/usability-recovery-2026-12-03.md](../../../docs/development/usability-recovery-2026-12-03.md)。

已读测试映射：

- [e2e/knowledge-ai.browser.ts](../../../e2e/knowledge-ai.browser.ts) · `knowledge-ai.browser.ts › isolated model protocol: semantic hybrid citations error cancellation and graph references`；E2E / PARTIAL_ASSERTIONS；S[3, 4, 5] / E[3] / 角色['ADMIN']；正文行127–205；SHA-256 `80bd48857e05321039a285a869556c6f3654f5e2b274aa04fe660785c843a240`。
  范围限制：历史代次说明和KB返回；关联通过API前置创建，非UI添加；全部query/安全路径未穷举。
- [e2e/frozen-evidence-labels.spec.ts](../../../e2e/frozen-evidence-labels.spec.ts) · `frozen-evidence-labels.spec.ts › detail and evidence show frozen labels, preserve raw fact links and recover catalog failures`；E2E / PARTIAL_ASSERTIONS；S[4, 5] / E[] / 角色['ADMIN']；正文行60–144；SHA-256 `3229b8166235858465df3896c90542155658f0b0ec1344710eb6ea1ca529457a`。
  范围限制：固定query的kbReturn穿越实体/证据并拒绝外部链接；未全部提交参数及历史关联语义。

具体未覆盖：

- S3 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“从证据进入固定图或实体/事实”的完整断言。
- S4 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“沿证据链跳转”的完整断言。
- S5 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“返回原检索”的完整断言。
- E1 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“返回只接受当前库安全内部路径”。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“全部已提交查询参数与图版本保持”。
- E3 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“历史关联不冒充当前来源”的完整断言。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0188`；本矩阵未合并运行结果。

### FE-AC-20261205-0189 · 条款创建/编辑/删除与术语字段

模块：规则与条款；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR。

入口：`/governance/clauses`（`governance-clauses`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；虚构standard/clauseNumber；有引用和未引用条款。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：填写标准号/条号/双语标题/性质与描述/术语
4. S4：修改并保存
5. S5：确认删除及重复/冲突失败

预期：

1. E1：必填和重复校验
2. E2：NORMATIVE/INFORMATIVE码保留
3. E3：失败草稿不丢
4. E4：引用删除依真实契约拒绝

源码：[web/src/views/governance/clauses/StandardClausesPage.vue](../../../web/src/views/governance/clauses/StandardClausesPage.vue)（行181）；[web/src/views/governance/clauses/StandardClausesPage.vue](../../../web/src/views/governance/clauses/StandardClausesPage.vue)（行190）；[web/src/views/governance/clauses/StandardClausesPage.vue](../../../web/src/views/governance/clauses/StandardClausesPage.vue)（行209）；[web/src/views/governance/clauses/StandardClausesPage.vue](../../../web/src/views/governance/clauses/StandardClausesPage.vue)（行310）。

契约文档：[docs/development/ontology-standard-mapping.md](../../../docs/development/ontology-standard-mapping.md)；[docs/adr/0005-ontology-modeling-proposals.md](../../../docs/adr/0005-ontology-modeling-proposals.md)。

已读测试映射：

- [e2e/governance-redesign.browser.ts](../../../e2e/governance-redesign.browser.ts) · `governance-redesign.browser.ts › EDITOR sees grouped clauses, frozen enum history, and template preview before creation`；E2E / PARTIAL_ASSERTIONS；S[] / E[] / 角色['EDITOR']；正文行206–257；SHA-256 `1f810948979e7d03587a4b5594e05b887e94bb0ce0e9d7578592b9fc9ee0f3fc`。
  范围限制：只查看条款分组/展开术语；未保存/删除/枚举/冲突。

具体未覆盖：

- S3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“填写标准号/条号/双语标题/性质与描述/术语”。
- S4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“修改并保存”。
- S5 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“确认删除及重复/冲突失败”。
- E1 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“必填和重复校验”。
- E2 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“NORMATIVE/INFORMATIVE码保留”。
- E3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“失败草稿不丢”。
- E4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“引用删除依真实契约拒绝”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0189`；本矩阵未合并运行结果。

### FE-AC-20261205-0190 · 条款关键词/标准过滤与页容量

模块：规则与条款；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/governance/clauses`（`governance-clauses`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；多页标准条款；q/standard/page/size含非法值。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：提交搜索和标准过滤
4. S4：切页容量
5. S5：清空并刷新前进后退

预期：

1. E1：远端total与提交搜索一致
2. E2：非法query纠正
3. E3：旧响应不覆盖
4. E4：VIEWER详情只读

源码：[web/src/views/governance/clauses/StandardClausesPage.vue](../../../web/src/views/governance/clauses/StandardClausesPage.vue)（行379）；[web/src/views/governance/clauses/StandardClausesPage.vue](../../../web/src/views/governance/clauses/StandardClausesPage.vue)（行388）；[web/src/views/governance/clauses/StandardClausesPage.vue](../../../web/src/views/governance/clauses/StandardClausesPage.vue)（行336）。

契约文档：[docs/development/ontology-standard-mapping.md](../../../docs/development/ontology-standard-mapping.md)；[docs/adr/0005-ontology-modeling-proposals.md](../../../docs/adr/0005-ontology-modeling-proposals.md)。

已读测试映射：

- [web/src/views/governance/clauses/**tests**/query-sync.test.mjs](../../../web/src/views/governance/clauses/__tests__/query-sync.test.mjs) · `test_query_navigation_and_history_restore_one_complete_query`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[5] / E[] / 角色['EDITOR']；正文行126–157；SHA-256 `36d4e21a238a4f3e7fe7e68a1e072eb0427cc6dffd585f96ceb14c7988b0057d`。
  范围限制：真实query同步组件+受控API；不含标准过滤项与VIEWER详情
- [web/src/views/governance/clauses/**tests**/query-sync.test.mjs](../../../web/src/views/governance/clauses/__tests__/query-sync.test.mjs) · `test_route_changes_cancel_reads_and_ignore_late_successes_and_errors`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[] / E[3] / 角色['EDITOR']；正文行193–225；SHA-256 `36d4e21a238a4f3e7fe7e68a1e072eb0427cc6dffd585f96ceb14c7988b0057d`。
  范围限制：真实query同步组件+受控API；不含标准过滤项与VIEWER详情
- [web/src/views/governance/clauses/**tests**/query-sync.test.mjs](../../../web/src/views/governance/clauses/__tests__/query-sync.test.mjs) · `test_same_instance_rejects_invalid_or_repeated_query_values`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[] / E[2] / 角色['EDITOR']；正文行96–124；SHA-256 `36d4e21a238a4f3e7fe7e68a1e072eb0427cc6dffd585f96ceb14c7988b0057d`。
  范围限制：真实query同步组件+受控API；不含标准过滤项与VIEWER详情
- [web/src/views/governance/clauses/**tests**/query-sync.test.mjs](../../../web/src/views/governance/clauses/__tests__/query-sync.test.mjs) · `test_capacity_and_filters_restore_atomically_through_route_history`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[4] / E[] / 角色['EDITOR']；正文行383–413；SHA-256 `36d4e21a238a4f3e7fe7e68a1e072eb0427cc6dffd585f96ceb14c7988b0057d`。
  范围限制：真实query同步组件+受控API；不含标准过滤项与VIEWER详情

具体未覆盖：

- S3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“提交搜索和标准过滤”。
- S4 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“切页容量”的完整断言。
- S5 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“清空并刷新前进后退”的完整断言。
- E1 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“远端total与提交搜索一致”。
- E2 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“非法query纠正”的完整断言。
- E3 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“旧响应不覆盖”的完整断言。
- E4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“VIEWER详情只读”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0190`；本矩阵未合并运行结果。

### FE-AC-20261205-0191 · 规则元数据、语言/执行模式、表达式与例子编辑

模块：规则与条款；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR。

入口：`/governance/rules`（`governance-rules`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；独立规则；SHACL/OWL/DATA/DERIVATION与AUTO/MANUAL。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：创建规则填identifier/双语名/来源/严重性/targetIRI
4. S4：编辑表达式及正反例
5. S5：保存失败或revision冲突后重试

预期：

1. E1：字段与枚举正确
2. E2：表达式/例子变更同步失效旧测试
3. E3：失败保留草稿
4. E4：不能把注解当规则执行

源码：[web/src/views/governance/rules/GovernanceRulesPage.vue](../../../web/src/views/governance/rules/GovernanceRulesPage.vue)（行462）；[web/src/views/governance/rules/GovernanceRulesPage.vue](../../../web/src/views/governance/rules/GovernanceRulesPage.vue)（行473）；[web/src/views/governance/rules/GovernanceRulesPage.vue](../../../web/src/views/governance/rules/GovernanceRulesPage.vue)（行494）。

契约文档：[docs/development/ontology-standard-mapping.md](../../../docs/development/ontology-standard-mapping.md)；[docs/adr/0005-ontology-modeling-proposals.md](../../../docs/adr/0005-ontology-modeling-proposals.md)。

已读测试映射：

- [e2e/governance-redesign.browser.ts](../../../e2e/governance-redesign.browser.ts) · `governance-redesign.browser.ts › X08 governance guards preserve cancelled input, allow discard and do not prompt after save or history loading`；E2E / PARTIAL_ASSERTIONS；S[] / E[] / 角色['EDITOR']；正文行287–327；SHA-256 `1f810948979e7d03587a4b5594e05b887e94bb0ce0e9d7578592b9fc9ee0f3fc`。
  范围限制：修改expression、拒绝取消保留、保存后关闭无重复确认；缺失败/修订冲突/正反例失效。

具体未覆盖：

- S3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“创建规则填identifier/双语名/来源/严重性/targetIRI”。
- S4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“编辑表达式及正反例”。
- S5 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“保存失败或revision冲突后重试”。
- E1 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“字段与枚举正确”。
- E2 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“表达式/例子变更同步失效旧测试”。
- E3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“失败保留草稿”。
- E4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“不能把注解当规则执行”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0191`；本矩阵未合并运行结果。

### FE-AC-20261205-0192 · 已保存规则正反例测试及四态

模块：规则与条款；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/governance/rules`（`governance-rules`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；已保存当前rule revision；支持与不支持执行项。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：打开已保存规则
4. S4：执行正/反例测试
5. S5：改例子或表达式再释放旧测试

预期：

1. E1：VIEWER可测已保存规则而无编辑权限
2. E2：报告绑定当前保存修订
3. E3：NOT_RUN真实且迟到结果作废

源码：[web/src/views/governance/rules/GovernanceRulesPage.vue](../../../web/src/views/governance/rules/GovernanceRulesPage.vue)（行547）。

契约文档：[docs/development/ontology-standard-mapping.md](../../../docs/development/ontology-standard-mapping.md)；[docs/adr/0005-ontology-modeling-proposals.md](../../../docs/adr/0005-ontology-modeling-proposals.md)。

已读测试映射：

- [e2e/governance-redesign.browser.ts](../../../e2e/governance-redesign.browser.ts) · `governance-redesign.browser.ts › VIEWER uses governance read paths and rule test only; API rejects other writes`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['VIEWER']；正文行135–204；SHA-256 `1f810948979e7d03587a4b5594e05b887e94bb0ce0e9d7578592b9fc9ee0f3fc`。
  范围限制：已保存规则test响应和NOT_RUN，禁其他写；缺修改后迟到结果/修订绑定。

具体未覆盖：

- S3 · ADMIN/EDITOR：已在VIEWER角色核对本项；仍缺ADMIN/EDITOR角色下“打开已保存规则”的完整断言。
- S4 · ADMIN/EDITOR：已在VIEWER角色核对本项；仍缺ADMIN/EDITOR角色下“执行正/反例测试”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“改例子或表达式再释放旧测试”。
- E1 · ADMIN/EDITOR：已在VIEWER角色核对本项；仍缺ADMIN/EDITOR角色下“VIEWER可测已保存规则而无编辑权限”的完整断言。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“报告绑定当前保存修订”。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“NOT_RUN真实且迟到结果作废”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS；规则测试权限不同于本体/图谱校验创建权限。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0192`；本矩阵未合并运行结果。

### FE-AC-20261205-0193 · 规则查询、版本、删除确认与引用保护

模块：规则与条款；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/governance/rules`（`governance-rules`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；多页规则且有引用；写角色可删。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：按q/source/page/size搜索
4. S4：查看规则当前修订
5. S5：写角色取消/确认删除并制造引用/冲突

预期：

1. E1：查询窗口真实
2. E2：原query保留
3. E3：VIEWER禁写
4. E4：引用/冲突删除失败可恢复

源码：[web/src/views/governance/rules/GovernanceRulesPage.vue](../../../web/src/views/governance/rules/GovernanceRulesPage.vue)（行389）；[web/src/views/governance/rules/GovernanceRulesPage.vue](../../../web/src/views/governance/rules/GovernanceRulesPage.vue)（行401）；[web/src/views/governance/rules/GovernanceRulesPage.vue](../../../web/src/views/governance/rules/GovernanceRulesPage.vue)（行569）。

契约文档：[docs/development/ontology-standard-mapping.md](../../../docs/development/ontology-standard-mapping.md)；[docs/adr/0005-ontology-modeling-proposals.md](../../../docs/adr/0005-ontology-modeling-proposals.md)。

已读测试映射：

- [e2e/governance-redesign.browser.ts](../../../e2e/governance-redesign.browser.ts) · `governance-redesign.browser.ts › VIEWER uses governance read paths and rule test only; API rejects other writes`；E2E / PARTIAL_ASSERTIONS；S[] / E[3] / 角色['VIEWER']；正文行135–204；SHA-256 `1f810948979e7d03587a4b5594e05b887e94bb0ce0e9d7578592b9fc9ee0f3fc`。
  范围限制：规则创建禁用/只读test可用；缺查询/版本/删除引用冲突。

具体未覆盖：

- S3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“按q/source/page/size搜索”。
- S4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“查看规则当前修订”。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“写角色取消/确认删除并制造引用/冲突”。
- E1 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“查询窗口真实”。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“原query保留”。
- E3 · ADMIN/EDITOR：已在VIEWER角色核对本项；仍缺ADMIN/EDITOR角色下“VIEWER禁写”的完整断言。
- E4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“引用/冲突删除失败可恢复”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0193`；本矩阵未合并运行结果。

### FE-AC-20261205-0194 · 管理员用户发放、字段校验与远端列表

模块：系统管理；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN。

入口：`/system/users`（`system-users`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；隔离账号；虚构唯一用户名/邮箱；禁止部署默认口令。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：搜索角色/status用户并切容量
4. S4：创建用户填密码/显示名/role/status
5. S5：非法/冲突失败后重试

预期：

1. E1：全局单角色枚举
2. E2：校验和唯一性
3. E3：失败保留且单次写
4. E4：当前用户信息/远端total准确

源码：[web/src/views/system/users/UsersPage.vue](../../../web/src/views/system/users/UsersPage.vue)（行282）；[web/src/views/system/users/UsersPage.vue](../../../web/src/views/system/users/UsersPage.vue)（行207）。

契约文档：[docs/adr/0002-account-auth.md](../../../docs/adr/0002-account-auth.md)；[docs/adr/0003-business-asset-audit.md](../../../docs/adr/0003-business-asset-audit.md)；[docs/operations/configuration.md](../../../docs/operations/configuration.md)。

已读测试映射：

- [e2e/design-system-c4-account.spec.ts](../../../e2e/design-system-c4-account.spec.ts) · `design-system-c4-account.spec.ts › users: remote search and pages, validated create, failure retention, role/status and Esc focus`；E2E / PARTIAL_ASSERTIONS；S[] / E[3] / 角色['ADMIN']；正文行155–244；SHA-256 `8c7088c3e7af9421060fde07e208a5c9868981a8223c733d1fcfe39cb6d5aced`。
  局部已验：S4创建账号/邮箱/密码；未填写显示名与role/status组合；S5非法必填与503重试；未测唯一性冲突；E2仅非法零请求；缺唯一性。
  范围限制：搜索只q和20/1分页；缺role/status筛选、容量、唯一性冲突、当前用户及total断言。

具体未覆盖：

- S3 · ADMIN：待补的具体行为/结果：以ADMIN身份完成并断言“搜索角色/status用户并切容量”。
- S4 · ADMIN：待补的具体行为/结果：以ADMIN身份完成并断言“创建用户填密码/显示名/role/status”。 本项仅已验证这些片段：S4创建账号/邮箱/密码；未填写显示名与role/status组合。
- S5 · ADMIN：待补的具体行为/结果：以ADMIN身份完成并断言“非法/冲突失败后重试”。 本项仅已验证这些片段：S5非法必填与503重试；未测唯一性冲突。
- E1 · ADMIN：待补的具体行为/结果：以ADMIN身份完成并断言“全局单角色枚举”。
- E2 · ADMIN：待补的具体行为/结果：以ADMIN身份完成并断言“校验和唯一性”。 本项仅已验证这些片段：E2仅非法零请求；缺唯一性。
- E4 · ADMIN：待补的具体行为/结果：以ADMIN身份完成并断言“当前用户信息/远端total准确”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0194`；本矩阵未合并运行结果。

### FE-AC-20261205-0195 · 用户角色/状态修改与自降级、自禁用保护

模块：系统管理；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN。

入口：`/system/users`（`system-users`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；本人及其他账号；其中一个在线。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：编辑其他用户role/status
4. S4：尝试修改本人为非ADMIN或禁用
5. S5：禁用另一账号后访问其会话

预期：

1. E1：本人危险操作受UI与API阻止
2. E2：他人更新成功
3. E3：禁用吊销其凭据
4. E4：失败保留编辑器而非关闭

源码：[web/src/views/system/users/UsersPage.vue](../../../web/src/views/system/users/UsersPage.vue)（行309）。

契约文档：[docs/adr/0002-account-auth.md](../../../docs/adr/0002-account-auth.md)；[docs/adr/0003-business-asset-audit.md](../../../docs/adr/0003-business-asset-audit.md)；[docs/operations/configuration.md](../../../docs/operations/configuration.md)。

已读测试映射：

- [e2e/design-system-c4-account.spec.ts](../../../e2e/design-system-c4-account.spec.ts) · `design-system-c4-account.spec.ts › users: remote search and pages, validated create, failure retention, role/status and Esc focus`；E2E / PARTIAL_ASSERTIONS；S[3] / E[2] / 角色['ADMIN']；正文行155–244；SHA-256 `8c7088c3e7af9421060fde07e208a5c9868981a8223c733d1fcfe39cb6d5aced`。
  范围限制：缺自降级/自禁用UI和API保护、禁用后会话吊销及编辑失败保留。

具体未覆盖：

- S4 · ADMIN：待补的具体行为/结果：以ADMIN身份完成并断言“尝试修改本人为非ADMIN或禁用”。
- S5 · ADMIN：待补的具体行为/结果：以ADMIN身份完成并断言“禁用另一账号后访问其会话”。
- E1 · ADMIN：待补的具体行为/结果：以ADMIN身份完成并断言“本人危险操作受UI与API阻止”。
- E3 · ADMIN：待补的具体行为/结果：以ADMIN身份完成并断言“禁用吊销其凭据”。
- E4 · ADMIN：待补的具体行为/结果：以ADMIN身份完成并断言“失败保留编辑器而非关闭”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS；最后管理员移交需另一ADMIN，不能由本人绕过保护。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0195`；本矩阵未合并运行结果。

### FE-AC-20261205-0196 · 管理员重置链接签发、复制及一次性消费

模块：系统管理；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN。

入口：`/system/users`（`system-users`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；非本人隔离用户；Clipboard成功/失败；一次性token。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：为目标用户签发重置链接
4. S4：复制并打开
5. S5：重置一次后再用旧链接

预期：

1. E1：签发范围与目标准确
2. E2：不能本人走管理员重置
3. E3：复制结果真实
4. E4：token只一次，凭据吊销与审计一致

源码：[web/src/views/system/users/UsersPage.vue](../../../web/src/views/system/users/UsersPage.vue)（行348）；[web/src/views/system/users/UsersPage.vue](../../../web/src/views/system/users/UsersPage.vue)（行375）。

契约文档：[docs/adr/0002-account-auth.md](../../../docs/adr/0002-account-auth.md)；[docs/adr/0003-business-asset-audit.md](../../../docs/adr/0003-business-asset-audit.md)；[docs/operations/configuration.md](../../../docs/operations/configuration.md)。

已读测试映射：

- [e2e/account-admin-ui.spec.ts](../../../e2e/account-admin-ui.spec.ts) · `account-admin-ui.spec.ts › account profile, admin user lifecycle, reset link and password change`；E2E / PARTIAL_ASSERTIONS；S[] / E[1] / 角色['ADMIN']；正文行36–123；SHA-256 `e1a30356d7d2e7269914a29b044eb5de91ec5e94301c403c67b786b87b599912`。
  局部已验：S3创建对象发放resetUrl；S4仅打开；S5仅首次成功。
  范围限制：缺本人禁签、clipboard真实复制、二次消费、凭据吊销与审计；测试读取URL再打开，未点击复制。

具体未覆盖：

- S3 · ADMIN：待补的具体行为/结果：以ADMIN身份完成并断言“为目标用户签发重置链接”。 本项仅已验证这些片段：S3创建对象发放resetUrl；S4仅打开；S5仅首次成功。
- S4 · ADMIN：待补的具体行为/结果：以ADMIN身份完成并断言“复制并打开”。 本项仅已验证这些片段：S3创建对象发放resetUrl；S4仅打开；S5仅首次成功。
- S5 · ADMIN：待补的具体行为/结果：以ADMIN身份完成并断言“重置一次后再用旧链接”。 本项仅已验证这些片段：S3创建对象发放resetUrl；S4仅打开；S5仅首次成功。
- E2 · ADMIN：待补的具体行为/结果：以ADMIN身份完成并断言“不能本人走管理员重置”。
- E3 · ADMIN：待补的具体行为/结果：以ADMIN身份完成并断言“复制结果真实”。
- E4 · ADMIN：待补的具体行为/结果：以ADMIN身份完成并断言“token只一次，凭据吊销与审计一致”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS；没有邮件投递；不能记录真实token/密码于交付文档。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0196`；本矩阵未合并运行结果。

### FE-AC-20261205-0197 · 固定三角色能力矩阵与成员数量

模块：系统管理；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN。

入口：`/system/roles`（`system-roles`）；实现：`IMPLEMENTED`；断言：`NO_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；ADMIN/EDITOR/VIEWER各账号。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：读角色矩阵及member_count
4. S4：点击用户管理
5. S5：尝试新增角色/权限点入口

预期：

1. E1：仅固定3角色只读能力对照
2. E2：数量真实
3. E3：没有动态角色编辑、多角色或权限点管理

源码：[web/src/views/system/roles/RolesPage.vue](../../../web/src/views/system/roles/RolesPage.vue)（行60）；[web/src/views/system/roles/RolesPage.vue](../../../web/src/views/system/roles/RolesPage.vue)（行24）。

契约文档：[docs/adr/0002-account-auth.md](../../../docs/adr/0002-account-auth.md)；[docs/adr/0003-business-asset-audit.md](../../../docs/adr/0003-business-asset-audit.md)；[docs/operations/configuration.md](../../../docs/operations/configuration.md)。

已读测试映射：

- 无足够断言；已审阅，不等于未处理。

具体未覆盖：

- S3 · ADMIN：待补的具体行为/结果：以ADMIN身份完成并断言“读角色矩阵及member_count”。
- S4 · ADMIN：待补的具体行为/结果：以ADMIN身份完成并断言“点击用户管理”。
- S5 · ADMIN：待补的具体行为/结果：以ADMIN身份完成并断言“尝试新增角色/权限点入口”。
- E1 · ADMIN：待补的具体行为/结果：以ADMIN身份完成并断言“仅固定3角色只读能力对照”。
- E2 · ADMIN：待补的具体行为/结果：以ADMIN身份完成并断言“数量真实”。
- E3 · ADMIN：待补的具体行为/结果：以ADMIN身份完成并断言“没有动态角色编辑、多角色或权限点管理”。

缺口结论：固定基线RolesPage读取/roles并展示code/member_count，只有用户管理/刷新动作。已读现有页面状态与权限用例仅覆盖标题、loading/错误、VIEWER拒绝；未断言精确三角色能力值/member_count和点击用户管理，无动态编辑入口也未作负向断言。

限制：本执行者未运行E2E/业务单测；候选不等于PASS；固定三角色已实现，细粒度角色/权限点编辑未实现。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0197`；本矩阵未合并运行结果。

### FE-AC-20261205-0198 · 账号审计搜索与业务资产审计独立页签

模块：系统管理；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN。

入口：`/system/audit-logs`（`system-audit-logs`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；存在账号登录/改密等及资源写审计。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：切账号/资产审计
4. S4：按操作者/动作/对象/结果与时间范围搜索
5. S5：切页/容量和重试

预期：

1. E1：两审计范围分开
2. E2：远端total、UTC范围、失败反馈真实
3. E3：不泄露输入材料/秘密

源码：[web/src/views/system/audit-logs/AuditLogsPage.vue](../../../web/src/views/system/audit-logs/AuditLogsPage.vue)（行173）；[web/src/views/system/audit-logs/AuditLogsPage.vue](../../../web/src/views/system/audit-logs/AuditLogsPage.vue)（行185）；[web/src/views/system/audit-logs/components/AssetAuditLogs.vue](../../../web/src/views/system/audit-logs/components/AssetAuditLogs.vue)（行1）。

契约文档：[docs/adr/0002-account-auth.md](../../../docs/adr/0002-account-auth.md)；[docs/adr/0003-business-asset-audit.md](../../../docs/adr/0003-business-asset-audit.md)；[docs/operations/configuration.md](../../../docs/operations/configuration.md)。

已读测试映射：

- [e2e/asset-audit.spec.ts](../../../e2e/asset-audit.spec.ts) · `asset-audit.spec.ts › admin searches retained asset versions and safely retries failed reads`；E2E / PARTIAL_ASSERTIONS；S[] / E[] / 角色['ADMIN']；正文行6–60；SHA-256 `812a4de5442bea44694846ac072eec24164b4e97c0449118ab03eeb9f27d7ba1`。
  范围限制：资产correlation/total1/503重试/无正文；缺账号页签、UTC/容量及全部秘密过滤。

具体未覆盖：

- S3 · ADMIN：待补的具体行为/结果：以ADMIN身份完成并断言“切账号/资产审计”。
- S4 · ADMIN：待补的具体行为/结果：以ADMIN身份完成并断言“按操作者/动作/对象/结果与时间范围搜索”。
- S5 · ADMIN：待补的具体行为/结果：以ADMIN身份完成并断言“切页/容量和重试”。
- E1 · ADMIN：待补的具体行为/结果：以ADMIN身份完成并断言“两审计范围分开”。
- E2 · ADMIN：待补的具体行为/结果：以ADMIN身份完成并断言“远端total、UTC范围、失败反馈真实”。
- E3 · ADMIN：待补的具体行为/结果：以ADMIN身份完成并断言“不泄露输入材料/秘密”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0198`；本矩阵未合并运行结果。

### FE-AC-20261205-0199 · 资产before/after版本、错误码、关联ID与当前对象跳转

模块：系统管理；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN。

入口：`/system/audit-logs`（`system-audit-logs`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；支持对象与已删除对象审计；有失败记录。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：查看before/after版本及error/correlation
4. S4：点击支持对象当前入口
5. S5：对已删除/不支持对象观察

预期：

1. E1：历史审计保留
2. E2：跳转只当前合法对象，明确不是历史版回放
3. E3：已删除不伪造
4. E4：NAMESPACE枚举不改名

源码：[web/src/views/system/audit-logs/AuditLogsPage.vue](../../../web/src/views/system/audit-logs/AuditLogsPage.vue)（行1）；[web/src/views/system/audit-logs/components/AssetAuditLogs.vue](../../../web/src/views/system/audit-logs/components/AssetAuditLogs.vue)（行1）；[web/src/views/system/audit-logs/auditObjectTarget.ts](../../../web/src/views/system/audit-logs/auditObjectTarget.ts)（行1）。

契约文档：[docs/adr/0002-account-auth.md](../../../docs/adr/0002-account-auth.md)；[docs/adr/0003-business-asset-audit.md](../../../docs/adr/0003-business-asset-audit.md)；[docs/operations/configuration.md](../../../docs/operations/configuration.md)。

已读测试映射：

- [e2e/design-system-c4-account.spec.ts](../../../e2e/design-system-c4-account.spec.ts) · `design-system-c4-account.spec.ts › asset audit: namespace enum stays NAMESPACE and filters reach the remote API`；E2E / PARTIAL_ASSERTIONS；S[] / E[4] / 角色['ADMIN']；正文行301–313；SHA-256 `8c7088c3e7af9421060fde07e208a5c9868981a8223c733d1fcfe39cb6d5aced`。
  范围限制：只NAMESPACE枚举，缺历史详情及对象跳转。

具体未覆盖：

- S3 · ADMIN：待补的具体行为/结果：以ADMIN身份完成并断言“查看before/after版本及error/correlation”。
- S4 · ADMIN：待补的具体行为/结果：以ADMIN身份完成并断言“点击支持对象当前入口”。
- S5 · ADMIN：待补的具体行为/结果：以ADMIN身份完成并断言“对已删除/不支持对象观察”。
- E1 · ADMIN：待补的具体行为/结果：以ADMIN身份完成并断言“历史审计保留”。
- E2 · ADMIN：待补的具体行为/结果：以ADMIN身份完成并断言“跳转只当前合法对象，明确不是历史版回放”。
- E3 · ADMIN：待补的具体行为/结果：以ADMIN身份完成并断言“已删除不伪造”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0199`；本矩阵未合并运行结果。

### FE-AC-20261205-0200 · CHAT/EMBEDDING模型配置CRUD与密钥只写

模块：系统管理；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN。

入口：`/system/ai-models`（`system-ai-models`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；虚构本地模型URL；无真实外部密钥。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：创建配置填capability/baseURL/model/version/timeout/key
4. S4：编辑同origin且留空key
5. S5：明确替换/清除key后保存或删

预期：

1. E1：验证URL/timeout
2. E2：capability不可改
3. E3：秘密只表示存在，空值保留，换origin需显式处理
4. E4：保存/删除不调用模型

源码：[web/src/views/system/ai-models/AiModelsPage.vue](../../../web/src/views/system/ai-models/AiModelsPage.vue)（行471）；[web/src/views/system/ai-models/AiModelsPage.vue](../../../web/src/views/system/ai-models/AiModelsPage.vue)（行576）。

契约文档：[docs/adr/0002-account-auth.md](../../../docs/adr/0002-account-auth.md)；[docs/adr/0003-business-asset-audit.md](../../../docs/adr/0003-business-asset-audit.md)；[docs/operations/configuration.md](../../../docs/operations/configuration.md)。

已读测试映射：

- [e2e/ai-models.spec.ts](../../../e2e/ai-models.spec.ts) · `ai-models.spec.ts › ADMIN manages model CRUD, write-only keys and both defaults without model requests`；E2E / PARTIAL_ASSERTIONS；S[4, 5] / E[3, 4] / 角色['ADMIN']；正文行172–374；SHA-256 `86a70223e5e260b5a0ed14753453627d7e1489c7869f71e9931b1c06c0e52274`。
  局部已验：S3创建CHAT及EMBEDDING均核对has_key=true并验证秘密不回传，版本/timeout在随后编辑填写。
  范围限制：已补读createModel/saveModel helper：两capability、URL/model/非空key创建与版本/timeout编辑。仍缺创建时显式version/timeout组合、capability编辑禁止的直接断言。
- [web/src/views/system/ai-models/**tests**/c4-models.test.mjs](../../../web/src/views/system/ai-models/__tests__/c4-models.test.mjs) · `model real form rejects invalid URL and timeout, then preserves failed draft and boolean payload`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[] / E[1] / 角色['ADMIN']；正文行53–97；SHA-256 `ffb1af4446d53ca959783399761693e4852a99479cc63533249fa192f83098bb`。
  局部已验：S3填写name/baseURL/model/version/timeout，但apiKey为空；CHAT/EMBEDDING切换由E2E覆盖。
  范围限制：ADMIN真实渲染表单：带凭据URL和空timeout零写；有效输入失败保留，false/无key负载与成功关闭。创建流程没有非空key；capability不可编辑未断言。

具体未覆盖：

- S3 · ADMIN：待补的具体行为/结果：以ADMIN身份完成并断言“创建配置填capability/baseURL/model/version/timeout/key”。 本项仅已验证这些片段：S3创建CHAT及EMBEDDING均核对has_key=true并验证秘密不回传，版本/timeout在随后编辑填写；S3填写name/baseURL/model/version/timeout，但apiKey为空；CHAT/EMBEDDING切换由E2E覆盖。
- E2 · ADMIN：待补的具体行为/结果：以ADMIN身份完成并断言“capability不可改”。 本项仅已验证这些片段：S3填写name/baseURL/model/version/timeout，但apiKey为空；CHAT/EMBEDDING切换由E2E覆盖。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0200`；本矩阵未合并运行结果。

### FE-AC-20261205-0201 · 模型启停、默认CHAT/EMBEDDING及条件限制

模块：系统管理；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN。

入口：`/system/ai-models`（`system-ai-models`）；实现：`IMPLEMENTED`；断言：`ASSERTION_VERIFIED`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；同capability多个模型；enabled/disabled且key存在/缺失。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：设置两capability默认
4. S4：禁用当前默认并确认
5. S5：清除默认及尝试不可用配置

预期：

1. E1：两个默认独立
2. E2：不合格配置拒绝
3. E3：禁用/删除默认清理默认
4. E4：操作不调用模型

源码：[web/src/views/system/ai-models/AiModelsPage.vue](../../../web/src/views/system/ai-models/AiModelsPage.vue)（行556）；[web/src/views/system/ai-models/AiModelsPage.vue](../../../web/src/views/system/ai-models/AiModelsPage.vue)（行564）；[web/src/views/system/ai-models/AiModelsPage.vue](../../../web/src/views/system/ai-models/AiModelsPage.vue)（行570）。

契约文档：[docs/adr/0002-account-auth.md](../../../docs/adr/0002-account-auth.md)；[docs/adr/0003-business-asset-audit.md](../../../docs/adr/0003-business-asset-audit.md)；[docs/operations/configuration.md](../../../docs/operations/configuration.md)。

已读测试映射：

- [e2e/ai-models.spec.ts](../../../e2e/ai-models.spec.ts) · `ai-models.spec.ts › ADMIN manages model CRUD, write-only keys and both defaults without model requests`；E2E / ASSERTION_VERIFIED；S[3, 4, 5] / E[1, 2, 3, 4] / 角色['ADMIN']；正文行172–374；SHA-256 `86a70223e5e260b5a0ed14753453627d7e1489c7869f71e9931b1c06c0e52274`。
  范围限制：全部本场景业务步骤和预期在正文有UI/响应/默认项/零模型调用断言。

具体未覆盖：

- 必需断言与角色已完整映射，待合并实际执行证据。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0201`；本矩阵未合并运行结果。

### FE-AC-20261205-0202 · 模型筛选、false/null值、冲突与权限拒绝

模块：系统管理；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/system/ai-models`（`system-ai-models`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；管理员多页模型；非ADMIN直接URL/API。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：ADMIN按q/capability/enabled/sort搜索
4. S4：编辑失败保留与重试
5. S5：EDITOR/VIEWER直访或直接写API

预期：

1. E1：false/true/null类型准确
2. E2：旧读不污染
3. E3：非ADMIN路由/全部管理API拒绝
4. E4：隐藏按钮不是授权证明

源码：[web/src/views/system/ai-models/AiModelsPage.vue](../../../web/src/views/system/ai-models/AiModelsPage.vue)（行336）；[web/src/views/system/ai-models/AiModelsPage.vue](../../../web/src/views/system/ai-models/AiModelsPage.vue)（行320）；[web/src/views/system/ai-models/AiModelsPage.vue](../../../web/src/views/system/ai-models/AiModelsPage.vue)（行391）。

契约文档：[docs/adr/0002-account-auth.md](../../../docs/adr/0002-account-auth.md)；[docs/adr/0003-business-asset-audit.md](../../../docs/adr/0003-business-asset-audit.md)；[docs/operations/configuration.md](../../../docs/operations/configuration.md)。

已读测试映射：

- [e2e/ai-models.spec.ts](../../../e2e/ai-models.spec.ts) · `ai-models.spec.ts › real VIEWER cannot access model management › route and every management API reject VIEWER credentials`；E2E / PARTIAL_ASSERTIONS；S[] / E[] / 角色['VIEWER']；正文行378–463；SHA-256 `86a70223e5e260b5a0ed14753453627d7e1489c7869f71e9931b1c06c0e52274`。
  局部已验：S5/E3只VIEWER分支完整；EDITOR仍缺；E4用API403而非仅隐藏按钮证明VIEWER授权。
  范围限制：VIEWER身份经auth/me验证，路由拒绝且所有列举管理API为403；EDITOR尚未覆盖。
- [e2e/design-system-c4-account.spec.ts](../../../e2e/design-system-c4-account.spec.ts) · `design-system-c4-account.spec.ts › models: boolean filter contract, failed form, numeric/false payload and bounded drawer`；E2E / PARTIAL_ASSERTIONS；S[] / E[] / 角色['ADMIN']；正文行246–280；SHA-256 `8c7088c3e7af9421060fde07e208a5c9868981a8223c733d1fcfe39cb6d5aced`。
  局部已验：E1明确false与数字30；未覆盖true/null；S4为创建失败，非编辑冲突。
  范围限制：仅enabled=false、创建失败保留、false/30/has_key=false响应；缺null、排序、迟到旧读与EDITOR拒绝。
- [e2e/ai-models.spec.ts](../../../e2e/ai-models.spec.ts) · `ai-models.spec.ts › ADMIN manages model CRUD, write-only keys and both defaults without model requests`；E2E / PARTIAL_ASSERTIONS；S[4] / E[] / 角色['ADMIN']；正文行172–374；SHA-256 `86a70223e5e260b5a0ed14753453627d7e1489c7869f71e9931b1c06c0e52274`。
  局部已验：S3仅q；E1false与api_key=null已覆盖，非全类型组合。
  范围限制：已读409不覆盖持久值、保留输入及重载成功；缺全筛选组合、旧读竞态及EDITOR。

具体未覆盖：

- S3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“ADMIN按q/capability/enabled/sort搜索”。 本项仅已验证这些片段：S3仅q；E1false与api_key=null已覆盖，非全类型组合。
- S4 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“编辑失败保留与重试”的完整断言。 本项仅已验证这些片段：S4为创建失败，非编辑冲突。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“EDITOR/VIEWER直访或直接写API”。 本项仅已验证这些片段：S5/E3只VIEWER分支完整；EDITOR仍缺。
- E1 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“false/true/null类型准确”。 本项仅已验证这些片段：E1明确false与数字30；未覆盖true/null；S3仅q；E1false与api_key=null已覆盖，非全类型组合。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“旧读不污染”。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“非ADMIN路由/全部管理API拒绝”。 本项仅已验证这些片段：S5/E3只VIEWER分支完整；EDITOR仍缺。
- E4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“隐藏按钮不是授权证明”。 本项仅已验证这些片段：E4用API403而非仅隐藏按钮证明VIEWER授权。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0202`；本矩阵未合并运行结果。

### FE-AC-20261205-0203 · 布局专项：type_grid（类型分组网格）

模块：图谱与证据；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/graph`（`graph-browse`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；固定图含孤点、平行/反向/自环及足够语义字段；type_grid所需绑定已明确。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：选择该布局并检查实际renderer
4. S4：通过鼠标/键盘选实例或图中业务事实
5. S5：平移/缩放及切图后核对身份与提示

预期：

1. E1：注册的布局能解析
2. E2：布局专用前提/提示真实
3. E3：实例命中保持原IRI，聚合/类型区块不能伪装单条事实
4. E4：视口可达

源码：[web/src/views/graph/browse/GraphBrowsePage.vue](../../../web/src/views/graph/browse/GraphBrowsePage.vue)（行418）；[web/src/views/graph/browse/components/layouts/network.ts](../../../web/src/views/graph/browse/components/layouts/network.ts)（行1）；[web/src/views/graph/browse/components/layouts/index.ts](../../../web/src/views/graph/browse/components/layouts/index.ts)（行1）。

契约文档：[docs/adr/0004-frozen-restore-and-fusion.md](../../../docs/adr/0004-frozen-restore-and-fusion.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [e2e/design-system-graph.spec.ts](../../../e2e/design-system-graph.spec.ts) · `design-system-graph.spec.ts › type_grid: formal renderer wheel, anchored zoom, keyboard and business identity`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1, 4] / 角色['EDITOR']；正文行460–621；SHA-256 `69931a72c24108d147e1734b627b35adc92d24e10b52693dd1bcc0253a742d8f`。
  范围限制：已读同一参数化正文及24值列表/角色夹具；受控HTTP、真实renderer和鼠标/键盘。缺专用前提/错误提示、切图身份及ADMIN/VIEWER。geo未选中节点，仅无边断言。

具体未覆盖：

- S3 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“选择该布局并检查实际renderer”的完整断言。
- S4 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“通过鼠标/键盘选实例或图中业务事实”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“平移/缩放及切图后核对身份与提示”。
- E1 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“注册的布局能解析”的完整断言。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“布局专用前提/提示真实”。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“实例命中保持原IRI，聚合/类型区块不能伪装单条事实”。
- E4 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“视口可达”的完整断言。

限制：本执行者未运行E2E/业务单测；候选不等于PASS；单个布局测试不外推其他23种；树/时间/度量/地理布局需独立语义绑定；分区/聚合展示按自身范围验收。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0203`；本矩阵未合并运行结果。

### FE-AC-20261205-0204 · 布局专项：ring（邻域环形）

模块：图谱与证据；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/graph`（`graph-browse`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；固定图含孤点、平行/反向/自环及足够语义字段；ring所需绑定已明确。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：选择该布局并检查实际renderer
4. S4：通过鼠标/键盘选实例或图中业务事实
5. S5：平移/缩放及切图后核对身份与提示

预期：

1. E1：注册的布局能解析
2. E2：布局专用前提/提示真实
3. E3：实例命中保持原IRI，聚合/类型区块不能伪装单条事实
4. E4：视口可达

源码：[web/src/views/graph/browse/GraphBrowsePage.vue](../../../web/src/views/graph/browse/GraphBrowsePage.vue)（行418）；[web/src/views/graph/browse/components/layouts/network.ts](../../../web/src/views/graph/browse/components/layouts/network.ts)（行1）；[web/src/views/graph/browse/components/layouts/index.ts](../../../web/src/views/graph/browse/components/layouts/index.ts)（行1）。

契约文档：[docs/adr/0004-frozen-restore-and-fusion.md](../../../docs/adr/0004-frozen-restore-and-fusion.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [e2e/design-system-graph.spec.ts](../../../e2e/design-system-graph.spec.ts) · `design-system-graph.spec.ts › ring: formal renderer wheel, anchored zoom, keyboard and business identity`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1, 4] / 角色['EDITOR']；正文行460–621；SHA-256 `69931a72c24108d147e1734b627b35adc92d24e10b52693dd1bcc0253a742d8f`。
  范围限制：已读同一参数化正文及24值列表/角色夹具；受控HTTP、真实renderer和鼠标/键盘。缺专用前提/错误提示、切图身份及ADMIN/VIEWER。geo未选中节点，仅无边断言。

具体未覆盖：

- S3 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“选择该布局并检查实际renderer”的完整断言。
- S4 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“通过鼠标/键盘选实例或图中业务事实”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“平移/缩放及切图后核对身份与提示”。
- E1 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“注册的布局能解析”的完整断言。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“布局专用前提/提示真实”。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“实例命中保持原IRI，聚合/类型区块不能伪装单条事实”。
- E4 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“视口可达”的完整断言。

限制：本执行者未运行E2E/业务单测；候选不等于PASS；单个布局测试不外推其他23种；树/时间/度量/地理布局需独立语义绑定；分区/聚合展示按自身范围验收。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0204`；本矩阵未合并运行结果。

### FE-AC-20261205-0205 · 布局专项：force（力导向）

模块：图谱与证据；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/graph`（`graph-browse`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；固定图含孤点、平行/反向/自环及足够语义字段；force所需绑定已明确。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：选择该布局并检查实际renderer
4. S4：通过鼠标/键盘选实例或图中业务事实
5. S5：平移/缩放及切图后核对身份与提示

预期：

1. E1：注册的布局能解析
2. E2：布局专用前提/提示真实
3. E3：实例命中保持原IRI，聚合/类型区块不能伪装单条事实
4. E4：视口可达

源码：[web/src/views/graph/browse/GraphBrowsePage.vue](../../../web/src/views/graph/browse/GraphBrowsePage.vue)（行418）；[web/src/views/graph/browse/components/layouts/network.ts](../../../web/src/views/graph/browse/components/layouts/network.ts)（行1）；[web/src/views/graph/browse/components/layouts/index.ts](../../../web/src/views/graph/browse/components/layouts/index.ts)（行1）。

契约文档：[docs/adr/0004-frozen-restore-and-fusion.md](../../../docs/adr/0004-frozen-restore-and-fusion.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [e2e/design-system-graph.spec.ts](../../../e2e/design-system-graph.spec.ts) · `design-system-graph.spec.ts › force: formal renderer wheel, anchored zoom, keyboard and business identity`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1, 4] / 角色['EDITOR']；正文行460–621；SHA-256 `69931a72c24108d147e1734b627b35adc92d24e10b52693dd1bcc0253a742d8f`。
  范围限制：已读同一参数化正文及24值列表/角色夹具；受控HTTP、真实renderer和鼠标/键盘。缺专用前提/错误提示、切图身份及ADMIN/VIEWER。geo未选中节点，仅无边断言。

具体未覆盖：

- S3 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“选择该布局并检查实际renderer”的完整断言。
- S4 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“通过鼠标/键盘选实例或图中业务事实”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“平移/缩放及切图后核对身份与提示”。
- E1 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“注册的布局能解析”的完整断言。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“布局专用前提/提示真实”。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“实例命中保持原IRI，聚合/类型区块不能伪装单条事实”。
- E4 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“视口可达”的完整断言。

限制：本执行者未运行E2E/业务单测；候选不等于PASS；单个布局测试不外推其他23种；树/时间/度量/地理布局需独立语义绑定；分区/聚合展示按自身范围验收。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0205`；本矩阵未合并运行结果。

### FE-AC-20261205-0206 · 布局专项：org_tree（组织树）

模块：图谱与证据；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/graph`（`graph-browse`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；固定图含孤点、平行/反向/自环及足够语义字段；org_tree所需绑定已明确。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：选择该布局并检查实际renderer
4. S4：通过鼠标/键盘选实例或图中业务事实
5. S5：平移/缩放及切图后核对身份与提示

预期：

1. E1：注册的布局能解析
2. E2：布局专用前提/提示真实
3. E3：实例命中保持原IRI，聚合/类型区块不能伪装单条事实
4. E4：视口可达

源码：[web/src/views/graph/browse/GraphBrowsePage.vue](../../../web/src/views/graph/browse/GraphBrowsePage.vue)（行418）；[web/src/views/graph/browse/components/layouts/trees.ts](../../../web/src/views/graph/browse/components/layouts/trees.ts)（行1）；[web/src/views/graph/browse/components/layouts/index.ts](../../../web/src/views/graph/browse/components/layouts/index.ts)（行1）。

契约文档：[docs/adr/0004-frozen-restore-and-fusion.md](../../../docs/adr/0004-frozen-restore-and-fusion.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [e2e/design-system-graph.spec.ts](../../../e2e/design-system-graph.spec.ts) · `design-system-graph.spec.ts › org_tree: formal renderer wheel, anchored zoom, keyboard and business identity`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1, 4] / 角色['EDITOR']；正文行460–621；SHA-256 `69931a72c24108d147e1734b627b35adc92d24e10b52693dd1bcc0253a742d8f`。
  范围限制：已读同一参数化正文及24值列表/角色夹具；受控HTTP、真实renderer和鼠标/键盘。缺专用前提/错误提示、切图身份及ADMIN/VIEWER。geo未选中节点，仅无边断言。

具体未覆盖：

- S3 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“选择该布局并检查实际renderer”的完整断言。
- S4 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“通过鼠标/键盘选实例或图中业务事实”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“平移/缩放及切图后核对身份与提示”。
- E1 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“注册的布局能解析”的完整断言。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“布局专用前提/提示真实”。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“实例命中保持原IRI，聚合/类型区块不能伪装单条事实”。
- E4 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“视口可达”的完整断言。

限制：本执行者未运行E2E/业务单测；候选不等于PASS；单个布局测试不外推其他23种；树/时间/度量/地理布局需独立语义绑定；分区/聚合展示按自身范围验收。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0206`；本矩阵未合并运行结果。

### FE-AC-20261205-0207 · 布局专项：indent_tree（缩进树）

模块：图谱与证据；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/graph`（`graph-browse`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；固定图含孤点、平行/反向/自环及足够语义字段；indent_tree所需绑定已明确。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：选择该布局并检查实际renderer
4. S4：通过鼠标/键盘选实例或图中业务事实
5. S5：平移/缩放及切图后核对身份与提示

预期：

1. E1：注册的布局能解析
2. E2：布局专用前提/提示真实
3. E3：实例命中保持原IRI，聚合/类型区块不能伪装单条事实
4. E4：视口可达

源码：[web/src/views/graph/browse/GraphBrowsePage.vue](../../../web/src/views/graph/browse/GraphBrowsePage.vue)（行418）；[web/src/views/graph/browse/components/layouts/trees.ts](../../../web/src/views/graph/browse/components/layouts/trees.ts)（行1）；[web/src/views/graph/browse/components/layouts/index.ts](../../../web/src/views/graph/browse/components/layouts/index.ts)（行1）。

契约文档：[docs/adr/0004-frozen-restore-and-fusion.md](../../../docs/adr/0004-frozen-restore-and-fusion.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [e2e/design-system-graph.spec.ts](../../../e2e/design-system-graph.spec.ts) · `design-system-graph.spec.ts › indent_tree: formal renderer wheel, anchored zoom, keyboard and business identity`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1, 4] / 角色['EDITOR']；正文行460–621；SHA-256 `69931a72c24108d147e1734b627b35adc92d24e10b52693dd1bcc0253a742d8f`。
  范围限制：已读同一参数化正文及24值列表/角色夹具；受控HTTP、真实renderer和鼠标/键盘。缺专用前提/错误提示、切图身份及ADMIN/VIEWER。geo未选中节点，仅无边断言。

具体未覆盖：

- S3 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“选择该布局并检查实际renderer”的完整断言。
- S4 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“通过鼠标/键盘选实例或图中业务事实”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“平移/缩放及切图后核对身份与提示”。
- E1 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“注册的布局能解析”的完整断言。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“布局专用前提/提示真实”。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“实例命中保持原IRI，聚合/类型区块不能伪装单条事实”。
- E4 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“视口可达”的完整断言。

限制：本执行者未运行E2E/业务单测；候选不等于PASS；单个布局测试不外推其他23种；树/时间/度量/地理布局需独立语义绑定；分区/聚合展示按自身范围验收。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0207`；本矩阵未合并运行结果。

### FE-AC-20261205-0208 · 布局专项：equity_tree（股权树）

模块：图谱与证据；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/graph`（`graph-browse`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；固定图含孤点、平行/反向/自环及足够语义字段；equity_tree所需绑定已明确。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：选择该布局并检查实际renderer
4. S4：通过鼠标/键盘选实例或图中业务事实
5. S5：平移/缩放及切图后核对身份与提示

预期：

1. E1：注册的布局能解析
2. E2：布局专用前提/提示真实
3. E3：实例命中保持原IRI，聚合/类型区块不能伪装单条事实
4. E4：视口可达

源码：[web/src/views/graph/browse/GraphBrowsePage.vue](../../../web/src/views/graph/browse/GraphBrowsePage.vue)（行418）；[web/src/views/graph/browse/components/layouts/layered.ts](../../../web/src/views/graph/browse/components/layouts/layered.ts)（行1）；[web/src/views/graph/browse/components/layouts/index.ts](../../../web/src/views/graph/browse/components/layouts/index.ts)（行1）。

契约文档：[docs/adr/0004-frozen-restore-and-fusion.md](../../../docs/adr/0004-frozen-restore-and-fusion.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [e2e/design-system-graph.spec.ts](../../../e2e/design-system-graph.spec.ts) · `design-system-graph.spec.ts › equity_tree: formal renderer wheel, anchored zoom, keyboard and business identity`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1, 4] / 角色['EDITOR']；正文行460–621；SHA-256 `69931a72c24108d147e1734b627b35adc92d24e10b52693dd1bcc0253a742d8f`。
  范围限制：已读同一参数化正文及24值列表/角色夹具；受控HTTP、真实renderer和鼠标/键盘。缺专用前提/错误提示、切图身份及ADMIN/VIEWER。geo未选中节点，仅无边断言。

具体未覆盖：

- S3 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“选择该布局并检查实际renderer”的完整断言。
- S4 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“通过鼠标/键盘选实例或图中业务事实”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“平移/缩放及切图后核对身份与提示”。
- E1 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“注册的布局能解析”的完整断言。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“布局专用前提/提示真实”。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“实例命中保持原IRI，聚合/类型区块不能伪装单条事实”。
- E4 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“视口可达”的完整断言。

限制：本执行者未运行E2E/业务单测；候选不等于PASS；单个布局测试不外推其他23种；树/时间/度量/地理布局需独立语义绑定；分区/聚合展示按自身范围验收。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0208`；本矩阵未合并运行结果。

### FE-AC-20261205-0209 · 布局专项：control_chain（控制链）

模块：图谱与证据；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/graph`（`graph-browse`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；固定图含孤点、平行/反向/自环及足够语义字段；control_chain所需绑定已明确。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：选择该布局并检查实际renderer
4. S4：通过鼠标/键盘选实例或图中业务事实
5. S5：平移/缩放及切图后核对身份与提示

预期：

1. E1：注册的布局能解析
2. E2：布局专用前提/提示真实
3. E3：实例命中保持原IRI，聚合/类型区块不能伪装单条事实
4. E4：视口可达

源码：[web/src/views/graph/browse/GraphBrowsePage.vue](../../../web/src/views/graph/browse/GraphBrowsePage.vue)（行418）；[web/src/views/graph/browse/components/layouts/layered.ts](../../../web/src/views/graph/browse/components/layouts/layered.ts)（行1）；[web/src/views/graph/browse/components/layouts/index.ts](../../../web/src/views/graph/browse/components/layouts/index.ts)（行1）。

契约文档：[docs/adr/0004-frozen-restore-and-fusion.md](../../../docs/adr/0004-frozen-restore-and-fusion.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [e2e/design-system-graph.spec.ts](../../../e2e/design-system-graph.spec.ts) · `design-system-graph.spec.ts › control_chain: formal renderer wheel, anchored zoom, keyboard and business identity`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1, 4] / 角色['EDITOR']；正文行460–621；SHA-256 `69931a72c24108d147e1734b627b35adc92d24e10b52693dd1bcc0253a742d8f`。
  范围限制：已读同一参数化正文及24值列表/角色夹具；受控HTTP、真实renderer和鼠标/键盘。缺专用前提/错误提示、切图身份及ADMIN/VIEWER。geo未选中节点，仅无边断言。

具体未覆盖：

- S3 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“选择该布局并检查实际renderer”的完整断言。
- S4 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“通过鼠标/键盘选实例或图中业务事实”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“平移/缩放及切图后核对身份与提示”。
- E1 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“注册的布局能解析”的完整断言。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“布局专用前提/提示真实”。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“实例命中保持原IRI，聚合/类型区块不能伪装单条事实”。
- E4 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“视口可达”的完整断言。

限制：本执行者未运行E2E/业务单测；候选不等于PASS；单个布局测试不外推其他23种；树/时间/度量/地理布局需独立语义绑定；分区/聚合展示按自身范围验收。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0209`；本矩阵未合并运行结果。

### FE-AC-20261205-0210 · 布局专项：supply_chain（供应链）

模块：图谱与证据；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/graph`（`graph-browse`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；固定图含孤点、平行/反向/自环及足够语义字段；supply_chain所需绑定已明确。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：选择该布局并检查实际renderer
4. S4：通过鼠标/键盘选实例或图中业务事实
5. S5：平移/缩放及切图后核对身份与提示

预期：

1. E1：注册的布局能解析
2. E2：布局专用前提/提示真实
3. E3：实例命中保持原IRI，聚合/类型区块不能伪装单条事实
4. E4：视口可达

源码：[web/src/views/graph/browse/GraphBrowsePage.vue](../../../web/src/views/graph/browse/GraphBrowsePage.vue)（行418）；[web/src/views/graph/browse/components/layouts/bipartite.ts](../../../web/src/views/graph/browse/components/layouts/bipartite.ts)（行1）；[web/src/views/graph/browse/components/layouts/index.ts](../../../web/src/views/graph/browse/components/layouts/index.ts)（行1）。

契约文档：[docs/adr/0004-frozen-restore-and-fusion.md](../../../docs/adr/0004-frozen-restore-and-fusion.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [e2e/design-system-graph.spec.ts](../../../e2e/design-system-graph.spec.ts) · `design-system-graph.spec.ts › supply_chain: formal renderer wheel, anchored zoom, keyboard and business identity`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1, 4] / 角色['EDITOR']；正文行460–621；SHA-256 `69931a72c24108d147e1734b627b35adc92d24e10b52693dd1bcc0253a742d8f`。
  范围限制：已读同一参数化正文及24值列表/角色夹具；受控HTTP、真实renderer和鼠标/键盘。缺专用前提/错误提示、切图身份及ADMIN/VIEWER。geo未选中节点，仅无边断言。

具体未覆盖：

- S3 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“选择该布局并检查实际renderer”的完整断言。
- S4 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“通过鼠标/键盘选实例或图中业务事实”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“平移/缩放及切图后核对身份与提示”。
- E1 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“注册的布局能解析”的完整断言。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“布局专用前提/提示真实”。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“实例命中保持原IRI，聚合/类型区块不能伪装单条事实”。
- E4 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“视口可达”的完整断言。

限制：本执行者未运行E2E/业务单测；候选不等于PASS；单个布局测试不外推其他23种；树/时间/度量/地理布局需独立语义绑定；分区/聚合展示按自身范围验收。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0210`；本矩阵未合并运行结果。

### FE-AC-20261205-0211 · 布局专项：timeline（时间线）

模块：图谱与证据；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/graph`（`graph-browse`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；固定图含孤点、平行/反向/自环及足够语义字段；timeline所需绑定已明确。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：选择该布局并检查实际renderer
4. S4：通过鼠标/键盘选实例或图中业务事实
5. S5：平移/缩放及切图后核对身份与提示

预期：

1. E1：注册的布局能解析
2. E2：布局专用前提/提示真实
3. E3：实例命中保持原IRI，聚合/类型区块不能伪装单条事实
4. E4：视口可达

源码：[web/src/views/graph/browse/GraphBrowsePage.vue](../../../web/src/views/graph/browse/GraphBrowsePage.vue)（行418）；[web/src/views/graph/browse/components/layouts/temporal.ts](../../../web/src/views/graph/browse/components/layouts/temporal.ts)（行1）；[web/src/views/graph/browse/components/layouts/index.ts](../../../web/src/views/graph/browse/components/layouts/index.ts)（行1）。

契约文档：[docs/adr/0004-frozen-restore-and-fusion.md](../../../docs/adr/0004-frozen-restore-and-fusion.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [e2e/design-system-graph.spec.ts](../../../e2e/design-system-graph.spec.ts) · `design-system-graph.spec.ts › timeline: formal renderer wheel, anchored zoom, keyboard and business identity`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1, 4] / 角色['EDITOR']；正文行460–621；SHA-256 `69931a72c24108d147e1734b627b35adc92d24e10b52693dd1bcc0253a742d8f`。
  范围限制：已读同一参数化正文及24值列表/角色夹具；受控HTTP、真实renderer和鼠标/键盘。缺专用前提/错误提示、切图身份及ADMIN/VIEWER。geo未选中节点，仅无边断言。

具体未覆盖：

- S3 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“选择该布局并检查实际renderer”的完整断言。
- S4 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“通过鼠标/键盘选实例或图中业务事实”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“平移/缩放及切图后核对身份与提示”。
- E1 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“注册的布局能解析”的完整断言。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“布局专用前提/提示真实”。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“实例命中保持原IRI，聚合/类型区块不能伪装单条事实”。
- E4 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“视口可达”的完整断言。

限制：本执行者未运行E2E/业务单测；候选不等于PASS；单个布局测试不外推其他23种；树/时间/度量/地理布局需独立语义绑定；分区/聚合展示按自身范围验收。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0211`；本矩阵未合并运行结果。

### FE-AC-20261205-0212 · 布局专项：schema（类型模式聚合）

模块：图谱与证据；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/graph`（`graph-browse`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；固定图含孤点、平行/反向/自环及足够语义字段；schema所需绑定已明确。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：选择该布局并检查实际renderer
4. S4：通过鼠标/键盘选实例或图中业务事实
5. S5：平移/缩放及切图后核对身份与提示

预期：

1. E1：注册的布局能解析
2. E2：布局专用前提/提示真实
3. E3：实例命中保持原IRI，聚合/类型区块不能伪装单条事实
4. E4：视口可达

源码：[web/src/views/graph/browse/GraphBrowsePage.vue](../../../web/src/views/graph/browse/GraphBrowsePage.vue)（行418）；[web/src/views/graph/browse/components/layouts/aggregated.ts](../../../web/src/views/graph/browse/components/layouts/aggregated.ts)（行1）；[web/src/views/graph/browse/components/layouts/index.ts](../../../web/src/views/graph/browse/components/layouts/index.ts)（行1）。

契约文档：[docs/adr/0004-frozen-restore-and-fusion.md](../../../docs/adr/0004-frozen-restore-and-fusion.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [e2e/design-system-graph.spec.ts](../../../e2e/design-system-graph.spec.ts) · `design-system-graph.spec.ts › schema: formal renderer wheel, anchored zoom, keyboard and business identity`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1, 4] / 角色['EDITOR']；正文行460–621；SHA-256 `69931a72c24108d147e1734b627b35adc92d24e10b52693dd1bcc0253a742d8f`。
  范围限制：已读同一参数化正文及24值列表/角色夹具；受控HTTP、真实renderer和鼠标/键盘。缺专用前提/错误提示、切图身份及ADMIN/VIEWER。geo未选中节点，仅无边断言。

具体未覆盖：

- S3 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“选择该布局并检查实际renderer”的完整断言。
- S4 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“通过鼠标/键盘选实例或图中业务事实”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“平移/缩放及切图后核对身份与提示”。
- E1 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“注册的布局能解析”的完整断言。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“布局专用前提/提示真实”。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“实例命中保持原IRI，聚合/类型区块不能伪装单条事实”。
- E4 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“视口可达”的完整断言。

限制：本执行者未运行E2E/业务单测；候选不等于PASS；单个布局测试不外推其他23种；树/时间/度量/地理布局需独立语义绑定；分区/聚合展示按自身范围验收。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0212`；本矩阵未合并运行结果。

### FE-AC-20261205-0213 · 布局专项：clan_tree（族谱层级）

模块：图谱与证据；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/graph`（`graph-browse`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；固定图含孤点、平行/反向/自环及足够语义字段；clan_tree所需绑定已明确。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：选择该布局并检查实际renderer
4. S4：通过鼠标/键盘选实例或图中业务事实
5. S5：平移/缩放及切图后核对身份与提示

预期：

1. E1：注册的布局能解析
2. E2：布局专用前提/提示真实
3. E3：实例命中保持原IRI，聚合/类型区块不能伪装单条事实
4. E4：视口可达

源码：[web/src/views/graph/browse/GraphBrowsePage.vue](../../../web/src/views/graph/browse/GraphBrowsePage.vue)（行418）；[web/src/views/graph/browse/components/layouts/layered.ts](../../../web/src/views/graph/browse/components/layouts/layered.ts)（行1）；[web/src/views/graph/browse/components/layouts/index.ts](../../../web/src/views/graph/browse/components/layouts/index.ts)（行1）。

契约文档：[docs/adr/0004-frozen-restore-and-fusion.md](../../../docs/adr/0004-frozen-restore-and-fusion.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [e2e/design-system-graph.spec.ts](../../../e2e/design-system-graph.spec.ts) · `design-system-graph.spec.ts › clan_tree: formal renderer wheel, anchored zoom, keyboard and business identity`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1, 4] / 角色['EDITOR']；正文行460–621；SHA-256 `69931a72c24108d147e1734b627b35adc92d24e10b52693dd1bcc0253a742d8f`。
  范围限制：已读同一参数化正文及24值列表/角色夹具；受控HTTP、真实renderer和鼠标/键盘。缺专用前提/错误提示、切图身份及ADMIN/VIEWER。geo未选中节点，仅无边断言。

具体未覆盖：

- S3 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“选择该布局并检查实际renderer”的完整断言。
- S4 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“通过鼠标/键盘选实例或图中业务事实”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“平移/缩放及切图后核对身份与提示”。
- E1 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“注册的布局能解析”的完整断言。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“布局专用前提/提示真实”。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“实例命中保持原IRI，聚合/类型区块不能伪装单条事实”。
- E4 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“视口可达”的完整断言。

限制：本执行者未运行E2E/业务单测；候选不等于PASS；单个布局测试不外推其他23种；树/时间/度量/地理布局需独立语义绑定；分区/聚合展示按自身范围验收。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0213`；本矩阵未合并运行结果。

### FE-AC-20261205-0214 · 布局专项：cycle_view（环路）

模块：图谱与证据；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/graph`（`graph-browse`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；固定图含孤点、平行/反向/自环及足够语义字段；cycle_view所需绑定已明确。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：选择该布局并检查实际renderer
4. S4：通过鼠标/键盘选实例或图中业务事实
5. S5：平移/缩放及切图后核对身份与提示

预期：

1. E1：注册的布局能解析
2. E2：布局专用前提/提示真实
3. E3：实例命中保持原IRI，聚合/类型区块不能伪装单条事实
4. E4：视口可达

源码：[web/src/views/graph/browse/GraphBrowsePage.vue](../../../web/src/views/graph/browse/GraphBrowsePage.vue)（行418）；[web/src/views/graph/browse/components/layouts/topology.ts](../../../web/src/views/graph/browse/components/layouts/topology.ts)（行1）；[web/src/views/graph/browse/components/layouts/index.ts](../../../web/src/views/graph/browse/components/layouts/index.ts)（行1）。

契约文档：[docs/adr/0004-frozen-restore-and-fusion.md](../../../docs/adr/0004-frozen-restore-and-fusion.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [e2e/design-system-graph.spec.ts](../../../e2e/design-system-graph.spec.ts) · `design-system-graph.spec.ts › cycle_view: formal renderer wheel, anchored zoom, keyboard and business identity`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1, 4] / 角色['EDITOR']；正文行460–621；SHA-256 `69931a72c24108d147e1734b627b35adc92d24e10b52693dd1bcc0253a742d8f`。
  范围限制：已读同一参数化正文及24值列表/角色夹具；受控HTTP、真实renderer和鼠标/键盘。缺专用前提/错误提示、切图身份及ADMIN/VIEWER。geo未选中节点，仅无边断言。

具体未覆盖：

- S3 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“选择该布局并检查实际renderer”的完整断言。
- S4 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“通过鼠标/键盘选实例或图中业务事实”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“平移/缩放及切图后核对身份与提示”。
- E1 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“注册的布局能解析”的完整断言。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“布局专用前提/提示真实”。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“实例命中保持原IRI，聚合/类型区块不能伪装单条事实”。
- E4 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“视口可达”的完整断言。

限制：本执行者未运行E2E/业务单测；候选不等于PASS；单个布局测试不外推其他23种；树/时间/度量/地理布局需独立语义绑定；分区/聚合展示按自身范围验收。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0214`；本矩阵未合并运行结果。

### FE-AC-20261205-0215 · 布局专项：bipartite（二部）

模块：图谱与证据；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/graph`（`graph-browse`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；固定图含孤点、平行/反向/自环及足够语义字段；bipartite所需绑定已明确。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：选择该布局并检查实际renderer
4. S4：通过鼠标/键盘选实例或图中业务事实
5. S5：平移/缩放及切图后核对身份与提示

预期：

1. E1：注册的布局能解析
2. E2：布局专用前提/提示真实
3. E3：实例命中保持原IRI，聚合/类型区块不能伪装单条事实
4. E4：视口可达

源码：[web/src/views/graph/browse/GraphBrowsePage.vue](../../../web/src/views/graph/browse/GraphBrowsePage.vue)（行418）；[web/src/views/graph/browse/components/layouts/bipartite.ts](../../../web/src/views/graph/browse/components/layouts/bipartite.ts)（行1）；[web/src/views/graph/browse/components/layouts/index.ts](../../../web/src/views/graph/browse/components/layouts/index.ts)（行1）。

契约文档：[docs/adr/0004-frozen-restore-and-fusion.md](../../../docs/adr/0004-frozen-restore-and-fusion.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [e2e/design-system-graph.spec.ts](../../../e2e/design-system-graph.spec.ts) · `design-system-graph.spec.ts › bipartite: formal renderer wheel, anchored zoom, keyboard and business identity`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1, 4] / 角色['EDITOR']；正文行460–621；SHA-256 `69931a72c24108d147e1734b627b35adc92d24e10b52693dd1bcc0253a742d8f`。
  范围限制：已读同一参数化正文及24值列表/角色夹具；受控HTTP、真实renderer和鼠标/键盘。缺专用前提/错误提示、切图身份及ADMIN/VIEWER。geo未选中节点，仅无边断言。

具体未覆盖：

- S3 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“选择该布局并检查实际renderer”的完整断言。
- S4 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“通过鼠标/键盘选实例或图中业务事实”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“平移/缩放及切图后核对身份与提示”。
- E1 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“注册的布局能解析”的完整断言。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“布局专用前提/提示真实”。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“实例命中保持原IRI，聚合/类型区块不能伪装单条事实”。
- E4 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“视口可达”的完整断言。

限制：本执行者未运行E2E/业务单测；候选不等于PASS；单个布局测试不外推其他23种；树/时间/度量/地理布局需独立语义绑定；分区/聚合展示按自身范围验收。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0215`；本矩阵未合并运行结果。

### FE-AC-20261205-0216 · 布局专项：community（社区）

模块：图谱与证据；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/graph`（`graph-browse`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；固定图含孤点、平行/反向/自环及足够语义字段；community所需绑定已明确。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：选择该布局并检查实际renderer
4. S4：通过鼠标/键盘选实例或图中业务事实
5. S5：平移/缩放及切图后核对身份与提示

预期：

1. E1：注册的布局能解析
2. E2：布局专用前提/提示真实
3. E3：实例命中保持原IRI，聚合/类型区块不能伪装单条事实
4. E4：视口可达

源码：[web/src/views/graph/browse/GraphBrowsePage.vue](../../../web/src/views/graph/browse/GraphBrowsePage.vue)（行418）；[web/src/views/graph/browse/components/layouts/topology.ts](../../../web/src/views/graph/browse/components/layouts/topology.ts)（行1）；[web/src/views/graph/browse/components/layouts/index.ts](../../../web/src/views/graph/browse/components/layouts/index.ts)（行1）。

契约文档：[docs/adr/0004-frozen-restore-and-fusion.md](../../../docs/adr/0004-frozen-restore-and-fusion.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [e2e/design-system-graph.spec.ts](../../../e2e/design-system-graph.spec.ts) · `design-system-graph.spec.ts › community: formal renderer wheel, anchored zoom, keyboard and business identity`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1, 4] / 角色['EDITOR']；正文行460–621；SHA-256 `69931a72c24108d147e1734b627b35adc92d24e10b52693dd1bcc0253a742d8f`。
  范围限制：已读同一参数化正文及24值列表/角色夹具；受控HTTP、真实renderer和鼠标/键盘。缺专用前提/错误提示、切图身份及ADMIN/VIEWER。geo未选中节点，仅无边断言。

具体未覆盖：

- S3 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“选择该布局并检查实际renderer”的完整断言。
- S4 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“通过鼠标/键盘选实例或图中业务事实”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“平移/缩放及切图后核对身份与提示”。
- E1 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“注册的布局能解析”的完整断言。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“布局专用前提/提示真实”。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“实例命中保持原IRI，聚合/类型区块不能伪装单条事实”。
- E4 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“视口可达”的完整断言。

限制：本执行者未运行E2E/业务单测；候选不等于PASS；单个布局测试不外推其他23种；树/时间/度量/地理布局需独立语义绑定；分区/聚合展示按自身范围验收。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0216`；本矩阵未合并运行结果。

### FE-AC-20261205-0217 · 布局专项：nary（多中心紧凑环）

模块：图谱与证据；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/graph`（`graph-browse`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；固定图含孤点、平行/反向/自环及足够语义字段；nary所需绑定已明确。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：选择该布局并检查实际renderer
4. S4：通过鼠标/键盘选实例或图中业务事实
5. S5：平移/缩放及切图后核对身份与提示

预期：

1. E1：注册的布局能解析
2. E2：布局专用前提/提示真实
3. E3：实例命中保持原IRI，聚合/类型区块不能伪装单条事实
4. E4：视口可达

源码：[web/src/views/graph/browse/GraphBrowsePage.vue](../../../web/src/views/graph/browse/GraphBrowsePage.vue)（行418）；[web/src/views/graph/browse/components/layouts/network.ts](../../../web/src/views/graph/browse/components/layouts/network.ts)（行1）；[web/src/views/graph/browse/components/layouts/index.ts](../../../web/src/views/graph/browse/components/layouts/index.ts)（行1）。

契约文档：[docs/adr/0004-frozen-restore-and-fusion.md](../../../docs/adr/0004-frozen-restore-and-fusion.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [e2e/design-system-graph.spec.ts](../../../e2e/design-system-graph.spec.ts) · `design-system-graph.spec.ts › nary: formal renderer wheel, anchored zoom, keyboard and business identity`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1, 4] / 角色['EDITOR']；正文行460–621；SHA-256 `69931a72c24108d147e1734b627b35adc92d24e10b52693dd1bcc0253a742d8f`。
  范围限制：已读同一参数化正文及24值列表/角色夹具；受控HTTP、真实renderer和鼠标/键盘。缺专用前提/错误提示、切图身份及ADMIN/VIEWER。geo未选中节点，仅无边断言。

具体未覆盖：

- S3 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“选择该布局并检查实际renderer”的完整断言。
- S4 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“通过鼠标/键盘选实例或图中业务事实”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“平移/缩放及切图后核对身份与提示”。
- E1 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“注册的布局能解析”的完整断言。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“布局专用前提/提示真实”。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“实例命中保持原IRI，聚合/类型区块不能伪装单条事实”。
- E4 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“视口可达”的完整断言。

限制：本执行者未运行E2E/业务单测；候选不等于PASS；单个布局测试不外推其他23种；树/时间/度量/地理布局需独立语义绑定；分区/聚合展示按自身范围验收。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0217`；本矩阵未合并运行结果。

### FE-AC-20261205-0218 · 布局专项：sankey（桑基聚合）

模块：图谱与证据；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/graph`（`graph-browse`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；固定图含孤点、平行/反向/自环及足够语义字段；sankey所需绑定已明确。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：选择该布局并检查实际renderer
4. S4：通过鼠标/键盘选实例或图中业务事实
5. S5：平移/缩放及切图后核对身份与提示

预期：

1. E1：注册的布局能解析
2. E2：布局专用前提/提示真实
3. E3：实例命中保持原IRI，聚合/类型区块不能伪装单条事实
4. E4：视口可达

源码：[web/src/views/graph/browse/GraphBrowsePage.vue](../../../web/src/views/graph/browse/GraphBrowsePage.vue)（行418）；[web/src/views/graph/browse/components/layouts/aggregated.ts](../../../web/src/views/graph/browse/components/layouts/aggregated.ts)（行1）；[web/src/views/graph/browse/components/layouts/index.ts](../../../web/src/views/graph/browse/components/layouts/index.ts)（行1）。

契约文档：[docs/adr/0004-frozen-restore-and-fusion.md](../../../docs/adr/0004-frozen-restore-and-fusion.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [e2e/design-system-graph.spec.ts](../../../e2e/design-system-graph.spec.ts) · `design-system-graph.spec.ts › sankey: formal renderer wheel, anchored zoom, keyboard and business identity`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1, 4] / 角色['EDITOR']；正文行460–621；SHA-256 `69931a72c24108d147e1734b627b35adc92d24e10b52693dd1bcc0253a742d8f`。
  范围限制：已读同一参数化正文及24值列表/角色夹具；受控HTTP、真实renderer和鼠标/键盘。缺专用前提/错误提示、切图身份及ADMIN/VIEWER。geo未选中节点，仅无边断言。

具体未覆盖：

- S3 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“选择该布局并检查实际renderer”的完整断言。
- S4 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“通过鼠标/键盘选实例或图中业务事实”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“平移/缩放及切图后核对身份与提示”。
- E1 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“注册的布局能解析”的完整断言。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“布局专用前提/提示真实”。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“实例命中保持原IRI，聚合/类型区块不能伪装单条事实”。
- E4 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“视口可达”的完整断言。

限制：本执行者未运行E2E/业务单测；候选不等于PASS；单个布局测试不外推其他23种；树/时间/度量/地理布局需独立语义绑定；分区/聚合展示按自身范围验收。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0218`；本矩阵未合并运行结果。

### FE-AC-20261205-0219 · 布局专项：chord（弦图聚合）

模块：图谱与证据；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/graph`（`graph-browse`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；固定图含孤点、平行/反向/自环及足够语义字段；chord所需绑定已明确。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：选择该布局并检查实际renderer
4. S4：通过鼠标/键盘选实例或图中业务事实
5. S5：平移/缩放及切图后核对身份与提示

预期：

1. E1：注册的布局能解析
2. E2：布局专用前提/提示真实
3. E3：实例命中保持原IRI，聚合/类型区块不能伪装单条事实
4. E4：视口可达

源码：[web/src/views/graph/browse/GraphBrowsePage.vue](../../../web/src/views/graph/browse/GraphBrowsePage.vue)（行418）；[web/src/views/graph/browse/components/layouts/aggregated.ts](../../../web/src/views/graph/browse/components/layouts/aggregated.ts)（行1）；[web/src/views/graph/browse/components/layouts/index.ts](../../../web/src/views/graph/browse/components/layouts/index.ts)（行1）。

契约文档：[docs/adr/0004-frozen-restore-and-fusion.md](../../../docs/adr/0004-frozen-restore-and-fusion.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [e2e/design-system-graph.spec.ts](../../../e2e/design-system-graph.spec.ts) · `design-system-graph.spec.ts › chord: formal renderer wheel, anchored zoom, keyboard and business identity`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1, 4] / 角色['EDITOR']；正文行460–621；SHA-256 `69931a72c24108d147e1734b627b35adc92d24e10b52693dd1bcc0253a742d8f`。
  范围限制：已读同一参数化正文及24值列表/角色夹具；受控HTTP、真实renderer和鼠标/键盘。缺专用前提/错误提示、切图身份及ADMIN/VIEWER。geo未选中节点，仅无边断言。

具体未覆盖：

- S3 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“选择该布局并检查实际renderer”的完整断言。
- S4 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“通过鼠标/键盘选实例或图中业务事实”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“平移/缩放及切图后核对身份与提示”。
- E1 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“注册的布局能解析”的完整断言。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“布局专用前提/提示真实”。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“实例命中保持原IRI，聚合/类型区块不能伪装单条事实”。
- E4 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“视口可达”的完整断言。

限制：本执行者未运行E2E/业务单测；候选不等于PASS；单个布局测试不外推其他23种；树/时间/度量/地理布局需独立语义绑定；分区/聚合展示按自身范围验收。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0219`；本矩阵未合并运行结果。

### FE-AC-20261205-0220 · 布局专项：geo（地理）

模块：图谱与证据；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/graph`（`graph-browse`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；固定图含孤点、平行/反向/自环及足够语义字段；geo所需绑定已明确。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：选择该布局并检查实际renderer
4. S4：通过鼠标/键盘选实例或图中业务事实
5. S5：平移/缩放及切图后核对身份与提示

预期：

1. E1：注册的布局能解析
2. E2：布局专用前提/提示真实
3. E3：实例命中保持原IRI，聚合/类型区块不能伪装单条事实
4. E4：视口可达

源码：[web/src/views/graph/browse/GraphBrowsePage.vue](../../../web/src/views/graph/browse/GraphBrowsePage.vue)（行418）；[web/src/views/graph/browse/components/layouts/geo.ts](../../../web/src/views/graph/browse/components/layouts/geo.ts)（行1）；[web/src/views/graph/browse/components/layouts/index.ts](../../../web/src/views/graph/browse/components/layouts/index.ts)（行1）。

契约文档：[docs/adr/0004-frozen-restore-and-fusion.md](../../../docs/adr/0004-frozen-restore-and-fusion.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [e2e/design-system-graph.spec.ts](../../../e2e/design-system-graph.spec.ts) · `design-system-graph.spec.ts › geo: formal renderer wheel, anchored zoom, keyboard and business identity`；E2E / PARTIAL_ASSERTIONS；S[3] / E[1, 4] / 角色['EDITOR']；正文行460–621；SHA-256 `69931a72c24108d147e1734b627b35adc92d24e10b52693dd1bcc0253a742d8f`。
  范围限制：已读同一参数化正文及24值列表/角色夹具；受控HTTP、真实renderer和鼠标/键盘。缺专用前提/错误提示、切图身份及ADMIN/VIEWER。geo未选中节点，仅无边断言。

具体未覆盖：

- S3 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“选择该布局并检查实际renderer”的完整断言。
- S4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“通过鼠标/键盘选实例或图中业务事实”。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“平移/缩放及切图后核对身份与提示”。
- E1 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“注册的布局能解析”的完整断言。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“布局专用前提/提示真实”。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“实例命中保持原IRI，聚合/类型区块不能伪装单条事实”。
- E4 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“视口可达”的完整断言。

限制：本执行者未运行E2E/业务单测；候选不等于PASS；单个布局测试不外推其他23种；树/时间/度量/地理布局需独立语义绑定；分区/聚合展示按自身范围验收。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0220`；本矩阵未合并运行结果。

### FE-AC-20261205-0221 · 布局专项：impact（影响树）

模块：图谱与证据；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/graph`（`graph-browse`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；固定图含孤点、平行/反向/自环及足够语义字段；impact所需绑定已明确。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：选择该布局并检查实际renderer
4. S4：通过鼠标/键盘选实例或图中业务事实
5. S5：平移/缩放及切图后核对身份与提示

预期：

1. E1：注册的布局能解析
2. E2：布局专用前提/提示真实
3. E3：实例命中保持原IRI，聚合/类型区块不能伪装单条事实
4. E4：视口可达

源码：[web/src/views/graph/browse/GraphBrowsePage.vue](../../../web/src/views/graph/browse/GraphBrowsePage.vue)（行418）；[web/src/views/graph/browse/components/layouts/trees.ts](../../../web/src/views/graph/browse/components/layouts/trees.ts)（行1）；[web/src/views/graph/browse/components/layouts/index.ts](../../../web/src/views/graph/browse/components/layouts/index.ts)（行1）。

契约文档：[docs/adr/0004-frozen-restore-and-fusion.md](../../../docs/adr/0004-frozen-restore-and-fusion.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [e2e/design-system-graph.spec.ts](../../../e2e/design-system-graph.spec.ts) · `design-system-graph.spec.ts › impact: formal renderer wheel, anchored zoom, keyboard and business identity`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1, 4] / 角色['EDITOR']；正文行460–621；SHA-256 `69931a72c24108d147e1734b627b35adc92d24e10b52693dd1bcc0253a742d8f`。
  范围限制：已读同一参数化正文及24值列表/角色夹具；受控HTTP、真实renderer和鼠标/键盘。缺专用前提/错误提示、切图身份及ADMIN/VIEWER。geo未选中节点，仅无边断言。

具体未覆盖：

- S3 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“选择该布局并检查实际renderer”的完整断言。
- S4 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“通过鼠标/键盘选实例或图中业务事实”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“平移/缩放及切图后核对身份与提示”。
- E1 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“注册的布局能解析”的完整断言。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“布局专用前提/提示真实”。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“实例命中保持原IRI，聚合/类型区块不能伪装单条事实”。
- E4 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“视口可达”的完整断言。

限制：本执行者未运行E2E/业务单测；候选不等于PASS；单个布局测试不外推其他23种；树/时间/度量/地理布局需独立语义绑定；分区/聚合展示按自身范围验收。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0221`；本矩阵未合并运行结果。

### FE-AC-20261205-0222 · 布局专项：sunburst（旭日分区）

模块：图谱与证据；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/graph`（`graph-browse`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；固定图含孤点、平行/反向/自环及足够语义字段；sunburst所需绑定已明确。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：选择该布局并检查实际renderer
4. S4：通过鼠标/键盘选实例或图中业务事实
5. S5：平移/缩放及切图后核对身份与提示

预期：

1. E1：注册的布局能解析
2. E2：布局专用前提/提示真实
3. E3：实例命中保持原IRI，聚合/类型区块不能伪装单条事实
4. E4：视口可达

源码：[web/src/views/graph/browse/GraphBrowsePage.vue](../../../web/src/views/graph/browse/GraphBrowsePage.vue)（行418）；[web/src/views/graph/browse/components/layouts/partition.ts](../../../web/src/views/graph/browse/components/layouts/partition.ts)（行1）；[web/src/views/graph/browse/components/layouts/index.ts](../../../web/src/views/graph/browse/components/layouts/index.ts)（行1）。

契约文档：[docs/adr/0004-frozen-restore-and-fusion.md](../../../docs/adr/0004-frozen-restore-and-fusion.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [e2e/design-system-graph.spec.ts](../../../e2e/design-system-graph.spec.ts) · `design-system-graph.spec.ts › sunburst: formal renderer wheel, anchored zoom, keyboard and business identity`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1, 4] / 角色['EDITOR']；正文行460–621；SHA-256 `69931a72c24108d147e1734b627b35adc92d24e10b52693dd1bcc0253a742d8f`。
  范围限制：已读同一参数化正文及24值列表/角色夹具；受控HTTP、真实renderer和鼠标/键盘。缺专用前提/错误提示、切图身份及ADMIN/VIEWER。geo未选中节点，仅无边断言。

具体未覆盖：

- S3 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“选择该布局并检查实际renderer”的完整断言。
- S4 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“通过鼠标/键盘选实例或图中业务事实”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“平移/缩放及切图后核对身份与提示”。
- E1 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“注册的布局能解析”的完整断言。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“布局专用前提/提示真实”。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“实例命中保持原IRI，聚合/类型区块不能伪装单条事实”。
- E4 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“视口可达”的完整断言。

限制：本执行者未运行E2E/业务单测；候选不等于PASS；单个布局测试不外推其他23种；树/时间/度量/地理布局需独立语义绑定；分区/聚合展示按自身范围验收。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0222`；本矩阵未合并运行结果。

### FE-AC-20261205-0223 · 布局专项：treemap（矩形树分区）

模块：图谱与证据；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/graph`（`graph-browse`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；固定图含孤点、平行/反向/自环及足够语义字段；treemap所需绑定已明确。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：选择该布局并检查实际renderer
4. S4：通过鼠标/键盘选实例或图中业务事实
5. S5：平移/缩放及切图后核对身份与提示

预期：

1. E1：注册的布局能解析
2. E2：布局专用前提/提示真实
3. E3：实例命中保持原IRI，聚合/类型区块不能伪装单条事实
4. E4：视口可达

源码：[web/src/views/graph/browse/GraphBrowsePage.vue](../../../web/src/views/graph/browse/GraphBrowsePage.vue)（行418）；[web/src/views/graph/browse/components/layouts/partition.ts](../../../web/src/views/graph/browse/components/layouts/partition.ts)（行1）；[web/src/views/graph/browse/components/layouts/index.ts](../../../web/src/views/graph/browse/components/layouts/index.ts)（行1）。

契约文档：[docs/adr/0004-frozen-restore-and-fusion.md](../../../docs/adr/0004-frozen-restore-and-fusion.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [e2e/design-system-graph.spec.ts](../../../e2e/design-system-graph.spec.ts) · `design-system-graph.spec.ts › treemap: formal renderer wheel, anchored zoom, keyboard and business identity`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1, 4] / 角色['EDITOR']；正文行460–621；SHA-256 `69931a72c24108d147e1734b627b35adc92d24e10b52693dd1bcc0253a742d8f`。
  范围限制：已读同一参数化正文及24值列表/角色夹具；受控HTTP、真实renderer和鼠标/键盘。缺专用前提/错误提示、切图身份及ADMIN/VIEWER。geo未选中节点，仅无边断言。

具体未覆盖：

- S3 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“选择该布局并检查实际renderer”的完整断言。
- S4 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“通过鼠标/键盘选实例或图中业务事实”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“平移/缩放及切图后核对身份与提示”。
- E1 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“注册的布局能解析”的完整断言。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“布局专用前提/提示真实”。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“实例命中保持原IRI，聚合/类型区块不能伪装单条事实”。
- E4 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“视口可达”的完整断言。

限制：本执行者未运行E2E/业务单测；候选不等于PASS；单个布局测试不外推其他23种；树/时间/度量/地理布局需独立语义绑定；分区/聚合展示按自身范围验收。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0223`；本矩阵未合并运行结果。

### FE-AC-20261205-0224 · 布局专项：pack（圆打包分区）

模块：图谱与证据；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/graph`（`graph-browse`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；固定图含孤点、平行/反向/自环及足够语义字段；pack所需绑定已明确。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：选择该布局并检查实际renderer
4. S4：通过鼠标/键盘选实例或图中业务事实
5. S5：平移/缩放及切图后核对身份与提示

预期：

1. E1：注册的布局能解析
2. E2：布局专用前提/提示真实
3. E3：实例命中保持原IRI，聚合/类型区块不能伪装单条事实
4. E4：视口可达

源码：[web/src/views/graph/browse/GraphBrowsePage.vue](../../../web/src/views/graph/browse/GraphBrowsePage.vue)（行418）；[web/src/views/graph/browse/components/layouts/partition.ts](../../../web/src/views/graph/browse/components/layouts/partition.ts)（行1）；[web/src/views/graph/browse/components/layouts/index.ts](../../../web/src/views/graph/browse/components/layouts/index.ts)（行1）。

契约文档：[docs/adr/0004-frozen-restore-and-fusion.md](../../../docs/adr/0004-frozen-restore-and-fusion.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [e2e/design-system-graph.spec.ts](../../../e2e/design-system-graph.spec.ts) · `design-system-graph.spec.ts › pack: formal renderer wheel, anchored zoom, keyboard and business identity`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1, 4] / 角色['EDITOR']；正文行460–621；SHA-256 `69931a72c24108d147e1734b627b35adc92d24e10b52693dd1bcc0253a742d8f`。
  范围限制：已读同一参数化正文及24值列表/角色夹具；受控HTTP、真实renderer和鼠标/键盘。缺专用前提/错误提示、切图身份及ADMIN/VIEWER。geo未选中节点，仅无边断言。

具体未覆盖：

- S3 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“选择该布局并检查实际renderer”的完整断言。
- S4 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“通过鼠标/键盘选实例或图中业务事实”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“平移/缩放及切图后核对身份与提示”。
- E1 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“注册的布局能解析”的完整断言。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“布局专用前提/提示真实”。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“实例命中保持原IRI，聚合/类型区块不能伪装单条事实”。
- E4 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“视口可达”的完整断言。

限制：本执行者未运行E2E/业务单测；候选不等于PASS；单个布局测试不外推其他23种；树/时间/度量/地理布局需独立语义绑定；分区/聚合展示按自身范围验收。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0224`；本矩阵未合并运行结果。

### FE-AC-20261205-0225 · 布局专项：gantt（甘特时间）

模块：图谱与证据；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/graph`（`graph-browse`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；固定图含孤点、平行/反向/自环及足够语义字段；gantt所需绑定已明确。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：选择该布局并检查实际renderer
4. S4：通过鼠标/键盘选实例或图中业务事实
5. S5：平移/缩放及切图后核对身份与提示

预期：

1. E1：注册的布局能解析
2. E2：布局专用前提/提示真实
3. E3：实例命中保持原IRI，聚合/类型区块不能伪装单条事实
4. E4：视口可达

源码：[web/src/views/graph/browse/GraphBrowsePage.vue](../../../web/src/views/graph/browse/GraphBrowsePage.vue)（行418）；[web/src/views/graph/browse/components/layouts/temporal.ts](../../../web/src/views/graph/browse/components/layouts/temporal.ts)（行1）；[web/src/views/graph/browse/components/layouts/index.ts](../../../web/src/views/graph/browse/components/layouts/index.ts)（行1）。

契约文档：[docs/adr/0004-frozen-restore-and-fusion.md](../../../docs/adr/0004-frozen-restore-and-fusion.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [e2e/design-system-graph.spec.ts](../../../e2e/design-system-graph.spec.ts) · `design-system-graph.spec.ts › gantt: formal renderer wheel, anchored zoom, keyboard and business identity`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1, 4] / 角色['EDITOR']；正文行460–621；SHA-256 `69931a72c24108d147e1734b627b35adc92d24e10b52693dd1bcc0253a742d8f`。
  范围限制：已读同一参数化正文及24值列表/角色夹具；受控HTTP、真实renderer和鼠标/键盘。缺专用前提/错误提示、切图身份及ADMIN/VIEWER。geo未选中节点，仅无边断言。

具体未覆盖：

- S3 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“选择该布局并检查实际renderer”的完整断言。
- S4 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“通过鼠标/键盘选实例或图中业务事实”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“平移/缩放及切图后核对身份与提示”。
- E1 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“注册的布局能解析”的完整断言。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“布局专用前提/提示真实”。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“实例命中保持原IRI，聚合/类型区块不能伪装单条事实”。
- E4 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“视口可达”的完整断言。

限制：本执行者未运行E2E/业务单测；候选不等于PASS；单个布局测试不外推其他23种；树/时间/度量/地理布局需独立语义绑定；分区/聚合展示按自身范围验收。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0225`；本矩阵未合并运行结果。

### FE-AC-20261205-0226 · 布局专项：small_multiples（小多图）

模块：图谱与证据；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/graph`（`graph-browse`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；固定图含孤点、平行/反向/自环及足够语义字段；small_multiples所需绑定已明确。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：选择该布局并检查实际renderer
4. S4：通过鼠标/键盘选实例或图中业务事实
5. S5：平移/缩放及切图后核对身份与提示

预期：

1. E1：注册的布局能解析
2. E2：布局专用前提/提示真实
3. E3：实例命中保持原IRI，聚合/类型区块不能伪装单条事实
4. E4：视口可达

源码：[web/src/views/graph/browse/GraphBrowsePage.vue](../../../web/src/views/graph/browse/GraphBrowsePage.vue)（行418）；[web/src/views/graph/browse/components/layouts/smallMultiples.ts](../../../web/src/views/graph/browse/components/layouts/smallMultiples.ts)（行1）；[web/src/views/graph/browse/components/layouts/index.ts](../../../web/src/views/graph/browse/components/layouts/index.ts)（行1）。

契约文档：[docs/adr/0004-frozen-restore-and-fusion.md](../../../docs/adr/0004-frozen-restore-and-fusion.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [e2e/design-system-graph.spec.ts](../../../e2e/design-system-graph.spec.ts) · `design-system-graph.spec.ts › small_multiples: formal renderer wheel, anchored zoom, keyboard and business identity`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1, 4] / 角色['EDITOR']；正文行460–621；SHA-256 `69931a72c24108d147e1734b627b35adc92d24e10b52693dd1bcc0253a742d8f`。
  范围限制：已读同一参数化正文及24值列表/角色夹具；受控HTTP、真实renderer和鼠标/键盘。缺专用前提/错误提示、切图身份及ADMIN/VIEWER。geo未选中节点，仅无边断言。

具体未覆盖：

- S3 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“选择该布局并检查实际renderer”的完整断言。
- S4 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“通过鼠标/键盘选实例或图中业务事实”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“平移/缩放及切图后核对身份与提示”。
- E1 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“注册的布局能解析”的完整断言。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“布局专用前提/提示真实”。
- E3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“实例命中保持原IRI，聚合/类型区块不能伪装单条事实”。
- E4 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“视口可达”的完整断言。

限制：本执行者未运行E2E/业务单测；候选不等于PASS；单个布局测试不外推其他23种；树/时间/度量/地理布局需独立语义绑定；分区/聚合展示按自身范围验收。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0226`；本矩阵未合并运行结果。

### FE-AC-20261205-0227 · P0幂等运行与同批次结果身份

模块：映射与抽取；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR。

入口：`/extraction/runs`（`extraction-runs`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；相同冻结mapping/source/namespace；源内容不变。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：运行同一映射两次
4. S4：比较Entity IRI集合、直接/派生关系数及隔离数
5. S5：读取两个结果

预期：

1. E1：集合与统计完全一致
2. E2：不能通过只比较UI总数而遗漏身份差异

源码：[web/src/views/data-integration/runs/ExtractionRunsPage.vue](../../../web/src/views/data-integration/runs/ExtractionRunsPage.vue)（行216）；[server/tests/test_m3_extraction.py](../../../server/tests/test_m3_extraction.py)（行1）。

契约文档：[docs/development/mapping-extraction-canvas.md](../../../docs/development/mapping-extraction-canvas.md)；[docs/adr/0006-extraction-task-ownership.md](../../../docs/adr/0006-extraction-task-ownership.md)。

已读测试映射：

- [e2e/m3-browser-flow.spec.ts](../../../e2e/m3-browser-flow.spec.ts) · `m3-browser-flow.spec.ts › M3 browser flow, failure protection and responsive route smoke`；E2E / PARTIAL_ASSERTIONS；S[3, 5] / E[2] / 角色['EDITOR']；正文行512–552；SHA-256 `8ab21df28b126e0667b06085a863ba603976d8f91b711ceb28d2b5a76fc98b39`。
  范围限制：fingerprint、IRI集合、三元组集合相等；未比较quarantine/派生数，因此E1及S4保留缺口。
- [e2e/acceptance/real-knowledge.browser.ts](../../../e2e/acceptance/real-knowledge.browser.ts) · `real-knowledge.browser.ts › test_real_knowledge_ui_structured_to_document_acceptance`；E2E / PARTIAL_ASSERTIONS；S[3, 5] / E[1, 2] / 角色['ADMIN']；正文行560–578；SHA-256 `f460ec7d432d60e0a169d21a1bb18f7e86e91d2da1021d2163bfc902bcc7ea21`。
  范围限制：ADMIN真实NASA固定5实体3FK0隔离；缺派生关系业务夹具，因此S4不完整。EDITOR另有M3身份集合检查。

具体未覆盖：

- S4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“比较Entity IRI集合、直接/派生关系数及隔离数”。
- E1 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“集合与统计完全一致”的完整断言。

限制：本执行者未运行E2E/业务单测；候选不等于PASS；必须真实隔离抽取及后端断言，不能由UI预览通过推导。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0227`；本矩阵未合并运行结果。

### FE-AC-20261205-0228 · P0失败/严格策略与零产出保护当前结果

模块：映射与抽取；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR。

入口：`/extraction/runs`（`extraction-runs`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；已有成功current图；零产出或严格失败映射。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：记录current图
4. S4：运行必失败样例
5. S5：重新读current图及历史证据

预期：

1. E1：失败终态真实
2. E2：当前成功指针不移动，旧图与证据可用
3. E3：失败候选不发布

源码：[web/src/views/data-integration/runs/ExtractionRunsPage.vue](../../../web/src/views/data-integration/runs/ExtractionRunsPage.vue)（行216）；[server/tests/test_m3_extraction.py](../../../server/tests/test_m3_extraction.py)（行1）。

契约文档：[docs/development/mapping-extraction-canvas.md](../../../docs/development/mapping-extraction-canvas.md)；[docs/adr/0006-extraction-task-ownership.md](../../../docs/adr/0006-extraction-task-ownership.md)。

已读测试映射：

- [e2e/m3-browser-flow.spec.ts](../../../e2e/m3-browser-flow.spec.ts) · `m3-browser-flow.spec.ts › M3 browser flow, failure protection and responsive route smoke`；E2E / PARTIAL_ASSERTIONS；S[3, 4, 5] / E[1] / 角色['EDITOR']；正文行554–616；SHA-256 `8ab21df28b126e0667b06085a863ba603976d8f91b711ceb28d2b5a76fc98b39`。
  范围限制：零产出FAILED保留partial current且旧证据可见；未strict策略，未候选publication显式验证。
- [e2e/acceptance/real-knowledge.browser.ts](../../../e2e/acceptance/real-knowledge.browser.ts) · `real-knowledge.browser.ts › test_real_knowledge_ui_structured_to_document_acceptance`；E2E / PARTIAL_ASSERTIONS；S[3, 5] / E[1, 2, 3] / 角色['ADMIN']；正文行884–985；SHA-256 `f460ec7d432d60e0a169d21a1bb18f7e86e91d2da1021d2163bfc902bcc7ea21`。
  局部已验：S4空源/无主键失败，不含strict策略。
  范围限制：空源和无主键两种FAILED零产出/保留current并再查旧图证据；未执行strict策略开关，仍保留该业务变体缺口。

具体未覆盖：

- S4 · ADMIN：已在EDITOR角色核对本项；仍缺ADMIN角色下“运行必失败样例”的完整断言。 本项仅已验证这些片段：S4空源/无主键失败，不含strict策略。
- E2 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“当前成功指针不移动，旧图与证据可用”的完整断言。
- E3 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“失败候选不发布”的完整断言。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0228`；本矩阵未合并运行结果。

### FE-AC-20261205-0229 · P0历史成功结果切换图谱与证据一致

模块：图谱与证据；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR。

入口：`/graph`（`graph-browse`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；两个成功图内容不同；当前指针存在。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：选择旧成功图设current
4. S4：读取图谱实体和具体证据
5. S5：再切回另一成功图

预期：

1. E1：current指针、可见实体/事实与来源运行同时改变
2. E2：失败/无效结果不能设current

源码：[web/src/views/graph/browse/GraphBrowsePage.vue](../../../web/src/views/graph/browse/GraphBrowsePage.vue)（行791）；[server/tests/test_m3_extraction.py](../../../server/tests/test_m3_extraction.py)（行1）。

契约文档：[docs/adr/0004-frozen-restore-and-fusion.md](../../../docs/adr/0004-frozen-restore-and-fusion.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [e2e/acceptance/real-knowledge.browser.ts](../../../e2e/acceptance/real-knowledge.browser.ts) · `real-knowledge.browser.ts › test_real_knowledge_ui_structured_to_document_acceptance`；E2E / PARTIAL_ASSERTIONS；S[3, 4, 5] / E[1] / 角色['ADMIN']；正文行924–985；SHA-256 `f460ec7d432d60e0a169d21a1bb18f7e86e91d2da1021d2163bfc902bcc7ea21`。
  局部已验：本次主会话修订已读：first/upgraded/repeated逐个设current；实际渲染Name/Order/SourceUrl字段名和值随固定图变化，随后证据来源run一致。
  范围限制：历史first/repeated设current后节点/来源run同步；缺失败/无效结果设current拒绝及其他角色。

具体未覆盖：

- S3 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“选择旧成功图设current”的完整断言。
- S4 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“读取图谱实体和具体证据”的完整断言。
- S5 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“再切回另一成功图”的完整断言。
- E1 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“current指针、可见实体/事实与来源运行同时改变”的完整断言。
- E2 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“失败/无效结果不能设current”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0229`；本矩阵未合并运行结果。

### FE-AC-20261205-0230 · P0任一事实的来源连接/表/行/字段/运行全链

模块：图谱与证据；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/graph/evidence`（`graph-evidence`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；有实体属性及带属性关系实际抽取。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：从两类事实打开证据
4. S4：对照sourceId/table/rowKey/fields/run/mapping/onto
5. S5：读取历史固定版

预期：

1. E1：完整来源字段与固定版本可反查
2. E2：数据不可用明确说明，不造历史证据

源码：[web/src/views/graph/evidence/GraphEvidencePage.vue](../../../web/src/views/graph/evidence/GraphEvidencePage.vue)（行255）；[server/tests/test_m3_extraction.py](../../../server/tests/test_m3_extraction.py)（行1）。

契约文档：[docs/adr/0004-frozen-restore-and-fusion.md](../../../docs/adr/0004-frozen-restore-and-fusion.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [e2e/acceptance/real-knowledge.browser.ts](../../../e2e/acceptance/real-knowledge.browser.ts) · `real-knowledge.browser.ts › test_real_knowledge_ui_structured_to_document_acceptance`；E2E / PARTIAL_ASSERTIONS；S[4, 5] / E[1] / 角色['ADMIN']；正文行449–558；SHA-256 `f460ec7d432d60e0a169d21a1bb18f7e86e91d2da1021d2163bfc902bcc7ea21`。
  范围限制：固定来源与资源修订全量只读API核验；UI只演示单FK链；未模拟不可用证据，且其他角色缺。

具体未覆盖：

- S3 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“从两类事实打开证据”。
- S4 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“对照sourceId/table/rowKey/fields/run/mapping/onto”的完整断言。
- S5 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“读取历史固定版”的完整断言。
- E1 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“完整来源字段与固定版本可反查”的完整断言。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“数据不可用明确说明，不造历史证据”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0230`；本矩阵未合并运行结果。

### FE-AC-20261205-0231 · P0上游改版不影响已发布本体与映射

模块：版本与交换；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR。

入口：`/governance/export`（`ontology-export`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；已发布resource→onto→mapping链；至少两resource版。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：发布上游新resource/onto
4. S4：读旧本体和mapping固定payload
5. S5：按旧mapping运行

预期：

1. E1：旧资源/本体/映射引用保持原修订，历史执行不读当前工作稿

源码：[web/src/views/governance/exchange/OntologyExchangePage.vue](../../../web/src/views/governance/exchange/OntologyExchangePage.vue)（行88）；[server/tests/test_m2_mapping.py](../../../server/tests/test_m2_mapping.py)（行1）。

契约文档：[docs/adr/0004-frozen-restore-and-fusion.md](../../../docs/adr/0004-frozen-restore-and-fusion.md)；[docs/development/ontology-standard-mapping.md](../../../docs/development/ontology-standard-mapping.md)。

已读测试映射：

- [e2e/acceptance/real-knowledge.browser.ts](../../../e2e/acceptance/real-knowledge.browser.ts) · `real-knowledge.browser.ts › test_real_knowledge_ui_structured_to_document_acceptance`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[] / 角色['ADMIN']；正文行774–863；SHA-256 `f460ec7d432d60e0a169d21a1bb18f7e86e91d2da1021d2163bfc902bcc7ea21`。
  范围限制：旧资源/映射/历史图保持；升级创建独立新映射；没有升级后再执行旧mapping，E1不整项覆盖。

具体未覆盖：

- S3 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“发布上游新resource/onto”的完整断言。
- S4 · EDITOR：已在ADMIN角色核对本项；仍缺EDITOR角色下“读旧本体和mapping固定payload”的完整断言。
- S5 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“按旧mapping运行”。
- E1 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“旧资源/本体/映射引用保持原修订，历史执行不读当前工作稿”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0231`；本矩阵未合并运行结果。

### FE-AC-20261205-0232 · P0关联实体关系身份不按同端点去重

模块：图谱与证据；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR / VIEWER。

入口：`/graph`（`graph-browse`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；相同两实体两条业务参与记录且属性不同。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：实际抽取ASSOCIATIVE关系
4. S4：查看同端点两条事实/关联实体
5. S5：分别点证据

预期：

1. E1：两条业务关系分别保存、分别可见和命中，各自来源行可追溯

源码：[web/src/views/graph/browse/GraphBrowsePage.vue](../../../web/src/views/graph/browse/GraphBrowsePage.vue)（行229）；[server/tests/test_m3_extraction.py](../../../server/tests/test_m3_extraction.py)（行1）。

契约文档：[docs/adr/0004-frozen-restore-and-fusion.md](../../../docs/adr/0004-frozen-restore-and-fusion.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [e2e/m3-browser-flow.spec.ts](../../../e2e/m3-browser-flow.spec.ts) · `m3-browser-flow.spec.ts › M3 browser flow, failure protection and responsive route smoke`；E2E / PARTIAL_ASSERTIONS；S[3] / E[] / 角色['EDITOR']；正文行482–549；SHA-256 `8ab21df28b126e0667b06085a863ba603976d8f91b711ceb28d2b5a76fc98b39`。
  范围限制：实际运行含ASSOCIATIVE映射并比较重跑IRI/三元组；未专门断言同端点两业务行分别可见/分别证据，不能整体通过

具体未覆盖：

- S3 · ADMIN/VIEWER：已在EDITOR角色核对本项；仍缺ADMIN/VIEWER角色下“实际抽取ASSOCIATIVE关系”的完整断言。
- S4 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“查看同端点两条事实/关联实体”。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“分别点证据”。
- E1 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“两条业务关系分别保存、分别可见和命中，各自来源行可追溯”。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0232`；本矩阵未合并运行结果。

### FE-AC-20261205-0233 · P0未接推理器或不支持检查不得显示PASS

模块：校验与质量；层：BUSINESS / BUSINESS_GROUP；角色：ADMIN / EDITOR。

入口：`/graph/reports`（`graph-reports`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；可控未接入/不支持校验项；有效前提已满足。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：运行对应校验
4. S4：查看A08或不支持项状态
5. S5：尝试依赖必需项发布

预期：

1. E1：真实NOT_RUN而非PASS
2. E2：必需未跑阻止发布
3. E3：NA/VIOLATION不同状态不合并

源码：[web/src/views/ontology/validation/ValidationReportsPage.vue](../../../web/src/views/ontology/validation/ValidationReportsPage.vue)（行119）；[.agents/conventions/testing.md](../../../.agents/conventions/testing.md)（行1）。

契约文档：[.agents/conventions/testing.md](../../../.agents/conventions/testing.md)；[docs/adr/0005-ontology-modeling-proposals.md](../../../docs/adr/0005-ontology-modeling-proposals.md)。

已读测试映射：

- [web/src/views/ontology/validation/**tests**/validation-reports.test.mjs](../../../web/src/views/ontology/validation/__tests__/validation-reports.test.mjs) · `four-state readouts are unknown before a report and filters retain focus and evidence detail`；NODE_UNIT_OR_COMPONENT / PARTIAL_ASSERTIONS；S[] / E[3] / 角色['EDITOR']；正文行123–145；SHA-256 `a792c2c0b1d15910c39826009e505872262dcdd83856a49b8a6c970a3e05fc55`。
  局部已验：E1模拟NOT_RUN独立展示；不是实际未接推理器A08。
  范围限制：不能将此UI四态夹具当真实A08后端执行或发布阻断

具体未覆盖：

- S3 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“运行对应校验”。
- S4 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“查看A08或不支持项状态”。
- S5 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“尝试依赖必需项发布”。
- E1 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“真实NOT_RUN而非PASS”。 本项仅已验证这些片段：E1模拟NOT_RUN独立展示；不是实际未接推理器A08。
- E2 · ADMIN/EDITOR：待补的具体行为/结果：以ADMIN/EDITOR身份完成并断言“必需未跑阻止发布”。
- E3 · ADMIN：已在EDITOR角色核对本项；仍缺ADMIN角色下“NA/VIOLATION不同状态不合并”的完整断言。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0233`；本矩阵未合并运行结果。

### FE-AC-20261205-0249 · 原子断言：基数更正清理双字段错误且只写一次

模块：语义资产；层：BUSINESS / ATOMIC_BUSINESS；角色：ADMIN。

入口：`/ontology/relation-types`（`relation-types`）；实现：`IMPLEMENTED`；断言：`ASSERTION_VERIFIED`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；已打开DRAFT关系编辑器。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：设置min>max后保存
4. S4：改正最大值
5. S5：保存并读取关系

预期：

1. E1：非法时0写入
2. E2：更正后两端aria-invalid清除
3. E3：有效保存只有1次且基数min=3/max=4

源码：[web/src/views/semantic-assets/relation-types/RelationTypesPage.vue](../../../web/src/views/semantic-assets/relation-types/RelationTypesPage.vue)（行897）。

契约文档：[docs/development/workspace-tabs.md](../../../docs/development/workspace-tabs.md)；[docs/development/ontology-standard-mapping.md](../../../docs/development/ontology-standard-mapping.md)。

已读测试映射：

- [e2e/relation-edit-lifecycle.spec.ts](../../../e2e/relation-edit-lifecycle.spec.ts) · `relation-edit-lifecycle.spec.ts › relation cardinality corrections clear both field errors before a single valid write`；E2E / ASSERTION_VERIFIED；S[1, 2, 3, 4, 5] / E[1, 2, 3] / 角色['ADMIN']；正文行8–58；SHA-256 `a70f55f7e9140aafbf9a0b07ae46714d174167d267566b1b96c5f5c6e4cbc05a`。
  范围限制：已逐段读本段实际输入、请求/持久化或DOM断言；该原子场景只要求此段明确断言，执行结果仍NOT_RUN

具体未覆盖：

- 必需断言与角色已完整映射，待合并实际执行证据。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0249`；本矩阵未合并运行结果。

### FE-AC-20261205-0250 · 原子断言：重名失败无部分更新，同修订重试

模块：语义资产；层：BUSINESS / ATOMIC_BUSINESS；角色：ADMIN。

入口：`/ontology/relation-types`（`relation-types`）；实现：`IMPLEMENTED`；断言：`ASSERTION_VERIFIED`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；当前关系及另一个已占机器名。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：改名为已占名并修改中文标签
4. S4：提交后读回原关系
5. S5：更正名再保存

预期：

1. E1：重名返回422
2. E2：原name/label/edit_revision不变
3. E3：改正后name/label一起生效且edit_revision仅+1

源码：[web/src/views/semantic-assets/relation-types/RelationTypesPage.vue](../../../web/src/views/semantic-assets/relation-types/RelationTypesPage.vue)（行897）。

契约文档：[docs/development/workspace-tabs.md](../../../docs/development/workspace-tabs.md)；[docs/development/ontology-standard-mapping.md](../../../docs/development/ontology-standard-mapping.md)。

已读测试映射：

- [e2e/relation-edit-lifecycle.spec.ts](../../../e2e/relation-edit-lifecycle.spec.ts) · `relation-edit-lifecycle.spec.ts › F03 failed rename saves no partial fields and a corrected name retries with the same edit revision`；E2E / ASSERTION_VERIFIED；S[1, 2, 3, 4, 5] / E[1, 2, 3] / 角色['ADMIN']；正文行129–186；SHA-256 `a70f55f7e9140aafbf9a0b07ae46714d174167d267566b1b96c5f5c6e4cbc05a`。
  范围限制：已逐段读本段实际输入、请求/持久化或DOM断言；该原子场景只要求此段明确断言，执行结果仍NOT_RUN

具体未覆盖：

- 必需断言与角色已完整映射，待合并实际执行证据。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0250`；本矩阵未合并运行结果。

### FE-AC-20261205-0251 · 原子断言：迟到A读取不会覆盖B草稿或写A

模块：语义资产；层：BUSINESS / ATOMIC_BUSINESS；角色：ADMIN。

入口：`/ontology/relation-types`（`relation-types`）；实现：`IMPLEMENTED`；断言：`ASSERTION_VERIFIED`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；两个关系A/B；A读取被延迟。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：开A编辑后切B
4. S4：修改B并释放A响应
5. S5：保存后读A/B

预期：

1. E1：B输入保留
2. E2：写入ID集合仅B
3. E3：A标签/edit_revision不变
4. E4：B标签更新

源码：[web/src/views/semantic-assets/relation-types/RelationTypesPage.vue](../../../web/src/views/semantic-assets/relation-types/RelationTypesPage.vue)（行833）；[web/src/views/semantic-assets/relation-types/RelationTypesPage.vue](../../../web/src/views/semantic-assets/relation-types/RelationTypesPage.vue)（行897）。

契约文档：[docs/development/workspace-tabs.md](../../../docs/development/workspace-tabs.md)；[docs/development/ontology-standard-mapping.md](../../../docs/development/ontology-standard-mapping.md)。

已读测试映射：

- [e2e/relation-edit-lifecycle.spec.ts](../../../e2e/relation-edit-lifecycle.spec.ts) · `relation-edit-lifecycle.spec.ts › late relation edit reads preserve the selected draft and save only its resource`；E2E / ASSERTION_VERIFIED；S[1, 2, 3, 4, 5] / E[1, 2, 3, 4] / 角色['ADMIN']；正文行188–251；SHA-256 `a70f55f7e9140aafbf9a0b07ae46714d174167d267566b1b96c5f5c6e4cbc05a`。
  范围限制：已逐段读本段实际输入、请求/持久化或DOM断言；该原子场景只要求此段明确断言，执行结果仍NOT_RUN

具体未覆盖：

- 必需断言与角色已完整映射，待合并实际执行证据。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0251`；本矩阵未合并运行结果。

### FE-AC-20261205-0252 · 原子断言：成员添加使用选中详情最新token

模块：语义资产；层：BUSINESS / ATOMIC_BUSINESS；角色：ADMIN。

入口：`/ontology/domains`（`domains`）；实现：`IMPLEMENTED`；断言：`ASSERTION_VERIFIED`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；列表渲染后另一会话更新域定义。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：选域并读最新detail/members
4. S4：添加实体成员
5. S5：核对请求与持久化

预期：

1. E1：添加请求if_edit_match为新详情edit_revision
2. E2：只加入指定resourceId
3. E3：列表旧token未用于写入

源码：[web/src/views/semantic-assets/business-domains/BusinessDomainsPage.vue](../../../web/src/views/semantic-assets/business-domains/BusinessDomainsPage.vue)（行306）。

契约文档：[docs/development/workspace-tabs.md](../../../docs/development/workspace-tabs.md)；[docs/development/ontology-standard-mapping.md](../../../docs/development/ontology-standard-mapping.md)。

已读测试映射：

- [e2e/domain-member-revision.spec.ts](../../../e2e/domain-member-revision.spec.ts) · `domain-member-revision.spec.ts › API-02 a domain changed after list display supplies the fresh detail token to page member additions @real-api`；E2E / ASSERTION_VERIFIED；S[1, 2, 3, 4, 5] / E[1, 2, 3] / 角色['ADMIN']；正文行85–151；SHA-256 `989448262a0b4afdc1640ec60118300839df1fe71cc03f5598599bb960cb2e71`。
  范围限制：已逐段读本段实际输入、请求/持久化或DOM断言；该原子场景只要求此段明确断言，执行结果仍NOT_RUN

具体未覆盖：

- 必需断言与角色已完整映射，待合并实际执行证据。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0252`；本矩阵未合并运行结果。

### FE-AC-20261205-0253 · 原子断言：过期发布409且零版本，刷新后发布

模块：语义资产；层：BUSINESS / ATOMIC_BUSINESS；角色：ADMIN。

入口：`/ontology/domains`（`domains`）；实现：`IMPLEMENTED`；断言：`ASSERTION_VERIFIED`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；另一会话在显示成员后加入新成员。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：对旧显示内容发布
4. S4：查看冲突与version_count
5. S5：刷新成员后重新发布

预期：

1. E1：409明确版本冲突
2. E2：首次无发布版本且写控件禁用
3. E3：刷新纳入新成员后仅发布1版

源码：[web/src/views/semantic-assets/business-domains/BusinessDomainsPage.vue](../../../web/src/views/semantic-assets/business-domains/BusinessDomainsPage.vue)（行348）；[web/src/views/semantic-assets/business-domains/BusinessDomainsPage.vue](../../../web/src/views/semantic-assets/business-domains/BusinessDomainsPage.vue)（行259）。

契约文档：[docs/development/workspace-tabs.md](../../../docs/development/workspace-tabs.md)；[docs/development/ontology-standard-mapping.md](../../../docs/development/ontology-standard-mapping.md)。

已读测试映射：

- [e2e/domain-member-revision.spec.ts](../../../e2e/domain-member-revision.spec.ts) · `domain-member-revision.spec.ts › API-02 another session changes displayed members, stale publication returns 409 without a version and requires refresh @real-api`；E2E / ASSERTION_VERIFIED；S[1, 2, 3, 4, 5] / E[1, 2, 3] / 角色['ADMIN']；正文行205–318；SHA-256 `989448262a0b4afdc1640ec60118300839df1fe71cc03f5598599bb960cb2e71`。
  范围限制：已逐段读本段实际输入、请求/持久化或DOM断言；该原子场景只要求此段明确断言，执行结果仍NOT_RUN

具体未覆盖：

- 必需断言与角色已完整映射，待合并实际执行证据。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0253`；本矩阵未合并运行结果。

### FE-AC-20261205-0254 · 原子断言：实例化元数据校验及模板固定修订

模块：资产配置；层：BUSINESS / ATOMIC_BUSINESS；角色：ADMIN。

入口：`/governance/templates`（`assembly-templates`）；实现：`IMPLEMENTED`；断言：`ASSERTION_VERIFIED`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；固定模板及可用namespace。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：空名/非法IRI提交
4. S4：更正元数据
5. S5：创建并观察请求

预期：

1. E1：非法时0写入
2. E2：有效创建只1次
3. E3：If-Match使用原模板revision

源码：[web/src/views/semantic-assets/configuration/assembly-templates/AssemblyTemplatesPage.vue](../../../web/src/views/semantic-assets/configuration/assembly-templates/AssemblyTemplatesPage.vue)（行565）。

契约文档：[docs/development/ontology-standard-mapping.md](../../../docs/development/ontology-standard-mapping.md)；[docs/adr/0004-frozen-restore-and-fusion.md](../../../docs/adr/0004-frozen-restore-and-fusion.md)。

已读测试映射：

- [e2e/design-system-c1-fields.spec.ts](../../../e2e/design-system-c1-fields.spec.ts) · `design-system-c1-fields.spec.ts › template instantiation keeps its pinned template while validating metadata before a single write`；E2E / ASSERTION_VERIFIED；S[1, 2, 3, 4, 5] / E[1, 2, 3] / 角色['ADMIN']；正文行73–127；SHA-256 `cf4d3b4c4c10e43e39288731ddc9e490c3f58bac97f635bbbb1bae79ac84d4c6`。
  范围限制：已逐段读本段实际输入、请求/持久化或DOM断言；该原子场景只要求此段明确断言，执行结果仍NOT_RUN

具体未覆盖：

- 必需断言与角色已完整映射，待合并实际执行证据。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0254`；本矩阵未合并运行结果。

### FE-AC-20261205-0255 · 原子断言：删除重复词条清理错误，失败保留原值

模块：资产配置；层：BUSINESS / ATOMIC_BUSINESS；角色：ADMIN。

入口：`/governance/enum-dictionaries`（`enum-dictionaries`）；实现：`IMPLEMENTED`；断言：`ASSERTION_VERIFIED`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；字典创建动态行；可控保存失败。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：添加重复SAME值并保存
4. S4：删多余行
5. S5：再次保存返回错误

预期：

1. E1：重复时0写
2. E2：删除后剩余行错误清理
3. E3：保存失败仍保留SAME且只发1次

源码：[web/src/views/semantic-assets/configuration/enum-dictionaries/EnumDictionariesPage.vue](../../../web/src/views/semantic-assets/configuration/enum-dictionaries/EnumDictionariesPage.vue)（行310）；[web/src/views/semantic-assets/configuration/enum-dictionaries/EnumDictionariesPage.vue](../../../web/src/views/semantic-assets/configuration/enum-dictionaries/EnumDictionariesPage.vue)（行343）。

契约文档：[docs/development/ontology-standard-mapping.md](../../../docs/development/ontology-standard-mapping.md)；[docs/adr/0004-frozen-restore-and-fusion.md](../../../docs/adr/0004-frozen-restore-and-fusion.md)。

已读测试映射：

- [e2e/design-system-c1-fields.spec.ts](../../../e2e/design-system-c1-fields.spec.ts) · `design-system-c1-fields.spec.ts › dictionary dynamic fields focus invalid input, clear duplicates after row removal and retain failed drafts`；E2E / ASSERTION_VERIFIED；S[1, 2, 3, 4, 5] / E[1, 2, 3] / 角色['ADMIN']；正文行177–237；SHA-256 `cf4d3b4c4c10e43e39288731ddc9e490c3f58bac97f635bbbb1bae79ac84d4c6`。
  范围限制：已逐段读本段实际输入、请求/持久化或DOM断言；该原子场景只要求此段明确断言，执行结果仍NOT_RUN

具体未覆盖：

- 必需断言与角色已完整映射，待合并实际执行证据。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0255`；本矩阵未合并运行结果。

### FE-AC-20261205-0256 · 原子断言：属性精确十进制边界按原字符串保存

模块：语义资产；层：BUSINESS / ATOMIC_BUSINESS；角色：ADMIN。

入口：`/ontology/entity-types/:id`（`entity-detail`）；实现：`IMPLEMENTED`；断言：`ASSERTION_VERIFIED`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；DRAFT属性编辑；数值超安全整数范围。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：填错误基数/值域
4. S4：更正基数和精确小数字符串
5. S5：保存后读属性

预期：

1. E1：非法0写且错误可定位
2. E2：更正清除跨字段错误
3. E3：只写1次并保留原精确decimal字符串

源码：[web/src/views/semantic-assets/entity-types/EntityTypeDetailPage.vue](../../../web/src/views/semantic-assets/entity-types/EntityTypeDetailPage.vue)（行535）。

契约文档：[docs/development/workspace-tabs.md](../../../docs/development/workspace-tabs.md)；[docs/development/ontology-standard-mapping.md](../../../docs/development/ontology-standard-mapping.md)。

已读测试映射：

- [e2e/design-system-c1-fields.spec.ts](../../../e2e/design-system-c1-fields.spec.ts) · `design-system-c1-fields.spec.ts › entity property validates cardinalities and exact decimal bounds before writing its original string values`；E2E / ASSERTION_VERIFIED；S[1, 2, 3, 4, 5] / E[1, 2, 3] / 角色['ADMIN']；正文行239–308；SHA-256 `cf4d3b4c4c10e43e39288731ddc9e490c3f58bac97f635bbbb1bae79ac84d4c6`。
  范围限制：已逐段读本段实际输入、请求/持久化或DOM断言；该原子场景只要求此段明确断言，执行结果仍NOT_RUN

具体未覆盖：

- 必需断言与角色已完整映射，待合并实际执行证据。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0256`；本矩阵未合并运行结果。

### FE-AC-20261205-0257 · 原子断言：URI默认值拒绝畸形并保留相对Unicode

模块：语义资产；层：BUSINESS / ATOMIC_BUSINESS；角色：ADMIN。

入口：`/ontology/entity-types/:id`（`entity-detail`）；实现：`IMPLEMENTED`；断言：`ASSERTION_VERIFIED`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；已有anyURI属性。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：填畸形默认URI保存
4. S4：更正为合法相对Unicode引用
5. S5：读回属性

预期：

1. E1：畸形默认值0写且聚焦
2. E2：合法保存1次
3. E3：default_value保持相对Unicode原文

源码：[web/src/views/semantic-assets/entity-types/EntityTypeDetailPage.vue](../../../web/src/views/semantic-assets/entity-types/EntityTypeDetailPage.vue)（行535）。

契约文档：[docs/development/workspace-tabs.md](../../../docs/development/workspace-tabs.md)；[docs/development/ontology-standard-mapping.md](../../../docs/development/ontology-standard-mapping.md)。

已读测试映射：

- [e2e/design-system-c1-fields.spec.ts](../../../e2e/design-system-c1-fields.spec.ts) · `design-system-c1-fields.spec.ts › existing URI property rejects malformed defaults and preserves a relative Unicode reference`；E2E / ASSERTION_VERIFIED；S[1, 2, 3, 4, 5] / E[1, 2, 3] / 角色['ADMIN']；正文行310–369；SHA-256 `cf4d3b4c4c10e43e39288731ddc9e490c3f58bac97f635bbbb1bae79ac84d4c6`。
  范围限制：已逐段读本段实际输入、请求/持久化或DOM断言；该原子场景只要求此段明确断言，执行结果仍NOT_RUN

具体未覆盖：

- 必需断言与角色已完整映射，待合并实际执行证据。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0257`；本矩阵未合并运行结果。

### FE-AC-20261205-0258 · 原子断言：编辑秘密留空省略credential

模块：数据接入；层：BUSINESS / ATOMIC_BUSINESS；角色：ADMIN。

入口：`/datasources`（`datasources`）；实现：`IMPLEMENTED`；断言：`ASSERTION_VERIFIED`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；已有源及存储秘密。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：打开编辑确认秘密输入为空
4. S4：只修改name后保存
5. S5：读回源和捕获PUT

预期：

1. E1：编辑不回显秘密
2. E2：PUT只含新name，不含credential或掩码params
3. E3：新名称实际保存

源码：[web/src/views/data-integration/sources/DataSourcesPage.vue](../../../web/src/views/data-integration/sources/DataSourcesPage.vue)（行392）。

契约文档：[docs/operations/configuration.md](../../../docs/operations/configuration.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [e2e/design-system-c2-forms.spec.ts](../../../e2e/design-system-c2-forms.spec.ts) · `design-system-c2-forms.spec.ts › sources: real field validation, failed save, draft protection, local pages and credential omission`；E2E / ASSERTION_VERIFIED；S[1, 2, 3, 4, 5] / E[1, 2, 3] / 角色['ADMIN']；正文行208–220；SHA-256 `ab414b20cc3d9b053a66a8ecb1107b83cff644ef42763328bf83ba2aaa839dc3`。
  范围限制：已逐段读本段实际输入、请求/持久化或DOM断言；该原子场景只要求此段明确断言，执行结果仍NOT_RUN

具体未覆盖：

- 必需断言与角色已完整映射，待合并实际执行证据。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0258`；本矩阵未合并运行结果。

### FE-AC-20261205-0259 · 原子断言：失败后保持计划时间/false及冻结修订

模块：映射与抽取；层：BUSINESS / ATOMIC_BUSINESS；角色：ADMIN。

入口：`/extraction/tasks`（`extraction-tasks`）；实现：`IMPLEMENTED`；断言：`ASSERTION_VERIFIED`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；已发布mapping；计划2099时间；incremental=false。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：提交缺mapping确认0写
4. S4：填完整参数后第一次失败
5. S5：不改字段重试

预期：

1. E1：首次非法0写
2. E2：失败保持日期与false
3. E3：两次有效请求参数相同且用冻结revision
4. E4：成功任务PENDING

源码：[web/src/views/data-integration/tasks/ExtractionTasksPage.vue](../../../web/src/views/data-integration/tasks/ExtractionTasksPage.vue)（行365）。

契约文档：[docs/development/mapping-extraction-canvas.md](../../../docs/development/mapping-extraction-canvas.md)；[docs/adr/0006-extraction-task-ownership.md](../../../docs/adr/0006-extraction-task-ownership.md)。

已读测试映射：

- [e2e/design-system-c2-forms.spec.ts](../../../e2e/design-system-c2-forms.spec.ts) · `design-system-c2-forms.spec.ts › tasks: validated frozen revision, scheduled date and boolean survive failed creation and retry`；E2E / ASSERTION_VERIFIED；S[1, 2, 3, 4, 5] / E[1, 2, 3, 4] / 角色['ADMIN']；正文行245–319；SHA-256 `ab414b20cc3d9b053a66a8ecb1107b83cff644ef42763328bf83ba2aaa839dc3`。
  范围限制：已逐段读本段实际输入、请求/持久化或DOM断言；该原子场景只要求此段明确断言，执行结果仍NOT_RUN

具体未覆盖：

- 必需断言与角色已完整映射，待合并实际执行证据。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0259`；本矩阵未合并运行结果。

### FE-AC-20261205-0260 · 原子断言：空实体映射阻止保存并聚焦新增

模块：映射与抽取；层：BUSINESS / ATOMIC_BUSINESS；角色：ADMIN。

入口：`/extraction`（`mapping-wizard`）；实现：`IMPLEMENTED`；断言：`ASSERTION_VERIFIED`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；已读草稿有一实体map。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：删除唯一实体map
4. S4：保存
5. S5：点新增实体映射

预期：

1. E1：空实体保存0写并显示incomplete
2. E2：焦点落新增按钮
3. E3：新增后出现1个map

源码：[web/src/views/data-integration/mapping/MappingWorkbenchPage.vue](../../../web/src/views/data-integration/mapping/MappingWorkbenchPage.vue)（行941）；[web/src/views/data-integration/mapping/MappingWorkbenchPage.vue](../../../web/src/views/data-integration/mapping/MappingWorkbenchPage.vue)（行1420）。

契约文档：[docs/development/mapping-extraction-canvas.md](../../../docs/development/mapping-extraction-canvas.md)；[docs/adr/0006-extraction-task-ownership.md](../../../docs/adr/0006-extraction-task-ownership.md)。

已读测试映射：

- [e2e/design-system-c2-forms.spec.ts](../../../e2e/design-system-c2-forms.spec.ts) · `design-system-c2-forms.spec.ts › mapping: empty entity collection focuses add action and rejects writes`；E2E / ASSERTION_VERIFIED；S[1, 2, 3, 4, 5] / E[1, 2, 3] / 角色['ADMIN']；正文行55–111；SHA-256 `ab414b20cc3d9b053a66a8ecb1107b83cff644ef42763328bf83ba2aaa839dc3`。
  范围限制：已逐段读本段实际输入、请求/持久化或DOM断言；该原子场景只要求此段明确断言，执行结果仍NOT_RUN

具体未覆盖：

- 必需断言与角色已完整映射，待合并实际执行证据。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0260`；本矩阵未合并运行结果。

### FE-AC-20261205-0261 · 原子断言：运行类型统计取完整total并链接正确graph

模块：映射与抽取；层：BUSINESS / ATOMIC_BUSINESS；角色：ADMIN。

入口：`/extraction/runs`（`extraction-runs`）；实现：`IMPLEMENTED`；断言：`ASSERTION_VERIFIED`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；已发布成功run对应graph。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：打开运行摘要
4. S4：比较type-results与统计API entity_total
5. S5：点实体浏览链接

预期：

1. E1：显示published
2. E2：UI总量来自type-statistics entity_total
3. E3：实体链接携正确graphId

源码：[web/src/views/data-integration/runs/ExtractionRunsPage.vue](../../../web/src/views/data-integration/runs/ExtractionRunsPage.vue)（行216）。

契约文档：[docs/development/mapping-extraction-canvas.md](../../../docs/development/mapping-extraction-canvas.md)；[docs/adr/0006-extraction-task-ownership.md](../../../docs/adr/0006-extraction-task-ownership.md)。

已读测试映射：

- [e2e/mapping-type-canvas.spec.ts](../../../e2e/mapping-type-canvas.spec.ts) · `mapping-type-canvas.spec.ts › run graph presents complete result totals and existing entity browser entry @real-api`；E2E / ASSERTION_VERIFIED；S[1, 2, 3, 4, 5] / E[1, 2, 3] / 角色['ADMIN']；正文行126–145；SHA-256 `4ef96c85249edc6b5de6a6df2fa71ead0936b8520367fb7876e031f85a994297`。
  范围限制：已逐段读本段实际输入、请求/持久化或DOM断言；该原子场景只要求此段明确断言，执行结果仍NOT_RUN

具体未覆盖：

- 必需断言与角色已完整映射，待合并实际执行证据。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0261`；本矩阵未合并运行结果。

### FE-AC-20261205-0262 · 原子断言：零实体失败候选不提供发布结果链接

模块：映射与抽取；层：BUSINESS / ATOMIC_BUSINESS；角色：ADMIN。

入口：`/extraction/runs`（`extraction-runs`）；实现：`IMPLEMENTED`；断言：`ASSERTION_VERIFIED`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；合法空源映射实际运行失败。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：执行隔离零产出运行
4. S4：读取type-statistics
5. S5：打开摘要类型节点

预期：

1. E1：run为FAILED
2. E2：stats entity_total=0且result_kind=CANDIDATE
3. E3：节点执行UNKNOWN且没有graph实体结果链接

源码：[web/src/views/data-integration/runs/ExtractionRunsPage.vue](../../../web/src/views/data-integration/runs/ExtractionRunsPage.vue)（行216）。

契约文档：[docs/development/mapping-extraction-canvas.md](../../../docs/development/mapping-extraction-canvas.md)；[docs/adr/0006-extraction-task-ownership.md](../../../docs/adr/0006-extraction-task-ownership.md)。

已读测试映射：

- [e2e/mapping-type-canvas.spec.ts](../../../e2e/mapping-type-canvas.spec.ts) · `mapping-type-canvas.spec.ts › draft graph links configuration and a failed empty result stays explicit @real-api`；E2E / ASSERTION_VERIFIED；S[1, 2, 3, 4, 5] / E[1, 2, 3] / 角色['ADMIN']；正文行147–216；SHA-256 `4ef96c85249edc6b5de6a6df2fa71ead0936b8520367fb7876e031f85a994297`。
  范围限制：已逐段读本段实际输入、请求/持久化或DOM断言；该原子场景只要求此段明确断言，执行结果仍NOT_RUN

具体未覆盖：

- 必需断言与角色已完整映射，待合并实际执行证据。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0262`；本矩阵未合并运行结果。

### FE-AC-20261205-0263 · 原子断言：质量叠加说明缺来源且不误标

模块：图谱与证据；层：BUSINESS / ATOMIC_BUSINESS；角色：ADMIN。

入口：`/graph`（`graph-browse`）；实现：`PARTIALLY_IMPLEMENTED`；断言：`ASSERTION_VERIFIED`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；实际运行含隔离记录。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：开启质量叠加
4. S4：查看说明文本
5. S5：检查quality-flag节点

预期：

1. E1：说明隔离条数及缺完整来源身份
2. E2：quality-flag数量0
3. E3：不按相同行键猜测实体

源码：[web/src/views/graph/browse/GraphBrowsePage.vue](../../../web/src/views/graph/browse/GraphBrowsePage.vue)（行1）。

契约文档：[docs/adr/0004-frozen-restore-and-fusion.md](../../../docs/adr/0004-frozen-restore-and-fusion.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [e2e/m3-browser-flow.spec.ts](../../../e2e/m3-browser-flow.spec.ts) · `m3-browser-flow.spec.ts › M3 browser flow, failure protection and responsive route smoke`；E2E / ASSERTION_VERIFIED；S[1, 2, 3, 4, 5] / E[1, 2, 3] / 角色['ADMIN']；正文行710–722；SHA-256 `8ab21df28b126e0667b06085a863ba603976d8f91b711ceb28d2b5a76fc98b39`。
  范围限制：已逐段读本段实际输入、请求/持久化或DOM断言；该原子场景只要求此段明确断言，执行结果仍NOT_RUN

具体未覆盖：

- 必需断言与角色已完整映射，待合并实际执行证据。

限制：本执行者未运行E2E/业务单测；候选不等于PASS；验证真实边界，不代表隔离实体高亮已实现。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0263`；本矩阵未合并运行结果。

### FE-AC-20261205-0264 · 原子断言：保存布局只写canvas且不改业务修订

模块：本体装配与建模；层：BUSINESS / ATOMIC_BUSINESS；角色：ADMIN。

入口：`/ontology/designer`（`designer`）；实现：`IMPLEMENTED`；断言：`ASSERTION_VERIFIED`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；WORKING画布节点可拖；mouse PointerEvents。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：拖动节点
4. S4：保存布局
5. S5：读回坐标和本体edit/current_revision

预期：

1. E1：只发PUT ontology/canvas
2. E2：坐标与拖动位置一致
3. E3：edit_revision/current_revision保持原值

源码：[web/src/views/ontology/designer/DesignerPage.vue](../../../web/src/views/ontology/designer/DesignerPage.vue)（行1000）。

契约文档：[docs/adr/0005-ontology-modeling-proposals.md](../../../docs/adr/0005-ontology-modeling-proposals.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [e2e/graph-capacity.spec.ts](../../../e2e/graph-capacity.spec.ts) · `graph-capacity.spec.ts › Designer real mouse PointerEvents: threshold, capture, Escape, cancel and layout-only save`；E2E / ASSERTION_VERIFIED；S[1, 2, 3, 4, 5] / E[1, 2, 3] / 角色['ADMIN']；正文行543–581；SHA-256 `d6da0053c36c98134ba50c3d709a1710dce4c048af91100ddbcb9ec55456c4d7`。
  范围限制：已逐段读本段实际输入、请求/持久化或DOM断言；该原子场景只要求此段明确断言，执行结果仍NOT_RUN

具体未覆盖：

- 必需断言与角色已完整映射，待合并实际执行证据。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0264`；本矩阵未合并运行结果。

### FE-AC-20261205-0265 · 原子断言：会话失效释放所有保护页且零重挂载

模块：导航、工作区与通用交互；层：BUSINESS / ATOMIC_BUSINESS；角色：ADMIN。

入口：`应用布局/跨页面`（`None`）；实现：`IMPLEMENTED`；断言：`ASSERTION_VERIFIED`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；多标签有活动和保留资产页；可触发失效。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：使会话真实失效
4. S4：等待登录恢复
5. S5：检查保护页面/弹窗/标签及detail请求

预期：

1. E1：保护页/弹窗/工作标签全部0
2. E2：失效后detail读取0，不重新挂载旧保护页

源码：[web/src/layout/AdminLayout.vue](../../../web/src/layout/AdminLayout.vue)（行1）；[web/src/layout/workspace/useWorkspace.ts](../../../web/src/layout/workspace/useWorkspace.ts)（行1）。

契约文档：[docs/development/workspace-tabs.md](../../../docs/development/workspace-tabs.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)；[docs/development/frontend-detail-audit-2026-12-05.md](../../../docs/development/frontend-detail-audit-2026-12-05.md)。

已读测试映射：

- [e2e/workspace-tabs.spec.ts](../../../e2e/workspace-tabs.spec.ts) · `workspace-tabs.spec.ts › session invalidation removes active and retained protected pages without remounting @workspace`；E2E / ASSERTION_VERIFIED；S[1, 2, 3, 4, 5] / E[1, 2] / 角色['ADMIN']；正文行266–292；SHA-256 `bd5ec0021cdab4e540ccc14ee3574004a73fb4a9542b647af944d74ddbcdfae1`。
  范围限制：已逐段读本段实际输入、请求/持久化或DOM断言；该原子场景只要求此段明确断言，执行结果仍NOT_RUN

具体未覆盖：

- 必需断言与角色已完整映射，待合并实际执行证据。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0265`；本矩阵未合并运行结果。

### FE-AC-20261205-0266 · 原子断言：非管理员可访问偏好且系统管理仍隐藏

模块：个人设置；层：BUSINESS / ATOMIC_BUSINESS；角色：VIEWER。

入口：`/account/preferences`（`account-preferences`）；实现：`IMPLEMENTED`；断言：`ASSERTION_VERIFIED`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；分别以EDITOR/VIEWER登录。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：打开偏好页
4. S4：查看多标签开关
5. S5：检查系统用户菜单

预期：

1. E1：多标签偏好开关可见
2. E2：用户管理菜单不可见，不授予系统权限

源码：[web/src/views/account/PreferencesPage.vue](../../../web/src/views/account/PreferencesPage.vue)（行1）。

契约文档：[docs/development/workspace-tabs.md](../../../docs/development/workspace-tabs.md)；[docs/adr/0002-account-auth.md](../../../docs/adr/0002-account-auth.md)。

已读测试映射：

- [e2e/workspace-tabs.spec.ts](../../../e2e/workspace-tabs.spec.ts) · `workspace-tabs.spec.ts › viewer workspace › personal preferences are available without system administration privileges @workspace`；E2E / ASSERTION_VERIFIED；S[1, 2, 3, 4, 5] / E[1, 2] / 角色['VIEWER']；正文行221–230；SHA-256 `bd5ec0021cdab4e540ccc14ee3574004a73fb4a9542b647af944d74ddbcdfae1`。
  范围限制：已逐段读本段实际输入、请求/持久化或DOM断言；该原子场景只要求此段明确断言，执行结果仍NOT_RUN

具体未覆盖：

- 必需断言与角色已完整映射，待合并实际执行证据。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0266`；本矩阵未合并运行结果。

### FE-AC-20261205-0267 · 原子断言：CSV部分解析去重与文档归档恢复

模块：文档知识库；层：BUSINESS / ATOMIC_BUSINESS；角色：ADMIN。

入口：`/knowledge-bases/:id`（`knowledge-base-detail`）；实现：`IMPLEMENTED`；断言：`ASSERTION_VERIFIED`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；包含CSV一有效一非法行的虚构文档。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：上传部分合法CSV
4. S4：同内容再上传
5. S5：归档后恢复并关键词检索

预期：

1. E1：显示部分完成和CSV错误但有效片段可关键词检索
2. E2：重复打开同doc不创建副本
3. E3：归档禁重处理，恢复后可搜第2行

源码：[web/src/views/knowledge/KnowledgeBaseDetailPage.vue](../../../web/src/views/knowledge/KnowledgeBaseDetailPage.vue)（行202）。

契约文档：[README.md](../../../README.md)；[docs/operations/configuration.md](../../../docs/operations/configuration.md)；[docs/development/usability-recovery-2026-12-03.md](../../../docs/development/usability-recovery-2026-12-03.md)。

已读测试映射：

- [e2e/knowledge-base.spec.ts](../../../e2e/knowledge-base.spec.ts) · `knowledge-base.spec.ts › CSV partial parsing, duplicate ingestion and document archive/restore preserve honest task state`；E2E / ASSERTION_VERIFIED；S[1, 2, 3, 4, 5] / E[1, 2, 3] / 角色['ADMIN']；正文行221–270；SHA-256 `d69d98badeb22092cc631e62eada24ad4fe023e17ad686180f4f098c18578d5d`。
  范围限制：已逐段读本段实际输入、请求/持久化或DOM断言；该原子场景只要求此段明确断言，执行结果仍NOT_RUN

具体未覆盖：

- 必需断言与角色已完整映射，待合并实际执行证据。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0267`；本矩阵未合并运行结果。

### FE-AC-20261205-0268 · 原子断言：检索证据转义、原命中与关闭焦点

模块：文档知识库；层：BUSINESS / ATOMIC_BUSINESS；角色：ADMIN。

入口：`/knowledge-bases/:id/search`（`knowledge-base-search`）；实现：`IMPLEMENTED`；断言：`ASSERTION_VERIFIED`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；Markdown含HTML标记；已有关键词命中。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：打开命中证据
4. S4：核对高亮与命中原文
5. S5：关闭证据抽屉

预期：

1. E1：高亮textContent等于命中文本
2. E2：HTML不执行注入
3. E3：关闭回原按钮与同查询URL且命中保留

源码：[web/src/views/knowledge/KnowledgeSearchPage.vue](../../../web/src/views/knowledge/KnowledgeSearchPage.vue)（行215）；[web/src/views/knowledge/KnowledgeSearchPage.vue](../../../web/src/views/knowledge/KnowledgeSearchPage.vue)（行219）。

契约文档：[README.md](../../../README.md)；[docs/operations/configuration.md](../../../docs/operations/configuration.md)；[docs/development/usability-recovery-2026-12-03.md](../../../docs/development/usability-recovery-2026-12-03.md)。

已读测试映射：

- [e2e/knowledge-base.spec.ts](../../../e2e/knowledge-base.spec.ts) · `knowledge-base.spec.ts › real default-service flow: create, raw upload, keyword evidence, VIEWER and archive/restore`；E2E / ASSERTION_VERIFIED；S[1, 2, 3, 4, 5] / E[1, 2, 3] / 角色['ADMIN']；正文行124–159；SHA-256 `d69d98badeb22092cc631e62eada24ad4fe023e17ad686180f4f098c18578d5d`。
  范围限制：已逐段读本段实际输入、请求/持久化或DOM断言；该原子场景只要求此段明确断言，执行结果仍NOT_RUN

具体未覆盖：

- 必需断言与角色已完整映射，待合并实际执行证据。

限制：本执行者未运行E2E/业务单测；候选不等于PASS。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0268`；本矩阵未合并运行结果。

### FE-AC-20261205-0269 · 原子断言：建模计划确认后按摘要应用到草稿

模块：本体装配与建模；层：BUSINESS / ATOMIC_BUSINESS；角色：ADMIN。

入口：`/ontology/designer`（`designer`）；实现：`IMPLEMENTED`；断言：`ASSERTION_VERIFIED`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；合成模型候选已校验can_apply=true。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：校验后观察应用按钮
4. S4：明确确认计划
5. S5：应用并读回本体/引用

预期：

1. E1：确认前应用disabled，确认后enabled
2. E2：请求If-Match/idempotency-key及accepted_plan_digest准确
3. E3：收据APPLIED_TO_DRAFT且本体DRAFT/引用更新

源码：[web/src/views/ontology/designer/DesignerPage.vue](../../../web/src/views/ontology/designer/DesignerPage.vue)（行1）；[web/src/views/ontology/designer/components/modeling/AiModeling.vue](../../../web/src/views/ontology/designer/components/modeling/AiModeling.vue)（行1）。

契约文档：[docs/adr/0005-ontology-modeling-proposals.md](../../../docs/adr/0005-ontology-modeling-proposals.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [e2e/ontology-modeling.browser.ts](../../../e2e/ontology-modeling.browser.ts) · `ontology-modeling.browser.ts › real backend with local synthetic model: generate validate confirm apply and refresh draft references`；E2E / ASSERTION_VERIFIED；S[1, 2, 3, 4, 5] / E[1, 2, 3] / 角色['ADMIN']；正文行103–141；SHA-256 `43dac8a683a90f1343bd231a60a04c3f09f68cbacf9c322f35f592ba8730ef88`。
  范围限制：已逐段读本段实际输入、请求/持久化或DOM断言；该原子场景只要求此段明确断言，执行结果仍NOT_RUN

具体未覆盖：

- 必需断言与角色已完整映射，待合并实际执行证据。

限制：本执行者未运行E2E/业务单测；候选不等于PASS；此用例为本地合成模型协议，不证明真实模型效果。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0269`；本矩阵未合并运行结果。

### FE-AC-20261205-0033 · 页面入口、标题与基础读取

模块：登录与账号；层：SMOKE / PAGE_SMOKE；角色：ANONYMOUS。

入口：`/login`（`login`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；隔离账号与该页面所需对象。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：深链接打开页面
4. S4：等待基础数据并查看标题/对象
5. S5：刷新及返回

预期：

1. E1：路由渲染对应正式页面，角色/对象前提正确
2. E2：入口不等于全部动作通过

源码：[web/src/views/auth/LoginPage.vue](../../../web/src/views/auth/LoginPage.vue)（行1）。

契约文档：[docs/adr/0002-account-auth.md](../../../docs/adr/0002-account-auth.md)；[docs/operations/configuration.md](../../../docs/operations/configuration.md)；[docs/adr/0007-browser-session-storage-proposal.md](../../../docs/adr/0007-browser-session-storage-proposal.md)。

已读测试映射：

- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1440x900 › @routes @real-api › test_A01_public_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ANONYMOUS']；正文行215–232；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。
- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1920x1080 › @routes @real-api › test_A01_public_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ANONYMOUS']；正文行215–232；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。

具体未覆盖：

- S5 · ANONYMOUS：待补的具体行为/结果：以ANONYMOUS身份完成并断言“刷新及返回”。
- E2 · ANONYMOUS：待补的具体行为/结果：以ANONYMOUS身份完成并断言“入口不等于全部动作通过”。

限制：只验证入口基础渲染，不能作为该页业务操作通过证据；E2是覆盖口径声明，不是可执行产品断言；刷新/返回没有由这组route测试断言。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0033`；本矩阵未合并运行结果。

### FE-AC-20261205-0034 · 页面入口、标题与基础读取

模块：登录与账号；层：SMOKE / PAGE_SMOKE；角色：ANONYMOUS。

入口：`/register`（`register`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；隔离账号与该页面所需对象。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：深链接打开页面
4. S4：等待基础数据并查看标题/对象
5. S5：刷新及返回

预期：

1. E1：路由渲染对应正式页面，角色/对象前提正确
2. E2：入口不等于全部动作通过

源码：[web/src/views/auth/RegisterPage.vue](../../../web/src/views/auth/RegisterPage.vue)（行1）。

契约文档：[docs/adr/0002-account-auth.md](../../../docs/adr/0002-account-auth.md)；[docs/operations/configuration.md](../../../docs/operations/configuration.md)；[docs/adr/0007-browser-session-storage-proposal.md](../../../docs/adr/0007-browser-session-storage-proposal.md)。

已读测试映射：

- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1440x900 › @routes @real-api › test_A02_public_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ANONYMOUS']；正文行215–232；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。
- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1920x1080 › @routes @real-api › test_A02_public_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ANONYMOUS']；正文行215–232；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。

具体未覆盖：

- S5 · ANONYMOUS：待补的具体行为/结果：以ANONYMOUS身份完成并断言“刷新及返回”。
- E2 · ANONYMOUS：待补的具体行为/结果：以ANONYMOUS身份完成并断言“入口不等于全部动作通过”。

限制：只验证入口基础渲染，不能作为该页业务操作通过证据；E2是覆盖口径声明，不是可执行产品断言；刷新/返回没有由这组route测试断言。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0034`；本矩阵未合并运行结果。

### FE-AC-20261205-0035 · 页面入口、标题与基础读取

模块：错误与身份恢复；层：SMOKE / PAGE_SMOKE；角色：ANONYMOUS。

入口：`/identity-unavailable`（`identity-unavailable`）；实现：`IMPLEMENTED`；断言：`NO_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；隔离账号与该页面所需对象。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：深链接打开页面
4. S4：等待基础数据并查看标题/对象
5. S5：刷新及返回

预期：

1. E1：路由渲染对应正式页面，角色/对象前提正确
2. E2：入口不等于全部动作通过

源码：[web/src/views/errors/IdentityUnavailablePage.vue](../../../web/src/views/errors/IdentityUnavailablePage.vue)（行1）。

契约文档：[docs/development/usability-recovery-2026-12-03.md](../../../docs/development/usability-recovery-2026-12-03.md)。

已读测试映射：

- 无足够断言；已审阅，不等于未处理。

具体未覆盖：

- S3 · ANONYMOUS：待补的具体行为/结果：以ANONYMOUS身份完成并断言“深链接打开页面”。
- S4 · ANONYMOUS：待补的具体行为/结果：以ANONYMOUS身份完成并断言“等待基础数据并查看标题/对象”。
- S5 · ANONYMOUS：待补的具体行为/结果：以ANONYMOUS身份完成并断言“刷新及返回”。
- E1 · ANONYMOUS：待补的具体行为/结果：以ANONYMOUS身份完成并断言“路由渲染对应正式页面，角色/对象前提正确”。
- E2 · ANONYMOUS：待补的具体行为/结果：以ANONYMOUS身份完成并断言“入口不等于全部动作通过”。

缺口结论：identity-unavailable不在42页route E2E矩阵；身份恢复组件断言见0030，不能冒充真实深链接/刷新/返回冒烟。

限制：只验证入口基础渲染，不能作为该页业务操作通过证据；E2是覆盖口径声明，不是可执行产品断言；刷新/返回没有由这组route测试断言。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0035`；本矩阵未合并运行结果。

### FE-AC-20261205-0036 · 页面入口、标题与基础读取

模块：登录与账号；层：SMOKE / PAGE_SMOKE；角色：ANONYMOUS。

入口：`/forgot-password`（`forgot-password`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；隔离账号与该页面所需对象。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：深链接打开页面
4. S4：等待基础数据并查看标题/对象
5. S5：刷新及返回

预期：

1. E1：路由渲染对应正式页面，角色/对象前提正确
2. E2：入口不等于全部动作通过

源码：[web/src/views/auth/ForgotPasswordPage.vue](../../../web/src/views/auth/ForgotPasswordPage.vue)（行1）。

契约文档：[docs/adr/0002-account-auth.md](../../../docs/adr/0002-account-auth.md)；[docs/operations/configuration.md](../../../docs/operations/configuration.md)；[docs/adr/0007-browser-session-storage-proposal.md](../../../docs/adr/0007-browser-session-storage-proposal.md)。

已读测试映射：

- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1440x900 › @routes @real-api › test_A03_public_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ANONYMOUS']；正文行215–232；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。
- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1920x1080 › @routes @real-api › test_A03_public_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ANONYMOUS']；正文行215–232；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。

具体未覆盖：

- S5 · ANONYMOUS：待补的具体行为/结果：以ANONYMOUS身份完成并断言“刷新及返回”。
- E2 · ANONYMOUS：待补的具体行为/结果：以ANONYMOUS身份完成并断言“入口不等于全部动作通过”。

限制：只验证入口基础渲染，不能作为该页业务操作通过证据；E2是覆盖口径声明，不是可执行产品断言；刷新/返回没有由这组route测试断言。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0036`；本矩阵未合并运行结果。

### FE-AC-20261205-0037 · 页面入口、标题与基础读取

模块：登录与账号；层：SMOKE / PAGE_SMOKE；角色：ANONYMOUS。

入口：`/reset-password`（`reset-password`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；隔离账号与该页面所需对象。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：深链接打开页面
4. S4：等待基础数据并查看标题/对象
5. S5：刷新及返回

预期：

1. E1：路由渲染对应正式页面，角色/对象前提正确
2. E2：入口不等于全部动作通过

源码：[web/src/views/auth/ResetPasswordPage.vue](../../../web/src/views/auth/ResetPasswordPage.vue)（行1）。

契约文档：[docs/adr/0002-account-auth.md](../../../docs/adr/0002-account-auth.md)；[docs/operations/configuration.md](../../../docs/operations/configuration.md)；[docs/adr/0007-browser-session-storage-proposal.md](../../../docs/adr/0007-browser-session-storage-proposal.md)。

已读测试映射：

- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1440x900 › @routes @real-api › test_A04_public_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ANONYMOUS']；正文行215–232；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。
- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1920x1080 › @routes @real-api › test_A04_public_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ANONYMOUS']；正文行215–232；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。

具体未覆盖：

- S5 · ANONYMOUS：待补的具体行为/结果：以ANONYMOUS身份完成并断言“刷新及返回”。
- E2 · ANONYMOUS：待补的具体行为/结果：以ANONYMOUS身份完成并断言“入口不等于全部动作通过”。

限制：只验证入口基础渲染，不能作为该页业务操作通过证据；E2是覆盖口径声明，不是可执行产品断言；刷新/返回没有由这组route测试断言。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0037`；本矩阵未合并运行结果。

### FE-AC-20261205-0038 · 页面入口、标题与基础读取

模块：工作台；层：SMOKE / PAGE_SMOKE；角色：ADMIN / EDITOR / VIEWER。

入口：`/`（`dashboard`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；隔离账号与该页面所需对象。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：深链接打开页面
4. S4：等待基础数据并查看标题/对象
5. S5：刷新及返回

预期：

1. E1：路由渲染对应正式页面，角色/对象前提正确
2. E2：入口不等于全部动作通过

源码：[web/src/views/dashboard/DashboardPage.vue](../../../web/src/views/dashboard/DashboardPage.vue)（行1）。

契约文档：[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)；[docs/development/usability-recovery-2026-12-03.md](../../../docs/development/usability-recovery-2026-12-03.md)。

已读测试映射：

- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1440x900 › @routes @real-api › test_W01_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。
- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1920x1080 › @routes @real-api › test_W01_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。

具体未覆盖：

- S3 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“深链接打开页面”的完整断言。
- S4 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“等待基础数据并查看标题/对象”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“刷新及返回”。
- E1 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“路由渲染对应正式页面，角色/对象前提正确”的完整断言。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“入口不等于全部动作通过”。

限制：只验证入口基础渲染，不能作为该页业务操作通过证据；E2是覆盖口径声明，不是可执行产品断言；刷新/返回没有由这组route测试断言。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0038`；本矩阵未合并运行结果。

### FE-AC-20261205-0039 · 页面入口、标题与基础读取

模块：文档知识库；层：SMOKE / PAGE_SMOKE；角色：ADMIN / EDITOR / VIEWER。

入口：`/knowledge-bases`（`knowledge-bases`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；隔离账号与该页面所需对象。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：深链接打开页面
4. S4：等待基础数据并查看标题/对象
5. S5：刷新及返回

预期：

1. E1：路由渲染对应正式页面，角色/对象前提正确
2. E2：入口不等于全部动作通过

源码：[web/src/views/knowledge/KnowledgeBaseListPage.vue](../../../web/src/views/knowledge/KnowledgeBaseListPage.vue)（行1）。

契约文档：[README.md](../../../README.md)；[docs/operations/configuration.md](../../../docs/operations/configuration.md)；[docs/development/usability-recovery-2026-12-03.md](../../../docs/development/usability-recovery-2026-12-03.md)。

已读测试映射：

- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1440x900 › @routes @real-api › test_K01_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。
- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1920x1080 › @routes @real-api › test_K01_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。

具体未覆盖：

- S3 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“深链接打开页面”的完整断言。
- S4 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“等待基础数据并查看标题/对象”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“刷新及返回”。
- E1 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“路由渲染对应正式页面，角色/对象前提正确”的完整断言。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“入口不等于全部动作通过”。

限制：只验证入口基础渲染，不能作为该页业务操作通过证据；E2是覆盖口径声明，不是可执行产品断言；刷新/返回没有由这组route测试断言。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0039`；本矩阵未合并运行结果。

### FE-AC-20261205-0040 · 页面入口、标题与基础读取

模块：文档知识库；层：SMOKE / PAGE_SMOKE；角色：ADMIN / EDITOR / VIEWER。

入口：`/knowledge-bases/:id`（`knowledge-base-detail`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；隔离账号与该页面所需对象。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：深链接打开页面
4. S4：等待基础数据并查看标题/对象
5. S5：刷新及返回

预期：

1. E1：路由渲染对应正式页面，角色/对象前提正确
2. E2：入口不等于全部动作通过

源码：[web/src/views/knowledge/KnowledgeBaseDetailPage.vue](../../../web/src/views/knowledge/KnowledgeBaseDetailPage.vue)（行1）。

契约文档：[README.md](../../../README.md)；[docs/operations/configuration.md](../../../docs/operations/configuration.md)；[docs/development/usability-recovery-2026-12-03.md](../../../docs/development/usability-recovery-2026-12-03.md)。

已读测试映射：

- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1440x900 › @routes @real-api › test_K02_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。
- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1920x1080 › @routes @real-api › test_K02_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。

具体未覆盖：

- S3 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“深链接打开页面”的完整断言。
- S4 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“等待基础数据并查看标题/对象”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“刷新及返回”。
- E1 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“路由渲染对应正式页面，角色/对象前提正确”的完整断言。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“入口不等于全部动作通过”。

限制：只验证入口基础渲染，不能作为该页业务操作通过证据；E2是覆盖口径声明，不是可执行产品断言；刷新/返回没有由这组route测试断言。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0040`；本矩阵未合并运行结果。

### FE-AC-20261205-0041 · 页面入口、标题与基础读取

模块：文档知识库；层：SMOKE / PAGE_SMOKE；角色：ADMIN / EDITOR / VIEWER。

入口：`/knowledge-bases/:id/search`（`knowledge-base-search`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；隔离账号与该页面所需对象。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：深链接打开页面
4. S4：等待基础数据并查看标题/对象
5. S5：刷新及返回

预期：

1. E1：路由渲染对应正式页面，角色/对象前提正确
2. E2：入口不等于全部动作通过

源码：[web/src/views/knowledge/KnowledgeSearchPage.vue](../../../web/src/views/knowledge/KnowledgeSearchPage.vue)（行1）。

契约文档：[README.md](../../../README.md)；[docs/operations/configuration.md](../../../docs/operations/configuration.md)；[docs/development/usability-recovery-2026-12-03.md](../../../docs/development/usability-recovery-2026-12-03.md)。

已读测试映射：

- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1440x900 › @routes @real-api › test_K03_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。
- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1920x1080 › @routes @real-api › test_K03_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。

具体未覆盖：

- S3 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“深链接打开页面”的完整断言。
- S4 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“等待基础数据并查看标题/对象”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“刷新及返回”。
- E1 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“路由渲染对应正式页面，角色/对象前提正确”的完整断言。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“入口不等于全部动作通过”。

限制：只验证入口基础渲染，不能作为该页业务操作通过证据；E2是覆盖口径声明，不是可执行产品断言；刷新/返回没有由这组route测试断言。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0041`；本矩阵未合并运行结果。

### FE-AC-20261205-0042 · 页面入口、标题与基础读取

模块：本体装配与建模；层：SMOKE / PAGE_SMOKE；角色：ADMIN / EDITOR / VIEWER。

入口：`/ontology/ontologies`（`ontologies`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；隔离账号与该页面所需对象。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：深链接打开页面
4. S4：等待基础数据并查看标题/对象
5. S5：刷新及返回

预期：

1. E1：路由渲染对应正式页面，角色/对象前提正确
2. E2：入口不等于全部动作通过

源码：[web/src/views/ontology/ontologies/OntologiesPage.vue](../../../web/src/views/ontology/ontologies/OntologiesPage.vue)（行1）。

契约文档：[docs/adr/0005-ontology-modeling-proposals.md](../../../docs/adr/0005-ontology-modeling-proposals.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1440x900 › @routes @real-api › test_O01_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。
- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1920x1080 › @routes @real-api › test_O01_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。

具体未覆盖：

- S3 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“深链接打开页面”的完整断言。
- S4 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“等待基础数据并查看标题/对象”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“刷新及返回”。
- E1 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“路由渲染对应正式页面，角色/对象前提正确”的完整断言。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“入口不等于全部动作通过”。

限制：只验证入口基础渲染，不能作为该页业务操作通过证据；E2是覆盖口径声明，不是可执行产品断言；刷新/返回没有由这组route测试断言。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0042`；本矩阵未合并运行结果。

### FE-AC-20261205-0043 · 页面入口、标题与基础读取

模块：语义资产；层：SMOKE / PAGE_SMOKE；角色：ADMIN / EDITOR / VIEWER。

入口：`/ontology/namespaces`（`namespaces`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；隔离账号与该页面所需对象。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：深链接打开页面
4. S4：等待基础数据并查看标题/对象
5. S5：刷新及返回

预期：

1. E1：路由渲染对应正式页面，角色/对象前提正确
2. E2：入口不等于全部动作通过

源码：[web/src/views/semantic-assets/namespaces/NamespacesPage.vue](../../../web/src/views/semantic-assets/namespaces/NamespacesPage.vue)（行1）。

契约文档：[docs/development/workspace-tabs.md](../../../docs/development/workspace-tabs.md)；[docs/development/ontology-standard-mapping.md](../../../docs/development/ontology-standard-mapping.md)。

已读测试映射：

- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1440x900 › @routes @real-api › test_O06_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。
- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1920x1080 › @routes @real-api › test_O06_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。

具体未覆盖：

- S3 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“深链接打开页面”的完整断言。
- S4 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“等待基础数据并查看标题/对象”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“刷新及返回”。
- E1 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“路由渲染对应正式页面，角色/对象前提正确”的完整断言。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“入口不等于全部动作通过”。

限制：只验证入口基础渲染，不能作为该页业务操作通过证据；E2是覆盖口径声明，不是可执行产品断言；刷新/返回没有由这组route测试断言。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0043`；本矩阵未合并运行结果。

### FE-AC-20261205-0044 · 页面入口、标题与基础读取

模块：语义资产；层：SMOKE / PAGE_SMOKE；角色：ADMIN / EDITOR / VIEWER。

入口：`/ontology/entity-types`（`entity-types`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；隔离账号与该页面所需对象。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：深链接打开页面
4. S4：等待基础数据并查看标题/对象
5. S5：刷新及返回

预期：

1. E1：路由渲染对应正式页面，角色/对象前提正确
2. E2：入口不等于全部动作通过

源码：[web/src/views/semantic-assets/entity-types/EntityTypesPage.vue](../../../web/src/views/semantic-assets/entity-types/EntityTypesPage.vue)（行1）。

契约文档：[docs/development/workspace-tabs.md](../../../docs/development/workspace-tabs.md)；[docs/development/ontology-standard-mapping.md](../../../docs/development/ontology-standard-mapping.md)。

已读测试映射：

- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1440x900 › @routes @real-api › test_O02_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。
- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1920x1080 › @routes @real-api › test_O02_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。

具体未覆盖：

- S3 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“深链接打开页面”的完整断言。
- S4 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“等待基础数据并查看标题/对象”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“刷新及返回”。
- E1 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“路由渲染对应正式页面，角色/对象前提正确”的完整断言。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“入口不等于全部动作通过”。

限制：只验证入口基础渲染，不能作为该页业务操作通过证据；E2是覆盖口径声明，不是可执行产品断言；刷新/返回没有由这组route测试断言。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0044`；本矩阵未合并运行结果。

### FE-AC-20261205-0045 · 页面入口、标题与基础读取

模块：语义资产；层：SMOKE / PAGE_SMOKE；角色：ADMIN / EDITOR / VIEWER。

入口：`/ontology/entity-types/:id`（`entity-detail`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；隔离账号与该页面所需对象。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：深链接打开页面
4. S4：等待基础数据并查看标题/对象
5. S5：刷新及返回

预期：

1. E1：路由渲染对应正式页面，角色/对象前提正确
2. E2：入口不等于全部动作通过

源码：[web/src/views/semantic-assets/entity-types/EntityTypeDetailPage.vue](../../../web/src/views/semantic-assets/entity-types/EntityTypeDetailPage.vue)（行1）。

契约文档：[docs/development/workspace-tabs.md](../../../docs/development/workspace-tabs.md)；[docs/development/ontology-standard-mapping.md](../../../docs/development/ontology-standard-mapping.md)。

已读测试映射：

- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1440x900 › @routes @real-api › test_O03_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。
- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1920x1080 › @routes @real-api › test_O03_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。

具体未覆盖：

- S3 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“深链接打开页面”的完整断言。
- S4 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“等待基础数据并查看标题/对象”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“刷新及返回”。
- E1 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“路由渲染对应正式页面，角色/对象前提正确”的完整断言。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“入口不等于全部动作通过”。

限制：只验证入口基础渲染，不能作为该页业务操作通过证据；E2是覆盖口径声明，不是可执行产品断言；刷新/返回没有由这组route测试断言。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0045`；本矩阵未合并运行结果。

### FE-AC-20261205-0046 · 页面入口、标题与基础读取

模块：语义资产；层：SMOKE / PAGE_SMOKE；角色：ADMIN / EDITOR / VIEWER。

入口：`/ontology/relation-types`（`relation-types`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；隔离账号与该页面所需对象。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：深链接打开页面
4. S4：等待基础数据并查看标题/对象
5. S5：刷新及返回

预期：

1. E1：路由渲染对应正式页面，角色/对象前提正确
2. E2：入口不等于全部动作通过

源码：[web/src/views/semantic-assets/relation-types/RelationTypesPage.vue](../../../web/src/views/semantic-assets/relation-types/RelationTypesPage.vue)（行1）。

契约文档：[docs/development/workspace-tabs.md](../../../docs/development/workspace-tabs.md)；[docs/development/ontology-standard-mapping.md](../../../docs/development/ontology-standard-mapping.md)。

已读测试映射：

- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1440x900 › @routes @real-api › test_O04_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。
- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1920x1080 › @routes @real-api › test_O04_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。

具体未覆盖：

- S3 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“深链接打开页面”的完整断言。
- S4 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“等待基础数据并查看标题/对象”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“刷新及返回”。
- E1 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“路由渲染对应正式页面，角色/对象前提正确”的完整断言。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“入口不等于全部动作通过”。

限制：只验证入口基础渲染，不能作为该页业务操作通过证据；E2是覆盖口径声明，不是可执行产品断言；刷新/返回没有由这组route测试断言。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0046`；本矩阵未合并运行结果。

### FE-AC-20261205-0047 · 页面入口、标题与基础读取

模块：语义资产；层：SMOKE / PAGE_SMOKE；角色：ADMIN / EDITOR / VIEWER。

入口：`/ontology/relation-types/:id`（`relation-detail`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；隔离账号与该页面所需对象。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：深链接打开页面
4. S4：等待基础数据并查看标题/对象
5. S5：刷新及返回

预期：

1. E1：路由渲染对应正式页面，角色/对象前提正确
2. E2：入口不等于全部动作通过

源码：[web/src/views/semantic-assets/relation-types/RelationTypeDetailPage.vue](../../../web/src/views/semantic-assets/relation-types/RelationTypeDetailPage.vue)（行1）。

契约文档：[docs/development/workspace-tabs.md](../../../docs/development/workspace-tabs.md)；[docs/development/ontology-standard-mapping.md](../../../docs/development/ontology-standard-mapping.md)。

已读测试映射：

- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1440x900 › @routes @real-api › test_O05_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。
- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1920x1080 › @routes @real-api › test_O05_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。

具体未覆盖：

- S3 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“深链接打开页面”的完整断言。
- S4 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“等待基础数据并查看标题/对象”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“刷新及返回”。
- E1 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“路由渲染对应正式页面，角色/对象前提正确”的完整断言。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“入口不等于全部动作通过”。

限制：只验证入口基础渲染，不能作为该页业务操作通过证据；E2是覆盖口径声明，不是可执行产品断言；刷新/返回没有由这组route测试断言。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0047`；本矩阵未合并运行结果。

### FE-AC-20261205-0048 · 页面入口、标题与基础读取

模块：语义资产；层：SMOKE / PAGE_SMOKE；角色：ADMIN / EDITOR / VIEWER。

入口：`/ontology/domains`（`domains`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；隔离账号与该页面所需对象。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：深链接打开页面
4. S4：等待基础数据并查看标题/对象
5. S5：刷新及返回

预期：

1. E1：路由渲染对应正式页面，角色/对象前提正确
2. E2：入口不等于全部动作通过

源码：[web/src/views/semantic-assets/business-domains/BusinessDomainsPage.vue](../../../web/src/views/semantic-assets/business-domains/BusinessDomainsPage.vue)（行1）。

契约文档：[docs/development/workspace-tabs.md](../../../docs/development/workspace-tabs.md)；[docs/development/ontology-standard-mapping.md](../../../docs/development/ontology-standard-mapping.md)。

已读测试映射：

- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1440x900 › @routes @real-api › test_O07_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。
- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1920x1080 › @routes @real-api › test_O07_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。

具体未覆盖：

- S3 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“深链接打开页面”的完整断言。
- S4 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“等待基础数据并查看标题/对象”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“刷新及返回”。
- E1 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“路由渲染对应正式页面，角色/对象前提正确”的完整断言。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“入口不等于全部动作通过”。

限制：只验证入口基础渲染，不能作为该页业务操作通过证据；E2是覆盖口径声明，不是可执行产品断言；刷新/返回没有由这组route测试断言。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0048`；本矩阵未合并运行结果。

### FE-AC-20261205-0049 · 页面入口、标题与基础读取

模块：本体装配与建模；层：SMOKE / PAGE_SMOKE；角色：ADMIN / EDITOR / VIEWER。

入口：`/ontology/designer`（`designer`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；隔离账号与该页面所需对象。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：深链接打开页面
4. S4：等待基础数据并查看标题/对象
5. S5：刷新及返回

预期：

1. E1：路由渲染对应正式页面，角色/对象前提正确
2. E2：入口不等于全部动作通过

源码：[web/src/views/ontology/designer/DesignerPage.vue](../../../web/src/views/ontology/designer/DesignerPage.vue)（行1）。

契约文档：[docs/adr/0005-ontology-modeling-proposals.md](../../../docs/adr/0005-ontology-modeling-proposals.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1440x900 › @routes @real-api › test_O08_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。
- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1920x1080 › @routes @real-api › test_O08_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。

具体未覆盖：

- S3 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“深链接打开页面”的完整断言。
- S4 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“等待基础数据并查看标题/对象”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“刷新及返回”。
- E1 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“路由渲染对应正式页面，角色/对象前提正确”的完整断言。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“入口不等于全部动作通过”。

限制：只验证入口基础渲染，不能作为该页业务操作通过证据；E2是覆盖口径声明，不是可执行产品断言；刷新/返回没有由这组route测试断言。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0049`；本矩阵未合并运行结果。

### FE-AC-20261205-0050 · 页面入口、标题与基础读取

模块：数据接入；层：SMOKE / PAGE_SMOKE；角色：ADMIN / EDITOR / VIEWER。

入口：`/datasources`（`datasources`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；隔离账号与该页面所需对象。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：深链接打开页面
4. S4：等待基础数据并查看标题/对象
5. S5：刷新及返回

预期：

1. E1：路由渲染对应正式页面，角色/对象前提正确
2. E2：入口不等于全部动作通过

源码：[web/src/views/data-integration/sources/DataSourcesPage.vue](../../../web/src/views/data-integration/sources/DataSourcesPage.vue)（行1）。

契约文档：[docs/operations/configuration.md](../../../docs/operations/configuration.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1440x900 › @routes @real-api › test_D01_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。
- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1920x1080 › @routes @real-api › test_D01_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。

具体未覆盖：

- S3 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“深链接打开页面”的完整断言。
- S4 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“等待基础数据并查看标题/对象”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“刷新及返回”。
- E1 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“路由渲染对应正式页面，角色/对象前提正确”的完整断言。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“入口不等于全部动作通过”。

限制：只验证入口基础渲染，不能作为该页业务操作通过证据；E2是覆盖口径声明，不是可执行产品断言；刷新/返回没有由这组route测试断言。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0050`；本矩阵未合并运行结果。

### FE-AC-20261205-0051 · 页面入口、标题与基础读取

模块：数据接入；层：SMOKE / PAGE_SMOKE；角色：ADMIN / EDITOR / VIEWER。

入口：`/datasources/catalog`（`data-catalog`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；隔离账号与该页面所需对象。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：深链接打开页面
4. S4：等待基础数据并查看标题/对象
5. S5：刷新及返回

预期：

1. E1：路由渲染对应正式页面，角色/对象前提正确
2. E2：入口不等于全部动作通过

源码：[web/src/views/data-integration/catalog/DataCatalogPage.vue](../../../web/src/views/data-integration/catalog/DataCatalogPage.vue)（行1）。

契约文档：[docs/operations/configuration.md](../../../docs/operations/configuration.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1440x900 › @routes @real-api › test_D02_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。
- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1920x1080 › @routes @real-api › test_D02_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。

具体未覆盖：

- S3 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“深链接打开页面”的完整断言。
- S4 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“等待基础数据并查看标题/对象”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“刷新及返回”。
- E1 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“路由渲染对应正式页面，角色/对象前提正确”的完整断言。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“入口不等于全部动作通过”。

限制：只验证入口基础渲染，不能作为该页业务操作通过证据；E2是覆盖口径声明，不是可执行产品断言；刷新/返回没有由这组route测试断言。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0051`；本矩阵未合并运行结果。

### FE-AC-20261205-0052 · 页面入口、标题与基础读取

模块：数据接入；层：SMOKE / PAGE_SMOKE；角色：ADMIN / EDITOR / VIEWER。

入口：`/datasources/preview`（`sample-preview`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；隔离账号与该页面所需对象。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：深链接打开页面
4. S4：等待基础数据并查看标题/对象
5. S5：刷新及返回

预期：

1. E1：路由渲染对应正式页面，角色/对象前提正确
2. E2：入口不等于全部动作通过

源码：[web/src/views/data-integration/catalog/preview/SamplePreviewPage.vue](../../../web/src/views/data-integration/catalog/preview/SamplePreviewPage.vue)（行1）。

契约文档：[docs/operations/configuration.md](../../../docs/operations/configuration.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1440x900 › @routes @real-api › test_D03_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。
- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1920x1080 › @routes @real-api › test_D03_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。

具体未覆盖：

- S3 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“深链接打开页面”的完整断言。
- S4 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“等待基础数据并查看标题/对象”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“刷新及返回”。
- E1 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“路由渲染对应正式页面，角色/对象前提正确”的完整断言。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“入口不等于全部动作通过”。

限制：只验证入口基础渲染，不能作为该页业务操作通过证据；E2是覆盖口径声明，不是可执行产品断言；刷新/返回没有由这组route测试断言。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0052`；本矩阵未合并运行结果。

### FE-AC-20261205-0053 · 页面入口、标题与基础读取

模块：映射与抽取；层：SMOKE / PAGE_SMOKE；角色：ADMIN / EDITOR / VIEWER。

入口：`/extraction`（`mapping-wizard`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；隔离账号与该页面所需对象。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：深链接打开页面
4. S4：等待基础数据并查看标题/对象
5. S5：刷新及返回

预期：

1. E1：路由渲染对应正式页面，角色/对象前提正确
2. E2：入口不等于全部动作通过

源码：[web/src/views/data-integration/mapping/MappingWorkbenchPage.vue](../../../web/src/views/data-integration/mapping/MappingWorkbenchPage.vue)（行1）。

契约文档：[docs/development/mapping-extraction-canvas.md](../../../docs/development/mapping-extraction-canvas.md)；[docs/adr/0006-extraction-task-ownership.md](../../../docs/adr/0006-extraction-task-ownership.md)。

已读测试映射：

- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1440x900 › @routes @real-api › test_M01_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。
- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1920x1080 › @routes @real-api › test_M01_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。

具体未覆盖：

- S3 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“深链接打开页面”的完整断言。
- S4 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“等待基础数据并查看标题/对象”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“刷新及返回”。
- E1 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“路由渲染对应正式页面，角色/对象前提正确”的完整断言。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“入口不等于全部动作通过”。

限制：只验证入口基础渲染，不能作为该页业务操作通过证据；E2是覆盖口径声明，不是可执行产品断言；刷新/返回没有由这组route测试断言。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0053`；本矩阵未合并运行结果。

### FE-AC-20261205-0054 · 页面入口、标题与基础读取

模块：映射与抽取；层：SMOKE / PAGE_SMOKE；角色：ADMIN / EDITOR / VIEWER。

入口：`/extraction/runs`（`extraction-runs`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；隔离账号与该页面所需对象。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：深链接打开页面
4. S4：等待基础数据并查看标题/对象
5. S5：刷新及返回

预期：

1. E1：路由渲染对应正式页面，角色/对象前提正确
2. E2：入口不等于全部动作通过

源码：[web/src/views/data-integration/runs/ExtractionRunsPage.vue](../../../web/src/views/data-integration/runs/ExtractionRunsPage.vue)（行1）。

契约文档：[docs/development/mapping-extraction-canvas.md](../../../docs/development/mapping-extraction-canvas.md)；[docs/adr/0006-extraction-task-ownership.md](../../../docs/adr/0006-extraction-task-ownership.md)。

已读测试映射：

- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1440x900 › @routes @real-api › test_M03_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。
- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1920x1080 › @routes @real-api › test_M03_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。

具体未覆盖：

- S3 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“深链接打开页面”的完整断言。
- S4 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“等待基础数据并查看标题/对象”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“刷新及返回”。
- E1 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“路由渲染对应正式页面，角色/对象前提正确”的完整断言。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“入口不等于全部动作通过”。

限制：只验证入口基础渲染，不能作为该页业务操作通过证据；E2是覆盖口径声明，不是可执行产品断言；刷新/返回没有由这组route测试断言。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0054`；本矩阵未合并运行结果。

### FE-AC-20261205-0055 · 页面入口、标题与基础读取

模块：映射与抽取；层：SMOKE / PAGE_SMOKE；角色：ADMIN / EDITOR / VIEWER。

入口：`/extraction/tasks`（`extraction-tasks`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；隔离账号与该页面所需对象。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：深链接打开页面
4. S4：等待基础数据并查看标题/对象
5. S5：刷新及返回

预期：

1. E1：路由渲染对应正式页面，角色/对象前提正确
2. E2：入口不等于全部动作通过

源码：[web/src/views/data-integration/tasks/ExtractionTasksPage.vue](../../../web/src/views/data-integration/tasks/ExtractionTasksPage.vue)（行1）。

契约文档：[docs/development/mapping-extraction-canvas.md](../../../docs/development/mapping-extraction-canvas.md)；[docs/adr/0006-extraction-task-ownership.md](../../../docs/adr/0006-extraction-task-ownership.md)。

已读测试映射：

- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1440x900 › @routes @real-api › test_M02_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。
- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1920x1080 › @routes @real-api › test_M02_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。

具体未覆盖：

- S3 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“深链接打开页面”的完整断言。
- S4 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“等待基础数据并查看标题/对象”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“刷新及返回”。
- E1 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“路由渲染对应正式页面，角色/对象前提正确”的完整断言。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“入口不等于全部动作通过”。

限制：只验证入口基础渲染，不能作为该页业务操作通过证据；E2是覆盖口径声明，不是可执行产品断言；刷新/返回没有由这组route测试断言。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0055`；本矩阵未合并运行结果。

### FE-AC-20261205-0056 · 页面入口、标题与基础读取

模块：AI抽取辅助；层：SMOKE / PAGE_SMOKE；角色：ADMIN / EDITOR / VIEWER。

入口：`/extraction/ai-assist`（`ai-assist`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；隔离账号与该页面所需对象。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：深链接打开页面
4. S4：等待基础数据并查看标题/对象
5. S5：刷新及返回

预期：

1. E1：路由渲染对应正式页面，角色/对象前提正确
2. E2：入口不等于全部动作通过

源码：[web/src/views/data-integration/mapping/ai-assist/AiAssistPage.vue](../../../web/src/views/data-integration/mapping/ai-assist/AiAssistPage.vue)（行1）。

契约文档：[docs/operations/configuration.md](../../../docs/operations/configuration.md)；[docs/development/usability-recovery-2026-12-03.md](../../../docs/development/usability-recovery-2026-12-03.md)。

已读测试映射：

- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1440x900 › @routes @real-api › test_M04_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。
- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1920x1080 › @routes @real-api › test_M04_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。

具体未覆盖：

- S3 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“深链接打开页面”的完整断言。
- S4 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“等待基础数据并查看标题/对象”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“刷新及返回”。
- E1 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“路由渲染对应正式页面，角色/对象前提正确”的完整断言。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“入口不等于全部动作通过”。

限制：只验证入口基础渲染，不能作为该页业务操作通过证据；E2是覆盖口径声明，不是可执行产品断言；刷新/返回没有由这组route测试断言。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0056`；本矩阵未合并运行结果。

### FE-AC-20261205-0057 · 页面入口、标题与基础读取

模块：图谱与证据；层：SMOKE / PAGE_SMOKE；角色：ADMIN / EDITOR / VIEWER。

入口：`/graph`（`graph-browse`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；隔离账号与该页面所需对象。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：深链接打开页面
4. S4：等待基础数据并查看标题/对象
5. S5：刷新及返回

预期：

1. E1：路由渲染对应正式页面，角色/对象前提正确
2. E2：入口不等于全部动作通过

源码：[web/src/views/graph/browse/GraphBrowsePage.vue](../../../web/src/views/graph/browse/GraphBrowsePage.vue)（行1）。

契约文档：[docs/adr/0004-frozen-restore-and-fusion.md](../../../docs/adr/0004-frozen-restore-and-fusion.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1440x900 › @routes @real-api › test_G01_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。
- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1920x1080 › @routes @real-api › test_G01_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。

具体未覆盖：

- S3 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“深链接打开页面”的完整断言。
- S4 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“等待基础数据并查看标题/对象”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“刷新及返回”。
- E1 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“路由渲染对应正式页面，角色/对象前提正确”的完整断言。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“入口不等于全部动作通过”。

限制：只验证入口基础渲染，不能作为该页业务操作通过证据；E2是覆盖口径声明，不是可执行产品断言；刷新/返回没有由这组route测试断言。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0057`；本矩阵未合并运行结果。

### FE-AC-20261205-0058 · 页面入口、标题与基础读取

模块：图谱与证据；层：SMOKE / PAGE_SMOKE；角色：ADMIN / EDITOR / VIEWER。

入口：`/graph/entities`（`graph-entities`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；隔离账号与该页面所需对象。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：深链接打开页面
4. S4：等待基础数据并查看标题/对象
5. S5：刷新及返回

预期：

1. E1：路由渲染对应正式页面，角色/对象前提正确
2. E2：入口不等于全部动作通过

源码：[web/src/views/graph/entities/GraphEntitiesPage.vue](../../../web/src/views/graph/entities/GraphEntitiesPage.vue)（行1）。

契约文档：[docs/adr/0004-frozen-restore-and-fusion.md](../../../docs/adr/0004-frozen-restore-and-fusion.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1440x900 › @routes @real-api › test_G02_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。
- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1920x1080 › @routes @real-api › test_G02_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。

具体未覆盖：

- S3 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“深链接打开页面”的完整断言。
- S4 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“等待基础数据并查看标题/对象”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“刷新及返回”。
- E1 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“路由渲染对应正式页面，角色/对象前提正确”的完整断言。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“入口不等于全部动作通过”。

限制：只验证入口基础渲染，不能作为该页业务操作通过证据；E2是覆盖口径声明，不是可执行产品断言；刷新/返回没有由这组route测试断言。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0058`；本矩阵未合并运行结果。

### FE-AC-20261205-0059 · 页面入口、标题与基础读取

模块：图谱与证据；层：SMOKE / PAGE_SMOKE；角色：ADMIN / EDITOR / VIEWER。

入口：`/graph/entities/:id`（`graph-entity-detail`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；隔离账号与该页面所需对象。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：深链接打开页面
4. S4：等待基础数据并查看标题/对象
5. S5：刷新及返回

预期：

1. E1：路由渲染对应正式页面，角色/对象前提正确
2. E2：入口不等于全部动作通过

源码：[web/src/views/graph/entities/GraphEntityDetailPage.vue](../../../web/src/views/graph/entities/GraphEntityDetailPage.vue)（行1）。

契约文档：[docs/adr/0004-frozen-restore-and-fusion.md](../../../docs/adr/0004-frozen-restore-and-fusion.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1440x900 › @routes @real-api › test_G03_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。
- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1920x1080 › @routes @real-api › test_G03_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。

具体未覆盖：

- S3 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“深链接打开页面”的完整断言。
- S4 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“等待基础数据并查看标题/对象”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“刷新及返回”。
- E1 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“路由渲染对应正式页面，角色/对象前提正确”的完整断言。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“入口不等于全部动作通过”。

限制：只验证入口基础渲染，不能作为该页业务操作通过证据；E2是覆盖口径声明，不是可执行产品断言；刷新/返回没有由这组route测试断言。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0059`；本矩阵未合并运行结果。

### FE-AC-20261205-0060 · 页面入口、标题与基础读取

模块：图谱与证据；层：SMOKE / PAGE_SMOKE；角色：ADMIN / EDITOR / VIEWER。

入口：`/graph/evidence`（`graph-evidence`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；隔离账号与该页面所需对象。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：深链接打开页面
4. S4：等待基础数据并查看标题/对象
5. S5：刷新及返回

预期：

1. E1：路由渲染对应正式页面，角色/对象前提正确
2. E2：入口不等于全部动作通过

源码：[web/src/views/graph/evidence/GraphEvidencePage.vue](../../../web/src/views/graph/evidence/GraphEvidencePage.vue)（行1）。

契约文档：[docs/adr/0004-frozen-restore-and-fusion.md](../../../docs/adr/0004-frozen-restore-and-fusion.md)；[docs/development/frontend-design.md](../../../docs/development/frontend-design.md)。

已读测试映射：

- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1440x900 › @routes @real-api › test_G04_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。
- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1920x1080 › @routes @real-api › test_G04_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。

具体未覆盖：

- S3 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“深链接打开页面”的完整断言。
- S4 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“等待基础数据并查看标题/对象”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“刷新及返回”。
- E1 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“路由渲染对应正式页面，角色/对象前提正确”的完整断言。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“入口不等于全部动作通过”。

限制：只验证入口基础渲染，不能作为该页业务操作通过证据；E2是覆盖口径声明，不是可执行产品断言；刷新/返回没有由这组route测试断言。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0060`；本矩阵未合并运行结果。

### FE-AC-20261205-0061 · 页面入口、标题与基础读取

模块：校验与质量；层：SMOKE / PAGE_SMOKE；角色：ADMIN / EDITOR / VIEWER。

入口：`/graph/reports`（`graph-reports`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；隔离账号与该页面所需对象。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：深链接打开页面
4. S4：等待基础数据并查看标题/对象
5. S5：刷新及返回

预期：

1. E1：路由渲染对应正式页面，角色/对象前提正确
2. E2：入口不等于全部动作通过

源码：[web/src/views/ontology/validation/ValidationReportsPage.vue](../../../web/src/views/ontology/validation/ValidationReportsPage.vue)（行1）。

契约文档：[.agents/conventions/testing.md](../../../.agents/conventions/testing.md)；[docs/adr/0005-ontology-modeling-proposals.md](../../../docs/adr/0005-ontology-modeling-proposals.md)。

已读测试映射：

- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1440x900 › @routes @real-api › test_G05_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。
- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1920x1080 › @routes @real-api › test_G05_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。

具体未覆盖：

- S3 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“深链接打开页面”的完整断言。
- S4 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“等待基础数据并查看标题/对象”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“刷新及返回”。
- E1 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“路由渲染对应正式页面，角色/对象前提正确”的完整断言。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“入口不等于全部动作通过”。

限制：只验证入口基础渲染，不能作为该页业务操作通过证据；E2是覆盖口径声明，不是可执行产品断言；刷新/返回没有由这组route测试断言。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0061`；本矩阵未合并运行结果。

### FE-AC-20261205-0062 · 页面入口、标题与基础读取

模块：规则与条款；层：SMOKE / PAGE_SMOKE；角色：ADMIN / EDITOR / VIEWER。

入口：`/governance/rules`（`governance-rules`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；隔离账号与该页面所需对象。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：深链接打开页面
4. S4：等待基础数据并查看标题/对象
5. S5：刷新及返回

预期：

1. E1：路由渲染对应正式页面，角色/对象前提正确
2. E2：入口不等于全部动作通过

源码：[web/src/views/governance/rules/GovernanceRulesPage.vue](../../../web/src/views/governance/rules/GovernanceRulesPage.vue)（行1）。

契约文档：[docs/development/ontology-standard-mapping.md](../../../docs/development/ontology-standard-mapping.md)；[docs/adr/0005-ontology-modeling-proposals.md](../../../docs/adr/0005-ontology-modeling-proposals.md)。

已读测试映射：

- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1440x900 › @routes @real-api › test_V01_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。
- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1920x1080 › @routes @real-api › test_V01_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。

具体未覆盖：

- S3 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“深链接打开页面”的完整断言。
- S4 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“等待基础数据并查看标题/对象”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“刷新及返回”。
- E1 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“路由渲染对应正式页面，角色/对象前提正确”的完整断言。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“入口不等于全部动作通过”。

限制：只验证入口基础渲染，不能作为该页业务操作通过证据；E2是覆盖口径声明，不是可执行产品断言；刷新/返回没有由这组route测试断言。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0062`；本矩阵未合并运行结果。

### FE-AC-20261205-0063 · 页面入口、标题与基础读取

模块：规则与条款；层：SMOKE / PAGE_SMOKE；角色：ADMIN / EDITOR / VIEWER。

入口：`/governance/clauses`（`governance-clauses`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；隔离账号与该页面所需对象。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：深链接打开页面
4. S4：等待基础数据并查看标题/对象
5. S5：刷新及返回

预期：

1. E1：路由渲染对应正式页面，角色/对象前提正确
2. E2：入口不等于全部动作通过

源码：[web/src/views/governance/clauses/StandardClausesPage.vue](../../../web/src/views/governance/clauses/StandardClausesPage.vue)（行1）。

契约文档：[docs/development/ontology-standard-mapping.md](../../../docs/development/ontology-standard-mapping.md)；[docs/adr/0005-ontology-modeling-proposals.md](../../../docs/adr/0005-ontology-modeling-proposals.md)。

已读测试映射：

- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1440x900 › @routes @real-api › test_V02_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。
- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1920x1080 › @routes @real-api › test_V02_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。

具体未覆盖：

- S3 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“深链接打开页面”的完整断言。
- S4 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“等待基础数据并查看标题/对象”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“刷新及返回”。
- E1 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“路由渲染对应正式页面，角色/对象前提正确”的完整断言。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“入口不等于全部动作通过”。

限制：只验证入口基础渲染，不能作为该页业务操作通过证据；E2是覆盖口径声明，不是可执行产品断言；刷新/返回没有由这组route测试断言。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0063`；本矩阵未合并运行结果。

### FE-AC-20261205-0064 · 页面入口、标题与基础读取

模块：资产配置；层：SMOKE / PAGE_SMOKE；角色：ADMIN / EDITOR / VIEWER。

入口：`/governance/enum-dictionaries`（`enum-dictionaries`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；隔离账号与该页面所需对象。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：深链接打开页面
4. S4：等待基础数据并查看标题/对象
5. S5：刷新及返回

预期：

1. E1：路由渲染对应正式页面，角色/对象前提正确
2. E2：入口不等于全部动作通过

源码：[web/src/views/semantic-assets/configuration/enum-dictionaries/EnumDictionariesPage.vue](../../../web/src/views/semantic-assets/configuration/enum-dictionaries/EnumDictionariesPage.vue)（行1）。

契约文档：[docs/development/ontology-standard-mapping.md](../../../docs/development/ontology-standard-mapping.md)；[docs/adr/0004-frozen-restore-and-fusion.md](../../../docs/adr/0004-frozen-restore-and-fusion.md)。

已读测试映射：

- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1440x900 › @routes @real-api › test_V03_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。
- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1920x1080 › @routes @real-api › test_V03_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。

具体未覆盖：

- S3 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“深链接打开页面”的完整断言。
- S4 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“等待基础数据并查看标题/对象”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“刷新及返回”。
- E1 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“路由渲染对应正式页面，角色/对象前提正确”的完整断言。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“入口不等于全部动作通过”。

限制：只验证入口基础渲染，不能作为该页业务操作通过证据；E2是覆盖口径声明，不是可执行产品断言；刷新/返回没有由这组route测试断言。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0064`；本矩阵未合并运行结果。

### FE-AC-20261205-0065 · 页面入口、标题与基础读取

模块：资产配置；层：SMOKE / PAGE_SMOKE；角色：ADMIN / EDITOR / VIEWER。

入口：`/governance/templates`（`assembly-templates`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；隔离账号与该页面所需对象。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：深链接打开页面
4. S4：等待基础数据并查看标题/对象
5. S5：刷新及返回

预期：

1. E1：路由渲染对应正式页面，角色/对象前提正确
2. E2：入口不等于全部动作通过

源码：[web/src/views/semantic-assets/configuration/assembly-templates/AssemblyTemplatesPage.vue](../../../web/src/views/semantic-assets/configuration/assembly-templates/AssemblyTemplatesPage.vue)（行1）。

契约文档：[docs/development/ontology-standard-mapping.md](../../../docs/development/ontology-standard-mapping.md)；[docs/adr/0004-frozen-restore-and-fusion.md](../../../docs/adr/0004-frozen-restore-and-fusion.md)。

已读测试映射：

- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1440x900 › @routes @real-api › test_V04_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。
- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1920x1080 › @routes @real-api › test_V04_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。

具体未覆盖：

- S3 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“深链接打开页面”的完整断言。
- S4 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“等待基础数据并查看标题/对象”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“刷新及返回”。
- E1 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“路由渲染对应正式页面，角色/对象前提正确”的完整断言。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“入口不等于全部动作通过”。

限制：只验证入口基础渲染，不能作为该页业务操作通过证据；E2是覆盖口径声明，不是可执行产品断言；刷新/返回没有由这组route测试断言。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0065`；本矩阵未合并运行结果。

### FE-AC-20261205-0066 · 页面入口、标题与基础读取

模块：版本与交换；层：SMOKE / PAGE_SMOKE；角色：ADMIN / EDITOR / VIEWER。

入口：`/governance/export`（`ontology-export`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；隔离账号与该页面所需对象。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：深链接打开页面
4. S4：等待基础数据并查看标题/对象
5. S5：刷新及返回

预期：

1. E1：路由渲染对应正式页面，角色/对象前提正确
2. E2：入口不等于全部动作通过

源码：[web/src/views/governance/exchange/OntologyExchangePage.vue](../../../web/src/views/governance/exchange/OntologyExchangePage.vue)（行1）。

契约文档：[docs/adr/0004-frozen-restore-and-fusion.md](../../../docs/adr/0004-frozen-restore-and-fusion.md)；[docs/development/ontology-standard-mapping.md](../../../docs/development/ontology-standard-mapping.md)。

已读测试映射：

- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1440x900 › @routes @real-api › test_V05_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。
- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1920x1080 › @routes @real-api › test_V05_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。

具体未覆盖：

- S3 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“深链接打开页面”的完整断言。
- S4 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“等待基础数据并查看标题/对象”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“刷新及返回”。
- E1 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“路由渲染对应正式页面，角色/对象前提正确”的完整断言。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“入口不等于全部动作通过”。

限制：只验证入口基础渲染，不能作为该页业务操作通过证据；E2是覆盖口径声明，不是可执行产品断言；刷新/返回没有由这组route测试断言。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0066`；本矩阵未合并运行结果。

### FE-AC-20261205-0067 · 页面入口、标题与基础读取

模块：个人设置；层：SMOKE / PAGE_SMOKE；角色：ADMIN / EDITOR / VIEWER。

入口：`/account/profile`（`account-profile`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；隔离账号与该页面所需对象。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：深链接打开页面
4. S4：等待基础数据并查看标题/对象
5. S5：刷新及返回

预期：

1. E1：路由渲染对应正式页面，角色/对象前提正确
2. E2：入口不等于全部动作通过

源码：[web/src/views/account/ProfilePage.vue](../../../web/src/views/account/ProfilePage.vue)（行1）。

契约文档：[docs/development/workspace-tabs.md](../../../docs/development/workspace-tabs.md)；[docs/adr/0002-account-auth.md](../../../docs/adr/0002-account-auth.md)。

已读测试映射：

- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1440x900 › @routes @real-api › test_A05_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。
- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1920x1080 › @routes @real-api › test_A05_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。

具体未覆盖：

- S3 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“深链接打开页面”的完整断言。
- S4 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“等待基础数据并查看标题/对象”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“刷新及返回”。
- E1 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“路由渲染对应正式页面，角色/对象前提正确”的完整断言。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“入口不等于全部动作通过”。

限制：只验证入口基础渲染，不能作为该页业务操作通过证据；E2是覆盖口径声明，不是可执行产品断言；刷新/返回没有由这组route测试断言。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0067`；本矩阵未合并运行结果。

### FE-AC-20261205-0068 · 页面入口、标题与基础读取

模块：个人设置；层：SMOKE / PAGE_SMOKE；角色：ADMIN / EDITOR / VIEWER。

入口：`/account/security`（`account-security`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；隔离账号与该页面所需对象。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：深链接打开页面
4. S4：等待基础数据并查看标题/对象
5. S5：刷新及返回

预期：

1. E1：路由渲染对应正式页面，角色/对象前提正确
2. E2：入口不等于全部动作通过

源码：[web/src/views/account/SecurityPage.vue](../../../web/src/views/account/SecurityPage.vue)（行1）。

契约文档：[docs/development/workspace-tabs.md](../../../docs/development/workspace-tabs.md)；[docs/adr/0002-account-auth.md](../../../docs/adr/0002-account-auth.md)。

已读测试映射：

- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1440x900 › @routes @real-api › test_A06_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。
- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1920x1080 › @routes @real-api › test_A06_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。

具体未覆盖：

- S3 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“深链接打开页面”的完整断言。
- S4 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“等待基础数据并查看标题/对象”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“刷新及返回”。
- E1 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“路由渲染对应正式页面，角色/对象前提正确”的完整断言。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“入口不等于全部动作通过”。

限制：只验证入口基础渲染，不能作为该页业务操作通过证据；E2是覆盖口径声明，不是可执行产品断言；刷新/返回没有由这组route测试断言。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0068`；本矩阵未合并运行结果。

### FE-AC-20261205-0069 · 页面入口、标题与基础读取

模块：个人设置；层：SMOKE / PAGE_SMOKE；角色：ADMIN / EDITOR / VIEWER。

入口：`/account/preferences`（`account-preferences`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；隔离账号与该页面所需对象。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：深链接打开页面
4. S4：等待基础数据并查看标题/对象
5. S5：刷新及返回

预期：

1. E1：路由渲染对应正式页面，角色/对象前提正确
2. E2：入口不等于全部动作通过

源码：[web/src/views/account/PreferencesPage.vue](../../../web/src/views/account/PreferencesPage.vue)（行1）。

契约文档：[docs/development/workspace-tabs.md](../../../docs/development/workspace-tabs.md)；[docs/adr/0002-account-auth.md](../../../docs/adr/0002-account-auth.md)。

已读测试映射：

- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1440x900 › @routes @real-api › test_A07_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。
- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1920x1080 › @routes @real-api › test_A07_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。

具体未覆盖：

- S3 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“深链接打开页面”的完整断言。
- S4 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“等待基础数据并查看标题/对象”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“刷新及返回”。
- E1 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“路由渲染对应正式页面，角色/对象前提正确”的完整断言。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“入口不等于全部动作通过”。

限制：只验证入口基础渲染，不能作为该页业务操作通过证据；E2是覆盖口径声明，不是可执行产品断言；刷新/返回没有由这组route测试断言。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0069`；本矩阵未合并运行结果。

### FE-AC-20261205-0070 · 页面入口、标题与基础读取

模块：系统管理；层：SMOKE / PAGE_SMOKE；角色：ADMIN。

入口：`/system/users`（`system-users`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；隔离账号与该页面所需对象。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：深链接打开页面
4. S4：等待基础数据并查看标题/对象
5. S5：刷新及返回

预期：

1. E1：路由渲染对应正式页面，角色/对象前提正确
2. E2：入口不等于全部动作通过

源码：[web/src/views/system/users/UsersPage.vue](../../../web/src/views/system/users/UsersPage.vue)（行1）。

契约文档：[docs/adr/0002-account-auth.md](../../../docs/adr/0002-account-auth.md)；[docs/adr/0003-business-asset-audit.md](../../../docs/adr/0003-business-asset-audit.md)；[docs/operations/configuration.md](../../../docs/operations/configuration.md)。

已读测试映射：

- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1440x900 › @routes @real-api › test_S01_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。
- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1920x1080 › @routes @real-api › test_S01_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。

具体未覆盖：

- S5 · ADMIN：待补的具体行为/结果：以ADMIN身份完成并断言“刷新及返回”。
- E2 · ADMIN：待补的具体行为/结果：以ADMIN身份完成并断言“入口不等于全部动作通过”。

限制：只验证入口基础渲染，不能作为该页业务操作通过证据；E2是覆盖口径声明，不是可执行产品断言；刷新/返回没有由这组route测试断言。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0070`；本矩阵未合并运行结果。

### FE-AC-20261205-0071 · 页面入口、标题与基础读取

模块：系统管理；层：SMOKE / PAGE_SMOKE；角色：ADMIN。

入口：`/system/roles`（`system-roles`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；隔离账号与该页面所需对象。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：深链接打开页面
4. S4：等待基础数据并查看标题/对象
5. S5：刷新及返回

预期：

1. E1：路由渲染对应正式页面，角色/对象前提正确
2. E2：入口不等于全部动作通过

源码：[web/src/views/system/roles/RolesPage.vue](../../../web/src/views/system/roles/RolesPage.vue)（行1）。

契约文档：[docs/adr/0002-account-auth.md](../../../docs/adr/0002-account-auth.md)；[docs/adr/0003-business-asset-audit.md](../../../docs/adr/0003-business-asset-audit.md)；[docs/operations/configuration.md](../../../docs/operations/configuration.md)。

已读测试映射：

- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1440x900 › @routes @real-api › test_S02_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。
- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1920x1080 › @routes @real-api › test_S02_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。

具体未覆盖：

- S5 · ADMIN：待补的具体行为/结果：以ADMIN身份完成并断言“刷新及返回”。
- E2 · ADMIN：待补的具体行为/结果：以ADMIN身份完成并断言“入口不等于全部动作通过”。

限制：只验证入口基础渲染，不能作为该页业务操作通过证据；E2是覆盖口径声明，不是可执行产品断言；刷新/返回没有由这组route测试断言。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0071`；本矩阵未合并运行结果。

### FE-AC-20261205-0072 · 页面入口、标题与基础读取

模块：系统管理；层：SMOKE / PAGE_SMOKE；角色：ADMIN。

入口：`/system/audit-logs`（`system-audit-logs`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；隔离账号与该页面所需对象。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：深链接打开页面
4. S4：等待基础数据并查看标题/对象
5. S5：刷新及返回

预期：

1. E1：路由渲染对应正式页面，角色/对象前提正确
2. E2：入口不等于全部动作通过

源码：[web/src/views/system/audit-logs/AuditLogsPage.vue](../../../web/src/views/system/audit-logs/AuditLogsPage.vue)（行1）。

契约文档：[docs/adr/0002-account-auth.md](../../../docs/adr/0002-account-auth.md)；[docs/adr/0003-business-asset-audit.md](../../../docs/adr/0003-business-asset-audit.md)；[docs/operations/configuration.md](../../../docs/operations/configuration.md)。

已读测试映射：

- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1440x900 › @routes @real-api › test_S03_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。
- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1920x1080 › @routes @real-api › test_S03_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。

具体未覆盖：

- S5 · ADMIN：待补的具体行为/结果：以ADMIN身份完成并断言“刷新及返回”。
- E2 · ADMIN：待补的具体行为/结果：以ADMIN身份完成并断言“入口不等于全部动作通过”。

限制：只验证入口基础渲染，不能作为该页业务操作通过证据；E2是覆盖口径声明，不是可执行产品断言；刷新/返回没有由这组route测试断言。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0072`；本矩阵未合并运行结果。

### FE-AC-20261205-0073 · 页面入口、标题与基础读取

模块：系统管理；层：SMOKE / PAGE_SMOKE；角色：ADMIN。

入口：`/system/ai-models`（`system-ai-models`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；隔离账号与该页面所需对象。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：深链接打开页面
4. S4：等待基础数据并查看标题/对象
5. S5：刷新及返回

预期：

1. E1：路由渲染对应正式页面，角色/对象前提正确
2. E2：入口不等于全部动作通过

源码：[web/src/views/system/ai-models/AiModelsPage.vue](../../../web/src/views/system/ai-models/AiModelsPage.vue)（行1）。

契约文档：[docs/adr/0002-account-auth.md](../../../docs/adr/0002-account-auth.md)；[docs/adr/0003-business-asset-audit.md](../../../docs/adr/0003-business-asset-audit.md)；[docs/operations/configuration.md](../../../docs/operations/configuration.md)。

已读测试映射：

- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1440x900 › @routes @real-api › test_S04_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。
- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1920x1080 › @routes @real-api › test_S04_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。

具体未覆盖：

- S5 · ADMIN：待补的具体行为/结果：以ADMIN身份完成并断言“刷新及返回”。
- E2 · ADMIN：待补的具体行为/结果：以ADMIN身份完成并断言“入口不等于全部动作通过”。

限制：只验证入口基础渲染，不能作为该页业务操作通过证据；E2是覆盖口径声明，不是可执行产品断言；刷新/返回没有由这组route测试断言。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0073`；本矩阵未合并运行结果。

### FE-AC-20261205-0074 · 页面入口、标题与基础读取

模块：错误与身份恢复；层：SMOKE / PAGE_SMOKE；角色：ADMIN / EDITOR / VIEWER。

入口：`/forbidden`（`forbidden`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；隔离账号与该页面所需对象。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：深链接打开页面
4. S4：等待基础数据并查看标题/对象
5. S5：刷新及返回

预期：

1. E1：路由渲染对应正式页面，角色/对象前提正确
2. E2：入口不等于全部动作通过

源码：[web/src/views/errors/ForbiddenPage.vue](../../../web/src/views/errors/ForbiddenPage.vue)（行1）。

契约文档：[docs/development/usability-recovery-2026-12-03.md](../../../docs/development/usability-recovery-2026-12-03.md)。

已读测试映射：

- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1440x900 › @routes @real-api › test_E01_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。
- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1920x1080 › @routes @real-api › test_E01_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。

具体未覆盖：

- S3 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“深链接打开页面”的完整断言。
- S4 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“等待基础数据并查看标题/对象”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“刷新及返回”。
- E1 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“路由渲染对应正式页面，角色/对象前提正确”的完整断言。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“入口不等于全部动作通过”。

限制：只验证入口基础渲染，不能作为该页业务操作通过证据；E2是覆盖口径声明，不是可执行产品断言；刷新/返回没有由这组route测试断言。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0074`；本矩阵未合并运行结果。

### FE-AC-20261205-0075 · 页面入口、标题与基础读取

模块：错误与身份恢复；层：SMOKE / PAGE_SMOKE；角色：ADMIN / EDITOR / VIEWER。

入口：`/:pathMatch(.*)*`（`not-found`）；实现：`IMPLEMENTED`；断言：`PARTIAL_ASSERTIONS`；审阅：`REVIEWED`；执行：`NOT_RUN`。

前提：仅使用隔离临时数据库与虚构数据；隔离账号与该页面所需对象。

步骤：

1. S1：建立指定前提
2. S2：打开指定入口
3. S3：深链接打开页面
4. S4：等待基础数据并查看标题/对象
5. S5：刷新及返回

预期：

1. E1：路由渲染对应正式页面，角色/对象前提正确
2. E2：入口不等于全部动作通过

源码：[web/src/views/errors/NotFoundPage.vue](../../../web/src/views/errors/NotFoundPage.vue)（行1）。

契约文档：[docs/development/usability-recovery-2026-12-03.md](../../../docs/development/usability-recovery-2026-12-03.md)。

已读测试映射：

- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1440x900 › @routes @real-api › test_E02_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。
- [e2e/ui-redesign.spec.ts](../../../e2e/ui-redesign.spec.ts) · `ui-redesign.spec.ts › desktop_1920x1080 › @routes @real-api › test_E02_authenticated_render`；E2E / PARTIAL_ASSERTIONS；S[3, 4] / E[1] / 角色['ADMIN']；正文行235–309；SHA-256 `e78c2b1e284fcc5b46a1fca17aeab12eb014194f9064f5514f045c6dda6a61d8`。
  范围限制：准确route参数化正文；深链接/页面标题或对象与路径已断言，未通用刷新及返回；不证明本页CRUD等业务。

具体未覆盖：

- S3 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“深链接打开页面”的完整断言。
- S4 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“等待基础数据并查看标题/对象”的完整断言。
- S5 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“刷新及返回”。
- E1 · EDITOR/VIEWER：已在ADMIN角色核对本项；仍缺EDITOR/VIEWER角色下“路由渲染对应正式页面，角色/对象前提正确”的完整断言。
- E2 · ADMIN/EDITOR/VIEWER：待补的具体行为/结果：以ADMIN/EDITOR/VIEWER身份完成并断言“入口不等于全部动作通过”。

限制：只验证入口基础渲染，不能作为该页业务操作通过证据；E2是覆盖口径声明，不是可执行产品断言；刷新/返回没有由这组route测试断言。

证据目录：`docs/acceptance-runs/2026-12-05/scenarios/FE-AC-20261205-0075`；本矩阵未合并运行结果。

## 产物验证

结构：`PASS`；格式：`PASS`；文档链接：`PASS`。

只执行产物结构、格式和文档链接检查，产品单测/E2E均NOT_RUN。主会话报告的单测和浏览器结果未改写场景状态；新测试hash与旧失败证据应分别保留。

文档链接检查实际结果：`pnpm run check:docs` 退出0，97份维护文档链接通过；官方功能登记/路由API覆盖因缺少 `features.json` 为NOT_RUN。
