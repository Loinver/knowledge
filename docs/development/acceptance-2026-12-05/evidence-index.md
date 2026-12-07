# 本次证据索引

原始资料和运行产物保存在Git忽略目录`docs/acceptance-runs/2026-12-05/`。这些是本次实际生成的本地证据，不是历史通过记录。复跑使用新label/输出目录，不能覆盖本次证据。

2026-12-07修正入口：[五项修正及结论](correction-2026-12-07.md)、11例最终结果及全部尝试（本地产物：`docs/acceptance-runs/2026-12-05/review-correction-2026-12-07/case-index.json`）、53项失败分类与附件（本地产物：`docs/acceptance-runs/2026-12-05/review-correction-2026-12-07/failure-classification.json`）、源码身份与覆盖指标（本地产物：`docs/acceptance-runs/2026-12-05/review-correction-2026-12-07/final-metrics.json`）、独立复核状态（本地产物：`docs/acceptance-runs/2026-12-05/review-correction-2026-12-07/reviewer-status.json`）。原始浏览器630 PASS/53 FAIL与前端当前来源合格的4行PASS分别统计。

12月6日的[复核报告](review-2026-12-06.md)、52项失败索引（本地产物：`docs/acceptance-runs/2026-12-05/review-failure-classification.json`）、已结束补充批次（本地产物：`docs/acceptance-runs/2026-12-05/stable-run/supplemental-03-index.json`）、11专项收集（本地产物：`docs/acceptance-runs/2026-12-05/stable-run/review-05-selection-index.json`）、当时审批/审查阻塞（本地产物：`docs/acceptance-runs/2026-12-05/review-execution-blocker.json`）保留历史时间语义；旧502不代表当前执行受阻。

## 12月7日定向修正与工具验证

| 内容                       | 实际结果与证据                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 沙箱启动失败               | focused-01（本地产物：`docs/acceptance-runs/2026-12-05/stable-run/correction-07-focused-01/execution.json`）退出1，0业务用例                                                                                                                                                                                                                                                                                                                                                                                      |
| 首次真实重跑               | focused-02（本地产物：`docs/acceptance-runs/2026-12-05/stable-run/correction-07-focused-02/execution.json`）退出1，2 PASS/6测试问题；原始分类（本地产物：`docs/acceptance-runs/2026-12-05/review-correction-2026-12-07/focused-02-classification.json`）                                                                                                                                                                                                                                                          |
| 修正后真实重跑             | focused-03（本地产物：`docs/acceptance-runs/2026-12-05/stable-run/correction-07-focused-03/execution.json`）退出1，7 PASS/1 D03 FAIL；结果（本地产物：`docs/acceptance-runs/2026-12-05/stable-run/correction-07-focused-03/results.json`）                                                                                                                                                                                                                                                                        |
| 基线属性与原子更新         | baseline-01（本地产物：`docs/acceptance-runs/2026-12-05/stable-run/correction-07-baseline-01/execution.json`）退出0，3 PASS；结果（本地产物：`docs/acceptance-runs/2026-12-05/stable-run/correction-07-baseline-01/results.json`）                                                                                                                                                                                                                                                                                |
| D03实际HTTP与页面          | 响应提取（本地产物：`docs/acceptance-runs/2026-12-05/review-correction-2026-12-07/editor-generation-observation.json`）、可见截图（本地产物：`docs/acceptance-runs/2026-12-05/stable-run/correction-07-focused-03/output/acceptance-document-covera-f471c-dex-survives-latest-failure/test-failed-2.png`）、trace（本地产物：`docs/acceptance-runs/2026-12-05/stable-run/correction-07-focused-03/output/acceptance-document-covera-f471c-dex-survives-latest-failure/trace.zip`）；空白test-failed-1不作视觉证明 |
| 22项报告判定自检           | 最终退出0（本地产物：`docs/acceptance-runs/2026-12-05/review-correction-2026-12-07/final-report-selfcheck/execution.json`）、断言结果（本地产物：`docs/acceptance-runs/2026-12-05/review-correction-2026-12-07/report-selfcheck.json`）                                                                                                                                                                                                                                                                           |
| 真实Node同名文件及源码归档 | 退出0（本地产物：`docs/acceptance-runs/2026-12-05/review-correction-2026-12-07/final-source-selfcheck/execution.json`）、自检细节（本地产物：`docs/acceptance-runs/2026-12-05/review-correction-2026-12-07/source-capture-selfcheck.json`）                                                                                                                                                                                                                                                                       |
| 执行器取消与孙进程回收     | 实测结果（本地产物：`docs/acceptance-runs/2026-12-05/review-correction-2026-12-07/runner-selfcheck.json`）：成功0、重复拒绝1、取消143/NOT_RUN                                                                                                                                                                                                                                                                                                                                                                     |
| Python类型、风格及TS语法   | 8文件Mypy（本地产物：`docs/acceptance-runs/2026-12-05/review-correction-2026-12-07/final-python-static/execution.json`）、Ruff（本地产物：`docs/acceptance-runs/2026-12-05/review-correction-2026-12-07/final-ruff/execution.json`）、25份TS语法（本地产物：`docs/acceptance-runs/2026-12-05/review-correction-2026-12-07/final-ts-syntax/execution.json`），均退出0；E2E被ESLint忽略，不计lint通过                                                                                                               |
| 源码一致与覆盖撤回         | 交付文件与冻结测试比较（本地产物：`docs/acceptance-runs/2026-12-05/review-correction-2026-12-07/delivered-source-comparison.json`）、FE0178撤回项（本地产物：`docs/acceptance-runs/2026-12-05/review-correction-2026-12-07/mapping-withdrawal.json`）、修正前57文件hash（本地产物：`docs/acceptance-runs/2026-12-05/review-correction-2026-12-07/before-sha256.json`）                                                                                                                                            |
| 专用端口检查               | 只读回环检查（本地产物：`docs/acceptance-runs/2026-12-05/review-correction-2026-12-07/service-shutdown-unsandboxed.json`）：8123/5199/8143/5219全部拒绝连接；沙箱EPERM另留记录且不据此判定关闭                                                                                                                                                                                                                                                                                                                    |

以上浏览器用例均retries=0。默认/补充配置清理其自建临时数据库，故最终定向运行只有请求、trace、截图和日志证据；持久化数据库保留只适用于下列真实资料主线。

交付检查：文档链接退出0（本地产物：`docs/acceptance-runs/2026-12-05/review-correction-2026-12-07/delivery-docs-check-02/execution.json`）、格式退出0（本地产物：`docs/acceptance-runs/2026-12-05/review-correction-2026-12-07/delivery-format-final/execution.json`）、diff退出0（本地产物：`docs/acceptance-runs/2026-12-05/review-correction-2026-12-07/delivery-diff-check/execution.json`）、514条证据与661份产品hash审计（本地产物：`docs/acceptance-runs/2026-12-05/review-correction-2026-12-07/delivery-artifact-audit/execution.json`）、独立五项修正PASS（本地产物：`docs/acceptance-runs/2026-12-05/review-correction-2026-12-07/independent-review.json`）。首次文档检查因历史备份移位链接失败；10份Markdown归档位置索引（本地产物：`docs/acceptance-runs/2026-12-05/review-correction-2026-12-07/before-archive-index.json`）保留原字节与hash，当前文档未删除链接来规避检查。正式功能登记仍NOT_RUN。

12月6日工具验证历史：报告源码绑定8项自检（本地产物：`docs/acceptance-runs/2026-12-05/report-source-selfcheck.json`）、执行器取消自检04（本地产物：`docs/acceptance-runs/2026-12-05/runner-selfcheck-04.json`）、源码归档自检（本地产物：`docs/acceptance-runs/2026-12-05/runner-source-archive-selfcheck.json`）、测试语法（本地产物：`docs/acceptance-runs/2026-12-05/review-test-syntax/execution.json`）、Ruff（本地产物：`docs/acceptance-runs/2026-12-05/review-python-static/execution.json`）、格式（本地产物：`docs/acceptance-runs/2026-12-05/review-format/execution.json`）、当时端口检查（本地产物：`docs/acceptance-runs/2026-12-05/review-service-shutdown.json`）。最终以12月7日记录为准。

## 真实资料与可重复主线

| 内容                                        | 证据                                                                                                                                                                                                |
| ------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 来源、标题、日期、段落定位与哈希            | manifest.json（本地产物：`docs/acceptance-runs/2026-12-05/sources/manifest.json`）                                                                                                                  |
| 运行前独立预期                              | expected.json（本地产物：`docs/acceptance-runs/2026-12-05/sources/expected.json`）                                                                                                                  |
| 从相同HTML快照重建一致及拒绝覆盖检查        | source-preparation-check.json（本地产物：`docs/acceptance-runs/2026-12-05/source-preparation-check.json`）                                                                                          |
| 精确源码快照、依赖链接与排除项              | source-snapshot.json（本地产物：`docs/acceptance-runs/2026-12-05/source-snapshot.json`）                                                                                                            |
| 最终产品文件hash及授权测试覆盖对账          | final-source-audit.json（本地产物：`docs/acceptance-runs/2026-12-05/final-source-audit.json`）                                                                                                      |
| 完整A/C/B主线命令、退出0与进程组回收        | execution.json（本地产物：`docs/acceptance-runs/2026-12-05/stable-run/real-ui-final-05/execution.json`）                                                                                            |
| 主线执行日志                                | command.log（本地产物：`docs/acceptance-runs/2026-12-05/stable-run/real-ui-final-05/command.log`）                                                                                                  |
| 每步状态、对象ID、API只读核对及固定资料hash | acceptance-evidence.json（本地产物：`docs/acceptance-runs/2026-12-05/real-ui/run-G9SE6A/output/real-knowledge.browser.ts--4d38e-ured-to-document-acceptance/acceptance-evidence.json`）             |
| 实际浏览器trace                             | trace.zip（本地产物：`docs/acceptance-runs/2026-12-05/real-ui/run-G9SE6A/output/real-knowledge.browser.ts--4d38e-ured-to-document-acceptance/trace.zip`）                                           |
| NASA关键词原文与人工关联截图                | step-14.png（本地产物：`docs/acceptance-runs/2026-12-05/real-ui/run-G9SE6A/output/real-knowledge.browser.ts--4d38e-ured-to-document-acceptance/step-14.png`）                                       |
| 切换历史结果后的证据页面                    | step-22.png（本地产物：`docs/acceptance-runs/2026-12-05/real-ui/run-G9SE6A/output/real-knowledge.browser.ts--4d38e-ured-to-document-acceptance/step-22.png`）                                       |
| SQLite只读持久化核验                        | persistence-final-05.json（本地产物：`docs/acceptance-runs/2026-12-05/real-ui/persistence-final-05.json`）                                                                                          |
| 旧版属性无SourceUrl                         | history-graph-1-attributes.png（本地产物：`docs/acceptance-runs/2026-12-05/real-ui/run-G9SE6A/output/real-knowledge.browser.ts--4d38e-ured-to-document-acceptance/history-graph-1-attributes.png`） |
| 升级版属性包含准确SourceUrl                 | history-graph-3-attributes.png（本地产物：`docs/acceptance-runs/2026-12-05/real-ui/run-G9SE6A/output/real-knowledge.browser.ts--4d38e-ured-to-document-acceptance/history-graph-3-attributes.png`） |
| 切回旧版后属性恢复                          | history-graph-2-attributes.png（本地产物：`docs/acceptance-runs/2026-12-05/real-ui/run-G9SE6A/output/real-knowledge.browser.ts--4d38e-ured-to-document-acceptance/history-graph-2-attributes.png`） |

真实主线其余截图为同目录`step-01.png`至`step-22.png`中的已执行步骤，17是真实模型BLOCKED，无伪造截图。调试尝试保留在`real-ui/output/ui-debug-*`及较早`stable-run/real-ui-final-0[1-4]`，不能混入最终通过率。04虽执行通过，但独立复核发现T12/T13断言缺口；05补强后完整重跑取代04。

## 套件执行与退出码

| 套件 / 批次            | 原始退出码 | 结果证据                                                                                                                                       |
| ---------------------- | ---------: | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| 固定快照默认E2E        |          1 | 372项原始结果（本地产物：`docs/acceptance-runs/2026-12-05/stable-run/browser-default/results.json`），369 PASS / 3测试定位FAIL                 |
| 关系定位修正复验       |          0 | 4项结果（本地产物：`docs/acceptance-runs/2026-12-05/stable-run/relations-filter-fixed/results.json`）                                          |
| 文档AI协议             |          0 | 1项结果（本地产物：`docs/acceptance-runs/2026-12-05/stable-run/browser-knowledge-ai-protocol/results.json`），本地模型协议夹具                 |
| 本体建模AI协议         |          0 | 2项结果（本地产物：`docs/acceptance-runs/2026-12-05/stable-run/browser-ontology-modeling-protocol/results.json`），本地模型协议夹具            |
| 治理专项               |          0 | 5项结果（本地产物：`docs/acceptance-runs/2026-12-05/stable-run/browser-governance/results.json`）                                              |
| HTTPS浏览器会话        |          0 | 3项结果（本地产物：`docs/acceptance-runs/2026-12-05/stable-run/browser-browser-session/results.json`）                                         |
| 旧会话回退配置         |          0 | 1项结果（本地产物：`docs/acceptance-runs/2026-12-05/stable-run/browser-browser-session-rollback/results.json`）                                |
| 运行manifest原始专项   |          1 | 3项原始结果（本地产物：`docs/acceptance-runs/2026-12-05/stable-run/browser-run-manifest/results.json`），1 PASS / 2旧测试FAIL                  |
| 运行manifest修正复验   |          0 | 3项结果（本地产物：`docs/acceptance-runs/2026-12-05/stable-run/run-manifest-fixed/results.json`）                                              |
| 设计系统视觉采集       |          0 | 1项结果（本地产物：`docs/acceptance-runs/2026-12-05/stable-run/browser-design-visual/results.json`），是采集流程与断言，不声称穷尽人工视觉验收 |
| 交互视觉采集           |          0 | 1项结果（本地产物：`docs/acceptance-runs/2026-12-05/stable-run/browser-interaction-visual/results.json`）                                      |
| 隔离组件浏览器         |          0 | 15项结果（本地产物：`docs/acceptance-runs/2026-12-05/stable-run/components-final/results.json`）                                               |
| 固定快照前端单测       |          0 | 1130项TAP日志（本地产物：`docs/acceptance-runs/2026-12-05/stable-run/frontend-unit-fixed/command.log`）                                        |
| 后端原始全量及修正复验 |   1后定向0 | [详细后端报告](backend-run.md)，按唯一nodeid而非JUnit子断言计数                                                                                |
| 精确非零隔离幂等       |          0 | 最终结果（本地产物：`docs/acceptance-runs/2026-12-05/backend/exact-identity-final/outcomes.jsonl`），固定4个IRI、关系2、隔离1                  |

每个套件目录包含`execution.json`、`command.log`及可用的`results.json`，失败trace和截图在其`output/`下。精确命令、时间和退出码以这些记录为准。默认套件没有包含所有专项，本次明确收集并运行上述9种配置；不会因`playwright test`通过就遗漏专项。

汇总数据：明确的替代依据（本地产物：`docs/acceptance-runs/2026-12-05/run-supersessions.json`）、全部浏览器尝试索引（本地产物：`docs/acceptance-runs/2026-12-05/browser-case-index.json`）、前端单测索引（本地产物：`docs/acceptance-runs/2026-12-05/frontend-unit-case-index.json`）、场景指标（本地产物：`docs/acceptance-runs/2026-12-05/metrics.json`）。索引保留诊断尝试，只有`effective=true`的已对账结果参与最终浏览器汇总。

## 静态检查、安全和历史诊断

固定快照的`stable-run/frontend-lint/`、`server-static/`、`server-types/`分别保留ESLint、Ruff和Mypy的退出0记录。`frontend-static/`、`api-contract/`、`i18n/`是早期已完成的类型/契约/词条检查，范围及源码时点以各`execution.json`为准。

执行器基础自检（本地产物：`docs/acceptance-runs/2026-12-05/runner-selfcheck.json`）和孙进程取消实测（本地产物：`docs/acceptance-runs/2026-12-05/runner-grandchild-selfcheck.json`）区分成功0、重复目录拒绝1与取消143/NOT_RUN；后端超时自检（本地产物：`docs/acceptance-runs/2026-12-05/backend/runner-timeout-selfcheck/command.json`）的124是预期工具自检，不属于产品用例失败。

早期被源码漂移中断的`browser-default/`不是`stable-run/browser-default/`。旧执行器曾留下RUNNING元数据而未落盘最终退出码，这项证据缺口保留，不补造退出码、不当作仍有测试成功运行，更不计入本次通过率。原始诊断与最终结果目录明确分离。

最终测试工具检查：Python Ruff（本地产物：`docs/acceptance-runs/2026-12-05/owned-python-static-final/execution.json`）、测试格式（本地产物：`docs/acceptance-runs/2026-12-05/owned-typescript-format-final/execution.json`）均退出0。服务回收见7个专用端口检查（本地产物：`docs/acceptance-runs/2026-12-05/service-shutdown-final.json`）。

`stable-run/frontend-types-fixed/`只运行根references配置的`--noEmit`，没有进入应用项目，不能计为类型检查通过。已改为显式选择`tsconfig.app.json`与`tsconfig.node.json`，结果分别保存在`frontend-types-app-fixed/`和`frontend-types-node-fixed/`。

显式项目类型检查均退出0：应用TS/Vue（本地产物：`docs/acceptance-runs/2026-12-05/stable-run/frontend-types-app-fixed/execution.json`）、Vite配置（本地产物：`docs/acceptance-runs/2026-12-05/stable-run/frontend-types-node-fixed/execution.json`）。连接器环境核查（本地产物：`docs/acceptance-runs/2026-12-05/connector-environment-final.json`）记录本机PATH未发现隔离PostgreSQL/MySQL或容器工具，没有读取密钥或尝试未知远程连接。

覆盖缺口补测：workspace-role-gap-03（本地产物：`docs/acceptance-runs/2026-12-05/stable-run/workspace-role-gap-03/execution.json`）退出0，4/4PASS。三角色键盘、长标题、溢出菜单与窄屏偏好，以及只读独立人数预期的固定角色能力表已运行；01/02定位/URL/接口路径问题保留并通过替代ledger明确归类。
