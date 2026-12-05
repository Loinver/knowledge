# 2026-12-05 前端细节审查

核验日期：2026-12-05，Asia/Shanghai。项目 K，`main`，Git 基线 `5d5b731a30793e7878c662d1555d78a599a06060`，审查对象包含当前未提交的多标签、界面偏好和搜索标签同行改动。本文保留首次只读审查的证据，并在下节记录用户随后授权“按顺序依次优化调整”后的实施结果。历史问题描述和行号对应修复前快照，当前规则以实施状态和源码为准。

## 实施状态（2026-12-05）

按正确性 → 公共分页与表格 → 表单反馈 → 其余适用页面推广的顺序实施。沿用 Vue 3、自有 UI 组件、现有 API 和权限语义；未迁移框架、改造后端、扩大 KeepAlive 范围或提交部署。

| 项目              | 当前调整                                                                                                                         | 直接验证入口                                                                                          |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| FIX-01–03         | 知识库成功 total 主动夹紧；4 个治理/配置列表严格解析页码并恢复同路由 query；越界按 total 一步定位                                | `knowledge-pagination-return.test.mjs`、4 组 `query-sync` 测试、`frontend-detail-refinements.spec.ts` |
| FIX-04–05         | 关系卡片和表格共享分页窗口；详情只取当前窗口、最多6个并发、取消旧窗口；知识库返回列表上下文贯穿详情、检索和提交                  | `c1-migration.test.mjs`、知识库返回测试、45条关系浏览器场景                                           |
| FIX-06            | 实体、关系、本体、命名空间删除回调返回 Promise；失败返回 false，成功 true，保留既有反馈位置                                      | 实体/命名空间/本体测试、浏览器延迟DELETE与503注入                                                     |
| FIX-07–08         | 样例、运行下载、交换/历史/恢复沿用 `useApiError` 翻译错误和参数；关系端点标签独立加载/失败/重试，ID仍作回退，旧对象/会话结果无效 | 交换、运行、端点标签测试；浏览器标签失败重试                                                          |
| FIX-09 / UX-02–03 | 有真实行操作才进入键盘顺序；分页显示范围/总数/每页条数/总页数，超过5页可跳页；长台账表体按可用高度伸缩、表头固定，翻页滚顶       | 公共分页/表格测试；1366×768、1440×900、1920×1080 用户台账测量                                         |
| UX-01             | 普通台账10/20/50/100，切容量归1；URL、列表偏好、个人默认按顺序恢复；头像→界面偏好设置默认容量；专用范围和有限样例保持            | `list-page-size.test.mjs`、各模块分页测试；完整调用清单见分页台账的实施对照                           |
| UX-04–05 / UX-08  | 6处资产表单关联真实form submit，复用校验与防重复；4处映射/成员/改名控件补显式命名；业务域标签和定义分组去重                      | 资产/业务域表单和映射渲染测试；浏览器Enter保存                                                        |
| UX-06–07          | `_entity_attrs`显示双语“实体属性证据”，原谓词保留；动态成功、连接结果增加status语义，静态提示保持原状                            | 冻结标签和反馈测试；读屏实际播报仍未验证                                                              |
| UX-09 / U01       | 抽取运行明确仅过滤本批，显示本批数/匹配数；无total不显示总页数；运行和预览探到空尾批时恢复上一成功批，提示并停止继续尝试         | 运行/预览定向测试；不新增后端全量过滤或hasMore契约                                                    |
| U02               | 浏览器已复现无空格英文多选标签溢出；标签限制容器宽度并换行，保留完整title和不收缩的移除按钮                                      | `frontend-detail-refinements.spec.ts`真实资产编辑抽屉长标签场景                                       |
| U03               | 200字段单实体详情有限规模验证，保留自然局部滚动，不为属性/角色矩阵等机械分页                                                     | 同一浏览器测试；大规模成员/事实/融合来源仍未验证                                                      |

### 当前分页与表格规则

- 普通台账无偏好时20条，可选10/20/50/100。合法URL容量优先，其次是该列表记住的容量，再是个人默认值。个人默认只影响尚未有列表偏好的新进入列表，避免正在操作时突然重排。
- 图谱实体25/50/100/200、默认50；样例20/50/100、默认20；知识检索本次最多50个命中，按10/20/50展示；文档任务历史无偏好时10条。目录样例5条、映射样例20条仍是有限预览。
- `useListPageSize`只管理显示容量，页码/筛选/请求由页面持有。持久化仅包含列表键和数值，不包含查询内容、业务数据、令牌或草稿。不新增系统管理员菜单或后端配置。
- 共享分页仍是受控组件，保留既有事件和插槽；成功total才用于纠正页码，加载/失败不冒充空结果。总数未知场景继续用批次前后导航。
- 只有声明分页且未显式指定maxHeight的长台账自动计算可用表体高度，最小240px；固定表头保持列标题可见，分页在表体外。详情小表、画布面板显式高度保持各自布局，窄视口允许外层滚动。原有跨页选择含义不变。
- 搜索项label与输入框仍保持同行。表格行内按钮、复选框、链接保持原生键盘行为；无整行操作的行不增加无效Tab停靠。

### 实施验证记录

本节记录实施后的证据；下文“验证记录与证据位置”保留修复前审查证据。测试、截图采用隔离临时数据库或明确的合成夹具，不能代表生产数据与全部页面视觉验收。原18组确认项已完成对应实现；U02长标签已复现并修复，U01与U03的验证深度见下表。

| 范围                     | 实际结果与边界                                                                                                                                                                                                                                                                                  |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 静态整合                 | `pnpm -C web typecheck`（`vue-tsc --build --force`）通过；本轮变动文件的限定ESLint、Prettier检查通过；i18n双语键一致。非本轮dirty文件保留。                                                                                                                                                     |
| 资产、表单与反馈         | 资产/容量24项、冻结标签/证据/建模/命名空间44项、本体/控件39项分批通过；表单/端点/交换/映射专项32项通过。各批有重叠，不累加成去重总数。                                                                                                                                                          |
| 治理、知识库、数据与系统 | 四治理配置页与模板API115项通过；知识库容量10项与相邻功能56项通过；数据接入及系统15个定向文件144项通过。涵盖URL恢复、容量请求、过期响应、失败重试和兼容参数。                                                                                                                                    |
| 共享表格与AI失败分支     | 审查追加发现“失败集合误夹紧”和“AI容量/内容错位”，已修复。公共分页表格13项、AI建模24项通过；结果、页码、容量和偏好按成功请求统一提交，列表重试不会抹去独立初始化错误。                                                                                                                           |
| 表单反馈稳定性           | 浏览器追加复现AI建模自动聚焦字段blur后，新增错误行推动下方按钮，首次鼠标点击落空。`FormField.reserveFeedback`默认关闭，仅为AI相关字段预留一行反馈，真实错误与aria关联保留。表单4项与上述AI/共享表格整合41项通过；首次点击Next的浏览器流程通过。多行错误可自然增高，未宣称任意长度错误均无位移。 |
| 浏览器主回归             | `frontend-detail-refinements.spec.ts` 原6组场景分批通过：长标签、200字段详情、分页纠正与返回上下文、用户台账三尺寸、删除等待/失败与Enter保存/标签重试、英文深色与两种密度。                                                                                                                     |
| 浏览器故障补验           | 同文件追加2组通过：AI第2页20条切换50条失败后，原列表/页码/原生select均保持20，成功重试后同时更新，且无重复请求；关系列表失败保留URL第2页，重试成功保留窗口，成功空集合才归1。AI列表使用明确的合成响应，真实模型生成/校验/应用未执行。                                                           |
| 多标签相邻回归           | `workspace-tabs.spec.ts` 定向3项通过：有/无多标签的列表位置恢复、保存中刷新保护、删除期间关闭/刷新保护。未扩大缓存范围。                                                                                                                                                                        |
| U01：未知total尾批       | 运行与样例组件受控测试覆盖20/40整倍数空尾批、恢复上一成功批、停止next、失败重试、迟到请求及offset10000边界。未声称所有真实数据源已经浏览器验收。                                                                                                                                                |
| U02：长文本              | 1366宽真实浏览器先复现无空格英文多选标签越界，修复后验证容器边界和删除按钮可达；主会话复看截图，完整文案可换行及title查看。                                                                                                                                                                     |
| U03：可增长详情          | 仅完成200字段单实体详情的API夹具及浏览器验证：200行可达、末行可滚动、页面无横向溢出。不推导大规模成员、事实、融合来源均已验收。                                                                                                                                                                 |

浏览器截图保存在本机 `docs/design/2026-12-05-workspace/evidence/frontend-detail-refinements/`（gitignore），含三尺寸用户台账、英文深色舒适/紧凑密度、关系卡片末页、长标签、200字段详情。主会话人工复看1366中文台账、1366英文深色紧凑台账和长标签抽屉；其他尺寸依据浏览器布局测量及截图产物，不等同逐页人工验收。主要日志在 `/private/tmp/knowledge-ui-optimization/`；治理、数据系统、知识库专项另见 `/private/tmp/frontend-k-final-tests.log`、`/tmp/k-frontend-final-tests.log`、`/private/tmp/knowledge-fix-ux01-*.log`。

独立Quality复查确认上述两项源码阻塞已解除；主会话随后完成2组浏览器故障补验。新增`reserveFeedback`的独立SSR语义/语法/diff复查为PASS，指定范围无未决阻塞。原6组与新增2组共8组新场景分批通过，加既有多标签专项3组；不是一次全量E2E运行。首次故障测试夹具缺少`KG.OK`外壳、后续错误提示定位器的问题均修正后重跑，历史失败不记为通过。专家各自的限定测试与主会话整合检查分开记录。

最终限定ESLint覆盖84个本轮前端源码/测试文件，Prettier覆盖91个本轮文件，均通过；E2E目录不在现有ESLint配置范围内，该文件的lint被忽略，不能记为lint通过，其实际执行和格式检查另有证据。i18n生产2414/原型1306双语键一致，59份维护文档链接及`git diff --check`通过。隔离测试结束后确认8123/5199端口无遗留监听服务。

未执行全仓构建、全量E2E、真实外部模型调用、生产规模压力测试、实际读屏及操作系统中文输入法组合流程；组合输入保护目前仅为实现和定向代码检查。仓库缺少 `docs/product/features.json`，机读功能登记/路由API覆盖为 `NOT_RUN`，`check:docs` 的维护文档链接通过不代表该覆盖已完成。人工覆盖范围为本报告43个路由入口和分页台账24个上下文，未宣称全应用所有主题/尺寸/权限状态均已视觉验收。

## 结论与计数口径（首次审查）

本轮归并出 **18 组具体优化项：9 组缺陷、9 组体验改进**；另有 **3 组待验证项**，不混入确认数量。按影响排为 P2 14 组、P3 4 组，未取得足以列为 P0/P1 的证据。这不代表所有复杂业务状态都已排除问题。

- 按根因计数，同一公共组件影响多个页面只计一组。例如 20 个固定容量场景不计作 20 个缺陷。
- 页面覆盖以实际路由为准：43 个页面入口，包括详情、公开页和错误页；重定向不单独计页面。
- 分页覆盖：33 个生产 SFC 中 42 个组件调用，合并替代视图和复用组件后是 24 个分页上下文、17 个无分页上下文。它们不是页面数量。
- 证据等级：**B** 为本轮浏览器实际观察或操作复现；**S** 为当前源码/契约确认；**T** 为定向测试或受控脚本。B 也只覆盖注明的场景，不扩张为整页操作验收。
- 已完成的搜索标签同行、多标签和个人界面偏好不重复列为待修。沿用现有 Vue 3、自有 UI/业务组件、主题及国际化体系。

完整 pageSize、事件接入、URL、末页处理和接口边界见[分页台账](frontend-pagination-inventory-2026-12-05.md)。

## 缺陷清单

以下 9 组均为 P2。优先处理数据可见性、上下文和操作反馈，再处理键盘一致性。

| 编号   | 问题与影响                                                                            | 影响入口                          | 证据                            | 最小处理方向                                             |
| ------ | ------------------------------------------------------------------------------------- | --------------------------------- | ------------------------------- | -------------------------------------------------------- |
| FIX-01 | 知识库卡片视图越界后显示空态，用户误以为没有知识库                                    | K01                               | B/S/T                           | 成功取得 total 后主动夹紧页码，不依赖分页器是否挂载      |
| FIX-02 | 4 页的 URL page 接受小数/Infinity，且仅初始化读取 query，同实例跳转可能与页面状态脱节 | V01–V04                           | B/S/T，浏览器只复现规则页非法值 | 严格解析正安全整数，明确 URL 与已提交查询的同步归属      |
| FIX-03 | 规则列表越界时逐页回退，请求数随越界页码增加                                          | V01                               | B/S/T                           | 根据 total/pageSize 一步定位有效末页                     |
| FIX-04 | 关系卡片展示全量，详情只加载原始前 40 条，后续端点显示问号                            | O04                               | B/S                             | 卡片与表格统一分页窗口，按当前可见集合取详情             |
| FIX-05 | 知识库进入检索、提交查询时丢失返回列表的上下文                                        | K01–K03                           | B/S                             | 在明确的跳转中传递已经校验的 baseReturn                  |
| FIX-06 | 4 个列表的删除确认丢弃 Promise，请求未完成确认框已经关闭                              | O01/O02/O04/O06                   | B/S，浏览器复现实体类型列表     | 返回真实异步结果，成功关闭，失败保留可恢复的确认状态     |
| FIX-07 | 部分失败反馈只有技术码或原始 reason，没有使用已有错误翻译                             | D03/M03/V05 及版本历史/恢复子组件 | S                               | 复用 useApiError，保留当前反馈位置，附加诊断码           |
| FIX-08 | 关系详情端点标签请求失败被吞掉，仅显示 #ID，当前页没有失败提示或针对性重试            | O05                               | S                               | 保留 ID 回退，独立呈现标签加载状态和重试                 |
| FIX-09 | 无整行操作的表格行也进入 Tab 顺序，并拦截空格键                                       | 共享表格；S01 复现                | B/S                             | 仅有实际整行交互的行启用行键盘行为，保持单元格操作可聚焦 |

### FIX-01：有数据却显示“尚无知识库”

源码：`web/src/views/knowledge/KnowledgeBaseListPage.vue:249,283`；`web/src/views/knowledge/composables/useKnowledge.ts:140`。默认 cards 仅在 `total > 20` 时挂分页器，没有独立的远程页码纠正。

本轮在隔离数据库创建 1 条知识库，打开 `/knowledge-bases?page=2`。接口返回 `total=1, items=[]`，URL 仍为第 2 页，页面显示“当前 1 项”和“尚无知识库”，分页器数量为 0。数据没有删除，错误来自展示页码。验收应覆盖直接 URL、归档后总数下降、卡片/表格切换。

### FIX-02–FIX-03：页码输入与恢复

源码：`GovernanceRulesPage.vue:47,337,384`、`StandardClausesPage.vue:46,318`、`AssemblyTemplatesPage.vue:56,666`、`EnumDictionariesPage.vue:53,378`，完整路径见覆盖表和分页台账。

四页使用 `Math.max(1, Number(route.query.page) || 1)`，并只在初始化从 query 读入。规则页实测 `?page=1.5` 请求原样发送，服务返回 **HTTP 400**；不能按框架默认行为推断为 422。空规则列表打开 `?page=5`，实测请求顺序为 **5 → 4 → 3 → 2 → 1**。同实例 query 变化的脱节由受控脚本确认，四页真实浏览器前进/后退仍需逐页复验。

验收：非法页码不进入 API；合法越界最多一次越界读取加一次有效末页读取；筛选、浏览器前后退与同路由跳转使用同一份已提交查询。保留既有请求归属与取消保护。

### FIX-04：关系卡片与详情窗口不一致

源码：`web/src/views/semantic-assets/relation-types/RelationTypesPage.vue:198,718,1198,1247,1259`。`DETAIL_CAP=40` 只限制详情请求，卡片 `v-for` 仍遍历全部 filtered。

本轮创建 45 条虚构关系，打开 `/ontology/relation-types?view=card`：45 张卡片、0 个分页器、40 个详情请求，`AuditRelation41` 至 `AuditRelation45` 的端点为 `?`。这是一组窗口归属问题，不拆成多个 pageSize/问号缺陷。还需复验按状态/业务域筛选后，可见项落在原始前 40 条之外的情况。

### FIX-05：知识库返回上下文断链

源码：`KnowledgeBaseListPage.vue:38` 创建 baseReturn；`KnowledgeBaseDetailPage.vue:275` 进入搜索未传递；`KnowledgeSearchPage.vue:147` 提交 query 再次丢弃。

本轮使用来源 `/knowledge-bases?q=Audit&status=all&sort=name`，分别验证“详情 → 检索”和“直接带 baseReturn 进入检索 → 提交查询”，两处参数都消失。修复只传递已验证的返回路径；不要无差别继承旧 evidence、旧文档任务页码等 query。

### FIX-06：删除确认的等待和失败归属

源码：`EntityTypesPage.vue:331`、`RelationTypesPage.vue:423`、`NamespacesPage.vue:152`、`OntologiesPage.vue:217` 使用 `onPositiveClick: () => void remove(row)`；`web/src/components/ui/UiPopconfirm.vue:38` 期待可等待的回调结果。

本轮对专用测试实体的 DELETE 延迟响应，再注入 503：确认框在请求完成前已关闭，失败后原行仍在。这里没有证明数据误删，也不是“无任何失败反馈”；问题是确认流程提前结束。仅去掉 void 不一定足够：调用方若 catch 后返回 undefined，失败仍会关闭，需要明确成功/失败返回值。验收包含等待态、防重复、失败重试/取消、成功关闭，附查等待时 Escape/遮罩行为。

### FIX-07–FIX-08：失败信息必须可理解、可恢复

FIX-07 源码：`SamplePreviewPage.vue:67,194,502`、`ExtractionRunsPage.vue:173,191`、`OntologyExchangePage.vue:79,125`、`OntologyRestore.vue:87,115`、`OntologyHistory.vue:46`。这些路径用 code 或 reason 拼接通用失败句，绕过 `web/src/composables/useApiError.ts:28` 已有解释能力。修复时保留结构化 params 和未知码回退，避免同一失败新增重复提示。

FIX-08 源码：`web/src/views/semantic-assets/relation-types/RelationTypeDetailPage.vue:74,100`。标签加载 catch 只清空 map。应区分可靠 ID 回退与标签请求失败，详情主体仍可看；重新激活目前会重取，不能说永久无法恢复。这两项尚未做浏览器故障注入。

### FIX-09：无效的行键盘停靠

源码：`web/src/components/ui/UiDataTable.vue:271,421`。所有非 disabled 行都 `tabindex=0`，Enter/Space 无条件进入 activate。

用户管理页没有 rowClick。实测聚焦 TR 后按空格，`defaultPrevented=true`、URL 不变、表格 scrollTop 不变。每条无行操作记录多一次无效键盘停靠。验收需同时保留真正可预览的资产行、行内按钮、checkbox、链接的现有行为。

## 体验改进清单

以下 9 组已有当前行为依据，但不等同于功能故障；新增能力部分明确列依赖。

| 编号/优先级 | 当前细节与依据                                                                                                                                                                                             | 建议及验收                                                                                                     |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| UX-01 / P2  | 24 个分页上下文只有 4 个可调容量；多数只固定 20。EvidenceTable 改容量没有明确回首页/保留锚点；关系 URL page_size 不限制到候选集合。见分页台账                                                              | 按下节统一高频列表容量、默认值和恢复规则，逐个接入 API 参数/事件。有限样例不强制扩容                           |
| UX-02 / P3  | `UiPagination.vue:79–118` 使用“当前显示 20”，只显示“第 N 页”，没有总页数/范围/跳页；`TableToolbar.vue:21`、分页器与页面标题重复总数。S01 实测 3 处数量                                                     | 分页统一“共 N 条、范围、每页条数、页码/总页数”；大量页数再提供跳页。总数未知时明确采用下一批模式，不虚构总页数 |
| UX-03 / P2  | `UiDataTable.vue:306–324` 默认 maxHeight600，表头无 sticky。用户表滚动160后表头离开容器；1366/1440 下表格底部和分页在首屏之外                                                                              | 长台账使用随可用高度伸缩的表体、固定表头和稳定分页区；普通详情表保留自然页面滚动。不要全局给所有表强加同一高度 |
| UX-04 / P2  | 6 处资产表单仅 footer 鼠标点击保存，未接 FormContainer submit。例 `OntologiesPage.vue:592,651`、`BusinessDomainsPage.vue:831,899`、`EntityTypeDetailPage.vue:1234,1292`、`RelationTypesPage.vue:1343,1432` | 接已有 @submit 与 form ID 关联，单行 Enter 行为一致；textarea 换行、中文输入法组合、防重复及校验聚焦保持正确   |
| UX-05 / P2  | 4 个控件主要依赖 placeholder：`MappingWorkbenchPage.vue:1774,1995`、`BusinessDomainsPage.vue:738`、`EntityTypeDetailPage.vue:988`                                                                          | 增加稳定业务标签或显式命名，已有搜索标签保持同行；待 accessibility tree/读屏复验，不断言当前完全无可访问名称   |
| UX-06 / P2  | G04 实测 `_entity_attrs · 未翻译`。`useFrozenRelationLabels.ts:43` 把系统谓词按普通关系回退；后端 `evidence_service.py:227,305` 已定义实体属性证据                                                         | 为已有系统谓词提供双语友好名称，原码保留诊断；普通未知谓词仍诚实显示缺译，冻结关系标签不变                     |
| UX-07 / P3  | `UiAlert.vue:27` 只默认赋 error role=alert；部分保存成功、连接测试结果没有 status/live 语义。例 `NamespacesPage.vue:196`、`DataSourcesPage.vue:682`                                                        | 对用户操作后的动态结果使用适当状态播报；不能把所有静态提示都变成 live。读屏验证一次播报且不抢焦点              |
| UX-08 / P3  | `BusinessDomainsPage.vue:848–849` 连续嵌套两个同名“定义”FormSection                                                                                                                                        | 调整标签/定义分组，去掉重复标题，核对可视层级及 fieldset 语义                                                  |
| UX-09 / P3  | 运行状态只筛当前远程20条，文案已明确“筛选当前页记录”。`ExtractionRunsPage.vue:39–47,198–237`                                                                                                               | 先强化当前页作用域；若实际任务需要全量状态筛选，单列后端过滤契约。不能只改文案宣称全量搜索                     |

UX-03 的实际测量：

| CSS 视口  | 表体顶部 / 高度 | scrollTop=160 后表头顶部       | 页面横向溢出 | 判断                             |
| --------- | --------------- | ------------------------------ | ------------ | -------------------------------- |
| 1366×768  | 438 / 600 px    | 279 px，早于容器顶部，已被裁掉 | 无           | 表头消失，表体与分页需外层滚动   |
| 1440×900  | 394 / 600 px    | 235 px，早于容器顶部，已被裁掉 | 无           | 同上                             |
| 1920×1080 | 394 / 600 px    | 235 px，早于容器顶部，已被裁掉 | 无           | 仍有表头问题，不能用大屏代替修复 |

测试为 30 条虚构账号、当前页 20 条，Chromium、中文、Asia/Shanghai、DPR1、默认缩放。表体内容高度 1227px。没有将正常纵向滚动本身判定为 bug。

## pageSize 建议规范与配置归属

以下保留首次审查的建议，已实施范围与最终取舍见文首“实施状态”。

1. **普通台账默认 20，候选 10/20/50/100**。优先用户/审计、治理配置、实体类型、知识库/文档、抽取任务。图谱实体已有 25/50/100/200、默认50，保留专业场景差异；预览继续20/50/100、上限100。
2. **容量变化回第1页**，清理只属于当前页的临时选中，滚到表体顶部；搜索/排序/筛选同样回首页。既有明确跨页选择能力另行保持语义，不能静默变成全量操作。
3. **page、pageSize、查询参数、显示范围必须同源**。严格正整数与候选白名单；total下降直接夹紧到有效末页。卡片与表格使用同一分页窗口。
4. **恢复优先级建议**：合法当前 URL → 当前列表的容量偏好 → 个人默认容量 → 页面默认值。默认容量属于“头像 → 界面偏好”，不需要新增系统管理员配置菜单；普通用户可自行调整。页面容量选择器保留即时覆盖能力。
5. **偏好与工作上下文分开**：持久化显示容量不等于持久化草稿、选中对象或无限 KeepAlive。按现有会话/账号清理规则处理工作上下文，不扩大缓存页面范围。
6. **总数已知**使用“共125条 · 21–40条”“每页20条”“第2/7页”，必要时提供跳页；**总数未知**使用批次与上一批/尝试下一批，不显示假的总数/最后页。
7. **受限样例/结果集例外**：目录样例固定5条、映射样例固定20条、检索只对本次最多50条命中分页，不能通过放大pageSize宣称查询了全库。角色能力矩阵只有3项，不需要分页。
8. **接口边界**：知识库/文档/文档任务、预览和AI建模上限100；实体/治理/账户/抽取等相关分页接口上限200；具体以台账记录的调用端点为准。任务历史客户端当前固定10、模板客户端当前固定20，接入选择器必须同时调整调用参数。

## 待验证项

以下 3 项不计入18组确认项，也不预先要求引入虚拟列表、新 Store 或后端改造。

| 编号 | 现有证据与未知                                                                                  | 下一步最小验证                                                                              |
| ---- | ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| U01  | 运行数组接口无total，next按是否取满判断；样例truncated也是“取满limit”，整倍数末尾可能再进空窗口 | 用恰好20/40条和空尾页验证提示、上一页恢复及offset10000边界，再决定是否需要hasMore/total契约 |
| U02  | UiSelect 多选长token缺少专门chip宽度规则，但popup已有滚动上限，不能断言必定溢出                 | 长中文、无空格英文、多选标签，在窄抽屉及英文界面查看换行、移除按钮与键盘可达                |
| U03  | 17个无分页上下文中的成员、属性、引用、事实、融合来源等可增长，当前缺真实规模证据                | 先测行数、定位时间、滚动与请求范围；小集合、对照矩阵、Top30不机械分页                       |

## 全页面覆盖表

43 个入口全部有当前源码定位和本轮渲染记录。表内编号沿用现有 E2E 矩阵，仅为本次审查索引，不是产品功能登记；E03 为本轮补查。B42 指现有42入口真实API渲染测试，B+指补充浏览器操作。常规缺陷/建议编号同时适用于该页使用的公共组件，不逐页重复计数。

| 索引 | 页面 / 路由                     | 用户任务 / 布局                     | 源码入口                                                                                                                    | 本轮覆盖与处理项                            |
| ---- | ------------------------------- | ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- |
| A01  | `/login`                        | 登录；认证表单                      | [LoginPage.vue](../../web/src/views/auth/LoginPage.vue)                                                                     | B42；未新增独立问题                         |
| A02  | `/register`                     | 注册；认证表单                      | [RegisterPage.vue](../../web/src/views/auth/RegisterPage.vue)                                                               | B42；未新增独立问题                         |
| E03  | `/identity-unavailable`         | 身份服务恢复；异常恢复              | [IdentityUnavailablePage.vue](../../web/src/views/errors/IdentityUnavailablePage.vue)                                       | B+；B+直接渲染；恢复按钮未执行              |
| A03  | `/forgot-password`              | 找回入口；能力限制说明              | [ForgotPasswordPage.vue](../../web/src/views/auth/ForgotPasswordPage.vue)                                                   | B42；当前明确不提供自助找回                 |
| A04  | `/reset-password`               | 重置密码；认证表单                  | [ResetPasswordPage.vue](../../web/src/views/auth/ResetPasswordPage.vue)                                                     | B42；无token态；有效token提交未验           |
| W01  | `/`                             | 概览与下一步；工作台                | [DashboardPage.vue](../../web/src/views/dashboard/DashboardPage.vue)                                                        | B42；未新增独立问题                         |
| K01  | `/knowledge-bases`              | 知识库筛选与进入；卡片/表格         | [KnowledgeBaseListPage.vue](../../web/src/views/knowledge/KnowledgeBaseListPage.vue)                                        | B42；FIX-01/FIX-05/UX-01；B+                |
| K02  | `/knowledge-bases/:id`          | 文档管理与检索入口；详情+表格+抽屉  | [KnowledgeBaseDetailPage.vue](../../web/src/views/knowledge/KnowledgeBaseDetailPage.vue)                                    | B42；FIX-05/UX-01；B+                       |
| K03  | `/knowledge-bases/:id/search`   | 检索与引用阅读；搜索结果+证据抽屉   | [KnowledgeSearchPage.vue](../../web/src/views/knowledge/KnowledgeSearchPage.vue)                                            | B42；FIX-05；本次命中集合分页；B+           |
| O01  | `/ontology/ontologies`          | 本体管理；资产列表+表单             | [OntologiesPage.vue](../../web/src/views/ontology/ontologies/OntologiesPage.vue)                                            | B42；FIX-06/UX-01/UX-04                     |
| O06  | `/ontology/namespaces`          | 命名空间登记；列表+表单             | [NamespacesPage.vue](../../web/src/views/semantic-assets/namespaces/NamespacesPage.vue)                                     | B42；FIX-06/UX-07；U03                      |
| O02  | `/ontology/entity-types`        | 实体类型筛选与查看；列表/卡片       | [EntityTypesPage.vue](../../web/src/views/semantic-assets/entity-types/EntityTypesPage.vue)                                 | B42；FIX-06/UX-01；B+删除等待               |
| O03  | `/ontology/entity-types/:id`    | 属性、关系、规则维护；详情+编辑表单 | [EntityTypeDetailPage.vue](../../web/src/views/semantic-assets/entity-types/EntityTypeDetailPage.vue)                       | B42；UX-04/UX-05/UX-07；U03                 |
| O04  | `/ontology/relation-types`      | 关系筛选与端点查看；列表/卡片       | [RelationTypesPage.vue](../../web/src/views/semantic-assets/relation-types/RelationTypesPage.vue)                           | B42；FIX-04/FIX-06/UX-01/UX-04；B+45卡片    |
| O05  | `/ontology/relation-types/:id`  | 关系端点与约束；对象详情            | [RelationTypeDetailPage.vue](../../web/src/views/semantic-assets/relation-types/RelationTypeDetailPage.vue)                 | B42；FIX-08；U03                            |
| O07  | `/ontology/domains`             | 业务域与成员维护；主从列表+表单     | [BusinessDomainsPage.vue](../../web/src/views/semantic-assets/business-domains/BusinessDomainsPage.vue)                     | B42；UX-04/UX-05/UX-08；U03                 |
| O08  | `/ontology/designer`            | 建模与AI建议；资源/画布/属性工作台  | [DesignerPage.vue](../../web/src/views/ontology/designer/DesignerPage.vue)                                                  | B42；AI建议列表固定20；复杂画布交互未全验   |
| D01  | `/datasources`                  | 连接管理与测试；列表+表单           | [DataSourcesPage.vue](../../web/src/views/data-integration/sources/DataSourcesPage.vue)                                     | B42；UX-01/UX-07                            |
| D02  | `/datasources/catalog`          | 结构与字段对照；树+字段表+侧栏      | [DataCatalogPage.vue](../../web/src/views/data-integration/catalog/DataCatalogPage.vue)                                     | B42；完整字段与5条样例，无需机械分页        |
| D03  | `/datasources/preview`          | 只读样本查询；参数+结果表           | [SamplePreviewPage.vue](../../web/src/views/data-integration/catalog/preview/SamplePreviewPage.vue)                         | B42；FIX-07；U01                            |
| M01  | `/extraction`                   | 映射配置与发布；分步工作台          | [MappingWorkbenchPage.vue](../../web/src/views/data-integration/mapping/MappingWorkbenchPage.vue)                           | B42；UX-05；固定20样例保持用途              |
| M03  | `/extraction/runs`              | 运行与结果/隔离；列表+报告详情      | [ExtractionRunsPage.vue](../../web/src/views/data-integration/runs/ExtractionRunsPage.vue)                                  | B42；FIX-07/UX-01/UX-09；U01                |
| M02  | `/extraction/tasks`             | 任务配置与监控；列表+配置/详情      | [ExtractionTasksPage.vue](../../web/src/views/data-integration/tasks/ExtractionTasksPage.vue)                               | B42；UX-01                                  |
| M04  | `/extraction/ai-assist`         | 文本抽取候选；输入+候选审阅         | [AiAssistPage.vue](../../web/src/views/data-integration/mapping/ai-assist/AiAssistPage.vue)                                 | B42；未调用真实模型；未新增独立问题         |
| G01  | `/graph`                        | 图谱与邻域查看；画布+面板           | [GraphBrowsePage.vue](../../web/src/views/graph/browse/GraphBrowsePage.vue)                                                 | B42；类型矩阵/Top30不分页；U03事实集合      |
| G02  | `/graph/entities`               | 实体检索与进入；远程台账            | [GraphEntitiesPage.vue](../../web/src/views/graph/entities/GraphEntitiesPage.vue)                                           | B42；已可选25/50/100/200；沿用O02/UX-03     |
| G03  | `/graph/entities/:id`           | 属性/边/证据查看；详情页签+表格     | [GraphEntityDetailPage.vue](../../web/src/views/graph/entities/GraphEntityDetailPage.vue)                                   | B42；O06证据复用；U03                       |
| G04  | `/graph/evidence`               | 来源链追溯；证据表+检查器           | [GraphEvidencePage.vue](../../web/src/views/graph/evidence/GraphEvidencePage.vue)                                           | B42；UX-01/UX-06；B可见系统谓词             |
| G05  | `/graph/reports`                | 校验结果查看；选择器+结果/详情      | [ValidationReportsPage.vue](../../web/src/views/ontology/validation/ValidationReportsPage.vue)                              | B42；本轮未运行校验，保留未执行语义         |
| V01  | `/governance/rules`             | 规则维护；搜索表格+编辑             | [GovernanceRulesPage.vue](../../web/src/views/governance/rules/GovernanceRulesPage.vue)                                     | B42；FIX-02/FIX-03/UX-01；B+                |
| V02  | `/governance/clauses`           | 条款维护；搜索表格+编辑             | [StandardClausesPage.vue](../../web/src/views/governance/clauses/StandardClausesPage.vue)                                   | B42；FIX-02/UX-01                           |
| V03  | `/governance/enum-dictionaries` | 枚举与版本引用；搜索表格+详情       | [EnumDictionariesPage.vue](../../web/src/views/semantic-assets/configuration/enum-dictionaries/EnumDictionariesPage.vue)    | B42；FIX-02/UX-01；U03                      |
| V04  | `/governance/templates`         | 模板维护与复用；搜索表格+编辑       | [AssemblyTemplatesPage.vue](../../web/src/views/semantic-assets/configuration/assembly-templates/AssemblyTemplatesPage.vue) | B42；FIX-02/UX-01                           |
| V05  | `/governance/export`            | 导入导出与恢复；页签+表单/历史      | [OntologyExchangePage.vue](../../web/src/views/governance/exchange/OntologyExchangePage.vue)                                | B42；FIX-07；本轮未执行真实导入恢复         |
| A05  | `/account/profile`              | 资料维护；编辑表单                  | [ProfilePage.vue](../../web/src/views/account/ProfilePage.vue)                                                              | B42；未新增独立问题                         |
| A06  | `/account/security`             | 改密与会话；编辑表单                | [SecurityPage.vue](../../web/src/views/account/SecurityPage.vue)                                                            | B42；未新增独立问题                         |
| A07  | `/account/preferences`          | 个人显示偏好；设置表单              | [PreferencesPage.vue](../../web/src/views/account/PreferencesPage.vue)                                                      | B42；O01容量默认值建议归此                  |
| S01  | `/system/users`                 | 账号管理；搜索表格+弹窗             | [UsersPage.vue](../../web/src/views/system/users/UsersPage.vue)                                                             | B42；FIX-09/UX-01/UX-02/UX-03；B+三尺寸     |
| S02  | `/system/roles`                 | 角色能力对照；固定3项矩阵           | [RolesPage.vue](../../web/src/views/system/roles/RolesPage.vue)                                                             | B42；不分页；公共行焦点D09适用              |
| S03  | `/system/audit-logs`            | 业务/账号审计查询；双页签搜索表格   | [AuditLogsPage.vue](../../web/src/views/system/audit-logs/AuditLogsPage.vue)                                                | B42；UX-01/UX-02/UX-03；主页面B42为业务审计 |
| S04  | `/system/ai-models`             | 模型配置管理；概览+搜索表格/编辑    | [AiModelsPage.vue](../../web/src/views/system/ai-models/AiModelsPage.vue)                                                   | B42；UX-01/UX-02/UX-03；无真实模型连接验证  |
| E01  | `/forbidden`                    | 权限受限恢复；异常恢复              | [ForbiddenPage.vue](../../web/src/views/errors/ForbiddenPage.vue)                                                           | B42；直接访问渲染，不代表权限矩阵全验       |
| E02  | `/:pathMatch(.*)*`              | 无效路径恢复；异常恢复              | [NotFoundPage.vue](../../web/src/views/errors/NotFoundPage.vue)                                                             | B42；直接访问未知路径                       |

“未新增独立问题”只表示本轮证据没有支持新的根因组，不能理解为该页面所有交互均通过。表内 B42 主要是入口、标题/API及现有断言；例如 AI 页面没有执行真实模型调用，校验页停留于未执行状态，样例页入口测试尚未点击预览，知识检索入口测试尚未查询。额外操作以本文具体复现为准。

## 按顺序实施建议

| 批次             | 范围与依赖                                                                     | 验收重点                                                                                                                |
| ---------------- | ------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------- |
| 1 先修正确性     | FIX-01–FIX-05：越界、URL同步、卡片窗口、返回上下文；复用现有分页解析和请求归属 | 合法/非法页码、空末页、total骤减、前进后退、同路由query；45条关系与筛选后的卡片详情；知识库完整返回链                   |
| 2 公共分页与表格 | UX-01–UX-03、FIX-09；确定默认容量和个人偏好，先接实体/用户/治理代表页          | 控件与请求pageSize一致；切容量/筛选/排序归1；表头和分页稳定；1366/1440/1920、长列、英文、两种密度；键盘行与单元格不冲突 |
| 3 表单与操作反馈 | FIX-06–FIX-08、UX-04–UX-08；复用FormContainer、UiPopconfirm、useApiError       | 慢/失败/重复提交；Enter、IME、校验聚焦；标签加载失败重试；系统谓词专用文案；动态播报                                    |
| 4 推广与专项决策 | 将批次2推广到剩余适合的分页上下文；UX-09、U01–U03先验证依赖                    | 每个调用点勾选台账；无total接口不伪装精确分页；有限样例、角色矩阵等例外保持明确；按实际数据规模决定专项改造             |

每批完成后更新本报告的处理状态和实际证据，不把建议直接改写成“已实现”。此段为首次审查时的边界；后续授权实施情况见文首，没有提交或部署。

## 验证记录与证据位置

- **已验证**：43个入口源码定位；42个入口在1440×900下运行 `pnpm exec playwright test e2e/ui-redesign.spec.ts --grep 'desktop_1440x900.*@routes'`，42/42通过；另补 identity-unavailable 直接渲染。此错误页未模拟身份服务中断后的完整恢复链。
- **已验证**：FIX-01–FIX-06、D09的代表场景实际复现。其中D06使用延迟和503注入，其余分页/返回/卡片场景使用隔离真实API；D02浏览器只验证规则页，小数原样请求返回400。O03用户表格三尺寸测量，O06证据页可见文案。
- **已验证**：分页专家执行21项API/实体分页定向测试及1项关系search/reset/pageSize测试，22/22通过；另4个受控源码/SSR探针完成。它们证明已有契约及复现，不意味着本轮发现已经修复。
- **部分验证**：非分页专家对89个生产业务SFC做模板枚举，识别41个FormContainer、276个输入/选择类控件，结合调用方筛出具体问题；不是276项逐个交互验收。表单提交、辅助技术、标签失败、全部异常状态尚未完整执行。
- **未验证**：全应用1366/1920双尺寸、所有表单和抽屉、全量暗色/英文、读屏、触屏、长多选标签、真实大规模数据、真实外部模型、生产身份/权限恢复、下载剪贴板及全部并发边界。本轮没有运行完整构建、全量单测或全量E2E。
- **文档检查**：`pnpm run check:docs` 的59份维护文档链接检查通过。仓库缺少 `docs/product/features.json`，机读功能登记/路由API覆盖显示 NOT_RUN；本报告另行按当前路由逐项核对43页，不把链接检查当作业务覆盖验收。两个新增报告通过定向Prettier格式检查。
- 临时探针第一次启动受本机沙箱端口/Chromium权限限制，随后使用已获准的隔离运行完成；删除确认探针第一次定位了错误的class/按钮文案，修正定位后复现完成。前两次工具/脚本错误不作为产品缺陷。

本地证据目录为 `docs/design/2026-12-05-workspace/evidence/frontend-detail-audit/`：43张入口截图（A01–E03）、`routes.log`、`probe.json`、`interaction-probe.json`、`delete-probe.json`、`users-scroll-1366.png`/1440/1920、问题截图。该目录按仓库规则被忽略，**仅为本机审阅证据，不是已提交文件或可供其他检出永久访问的链接**。报告中的源码位置、数据条件和复现步骤为可复验依据。

数据全部来自隔离临时SQLite及虚构测试夹具，API/Vite使用8123/5199并在结束后关闭；未使用开发数据库。原工作区业务改动保留。

协作：主会话按 linyer Chief 负责当前规则、路由和公共组件调查、浏览器复现及整合；Laplace 按花无缺/EX-FRONTEND审查分页调用与API边界；Kant 按陆小凤/EX-QUALITY审查非分页表单/状态/上下文。采用项目K当前规则、ui-ux-pro-max和收尾kg-check。两位独立子任务均为只读审查，不构成本轮不存在的实施验收。
