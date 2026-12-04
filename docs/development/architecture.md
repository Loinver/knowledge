# 架构、契约与开发维护

核验日期：2026-11-26。适用 `9222236` 及当前未提交工作区；结构约束以[项目架构规范](../../.agents/conventions/application-architecture.md)为唯一规范来源。

## 系统组成

```mermaid
flowchart LR
  UI[Vue 3 页面与工作区] --> CLIENT[按业务域组织的 API 客户端]
  CLIENT --> API[FastAPI 路由与授权]
  API --> DOMAIN[领域服务与编排]
  DOMAIN --> DB[(SQLAlchemy 元数据库)]
  DOMAIN --> SOURCE[只读源库连接器]
  DOMAIN --> SEM[语义适配器]
  DOMAIN --> MODEL[配置的模型服务]
  WORKER[知识库生命周期 Worker] --> DOMAIN
```

前端使用 Vue 3、TypeScript、Vite、Pinia、Vue Router、vue-i18n，组件基于仓库的 `components/ui` 和业务组件层；图谱与本体画布使用自绘 SVG，部分布局计算使用 d3。具体版本以[前端清单](../../web/package.json)为准。

后端使用 FastAPI、Pydantic、SQLAlchemy、Alembic。语义能力由 rdflib、pySHACL 和 owlrl 适配，当前 HTTP 依赖选择 `RdflibBackend`。图事实存储在关系模型中，不能把依赖库存在等同于产品提供任意 SPARQL 查询台或完整 OWL-DL 服务。

## 目录与责任

| 位置                                  | 责任                           | 维护时关注                                                                                                  |
| ------------------------------------- | ------------------------------ | ----------------------------------------------------------------------------------------------------------- |
| `web/src/views/<area>/`               | 业务页面、专用组件和交互状态   | 对象身份、迟到响应、权限及四态                                                                              |
| `web/src/layout/`、`router/`          | 导航、页面归属、会话路由       | 新增路由核对入口与相关文档                                                                                  |
| `web/src/api/`                        | API调用与生成类型              | 不绕过统一客户端，不手改schema                                                                              |
| `web/src/components/`、`styles/`      | 共享原语、业务组合、主题token  | 验证真实消费页面，使用[设计令牌](../../web/src/styles/tokens.css)与[组件源码](../../web/src/components/ui/) |
| `server/app/api/v1/`                  | HTTP参数、授权和路由事务边界   | 请求与响应契约、异常提交审计                                                                                |
| `server/app/domain/`                  | 发布、抽取、知识处理等领域逻辑 | 冻结版本、并发、失败回滚与证据                                                                              |
| `server/app/models/`、`schemas/`      | 持久化与传输结构               | 数据迁移和类型兼容                                                                                          |
| `server/app/connectors/`              | 只读外部数据访问               | 驱动、只读边界、限时及资源释放                                                                              |
| `server/app/semantics/`               | RDF/SHACL/推理实现             | 能执行的范围及NOT_RUN                                                                                       |
| `server/app/api/knowledge_runtime.py` | 应用生命周期与持久化任务处理   | 启停、取消、失败保留旧索引                                                                                  |
| `docs/`                               | 文档入口、运维、开发及历史决策 | 持续维护入口见[文档中心](../README.md)                                                                      |

标准符合性按[GB/T 48000.3—2026 能力映射](ontology-standard-mapping.md)核对；该页说明哪些条款直接实现、哪些只有通用机制，两者不能当作认证结论。

## 接口与契约

2026-12-03 增加映射修订的冻结图上下文与运行完整结果集的逐类型统计读取接口。抽取范围契约、草稿与冻结版本区分、统计口径及未来任务级子集选择的影响见[映射与抽取类型画布](mapping-extraction-canvas.md)。

业务域页面通过 `POST /api/v1/domains/{domain_id}/publications` 发布。编辑者或管理员须在 `If-Edit-Match` 中传入详情的 `edit_revision`。成功响应的 `data` 含新发布的 `revision` 和下一次编辑使用的 `edit_revision`。缺失或无效的编辑令牌返回 422，过期令牌返回 409。已有客户端仍可使用 `POST /api/v1/domains/{domain_id}/publish`，其编辑令牌可选，成功响应在顶层返回两个修订号。两条路径共用发布事务、审计和成员版本冻结逻辑。[发布契约测试](../../server/tests/test_domain_publish_contract.py)

[业务域基本信息编辑](../../web/src/views/semantic-assets/business-domains/BusinessDomainsPage.vue)打开时，从同一份详情读取表单字段、发布修订号和编辑修订号。保存时随草稿提交这两个修订号。其他用户在编辑期间成功写入后，服务端返回版本冲突，抽屉保留输入，用户可重新读取详情后确认修改。

选中业务域时，页面先从详情取得编辑修订号，再读取成员。两步均成功后才能增删成员或发布，这些操作使用该详情的编辑修订号。列表加载后、详情读取前已完成的修改可正常接续。若其他用户在详情读取后修改该域，写入返回版本冲突，用户需刷新成员并重新确认操作。

服务启动后，`/openapi.json` 提供接口描述，`/docs` 提供交互式接口页面。多数 JSON 使用 `{code,message,data}` 外壳，错误可能带 `params`。业务域旧发布入口保留顶层响应，文件下载按相应内容类型处理。[API 规范](../../.agents/conventions/api-contract.md)

```sh
pnpm -C web gen:api
make check-api
```

生成器从 FastAPI 输出 OpenAPI，再生成 `web/src/api/schema.d.ts`。检查模式比较当前生成结果，不启动应用 lifespan；它检查类型漂移，不证明没有破坏性 API 变化。

当前接口并发机制并不完全统一：资源发布版本与对象编辑修订有不同语义，部分端点接受 If-Match，部分使用请求体修订字段或版本绑定。列表也同时存在数组返回和分页返回；集成时以实际 OpenAPI、请求模块及服务端实现为准，不能假设每个列表都是远程分页。

抽取任务新增 `GET /api/v1/extraction/tasks/page`，返回 `{items,total,page,page_size}`，按任务ID倒序，默认50条、上限200条；页码越界返回空items并保留total。任务页每次请求20条，使用服务端total判断下一页，不再把“当前页恰好20条”误当还有下一页；轮询、取消和迟到响应保护继续保留。旧 `/tasks` 数组端点与 `extractionApi.tasks` 仍可使用，新消费方使用 `tasksPage`，生成类型同步；owner与租约属于内部调度字段，不加入公开任务响应。

分页定向HTTP测试23项、页面和真实客户端测试24项通过；全量前端回归发现其他两处旧测试夹具仍模拟数组方法，更新后相关27项通过，原有卸载与迟到响应断言保留。生成类型漂移检查、ESLint和Vue类型检查通过。offset分页不保证多个请求之间的固定快照；本轮没有引入游标分页。

2026-12-01 实体库主列表新增 `GET /api/v1/entity-types/page`，采用标准响应外壳及 `{items,total,page,page_size}`，默认50、上限200。名称、业务域、状态与校验违反均在COUNT和分页前过滤，违反筛选与逐行徽标复用同一次最新本体校验报告集合。旧 `/entity-types` 数组接口及客户端全目录选择器保留，统计接口仍为全库口径。实体页表格和卡片每次读取20条，按真实total分页，筛选重置页码，空页或删除末行后回到有效页；读取和删除反馈都有查询代次保护，旧删除失败不隐藏新列表。

该分页批次后端28项、前端45项定向测试通过，包含真实组件SSR分页渲染、全目录选择器兼容及A→B→A删除竞态；独立复核发现的旧删除错误污染已修正并复核通过。OpenAPI生成契约、Ruff/Mypy、ESLint、vue-tsc与双语键检查通过。未执行真实浏览器业务流程或真实数据库验收。

2026-11-29 的闭环修复（基线 `af7a7a5` 之后的本轮差异）补充以下契约：

- 关系编辑的 `name` 与其他字段在同一个更新事务中保存；改名使资源及受影响规则的编辑版本失效，已发布快照保持原内容。独立改名接口仍保留兼容行为，不能据此宣称所有旧客户端都具备完整并发保护。
- 业务域发布前检查非空成员、成员发布版本及冻结依赖；空域可保存为草稿。设计器仅接受与所查看对象、工作稿或发布版本一致的校验报告，失配要求重新加载。
- 自助改密返回新 `TokenPair`。前端在原身份仍有效时原子替换凭据，旧刷新令牌及其他设备凭据失效；调用方当前 access 暂保留到期兼容，集成客户端必须消费返回凭据才能继续续期。
- 应用 lifespan 显式启动抽取调度并恢复到期 `PENDING`；停止时取消并等候本进程 worker 后释放连接。强杀遗留的 `RUNNING` 不自动重置或重放。

具体入口、修复编号与证据范围见[功能闭环修复记录](functional-closure-fixes-2026-11-29.md)。编号仅对应本次审查问题，不是功能登记编号。

2026-12-01 的架构整改首批（基线 `4a6c5b0` 之后）补齐以下约束：

- Alembic 新增迁移 `0025_graph_current_unique`，让迁移建库与 ORM 建库都具有当前图谱唯一索引。账号枚举显式使用带命名检查约束的 `VARCHAR(16)`，抽取任务与治理建议的状态索引也与既有迁移对齐。`test_schema_parity.py` 在隔离空 SQLite 上执行升级并比较 ORM metadata，另测唯一指针、重复数据阻断与降级再升级；PostgreSQL 仅编译 DDL，不代表真实库验证。
- 抽取任务先按每引擎剩余容量查询，提交时再在锁内检查。最多接纳 worker 数两倍的任务，额外任务保留数据库 `PENDING`。提交异常会停止接纳并排空等待队列，控制对象保留到正常停机清理；排除故障后重启恢复调度。现有强杀遗留 `RUNNING` 仍需人工核验；运行时暂留原模块，未引入分布式租约。
- `test_error_code_i18n.py` 对后端错误码注册表与生产双语 `errors` 资源逐项核对，缺失、空文案和未登记错误码都会失败；前端独有的网络与未知错误键显式列入允许范围。
- 后端架构守卫新增根模块归属、领域线程/事件循环入口与常见 Session 别名检查；抽取任务也受同一领域事务和线程规则检查。前端视图守卫禁止跨业务域的静态导入、字面量动态导入和再导出，允许同域与共享层导入。两者是有限静态检查，不是完整数据流证明。
- 元数据快照的 `catalog` 与 `diff` 直接引用嵌套的 `Catalog`、`CatalogDiff`，前端数据目录、采样预览与映射工作台从生成类型派生视图模型。历史 JSON 的 `schema` 别名保留；可选差异说明在 HTTP 输出中可补为 `null`。定向测试覆盖采集、历史快照、别名与嵌套字段校验。
- 生产双语资源只保留公共与业务文案，原型 `p` 资源移至原型目录并在原型入口合并。生产与原型测试分别通过 `pnpm -C web test:production`、`pnpm -C web test:prototype` 运行，`pnpm -C web test` 仍执行两者；根测试入口同时执行工具脚本测试。生产类型检查范围保持 `web/src`，原型使用自己的配置。文案边界检查同时核对两组双语键，禁止生产引用原型资源。
- AI 补全、映射建议与文档事实的 HTTP 生成流程分为准备纯值上下文、释放读事务、调用模型、重新校验并保存。路由负责结束读事务与开启保存事务，领域兼容入口仍服从调用方事务。返回后检查模型配置、对象与映射/元数据上下文；推理期间发生变更时拒绝保存过期建议，后续采纳仍执行原有冻结与并发校验。此处不改变 AI 传输协议，也不代表真实模型服务的端到端验收。

## 业务不变量

图谱浏览、版本切换和分析由 [graph 路由](../../server/app/api/v1/graph.py) 承载，事实、融合和来源追溯由 [evidence 路由](../../server/app/api/v1/evidence.py) 承载。[extraction 路由](../../server/app/api/v1/extraction.py) 在原有顺序挂载这些处理函数，沿用 `/api/v1/extraction` 下的 URL、operation ID 和业务鉴权依赖。

2026-12-01 的 P1 抽取拆分保留 [extraction_service](../../server/app/domain/extraction_service.py) 作为现有 API/任务的兼容入口，实际职责进入同域 [extraction](../../server/app/domain/extraction/) 包：

- `pipeline.py` 负责运行建立、冻结引用、阶段顺序、取消与失败处理。
- `source_stages.py` 负责源实体、关系、隔离及证据写入，继续使用只读数据源连接器。
- `publication.py` 负责候选结果发布与历史 current 切换，先清旧指针并 flush，再写新指针。
- `query.py` 负责运行、结果集、实体、事实和隔离记录读取。

这些函数均使用调用方 Session，事务仍由 HTTP 或任务执行边界提交/回滚；未修改数据库格式、调度执行器、冻结策略或语义规则。取消或失败的候选结果不能替换当前成功结果，调用方回滚同时恢复 current 和证据。故障注入测试应 patch 实际执行的 `extraction.pipeline`、`extraction.source_stages` 或 `extraction.publication`，避免旧 facade 名称的 patch 已不参与运行却使测试空过。

后续 P1 为抽取增加唯一owner与有限租约，领取、到期回收和发布校验位于 [extraction_task_ownership](../../server/app/domain/extraction_task_ownership.py)，事务仍由执行器调用方拥有。发布前以owner、RUNNING状态和截止时间锁定任务，超时回滚候选，失去归属不覆盖新owner；过期回收只终结有租约任务，不重跑，也不改无租约旧任务。配置、迁移兼容和长事务限制见 [ADR 0006](../adr/0006-extraction-task-ownership.md)。[抽取运行时](../../server/app/api/extraction_runtime.py) 持有调度线程、线程池、会话工厂和发布提交锁。[任务领域服务](../../server/app/domain/extraction_task_service.py) 使用调用方会话进行状态转换、待执行查询及增量水位校验。

2026-12-01 以 `071b4a8` 为基线继续 BE-06：本体导入预览/应用、冻结导出和完整恢复通过 [OntologyDocuments](../../server/app/semantics/ontology_documents.py) 接收纯值文档能力。HTTP依赖选择 [RdflibOntologyDocuments](../../server/app/semantics/rdflib_documents.py)，领域入口必须显式接收 `documents`；直接调用的测试同步注入。文档模型从RDF实现中独立，原模块保留已有公开模型的重导出，现有解析安全限制、序列化算法和HTTP契约保持。导出仍先选择并校验冻结快照；恢复仍在调用方事务内锁定、重验和写入，适配器不接收Session。架构守卫阻止这三个服务重新依赖具体解析模块。建模、规则和校验的其他语义适配仍按能力渐进处理，不能据此宣称全部BE-06完成。

该文档能力批次的直接验证：导入/导出/恢复和输入冻结回归176项通过，另有适配器注入、跨进程恢复锁及架构边界218项通过；Mypy、Ruff和生成类型漂移检查通过。首次运行的6个旧并发夹具因新增关键字未转发失败，修正替身后原跨进程锁断言通过。新增HTTP注入测试使用5个实际路由和替代适配器验证失败传播，未连接真实语义服务或PostgreSQL。QA-04随此能力将 `test_m4_import.py`、`test_m4_export.py` 改名为 [test_ontology_import.py](../../server/tests/test_ontology_import.py)、[test_ontology_export.py](../../server/tests/test_ontology_export.py)，63个用例的发现集合在文件名归一化后完全一致，未改变断言。

以 `8edd23f` 为基线继续建模能力边界：候选校验及应用通过 [ModelingSemantics](../../server/app/semantics/modeling.py) 接收计划校验、约束规则和公理规则编译，HTTP依赖选择 [RdflibModelingSemantics](../../server/app/semantics/rdflib_modeling.py)。适配器沿用现有离线限时进程、网络限制和规则生成器，输入仅含编译计划与固定上下文。领域层保留候选/上下文校验、锁定、应用前重验、规则持久化和幂等回执；Session及事务仍由调用方持有。HTTP注入回归覆盖能力传递、重验NOT_RUN/VIOLATION阻断写入及成功后的幂等重放；架构守卫阻止领域服务再次导入具体建模实现。此批不改变HTTP协议、持久化格式或运行时限制，规则试跑与本体A08等其他适配仍待继续。

该建模适配批次的API、应用、固定上下文、隔离执行器、计划编译和架构守卫共379项定向测试通过；Mypy、Ruff、生成类型漂移及文档链接检查通过。两条TestClient依赖弃用告警保留。没有执行E2E、真实PostgreSQL或远程CI，功能登记缺失的覆盖检查仍为NOT_RUN。

随后以 `f34b59e` 为基线收敛本体A08校验：领域层复用 `OntologyDocuments.serialize` 和 `SemanticBackend.check_consistency`，发布及完整恢复必须显式接收两项能力，HTTP入口选择既有实现；移除内部隐式创建推理器的入口。工作校验缺少推理器仍返回NOT_RUN，发布使用本次冻结输入，必需项NOT_RUN/VIOLATION继续阻断发布。序列化失败的原有四态映射、版本冻结、锁顺序和调用方事务保持。HTTP回归覆盖成功、违反、未执行、能力缺失及序列化失败；完整恢复缺少推理器时，已创建资产与校验报告全部回滚。

该A08批次核心276项（SQLAlchemy SAWarning按错误处理）与其他17个直接调用模块431项通过，Mypy及生成类型检查通过。QA-04同步把本轮触及的 `test_m1_validation.py` 更名为 [test_ontology_validation.py](../../server/tests/test_ontology_validation.py)：归一化文件名后的15个用例发现集合一致，新路径15项重跑通过；原断言保留。TestClient及RDF JSON-LD解析器的依赖弃用告警未屏蔽，真实PostgreSQL与浏览器E2E仍未执行。

规则库保存与试跑继续通过 [RuleSemantics](../../server/app/semantics/rules.py) 接收规则检查、正反例执行和冻结本体规则校验能力，HTTP依赖选择 [RdflibRuleSemantics](../../server/app/semantics/rdflib_rules.py)。领域层保留版本检查、唯一当前发布本体的选择、冻结资源加载和执行后的修订重验；适配器沿用原有离线限时执行器，校验结果模型移至能力模块，原执行器保留兼容重导出。能力参数和返回值不含Session，不新增引擎或会话所有权；共享模型仍登记ORM元数据；后续已隔离RDF重依赖和数据库引擎创建，见下述P2记录。该规则库批次未改抽取流水线；后续接入情况见下段。

2026-12-01 抽取流水线及规则阶段改为必传同一 `RuleSemantics`，领域层不再直接调用具体本体规则执行器，文档值模型从 `ontology_documents` 导入。同步HTTP路由通过依赖注入接收能力；lifespan及任务懒注册边界提供后台能力，每个Engine保留首次注册的实例，worker显式使用该实例，完整停机后重新启动才可替换。冻结快照选择、租约、取消、事务、发布和水位归属不变，执行器在应用边界调用领域服务。

该抽取批次421项定向测试通过并获独立复核；包含真实同步HTTP override、后台实例传递与首次注册保持、冻结输入、NOT_RUN和失败保护。Ruff、Mypy及类型漂移检查通过。未执行迁移、真实数据库、E2E或远端CI。

2026-12-01 P2 将声明式基类放入 [core/model_base.py](../../server/app/core/model_base.py)，ORM与Alembic只从该模块获取Base；原 `core.db.Base` 保留同一对象的兼容重导出。语义包通过按需导出保留旧 `RdflibBackend` 入口，导入接口和值模型不加载rdflib/pyshacl/owlrl，不读取数据库配置、不创建Engine/Session或启动线程。`app.models` 的自动注册与公开导出保持，仍会加载SQLAlchemy映射；本批未声称消除所有模型导入成本，也未改变应用启动时的连接工厂。

新进程导入、兼容后端、模型完整注册和Alembic环境8项检查通过；连同语义往返、规则能力、lifespan和架构检查共287项通过，保留4条第三方弃用告警。独立复核比较54张表、54个mapper、59项公开导出，以及SQLite/PostgreSQL建表和索引DDL，改前改后一致；另以隔离内存SQLite和QueuePool验证2项连接归还断言。Alembic环境检查mock迁移入口，未执行真实迁移或真实数据库；Ruff、Mypy、生成契约检查通过。

该批规则库、语义注入、冻结规则、实体重命名及架构守卫首次执行316项，315项通过、1项新增导入检查失败。该检查错误地禁止共享模型已有的依赖加载，随后改为核对能力新增的依赖与资源所有权，22项HTTP及边界回归重跑全部通过；另外两个直接消费兼容结果模型的执行器/抽取语义模块67项通过。9个领域函数在归一化注入参数后AST一致，原4个测试模块的169条断言保持。QA-04同步将 `test_m4_rules.py` 更名为 [test_governance_rules.py](../../server/tests/test_governance_rules.py)，归一化文件名后的49个用例发现集合一致。Mypy、Ruff和生成类型漂移检查通过；两条TestClient依赖弃用告警保留，未执行真实PostgreSQL、浏览器E2E或远程CI。

BE-04 的职责收敛将嵌入索引身份策略放入 [knowledge_embedding](../../server/app/domain/knowledge_embedding.py)，知识库写入与检索共同使用；核心层只根据已解析端点创建客户端。版本摘要算法和既有索引值保持，凭据轮转不触发重建，端点、模型或显式版本变化仍使旧索引失配。IRI 纯词法工具归入 [core/iri](../../server/app/core/iri.py)，原 `app.iri` 保留公开名称的兼容重导出。治理路由继续使用 `governance_session` 依赖入口，但会话创建和关闭仅由 `get_session` 拥有，去除重复关闭；事务提交仍属于原HTTP边界。相关验证覆盖固定历史摘要、调用方行为、兼容入口以及成功/异常请求只关闭一次，没有改变持久化格式或对外API。

QA-04随后将本轮实际触及的 `test_m1_entity_type.py`、`test_m3_rule_derivation_stages.py` 按能力更名为 [test_entity_types.py](../../server/tests/test_entity_types.py)、[test_extraction_rule_stages.py](../../server/tests/test_extraction_rule_stages.py)，保留同目录fixture和原文件全部内容，更新历史记录中的有效链接。27个用例的发现集合在文件名归一化后完全一致，新路径27项通过且无告警；未批量迁移其他里程碑测试。

该批租约改动以 `67f3769` 为基线：新增9项归属测试、43项已有任务生命周期/容量/抽取/迁移回归、201项架构与错误码检查通过；Ruff和Mypy通过。首次测试发现SQLite朴素时间与带时区时间在ORM会话同步时比较失败，改为数据库条件匹配后定向重跑通过。已有抽取测试夹具在删表后留下调度轮询告警，属于后续测试资源清理项；不把退出码通过描述成零告警。未执行E2E、真实PostgreSQL或远端CI。

设计器新增 [ValidationPanel](../../web/src/views/ontology/designer/components/ValidationPanel.vue)，只负责报告四态、摘要、加载/错误和关闭事件；父页继续持有校验请求、目标身份、修订和冻结版本。映射新增 [MappingSourcePanel](../../web/src/views/data-integration/mapping/components/MappingSourcePanel.vue)，只消费来源/快照/忙碌/权限属性并发出选择与采集事件，父页保留来源切换、采集、预览归属、保存发布和运行编排。样式随对应展示区域移动，保留主题变量和窄屏规则。

组件行为试点复用已安装Vue compiler/runtime，以真实SFC和host renderer验证UiButton、ResourcePool、ValidationPanel的props更新、双语、禁用/加载和事件；映射来源面板另有定向行为验证。没有新增依赖或替换已有逻辑竞态测试。host tree不是浏览器DOM，组合框/弹层部分沿用显式替身，焦点、原生事件、CSS布局与完整DOM行为仍为NOT_RUN，不将此描述为QA-02全部完成。

完成这批区域拆分后，正式前端全量771项、原型15项通过，包含映射来源面板新增测试；ESLint与Vue类型检查通过。测试仍有既有route/SSR等harness提示，未把它们过滤成零告警；本轮遵从不执行E2E的约束。

本轮按能力推进。设计器已拆出校验、检查器与场景展示，映射已拆出来源、实体/关系编辑及复核/运行展示，具体边界与证据见[前端设计](frontend-design.md)。两个父页仍持有页面级状态、命令及异步归属，后续按实际能力继续收敛；不能因区域提取完成就宣布整页拆分或浏览器验收完成。其余大页面与样式合并仍需具体职责边界、重复语义及主题/窄屏证据。浏览器客户端可以显式使用同源 HTTPS 会话，默认客户端沿用 JSON 登录。[ADR 0007](../adr/0007-browser-session-storage-proposal.md) 记录配置、回退与验证范围。OpenAPI兼容工具已按事件基线接入CI，人工项采用精确契约指纹复核，见[门禁流程](api-compatibility.md)。

P2 测试治理首先处理本轮实际触及的抽取能力：旧 `test_m5_extraction_tasks.py` 更名为 [test_extraction_tasks.py](../../server/tests/test_extraction_tasks.py)，同步生命周期测试和子进程中的导入，19项原断言保持不变。fixture退出先关闭调用方会话，再停止并排空本引擎调度，最后删临时表并释放引擎；两个源库辅助函数也显式释放引擎。相关43项测试在文件名归一化前后发现集合一致，执行43项通过且本批没有告警，原先删表后继续轮询的 `no such table` 已消除。没有全仓改名，也没有隐藏或全局过滤其他依赖告警。

后续告警归因确认：Mock engine 的生命周期测试不应启动真实抽取调度，现显式替换启动/停止并验证调用顺序，真实调度仍由既有并发测试覆盖。本体发布失败回滚后，旧实现通过懒加载取得的校验结果可能在同一Session中残留过期身份；[validation_service](../../server/app/domain/validation_service.py) 现通过报告的 `results` 关系级联写入结果，使回滚能够移除本次新建身份。回归保留失败异常对象，再用同一Session校验并提交，核对历史报告不变、新报告和8项结果完整且没有身份替换告警；请求隔离测试同时保留。未使用全局告警过滤或清空会话来隐藏问题，第三方弃用告警仍另行处理。

1. 本体发布冻结成员资源版本，映射发布冻结本体版本；重跑历史运行不能偷偷使用上游当前草稿。
2. 校验PASS、VIOLATION、NA、NOT_RUN分别表达真实执行结果，缺依赖不能显示通过。
3. 抽取失败不能移动当前成功结果集；幂等运行、来源追溯与带属性关系身份需保留。
4. 登录和权限由后端执行；菜单隐藏只是界面行为。账号审计和业务资产审计有各自范围。
5. 知识文档重处理失败保留上一活动索引；模型版本或配置变化需防止错误索引发布。

## 开发与验证入口

先读[根规则](../../AGENTS.md)和[贡献指南](../../CONTRIBUTING.md)。现有已授权但未提交改动不属于新任务可随意回滚的基线。

| 命令                                                            | 验证范围                                                 |
| --------------------------------------------------------------- | -------------------------------------------------------- |
| `make lint`                                                     | ESLint、vue-tsc、Prettier、Ruff、Mypy、架构边界测试      |
| `make test`                                                     | 前端Node测试与后端pytest                                 |
| `make test-e2e`                                                 | 隔离API/Vite与Chromium主套件                             |
| `make test-e2e-ai`                                              | 本地模型协议夹具，不验证真实模型效果                     |
| `make test-e2e-modeling`                                        | 本体候选确认与草稿应用的专用浏览器套件                   |
| `make test-e2e-governance`                                      | 治理与角色专用浏览器套件                                 |
| `make check-api`                                                | OpenAPI生成类型是否漂移                                  |
| `pnpm run export:api <文件>`                                    | 离线导出当前 OpenAPI JSON，不执行 lifespan               |
| `pnpm run check:api:compat --base <基线文件> --head <当前文件>` | 比较本地契约快照，报告有限规则内的破坏和人工复核项       |
| `node scripts/check-i18n-keys.mjs`                              | 双语key集合是否一致                                      |
| `pnpm run check:docs`                                           | 文档链接与锚点；功能登记存在时验证登记路径和路由/API覆盖 |
| `pnpm run check:docs:staged`                                    | 检查暂存文档并提示实现影响；无登记时功能覆盖为NOT_RUN    |

CI 执行 web、server、严格 API 兼容性和隔离组件检查。Playwright 主套件按 `--shard` 分到三个独立作业，各自使用临时数据库。AI、治理、建模、浏览器会话和会话回退各有一个专项作业。每个作业分别保留失败产物。本地 `make test-e2e` 一次执行完整主套件。

web 任务执行文档链接检查，文档脚本测试随 `test:web` 中的 `test:tools` 一起发现；缺少机读功能登记时仍输出 `NOT_RUN`。后端全量 pytest 会发现迁移一致性与错误码双语测试，不额外用同一测试的重复执行制造覆盖。2026-12-01 本轮仅核对 modeling 的测试发现与配置，未运行 E2E 或远端 CI；本机静态和定向测试不能代替远端工作流通过。

OpenAPI 漂移与兼容检查用途不同。`check:api` 验证当前源码与生成 TypeScript 一致；兼容检查接收两个已导出的本地 JSON，不自行选择目标分支或执行其他版本源码。分别在已确认基线与当前版本的隔离检出中使用 `export:api`，依赖版本需对应各自源码。导出保留 Python 的原始整数精度；不要经 JavaScript 解析、重新序列化后再保存基线。

兼容规则按请求与响应方向分别比较操作、参数、请求体、字段/必填、类型/可空、枚举以及数组和安全数值边界。命名字段增删同时核对附加属性类型约束；开放请求对象新增字段可能收紧原先允许的值，列为人工复核。支持本地 JSON Pointer 引用与递归结构；一般 `allOf`/`oneOf`/联合类型、格式/正则、外部引用和不安全整数等列为人工复核，不自行联网解析。输出 JSON 报告并在标准错误流给摘要：退出码 `0` 仅表示已覆盖范围兼容，`1` 表示检测到破坏，`2` 表示需要人工复核，`3` 表示输入无效。结构相同也不等于已验证服务器行为。比较器保留显式本地入口，CI 另用严格门禁：PR按事件base SHA与合并结果比较，push按before SHA比较；人工项需要绑定原始契约、报告与检查器指纹的复核记录。破坏与无效输入不可豁免，见[API兼容性门禁](api-compatibility.md)。

2026-12-01 P1 本地验证记录：

- `make lint` 通过，包含 192 项架构边界测试；正式前端 761 项、原型 15 项通过。兼容工具补充边界用例后，工具测试单独重跑为 88 项通过（其中兼容比较器 63 项）。
- 后端全量首次为 1880 项通过、371 个 subtest 通过、1 个新增故障注入测试失败；失败来自夹具对只读连接器包装错误原因的预期不符。修正断言后，抽取、证据、规则、任务和迁移相关 76 项全部通过；没有再次运行后端全量。
- OpenAPI 生成类型无漂移，与 `f60479d` 导出的 JSON 语义一致。比较器核对 219 个操作，报告 0 个破坏项、210 个人工复核项、0 个输入错误，退出码为 2；这不表示完整兼容性验证通过。
- 双语 key 和原型隔离检查通过；38 份维护文档的链接检查通过。功能登记缺失，功能/路由/API 自动覆盖检查为 `NOT_RUN`。
- E2E、真实 PostgreSQL、真实 AI 服务及远端 CI 均未执行；host renderer 的组件测试不覆盖浏览器布局、焦点和弹层行为。

纯文档修改按[文档同步规范](../../.agents/conventions/documentation.md)执行结构、格式和内容核验；变更检查脚本时验证其行为。业务代码修改仍按项目风险与测试规则执行，不以文档检查替代业务测试。

2026-12-01 后续批次（`c5ce7c8`、`31f02e9`、`e7308cf`、`1ed6abb`）综合回归：后端全量1914项与371个subtest通过，仍有64条警告，主要为Starlette/AnyIO/rdflib弃用、模型类误收集、lifespan测试连接已在事务中、校验结果identity map替换。前端771项、原型15项通过；ESLint、vue-tsc、Prettier、Ruff和Mypy分别通过，生成类型无漂移，生产2257/原型1306双语键一致。租约范围获得独立Quality复核通过；页面组件与性能工具由Builder整合自查，不冒充独立浏览器审查。未执行E2E、真实PostgreSQL、真实AI或远端CI。

P2新增显式 `check:budget:web` 与 `benchmark:graph`，覆盖入口/路由静态依赖闭包的raw/gzip预算和固定200节点、199/1000边的8种布局容量组合。内存构建不写dist；基准只测纯计算，不当作页面渲染或FPS。指标、阈值、实测与复验方式见[性能预算说明](performance-budget.md)，暂未接入CI。

图谱布局入口 [layouts/index.ts](../../web/src/views/graph/browse/components/layouts/index.ts) 继续暴露相同的24个布局与语义配置解析，计算分别放入同目录网络、树、分层、聚合、空间、时间等职责模块，共用纯类型与标记展示工具。以 `071b4a8` 的固定输入逐值比较4608组布局输出及768组回退输出，坐标、浮点值、数组顺序、边路径、事实身份与提示均完全一致；此次不调整算法、容量阈值或交互。该计算等价证据不能替代真实浏览器性能和画布交互验收。

工具测试99项通过（新增预算与容量测试11项）。本轮未引入依赖；功能登记仍缺失，自动功能/路由/API覆盖检查为NOT_RUN，文档检查仅证明现有链接与结构有效。

## 交付与变更

新增或调整功能时，从[前端路由](../../web/src/router/index.ts)、[API模块](../../server/app/api/v1/)及直接实现和测试定位范围，并按[文档同步规范](../../.agents/conventions/documentation.md)更新相关现存资料。当前没有功能台账或机读登记，不能声称已通过自动功能覆盖检查；交付说明功能名称、源码、入口、测试和文档的对应关系。更新操作行为、限制、配置或权限后，记录验证日期和对应代码范围；停用功能说明去向。

README是导航与启动摘要，现存运维与开发资料由文档中心索引，规则只在 `.agents/conventions/` 定义。PR必须说明文档影响，不能以修改任意Markdown替代相关文档同步。
