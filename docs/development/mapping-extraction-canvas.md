# 映射与抽取类型画布

核查日期为 2026-12-03，基线为 `bdb2ff5` 及本次工作区差异。前端为 Vue 3，后端为 FastAPI。本页记录抽取范围核查、画布操作及验证边界。

## 抽取范围核查

映射方案可以配置本体类型的子集。抽取实体阶段遍历冻结修订的 `entity_maps`，关系阶段遍历 `rel_maps`。未配置的实体类型不会自动进入实体映射循环。关系解析可能为了端点生成引用实体，因此实际结果集可能包含映射实体列表之外的类型。范围描述必须同时保留配置范围与实际产出。[流水线](../../server/app/domain/extraction/pipeline.py)、[来源与关系解析](../../server/app/domain/extraction/source_stages.py)

创建单个任务时，现有请求只接收映射修订、数据源、命名空间、增量标志与计划时间。`ExtractionTask` 保存同一组执行上下文，没有任务级类型选择字段。前端选择已发布映射后提交其修订 ID，异步入口将此 ID 交给 `start_run`。本次仅增加读取展示契约。[任务页面](../../web/src/views/data-integration/tasks/ExtractionTasksPage.vue)、[请求模型](../../server/app/schemas/extraction.py)、[任务模型](../../server/app/models/extraction.py)、[异步入口](../../server/app/api/extraction_runtime.py)

草稿修订的 `onto_version` 为 0。发布映射时冻结本体修订，画布沿 `MappingRevision.onto_version → OntologyRevision.resource_versions → ResourceRevision.payload` 取得双语名称、属性和关系端点。冻结快照损坏时显示错误并允许重试。草稿画布使用编辑页已加载的本体资源，并标明发布时才冻结。[映射服务](../../server/app/domain/mapping_service.py)、[冻结快照](../../server/app/domain/ontology_snapshot.py)、[画布上下文](../../server/app/domain/mapping_graph_service.py)

现有测试覆盖冻结修订读取与草稿拒绝、三个关系模式、幂等重复运行、零产出失败保护、增量水位与历史结果继承。本次增加合法部分映射的实际抽取测试，验证三个本体实体类型中只配置 Employee 时生成两个 Employee，关系数为零。[映射测试](../../server/tests/test_m2_mapping.py)、[抽取测试](../../server/tests/test_m3_extraction.py)、[异步与增量测试](../../server/tests/test_extraction_tasks.py)

以下行号对应本次交付工作区。

| 链路           | 源码与测试位置                                                                            | 证据                                                |
| -------------- | ----------------------------------------------------------------------------------------- | --------------------------------------------------- |
| 表单选择与创建 | `web/src/views/data-integration/tasks/ExtractionTasksPage.vue` 第 325、367 行             | 获取已发布修订 ID，提交五项任务参数                 |
| 请求与持久化   | `server/app/schemas/extraction.py` 第 119 行，`server/app/models/extraction.py` 第 182 行 | 没有任务级类型集合                                  |
| 异步执行       | `server/app/api/extraction_runtime.py` 第 371 行                                          | 持久化的修订 ID 进入 `start_run`                    |
| 草稿与发布     | `server/app/domain/mapping_service.py` 第 176、383 行                                     | 草稿本体版本为 0，发布时固定本体修订                |
| 抽取循环       | `server/app/domain/extraction/pipeline.py` 第 294、331 行                                 | 只遍历修订中的实体映射和关系映射                    |
| 引用实体       | `server/app/domain/extraction/source_stages.py` 第 791、825 行                            | 关系端点解析可能生成来源表类型或 ref 类型的引用实体 |
| 增量基线       | `server/app/domain/extraction_task_service.py` 第 118 行                                  | 按修订、数据源、命名空间及成功可发布结果匹配        |
| 部分范围实跑   | `server/tests/test_m3_extraction.py` 第 207 行                                            | 部分实体映射实际执行并核对完整统计                  |
| 既有保护测试   | `server/tests/test_m3_extraction.py` 第 325、379、593 行                                  | 幂等重复运行、零产出保护、禁止执行草稿              |
| 既有冻结测试   | `server/tests/test_m2_mapping.py` 第 135 行                                               | 冻结修订不受后续草稿影响，草稿不能作为冻结修订读取  |
| 既有增量测试   | `server/tests/test_extraction_tasks.py` 第 192、299、393 行                               | 水位、旧结果继承、失败时保留当前结果                |

## 任务级子集选择的独立决策

任务级子集选择尚待单独决定。实施前需确定以下契约。

| 影响范围             | 需要决定的行为                                                                                                                                       |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| 创建与重跑 API       | `TaskCreateRequest` 与同步 `RunStartRequest` 是否一致支持选择，缺省表示全部还是显式集合，空集合和未知类型如何校验，关系端点依赖如何处理              |
| 任务持久化与运行快照 | 保存实体与关系分别标识的稳定集合、选择格式版本及范围指纹，历史任务缺省恢复为原有全部映射范围                                                         |
| 异步执行与结果解释   | 冻结的选择进入任务、运行快照、指纹、导出和证据，重试保持原选择，避免只在前端过滤                                                                     |
| 增量运行             | 当前基线按映射修订、数据源、命名空间及成功结果匹配。增加子集后须将范围身份纳入基线匹配，并决定扩大或缩小范围时的全量初始化、水位继承和旧结果保留策略 |
| 兼容与测试           | 老客户端省略选择时保持原行为，更新 Pydantic、OpenAPI 生成类型、前端消费类型及错误文案，验证不同子集间无水位或结果污染                                |

现有增量匹配实现见[任务服务](../../server/app/domain/extraction_task_service.py)，增量约束见[增量领域服务](../../server/app/domain/extraction_incremental.py)。本次画布筛选只改变展示。

## 使用方式与交互优先级

已登录的查看者可查看画布与冻结配置，编辑者和管理员可通过现有权限修改草稿或创建任务。映射须引用本体，任务须选择已发布映射。源库访问失败、缺失冻结版本及统计读取失败均显示实际错误。

本次按以下价值顺序改进现有页面。

1. 冻结版本、完整范围与状态准确性。映射工作台的配置步骤提供图表切换，实体、关系和来源分别呈现。同一实体多来源汇入同一目标节点，关系实线箭头展示冻结端点，虚线展示来源映射。详情列出字段、FK、两端候选及经由路径。
2. 节点详情、配置联动与问题定位。Enter、空格或点击节点展开详情，来源节点保持对应映射索引，状态与问题按来源分别展示。问题定位可滚动并聚焦对应字段，普通配置定位进入现有表单或只读配置。表单聚焦同步精确的来源选择，选中项被筛选隐藏时清空筛选并移入视野。预览校验问题进入草稿与已发布画布，修改草稿后沿用现有预览失效机制。
3. 搜索与筛选。可按名称或来源表搜索，筛选实体、关系、已映射、未映射及配置问题。匹配关系时保留真实两端实体，端点上下文用虚线边框和文字标注，隐藏其无关来源节点。匹配数量与额外端点数量分别显示。配置状态提供文字与图例，校验结论以实际预览结果为准。
4. 视口与键盘。适配、缩放、重置、空白拖拽、普通滚轮平移、Ctrl/⌘ 滚轮缩放均有入口。画布聚焦后方向键平移，`+` / `−` 缩放，`0` 适配。聚焦节点自动移入视野，详情关闭或 Escape 返回触发节点。相同尺寸的观察通知保留平移与缩放。控件和节点提供可见焦点。
5. 结果摘要与窄屏。任务创建抽屉、任务行的类型关系图和运行摘要复用相同画布。窄屏控件换行，初始保留可缩放和平移的视图，详情表格在自身容器滚动。过长状态文案省略显示，完整内容保留在无障碍名称、悬停标题和详情中。经由路径与关系属性使用可读路径及表格。

## 统计与状态口径

新增只读 `GET /mappings/revisions/{revision_id}/graph-context` 和 `GET /extraction/runs/{run_id}/type-statistics`，均使用统一响应外壳。生成类型位于 [schema.d.ts](../../web/src/api/schema.d.ts)，前端通过既有 API 客户端消费。

类型计数直接对完整 `EntityIdentity` 与 `GraphTriple` 结果集分组聚合。直接关系按事实行计数，同一端点的多条事实分别计入。派生关系独立汇总，实体总量包括增量继承数据及端点解析生成的实体。它们不会由截断的画布节点列表推算。[统计服务](../../server/app/domain/run_type_statistics.py)

任务未运行显示未运行，运行中显示实际阶段及已有阶段总计数。没有逐类型进度记录时，类型处理状态显示未记录。运行完成后显示各类型实际产出与无数据。失败或取消保留全局失败/取消状态，逐类型状态显示未记录。任务错误明确为 `cancelled_before_start` 时，有证据表明尚未执行，各映射类型显示未运行。候选数据独立展示，没有结果集或缺少必要命名空间时显示统计不可用。候选结果、已发布结果、增量无新增均有明确说明。旧映射类型按返回的 `type_name` 匹配配置范围，保留实际计数。发布结果复用现有实体浏览入口。

## 验证记录

起始工作区干净，基线为 `bdb2ff5`。本次修改留在工作区。

### 后端与统计

在 `server/` 执行以下定向测试，共 347 项通过，有两项既有 httpx/Starlette 弃用告警。包含完整结果集 252 个实体、平行关系事实、独立派生计数、冻结端点、旧映射类型、缺失统计、未结束、失败、取消、无数据及增量无新增场景。

```bash
.venv/bin/pytest -o addopts='' -q tests/test_mapping_type_canvas.py tests/test_m3_extraction.py tests/test_extraction_tasks.py tests/test_m2_mapping.py tests/test_architecture.py
.venv/bin/ruff check app/api/v1/extraction.py app/api/v1/mappings.py app/schemas/extraction.py app/schemas/mapping.py app/domain/mapping_graph_service.py app/domain/run_type_statistics.py tests/test_m3_extraction.py tests/test_mapping_type_canvas.py
.venv/bin/ruff format --check app/api/v1/extraction.py app/api/v1/mappings.py app/schemas/extraction.py app/schemas/mapping.py app/domain/mapping_graph_service.py app/domain/run_type_statistics.py tests/test_m3_extraction.py tests/test_mapping_type_canvas.py
.venv/bin/mypy app
```

Ruff 与格式检查通过。Mypy 检查 187 个源文件通过。

### 前端交互与状态

本轮完整定向批次 141 项通过。随后增加关系路径的双语渲染回归并调整路径展示，再复跑画布与映射渲染的 25 项测试，全部通过。覆盖多来源状态与问题隔离、部分范围、冻结端点与筛选上下文、字段定位、精确选择与焦点恢复、滚轮与视口保留、切换过期响应、真实统计、运行中状态、启动前取消、失败状态及任务跨页刷新。组件行为与 SSR 渲染均在 Node 环境执行。

```bash
node --test web/src/views/data-integration/components/__tests__/*.test.mjs web/src/views/data-integration/mapping/__tests__/*.test.mjs web/src/views/data-integration/tasks/__tests__/extraction-tasks.test.mjs web/src/views/data-integration/runs/__tests__/extraction-runs.test.mjs
node --test web/src/views/data-integration/components/__tests__/*.test.mjs web/src/views/data-integration/mapping/__tests__/mapping-render.test.mjs
pnpm -C web typecheck
```

Vue 类型检查通过。Node 测试存在既有路由钩子与 SSR cssVars 提示。

### 国际化、接口与静态检查

```bash
pnpm -C web gen:api
pnpm -C web check:api
node scripts/check-i18n-keys.mjs
git ls-files -m -o --exclude-standard -z -- ':(glob)web/**/*.vue' ':(glob)web/**/*.ts' ':(glob)web/**/*.mjs' ':(exclude)web/src/api/schema.d.ts' | xargs -0 pnpm exec eslint
git ls-files -m -o --exclude-standard -z -- '*.vue' '*.ts' '*.mjs' '*.json' '*.md' | xargs -0 pnpm exec prettier --check
git diff --check
```

OpenAPI 生成类型无漂移。zh-CN 与 en-US 各有 2336 项生产文案与 1306 项原型文案，键一致。定向 ESLint、Prettier 与差异空白检查通过。pnpm 的本机 globalShims 配置告警与本次业务变更无关。

### 浏览器交互

```bash
pnpm exec playwright test e2e/mapping-type-canvas.spec.ts --list
pnpm exec playwright test e2e/mapping-type-canvas.spec.ts --reporter=list
```

用例发现通过，共 4 个场景，涵盖已发布只读画布、草稿配置联动、任务创建与未运行任务、成功统计与失败候选结果，包含键盘、滚轮和 390px 窄屏断言。

实际浏览器交互验收为 `NOT_RUN`。沙箱内启动隔离 API 时，绑定 `127.0.0.1:8123` 返回 `operation not permitted`。用户已明确授权本次沙箱外隔离测试，但自动审批服务返回 HTTP 503，命令未获执行。本轮续接重试仍在执行前遇到同一故障。已有浏览器工具也遇到同一审批服务故障。本次没有浏览器截图、真实交互或移动端渲染通过证据。

### 文档与独立复核

`pnpm run check:docs` 的 43 份维护文档链接检查通过。功能登记/路由 API 自动覆盖检查为 `NOT_RUN`，仓库缺少 `docs/product/features.json`。人工覆盖范围为映射工作台、任务创建与查看、运行查看、两项读取 API、统计与双语资源。

两次专家委派在执行前因提供方 429 失败，没有产生独立复核结果。当前验证由主执行者完成。全仓测试、完整构建、全量 E2E 和提交前暂存区文档检查未运行。本次使用相关模块的测试、类型及架构检查覆盖改动。

## 涉及文件

| 范围                 | 文件                                                                                                                                                                                                                                                                                                                            |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 读取 API 与模型      | `server/app/api/v1/mappings.py`、`server/app/api/v1/extraction.py`、`server/app/schemas/mapping.py`、`server/app/schemas/extraction.py`                                                                                                                                                                                         |
| 冻结上下文与完整聚合 | `server/app/domain/mapping_graph_service.py`、`server/app/domain/run_type_statistics.py`                                                                                                                                                                                                                                        |
| 前端 API 与生成契约  | `web/src/api/mappings.ts`、`web/src/api/extraction.ts`、`web/src/api/schema.d.ts`                                                                                                                                                                                                                                               |
| 共用业务画布         | `web/src/views/data-integration/components/MappingTypeCanvas.vue`、`FrozenMappingCanvas.vue`、`mappingTypeGraph.ts`                                                                                                                                                                                                             |
| 页面与配置           | `web/src/views/data-integration/mapping/MappingWorkbenchPage.vue`、`mapping/components/FrozenMapping.vue`、`tasks/ExtractionTasksPage.vue`、`runs/ExtractionRunsPage.vue`                                                                                                                                                       |
| 双语资源             | `web/src/locales/zh-CN.json`、`web/src/locales/en-US.json`                                                                                                                                                                                                                                                                      |
| 后端测试             | `server/tests/test_mapping_type_canvas.py`、`server/tests/test_m3_extraction.py`                                                                                                                                                                                                                                                |
| 前端测试             | `web/src/views/data-integration/components/__tests__/mapping-type-graph.test.mjs`、`frozen-mapping-canvas.test.mjs`、`mapping-canvas-interaction.test.mjs`，以及 `mapping/__tests__/mapping-render.test.mjs`、`mapping-wizard.test.mjs`、`tasks/__tests__/extraction-tasks.test.mjs`、`runs/__tests__/extraction-runs.test.mjs` |
| 浏览器测试           | `e2e/mapping-type-canvas.spec.ts`                                                                                                                                                                                                                                                                                               |
| 文档                 | `docs/development/mapping-extraction-canvas.md`、`docs/development/architecture.md`、`docs/README.md`                                                                                                                                                                                                                           |
