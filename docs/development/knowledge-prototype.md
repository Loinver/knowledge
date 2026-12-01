# 知识中台高保真原型交付指南

后续正式落地：用户已确认将设计用于正式前端并统一蓝色主色，见[正式前端界面设计](frontend-design.md)。本文保留独立模拟原型的设计与验收记录，其青绿色配色及模拟流程不代表后续正式实现。

首次交付核验日期：2026-11-29；Git 基线：`0076737`。原型源码位于 [Atlas Studio](../../web/prototypes/atlas-studio/README.md)，首次交付曾将 `p` 文案放在生产语言包中。2026-12-01 的 FE-02 整改已将其移至原型独立 `locales/`，当前边界见第 7 节补充。第 8 节保留首次交付的实测证据，不作为整改后的浏览器复验或生产验收。其他执行者的工作区变动不属于 FE-02。

## 1. 设计方向与关键假设

以「可追溯的知识工作台」组织继续工作、版本上下文和可信证据。浅色采用柔和灰白表面、石墨文字和青绿主强调；深色采用中性深灰表面，以明度区分层级。表格、表单、图谱和编辑器使用同一语义色系，AI 紫色及图谱分类色仅用于对应语义。状态同时显示文字、图标及颜色。

用户提及的 A–D 参考图未提供，本轮依据文字 brief 实现，不能视为图片逐项还原。没有照片或 AI 栅格资产；预览为真实浏览器截图。默认桌面布局为 240px 可折叠侧栏、56px 顶栏及充分利用空间的内容区；宽度不足时切换辅助区域，避免机械压缩三栏。具体实现尺度以 [DESIGN.md](../../web/prototypes/atlas-studio/DESIGN.md) 为准。

这是独立 Vue 3 / TypeScript / shadcn-vue / Tailwind 4 / Lucide Vue 原型，保留生产菜单分组和 route name，使用统一模拟数据。正式页面、后端、权限规则和持久化契约不由原型替换。此前忽略目录中的设计规格已将必要方向、范围及验收沉入本指南，交付不依赖该文件。

## 2. 模块与 41 路由覆盖

依据 [原型路由](../../web/prototypes/atlas-studio/routes.ts) 与 [生产菜单](../../web/src/layout/navigation/menuConfig.ts) 人工核对。表中路径均位于 `http://127.0.0.1:4317/#` 之后；`:id` 替换为示例 ID。详情、样例、AI、账户及错误页通过业务操作或演示入口进入，未平铺进侧栏。

| 模块         | route name / 路径                                       | 入口与主要交互                                                           |
| ------------ | ------------------------------------------------------- | ------------------------------------------------------------------------ |
| 工作台       | `dashboard` · `/`                                       | 继续本体 / 映射草稿，查看运行、待处理事项与业务下钻                      |
| 标准语义资产 | `namespaces` · `/ontology/namespaces`                   | 菜单；前缀、IRI、引用数量；搜索、新建、详情面板                          |
| 标准语义资产 | `entity-types` · `/ontology/entity-types`               | 菜单；搜索、业务域 / 状态、排序、显示列、分页、选择与归档                |
| 标准语义资产 | `entity-detail` · `/ontology/entity-types/:id`          | 实体行进入，如 `Employee`；属性编辑、校验失败定位、草稿 / 冻结版本       |
| 标准语义资产 | `relation-types` · `/ontology/relation-types`           | 菜单；起点、终点、基数；筛选、详情与已有批量操作                         |
| 标准语义资产 | `relation-detail` · `/ontology/relation-types/:id`      | 关系行进入，如 `WorksIn`；端点、约束、引用来源、属性编辑                 |
| 标准语义资产 | `domains` · `/ontology/domains`                         | 菜单；业务域代码、父域、资源数；编辑与查看关联                           |
| 标准语义资产 | `enum-dictionaries` · `/governance/enum-dictionaries`   | 资产配置子组；词条与字典版本、详情及编辑                                 |
| 标准语义资产 | `assembly-templates` · `/governance/templates`          | 资产配置子组；实体 / 关系组成、引用版本与详情                            |
| 本体装配     | `ontologies` · `/ontology/ontologies`                   | 菜单；本体组成、冻结引用、进入设计器                                     |
| 本体装配     | `designer` · `/ontology/designer`                       | 菜单 / 本体操作；资源—画布—属性、关系编辑、版本切换及校验定位            |
| 校验与质量   | `graph-reports` · `/graph/reports`                      | 菜单 / 设计器；四态筛选、规则详情、定位画布、模拟报告导出                |
| 数据接入     | `datasources` · `/datasources`                          | 菜单；连接配置、隐藏敏感输入、模拟测试成功 / 失败与保留输入              |
| 数据接入     | `data-catalog` · `/datasources/catalog`                 | 菜单 / 数据源行；目录树、字段结构与样例联动                              |
| 数据接入     | `sample-preview` · `/datasources/preview`               | 目录操作；源表样例、字段定位；`source/table/field` 查询上下文            |
| 映射与抽取   | `mapping-wizard` · `/extraction`                        | 菜单 / 样例操作；字段映射、转换、必填 / 重复 / 类型问题定位、保存与发布  |
| 映射与抽取   | `extraction-tasks` · `/extraction/tasks`                | 菜单 / 映射操作；创建任务、失败策略、任务详情及执行一次                  |
| 映射与抽取   | `extraction-runs` · `/extraction/runs`                  | 菜单 / 任务；概览、失败记录、日志、结果及当前结果集切换；支持 `task/run` |
| 映射与抽取   | `ai-assist` · `/extraction/ai-assist`                   | 智能辅助业务入口；生成模拟建议、引用原文、人工采纳 / 拒绝                |
| 图谱与证据   | `graph-browse` · `/graph`                               | 菜单 / 运行结果；选择、邻居展开、关系筛选、平移、缩放、适应及详情联动    |
| 图谱与证据   | `graph-entities` · `/graph/entities`                    | 菜单；实例搜索、筛选、分页及当前运行结果                                 |
| 图谱与证据   | `graph-entity-detail` · `/graph/entities/:id`           | 实例行 / 图谱操作，如 `EMP-001`；属性、关系、运行版本及证据              |
| 图谱与证据   | `graph-evidence` · `/graph/evidence`                    | 菜单 / 实体 / 关系；来源字段、文档片段、映射及运行追溯                   |
| 治理与版本   | `governance-clauses` · `/governance/clauses`            | 菜单；条款、来源、引用对象与关联规则                                     |
| 治理与版本   | `governance-rules` · `/governance/rules`                | 菜单；规则表达式、启停、局部模拟检查；未执行项保留 `NOT_RUN`             |
| 治理与版本   | `ontology-export` · `/governance/export`                | 菜单；草稿 / 发布版本、JSON-LD / Turtle 预览和模拟下载、冻结确认         |
| 知识库       | `knowledge-bases` · `/knowledge-bases`                  | 菜单；卡片 / 列表、搜索、归档筛选、分页及新建                            |
| 知识库       | `knowledge-base-detail` · `/knowledge-bases/:id`        | 知识库行，如 `kb-manufacturing`；文档管理、模拟索引、命中来源与检索入口  |
| 知识库       | `knowledge-base-search` · `/knowledge-bases/:id/search` | 详情操作；查询、范围、命中片段、来源上下文及保留查询返回                 |
| 系统管理     | `system-users` · `/system/users`                        | 管理员菜单；用户、角色、启停、搜索与分页                                 |
| 系统管理     | `system-roles` · `/system/roles`                        | 管理员菜单；`ADMIN/EDITOR/VIEWER` 的读、测试、写、管理能力矩阵           |
| 系统管理     | `system-audit-logs` · `/system/audit-logs`              | 管理员菜单；操作 / 资产审计、执行人组合选择、日期范围、对象详情          |
| 系统管理     | `system-ai-models` · `/system/ai-models`                | 管理员菜单；CHAT / EMBEDDING 配置、启停及模拟测试                        |
| 账户         | `account-profile` · `/account/profile`                  | 用户菜单 / 演示入口；个人资料、校验、保存失败与未保存保护                |
| 账户         | `account-security` · `/account/security`                | 用户菜单 / 演示入口；密码格式与确认校验、可见性及模拟结果                |
| 基础页面     | `login` · `/login`                                      | 用户菜单 / 演示入口；虚构演示用户、字段校验、失败保留输入                |
| 基础页面     | `register` · `/register`                                | 登录 / 演示入口；用户名、邮箱、密码确认及模拟注册                        |
| 基础页面     | `forgot-password` · `/forgot-password`                  | 登录 / 演示入口；邮箱校验与模拟申请，不发信                              |
| 基础页面     | `reset-password` · `/reset-password`                    | 找回流程 / 演示入口；无效链接状态；`?token=demo-reset` 仅演示有效链接    |
| 基础页面     | `forbidden` · `/forbidden`                              | 演示入口 / 只读角色访问管理路由；无权提示与返回                          |
| 基础页面     | `not-found` · `/:pathMatch(.*)*`                        | 未知 hash 路径，如 `/missing-prototype-page`；不存在提示与返回           |

## 3. 浅深色 token 与核心状态

[DESIGN.md](../../web/prototypes/atlas-studio/DESIGN.md) 的 frontmatter 保存源码抽取的颜色、字体、圆角、间距和组件 token；[sidecar](../../web/prototypes/atlas-studio/.impeccable/design.json) 保存阴影、动效、断点与组件片段。源码真值为原型 `studio.css`、引用的生产 `styles/tokens.css` 和实际组件，文档不注入运行时样式。

常用正文 14px，表格实际为 13px，辅助文字 12px；页面标题 26px，区块标题 17px，常规控件 36px，表格默认行高 48px / 紧凑 40px，控件圆角 7px、面板 11px、浮层 12px。浅深色的主强调分别为 `#147461` / `#8bccb4`，背景为 `#f7f8fa` / `#151a1c`。这些是实现事实；原始建议的正文和表格 14px不应反写为已实现表格值。

按钮和输入复用默认、悬停、按下、可见焦点、禁用及错误变体；业务提交通过 `busy/saving` 防重，保留失败输入并提供结果。表格行有悬停、选中及密度状态；标签页有文字和下划线选中态；状态标记保留枚举、图标和文字；加载、空态、无结果、部分失败、错误及权限反馈由共同状态面承载。完整状态覆盖和实际检查范围见 DESIGN 与第 8 节，源码存在状态不等于每个页面均已逐态实测。

## 4. 高保真页面与详情、编辑、反馈

41 个入口对应真实页面或业务模板的不同模式。资产模板分别显示命名空间、实体、关系、域、字典、模板和本体字段；知识库模板区分列表、详情和检索；系统模板区分用户、能力矩阵、审计和模型。详情保留对应来源和返回入口，复杂属性编辑使用宽工作区；本体、映射和图谱有专门工作布局。

列表的筛选、页码及合理的内容滚动位置由共享状态或 URL 查询恢复。图标按钮提供可访问名称；表单使用关联标签与行内错误；公共 Dialog 使用现有 Reka 焦点行为，关闭时恢复触发焦点。短编辑和确认使用对话框，来源查看保留上下文，辅助属性面板可切换；破坏性模拟操作说明对象并要求确认。减少动态效果偏好会关闭过渡及循环动画。

## 5. 六条可操作流程、数据与演示入口

前置条件：运行开发服务，中文、浅色、有数据、演示管理员；需要独立复现时刷新页面恢复夹具。以下是操作指南，当前整合快照的最终通过结论以第 8 节为准。

1. **实体属性修正**：实体类型库搜索 `Employee` → 员工详情 → 编辑属性 → 清空 `employee_id` 标识 → 保存 2.4 草稿，查看错误且输入保留 → 修正标识及显示名 → 保存 → 返回列表。切到 2.3 冻结版查看旧内容；继续编辑后离开可选保存、放弃或继续编辑。
2. **本体关系与校验定位**：本体库选择企业知识本体 → 设计器选择工作草稿 → 运行校验 → 选择“隶属部门”关系，将最小基数从 0 改为 1 → 再校验、保存 → 完整报告 → 定位画布。切换 2.3 已发布版本只读；A08 推理始终 `NOT_RUN`，整体不能显示全部通过。
3. **数据到运行结果**：数据源 → 编辑连接配置，可切换模拟失败后测试并修正 → 数据目录选择 `employees` → 样例预览 → 配置映射 → 清空必填目标 / 载入错误示例 → 运行校验、点击问题定位 → 修正 → 保存草稿 → 发布并确认 → 查看抽取任务 → 执行一次 → 查看运行概览、失败记录、日志和结果。创建新任务才使用新发布映射；已有任务保持原引用。
4. **图谱与来源**：图谱选择员工或部门 → 展开关联、筛选关系 → 普通滚轮 / 触控板平移，缩放用按钮或 Ctrl/⌘ 手势 → 适应画布 → 打开实体详情 → 查看证据 → 打开源字段 / 文档片段 / 对应运行。证据核对源表与字段，不将引用浏览视为编辑源数据。
5. **知识库检索**：企业知识库 → 检索此知识库 → 输入“林语” → 检索并查看命中片段 → 打开来源与上下文 → 返回检索结果，查询保留 → 输入不存在的词验证无结果。普通片段检索没有被表述为 AI 对话。
6. **全局交互及保护**：切浅 / 深色、折叠 / 展开侧栏 → 列表筛选、显示列、分页和密度 → 设计器 / 图谱切换辅助区 → 修改表单后离开，分别验证继续编辑、放弃和保存 → 从原型演示切场景与角色。键盘可用 skip-link 进入内容，Dialog 支持 Tab 焦点锁定、Esc 关闭和焦点恢复。

### 共享数据与版本语义

统一夹具以 `onto-enterprise`、`ds-erp/public.employees`、`map-employees`、`TASK-EMP`、`RUN-1129-01`、`EMP-001`、`kb-manufacturing/doc-handbook` 串联页面。姓名、邮箱和引用均为虚构示例。默认运行 `PARTIAL`：处理 6、接受 3、隔离 3；失败分别为缺失姓名、无效入职日期及重复员工编号。目录另含部门、项目、项目参与、供应商与文档表。预设图谱关系和文档解释属于夹具，不应视为这次员工表运行新生成的全部事实。

| 对象          | 原型中的语义与限制                                                                                                             |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| 资源 / 本体   | Employee 工作草稿 2.4 与已发布 2.3 分开；本体发布引用资源副本，已发布内容只读，上游编辑不能静默修改旧引用                      |
| 映射          | 初始 1.2 冻结本体 2.3 与字段；发布产生下一版本并复制配置，不改变已有任务或运行；历史 `?mapping=map-employees&version=1.2` 只读 |
| 任务 / 运行   | 任务引用发布快照，运行复制任务引用；STRICT 遇失败或零有效输出为 FAILED，保留旧当前结果；隔离策略保留有效记录                   |
| 当前结果      | 图谱、实例、证据及工作台读取当前有效运行；FAILED / 零接受运行不能设为当前结果集                                                |
| 校验四态      | `PASS` 已执行且符合、`VIOLATION` 已执行且违规、`NA` 明确不适用、`NOT_RUN` 未执行；局部结构检查不等于 SHACL / OWL 完整校验      |
| AI 与知识文档 | 建议区分待审、人工采纳、拒绝；来源变化应重新核对。文档索引、模型测试与建议生成均为模拟，不写生产图谱                           |
| 会话          | 内存保存跨原型页状态；刷新恢复夹具，无服务端持久化。场景恢复不清空已保存的编辑；下载仅导出模拟内容                             |

### 九种场景与角色

右下角「原型演示」→ 选择场景 / 角色 → 应用；有草稿时先完成离开决策。场景是展示覆盖工具，不是生产导航和真实请求结果。

| 场景码       | 展示与恢复                                  |
| ------------ | ------------------------------------------- |
| `data`       | 常规数据与可操作业务链路                    |
| `empty`      | 空数据、说明及恢复入口                      |
| `no-results` | 搜索无结果；真实查询也可产生无命中          |
| `loading`    | 骨架屏与加载提示；结束加载回有数据          |
| `partial`    | 部分失败提示、失败记录及可用结果            |
| `error`      | 模拟请求 / 保存失败；保留已输入内容并可恢复 |
| `forbidden`  | 权限不足反馈，写操作受限                    |
| `long`       | 长中文名称、说明和字段的可读性              |
| `many`       | 较多夹具记录、筛选、分页与局部滚动          |

`admin` 显示管理员菜单和模拟写操作；`viewer` 为只读评审，隐藏管理组，直接访问系统路由返回无权页。系统页的 `ADMIN/EDITOR/VIEWER` 能力矩阵是业务展示；演示切换仅有两个角色档位，不构成真实 RBAC 验证。演示登录只选择虚构内存用户并校验格式，不能作为部署账号或密码认证。

## 6. 桌面、窄屏和深色预览

预览均为浏览器截图，位于本机临时目录；没有复制到仓库或作为产品栅格素材。下列是修正后重新捕获并确认内容有效的预览索引。

| 页面与尺度                       | 当前截图                                                     |
| -------------------------------- | ------------------------------------------------------------ |
| 工作台 1440×900 / 1920×1080      | `/tmp/atlas-review/dashboard-1440.png`、`dashboard-1920.png` |
| 工作台 1024×900 / 390×844        | `/tmp/atlas-review/dashboard-1024.png`、`dashboard-390.png`  |
| 设计器 1440×900 / 390×844        | `/tmp/atlas-review/designer-1440.png`、`designer-390.png`    |
| 映射 1440×900                    | `/tmp/atlas-review/mapping-1440.png`                         |
| 深色图谱 / 深色演示浮层 1440×900 | `/tmp/atlas-review/graph-dark.png`、`review-dark.png`        |

1440、1920 为主要桌面目标，1280、1024 和 390px 窄屏为适配目标。响应式脚本覆盖 15 个代表页面 × 5 种宽度，共 75 组合；它检查页面与主内容溢出及浏览器异常，不能替代遮挡、键盘状态和业务语义的人工审查。浅色辅助文字已调整为 `#626d6e`；常用文字色对浅深色各 10 组合，共 20/20 达到 4.5:1，最小 4.72:1，不代表完整 WCAG 验收或所有色对、状态的自动测量。

## 7. 交互规则与组件复用映射

同类主操作与页面标题相邻，提交有结果且不重复通知；失败保留输入，离开草稿先决策，发布 / 归档有明确确认；表格横向滚动限制在自身容器。图谱普通滚轮平移，显式按钮或 Ctrl/⌘ 缩放。快捷搜索只返回已有菜单页面，并遵循演示角色可见性。

以下来自真实 import，`@` 在独立 Vite 配置中指向 `web/src`。完整样式及状态见 DESIGN，未重新初始化组件库或引入 React API。

| 基础能力                                | 实际来源                                                              | 原型用途 / 调整                                                                                  |
| --------------------------------------- | --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Button / Input / Checkbox / Switch      | `@/components/ui/primitives/{button,input,checkbox,switch}`           | 直接复用 Vue 契约；由原型 token 适配主题和尺寸                                                   |
| Dialog / DropdownMenu / TooltipProvider | `@/components/ui/primitives/{dialog,dropdown-menu,tooltip}`           | Modal 组合、用户菜单、提示上下文；实际图标按钮还使用 title / aria-label                          |
| 组合选择                                | `@/components/ui/UiSelect.vue`                                        | 系统审计执行人筛选，沿用项目 selection 契约                                                      |
| 生产导航                                | `@/layout/navigation/menuConfig`                                      | 复用 `visibleMenu/menuTrail/menuLeaves`；原型单独实现壳层和演示角色                              |
| GraphCanvas                             | `@/views/graph/browse/components/GraphCanvas.vue`                     | 图谱页直接复用渲染、选择及视口能力，外围工具栏 / 过滤 / 详情统一设计                             |
| viewport                                | `@/components/graph/viewport`                                         | DesignerCanvas 复用 `fitCamera/resizeCamera/wheelCamera/zoomAt`，保留平移 / 缩放语义             |
| designerGeometry                        | `@/views/ontology/designer/components/designerGeometry`               | DesignerCanvas 复用 `designerEdges` 计算关系几何，节点及工作区为原型组合                         |
| 新增业务组合                            | 原型 `components/{PageHeader,Modal,StateSurface,StatusBadge}.vue`     | 统一标题、宽 / 短 Dialog、场景反馈与枚举状态；各业务域组合真实字段                               |
| 原生控件 / 布局                         | 原型页面及 `studio.css`                                               | select、textarea、radio、date、树、表格、分页、tabs、进度和侧栏；不声称每项均为 shadcn primitive |
| 国际化                                  | 生产 `web/src/locales/` 与原型 `web/prototypes/atlas-studio/locales/` | 原型入口合并生产公共资源及独立 `p` 资源；生产语言包不再包含原型文案                              |

### FE-02 · 原型语言资源隔离

整改日期：2026-12-01；基线：`4a6c5b0` 加当前工作区。生产双语资源各保留 2254 个非 `p` 键，原型双语资源各包含 1306 个 `p` 键。原有键名与翻译内容保持不变；资源合并仅在 [原型 locales/index.ts](../../web/prototypes/atlas-studio/locales/index.ts) 执行，生产入口继续只导入生产资源，不通过运行时删除或过滤原型键实现隔离。

[i18n 检查脚本](../../scripts/check-i18n-keys.mjs) 分别校验生产、原型双语键集合及消息结构，拒绝生产资源出现 `p` 或 `p.*`、原型资源定义公共命名空间、生产源码引用 `p` 字面量或导入原型资源。静态扫描不执行任意动态拼接的键与导入路径，不能作为完整构建或运行时依赖证明。

回归入口：[独立工具用例](../../scripts/__tests__/check-i18n-keys.test.mjs)、[资源合并与双语取词](../../web/prototypes/atlas-studio/tests/locales.test.mjs)、[既有资产契约检查](../../web/prototypes/atlas-studio/pages/assets/__tests__/assets-contract.mjs)。资产检查读取原型资源；草稿与可视化模型测试继续沿用原断言。`*.test.mjs` 的测试入口必须另带 `assets-contract.mjs`，否则会漏掉该既有检查；`test:prototype` 已包含两者。命令见原型 README，浏览器与 E2E 均为 `NOT_RUN`。

整改验证结果：生产 Node 测试 736/736、独立 i18n 工具 12/12、原型 Node 检查 15/15（含资产契约检查）、原型独立 vue-tsc 与相关 ESLint 均退出 0；两套双语资源及静态边界检查通过，两种语言的生产及原型文案均与迁移前逐值一致。Vite 不写盘生产构建未包含原型模块，入口及静态依赖的 gzip 合计由 271362 字节降至 229919 字节。文档链接检查通过 38 份维护文档；功能登记缺失，机读路由/API 覆盖为 `NOT_RUN`。这些证据不代表浏览器复验、生产部署或整个整改路线图验收。

## 8. 最终验证与后端依赖

下表记录 2026-11-29 最终原型快照的直接验证。浏览器为本机 Chromium；各域自查与独立修正复核分开记录。

| 检查                       | 最终结果与证据                                                                                        | 覆盖限制                                                                                      |
| -------------------------- | ----------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| 六关键流程                 | 6/6；`/tmp/atlas-review/interactions.json`                                                            | 真实浏览器模拟业务操作，无外部请求                                                            |
| 41 路由浅色 / 深色         | 各 41/41，无页面 / 控制台错误、缺失文案或外部请求；`/tmp/atlas-review/smoke.json`、`dark/smoke.json`  | 1440 默认场景，非生产 API 验证                                                                |
| 响应式                     | 75/75，无页面及主内容溢出；`/tmp/atlas-review/responsive.json`                                        | 15 代表页 × 390/1024/1280/1440/1920；桌面高度 900 / 1080                                      |
| 模型与草稿状态             | 12/12，`node --test tests/drafts.test.mjs pages/visual/__tests__/visual-model.test.mjs`（在原型目录） | 本体身份与冻结资源、映射来源、结果指针、重复离开与异常保存结算                                |
| 浏览器焦点 / 草稿边界      | 3 项；`/tmp/atlas-review/boundaries.json`                                                             | skip-link 不改路由；Tab 锁定 / Esc / 焦点恢复；AI 放弃后再次离开                              |
| 评审修正浏览器回归         | 5/5；`/tmp/atlas-review/visual-qa-results.json`，脚本 `tests/visual-boundaries.mjs`                   | 独立本体、冻结校验、非同名映射证据、空态恢复 / 图例、窄屏可读缩放                             |
| 对比度                     | 20/20，最低 4.72:1；`/tmp/atlas-review/contrast.json`                                                 | 常用文字 token 组合，非完整 WCAG 验收                                                         |
| TypeScript / ESLint / i18n | vue-tsc 退出 0；ESLint `--max-warnings 0` 退出 0；双语 3544 键一致                                    | 原型及直接依赖；生产语言包非 `p` 内容与 HEAD 一致                                             |
| 格式 / 文档链接            | 定向 Prettier 与 `check:docs` 通过                                                                    | 缺少 features 登记，机读功能 / 路由 / API 覆盖 `NOT_RUN`；41 route name 已人工核对            |
| 独立构建 / 静态包          | Vite 构建退出 0；静态服务 41/41 页加载通过；`/tmp/atlas-review/static/smoke.json`                     | 产物约 450 KiB ZIP；主 JS 686 kB（gzip 235 kB），存在默认 500 kB chunk 提示，未做生产性能验收 |
| 各域补充自查               | 资产 9 组浏览器检查、工作区 8/8、集成 7 组交互 / 状态检查                                             | 各执行者自查，补充而非替代上述最终整合回归                                                    |

独立审查修正：按本体 ID 分离编辑与校验状态；发布版读取冻结资源；证据按运行冻结映射显示源字段、转换及输出，移除不匹配部门关系；重复离开共享同一决策；AI 草稿用基线判断；图谱空态可原地重置。窄屏设计器默认 95% 聚焦选中节点，适应全图保留显式操作；类型图例复用实际节点配色。

最终独立定向 verdict：**ship / PASS，八项修复全部 resolved**。独立 Reviewer 重跑模型与草稿 12/12，核对五项浏览器修复、三项焦点 / 草稿边界、六核心流程报告及更新截图；无 partial / unresolved。此结论仅覆盖修复清单，不扩大为全产品、真实 API 或全量无障碍验收。本轮采用真实独立 Quality Reviewer 替代当前工具未提供的 Impeccable 专用角色；Impeccable launcher 不可用，未将静态设计检测工具记为通过。

| 能力                             | 当前状态  | 接入真实系统仍需的支持                                         |
| -------------------------------- | --------- | -------------------------------------------------------------- |
| 数据源连接与读表                 | `NOT_RUN` | 服务端连接器、只读凭据、真实元数据 / 样例及错误处理            |
| SHACL / OWL 推理                 | `NOT_RUN` | 语义引擎及完整报告；A08 保留未运行，局部 PASS 不升级为完整通过 |
| 真实抽取与版本持久化             | `NOT_RUN` | 后端任务、运行 / 日志 / 失败记录、冻结版本及幂等失败保护       |
| AI 生成 / 模型连接 / 向量索引    | `NOT_RUN` | AI 服务、模型凭据、索引与来源校核；原型仅模拟建议及人工选择    |
| 发信 / 注册 / 登录 / 重置 / 认证 | `NOT_RUN` | 正式身份、会话、令牌、发信与授权；`demo-reset` 仅原型链接标志  |
| 发布 / 部署 / 生产兼容验收       | `NOT_RUN` | 本轮独立原型未执行生产发布、后端集成或正式权限测试             |

启动、构建和定向复核命令集中在 [原型 README](../../web/prototypes/atlas-studio/README.md)。本轮未运行生产全量测试、后端集成、部署或暂存提交检查；未新增或升级依赖。

静态包为 `/tmp/atlas-studio-delivery/atlas-studio-static.zip`，解压后用 README 中的 `python3 -m http.server 4318 --bind 127.0.0.1 --directory` 命令指定含 `index.html` 的目录。当前本机已通过该静态服务加载全部 41 路由，源码运行则复用 workspace 已有依赖。
