# 功能闭环修复记录 · 2026-11-29

范围：用户授权“按照报告依次修复”后的 F01–F12。验证基于 `main` / `af7a7a56d3166a8f0878f987beba9fd55e16b714` 之后的本轮修复，具体提交以包含本记录的 Git 提交为准。本记录不表示已部署，也不把独立原型作为正式功能证据。沿用蓝色主题与紧凑布局，没有新增依赖或数据库迁移。

编号来自本次功能审查，不是全产品功能台账。可选 O01 与尚未确认的 Q 类问题不混入本轮“已修复”。

## 行为变化与验收对应

| 问题                 | 用户可感知变化与实现边界                                                                                                             | 主要实现                                                                                                                                                     | 可重复验证                                                                                                                                                                                                                                                                |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F01 · 重置并发消费   | 同一有效重置令牌只有一个并发请求成功。消费、口令修改、会话吊销及审计同事务；失败回滚后可重试                                         | [账户服务](../../server/app/domain/account_service.py)                                                                                                       | [账户测试](../../server/tests/test_account.py)：两个独立连接争用、过期/弱密码、完整回滚                                                                                                                                                                                   |
| F02 · 改名版本失效   | 改名递增资源编辑版本，更新依赖规则目标并递增规则修订；旧编辑令牌不能覆盖，冻结快照不改                                               | [IRI服务](../../server/app/domain/iri_service.py)                                                                                                            | [实体测试](../../server/tests/test_m1_entity_type.py)、[编辑修订测试](../../server/tests/test_edit_revision.py)                                                                                                                                                           |
| F03 · 关系分段保存   | 机读名与其他字段在单个 PUT、单个事务内保存。改名或语义校验失败均不留下部分成功；修正后可用原编辑令牌重试                             | [关系服务](../../server/app/domain/relation_service.py)、[关系页面](../../web/src/views/semantic-assets/relation-types/RelationTypesPage.vue)                | [关系后端测试](../../server/tests/test_m1_relation.py)、[组件回归](../../web/src/views/semantic-assets/relation-types/__tests__/relation-edit-lifecycle.test.mjs)、[浏览器回归](../../e2e/relation-edit-lifecycle.spec.ts)                                                |
| F04 · 业务域就绪检查 | 空域保留草稿。发布检查核对成员、成员发布版本与冻结依赖，并给出本地化原因及资源编号；补齐后可再验、发布                               | [业务域服务](../../server/app/domain/domain_service.py)、[业务域页面](../../web/src/views/semantic-assets/business-domains/BusinessDomainsPage.vue)          | [域测试](../../server/tests/test_m1_domain.py)、[冻结依赖](../../server/tests/test_ontology_dependencies.py)、[浏览器恢复路径](../../e2e/functional-closure.spec.ts)                                                                                                      |
| F05 · 校验报告归属   | 比对本体 ID、目标、工作稿 ID、编辑版本或冻结版本。版本失配显示实际校验版与当前查看版，并要求重新加载，不显示为当前通过               | [设计器](../../web/src/views/ontology/designer/DesignerPage.vue)                                                                                             | [组件四态及归属](../../web/src/views/ontology/designer/__tests__/designer-interactions.test.mjs)、[迟到历史报告](../../web/src/views/ontology/designer/components/modeling/__tests__/designer-history.test.mjs)、[真实双编辑上下文](../../e2e/functional-closure.spec.ts) |
| F06 · 重启调度       | 应用启动注册元库并恢复到期 PENDING。正常退出停止调度、协作取消并等候自身 worker；可再次启动。取消任务不复活，孤立 RUNNING 不自动重放 | [任务服务](../../server/app/domain/extraction_task_service.py)、[生命周期](../../server/app/main.py)                                                         | [生命周期测试](../../server/tests/test_extraction_task_lifecycle.py)：独立进程共享临时库、仅执行一次、失败保护、取消与启停竞争                                                                                                                                            |
| F07 · 动态详情草稿   | 同一路由切换对象 ID 同样确认未保存输入；拒绝后保留对象、抽屉与草稿。查询参数变化不触发无关确认                                       | [草稿保护](../../web/src/composables/useDraftGuard.ts)                                                                                                       | [真实 RouterView 单测](../../web/src/composables/__tests__/draft-guard.test.mjs)、[三类编辑器应用内/前进/后退](../../e2e/functional-closure.spec.ts)                                                                                                                      |
| F08 · 属性证据入口   | ENTITY 属性证据走实体查询并定位原证据行；关系证据继续走事实查询。保留 graph pin、返回上下文、冻结映射及本体版本                      | [实体详情](../../web/src/views/graph/entities/GraphEntityDetailPage.vue)、[证据追溯](../../web/src/views/graph/evidence/GraphEvidencePage.vue)               | [冻结证据组件](../../web/src/views/graph/__tests__/frozen-detail-evidence.test.mjs)、[真实抽取后来源链](../../e2e/functional-closure.spec.ts)                                                                                                                             |
| F09 · 改密续期       | 改密返回新的 TokenPair，前端仅在原身份有效时原子安装。旧刷新令牌和其他设备凭据失效；迟到刷新响应不能覆盖新凭据                       | [账户 API](../../server/app/api/v1/accounts.py)、[账户安全](../../web/src/views/account/SecurityPage.vue)、[请求客户端](../../web/src/api/client.ts)         | [账户后端](../../server/tests/test_account.py)、[身份及刷新](../../web/src/stores/__tests__/auth.test.mjs)、[真实改密及续期](../../e2e/functional-closure.spec.ts)                                                                                                        |
| F10 · 目录引用遗漏   | 反向引用包括关系主表、两端 ref_table、多态候选和经由表；同一映射/角色跨版本去重                                                      | [元数据服务](../../server/app/domain/metadata_service.py)                                                                                                    | [FK/JUNCTION/ASSOCIATIVE 持久映射测试](../../server/tests/test_m2_metadata.py)                                                                                                                                                                                            |
| F11 · 合法预览表名   | `updates` 等已采集合法标识符可预览。保留目录精确匹配、分号拦截、连接器引用、只读访问及限行限时                                       | [预览服务](../../server/app/domain/preview_service.py)                                                                                                       | [真实临时源库预览](../../server/tests/test_m2_preview.py)、[只读连接器](../../server/tests/test_source_connector.py)                                                                                                                                                      |
| F12 · 工作台草稿跳转 | 本体库和业务域消费并同步合法 status 查询参数。刷新、地址访问和历史导航保持筛选；非法值回到全部。域树只计匹配域，保留不可选的父级层次 | [本体库](../../web/src/views/ontology/ontologies/OntologiesPage.vue)、[业务域](../../web/src/views/semantic-assets/business-domains/BusinessDomainsPage.vue) | [路由筛选组件](../../web/src/views/dashboard/__tests__/draft-handoff.test.mjs)、[真实工作台跳转](../../e2e/functional-closure.spec.ts)                                                                                                                                    |

## 使用与兼容

编辑和发布操作仍需 EDITOR/ADMIN，读取入口沿用原角色约束。修复未改变本体/映射冻结方式，也不自动发布上游依赖。

业务域检查不通过时，先按资源编号处理未发布成员或依赖，再回到域重新检查。设计器报告归属不符时，重新加载后确认可见内容，再校验；报告四态保留 PASS、VIOLATION、NA、NOT_RUN 原义。

新关系更新 `name` 为可选字段，既有只更新其他字段的调用兼容。独立改名入口仍允许未显式携带客户端编辑令牌的旧调用，不宣称所有接口都已实现一致的并发控制。

改密端点现在返回 TokenPair。正式前端会消费该响应；外部客户端需同步保存整个凭据对。调用方旧 access 在原有效期内保留兼容，原 refresh 已失效。错误旧密码、弱密码不轮转凭据。改密与刷新先取得同一用户锁，再处理令牌；加锁后重新读取口令和状态，避免已加载的旧用户对象覆盖刚修改的密码。

抽取停止采用协作取消。源库阻塞操作返回前，停止可能持续等候；未开始队列保留 PENDING。每个引擎独立串行化启停，一个引擎等待退出时不阻挡其他引擎取消。调度线程启动失败会清理运行资源，下次启动可恢复已有待办。强杀/崩溃留下的 RUNNING、分布式调度及恢复时限属于后续明确验收范围。

## 验证记录

所有写入均使用临时 SQLite 元库与源库。浏览器使用隔离 FastAPI/Vite 的正式代码，未访问或修改正式业务库。单元/组件中的 API stub 仅算模拟验证；浏览器中明确通过的业务调用与跨进程测试才算真实链路。

| 检查               | 实际结果与范围                                                                                                                                                                                                                           |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 前端全部 Node 测试 | **748 passed**。初跑的旧测试桩缺少路由更新守卫导出、历史报告夹具缺少 binding，补齐后全量通过；没有删除行为断言                                                                                                                           |
| 后端全量初跑       | **1782 passed / 2 failed**。内存 SQLite 使用 SingletonThreadPool，使连接池计数测试失败；另一项旧兼容测试删除全部成员后直接发布空域，与 F04 新约束冲突。此结果保留，不称为全量全绿                                                        |
| 后端两项失败复验   | 改用隔离文件 SQLite，兼容测试在删除后重新加入已发布成员，仍验证不带编辑令牌的旧调用。连接池、编辑修订和业务域 **44 passed**；空域拒绝仍有独立测试                                                                                        |
| 最新账户回归       | **47 passed**。包含一次性重置竞争、事务回滚、缓存旧口令拒绝，以及改密/刷新两种先后顺序的真实双连接验证                                                                                                                                   |
| 最新调度回归       | **219 passed**，覆盖生命周期、抽取、应用退出和架构；含独立进程恢复持久 PENDING、失败保护与取消。线程启动失败后实际恢复既有待办、并行停止两个引擎两项再定向 **2 passed**，不重复计数                                                      |
| 其他后端定向       | 改名/关系/规则/编辑令牌 **117**、业务域/冻结依赖 **20**、元数据/预览/只读连接器 **55** 项通过。各组与全量有重叠，不相加冒充唯一用例总数                                                                                                  |
| 正式浏览器定向     | 两份正式测试文件共 **12 个唯一个案分组通过**：F04 前置失败修正发布、F05 新旧报告归属、F07 三编辑器 ID 切换与历史导航、F08 属性冻结证据、F09 改密续期及其他设备失效、F12 工作台筛选衔接、4 项关系编辑。账户锁补修后 F09 再跑 **1 passed** |
| 真实核心业务链     | 调度最终补修后 **1 passed**：本体、映射、抽取、幂等性、失败 current 保护、图谱及来源证据。复用审查阶段的临时主链脚本，保留原业务断言并排除旧导航/视觉冒烟段；不是完整 M3 套件或全量 E2E 结论                                             |
| 静态与契约         | Vue 类型检查、全 app Mypy（166 源文件）、变更范围 ESLint/Ruff/格式、双语键、OpenAPI 一致性、diff 空白检查通过；调度补修后的两源文件 Mypy 及 Ruff 另外通过。没有把定向 lint 表述为全仓 lint                                               |
| 文档               | 文档链接检查 **37 份通过**，关联文档格式检查通过；自动功能登记覆盖仍为 **NOT_RUN**                                                                                                                                                       |

后端全量初跑后，账户与调度又按独立复核补充了并发和资源清理修复，以上最新定向结果覆盖这些差异；未重复整套后端测试，因此不声称当前工作区单次全量全绿。

浏览器首次失败包含必填标签定位、树节点 accessible name、输入框值断言及历史请求等待等测试适配问题；修正后逐项重跑通过。模拟接口的组件测试只用于状态、竞态和错误分支证据；临时真实服务上的 UI/API 写入与重新读取用于持久化和衔接证据。

独立复核已确认 F01/F02/F03/F04/F11；F09 用户锁补修为 **PASS**，独立 **8 passed**，覆盖缓存旧口令、两种锁顺序、回滚、时间戳与禁用状态。F06 启动失败和跨引擎关闭的补修复核同为 **PASS**：复核锁序与资源所有权，复用 219 项及加强后 2 项回归证据，并独立执行增量 Ruff/格式/diff 检查；两项原阻断已解除。同一引擎重启等待旧 runtime 收尾，不同引擎的停止不互相阻挡。独立审查仅适用于上述范围，未把它表述为全部页面重新审计。

本机详细日志在 `/tmp/knowledge-functional-fixes-20261129/`：`web-final.log`、`server-all.log`、`backend-followup.log`、`account-lock.log`、`f06-final.log`、`f06-recovery.log`、`browser-final.log`、`browser-account-final.log`、`core-final.log`、`review-summary.md` 等。临时日志不保证长期保留；本记录保留结果、边界及仓库内可重复执行的测试入口。

执行入口：`pnpm -C web test`、`server/.venv/bin/pytest`、`pnpm exec playwright test e2e/functional-closure.spec.ts e2e/relation-edit-lifecycle.spec.ts`。遵循项目测试规范设置隔离数据库和禁用外部模型环境；不要直接复制生产连接运行写入测试。

## 验证边界

- 真实生产 PostgreSQL、外部 PostgreSQL/MySQL 源库、生产多副本与容量测试：NOT_RUN，未提供相应隔离环境。
- 真实外部模型服务：NOT_RUN，本轮未改模型能力或调用外部模型。
- 生产部署、远程 CI、真实会话等待自然到期：NOT_RUN；本轮使用有效刷新令牌实际轮转验证续期，没有把短时等待当作自然到期实测。
- 自动功能登记覆盖：NOT_RUN，仓库无独立机读登记；按上述页面、API、服务、测试及文档人工对应。文档链接检查不能代替完整业务覆盖。
- O01 可选报告定位增强、Q 类待验证问题：未实施。尤其 F06 不代表孤立 RUNNING 已具备安全重放能力。
