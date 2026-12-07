# 缺陷、测试问题与验证缺口

已确认三项P2产品缺陷：异常回跳、表格密度和成功任务与活动索引快照不一致。下列失败保留原始日志、截图或trace，并按证据区分产品、测试、资料和环境。已启动进程均结束；尚未执行的业务断言见覆盖矩阵。

2026-12-07更新：当前53个有效浏览器原始失败中，6个复现D01/D02/D03，45个为先前测试问题，2个图谱VIEWER问题尚未定性。11例定向修正为10 PASS、1 FAIL，未覆盖的旧45项不转为通过。完整身份、分类和附件见本轮失败归类（本地产物：`docs/acceptance-runs/2026-12-05/review-correction-2026-12-07/failure-classification.json`）。主矩阵30个FAIL是受影响业务场景数，与产品缺陷数不同。缺来源身份的历史PASS不计当前前端通过。

## 已确认产品缺陷

| 编号 / 严重度 | 前置条件与复现步骤                                                                                                                                                                  | 预期                                               | 实际、影响与定位证据                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D01 / P2      | 固定版本 `1f91d90`；使用本次隔离账号。打开 `/login?redirect=`，分别传入编码后的 `https://example.org/untrusted?account=1#unsafe` 与 `//example.org/untrusted`，输入正确账号密码登录 | 非安全内部目标应回退工作台；不能进入外站或无效页面 | 登录成功后分别进入本站 `/https://example.org/untrusted?account=1#unsafe`、`//example.org/untrusted`，显示404，打断登录流程。没有观察到外站导航，不定性为开放重定向漏洞。固定 `web/src/views/auth/LoginPage.vue:100` 直接使用 redirect。`stable-run/account-gap-01/results.json` 中 `test_login_rejects_external_return`、`test_login_rejects_protocol_relative_return` 均FAIL；`command.log:22`、`:75`及对应输出目录保留trace/截图。独立Quality对源码hash和trace复核，未修改产品或放宽断言。 |

### D02 / P2：舒适表格密度未改变实际行间距

在固定版本使用隔离账号，打开个人偏好，将表格密度改为舒适，进入实体类型列表。预期单元格上下内边距由紧凑的8px变为产品样式定义的12px；实际主容器的`data-table-density`已经是`comfortable`，单元格仍为8px。偏好选择和持久化生效，但实际表格密度没有变化。

复现脚本为`e2e/acceptance/account-coverage.browser.ts`中的`test_preferences_density_defaults_all_sizes_and_url_list_default_priority`；证据在`stable-run/supplemental-03-account/`的结果、trace及截图。源码定位：`web/src/styles/global.css`把密度规则所在的`ui.css`导入`components`层，后面的`utilities`层中`py-2`覆盖了舒适密度规则。该项保留FAIL，尚未修改产品；本次报告修正复核不代表D02产品修复验收。

### D03 / P2：成功任务与活动索引快照不一致，抽屉停止更新

固定版本、隔离EDITOR账号，UI导入合成Markdown并成功处理第1代，打开详情点击重新处理。预期第2代成功后列表和抽屉均显示活动索引第2代；实际GET返回`generation=2, active_generation=1, active_index.generation=1, latest_task.generation=2, latest_task.status=SUCCESS`，列表已为第2代，抽屉持续30秒停在第1代。此时尚未安装第11代故障触发器，属于正常处理链路失败。

影响是详情索引状态过期且不继续更新；未证明持久化丢失。`server/app/domain/knowledge_service.py:392`的分次读取与`DocumentDrawer.vue:77`的活动任务轮询条件是定位线索，根因尚未独立确认。复现用例`test_document_history_pagination_responsive_and_active_index_survives_latest_failure`的EDITOR结果保留FAIL；ADMIN/VIEWER通过不能替代该失败。证据为实际响应（本地产物：`docs/acceptance-runs/2026-12-05/review-correction-2026-12-07/editor-generation-observation.json`）、可见截图（本地产物：`docs/acceptance-runs/2026-12-05/stable-run/correction-07-focused-03/output/acceptance-document-covera-f471c-dex-survives-latest-failure/test-failed-2.png`）和trace（本地产物：`docs/acceptance-runs/2026-12-05/stable-run/correction-07-focused-03/output/acceptance-document-covera-f471c-dex-survives-latest-failure/trace.zip`）。同目录空白截图`test-failed-1.png`不作视觉证明。

## 已修复的测试与执行工具问题

| 编号 / 严重度 | 前置条件与复现步骤                                                     | 预期 / 实际                                                                                            | 影响、处理与定位证据                                                                                                                                                        |
| ------------- | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| T01 / P1      | 执行器启动自己的进程组；孙进程忽略TERM；取消执行器且leader先退出       | 预期整个自建进程组停止且记录取消；原实现只等待leader，孙进程可能存活                                   | 修正为独立检查进程组，期限后KILL。`runner-grandchild-selfcheck.json`实测退出143、NOT_RUN、孙进程不存在；不操作其他进程                                                      |
| T02 / P1      | 设置外部临时目录变量或重复使用同一证据label，再运行套件                | 预期只写本次拥有的资源且旧证据保留；旧执行入口可能继承目录、在拒绝前覆盖collection                     | 清除外部目录变量；冲突先检查；collection和真实主线输出使用新目录。`runner-selfcheck.json`记录重复label拒绝；本轮没有据此删除开发数据                                        |
| T03 / P2      | 安全guard预先导入配置模块，再执行纯语义模块导入测试                    | 预期语义契约不加载数据库/运行时；5项因工具主动导入而失败                                               | guard改为惰性拦截，仍禁止dotenv、开发库和真实网络；`backend/existing-full.xml`保留首次失败，`backend/capture-plugin-fixed/`5项修正复验PASS                                  |
| T04 / P2      | 使用`pytest -p capture`加载自定义证据插件                              | 预期写出nodeid、阶段和源码身份；实际名称与pytest内置插件冲突，只留下JUnit                              | 改名`acceptance_capture`；`backend/capture-plugin-fixed/`6项实跑PASS，collection/outcomes/imported-modules齐全                                                              |
| T05 / P2      | 新增文档格式测试读取证据响应；新增非零隔离幂等测试用REQUIRED字段失败   | 预期遵守现有嵌套响应及字段级隔离契约；初稿误读顶层chunk_id、误以为字段隔离删除整个实体                 | 保留原文offset、关系数2、隔离数1和全部IRI一致性断言；分别在`backend/formats-corrected*`、`snapshot-contracts*`、`capture-plugin-fixed/`通过。未修改产品                     |
| T06 / P2      | 全套运行后关系库超过一页；加载、503恢复及VIEWER场景查找固定夹具        | 预期通过真实列表筛选定位本用例对象；旧测试假设第一页包含中文标签，首次修正又误用只支持机读名的查询参数 | 按唯一机读名筛选后仍断言显示标签和权限。`stable-run/browser-default/`保留3个FAIL，`relations-pagination-fixed/`保留中间FAIL，`relations-filter-fixed/`4/4 PASS              |
| T07 / P2      | 独立运行run-manifest专项                                               | 预期遵守当前UX-09/U01的空尾批恢复契约并验证清单布局；旧测试仍使用已移除class及“停留空页再返回”旧行为   | 按既存文档改为恢复20行、显示空尾提示、禁用前后批、请求严格为[1,2]；导出内容和失败保护断言保留。`stable-run/browser-run-manifest/`保留2个FAIL，`run-manifest-fixed/`3/3 PASS |
| T08 / P2      | 冷启动隔离组件浏览器夹具，立即等动态导入暴露组件                       | 预期动态模块已加载后验证四态；首次冷编译使3秒就绪探针失败                                              | 页面导航等networkidle后使用原3秒探针；未延长断言超时或增加重试。`components*`保留诊断，`stable-run/components-final/`15/15 PASS                                             |
| T09 / P2      | 真实资料本体已发布后再次发布新版本                                     | 预期等待本次发布完成再查修订2；旧PUBLISHED标签立即满足检查，GET抢在POST提交前读到修订1                 | 等待指定POST响应并断言revision2。`stable-run/real-ui-final-02/`及对应trace保留竞态；`real-ui-final-04/`21个适用步骤PASS                                                     |
| T10 / P2      | 为零产出/坏键创建新的隔离源后直接调度任务                              | 预期先采集新连接目录再测试抽取失败；初稿缺目录快照，任务以no_metadata_snapshot失败而没有run链接        | 通过UI采集结构后再调度，真实完成失败运行和当前指针保护。`real-ui-final-03/`保留失败前置，`real-ui-final-04/`完成A/C/B                                                       |
| T11 / P3      | 真实主线使用宽泛状态定位器、导航后读取旧Response、假设单行仅一条证据等 | 预期精确定位当前对象并遵守来源证据类型；初稿触发严格定位歧义、浏览器响应缓存失效或错误计数             | 按真实组件/协议修正，实体与关系证据分别精确核对8条。`real-ui/output/ui-debug-*/`保留调试尝试，原始资料/业务预期未因系统输出更改                                             |
| T12 / P2      | 使用Earth Overview中“第三颗行星”段落人工关联Moon→Earth                 | 预期所选原文支持关联事实；旧测试只证明关联保存，没有证明段落含该事实                                   | 独立复核后改用Moons中明确“一颗卫星”的原文；UI与只读持久化均核对段落及事实。`real-ui-final-05/`完整21步PASS，旧04证据保留但不再计最终结果                                    |
| T13 / P2      | 历史图谱版本的实体/关系数量相同，仅核对数量和来源运行                  | 预期能发现历史页面残留新版属性；旧断言未覆盖这一差异                                                   | 按旧1→新3→旧2切换，两颗Planet逐项比对属性键/值，SourceUrl仅新版存在；保存3张history属性截图，`real-ui-final-05/`及`real-ui/persistence-final-05.json`通过                   |

以上证据路径均相对于 `docs/acceptance-runs/2026-12-05/`。最终结果替代规则逐条记录在`run-supersessions.json`，包含前后结果、准确标题、分类和依据；不根据最近时间自动删除或洗掉失败。

12月7日另外修正五项报告审查问题：FE0084补齐编辑和重载回读；基线浏览器/Node统一源码资格；FE0180验证活动成功索引与最新失败任务；FE0183验证第二页故障后重试；传递辅助文件与根配置纳入源码集合。详情见[逐项修正及实际运行](correction-2026-12-07.md)。首次重跑6项因测试没有发出请求而失败，修正真实触发顺序后重跑；同时撤回FE0178中未实际触发的列表刷新失败覆盖声明，未删除业务义务。

## 环境问题与未确定观察

12月6日审批服务在启动`supplemental-04`前返回502，是历史未启动记录，不能补造退出码。12月7日首次沙箱内绑定8123失败退出1；之后通过正常审批启动隔离重跑，不再把旧502列为当前浏览器阻塞。历史记录见当时阻塞（本地产物：`docs/acceptance-runs/2026-12-05/review-execution-blocker.json`），独立复核状态见执行者记录（本地产物：`docs/acceptance-runs/2026-12-05/review-correction-2026-12-07/reviewer-status.json`）。

图谱VIEWER仍有两项未确定观察：选择同端点独立事实后检视身份未命中，以及模板适用请求超时。保留FAIL，等待定向复现，不能直接归因产品，也不能以ADMIN/EDITOR测试修正将其标为PASS。

| 编号 | 实际现象                                                                | 处理及剩余限制                                                                                                          |
| ---- | ----------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| E01  | 共享工作区由其他会话持续修改知识检索产品，初次浏览器运行出现Vue编译错误 | 使用`1f91d90`固定快照重新执行。初次`browser-default/`属于被中断的诊断，不是最终结果；验收不能外推到后续进行中的产品修改 |
| E02  | 本机代理一度502，专家与自动审批调用失败；一项沙箱外ps检查未执行         | 保留为审批服务故障。改用沙箱内signal0核查本次自建PID；执行器自检通过。之后新的隔离业务执行成功获批，未绕过审批          |
| O01  | 初次诊断中community布局锚定缩放曾失败；固定快照同一用例通过             | 没有稳定复现及明确根因，记录为未确定观察；没有增加重试、延长等待或修改产品来获得通过                                    |

## BLOCKED、NOT_RUN与N/A

- **真实模型：BLOCKED。** 未取得可调用的明确授权模型、资料外发范围和调用预算；未读密钥、未向外部模型发送NASA或用户资料。语义/混合检索、真实问答事实正确性、无依据回答和真实引用质量没有通过。协议夹具仅验证协议与状态处理。
- **真实PostgreSQL/MySQL连接：BLOCKED。** 没有提供独立、授权的可连接数据库；PATH中也未发现docker/podman/colima或postgres/initdb/pg_ctl/mysqld等可用隔离服务工具，核查见`connector-environment-final.json`。真实SQLite源已通过。SQL方言、只读守卫和驱动参数测试不代表远程连接实测。
- **PostgreSQL元库迁移/容量边界：BLOCKED。** 本轮使用独立SQLite元库；没有执行生产数据库、容量或部署链路测试。
- **业务场景的部分断言：NOT_RUN（整行）。** 部分断言有已执行证据，但没有证明该行全部步骤、角色和预期成立；具体缺失在`coverage-matrix.json`的`uncovered_assertions`及`status_reason`中。整行不计PASS。
- **API完整正向覆盖：NOT_RUN。** 229个METHOD+PATH已盘点，权限拒绝与领域行为另有测试；不能据此声称每个端点所有合法成功路径均验证完成。
- **受限资料：未使用。** 脱敏真实业务数据为0份；部门、人物、股权、客商融合、合同项目等业务变体使用明确标注的构造数据，不能称为真实组织/业务事实。
- **未实现能力：按实现状态保留。** 当前不支持的原生PDF、Word、OCR等不以预转换Markdown冒充支持；格式明确拒绝有独立测试。其他能力边界见前端清单的capability_inventory。
- **N/A不作通过。** 本次主矩阵未用N/A缩小分母；生产部署、CI/CD变更、提交及推送不在授权执行范围内。

产品校验的`PASS / VIOLATION / NA / NOT_RUN`是另外一套状态，未执行推理不能显示通过。本文件及矩阵使用测试执行状态`PASS / FAIL / BLOCKED / NOT_RUN / N/A`。
