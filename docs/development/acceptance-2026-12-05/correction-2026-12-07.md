# 2026-12-07 报告审查修正

本次依据用户“按报告审查 → 修正”处理五项审查发现，只修改验收测试、证据工具和报告。产品基线仍为 `1f91d90e46a7d36f892184d8bce4d8c1a8241ee5` 的独立快照；共享工作区其他聊天的产品修改保持原样。结论仍为**局部验证**，不能宣称全功能验收通过。机读修正清单（本地产物：`docs/acceptance-runs/2026-12-05/review-correction-2026-12-07/correction-checklist.json`）记录每项范围、文件hash、验证和独立复核状态。

## 五项修正及验收结果

| 审查项                               | 修正                                                                                                                                   | 本次证据与边界                                                                                                                                    |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| P1 / FE0084 属性编辑覆盖过度         | 编辑阶段实际修改最小值、最大值、来源条款；只读API核对，并重新加载页面回读全部编辑值，仍验证其他属性未改变                              | ADMIN、EDITOR两个补充用例PASS；必需的基线属性校验两例也实际重跑PASS，整行全部义务已对账为PASS                                                     |
| P1 / 基线浏览器及Node绕过源码校验    | 基线与补充候选统一校验测试文件hash、源码集合身份、执行前后一致性、最终退出状态；Node必须具有事件提供的真实文件路径                     | 缺历史身份的原始PASS保留，但其当前映射证据为NOT_RUN。相同标题、错误文件、错误hash、缺清单、运行中漂移都不获通过资格                               |
| P2 / FE0180 未区分活动索引和最新任务 | 正常形成第10代成功索引，再通过仅限自建文档的数据库触发器使第11代失败；UI/API区分代次与状态，关键词仍精确命中第10代的1个资料段落        | ADMIN、VIEWER完整用例PASS；EDITOR在第2代正常处理时暴露D03，保留FAIL，后续步骤没有执行。不从两角色通过外推第三角色                                 |
| P2 / FE0183 缺第二页故障后重试       | 用真实同查询刷新和浏览器历史返回，使故障响应在第二页到达；核对503、原命中和URL，再点击重试等待真实成功响应，精确核对第二页2项内容与URL | ADMIN、EDITOR、VIEWER三例PASS，故障注入各命中1次。数据为12段明确构造的文本，不计真实知识或真实模型效果                                            |
| P2 / 间接fixture、根配置漏hash       | 用保守的仓库源码集合代替猜测单层依赖；执行前归档、执行后复核；新快照也记录集合                                                         | 覆盖e2e、辅助函数、根Playwright配置、产品源码、脚本、声明依赖清单与锁文件。不是运行时加载追踪，也未钉住软链接安装目录的实际包内容或集合外动态资源 |

`source_identity.py` 的策略名为 `REPOSITORY_SOURCE_SET_V1`。集合变化会要求重跑，可能比实际依赖范围更严格；测试体相同不再单独证明完整源码相同。历史执行时没有采集的传递依赖证据，不能用今天的文件补写。`refresh-mappings.py`更新当前期望与源码见证，不回填旧执行清单。

此统一身份策略目前应用于**前端候选证据**。后端69场景沿用后端审计器及其证据，真实资料21个适用步骤沿用独立步骤记录和持久化核验；没有把它们伪称为已补做新的完整源码集合采集。原后端进程内存身份缺口仍见[后端报告](backend-run.md)。

## 实际运行与失败处理

- `correction-07-focused-01`：退出1。隔离API在沙箱内绑定8123被拒绝，业务测试未执行；是环境问题。
- `correction-07-focused-02`：通过正常权限审批启动真实前后端，8例中2 PASS、6 FAIL，退出1。6项首次失败均因重复提交没有触发请求、故障注入命中0，不能据此认定故障恢复产品错误；其trace和截图完整保留。
- `correction-07-focused-03`：修正触发方式后，8例中7 PASS、1 FAIL，退出1，retries=0。执行前后源码集合相同；失败为D03，未修改期望或产品来消除失败。
- `correction-07-baseline-01`：精确十进制/基数、URI默认值、重名原子更新三例全部PASS，退出0，retries=0。与focused-03使用同一源码集合。最终定向结果合计11例，10 PASS、1 FAIL；各例身份与附件见修正用例索引（本地产物：`docs/acceptance-runs/2026-12-05/review-correction-2026-12-07/case-index.json`）。

本次两组最终执行的源码集合SHA-256均为`8a623ffd07e528d6f78c5f3187a7bdc0eff0201265c7edea7d97174b59dbc011`，执行前后稳定。此身份对应冻结的被测快照，不外推到共享工作区的新产品代码。后续仅同步验收文档不改变被测产品或测试文件。

重新汇总349行：94 PASS、30 FAIL、5 BLOCKED、220 NOT_RUN、0 N/A。自动化实现209/349，实际执行124/349，执行通过94/124；前端只有4行满足当前完整证据资格。历史浏览器原始结果683例为630 PASS、53 FAIL，与场景统计分开。通过行数的减少主要是撤回历史无源码集合身份的前端PASS资格；不是新增相同数量的产品失败。

历史任务测试原来附带的“文档列表相同筛选刷新失败”片段没有实际请求入口。本次移除该错误片段，同时从FE0178撤回S5/E3覆盖，不将测试删除伪装为通过。FE0178仍保留不完整自动化及执行失败，缺失义务可在矩阵中定位。历史任务测试改名为 `test_document_history_pagination_responsive_and_active_index_survives_latest_failure`，明确不再声称验证了列表刷新故障。

第二页检索的操作是：成功检索12项 → 第二页2项 → UI上一页 → 暂停真实同查询刷新请求 → 浏览器返回第二页 → 释放503 → 核对保留 → 点击重试并核对真实成功。未直接调用Vue方法或拦截成功响应，恢复结果来自真实后端。此前“第二页直接Enter”只变更分页而不发请求，不再当作有效故障注入。

## D03 / P2：成功任务与活动索引快照不一致，抽屉停止更新

前置条件：固定版本、隔离EDITOR账号、由UI上传本次合成Markdown并成功处理第1代。打开文档详情，点击重新处理。预期第2代成功后文档列表和抽屉都显示有效索引第2代；实际详情GET返回 `generation=2, active_generation=1, active_index.generation=1, latest_task.generation=2, latest_task.status=SUCCESS`，抽屉持续30秒仍显示第1代，而左侧列表已显示第2代。

这是第2代正常处理时的观察，尚未安装用于第11代的故障触发器。已有trace中的真实HTTP响应与可见截图同时支持该不一致；不是以注入成功数据构造的失败。源码中 `knowledge_service.document_out` 分别读取文档、活动索引和最新任务，`DocumentDrawer.vue` 按任务是否活动决定继续轮询。读取时序导致混合快照是定位线索，尚未通过独立复现确认根因；未证明持久化丢失或索引未实际发布。

证据：提取后的最小响应记录（本地产物：`docs/acceptance-runs/2026-12-05/review-correction-2026-12-07/editor-generation-observation.json`）、真实页面截图（本地产物：`docs/acceptance-runs/2026-12-05/stable-run/correction-07-focused-03/output/acceptance-document-covera-f471c-dex-survives-latest-failure/test-failed-2.png`）、trace（本地产物：`docs/acceptance-runs/2026-12-05/stable-run/correction-07-focused-03/output/acceptance-document-covera-f471c-dex-survives-latest-failure/trace.zip`）。同目录`test-failed-1.png`是空白页，不能用作该缺陷的视觉证明。

## 工具、证据和独立性

22项报告判定检查通过；真实Node事件采集检查验证同名不同文件归属、执行前后身份、全部归档hash及后续依赖漂移拒绝。执行器取消检查验证退出143、NOT_RUN、自建孙进程已停止，重复label被拒绝。Python Ruff和8文件Mypy、25份TS语法检查完成。ESLint配置忽略E2E文件，不将忽略告警称为检查通过。

修正前57份文件及hash保存在修正前快照（本地产物：`docs/acceptance-runs/2026-12-05/review-correction-2026-12-07/before-sha256.json`）。其中10份历史Markdown以`.md.snapshot`保留原字节，避免移位后的相对链接被误当当前文档；归档索引（本地产物：`docs/acceptance-runs/2026-12-05/review-correction-2026-12-07/before-archive-index.json`）记录原路径、新位置和同一hash，57份字节均已再次核对。本轮失败和替代关系均保留；旧结果只有明确指定的新执行身份可以替代，D03不会因其他角色通过而删除。

交付核对：文档检查（本地产物：`docs/acceptance-runs/2026-12-05/review-correction-2026-12-07/delivery-docs-check-02/execution.json`）退出0、286份链接通过，正式功能登记仍NOT_RUN；首次检查只失败于上述历史备份移位链接，日志保留。产物审计（本地产物：`docs/acceptance-runs/2026-12-05/review-correction-2026-12-07/delivery-artifact-audit/execution.json`）退出0，514条矩阵证据路径存在，冻结产品661/661份hash不变。只读端口核验（本地产物：`docs/acceptance-runs/2026-12-05/review-correction-2026-12-07/service-shutdown-unsandboxed.json`）确认8123、5199、8143、5219均已关闭；沙箱初次EPERM保留为无法判断，没有冒称关闭。所有已启动测试进程均有终态与退出码。

前次独立Quality Rawls（`01a24ad1-749a-7cc0-9a06-b0ddf84c5600`）已对这五项发现形成CHANGES_REQUIRED，不能继续写为从未完成独立审查。首次修正worker与Reviewer因429/令牌限流不可用；续接后的独立Quality Cicero（`01a24ec2-83c9-7101-9f51-b5bd1f47785a`）只读复核返回**PASS，仅限五项测试与证据工具修正**，无阻塞发现。其25项内存资格断言、每批1029份归档hash及矩阵/失败索引核验均完成，未重跑业务测试。审查原文（本地产物：`docs/acceptance-runs/2026-12-05/review-correction-2026-12-07/independent-review.json`）保留全文及计数口径说明：执行者记录（本地产物：`docs/acceptance-runs/2026-12-05/review-correction-2026-12-07/reviewer-status.json`）保留先前失败尝试。审查中的800个一致快照条目包含测试文件，不能替代Builder按分类记录的661/661产品文件指标。2026-12-06的审批502是历史阻塞，本次正常权限审批已允许隔离执行，不再作为当前浏览器阻塞。

## 重跑命令

先按[执行说明](README.md)生成或确认专有快照，在快照目录使用**新的**label；端口占用时停止，不复用或终止其他服务。

```sh
server/.venv/bin/python scripts/acceptance/run-command.py \
  --root docs/acceptance-runs/2026-12-05/replay-correction \
  --label focused-01 -- \
  node node_modules/@playwright/test/cli.js test \
  --config=e2e/acceptance/supplemental.config.ts \
  --grep 'test_0084_property_crud|test_document_history_pagination_responsive|test_keyword_page_two_failure' \
  --reporter=line,json --retries=0 \
  --output=docs/acceptance-runs/2026-12-05/replay-correction/focused-01/output

server/.venv/bin/python scripts/acceptance/run-command.py \
  --root docs/acceptance-runs/2026-12-05/replay-correction \
  --label baseline-01 -- \
  node node_modules/@playwright/test/cli.js test \
  --config=playwright.config.ts \
  --grep 'entity property validates cardinalities and exact decimal bounds|existing URI property rejects malformed defaults|F03 failed rename saves no partial fields' \
  --reporter=line,json --retries=0 \
  --output=docs/acceptance-runs/2026-12-05/replay-correction/baseline-01/output
```

两条命令分别选择8例与3例，属于构造数据与专项故障验收。本次未调用真实模型、未连接远程数据库、未提交、推送、发布或修改CI/CD。全范围结果及分母以重新生成的[主报告](report.md)与[覆盖矩阵](coverage-matrix.json)为准。
