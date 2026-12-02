# 集成域原型交接

执行者：花无缺 / EX-FRONTEND，单执行者直接实施与自查，未使用子代理。
适用项目：K，实际仓库路径已与 `/Users/linyer/Public/Linyer/knowledge/projects.json` 核对。
本域仅实现本目录，语料已由主会话归并到生产两份语言包的 `p.integration`；生产页、后端、依赖和契约未修改。

实际读取专业来源：

- `/Users/linyer/Public/Linyer/experts/frontend.md`
- `/Users/linyer/Public/Linyer/core/governance.md`
- `/Users/linyer/Public/Linyer/experts/collaboration.md`
- `/Users/linyer/Public/Linyer/knowledge/projects.json`
- `/Users/linyer/Public/Linyer/standards/frontend/FE01.md`、`FE02.md`、`FE03.md`、`FE05.md`、`FE07.md`
- `/Users/linyer/Public/Linyer/standards/architecture/AR02.md`、`AR03.md`
- `/Users/linyer/Public/Linyer/standards/engineering/EN01.md`
- `/Users/linyer/Public/Linyer/standards/quality/QA01.md`、`QA02.md`
- `/Users/linyer/Public/Linyer/core/principles/C02.md`、`C06.md`
- 仓库 `AGENTS.md`、`.agents/AGENTS.md`，代码、架构、国际化、测试和文档规范；`.agents/skills/linyer/SKILL.md`
- `/Users/linyer/.codex/skills/vue/SKILL.md`、`ui-test/SKILL.md`
- 当前任务包与完整需求附件；实际 Button/Input/Checkbox/Switch/Dialog、原型公共组件和生产集成域路由与抽取 API 源码。

本轮是独立内存原型，不消费或改变生产 API 契约。状态和操作不代表生产完成。

## 页面与按钮定位

| 路由                    | 实现               | 关键定位与操作                                                                                                                                                      |
| ----------------------- | ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/datasources`          | `SourcesPage.vue`  | “编辑连接配置” → “主机地址 *”；第二个 switch 为“模拟连接失败” → “测试连接” → “保存连接”。                                                                           |
| `/datasources/catalog`  | `CatalogPage.vue`  | “数据目录” → 目录树表节点；“打开样例预览”。                                                                                                                         |
| `/datasources/preview`  | `CatalogPage.vue`  | `.sample-column` 字段按钮联动 `.column-detail`；“配置映射”。支持 query `source/table/field`。                                                                       |
| `/extraction`           | `MappingPage.vue`  | “载入错误示例” → “运行校验”；`.validation-issue` 可聚焦错误字段；`#mapping-target-<源字段>` 选择目标；“按名称匹配”修正 → “保存草稿” → “发布映射” → 弹窗“确认发布”。 |
| `/extraction/tasks`     | `TasksPage.vue`    | “创建任务”；任务名称输入、失败策略 select；行内“执行一次”；支持 query `task` 详情。                                                                                 |
| `/extraction/runs`      | `RunsPage.vue`     | “运行详情”；`role=tab` 的“概览 / 失败记录 / 日志 / 结果”；“设为当前结果集”“导出模拟清单”“查看图谱结果”。支持 query `task/run`。                                     |
| `/extraction/ai-assist` | `AiAssistPage.vue` | `#ai-source-text` → “生成模拟建议” → `.suggestion` 内 checkbox → “人工采纳所选建议”；“查看引用原文”“拒绝建议”。                                                     |

映射字段修改后离开会触发公共草稿保护，可选继续编辑、放弃修改或保存并离开。
运行版本链接以 `/extraction?mapping=map-employees&version=1.2` 打开对应只读快照，不显示为当前草稿。
只读目录中的其他表可查看字段与样例；当前映射示例目标是 Employee，其他表进入映射后需满足同一目标的必填及类型校验。

## 共享状态与冻结

`integrationState.ts` 导出：

- `integrationState.sources/catalog/mapping/revisions/tasks/runs/suggestions`：供其他原型页面读取。
- `latestRevision`：最新已发布映射快照；`currentResult`：当前运行及有效记录。
- `integrationState.currentRunId` 与 `demo.currentRun` 双向同步，包括外部历史切换。
- `switchCurrentRun(id)`：拒绝失败及零产出的运行；切换后两份指针一致。
- `publishMapping`、`createTask`、`executeRun`：仅演示管理员可写。

初始 `RUN-1129-01` 固定为 `PARTIAL`，6 条处理、3 条有效、3 条失败，映射 1.2、本体 2.3。
失败行：`EMP-004.name` 缺失、`EMP-005.hire_date` 无效、`EMP-001.employee_id` 重复。
发布生成映射 1.3，冻结本体 2.3 的字段定义。已有任务保持 1.2；新任务采用最新发布版本。
严格策略遇到异常判为 FAILED，当前结果指针不改变。隔离策略保留有效记录。
普通运行由样例计算；时间和耗时模拟。页面离开会清理未完成的模拟等待。

AI 建议状态为 DRAFT（待人工审核）、PASS（人工已确认的模拟建议）、ARCHIVED（已拒绝）。
生成不覆盖已有人工确认；修改原文后清空待审选择，采纳前核对引用仍存在。不写生产图谱。

## 目录与证据夹具

`employees` 保持第一项，字段为 `employee_id/name/email/department_id/hire_date/active`。
EMP-001 为林语，邮箱 `lin@example.org`，部门 D-001，项目 P-001 名称“知识工程项目”。

| 表                       | 精确字段                                       | 行与引用                                                          |
| ------------------------ | ---------------------------------------------- | ----------------------------------------------------------------- |
| `departments`            | `department_id/name/organization_id`           | D-001 研发部 → ORG-001；D-002 制造部 → ORG-001。                  |
| `projects`               | `project_id/name/department_id`                | P-001 → D-001。                                                   |
| `project_participations` | `participation_id/employee_id/project_id/role` | PART-002、PART-003 均为 EMP-001 → P-001，分别研发参与、评审参与。 |
| `suppliers`              | `supplier_id/name/organization_id`             | SUP-001 → ORG-001。                                               |
| `documents`              | `document_id/title/department_id`              | doc-handbook → D-001。                                            |

源字段链接示例：`/datasources/preview?source=ds-erp&table=project_participations&field=project_id`。
姓名、业务标签、布尔值及空值按当前语言显示。翻译由 `web/prototypes/atlas-studio/locales/{zh-CN,en-US}.json` 的 `p.integration` 提供。

## 验证与限制

2026-11-29 当前实现的定向验证：

- `pnpm exec eslint web/prototypes/atlas-studio/pages/integration --fix --quiet`：退出 0。任务约定的 `p` 缺失 warning 在主会话合并前不算错误。
- `pnpm -C web exec vue-tsc --noEmit -p /private/tmp/atlas-integration-tsconfig.json --pretty false`：仅集成域及其直接依赖，退出 0。
- 六页 `compiler-sfc` 的 parse、compileScript、compileTemplate：全部无错误；多语句点击已移入脚本函数。
- `node /private/tmp/atlas-integration-state-check.mjs`：初始计数、证据夹具、三类映射问题、冻结副本、旧任务隔离、严格失败保护、部分结果、双向指针、历史切换与 viewer 写操作守卫通过。
- `node /private/tmp/atlas-integration-check.cjs`：独立 Chromium 上下文的连接失败修正、目录样例、校验定位、离开保护、发布、任务与运行、失败记录与日志、图谱入口、历史切换、只读版本和 AI 人工采纳通过；未观察到 API 请求或页面异常。
- 302 个键/语言，共 604 条消息全部通过消息编译；中英文键集合一致。
- 浏览器查看 1440×900 桌面、深色和 390px 窄屏；AI 窄屏未出现文档横向溢出。截图与回归结果位于 `/private/tmp/atlas-integration-*.png`、`/private/tmp/atlas-integration-check.json`。

未覆盖全部页面在 1920、1280、1024 下的逐一浏览器检查；未执行真实数据库、AI 或后端验证。
源表以外的预设图谱事实、运行/证据跨域消费以及整体产品验收由主会话整合。
本结果是同一执行者自查与定向原型回归，没有独立 Reviewer 证据，不代替整体验收。
