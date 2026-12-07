# 后端业务场景与API盘点（2026-12-05）

已落盘 **69 条 BUSINESS_SCENARIO**，624 个唯一 nodeid 映射，69条均为 `PASS / ASSERTION_VERIFIED`。这是合成数据的领域/ASGI断言覆盖，不代表全部功能、真实模型或当前开发源码已通过。完整字段、参数化nodeid、断言源行和阶段证据见 [JSON盘点](backend-inventory.json)；运行退出码见 [运行报告](backend-run.md)。

验收基线 `1f91d90e46a7d36f892184d8bce4d8c1a8241ee5`；manifest的801个快照文件（661产品文件/140测试文件）本次复核800个匹配，唯一差异为已授权的前端测试overlay（`web/src/views/data-integration/runs/__tests__/run-manifest.browser.mjs`）；后端导入hash无差异。229个API操作完整登记，授权拒绝和正向业务分开统计。执行者：铁中棠 / EX-BACKEND；采用规则见JSON，独立Quality结果待主会话整合。

## 计数与业务主线

| 主线             | 业务场景 | PASS | 数据边界                   |
| ---------------- | -------: | ---: | -------------------------- |
| A 结构化知识     |       26 |   26 | 合成回归；模型协议替身另标 |
| B 版本与失败保护 |       20 |   20 | 合成回归；模型协议替身另标 |
| C 文档知识       |        8 |    8 | 合成回归；模型协议替身另标 |
| D 权限管理       |        7 |    7 | 合成回归；模型协议替身另标 |
| E 业务变体       |        8 |    8 | 合成回归；模型协议替身另标 |

既有全量唯一收集2225项：首次2220 PASS + 5工具污染FAIL，修正后5项PASS。新增独占测试342项由snapshot-contracts 341项与最终幂等1项合并。两集合不重叠，最终可对账2567个唯一nodeid；定向复验重复节点不再加总。JUnit的`tests=2600`含license subtests计数，不能当作2600个独立测试。

## 12项关键断言

以下编号仅属于本次验收；项目testing.md的7项P0在此拆分失败/冻结并补权限、格式和模型边界。

| 本次断言    | 场景                                          | 预期摘要                                                                                                                                                                                                                                                        | 实际状态                  |
| ----------- | --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| BK-CHECK-01 | BK-F-001 幂等：精确4实体IRI、2关系及1属性隔离 | 每次均为4实体（2 enterprise + 2 employee）、关系数2、隔离数1；固定namespace为https://example.org/acceptance-idempotency/，IRI精确为Enterprise/1、Enterprise/2、Employee/101、Employee/102四项拼接；enterprise/2/name属性隔离且实体保留，两次IRI及计数完全一致。 | PASS / ASSERTION_VERIFIED |
| BK-CHECK-02 | BK-F-002 零产出失败保护                       | FAILED、实体数0且current仍为上一成功graph                                                                                                                                                                                                                       | PASS / ASSERTION_VERIFIED |
| BK-CHECK-03 | BK-F-003 严格融合冲突隔离保护                 | 冲突实体与关系隔离，零产出FAILED且旧current不动；不编造全局strict开关                                                                                                                                                                                           | PASS / ASSERTION_VERIFIED |
| BK-CHECK-04 | BK-F-004 历史graph与证据同步切换              | 默认graph、证据run_id和隔离同批；显式新graph不被旧隔离污染，回滚恢复二者                                                                                                                                                                                        | PASS / ASSERTION_VERIFIED |
| BK-CHECK-05 | BK-F-005 来源连接表行字段与转换链             | 证据API包含source_id/source_name/source_kind、table_name/row_key/columns/run_id，来源名ds1；关系字段enterprise_id、行键8001/8002及复合键精确；name/credit_code转换链逐字段对应。字段source_id存在性已断言，来源ID值全量逐事实一致性未单独量化。                 | PASS / ASSERTION_VERIFIED |
| BK-CHECK-06 | BK-F-006 本体冻结资源版本                     | 本体revision=1冻结resource_versions={资源ID:1}；随后修改/重发当前资源及规则，旧revision读取仍返回旧定义与规则。                                                                                                                                                 | PASS / ASSERTION_VERIFIED |
| BK-CHECK-07 | BK-F-007 映射冻结本体版本                     | onto_version固定，冻结读取不追随新草稿，草稿不作为冻结版本                                                                                                                                                                                                      | PASS / ASSERTION_VERIFIED |
| BK-CHECK-08 | BK-F-008 同端点两条关联业务记录               | 两条事实与边保留不同id，role分别reviewer/author，证据行键101/102                                                                                                                                                                                                | PASS / ASSERTION_VERIFIED |
| BK-CHECK-09 | BK-F-009 四态与A08未执行                      | 未接入推理器时A08=NOT_RUN且不为PASS；四态值互异；本地rdflib发现Disjoint classes冲突时A08=VIOLATION并附错误。                                                                                                                                                    | PASS / ASSERTION_VERIFIED |
| BK-CHECK-10 | BK-F-010 权限直访拒绝矩阵与例外边界           | 匿名401，VIEWER普通写403，系统仅ADMIN；不把空body422当业务通过，自助和只读POST不纳入禁止集                                                                                                                                                                      | PASS / ASSERTION_VERIFIED |
| BK-CHECK-11 | BK-F-011 文档格式索引检索原文证据             | TXT/Markdown/CSV上传、实际解析与索引后关键词命中，hit.chunk_id对应原文offset截取精确；PDF/Word/PNG返回400且不建文档或任务                                                                                                                                       | PASS / ASSERTION_VERIFIED |
| BK-CHECK-12 | BK-F-012 未配置模型拒绝调用                   | 能力为未配置，KG.LLM_NOT_CONFIGURED且不得网络调用；真实效果另列BLOCKED                                                                                                                                                                                          | PASS / ASSERTION_VERIFIED |

## 业务场景逐项证据

每行的角色来自真实路由依赖，领域测试本身不等于已执行所有角色的HTTP成功路径。`ASSERTION_VERIFIED`表示对应精确nodeid已PASS且固定断言源码已核对；未宣称分支覆盖。

### BK-F-001 · A · 幂等：精确4实体IRI、2关系及1属性隔离

- 实现：`IMPLEMENTED`；执行：`PASS`；断言：`ASSERTION_VERIFIED`；数据：`SYNTHETIC_REGRESSION`。
- API：`POST /api/v1/extraction/runs`
- 角色：ADMIN、EDITOR。
- 前提：独立源库固定4行：enterprise 1/2、employee 101/102；固定namespace，REQUIRED仅隔离enterprise/2/name属性，实体保留；按fixture隔离元库与源库，无真实密钥和开发库。
- 操作：同批次运行两次。
- 预期：每次均为4实体（2 enterprise + 2 employee）、关系数2、隔离数1；固定namespace为https://example.org/acceptance-idempotency/，IRI精确为Enterprise/1、Enterprise/2、Employee/101、Employee/102四项拼接；enterprise/2/name属性隔离且实体保留，两次IRI及计数完全一致。
- 独立预期：来自4行INSERT夹具；精确IRI为`https://example.org/acceptance-idempotency/Enterprise/1`、`https://example.org/acceptance-idempotency/Enterprise/2`、`https://example.org/acceptance-idempotency/Employee/101`、`https://example.org/acceptance-idempotency/Employee/102`。
- 测试与断言：
  - `server/tests/test_acceptance_contracts.py:380`，`test_idempotent_rerun_preserves_nonzero_quarantine_and_relation_counts`；1个精确nodeid，8处断言/异常预期。
- 精确nodeid：
  - `tests/test_acceptance_contracts.py::test_idempotent_rerun_preserves_nonzero_quarantine_and_relation_counts`
- 源文件：`server/app/api/v1/extraction.py`；`server/app/core/db.py`；`server/app/domain/account_service.py`；`server/app/domain/extraction_service.py`；`server/app/domain/extraction_task_service.py`；`server/app/domain/graph_view_service.py`；`server/app/domain/mapping_service.py`；`server/app/domain/metadata_service.py`；`server/app/domain/run_export_service.py`；`server/app/domain/run_type_statistics.py`；`server/app/domain/source_service.py`；`server/app/semantics/rdflib_rules.py`；`server/app/semantics/rules.py`。
- 最新运行：`exact-identity-final`，退出0，1/1 PASS，8.083s；该nodeid替换旧结果、不增加总节点数。测试源/快照SHA-256：`942657c83ee23b0dc5fbd53622618ce1a290d763226c78f282ddb67e3f095788`。
- 证据：`docs/acceptance-runs/2026-12-05/backend/exact-identity-final/outcomes.jsonl`。
- 覆盖限制：仅覆盖列明测试函数与固定断言；未测量分支覆盖率，角色成功路径见各测试实际范围，真实知识资料与真实外部服务另计

### BK-F-002 · B · 零产出失败保护

- 实现：`IMPLEMENTED`；执行：`PASS`；断言：`ASSERTION_VERIFIED`；数据：`SYNTHETIC_REGRESSION`。
- API：`POST /api/v1/extraction/runs`
- 角色：ADMIN、EDITOR。
- 前提：已有成功current及空源表映射；按fixture隔离元库与源库，无真实密钥和开发库。
- 操作：运行空表映射。
- 预期：FAILED、实体数0且current仍为上一成功graph
- 测试与断言：
  - `server/tests/test_m3_graph_revision.py:188`，`test_zero_output_failed`；1个精确nodeid，2处断言/异常预期。
  - `server/tests/test_m3_graph_revision.py:199`，`test_failure_does_not_overwrite_current`；1个精确nodeid，5处断言/异常预期。
- 精确nodeid：
  - `tests/test_m3_graph_revision.py::test_failure_does_not_overwrite_current`
  - `tests/test_m3_graph_revision.py::test_zero_output_failed`
- 源文件：`server/app/api/v1/extraction.py`；`server/app/core/db.py`；`server/app/core/error_codes.py`；`server/app/core/errors.py`；`server/app/domain/extraction_service.py`；`server/app/domain/extraction_task_service.py`；`server/app/domain/mapping_service.py`；`server/app/domain/metadata_service.py`；`server/app/domain/run_export_service.py`；`server/app/domain/run_type_statistics.py`；`server/app/domain/source_service.py`；`server/app/semantics/rdflib_rules.py`；`server/app/semantics/rules.py`。
- 证据：`docs/acceptance-runs/2026-12-05/backend/existing-full-outcomes.jsonl`。
- 覆盖限制：仅覆盖列明测试函数与固定断言；未测量分支覆盖率，角色成功路径见各测试实际范围，真实知识资料与真实外部服务另计

### BK-F-003 · B · 严格融合冲突隔离保护

- 实现：`IMPLEMENTED`；执行：`PASS`；断言：`ASSERTION_VERIFIED`；数据：`SYNTHETIC_REGRESSION`。
- API：`POST /api/v1/extraction/runs`
- 角色：ADMIN、EDITOR。
- 前提：有成功graph，融合策略QUARANTINE；按fixture隔离元库与源库，无真实密钥和开发库。
- 操作：制造全部实体冲突后运行。
- 预期：冲突实体与关系隔离，零产出FAILED且旧current不动；不编造全局strict开关
- 测试与断言：
  - `server/tests/test_fusion_attributes.py:327`，`test_quarantine_excludes_entity_and_relations_and_keeps_old_graph_on_failure`；1个精确nodeid，9处断言/异常预期。
- 精确nodeid：
  - `tests/test_fusion_attributes.py::test_quarantine_excludes_entity_and_relations_and_keeps_old_graph_on_failure`
- 源文件：`server/app/api/v1/extraction.py`；`server/app/core/db.py`；`server/app/core/errors.py`；`server/app/domain/ai_suggestion_service.py`；`server/app/domain/evidence_service.py`；`server/app/domain/extraction_service.py`；`server/app/domain/extraction_task_service.py`；`server/app/domain/fusion_policy.py`；`server/app/domain/mapping_compiler.py`；`server/app/domain/mapping_service.py`；`server/app/domain/metadata_service.py`；`server/app/domain/run_export_service.py`；`server/app/domain/run_type_statistics.py`；`server/app/domain/source_service.py`；`server/app/semantics/rdflib_rules.py`；`server/app/semantics/rules.py`。
- 证据：`docs/acceptance-runs/2026-12-05/backend/existing-full-outcomes.jsonl`。
- 覆盖限制：这里是已有融合属性冲突QUARANTINE策略及零产出失败保护；未声称存在统一strict开关，也未证明所有严格策略组合。

### BK-F-004 · B · 历史graph与证据同步切换

- 实现：`IMPLEMENTED`；执行：`PASS`；断言：`ASSERTION_VERIFIED`；数据：`SYNTHETIC_REGRESSION`。
- API：`POST /api/v1/extraction/graph/{graph_revision_id}/switch`
- 角色：ADMIN、EDITOR。
- 前提：两个成功历史graph且旧运行有隔离；按fixture隔离元库与源库，无真实密钥和开发库。
- 操作：切回历史graph并读默认/固定证据，随后回滚切换。
- 预期：默认graph、证据run_id和隔离同批；显式新graph不被旧隔离污染，回滚恢复二者
- 测试与断言：
  - `server/tests/test_evidence.py:310`，`test_current_switch_rollback_restores_fact_evidence`；1个精确nodeid，6处断言/异常预期。
  - `server/tests/test_evidence.py:422`，`test_trace_is_pinned_to_graph_and_quarantine_run`；1个精确nodeid，14处断言/异常预期。
- 精确nodeid：
  - `tests/test_evidence.py::test_current_switch_rollback_restores_fact_evidence`
  - `tests/test_evidence.py::test_trace_is_pinned_to_graph_and_quarantine_run`
- 源文件：`server/app/api/v1/graph.py`；`server/app/core/db.py`；`server/app/core/error_codes.py`；`server/app/core/errors.py`；`server/app/domain/evidence_service.py`；`server/app/domain/extraction_service.py`；`server/app/domain/graph_analysis_service.py`；`server/app/domain/graph_recommendation_service.py`；`server/app/domain/graph_view_service.py`；`server/app/domain/mapping_service.py`；`server/app/domain/metadata_service.py`；`server/app/domain/source_service.py`；`server/app/semantics/rdflib_rules.py`。
- 证据：`docs/acceptance-runs/2026-12-05/backend/existing-full-outcomes.jsonl`。
- 覆盖限制：仅覆盖列明测试函数与固定断言；未测量分支覆盖率，角色成功路径见各测试实际范围，真实知识资料与真实外部服务另计

### BK-F-005 · A · 来源连接表行字段与转换链

- 实现：`IMPLEMENTED`；执行：`PASS`；断言：`ASSERTION_VERIFIED`；数据：`SYNTHETIC_REGRESSION`。
- API：`GET /api/v1/extraction/evidence/trace`；`GET /api/v1/extraction/evidence/trace/entity`；`GET /api/v1/extraction/evidence/trace/entity/{iri}`
- 角色：ADMIN、EDITOR、VIEWER。
- 前提：成功运行FK、复合键和带属性关系；按fixture隔离元库与源库，无真实密钥和开发库。
- 操作：读取事实证据与逐字段转换链。
- 预期：证据API包含source_id/source_name/source_kind、table_name/row_key/columns/run_id，来源名ds1；关系字段enterprise_id、行键8001/8002及复合键精确；name/credit_code转换链逐字段对应。字段source_id存在性已断言，来源ID值全量逐事实一致性未单独量化。
- 测试与断言：
  - `server/tests/test_m3_extraction.py:479`，`test_evidence_traceability`；1个精确nodeid，9处断言/异常预期。
  - `server/tests/test_m3_extraction.py:559`，`test_evidence_records_per_attribute_transform_chain`；1个精确nodeid，8处断言/异常预期。
  - `server/tests/test_evidence.py:549`，`test_entity_evidence_api_shape_and_no_connection_secrets`；1个精确nodeid，6处断言/异常预期。
- 精确nodeid：
  - `tests/test_evidence.py::test_entity_evidence_api_shape_and_no_connection_secrets`
  - `tests/test_m3_extraction.py::test_evidence_records_per_attribute_transform_chain`
  - `tests/test_m3_extraction.py::test_evidence_traceability`
- 源文件：`server/app/api/v1/evidence.py`；`server/app/core/db.py`；`server/app/core/error_codes.py`；`server/app/core/errors.py`；`server/app/domain/evidence_service.py`；`server/app/domain/extraction_service.py`；`server/app/domain/iri_service.py`；`server/app/domain/mapping_compiler.py`；`server/app/domain/mapping_graph_service.py`；`server/app/domain/mapping_service.py`；`server/app/domain/metadata_service.py`；`server/app/domain/ontology_service.py`；`server/app/domain/run_type_statistics.py`；`server/app/domain/source_service.py`；`server/app/domain/status_service.py`；`server/app/domain/type_service.py`；`server/app/semantics/rdflib_backend.py`；`server/app/semantics/rdflib_documents.py`；`server/app/semantics/rdflib_rules.py`。
- 证据：`docs/acceptance-runs/2026-12-05/backend/existing-full-outcomes.jsonl`。
- 覆盖限制：仅覆盖列明测试函数与固定断言；未测量分支覆盖率，角色成功路径见各测试实际范围，真实知识资料与真实外部服务另计

### BK-F-006 · B · 本体冻结资源版本

- 实现：`IMPLEMENTED`；执行：`PASS`；断言：`ASSERTION_VERIFIED`；数据：`SYNTHETIC_REGRESSION`。
- API：`POST /api/v1/ontologies/{ontology_id}/publish`
- 角色：ADMIN、EDITOR。
- 前提：资源已发布，本体引用成员资源；按fixture隔离元库与源库，无真实密钥和开发库。
- 操作：发布本体再升级资源。
- 预期：本体revision=1冻结resource_versions={资源ID:1}；随后修改/重发当前资源及规则，旧revision读取仍返回旧定义与规则。
- 测试与断言：
  - `server/tests/test_m1_ontology.py:111`，`test_publish_freezes_resource_versions`；1个精确nodeid，5处断言/异常预期。
  - `server/tests/test_ontology_history.py:144`，`test_current_edits_and_republish_preserve_old_resource_and_rule`；1个精确nodeid，11处断言/异常预期。
- 精确nodeid：
  - `tests/test_m1_ontology.py::test_publish_freezes_resource_versions`
  - `tests/test_ontology_history.py::test_current_edits_and_republish_preserve_old_resource_and_rule`
- 源文件：`server/app/api/v1/ontologies.py`；`server/app/core/db.py`；`server/app/core/error_codes.py`；`server/app/core/errors.py`；`server/app/domain/iri_service.py`；`server/app/domain/ontology_export_service.py`；`server/app/domain/ontology_history_service.py`；`server/app/domain/ontology_import_service.py`；`server/app/domain/ontology_service.py`；`server/app/domain/relation_service.py`；`server/app/domain/resource_lifecycle.py`；`server/app/domain/status_service.py`；`server/app/domain/template_service.py`；`server/app/domain/type_service.py`；`server/app/semantics/backend.py`；`server/app/semantics/ontology_documents.py`；`server/app/semantics/rdflib_backend.py`；`server/app/semantics/rdflib_documents.py`。
- 证据：`docs/acceptance-runs/2026-12-05/backend/existing-full-outcomes.jsonl`。
- 覆盖限制：仅覆盖列明测试函数与固定断言；未测量分支覆盖率，角色成功路径见各测试实际范围，真实知识资料与真实外部服务另计

### BK-F-007 · B · 映射冻结本体版本

- 实现：`IMPLEMENTED`；执行：`PASS`；断言：`ASSERTION_VERIFIED`；数据：`SYNTHETIC_REGRESSION`。
- API：`GET /api/v1/mappings/revisions/{revision_id}`；`POST /api/v1/mappings/{mapping_id}/publish`
- 角色：ADMIN、EDITOR、VIEWER。
- 前提：本体已发布且映射有草稿；按fixture隔离元库与源库，无真实密钥和开发库。
- 操作：发布映射再改上游及草稿。
- 预期：onto_version固定，冻结读取不追随新草稿，草稿不作为冻结版本
- 测试与断言：
  - `server/tests/test_m2_mapping.py:135`，`test_frozen_revision_read_ignores_later_draft_and_rejects_drafts`；1个精确nodeid，4处断言/异常预期。
  - `server/tests/test_m2_mapping.py:420`，`test_publish_freezes_onto_version`；1个精确nodeid，4处断言/异常预期。
  - `server/tests/test_m3_instance_validation.py:325`，`test_historical_graph_uses_mapping_ontology_version`；1个精确nodeid，6处断言/异常预期。
- 精确nodeid：
  - `tests/test_m2_mapping.py::test_frozen_revision_read_ignores_later_draft_and_rejects_drafts`
  - `tests/test_m2_mapping.py::test_publish_freezes_onto_version`
  - `tests/test_m3_instance_validation.py::test_historical_graph_uses_mapping_ontology_version`
- 源文件：`server/app/api/v1/mappings.py`；`server/app/core/db.py`；`server/app/core/error_codes.py`；`server/app/core/errors.py`；`server/app/domain/enum_dictionary_service.py`；`server/app/domain/instance_validation_service.py`；`server/app/domain/mapping_graph_service.py`；`server/app/domain/mapping_service.py`；`server/app/domain/ontology_service.py`；`server/app/domain/ontology_snapshot.py`；`server/app/domain/status_service.py`；`server/app/domain/type_service.py`；`server/app/domain/validation_service.py`；`server/app/semantics/rdflib_backend.py`；`server/app/semantics/rdflib_documents.py`。
- 证据：`docs/acceptance-runs/2026-12-05/backend/existing-full-outcomes.jsonl`。
- 覆盖限制：仅覆盖列明测试函数与固定断言；未测量分支覆盖率，角色成功路径见各测试实际范围，真实知识资料与真实外部服务另计

### BK-F-008 · E · 同端点两条关联业务记录

- 实现：`IMPLEMENTED`；执行：`PASS`；断言：`ASSERTION_VERIFIED`；数据：`SYNTHETIC_REGRESSION`。
- API：`POST /api/v1/extraction/runs`
- 角色：ADMIN、EDITOR。
- 前提：participation 101/102为同公司员工对、角色不同；按fixture隔离元库与源库，无真实密钥和开发库。
- 操作：ASSOCIATIVE抽取并读graph与证据。
- 预期：两条事实与边保留不同id，role分别reviewer/author，证据行键101/102
- 测试与断言：
  - `server/tests/test_acceptance_contracts.py:259`，`test_same_endpoints_keep_two_associative_business_records`；1个精确nodeid，8处断言/异常预期。
- 精确nodeid：
  - `tests/test_acceptance_contracts.py::test_same_endpoints_keep_two_associative_business_records`
- 源文件：`server/app/api/v1/extraction.py`；`server/app/core/db.py`；`server/app/domain/account_service.py`；`server/app/domain/extraction_service.py`；`server/app/domain/extraction_task_service.py`；`server/app/domain/graph_view_service.py`；`server/app/domain/mapping_service.py`；`server/app/domain/metadata_service.py`；`server/app/domain/run_export_service.py`；`server/app/domain/run_type_statistics.py`；`server/app/domain/source_service.py`；`server/app/semantics/rdflib_rules.py`；`server/app/semantics/rules.py`。
- 证据：`docs/acceptance-runs/2026-12-05/backend/snapshot-contracts-outcomes.jsonl`。
- 覆盖限制：仅覆盖列明测试函数与固定断言；未测量分支覆盖率，角色成功路径见各测试实际范围，真实知识资料与真实外部服务另计

### BK-F-009 · B · 四态与A08未执行

- 实现：`IMPLEMENTED`；执行：`PASS`；断言：`ASSERTION_VERIFIED`；数据：`SYNTHETIC_REGRESSION`。
- API：`GET /api/v1/validation/reports/{report_id}/results`；`POST /api/v1/validation/ontologies/{ontology_id}`
- 角色：ADMIN、EDITOR、VIEWER。
- 前提：分别缺推理器和有本地语义引擎；按fixture隔离元库与源库，无真实密钥和开发库。
- 操作：执行校验读取报告。
- 预期：未接入推理器时A08=NOT_RUN且不为PASS；四态值互异；本地rdflib发现Disjoint classes冲突时A08=VIOLATION并附错误。
- 测试与断言：
  - `server/tests/test_ontology_validation.py:109`，`test_a08_not_run_never_pass`；1个精确nodeid，2处断言/异常预期。
  - `server/tests/test_ontology_validation.py:150`，`test_a08_runs_real_consistency_check`；1个精确nodeid，3处断言/异常预期。
  - `server/tests/test_ontology_validation.py:254`，`test_four_states_distinct_in_report`；1个精确nodeid，1处断言/异常预期。
- 精确nodeid：
  - `tests/test_ontology_validation.py::test_a08_not_run_never_pass`
  - `tests/test_ontology_validation.py::test_a08_runs_real_consistency_check`
  - `tests/test_ontology_validation.py::test_four_states_distinct_in_report`
- 源文件：`server/app/api/v1/validation.py`；`server/app/core/db.py`；`server/app/core/error_codes.py`；`server/app/core/errors.py`；`server/app/domain/instance_validation_service.py`；`server/app/domain/iri_service.py`；`server/app/domain/ontology_service.py`；`server/app/domain/status_service.py`；`server/app/domain/type_service.py`；`server/app/domain/validation_service.py`；`server/app/semantics/backend.py`；`server/app/semantics/ontology_documents.py`；`server/app/semantics/rdflib_backend.py`；`server/app/semantics/rdflib_documents.py`；`server/app/semantics/validation_rdf.py`。
- 证据：`docs/acceptance-runs/2026-12-05/backend/existing-full-outcomes.jsonl`。
- 覆盖限制：仅覆盖列明测试函数与固定断言；未测量分支覆盖率，角色成功路径见各测试实际范围，真实知识资料与真实外部服务另计

### BK-F-010 · D · 权限直访拒绝矩阵与例外边界

- 实现：`IMPLEMENTED`；执行：`PASS`；断言：`ASSERTION_VERIFIED`；数据：`SYNTHETIC_REGRESSION`。
- API：全部应拒绝端点，逐METHOD/PATH见JSON的本场景api_entry与API附表。
- 角色：ANONYMOUS、VIEWER、EDITOR。
- 前提：匿名、VIEWER、EDITOR请求及按例独立账号/元库；按实际Depends与只读POST规则选择应拒绝集合。
- 操作：向全部选定应拒绝操作发送直访请求，逐例断言401/403；自助和只读例外成功另见对应场景。
- 预期：匿名401，VIEWER普通写403，系统仅ADMIN；不把空body422当业务通过，自助和只读POST不纳入禁止集
- 测试与断言：
  - `server/tests/test_acceptance_contracts.py:154`，`test_every_protected_operation_rejects_direct_access`；334个精确nodeid，3处断言/异常预期。
- 精确nodeid：
  - 本场景334个参数化nodeid逐项保存在JSON `test_nodeids` / `test_results`；首项：`tests/test_acceptance_contracts.py::test_every_protected_operation_rejects_direct_access[ANONYMOUS-DELETE-/api/v1/ai/model-configs/{config_id}]`。
- 源文件：`server/app/api/v1/accounts.py`；`server/app/api/v1/ai.py`；`server/app/api/v1/ai_model_configs.py`；`server/app/api/v1/asset_audit.py`；`server/app/api/v1/auth.py`；`server/app/api/v1/clauses.py`；`server/app/api/v1/dashboard.py`；`server/app/api/v1/datasources.py`；`server/app/api/v1/domains.py`；`server/app/api/v1/enum_dictionaries.py`；`server/app/api/v1/evidence.py`；`server/app/api/v1/extraction.py`；`server/app/api/v1/governance.py`；`server/app/api/v1/graph.py`；`server/app/api/v1/graph_templates.py`；`server/app/api/v1/knowledge.py`；`server/app/api/v1/knowledge_retrieval.py`；`server/app/api/v1/mapping_preview.py`；`server/app/api/v1/mappings.py`；`server/app/api/v1/metadata.py`；`server/app/api/v1/namespaces.py`；`server/app/api/v1/ontologies.py`；`server/app/api/v1/ontology_history.py`；`server/app/api/v1/ontology_modeling.py`；`server/app/api/v1/ontology_restore.py`；`server/app/api/v1/preview.py`；`server/app/api/v1/relations.py`；`server/app/api/v1/templates.py`；`server/app/api/v1/types.py`；`server/app/api/v1/validation.py`；`server/app/core/ai_client.py`；`server/app/core/config.py`；`server/app/core/db.py`；`server/app/core/error_codes.py`；`server/app/core/errors.py`；`server/app/core/iri.py`；`server/app/core/knowledge_ai.py`；`server/app/domain/account_service.py`；`server/app/domain/ai_model_service.py`；`server/app/domain/ai_suggestion_service.py`；`server/app/domain/asset_audit_service.py`；`server/app/domain/core_check_service.py`；`server/app/domain/domain_service.py`；`server/app/domain/evidence_service.py`；`server/app/domain/extraction_service.py`；`server/app/domain/extraction_task_service.py`；`server/app/domain/graph_analysis_service.py`；`server/app/domain/graph_recommendation_service.py`；`server/app/domain/graph_template_service.py`；`server/app/domain/graph_view_service.py`；`server/app/domain/instance_validation_service.py`；`server/app/domain/iri_service.py`；`server/app/domain/knowledge_answering.py`；`server/app/domain/knowledge_embedding.py`；`server/app/domain/knowledge_parser.py`；`server/app/domain/knowledge_retrieval.py`；`server/app/domain/knowledge_service.py`；`server/app/domain/mapping_compiler.py`；`server/app/domain/mapping_graph_service.py`；`server/app/domain/mapping_service.py`；`server/app/domain/metadata_service.py`；`server/app/domain/ontology_export_service.py`；`server/app/domain/ontology_history_service.py`；`server/app/domain/ontology_import_service.py`；`server/app/domain/ontology_modeling_apply.py`；`server/app/domain/ontology_modeling_context.py`；`server/app/domain/ontology_modeling_prompts.py`；`server/app/domain/ontology_restore_service.py`；`server/app/domain/ontology_service.py`；`server/app/domain/preview_service.py`；`server/app/domain/relation_service.py`；`server/app/domain/resource_lifecycle.py`；`server/app/domain/run_export_service.py`；`server/app/domain/run_type_statistics.py`；`server/app/domain/source_service.py`；`server/app/domain/status_service.py`；`server/app/domain/template_service.py`；`server/app/domain/type_service.py`；`server/app/domain/usages_service.py`；`server/app/domain/validation_service.py`；`server/app/semantics/backend.py`；`server/app/semantics/modeling.py`；`server/app/semantics/ontology_documents.py`；`server/app/semantics/rdflib_rules.py`；`server/app/semantics/rules.py`；`server/app/semantics/validation_rdf.py`。
- 证据：`docs/acceptance-runs/2026-12-05/backend/snapshot-contracts-outcomes.jsonl`。
- 覆盖限制：334个实际应拒绝请求；不把空body→422当权限失败；自助auth/me、logout、users/me以及VIEWER只读POST被排除在普通写禁止集，正向成功另见D组既有测试。

### BK-F-011 · C · 文档格式索引检索原文证据

- 实现：`IMPLEMENTED`；执行：`PASS`；断言：`ASSERTION_VERIFIED`；数据：`SYNTHETIC_REGRESSION`。
- API：`GET /api/v1/knowledge-bases/{kb_id}/documents/{document_id}/original`；`GET /api/v1/knowledge-bases/{kb_id}/evidence/{chunk_id}`；`POST /api/v1/knowledge-bases/{kb_id}/documents`；`POST /api/v1/knowledge-bases/{kb_id}/search`
- 角色：ADMIN、EDITOR、VIEWER。
- 前提：TXT/Markdown/CSV合成字节，无模型默认；按fixture隔离元库与源库，无真实密钥和开发库。
- 操作：上传、执行任务、关键词检索与原文；另上传PDF/Word/PNG。
- 预期：TXT/Markdown/CSV上传、实际解析与索引后关键词命中，hit.chunk_id对应原文offset截取精确；PDF/Word/PNG返回400且不建文档或任务
- 测试与断言：
  - `server/tests/test_acceptance_contracts.py:179`，`test_supported_formats_reach_keyword_evidence_without_models`；3个精确nodeid，10处断言/异常预期。
  - `server/tests/test_acceptance_contracts.py:228`，`test_unsupported_formats_do_not_create_documents_or_tasks`；3个精确nodeid，5处断言/异常预期。
- 精确nodeid：
  - `tests/test_acceptance_contracts.py::test_supported_formats_reach_keyword_evidence_without_models[CSV]`
  - `tests/test_acceptance_contracts.py::test_supported_formats_reach_keyword_evidence_without_models[Markdown]`
  - `tests/test_acceptance_contracts.py::test_supported_formats_reach_keyword_evidence_without_models[TXT]`
  - `tests/test_acceptance_contracts.py::test_unsupported_formats_do_not_create_documents_or_tasks[notes.docx]`
  - `tests/test_acceptance_contracts.py::test_unsupported_formats_do_not_create_documents_or_tasks[notes.pdf]`
  - `tests/test_acceptance_contracts.py::test_unsupported_formats_do_not_create_documents_or_tasks[notes.png]`
- 源文件：`server/app/api/v1/knowledge.py`；`server/app/api/v1/knowledge_retrieval.py`；`server/app/core/db.py`；`server/app/core/error_codes.py`；`server/app/core/errors.py`；`server/app/core/knowledge_ai.py`；`server/app/domain/account_service.py`；`server/app/domain/ai_model_service.py`；`server/app/domain/extraction_service.py`；`server/app/domain/graph_view_service.py`；`server/app/domain/knowledge_answering.py`；`server/app/domain/knowledge_embedding.py`；`server/app/domain/knowledge_parser.py`；`server/app/domain/knowledge_retrieval.py`；`server/app/domain/knowledge_service.py`；`server/app/domain/mapping_service.py`；`server/app/domain/metadata_service.py`；`server/app/domain/source_service.py`；`server/app/semantics/rdflib_rules.py`。
- 证据：`docs/acceptance-runs/2026-12-05/backend/snapshot-contracts-outcomes.jsonl`。
- 覆盖限制：仅覆盖列明测试函数与固定断言；未测量分支覆盖率，角色成功路径见各测试实际范围，真实知识资料与真实外部服务另计

### BK-F-012 · C · 未配置模型拒绝调用

- 实现：`IMPLEMENTED`；执行：`PASS`；断言：`ASSERTION_VERIFIED`；数据：`SYNTHETIC_MODEL_PROTOCOL`。
- API：`GET /api/v1/knowledge-bases/capabilities`；`POST /api/v1/knowledge-bases/{kb_id}/answer`；`POST /api/v1/knowledge-bases/{kb_id}/search`
- 角色：ADMIN、EDITOR、VIEWER。
- 前提：旧ENV貌似可用，但DB未选默认模型；按fixture隔离元库与源库，无真实密钥和开发库。
- 操作：读取能力并语义检索。
- 预期：能力为未配置，KG.LLM_NOT_CONFIGURED且不得网络调用；真实效果另列BLOCKED
- 测试与断言：
  - `server/tests/test_ai_model_runtime.py:55`，`test_env_and_unselected_models_never_enable_runtime`；2个精确nodeid，10处断言/异常预期。
- 精确nodeid：
  - `tests/test_ai_model_runtime.py::test_env_and_unselected_models_never_enable_runtime[False]`
  - `tests/test_ai_model_runtime.py::test_env_and_unselected_models_never_enable_runtime[True]`
- 源文件：`server/app/api/v1/knowledge_retrieval.py`；`server/app/core/config.py`；`server/app/core/db.py`；`server/app/core/error_codes.py`；`server/app/core/errors.py`；`server/app/core/knowledge_ai.py`；`server/app/domain/ai_model_service.py`；`server/app/domain/knowledge_answering.py`；`server/app/domain/knowledge_embedding.py`；`server/app/domain/knowledge_parser.py`；`server/app/domain/knowledge_retrieval.py`；`server/app/domain/knowledge_service.py`。
- 证据：`docs/acceptance-runs/2026-12-05/backend/snapshot-knowledge-outcomes.jsonl`。
- 覆盖限制：仅覆盖列明测试函数与固定断言；未测量分支覆盖率，角色成功路径见各测试实际范围，真实知识资料与真实外部服务另计

### BK-F-013 · A · 命名空间与IRI词法

- 实现：`IMPLEMENTED`；执行：`PASS`；断言：`ASSERTION_VERIFIED`；数据：`SYNTHETIC_REGRESSION`。
- API：`GET /api/v1/namespaces/iri/build`；`GET /api/v1/namespaces/iri/validate`
- 角色：ADMIN、EDITOR、VIEWER。
- 前提：虚构namespace与合法/非法name；按fixture隔离元库与源库，无真实密钥和开发库。
- 操作：构建和验证IRI。
- 预期：合法IRI为namespace+name，非法词法明确拒绝不静默修复
- 测试与断言：
  - `server/tests/test_iri.py:14`，`test_iri_is_namespace_plus_name`；1个精确nodeid，1处断言/异常预期。
  - `server/tests/test_iri.py:44`，`test_invalid_input_raises_instead_of_silent_fix`；1个精确nodeid，2处断言/异常预期。
- 精确nodeid：
  - `tests/test_iri.py::test_invalid_input_raises_instead_of_silent_fix`
  - `tests/test_iri.py::test_iri_is_namespace_plus_name`
- 源文件：`server/app/api/v1/namespaces.py`；`server/app/core/db.py`；`server/app/core/iri.py`；`server/app/domain/iri_service.py`。
- 证据：`docs/acceptance-runs/2026-12-05/backend/existing-full-outcomes.jsonl`。
- 覆盖限制：仅覆盖列明测试函数与固定断言；未测量分支覆盖率，角色成功路径见各测试实际范围，真实知识资料与真实外部服务另计

### BK-F-014 · A · 实体发布冻结及改名限制

- 实现：`IMPLEMENTED`；执行：`PASS`；断言：`ASSERTION_VERIFIED`；数据：`SYNTHETIC_REGRESSION`。
- API：`PATCH /api/v1/entity-types/{type_id}/rename`；`POST /api/v1/entity-types/{type_id}/publish`
- 角色：ADMIN、EDITOR。
- 前提：实体草稿含属性；按fixture隔离元库与源库，无真实密钥和开发库。
- 操作：发布后直接改名。
- 预期：生成冻结ResourceRevision，已发布直接改名拒绝
- 测试与断言：
  - `server/tests/test_entity_types.py:185`，`test_publish_freezes_revision`；1个精确nodeid，3处断言/异常预期。
  - `server/tests/test_entity_types.py:267`，`test_rename_rejected_for_published_resource`；1个精确nodeid，4处断言/异常预期。
- 精确nodeid：
  - `tests/test_entity_types.py::test_publish_freezes_revision`
  - `tests/test_entity_types.py::test_rename_rejected_for_published_resource`
- 源文件：`server/app/api/v1/types.py`；`server/app/core/db.py`；`server/app/core/error_codes.py`；`server/app/core/errors.py`；`server/app/domain/iri_service.py`；`server/app/domain/resource_lifecycle.py`；`server/app/domain/rule_service.py`；`server/app/domain/status_service.py`；`server/app/domain/type_service.py`；`server/app/semantics/rdflib_rules.py`。
- 证据：`docs/acceptance-runs/2026-12-05/backend/existing-full-outcomes.jsonl`。
- 覆盖限制：仅覆盖列明测试函数与固定断言；未测量分支覆盖率，角色成功路径见各测试实际范围，真实知识资料与真实外部服务另计

### BK-F-015 · B · 编辑CAS并发单一胜者

- 实现：`IMPLEMENTED`；执行：`PASS`；断言：`ASSERTION_VERIFIED`；数据：`SYNTHETIC_REGRESSION`。
- API：`PUT /api/v1/entity-types/{type_id}`
- 角色：ADMIN、EDITOR。
- 前提：两个客户端同编辑令牌/缓存对象；按fixture隔离元库与源库，无真实密钥和开发库。
- 操作：竞争保存。
- 预期：只有一位成功，另一位409，缓存ORM不绕过DB条件更新
- 测试与断言：
  - `server/tests/test_edit_revision.py:196`，`test_two_clients_with_same_token_have_one_winner`；3个精确nodeid，7处断言/异常预期。
  - `server/tests/test_edit_revision.py:234`，`test_cached_orm_state_cannot_bypass_database_cas`；3个精确nodeid，4处断言/异常预期。
- 精确nodeid：
  - `tests/test_edit_revision.py::test_cached_orm_state_cannot_bypass_database_cas[domains]`
  - `tests/test_edit_revision.py::test_cached_orm_state_cannot_bypass_database_cas[mappings]`
  - `tests/test_edit_revision.py::test_cached_orm_state_cannot_bypass_database_cas[ontologies]`
  - `tests/test_edit_revision.py::test_two_clients_with_same_token_have_one_winner[domains]`
  - `tests/test_edit_revision.py::test_two_clients_with_same_token_have_one_winner[mappings]`
  - `tests/test_edit_revision.py::test_two_clients_with_same_token_have_one_winner[ontologies]`
- 源文件：`server/app/api/v1/types.py`；`server/app/core/db.py`；`server/app/core/error_codes.py`；`server/app/core/errors.py`；`server/app/domain/domain_service.py`；`server/app/domain/iri_service.py`；`server/app/domain/mapping_service.py`；`server/app/domain/ontology_service.py`；`server/app/domain/resource_lifecycle.py`；`server/app/domain/status_service.py`；`server/app/domain/type_service.py`；`server/app/semantics/rdflib_backend.py`；`server/app/semantics/rdflib_documents.py`。
- 证据：`docs/acceptance-runs/2026-12-05/backend/existing-full-outcomes.jsonl`。
- 覆盖限制：仅覆盖列明测试函数与固定断言；未测量分支覆盖率，角色成功路径见各测试实际范围，真实知识资料与真实外部服务另计

### BK-F-016 · A · 类型继承与循环保护

- 实现：`IMPLEMENTED`；执行：`PASS`；断言：`ASSERTION_VERIFIED`；数据：`SYNTHETIC_REGRESSION`。
- API：`POST /api/v1/entity-types`；`PUT /api/v1/entity-types/{type_id}`
- 角色：ADMIN、EDITOR。
- 前提：父子类型存在；按fixture隔离元库与源库，无真实密钥和开发库。
- 操作：设置合法父类，再设直接/间接循环。
- 预期：合法继承保持，直接与间接循环被拒绝
- 测试与断言：
  - `server/tests/test_entity_types.py:111`，`test_type_hierarchy`；1个精确nodeid，1处断言/异常预期。
  - `server/tests/test_entity_types.py:124`，`test_type_hierarchy_rejects_direct_cycle`；1个精确nodeid，4处断言/异常预期。
  - `server/tests/test_entity_types.py:141`，`test_type_hierarchy_rejects_indirect_cycle`；1个精确nodeid，3处断言/异常预期。
- 精确nodeid：
  - `tests/test_entity_types.py::test_type_hierarchy`
  - `tests/test_entity_types.py::test_type_hierarchy_rejects_direct_cycle`
  - `tests/test_entity_types.py::test_type_hierarchy_rejects_indirect_cycle`
- 源文件：`server/app/api/v1/types.py`；`server/app/core/db.py`；`server/app/core/error_codes.py`；`server/app/core/errors.py`；`server/app/domain/iri_service.py`；`server/app/domain/resource_lifecycle.py`；`server/app/domain/rule_service.py`；`server/app/domain/status_service.py`；`server/app/domain/type_service.py`；`server/app/semantics/rdflib_rules.py`。
- 证据：`docs/acceptance-runs/2026-12-05/backend/existing-full-outcomes.jsonl`。
- 覆盖限制：仅覆盖列明测试函数与固定断言；未测量分支覆盖率，角色成功路径见各测试实际范围，真实知识资料与真实外部服务另计

### BK-F-017 · A · 带属性关系与不同业务关系

- 实现：`IMPLEMENTED`；执行：`PASS`；断言：`ASSERTION_VERIFIED`；数据：`SYNTHETIC_REGRESSION`。
- API：`POST /api/v1/relations`
- 角色：ADMIN、EDITOR。
- 前提：相同实体对及两类业务关系；按fixture隔离元库与源库，无真实密钥和开发库。
- 操作：创建带属性关系及另一业务关系。
- 预期：产生关联资产，同一对实体的不同关系分别保存
- 测试与断言：
  - `server/tests/test_m1_relation.py:212`，`test_enable_attributes_generates_assoc_resource`；1个精确nodeid，7处断言/异常预期。
  - `server/tests/test_m1_relation.py:263`，`test_two_relations_same_entity_pair_both_saved`；1个精确nodeid，6处断言/异常预期。
- 精确nodeid：
  - `tests/test_m1_relation.py::test_enable_attributes_generates_assoc_resource`
  - `tests/test_m1_relation.py::test_two_relations_same_entity_pair_both_saved`
- 源文件：`server/app/api/v1/relations.py`；`server/app/core/db.py`；`server/app/core/error_codes.py`；`server/app/core/errors.py`；`server/app/domain/domain_service.py`；`server/app/domain/iri_service.py`；`server/app/domain/relation_service.py`；`server/app/domain/resource_lifecycle.py`；`server/app/domain/status_service.py`；`server/app/domain/type_service.py`；`server/app/domain/usages_service.py`。
- 证据：`docs/acceptance-runs/2026-12-05/backend/existing-full-outcomes.jsonl`。
- 覆盖限制：仅覆盖列明测试函数与固定断言；未测量分支覆盖率，角色成功路径见各测试实际范围，真实知识资料与真实外部服务另计

### BK-F-018 · A · 关系OWL组合及端点边界

- 实现：`IMPLEMENTED`；执行：`PASS`；断言：`ASSERTION_VERIFIED`；数据：`SYNTHETIC_REGRESSION`。
- API：`POST /api/v1/relations`；`PUT /api/v1/relations/{relation_id}`
- 角色：ADMIN、EDITOR。
- 前提：合法实体端点及不支持OWL组合；按fixture隔离元库与源库，无真实密钥和开发库。
- 操作：创建跨域关系与非法端点/组合。
- 预期：跨域合法端点可用，非实体端点和不支持组合拒绝
- 测试与断言：
  - `server/tests/test_m1_relation.py:105`，`test_relation_cross_domain_endpoint`；1个精确nodeid，4处断言/异常预期。
  - `server/tests/test_m1_relation.py:187`，`test_create_relation_rejects_unsupported_owl_combination`；1个精确nodeid，3处断言/异常预期。
  - `server/tests/test_m1_relation.py:460`，`test_endpoint_must_be_entity_type`；1个精确nodeid，2处断言/异常预期。
- 精确nodeid：
  - `tests/test_m1_relation.py::test_create_relation_rejects_unsupported_owl_combination`
  - `tests/test_m1_relation.py::test_endpoint_must_be_entity_type`
  - `tests/test_m1_relation.py::test_relation_cross_domain_endpoint`
- 源文件：`server/app/api/v1/relations.py`；`server/app/core/db.py`；`server/app/core/error_codes.py`；`server/app/core/errors.py`；`server/app/domain/domain_service.py`；`server/app/domain/iri_service.py`；`server/app/domain/relation_service.py`；`server/app/domain/resource_lifecycle.py`；`server/app/domain/status_service.py`；`server/app/domain/type_service.py`；`server/app/domain/usages_service.py`。
- 证据：`docs/acceptance-runs/2026-12-05/backend/existing-full-outcomes.jsonl`。
- 覆盖限制：仅覆盖列明测试函数与固定断言；未测量分支覆盖率，角色成功路径见各测试实际范围，真实知识资料与真实外部服务另计

### BK-F-019 · B · 布局不产生语义版本

- 实现：`IMPLEMENTED`；执行：`PASS`；断言：`ASSERTION_VERIFIED`；数据：`SYNTHETIC_REGRESSION`。
- API：`PUT /api/v1/ontologies/{ontology_id}/canvas`
- 角色：ADMIN、EDITOR。
- 前提：有草稿布局与发布revision；按fixture隔离元库与源库，无真实密钥和开发库。
- 操作：更新canvas_layout。
- 预期：布局变化而语义revision不变
- 测试与断言：
  - `server/tests/test_m1_ontology.py:147`，`test_canvas_layout_no_semantic_version`；1个精确nodeid，3处断言/异常预期。
- 精确nodeid：
  - `tests/test_m1_ontology.py::test_canvas_layout_no_semantic_version`
- 源文件：`server/app/api/v1/ontologies.py`；`server/app/core/db.py`；`server/app/core/error_codes.py`；`server/app/core/errors.py`；`server/app/domain/iri_service.py`；`server/app/domain/ontology_export_service.py`；`server/app/domain/ontology_import_service.py`；`server/app/domain/ontology_service.py`；`server/app/domain/status_service.py`；`server/app/domain/template_service.py`；`server/app/domain/type_service.py`；`server/app/semantics/backend.py`；`server/app/semantics/ontology_documents.py`；`server/app/semantics/rdflib_backend.py`；`server/app/semantics/rdflib_documents.py`。
- 证据：`docs/acceptance-runs/2026-12-05/backend/existing-full-outcomes.jsonl`。
- 覆盖限制：仅覆盖列明测试函数与固定断言；未测量分支覆盖率，角色成功路径见各测试实际范围，真实知识资料与真实外部服务另计

### BK-F-020 · A · 域冻结装配及ID碰撞

- 实现：`IMPLEMENTED`；执行：`PASS`；断言：`ASSERTION_VERIFIED`；数据：`SYNTHETIC_REGRESSION`。
- API：`POST /api/v1/ontologies/{ontology_id}/domain-members`
- 角色：ADMIN、EDITOR。
- 前提：已发布域历史成员版本与数字ID碰撞；按fixture隔离元库与源库，无真实密钥和开发库。
- 操作：装配指定域版本两次。
- 预期：固定历史成员，不把域ID当资源ID，无重复装配
- 测试与断言：
  - `server/tests/test_ontology_domain_assembly.py:174`，`test_published_pins_and_domain_id_collision`；1个精确nodeid，8处断言/异常预期。
  - `server/tests/test_ontology_domain_assembly.py:197`，`test_old_revision_and_idempotent_assembly`；1个精确nodeid，9处断言/异常预期。
- 精确nodeid：
  - `tests/test_ontology_domain_assembly.py::test_old_revision_and_idempotent_assembly`
  - `tests/test_ontology_domain_assembly.py::test_published_pins_and_domain_id_collision`
- 源文件：`server/app/api/v1/ontologies.py`；`server/app/core/db.py`；`server/app/core/error_codes.py`；`server/app/core/errors.py`；`server/app/domain/account_service.py`；`server/app/domain/domain_service.py`；`server/app/domain/iri_service.py`；`server/app/domain/ontology_export_service.py`；`server/app/domain/ontology_import_service.py`；`server/app/domain/ontology_service.py`；`server/app/domain/resource_lifecycle.py`；`server/app/domain/status_service.py`；`server/app/domain/template_service.py`；`server/app/domain/type_service.py`；`server/app/semantics/backend.py`；`server/app/semantics/ontology_documents.py`。
- 证据：`docs/acceptance-runs/2026-12-05/backend/existing-full-outcomes.jsonl`。
- 覆盖限制：仅覆盖列明测试函数与固定断言；未测量分支覆盖率，角色成功路径见各测试实际范围，真实知识资料与真实外部服务另计

### BK-F-021 · B · 域发布令牌及兼容入口

- 实现：`IMPLEMENTED`；执行：`PASS`；断言：`ASSERTION_VERIFIED`；数据：`SYNTHETIC_REGRESSION`。
- API：`POST /api/v1/domains/{domain_id}/publications`；`POST /api/v1/domains/{domain_id}/publish`
- 角色：ADMIN、EDITOR。
- 前提：可发布业务域与编辑令牌；按fixture隔离元库与源库，无真实密钥和开发库。
- 操作：新入口缺失/过期令牌及旧入口调用。
- 预期：新入口必填，过期拒绝且无新发布；旧路径兼容保持
- 测试与断言：
  - `server/tests/test_domain_publish_contract.py:231`，`test_publications_rejects_missing_or_invalid_token_without_business_writes`；6个精确nodeid，3处断言/异常预期。
  - `server/tests/test_domain_publish_contract.py:258`，`test_publish_rejects_token_made_stale_by_committed_edit`；2个精确nodeid，8处断言/异常预期。
  - `server/tests/test_domain_publish_contract.py:310`，`test_repeated_and_cross_entry_publish_preserves_business_contract`；10个精确nodeid，10处断言/异常预期。
- 精确nodeid：
  - `tests/test_domain_publish_contract.py::test_publications_rejects_missing_or_invalid_token_without_business_writes[boolean]`
  - `tests/test_domain_publish_contract.py::test_publications_rejects_missing_or_invalid_token_without_business_writes[empty]`
  - `tests/test_domain_publish_contract.py::test_publications_rejects_missing_or_invalid_token_without_business_writes[fraction]`
  - `tests/test_domain_publish_contract.py::test_publications_rejects_missing_or_invalid_token_without_business_writes[missing]`
  - `tests/test_domain_publish_contract.py::test_publications_rejects_missing_or_invalid_token_without_business_writes[negative]`
  - `tests/test_domain_publish_contract.py::test_publications_rejects_missing_or_invalid_token_without_business_writes[text]`
  - `tests/test_domain_publish_contract.py::test_publish_rejects_token_made_stale_by_committed_edit[publications]`
  - `tests/test_domain_publish_contract.py::test_publish_rejects_token_made_stale_by_committed_edit[publish]`
  - `tests/test_domain_publish_contract.py::test_repeated_and_cross_entry_publish_preserves_business_contract[publications-current-publications]`
  - `tests/test_domain_publish_contract.py::test_repeated_and_cross_entry_publish_preserves_business_contract[publications-current-publish]`
  - `tests/test_domain_publish_contract.py::test_repeated_and_cross_entry_publish_preserves_business_contract[publications-stale-publications]`
  - `tests/test_domain_publish_contract.py::test_repeated_and_cross_entry_publish_preserves_business_contract[publications-stale-publish]`
  - `tests/test_domain_publish_contract.py::test_repeated_and_cross_entry_publish_preserves_business_contract[publish-current-publications]`
  - `tests/test_domain_publish_contract.py::test_repeated_and_cross_entry_publish_preserves_business_contract[publish-current-publish]`
  - `tests/test_domain_publish_contract.py::test_repeated_and_cross_entry_publish_preserves_business_contract[publish-omitted-publications]`
  - `tests/test_domain_publish_contract.py::test_repeated_and_cross_entry_publish_preserves_business_contract[publish-omitted-publish]`
  - `tests/test_domain_publish_contract.py::test_repeated_and_cross_entry_publish_preserves_business_contract[publish-stale-publications]`
  - `tests/test_domain_publish_contract.py::test_repeated_and_cross_entry_publish_preserves_business_contract[publish-stale-publish]`
- 源文件：`server/app/api/v1/domains.py`；`server/app/core/db.py`；`server/app/domain/domain_service.py`；`server/app/domain/iri_service.py`；`server/app/domain/resource_lifecycle.py`；`server/app/domain/status_service.py`；`server/app/domain/type_service.py`。
- 证据：`docs/acceptance-runs/2026-12-05/backend/existing-full-outcomes.jsonl`。
- 覆盖限制：仅覆盖列明测试函数与固定断言；未测量分支覆盖率，角色成功路径见各测试实际范围，真实知识资料与真实外部服务另计

### BK-F-022 · B · 历史内容不读当前成员

- 实现：`IMPLEMENTED`；执行：`PASS`；断言：`ASSERTION_VERIFIED`；数据：`SYNTHETIC_REGRESSION`。
- API：`GET /api/v1/ontologies/{ontology_id}/revisions/{revision}/contents`
- 角色：ADMIN、EDITOR、VIEWER。
- 前提：历史本体资源/规则快照；按fixture隔离元库与源库，无真实密钥和开发库。
- 操作：改当前资产再读旧版本。
- 预期：旧定义、规则和成员集合不受当前改版影响
- 测试与断言：
  - `server/tests/test_ontology_history.py:144`，`test_current_edits_and_republish_preserve_old_resource_and_rule`；1个精确nodeid，11处断言/异常预期。
  - `server/tests/test_ontology_history.py:266`，`test_membership_comes_only_from_requested_frozen_revision`；1个精确nodeid，7处断言/异常预期。
- 精确nodeid：
  - `tests/test_ontology_history.py::test_current_edits_and_republish_preserve_old_resource_and_rule`
  - `tests/test_ontology_history.py::test_membership_comes_only_from_requested_frozen_revision`
- 源文件：`server/app/api/v1/ontology_history.py`；`server/app/core/db.py`；`server/app/core/error_codes.py`；`server/app/core/errors.py`；`server/app/domain/iri_service.py`；`server/app/domain/ontology_history_service.py`；`server/app/domain/ontology_service.py`；`server/app/domain/relation_service.py`；`server/app/domain/resource_lifecycle.py`；`server/app/domain/status_service.py`；`server/app/domain/type_service.py`；`server/app/semantics/rdflib_backend.py`；`server/app/semantics/rdflib_documents.py`。
- 证据：`docs/acceptance-runs/2026-12-05/backend/existing-full-outcomes.jsonl`。
- 覆盖限制：仅覆盖列明测试函数与固定断言；未测量分支覆盖率，角色成功路径见各测试实际范围，真实知识资料与真实外部服务另计

### BK-F-023 · B · 缺冻结快照不回退

- 实现：`IMPLEMENTED`；执行：`PASS`；断言：`ASSERTION_VERIFIED`；数据：`SYNTHETIC_REGRESSION`。
- API：`GET /api/v1/ontologies/{ontology_id}/revisions/{revision}/resources/{resource_id}`；`GET /api/v1/ontologies/{ontology_id}/revisions/{revision}/rules/{rule_id}`
- 角色：ADMIN、EDITOR、VIEWER。
- 前提：缺失或错配固定资源/规则快照；按fixture隔离元库与源库，无真实密钥和开发库。
- 操作：请求历史明细。
- 预期：明确不可用，不用当前内容伪装历史
- 测试与断言：
  - `server/tests/test_ontology_history.py:329`，`test_missing_pinned_resource_history_does_not_fall_back`；1个精确nodeid，3处断言/异常预期。
  - `server/tests/test_ontology_history.py:361`，`test_mismatched_rule_snapshot_does_not_masquerade_as_pinned_version`；1个精确nodeid，3处断言/异常预期。
- 精确nodeid：
  - `tests/test_ontology_history.py::test_mismatched_rule_snapshot_does_not_masquerade_as_pinned_version`
  - `tests/test_ontology_history.py::test_missing_pinned_resource_history_does_not_fall_back`
- 源文件：`server/app/api/v1/ontology_history.py`；`server/app/core/db.py`；`server/app/core/error_codes.py`；`server/app/core/errors.py`；`server/app/domain/iri_service.py`；`server/app/domain/ontology_history_service.py`；`server/app/domain/ontology_service.py`；`server/app/domain/relation_service.py`；`server/app/domain/resource_lifecycle.py`；`server/app/domain/status_service.py`；`server/app/domain/type_service.py`；`server/app/semantics/rdflib_backend.py`；`server/app/semantics/rdflib_documents.py`。
- 证据：`docs/acceptance-runs/2026-12-05/backend/existing-full-outcomes.jsonl`。
- 覆盖限制：仅覆盖列明测试函数与固定断言；未测量分支覆盖率，角色成功路径见各测试实际范围，真实知识资料与真实外部服务另计

### BK-F-024 · A · Turtle/JSON-LD冻结导出

- 实现：`IMPLEMENTED`；执行：`PASS`；断言：`ASSERTION_VERIFIED`；数据：`SYNTHETIC_REGRESSION`。
- API：`GET /api/v1/ontologies/{ontology_id}/export`
- 角色：ADMIN、EDITOR、VIEWER。
- 前提：本体有冻结资源及语义；按fixture隔离元库与源库，无真实密钥和开发库。
- 操作：两格式导出，再改上游并读历史导出。
- 预期：往返语义保持，历史导出保持冻结内容
- 测试与断言：
  - `server/tests/test_ontology_export.py:154`，`test_formats_roundtrip_and_preserve_semantics`；1个精确nodeid，24处断言/异常预期。
  - `server/tests/test_ontology_export.py:484`，`test_export_is_frozen_after_live_mutation_and_republication`；1个精确nodeid，8处断言/异常预期。
- 精确nodeid：
  - `tests/test_ontology_export.py::test_export_is_frozen_after_live_mutation_and_republication`
  - `tests/test_ontology_export.py::test_formats_roundtrip_and_preserve_semantics`
- 源文件：`server/app/api/v1/ontologies.py`；`server/app/core/db.py`；`server/app/core/error_codes.py`；`server/app/core/errors.py`；`server/app/domain/enum_dictionary_service.py`；`server/app/domain/iri_service.py`；`server/app/domain/ontology_export_service.py`；`server/app/domain/ontology_import_service.py`；`server/app/domain/ontology_service.py`；`server/app/domain/relation_service.py`；`server/app/domain/status_service.py`；`server/app/domain/template_service.py`；`server/app/domain/type_service.py`；`server/app/semantics/backend.py`；`server/app/semantics/ontology_documents.py`；`server/app/semantics/ontology_rdf.py`；`server/app/semantics/rdflib_backend.py`；`server/app/semantics/rdflib_documents.py`。
- 证据：`docs/acceptance-runs/2026-12-05/backend/existing-full-outcomes.jsonl`。
- 覆盖限制：仅覆盖列明测试函数与固定断言；未测量分支覆盖率，角色成功路径见各测试实际范围，真实知识资料与真实外部服务另计

### BK-F-025 · A · 导入显式冲突解决

- 实现：`IMPLEMENTED`；执行：`PASS`；断言：`ASSERTION_VERIFIED`；数据：`SYNTHETIC_REGRESSION`。
- API：`POST /api/v1/ontologies/import/preview`；`POST /api/v1/ontologies/{ontology_id}/import`
- 角色：ADMIN、EDITOR。
- 前提：未知/冲突RDF及编辑令牌；按fixture隔离元库与源库，无真实密钥和开发库。
- 操作：预览再应用解决项。
- 预期：未解决拒绝，编辑冲突原子拒绝不覆盖草稿
- 测试与断言：
  - `server/tests/test_ontology_import.py:98`，`test_preview_reports_unknown_resource_and_apply_requires_explicit_resolution`；1个精确nodeid，13处断言/异常预期。
  - `server/tests/test_ontology_import.py:311`，`test_import_edit_revision_is_atomic_and_rejects_stale_edits`；1个精确nodeid，12处断言/异常预期。
- 精确nodeid：
  - `tests/test_ontology_import.py::test_import_edit_revision_is_atomic_and_rejects_stale_edits`
  - `tests/test_ontology_import.py::test_preview_reports_unknown_resource_and_apply_requires_explicit_resolution`
- 源文件：`server/app/api/v1/ontologies.py`；`server/app/core/db.py`；`server/app/core/error_codes.py`；`server/app/core/errors.py`；`server/app/domain/iri_service.py`；`server/app/domain/ontology_export_service.py`；`server/app/domain/ontology_import_service.py`；`server/app/domain/ontology_service.py`；`server/app/domain/status_service.py`；`server/app/domain/template_service.py`；`server/app/domain/type_service.py`；`server/app/semantics/backend.py`；`server/app/semantics/ontology_documents.py`；`server/app/semantics/ontology_rdf.py`。
- 证据：`docs/acceptance-runs/2026-12-05/backend/existing-full-outcomes.jsonl`。
- 覆盖限制：仅覆盖列明测试函数与固定断言；未测量分支覆盖率，角色成功路径见各测试实际范围，真实知识资料与真实外部服务另计

### BK-F-026 · D · RDF外部context安全

- 实现：`IMPLEMENTED`；执行：`PASS`；断言：`ASSERTION_VERIFIED`；数据：`SYNTHETIC_REGRESSION`。
- API：`POST /api/v1/ontologies/import/preview`
- 角色：ADMIN、EDITOR。
- 前提：内联与嵌套外部JSON-LD context；按fixture隔离元库与源库，无真实密钥和开发库。
- 操作：分别导入。
- 预期：内联可解析；外部context在网络读取前拒绝
- 测试与断言：
  - `server/tests/test_ontology_import.py:273`，`test_nested_external_context_is_rejected_before_loading`；3个精确nodeid，2处断言/异常预期。
  - `server/tests/test_ontology_import.py:285`，`test_inline_jsonld_context_remains_supported`；2个精确nodeid，4处断言/异常预期。
- 精确nodeid：
  - `tests/test_ontology_import.py::test_inline_jsonld_context_remains_supported[False]`
  - `tests/test_ontology_import.py::test_inline_jsonld_context_remains_supported[True]`
  - `tests/test_ontology_import.py::test_nested_external_context_is_rejected_before_loading[document0]`
  - `tests/test_ontology_import.py::test_nested_external_context_is_rejected_before_loading[document1]`
  - `tests/test_ontology_import.py::test_nested_external_context_is_rejected_before_loading[document2]`
- 源文件：`server/app/api/v1/ontologies.py`；`server/app/core/db.py`；`server/app/core/error_codes.py`；`server/app/core/errors.py`；`server/app/domain/iri_service.py`；`server/app/domain/ontology_export_service.py`；`server/app/domain/ontology_import_service.py`；`server/app/domain/ontology_service.py`；`server/app/domain/status_service.py`；`server/app/domain/template_service.py`；`server/app/domain/type_service.py`；`server/app/semantics/backend.py`；`server/app/semantics/ontology_documents.py`；`server/app/semantics/ontology_rdf.py`。
- 证据：`docs/acceptance-runs/2026-12-05/backend/existing-full-outcomes.jsonl`。
- 覆盖限制：仅覆盖列明测试函数与固定断言；未测量分支覆盖率，角色成功路径见各测试实际范围，真实知识资料与真实外部服务另计

### BK-F-027 · B · 完整恢复原子性

- 实现：`IMPLEMENTED`；执行：`PASS`；断言：`ASSERTION_VERIFIED`；数据：`SYNTHETIC_REGRESSION`。
- API：`POST /api/v1/ontologies/import/restore`
- 角色：ADMIN、EDITOR。
- 前提：来源/目标独立数据库；按fixture隔离元库与源库，无真实密钥和开发库。
- 操作：导出恢复再导出，注入创建后失败。
- 预期：语义往返保持，失败新增资产全部回滚
- 测试与断言：
  - `server/tests/test_ontology_restore_apply.py:219`，`test_export_restore_reexport_between_independent_databases`；2个精确nodeid，10处断言/异常预期。
  - `server/tests/test_ontology_restore_apply.py:304`，`test_failure_after_resource_creation_rolls_back_every_new_row`；1个精确nodeid，3处断言/异常预期。
- 精确nodeid：
  - `tests/test_ontology_restore_apply.py::test_export_restore_reexport_between_independent_databases[json-ld]`
  - `tests/test_ontology_restore_apply.py::test_export_restore_reexport_between_independent_databases[turtle]`
  - `tests/test_ontology_restore_apply.py::test_failure_after_resource_creation_rolls_back_every_new_row`
- 源文件：`server/app/api/v1/ontology_restore.py`；`server/app/core/db.py`；`server/app/core/error_codes.py`；`server/app/core/errors.py`；`server/app/domain/enum_dictionary_service.py`；`server/app/domain/iri_service.py`；`server/app/domain/ontology_export_service.py`；`server/app/domain/ontology_restore_service.py`；`server/app/domain/ontology_service.py`；`server/app/domain/relation_service.py`；`server/app/domain/status_service.py`；`server/app/domain/type_service.py`；`server/app/semantics/backend.py`；`server/app/semantics/ontology_documents.py`；`server/app/semantics/rdflib_backend.py`；`server/app/semantics/rdflib_documents.py`。
- 证据：`docs/acceptance-runs/2026-12-05/backend/existing-full-outcomes.jsonl`。
- 覆盖限制：仅覆盖列明测试函数与固定断言；未测量分支覆盖率，角色成功路径见各测试实际范围，真实知识资料与真实外部服务另计

### BK-F-028 · B · 恢复并发改版与锁

- 实现：`IMPLEMENTED`；执行：`PASS`；断言：`ASSERTION_VERIFIED`；数据：`SYNTHETIC_REGRESSION`。
- API：`POST /api/v1/ontologies/import/restore`
- 角色：ADMIN、EDITOR。
- 前提：已预览恢复，另一个连接改版；按fixture隔离元库与源库，无真实密钥和开发库。
- 操作：应用预览及锁冲突重试。
- 预期：重验拒绝过期上下文，锁失败回滚后可重试
- 测试与断言：
  - `server/tests/test_ontology_restore_concurrency.py:187`，`test_restore_rechecks_a_competing_commit_since_preview`；4个精确nodeid，6处断言/异常预期。
  - `server/tests/test_ontology_restore_concurrency.py:209`，`test_restore_lock_contention_rolls_back_and_can_retry`；2个精确nodeid，2处断言/异常预期。
- 精确nodeid：
  - `tests/test_ontology_restore_concurrency.py::test_restore_lock_contention_rolls_back_and_can_retry[DELETE]`
  - `tests/test_ontology_restore_concurrency.py::test_restore_lock_contention_rolls_back_and_can_retry[WAL]`
  - `tests/test_ontology_restore_concurrency.py::test_restore_rechecks_a_competing_commit_since_preview[DELETE-namespace]`
  - `tests/test_ontology_restore_concurrency.py::test_restore_rechecks_a_competing_commit_since_preview[DELETE-ontology]`
  - `tests/test_ontology_restore_concurrency.py::test_restore_rechecks_a_competing_commit_since_preview[WAL-namespace]`
  - `tests/test_ontology_restore_concurrency.py::test_restore_rechecks_a_competing_commit_since_preview[WAL-ontology]`
- 源文件：`server/app/api/v1/ontology_restore.py`；`server/app/core/db.py`；`server/app/core/error_codes.py`；`server/app/core/errors.py`；`server/app/domain/iri_service.py`；`server/app/domain/ontology_restore_service.py`；`server/app/domain/ontology_service.py`；`server/app/semantics/backend.py`；`server/app/semantics/ontology_documents.py`；`server/app/semantics/rdflib_backend.py`；`server/app/semantics/rdflib_documents.py`。
- 证据：`docs/acceptance-runs/2026-12-05/backend/existing-full-outcomes.jsonl`。
- 覆盖限制：仅覆盖列明测试函数与固定断言；未测量分支覆盖率，角色成功路径见各测试实际范围，真实知识资料与真实外部服务另计

### BK-F-029 · A · 数据源凭据脱敏

- 实现：`IMPLEMENTED`；执行：`PASS`；断言：`ASSERTION_VERIFIED`；数据：`SYNTHETIC_REGRESSION`。
- API：`GET /api/v1/datasources/{ds_id}`；`POST /api/v1/datasources`
- 角色：ADMIN、EDITOR、VIEWER。
- 前提：合成口令与临时SQLite源；按fixture隔离元库与源库，无真实密钥和开发库。
- 操作：创建并读取配置。
- 预期：凭据加密储存，显示配置不含明文
- 测试与断言：
  - `server/tests/test_m2_datasource.py:43`，`test_create_datasource_encrypts_credential`；1个精确nodeid，5处断言/异常预期。
  - `server/tests/test_m2_datasource.py:135`，`test_credential_never_in_display`；1个精确nodeid，2处断言/异常预期。
- 精确nodeid：
  - `tests/test_m2_datasource.py::test_create_datasource_encrypts_credential`
  - `tests/test_m2_datasource.py::test_credential_never_in_display`
- 源文件：`server/app/api/v1/datasources.py`；`server/app/core/config.py`；`server/app/core/crypto.py`；`server/app/core/db.py`；`server/app/core/error_codes.py`；`server/app/core/errors.py`；`server/app/domain/source_service.py`。
- 证据：`docs/acceptance-runs/2026-12-05/backend/existing-full-outcomes.jsonl`。
- 覆盖限制：仅覆盖列明测试函数与固定断言；未测量分支覆盖率，角色成功路径见各测试实际范围，真实知识资料与真实外部服务另计

### BK-F-030 · A · SQLite只读绕过保护

- 实现：`IMPLEMENTED`；执行：`PASS`；断言：`ASSERTION_VERIFIED`；数据：`SYNTHETIC_REGRESSION`。
- API：`POST /api/v1/datasources/test-connection`
- 角色：ADMIN、EDITOR、VIEWER。
- 前提：临时真实SQLite源；按fixture隔离元库与源库，无真实密钥和开发库。
- 操作：读表及写/关闭只读/ATTACH。
- 预期：读成功，写及绕过拒绝，数据不变
- 测试与断言：
  - `server/tests/test_source_connector.py:52`，`test_sqlite_reads_and_inspects_existing_file`；1个精确nodeid，4处断言/异常预期。
  - `server/tests/test_source_connector.py:116`，`test_sqlite_rejects_writes_and_readonly_bypasses`；9个精确nodeid，4处断言/异常预期。
- 精确nodeid：
  - `tests/test_source_connector.py::test_sqlite_reads_and_inspects_existing_file`
  - `tests/test_source_connector.py::test_sqlite_rejects_writes_and_readonly_bypasses[ATTACH DATABASE ? AS attached]`
  - `tests/test_source_connector.py::test_sqlite_rejects_writes_and_readonly_bypasses[CREATE TABLE forbidden (id INTEGER)]`
  - `tests/test_source_connector.py::test_sqlite_rejects_writes_and_readonly_bypasses[CREATE TEMP TABLE forbidden (id INTEGER)]`
  - `tests/test_source_connector.py::test_sqlite_rejects_writes_and_readonly_bypasses[DELETE FROM records]`
  - `tests/test_source_connector.py::test_sqlite_rejects_writes_and_readonly_bypasses[DROP TABLE records]`
  - `tests/test_source_connector.py::test_sqlite_rejects_writes_and_readonly_bypasses[INSERT INTO records VALUES (2, 'forbidden')]`
  - `tests/test_source_connector.py::test_sqlite_rejects_writes_and_readonly_bypasses[PRAGMA query_only = OFF]`
  - `tests/test_source_connector.py::test_sqlite_rejects_writes_and_readonly_bypasses[PRAGMA writable_schema = ON]`
  - `tests/test_source_connector.py::test_sqlite_rejects_writes_and_readonly_bypasses[UPDATE records SET value = 'forbidden']`
- 源文件：`server/app/api/v1/datasources.py`；`server/app/core/db.py`；`server/app/core/error_codes.py`；`server/app/core/errors.py`；`server/app/domain/mapping_service.py`；`server/app/domain/metadata_service.py`；`server/app/domain/source_service.py`；`server/app/semantics/rdflib_rules.py`。
- 证据：`docs/acceptance-runs/2026-12-05/backend/existing-full-outcomes.jsonl`。
- 覆盖限制：仅覆盖列明测试函数与固定断言；未测量分支覆盖率，角色成功路径见各测试实际范围，真实知识资料与真实外部服务另计

### BK-F-031 · A · 连接失败不建库且归还资源

- 实现：`IMPLEMENTED`；执行：`PASS`；断言：`ASSERTION_VERIFIED`；数据：`SYNTHETIC_REGRESSION`。
- API：`POST /api/v1/datasources/test-connection`
- 角色：ADMIN、EDITOR、VIEWER。
- 前提：不存在源及初始化/执行失败；按fixture隔离元库与源库，无真实密钥和开发库。
- 操作：连接及异常退出。
- 预期：不创建缺失文件，连接/Engine释放，错误脱敏
- 测试与断言：
  - `server/tests/test_source_connector.py:134`，`test_missing_sqlite_file_is_not_created_by_either_entry`；1个精确nodeid，5处断言/异常预期。
  - `server/tests/test_source_connector.py:150`，`test_connections_and_engine_are_released_on_all_exits`；2个精确nodeid，6处断言/异常预期。
  - `server/tests/test_source_connector.py:176`，`test_connection_setup_failure_closes_raw_connection`；1个精确nodeid，5处断言/异常预期。
- 精确nodeid：
  - `tests/test_source_connector.py::test_connection_setup_failure_closes_raw_connection`
  - `tests/test_source_connector.py::test_connections_and_engine_are_released_on_all_exits[False]`
  - `tests/test_source_connector.py::test_connections_and_engine_are_released_on_all_exits[True]`
  - `tests/test_source_connector.py::test_missing_sqlite_file_is_not_created_by_either_entry`
- 源文件：`server/app/api/v1/datasources.py`；`server/app/core/db.py`；`server/app/core/error_codes.py`；`server/app/core/errors.py`；`server/app/domain/mapping_service.py`；`server/app/domain/metadata_service.py`；`server/app/domain/source_service.py`；`server/app/semantics/rdflib_rules.py`。
- 证据：`docs/acceptance-runs/2026-12-05/backend/existing-full-outcomes.jsonl`。
- 覆盖限制：仅覆盖列明测试函数与固定断言；未测量分支覆盖率，角色成功路径见各测试实际范围，真实知识资料与真实外部服务另计

### BK-F-032 · A · 查询与锁等待限时

- 实现：`IMPLEMENTED`；执行：`PASS`；断言：`ASSERTION_VERIFIED`；数据：`SYNTHETIC_REGRESSION`。
- API：`POST /api/v1/datasources/test-connection`
- 角色：ADMIN、EDITOR、VIEWER。
- 前提：递归查询及本地锁；按fixture隔离元库与源库，无真实密钥和开发库。
- 操作：触发超时再执行短查询。
- 预期：fetch也限时、锁等待有界、后续查询恢复
- 测试与断言：
  - `server/tests/test_source_connector.py:199`，`test_sqlite_query_timeout_includes_fetch_and_next_query_recovers`；1个精确nodeid，3处断言/异常预期。
  - `server/tests/test_source_connector.py:220`，`test_sqlite_lock_wait_is_bounded`；1个精确nodeid，3处断言/异常预期。
- 精确nodeid：
  - `tests/test_source_connector.py::test_sqlite_lock_wait_is_bounded`
  - `tests/test_source_connector.py::test_sqlite_query_timeout_includes_fetch_and_next_query_recovers`
- 源文件：`server/app/api/v1/datasources.py`；`server/app/core/db.py`；`server/app/core/error_codes.py`；`server/app/core/errors.py`；`server/app/domain/mapping_service.py`；`server/app/domain/metadata_service.py`；`server/app/domain/source_service.py`；`server/app/semantics/rdflib_rules.py`。
- 证据：`docs/acceptance-runs/2026-12-05/backend/existing-full-outcomes.jsonl`。
- 覆盖限制：仅覆盖列明测试函数与固定断言；未测量分支覆盖率，角色成功路径见各测试实际范围，真实知识资料与真实外部服务另计

### BK-F-033 · A · 元数据版本差异及脱敏

- 实现：`IMPLEMENTED`；执行：`PASS`；断言：`ASSERTION_VERIFIED`；数据：`SYNTHETIC_REGRESSION`。
- API：`GET /api/v1/datasources/{ds_id}/metadata/latest`；`POST /api/v1/datasources/{ds_id}/metadata/capture`
- 角色：ADMIN、EDITOR、VIEWER。
- 前提：已有采集快照；按fixture隔离元库与源库，无真实密钥和开发库。
- 操作：改源列再采集。
- 预期：新revision和差异正确，catalog不含凭据
- 测试与断言：
  - `server/tests/test_m2_metadata.py:99`，`test_capture_increments_revision_and_diffs`；1个精确nodeid，5处断言/异常预期。
  - `server/tests/test_m2_metadata.py:151`，`test_catalog_has_no_credentials`；1个精确nodeid，2处断言/异常预期。
- 精确nodeid：
  - `tests/test_m2_metadata.py::test_capture_increments_revision_and_diffs`
  - `tests/test_m2_metadata.py::test_catalog_has_no_credentials`
- 源文件：`server/app/api/v1/metadata.py`；`server/app/core/db.py`；`server/app/core/error_codes.py`；`server/app/core/errors.py`；`server/app/domain/metadata_service.py`；`server/app/domain/source_service.py`。
- 证据：`docs/acceptance-runs/2026-12-05/backend/existing-full-outcomes.jsonl`。
- 覆盖限制：仅覆盖列明测试函数与固定断言；未测量分支覆盖率，角色成功路径见各测试实际范围，真实知识资料与真实外部服务另计

### BK-F-034 · A · 映射单表多类型及多表同类型

- 实现：`IMPLEMENTED`；执行：`PASS`；断言：`ASSERTION_VERIFIED`；数据：`SYNTHETIC_REGRESSION`。
- API：`PUT /api/v1/mappings/{mapping_id}/draft`
- 角色：ADMIN、EDITOR。
- 前提：get_draft存在合法目标类型；按fixture隔离元库与源库，无真实密钥和开发库。
- 操作：保存两种映射组织。
- 预期：保留每个来源和目标，不丢多来源/多类型
- 测试与断言：
  - `server/tests/test_m2_mapping.py:203`，`test_one_table_multiple_types`；1个精确nodeid，2处断言/异常预期。
  - `server/tests/test_m2_mapping.py:227`，`test_one_type_multiple_tables`；1个精确nodeid，2处断言/异常预期。
- 精确nodeid：
  - `tests/test_m2_mapping.py::test_one_table_multiple_types`
  - `tests/test_m2_mapping.py::test_one_type_multiple_tables`
- 源文件：`server/app/api/v1/mappings.py`；`server/app/core/db.py`；`server/app/core/error_codes.py`；`server/app/core/errors.py`；`server/app/domain/mapping_graph_service.py`；`server/app/domain/mapping_service.py`；`server/app/domain/ontology_snapshot.py`。
- 证据：`docs/acceptance-runs/2026-12-05/backend/existing-full-outcomes.jsonl`。
- 覆盖限制：仅覆盖列明测试函数与固定断言；未测量分支覆盖率，角色成功路径见各测试实际范围，真实知识资料与真实外部服务另计

### BK-F-035 · A · 字段必填默认及类型转换

- 实现：`IMPLEMENTED`；执行：`PASS`；断言：`ASSERTION_VERIFIED`；数据：`SYNTHETIC_REGRESSION`。
- API：`POST /api/v1/mappings/{mapping_id}/compile`
- 角色：ADMIN、EDITOR。
- 前提：空值及日期枚举数值源；按fixture隔离元库与源库，无真实密钥和开发库。
- 操作：编译预览。
- 预期：必填定位字段错误，默认/日期/枚举/数值按固定规则输出
- 测试与断言：
  - `server/tests/test_m2_compiler.py:279`，`test_compile_required_violation`；1个精确nodeid，3处断言/异常预期。
  - `server/tests/test_m2_compiler.py:318`，`test_compile_default_policy`；1个精确nodeid，2处断言/异常预期。
  - `server/tests/test_m2_compiler.py:354`，`test_compile_date_transform`；1个精确nodeid，3处断言/异常预期。
  - `server/tests/test_m2_compiler.py:392`，`test_compile_enum_transform`；1个精确nodeid，3处断言/异常预期。
  - `server/tests/test_m2_compiler.py:431`，`test_compile_decimal_transform`；1个精确nodeid，1处断言/异常预期。
- 精确nodeid：
  - `tests/test_m2_compiler.py::test_compile_date_transform`
  - `tests/test_m2_compiler.py::test_compile_decimal_transform`
  - `tests/test_m2_compiler.py::test_compile_default_policy`
  - `tests/test_m2_compiler.py::test_compile_enum_transform`
  - `tests/test_m2_compiler.py::test_compile_required_violation`
- 源文件：`server/app/api/v1/mapping_preview.py`；`server/app/core/db.py`；`server/app/core/error_codes.py`；`server/app/core/errors.py`；`server/app/domain/mapping_compiler.py`；`server/app/domain/mapping_service.py`；`server/app/domain/metadata_service.py`；`server/app/domain/source_service.py`。
- 证据：`docs/acceptance-runs/2026-12-05/backend/existing-full-outcomes.jsonl`。
- 覆盖限制：仅覆盖列明测试函数与固定断言；未测量分支覆盖率，角色成功路径见各测试实际范围，真实知识资料与真实外部服务另计

### BK-F-036 · B · 映射发布拒绝非法目标

- 实现：`IMPLEMENTED`；执行：`PASS`；断言：`ASSERTION_VERIFIED`；数据：`SYNTHETIC_REGRESSION`。
- API：`POST /api/v1/mappings/{mapping_id}/publish`
- 角色：ADMIN、EDITOR。
- 前提：冻结父类和目标属性；按fixture隔离元库与源库，无真实密钥和开发库。
- 操作：发布未知目标和合法继承属性。
- 预期：非法不推进版本，冻结继承属性可发布
- 测试与断言：
  - `server/tests/test_m2_mapping.py:467`，`test_publish_rejects_unknown_type_and_attribute_without_advancing`；1个精确nodeid，7处断言/异常预期。
  - `server/tests/test_m2_mapping.py:505`，`test_publish_accepts_inherited_attribute_from_frozen_parent`；1个精确nodeid，3处断言/异常预期。
- 精确nodeid：
  - `tests/test_m2_mapping.py::test_publish_accepts_inherited_attribute_from_frozen_parent`
  - `tests/test_m2_mapping.py::test_publish_rejects_unknown_type_and_attribute_without_advancing`
- 源文件：`server/app/api/v1/mappings.py`；`server/app/core/db.py`；`server/app/core/error_codes.py`；`server/app/core/errors.py`；`server/app/domain/mapping_graph_service.py`；`server/app/domain/mapping_service.py`；`server/app/domain/ontology_snapshot.py`。
- 证据：`docs/acceptance-runs/2026-12-05/backend/existing-full-outcomes.jsonl`。
- 覆盖限制：仅覆盖列明测试函数与固定断言；未测量分支覆盖率，角色成功路径见各测试实际范围，真实知识资料与真实外部服务另计

### BK-F-037 · A · 抽取只执行已配置类型

- 实现：`IMPLEMENTED`；执行：`PASS`；断言：`ASSERTION_VERIFIED`；数据：`SYNTHETIC_REGRESSION`。
- API：`GET /api/v1/extraction/runs/{run_id}/type-statistics`；`POST /api/v1/extraction/runs`
- 角色：ADMIN、EDITOR、VIEWER。
- 前提：本体有未配置Ghost，映射仅Employee；按fixture隔离元库与源库，无真实密钥和开发库。
- 操作：运行读取类型统计。
- 预期：未配置类型不进入实体执行，统计来自完整结果集
- 测试与断言：
  - `server/tests/test_m3_extraction.py:207`，`test_partial_mapping_executes_only_configured_types`；1个精确nodeid，5处断言/异常预期。
- 精确nodeid：
  - `tests/test_m3_extraction.py::test_partial_mapping_executes_only_configured_types`
- 源文件：`server/app/api/v1/extraction.py`；`server/app/core/db.py`；`server/app/core/error_codes.py`；`server/app/core/errors.py`；`server/app/domain/extraction_service.py`；`server/app/domain/extraction_task_service.py`；`server/app/domain/iri_service.py`；`server/app/domain/mapping_compiler.py`；`server/app/domain/mapping_graph_service.py`；`server/app/domain/mapping_service.py`；`server/app/domain/metadata_service.py`；`server/app/domain/ontology_service.py`；`server/app/domain/run_export_service.py`；`server/app/domain/run_type_statistics.py`；`server/app/domain/source_service.py`；`server/app/domain/status_service.py`；`server/app/domain/type_service.py`；`server/app/semantics/rdflib_backend.py`；`server/app/semantics/rdflib_documents.py`；`server/app/semantics/rdflib_rules.py`；`server/app/semantics/rules.py`。
- 证据：`docs/acceptance-runs/2026-12-05/backend/existing-full-outcomes.jsonl`。
- 覆盖限制：仅覆盖列明测试函数与固定断言；未测量分支覆盖率，角色成功路径见各测试实际范围，真实知识资料与真实外部服务另计

### BK-F-038 · E · 跨表融合身份与来源贡献

- 实现：`IMPLEMENTED`；执行：`PASS`；断言：`ASSERTION_VERIFIED`；数据：`SYNTHETIC_REGRESSION`。
- API：`GET /api/v1/extraction/evidence/fusion`；`GET /api/v1/extraction/evidence/fusion/{iri}`
- 角色：ADMIN、EDITOR、VIEWER。
- 前提：不同表同业务键来源；按fixture隔离元库与源库，无真实密钥和开发库。
- 操作：抽取融合读解释。
- 预期：同业务键融合为一个实体，双来源行贡献及证据保留
- 测试与断言：
  - `server/tests/test_m3_mapping_fusion.py:313`，`test_match_key_fusion_merges_cross_table_entities`；1个精确nodeid，5处断言/异常预期。
  - `server/tests/test_m3_mapping_fusion.py:459`，`test_entity_fusion_explanation_lists_source_rows`；1个精确nodeid，7处断言/异常预期。
- 精确nodeid：
  - `tests/test_m3_mapping_fusion.py::test_entity_fusion_explanation_lists_source_rows`
  - `tests/test_m3_mapping_fusion.py::test_match_key_fusion_merges_cross_table_entities`
- 源文件：`server/app/api/v1/evidence.py`；`server/app/core/db.py`；`server/app/domain/evidence_service.py`；`server/app/domain/extraction_service.py`；`server/app/domain/graph_view_service.py`；`server/app/domain/mapping_service.py`；`server/app/domain/metadata_service.py`；`server/app/domain/source_service.py`；`server/app/semantics/rdflib_rules.py`。
- 证据：`docs/acceptance-runs/2026-12-05/backend/existing-full-outcomes.jsonl`。
- 覆盖限制：仅覆盖列明测试函数与固定断言；未测量分支覆盖率，角色成功路径见各测试实际范围，真实知识资料与真实外部服务另计

### BK-F-039 · E · 多态目标按判别值选择

- 实现：`IMPLEMENTED`；执行：`PASS`；断言：`ASSERTION_VERIFIED`；数据：`SYNTHETIC_REGRESSION`。
- API：`POST /api/v1/extraction/runs`
- 角色：ADMIN、EDITOR。
- 前提：PERSON/ENTERPRISE候选及判别字段；按fixture隔离元库与源库，无真实密钥和开发库。
- 操作：运行关系映射。
- 预期：端点落在判别类型实体，不错连候选
- 测试与断言：
  - `server/tests/test_m3_mapping_fusion.py:354`，`test_polymorphic_endpoint_resolves_by_discriminator`；1个精确nodeid，4处断言/异常预期。
- 精确nodeid：
  - `tests/test_m3_mapping_fusion.py::test_polymorphic_endpoint_resolves_by_discriminator`
- 源文件：`server/app/api/v1/extraction.py`；`server/app/core/db.py`；`server/app/domain/evidence_service.py`；`server/app/domain/extraction_service.py`；`server/app/domain/extraction_task_service.py`；`server/app/domain/graph_view_service.py`；`server/app/domain/mapping_service.py`；`server/app/domain/metadata_service.py`；`server/app/domain/run_export_service.py`；`server/app/domain/run_type_statistics.py`；`server/app/domain/source_service.py`；`server/app/semantics/rdflib_rules.py`；`server/app/semantics/rules.py`。
- 证据：`docs/acceptance-runs/2026-12-05/backend/existing-full-outcomes.jsonl`。
- 覆盖限制：仅覆盖列明测试函数与固定断言；未测量分支覆盖率，角色成功路径见各测试实际范围，真实知识资料与真实外部服务另计

### BK-F-040 · E · 增量水位与旧端点关系

- 实现：`IMPLEMENTED`；执行：`PASS`；断言：`ASSERTION_VERIFIED`；数据：`SYNTHETIC_REGRESSION`。
- API：`POST /api/v1/extraction/tasks`
- 角色：ADMIN、EDITOR。
- 前提：成功基线及新主键行；按fixture隔离元库与源库，无真实密钥和开发库。
- 操作：增量执行。
- 预期：只处理水位后新行，旧表保持且新行可连旧端点
- 测试与断言：
  - `server/tests/test_extraction_tasks.py:192`，`test_incremental_watermark_processes_only_new_rows`；1个精确nodeid，16处断言/异常预期。
  - `server/tests/test_extraction_tasks.py:299`，`test_incremental_preserves_unchanged_table_and_links_new_to_old_endpoint`；1个精确nodeid，8处断言/异常预期。
- 精确nodeid：
  - `tests/test_extraction_tasks.py::test_incremental_preserves_unchanged_table_and_links_new_to_old_endpoint`
  - `tests/test_extraction_tasks.py::test_incremental_watermark_processes_only_new_rows`
- 源文件：`server/app/api/v1/extraction.py`；`server/app/core/db.py`；`server/app/core/errors.py`；`server/app/domain/extraction_service.py`；`server/app/domain/extraction_task_service.py`；`server/app/domain/mapping_service.py`；`server/app/domain/metadata_service.py`；`server/app/domain/run_export_service.py`；`server/app/domain/run_type_statistics.py`；`server/app/domain/source_service.py`；`server/app/semantics/rdflib_rules.py`；`server/app/semantics/rules.py`。
- 证据：`docs/acceptance-runs/2026-12-05/backend/existing-full-outcomes.jsonl`。
- 覆盖限制：仅覆盖列明测试函数与固定断言；未测量分支覆盖率，角色成功路径见各测试实际范围，真实知识资料与真实外部服务另计

### BK-F-041 · E · 不支持增量显式拒绝

- 实现：`IMPLEMENTED`；执行：`PASS`；断言：`ASSERTION_VERIFIED`；数据：`SYNTHETIC_REGRESSION`。
- API：`POST /api/v1/extraction/tasks`
- 角色：ADMIN、EDITOR。
- 前提：水位漂移/关系业务键/重复类型多表；按fixture隔离元库与源库，无真实密钥和开发库。
- 操作：提交增量。
- 预期：明确拒绝不支持组合，不伪装成功或全量
- 测试与断言：
  - `server/tests/test_extraction_tasks.py:462`，`test_incremental_rejects_watermark_drift`；2个精确nodeid，5处断言/异常预期。
  - `server/tests/test_extraction_tasks.py:500`，`test_incremental_rejects_relation_business_key`；4个精确nodeid，5处断言/异常预期。
  - `server/tests/test_extraction_tasks.py:541`，`test_incremental_rejects_duplicate_entity_type_across_tables`；1个精确nodeid，4处断言/异常预期。
- 精确nodeid：
  - `tests/test_extraction_tasks.py::test_incremental_rejects_duplicate_entity_type_across_tables`
  - `tests/test_extraction_tasks.py::test_incremental_rejects_relation_business_key[False-ASSOCIATIVE]`
  - `tests/test_extraction_tasks.py::test_incremental_rejects_relation_business_key[False-JUNCTION]`
  - `tests/test_extraction_tasks.py::test_incremental_rejects_relation_business_key[True-ASSOCIATIVE]`
  - `tests/test_extraction_tasks.py::test_incremental_rejects_relation_business_key[True-JUNCTION]`
  - `tests/test_extraction_tasks.py::test_incremental_rejects_watermark_drift[bad_watermark0]`
  - `tests/test_extraction_tasks.py::test_incremental_rejects_watermark_drift[bad_watermark1]`
- 源文件：`server/app/api/v1/extraction.py`；`server/app/core/db.py`；`server/app/core/errors.py`；`server/app/domain/extraction_service.py`；`server/app/domain/extraction_task_service.py`；`server/app/domain/mapping_service.py`；`server/app/domain/metadata_service.py`；`server/app/domain/run_export_service.py`；`server/app/domain/run_type_statistics.py`；`server/app/domain/source_service.py`；`server/app/semantics/rdflib_rules.py`；`server/app/semantics/rules.py`。
- 证据：`docs/acceptance-runs/2026-12-05/backend/existing-full-outcomes.jsonl`。
- 覆盖限制：仅覆盖列明测试函数与固定断言；未测量分支覆盖率，角色成功路径见各测试实际范围，真实知识资料与真实外部服务另计

### BK-F-042 · B · 取消任务保留指针

- 实现：`IMPLEMENTED`；执行：`PASS`；断言：`ASSERTION_VERIFIED`；数据：`SYNTHETIC_REGRESSION`。
- API：`GET /api/v1/extraction/tasks/{task_id}`；`POST /api/v1/extraction/tasks/{task_id}/cancel`
- 角色：ADMIN、EDITOR、VIEWER。
- 前提：成功graph及PENDING/RUNNING任务；按fixture隔离元库与源库，无真实密钥和开发库。
- 操作：取消并读状态。
- 预期：待执行立即取消，运行协作取消且旧graph不动
- 测试与断言：
  - `server/tests/test_extraction_tasks.py:574`，`test_cancel_pending_and_running`；1个精确nodeid，5处断言/异常预期。
  - `server/tests/test_extraction_tasks.py:606`，`test_running_is_visible_cancel_keeps_run_and_previous_graph`；4个精确nodeid，9处断言/异常预期。
- 精确nodeid：
  - `tests/test_extraction_tasks.py::test_cancel_pending_and_running`
  - `tests/test_extraction_tasks.py::test_running_is_visible_cancel_keeps_run_and_previous_graph[derivation]`
  - `tests/test_extraction_tasks.py::test_running_is_visible_cancel_keeps_run_and_previous_graph[entities]`
  - `tests/test_extraction_tasks.py::test_running_is_visible_cancel_keeps_run_and_previous_graph[relations]`
  - `tests/test_extraction_tasks.py::test_running_is_visible_cancel_keeps_run_and_previous_graph[rules]`
- 源文件：`server/app/api/v1/extraction.py`；`server/app/core/db.py`；`server/app/core/errors.py`；`server/app/domain/extraction_service.py`；`server/app/domain/extraction_task_service.py`；`server/app/domain/mapping_service.py`；`server/app/domain/metadata_service.py`；`server/app/domain/run_export_service.py`；`server/app/domain/run_type_statistics.py`；`server/app/domain/source_service.py`；`server/app/semantics/rdflib_rules.py`；`server/app/semantics/rules.py`。
- 证据：`docs/acceptance-runs/2026-12-05/backend/existing-full-outcomes.jsonl`。
- 覆盖限制：仅覆盖列明测试函数与固定断言；未测量分支覆盖率，角色成功路径见各测试实际范围，真实知识资料与真实外部服务另计

### BK-F-043 · B · 任务租约与失效worker隔离

- 实现：`IMPLEMENTED`；执行：`PASS`；断言：`ASSERTION_VERIFIED`；数据：`SYNTHETIC_REGRESSION`。
- API：`GET /api/v1/extraction/tasks/{task_id}`
- 角色：ADMIN、EDITOR、VIEWER。
- 前提：独立引擎竞争与到期owner；按fixture隔离元库与源库，无真实密钥和开发库。
- 操作：领取/到期/晚到发布。
- 预期：单owner领取；失效worker不发布/覆盖，超时回滚current
- 测试与断言：
  - `server/tests/test_extraction_task_ownership.py:49`，`test_independent_engines_compete_for_one_durable_claim`；1个精确nodeid，3处断言/异常预期。
  - `server/tests/test_extraction_task_ownership.py:128`，`test_deadline_rolls_back_candidate_and_preserves_current`；2个精确nodeid，7处断言/异常预期。
  - `server/tests/test_extraction_task_ownership.py:168`，`test_stale_worker_neither_publishes_nor_overwrites_new_owner`；2个精确nodeid，4处断言/异常预期。
- 精确nodeid：
  - `tests/test_extraction_task_ownership.py::test_deadline_rolls_back_candidate_and_preserves_current[candidate]`
  - `tests/test_extraction_task_ownership.py::test_deadline_rolls_back_candidate_and_preserves_current[publication]`
  - `tests/test_extraction_task_ownership.py::test_independent_engines_compete_for_one_durable_claim`
  - `tests/test_extraction_task_ownership.py::test_stale_worker_neither_publishes_nor_overwrites_new_owner[False]`
  - `tests/test_extraction_task_ownership.py::test_stale_worker_neither_publishes_nor_overwrites_new_owner[True]`
- 源文件：`server/app/api/v1/extraction.py`；`server/app/core/db.py`；`server/app/core/errors.py`；`server/app/domain/extraction_service.py`；`server/app/domain/extraction_task_service.py`；`server/app/domain/run_export_service.py`；`server/app/domain/run_type_statistics.py`；`server/app/semantics/rdflib_rules.py`；`server/app/semantics/rules.py`。
- 证据：`docs/acceptance-runs/2026-12-05/backend/existing-full-outcomes.jsonl`。
- 覆盖限制：仅覆盖列明测试函数与固定断言；未测量分支覆盖率，角色成功路径见各测试实际范围，真实知识资料与真实外部服务另计

### BK-F-044 · B · 跨进程任务恢复与停机

- 实现：`IMPLEMENTED`；执行：`PASS`；断言：`ASSERTION_VERIFIED`；数据：`SYNTHETIC_REGRESSION`。
- API：`POST /api/v1/extraction/tasks`
- 角色：ADMIN、EDITOR。
- 前提：独立子进程与待执行任务；按fixture隔离元库与源库，无真实密钥和开发库。
- 操作：恢复和关闭生命周期。
- 预期：恢复既有任务不重复创建，关闭先收尾自身任务再dispose
- 测试与断言：
  - `server/tests/test_extraction_task_lifecycle.py:132`，`test_new_process_recovers_pending_without_creating_tasks`；2个精确nodeid，1处断言/异常预期。
  - `server/tests/test_extraction_task_lifecycle.py:488`，`test_lifespan_shutdown_cancels_own_worker_drains_queue_before_dispose`；2个精确nodeid，16处断言/异常预期。
- 精确nodeid：
  - `tests/test_extraction_task_lifecycle.py::test_lifespan_shutdown_cancels_own_worker_drains_queue_before_dispose[False]`
  - `tests/test_extraction_task_lifecycle.py::test_lifespan_shutdown_cancels_own_worker_drains_queue_before_dispose[True]`
  - `tests/test_extraction_task_lifecycle.py::test_new_process_recovers_pending_without_creating_tasks[failure]`
  - `tests/test_extraction_task_lifecycle.py::test_new_process_recovers_pending_without_creating_tasks[success]`
- 源文件：`server/app/api/v1/extraction.py`；`server/app/core/db.py`；`server/app/domain/extraction_service.py`；`server/app/domain/extraction_task_service.py`；`server/app/domain/run_export_service.py`；`server/app/domain/run_type_statistics.py`；`server/app/semantics/rdflib_rules.py`；`server/app/semantics/rules.py`。
- 证据：`docs/acceptance-runs/2026-12-05/backend/existing-full-outcomes.jsonl`。
- 覆盖限制：仅覆盖列明测试函数与固定断言；未测量分支覆盖率，角色成功路径见各测试实际范围，真实知识资料与真实外部服务另计

### BK-F-045 · A · 任务分页与旧契约

- 实现：`IMPLEMENTED`；执行：`PASS`；断言：`ASSERTION_VERIFIED`；数据：`SYNTHETIC_REGRESSION`。
- API：`GET /api/v1/extraction/tasks`；`GET /api/v1/extraction/tasks/page`
- 角色：ADMIN、EDITOR、VIEWER。
- 前提：多页任务及旧客户端；按fixture隔离元库与源库，无真实密钥和开发库。
- 操作：遍历页及旧接口。
- 预期：每任务恰好一次，total正确，旧数组/详情保持
- 测试与断言：
  - `server/tests/test_extraction_task_pagination.py:75`，`test_pages_cover_all_rows_once_and_keep_total`；1个精确nodeid，6处断言/异常预期。
  - `server/tests/test_extraction_task_pagination.py:143`，`test_legacy_array_and_detail_endpoints_remain_compatible`；1个精确nodeid，4处断言/异常预期。
- 精确nodeid：
  - `tests/test_extraction_task_pagination.py::test_legacy_array_and_detail_endpoints_remain_compatible`
  - `tests/test_extraction_task_pagination.py::test_pages_cover_all_rows_once_and_keep_total`
- 源文件：`server/app/api/v1/extraction.py`；`server/app/core/db.py`；`server/app/domain/extraction_service.py`；`server/app/domain/extraction_task_service.py`；`server/app/domain/run_export_service.py`；`server/app/domain/run_type_statistics.py`；`server/app/semantics/rules.py`。
- 证据：`docs/acceptance-runs/2026-12-05/backend/existing-full-outcomes.jsonl`。
- 覆盖限制：仅覆盖列明测试函数与固定断言；未测量分支覆盖率，角色成功路径见各测试实际范围，真实知识资料与真实外部服务另计

### BK-F-046 · A · 隐藏类型不作为桥

- 实现：`IMPLEMENTED`；执行：`PASS`；断言：`ASSERTION_VERIFIED`；数据：`SYNTHETIC_REGRESSION`。
- API：`GET /api/v1/extraction/graph-view`
- 角色：ADMIN、EDITOR、VIEWER。
- 前提：中间类型与派生边图谱；按fixture隔离元库与源库，无真实密钥和开发库。
- 操作：1/2度展开、隐藏类型、切换派生。
- 预期：隐藏节点不桥接，派生过滤独立
- 测试与断言：
  - `server/tests/test_graph_view.py:121`，`test_one_and_two_degree_neighborhood`；1个精确nodeid，3处断言/异常预期。
  - `server/tests/test_graph_view.py:136`，`test_hidden_types_never_bridge_and_derived_toggle_is_independent`；1个精确nodeid，5处断言/异常预期。
- 精确nodeid：
  - `tests/test_graph_view.py::test_hidden_types_never_bridge_and_derived_toggle_is_independent`
  - `tests/test_graph_view.py::test_one_and_two_degree_neighborhood`
- 源文件：`server/app/api/v1/graph.py`；`server/app/core/db.py`；`server/app/domain/extraction_service.py`；`server/app/domain/graph_analysis_service.py`；`server/app/domain/graph_recommendation_service.py`；`server/app/domain/graph_view_service.py`。
- 证据：`docs/acceptance-runs/2026-12-05/backend/existing-full-outcomes.jsonl`。
- 覆盖限制：仅覆盖列明测试函数与固定断言；未测量分支覆盖率，角色成功路径见各测试实际范围，真实知识资料与真实外部服务另计

### BK-F-047 · E · 平行事实与显式截断

- 实现：`IMPLEMENTED`；执行：`PASS`；断言：`ASSERTION_VERIFIED`；数据：`SYNTHETIC_REGRESSION`。
- API：`GET /api/v1/extraction/graph-view`
- 角色：ADMIN、EDITOR、VIEWER。
- 前提：孤立节点和平行事实，小限额；按fixture隔离元库与源库，无真实密钥和开发库。
- 操作：all概览及小限额浏览。
- 预期：孤立可见、平行边不同id、截断明确且端点可见
- 测试与断言：
  - `server/tests/test_graph_view.py:88`，`test_overview_includes_isolates_and_parallel_facts`；1个精确nodeid，5处断言/异常预期。
  - `server/tests/test_graph_view.py:154`，`test_truncation_is_explicit_and_endpoints_are_visible`；1个精确nodeid，3处断言/异常预期。
- 精确nodeid：
  - `tests/test_graph_view.py::test_overview_includes_isolates_and_parallel_facts`
  - `tests/test_graph_view.py::test_truncation_is_explicit_and_endpoints_are_visible`
- 源文件：`server/app/api/v1/graph.py`；`server/app/core/db.py`；`server/app/domain/extraction_service.py`；`server/app/domain/graph_analysis_service.py`；`server/app/domain/graph_recommendation_service.py`；`server/app/domain/graph_view_service.py`。
- 证据：`docs/acceptance-runs/2026-12-05/backend/existing-full-outcomes.jsonl`。
- 覆盖限制：仅覆盖列明测试函数与固定断言；未测量分支覆盖率，角色成功路径见各测试实际范围，真实知识资料与真实外部服务另计

### BK-F-048 · A · 图谱差异与最短路径

- 实现：`IMPLEMENTED`；执行：`PASS`；断言：`ASSERTION_VERIFIED`；数据：`SYNTHETIC_REGRESSION`。
- API：`GET /api/v1/extraction/graph/{base_id}/diff/{target_id}`；`GET /api/v1/extraction/graph/{graph_revision_id}/path`
- 角色：ADMIN、EDITOR、VIEWER。
- 前提：两历史graph及连通/不连通路径；按fixture隔离元库与源库，无真实密钥和开发库。
- 操作：比较差异求路径。
- 预期：属性/关系属性/派生/多重性保留，无路径如实为空
- 测试与断言：
  - `server/tests/test_graph_analysis.py:173`，`test_diff_covers_attributes_fact_properties_derived_and_multiplicity`；1个精确nodeid，8处断言/异常预期。
  - `server/tests/test_graph_analysis.py:221`，`test_shortest_path_finds_and_misses`；1个精确nodeid，5处断言/异常预期。
- 精确nodeid：
  - `tests/test_graph_analysis.py::test_diff_covers_attributes_fact_properties_derived_and_multiplicity`
  - `tests/test_graph_analysis.py::test_shortest_path_finds_and_misses`
- 源文件：`server/app/api/v1/graph.py`；`server/app/core/db.py`；`server/app/domain/extraction_service.py`；`server/app/domain/graph_analysis_service.py`；`server/app/domain/graph_recommendation_service.py`；`server/app/domain/graph_view_service.py`；`server/app/domain/validation_service.py`；`server/app/semantics/rdflib_documents.py`。
- 证据：`docs/acceptance-runs/2026-12-05/backend/existing-full-outcomes.jsonl`。
- 覆盖限制：仅覆盖列明测试函数与固定断言；未测量分支覆盖率，角色成功路径见各测试实际范围，真实知识资料与真实外部服务另计

### BK-F-049 · B · 实例历史冻结与缺快照

- 实现：`IMPLEMENTED`；执行：`PASS`；断言：`ASSERTION_VERIFIED`；数据：`SYNTHETIC_REGRESSION`。
- API：`POST /api/v1/validation/graph/{graph_revision_id}`
- 角色：ADMIN、EDITOR。
- 前提：历史运行固定本体及缺快照情况；按fixture隔离元库与源库，无真实密钥和开发库。
- 操作：校验历史graph。
- 预期：只用冻结约束，缺数据不借当前定义报PASS
- 测试与断言：
  - `server/tests/test_m3_instance_validation.py:325`，`test_historical_graph_uses_mapping_ontology_version`；1个精确nodeid，6处断言/异常预期。
  - `server/tests/test_m3_instance_validation.py:692`，`test_missing_frozen_data_never_falls_back_to_current_resources`；5个精确nodeid，4处断言/异常预期。
- 精确nodeid：
  - `tests/test_m3_instance_validation.py::test_historical_graph_uses_mapping_ontology_version`
  - `tests/test_m3_instance_validation.py::test_missing_frozen_data_never_falls_back_to_current_resources[mapping_revision]`
  - `tests/test_m3_instance_validation.py::test_missing_frozen_data_never_falls_back_to_current_resources[ontology]`
  - `tests/test_m3_instance_validation.py::test_missing_frozen_data_never_falls_back_to_current_resources[pin]`
  - `tests/test_m3_instance_validation.py::test_missing_frozen_data_never_falls_back_to_current_resources[resource]`
  - `tests/test_m3_instance_validation.py::test_missing_frozen_data_never_falls_back_to_current_resources[structure]`
- 源文件：`server/app/api/v1/validation.py`；`server/app/core/db.py`；`server/app/core/error_codes.py`；`server/app/core/errors.py`；`server/app/domain/enum_dictionary_service.py`；`server/app/domain/instance_validation_service.py`；`server/app/domain/ontology_service.py`；`server/app/domain/status_service.py`；`server/app/domain/type_service.py`；`server/app/domain/validation_service.py`；`server/app/semantics/backend.py`；`server/app/semantics/ontology_documents.py`；`server/app/semantics/rdflib_backend.py`；`server/app/semantics/rdflib_documents.py`；`server/app/semantics/validation_rdf.py`。
- 证据：`docs/acceptance-runs/2026-12-05/backend/existing-full-outcomes.jsonl`。
- 覆盖限制：仅覆盖列明测试函数与固定断言；未测量分支覆盖率，角色成功路径见各测试实际范围，真实知识资料与真实外部服务另计

### BK-F-050 · B · 继承基数与重复事实

- 实现：`IMPLEMENTED`；执行：`PASS`；断言：`ASSERTION_VERIFIED`；数据：`SYNTHETIC_REGRESSION`。
- API：`POST /api/v1/validation/graph/{graph_revision_id}`
- 角色：ADMIN、EDITOR。
- 前提：继承属性、方向基数、重复事实；按fixture隔离元库与源库，无真实密钥和开发库。
- 操作：实例校验。
- 预期：按冻结继承检查，邻居按不同实体计但不删重复事实
- 测试与断言：
  - `server/tests/test_instance_ontology_constraints.py:194`，`test_inherited_required_attribute`；12个精确nodeid，3处断言/异常预期。
  - `server/tests/test_instance_ontology_constraints.py:236`，`test_all_target_instances_obey_directional_cardinality`；24个精确nodeid，3处断言/异常预期。
  - `server/tests/test_instance_ontology_constraints.py:303`，`test_duplicate_facts_count_distinct_neighbours_without_deleting_facts`；1个精确nodeid，2处断言/异常预期。
- 精确nodeid：
  - `tests/test_instance_ontology_constraints.py::test_all_target_instances_obey_directional_cardinality[bounds0-0-VIOLATION-domain]`
  - `tests/test_instance_ontology_constraints.py::test_all_target_instances_obey_directional_cardinality[bounds0-0-VIOLATION-range]`
  - `tests/test_instance_ontology_constraints.py::test_all_target_instances_obey_directional_cardinality[bounds1-1-PASS-domain]`
  - `tests/test_instance_ontology_constraints.py::test_all_target_instances_obey_directional_cardinality[bounds1-1-PASS-range]`
  - `tests/test_instance_ontology_constraints.py::test_all_target_instances_obey_directional_cardinality[bounds10-1-VIOLATION-domain]`
  - `tests/test_instance_ontology_constraints.py::test_all_target_instances_obey_directional_cardinality[bounds10-1-VIOLATION-range]`
  - `tests/test_instance_ontology_constraints.py::test_all_target_instances_obey_directional_cardinality[bounds11-3-PASS-domain]`
  - `tests/test_instance_ontology_constraints.py::test_all_target_instances_obey_directional_cardinality[bounds11-3-PASS-range]`
  - `tests/test_instance_ontology_constraints.py::test_all_target_instances_obey_directional_cardinality[bounds2-3-VIOLATION-domain]`
  - `tests/test_instance_ontology_constraints.py::test_all_target_instances_obey_directional_cardinality[bounds2-3-VIOLATION-range]`
  - `tests/test_instance_ontology_constraints.py::test_all_target_instances_obey_directional_cardinality[bounds3-0-PASS-domain]`
  - `tests/test_instance_ontology_constraints.py::test_all_target_instances_obey_directional_cardinality[bounds3-0-PASS-range]`
  - `tests/test_instance_ontology_constraints.py::test_all_target_instances_obey_directional_cardinality[bounds4-1-VIOLATION-domain]`
  - `tests/test_instance_ontology_constraints.py::test_all_target_instances_obey_directional_cardinality[bounds4-1-VIOLATION-range]`
  - `tests/test_instance_ontology_constraints.py::test_all_target_instances_obey_directional_cardinality[bounds5-0-PASS-domain]`
  - `tests/test_instance_ontology_constraints.py::test_all_target_instances_obey_directional_cardinality[bounds5-0-PASS-range]`
  - `tests/test_instance_ontology_constraints.py::test_all_target_instances_obey_directional_cardinality[bounds6-1-PASS-domain]`
  - `tests/test_instance_ontology_constraints.py::test_all_target_instances_obey_directional_cardinality[bounds6-1-PASS-range]`
  - `tests/test_instance_ontology_constraints.py::test_all_target_instances_obey_directional_cardinality[bounds7-3-VIOLATION-domain]`
  - `tests/test_instance_ontology_constraints.py::test_all_target_instances_obey_directional_cardinality[bounds7-3-VIOLATION-range]`
  - `tests/test_instance_ontology_constraints.py::test_all_target_instances_obey_directional_cardinality[bounds8-0-PASS-domain]`
  - `tests/test_instance_ontology_constraints.py::test_all_target_instances_obey_directional_cardinality[bounds8-0-PASS-range]`
  - `tests/test_instance_ontology_constraints.py::test_all_target_instances_obey_directional_cardinality[bounds9-3-PASS-domain]`
  - `tests/test_instance_ontology_constraints.py::test_all_target_instances_obey_directional_cardinality[bounds9-3-PASS-range]`
  - `tests/test_instance_ontology_constraints.py::test_duplicate_facts_count_distinct_neighbours_without_deleting_facts`
  - `tests/test_instance_ontology_constraints.py::test_inherited_required_attribute[attrs0-VIOLATION-child]`
  - `tests/test_instance_ontology_constraints.py::test_inherited_required_attribute[attrs0-VIOLATION-grandchild]`
  - `tests/test_instance_ontology_constraints.py::test_inherited_required_attribute[attrs1-VIOLATION-child]`
  - `tests/test_instance_ontology_constraints.py::test_inherited_required_attribute[attrs1-VIOLATION-grandchild]`
  - `tests/test_instance_ontology_constraints.py::test_inherited_required_attribute[attrs2-VIOLATION-child]`
  - `tests/test_instance_ontology_constraints.py::test_inherited_required_attribute[attrs2-VIOLATION-grandchild]`
  - `tests/test_instance_ontology_constraints.py::test_inherited_required_attribute[attrs3-VIOLATION-child]`
  - `tests/test_instance_ontology_constraints.py::test_inherited_required_attribute[attrs3-VIOLATION-grandchild]`
  - `tests/test_instance_ontology_constraints.py::test_inherited_required_attribute[attrs4-PASS-child]`
  - `tests/test_instance_ontology_constraints.py::test_inherited_required_attribute[attrs4-PASS-grandchild]`
  - `tests/test_instance_ontology_constraints.py::test_inherited_required_attribute[attrs5-PASS-child]`
  - `tests/test_instance_ontology_constraints.py::test_inherited_required_attribute[attrs5-PASS-grandchild]`
- 源文件：`server/app/api/v1/validation.py`；`server/app/core/db.py`；`server/app/core/error_codes.py`；`server/app/core/errors.py`；`server/app/domain/instance_validation_service.py`；`server/app/domain/iri_service.py`；`server/app/domain/ontology_service.py`；`server/app/domain/relation_service.py`；`server/app/domain/status_service.py`；`server/app/domain/type_service.py`；`server/app/domain/validation_service.py`；`server/app/semantics/backend.py`；`server/app/semantics/ontology_documents.py`；`server/app/semantics/rdflib_backend.py`；`server/app/semantics/rdflib_documents.py`；`server/app/semantics/validation_rdf.py`。
- 证据：`docs/acceptance-runs/2026-12-05/backend/existing-full-outcomes.jsonl`。
- 覆盖限制：仅覆盖列明测试函数与固定断言；未测量分支覆盖率，角色成功路径见各测试实际范围，真实知识资料与真实外部服务另计

### BK-F-051 · A · 规则正反例与未支持四态

- 实现：`IMPLEMENTED`；执行：`PASS`；断言：`ASSERTION_VERIFIED`；数据：`SYNTHETIC_REGRESSION`。
- API：`POST /api/v1/governance/rules/{rule_id}/test`
- 角色：ADMIN、EDITOR、VIEWER。
- 前提：固定规则、正反例、未支持规则；按fixture隔离元库与源库，无真实密钥和开发库。
- 操作：保存和试跑。
- 预期：正反例执行，失败不PASS，未支持NOT_RUN
- 测试与断言：
  - `server/tests/test_governance_rules.py:152`，`test_actual_positive_negative_reports`；1个精确nodeid，10处断言/异常预期。
  - `server/tests/test_governance_rules.py:216`，`test_unexpected_examples_are_not_pass`；2个精确nodeid，2处断言/异常预期。
  - `server/tests/test_governance_rules.py:226`，`test_unsupported_rules_are_not_run`；2个精确nodeid，1处断言/异常预期。
- 精确nodeid：
  - `tests/test_governance_rules.py::test_actual_positive_negative_reports`
  - `tests/test_governance_rules.py::test_unexpected_examples_are_not_pass[@prefix ex: <https://example.org/> .\n@prefix sh: <http://www.w3.org/ns/shacl#> .\n@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .\nex:Alice a ex:Person ; ex:name "Alice" .-@prefix ex: <https://example.org/> .\n@prefix sh: <http://www.w3.org/ns/shacl#> .\n@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .\nex:Alice a ex:Person ; ex:name "Alice" .]`
  - `tests/test_governance_rules.py::test_unexpected_examples_are_not_pass[@prefix ex: <https://example.org/> .\n@prefix sh: <http://www.w3.org/ns/shacl#> .\n@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .\nex:Bob a ex:Person .-@prefix ex: <https://example.org/> .\n@prefix sh: <http://www.w3.org/ns/shacl#> .\n@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .\nex:Bob a ex:Person .]`
  - `tests/test_governance_rules.py::test_unsupported_rules_are_not_run[overrides0]`
  - `tests/test_governance_rules.py::test_unsupported_rules_are_not_run[overrides1]`
- 源文件：`server/app/api/v1/governance.py`；`server/app/core/db.py`；`server/app/core/error_codes.py`；`server/app/core/errors.py`；`server/app/semantics/rdflib_rules.py`；`server/app/semantics/rules.py`。
- 证据：`docs/acceptance-runs/2026-12-05/backend/existing-full-outcomes.jsonl`。
- 覆盖限制：仅覆盖列明测试函数与固定断言；未测量分支覆盖率，角色成功路径见各测试实际范围，真实知识资料与真实外部服务另计

### BK-F-052 · B · 冻结规则与损坏保护

- 实现：`IMPLEMENTED`；执行：`PASS`；断言：`ASSERTION_VERIFIED`；数据：`SYNTHETIC_REGRESSION`。
- API：`POST /api/v1/extraction/runs`
- 角色：ADMIN、EDITOR。
- 前提：映射固定规则，当前改/删或冻结损坏；按fixture隔离元库与源库，无真实密钥和开发库。
- 操作：抽取规则阶段。
- 预期：固定原规则仍执行，坏快照NOT_RUN不借当前规则
- 测试与断言：
  - `server/tests/test_extraction_rule_stages.py:451`，`test_rule_changed_after_pin_still_executes_frozen_body`；1个精确nodeid，3处断言/异常预期。
  - `server/tests/test_extraction_rule_stages.py:603`，`test_frozen_rule_remains_executable_after_live_rule_delete`；1个精确nodeid，1处断言/异常预期。
  - `server/tests/test_extraction_rule_stages.py:714`，`test_corrupted_frozen_semantic_rule_is_reported_not_run`；2个精确nodeid，7处断言/异常预期。
- 精确nodeid：
  - `tests/test_extraction_rule_stages.py::test_corrupted_frozen_semantic_rule_is_reported_not_run[OWL]`
  - `tests/test_extraction_rule_stages.py::test_corrupted_frozen_semantic_rule_is_reported_not_run[SHACL]`
  - `tests/test_extraction_rule_stages.py::test_frozen_rule_remains_executable_after_live_rule_delete`
  - `tests/test_extraction_rule_stages.py::test_rule_changed_after_pin_still_executes_frozen_body`
- 源文件：`server/app/api/v1/extraction.py`；`server/app/core/db.py`；`server/app/domain/extraction_service.py`；`server/app/domain/extraction_task_service.py`；`server/app/domain/mapping_service.py`；`server/app/domain/metadata_service.py`；`server/app/domain/ontology_service.py`；`server/app/domain/rule_service.py`；`server/app/domain/run_export_service.py`；`server/app/domain/run_type_statistics.py`；`server/app/domain/source_service.py`；`server/app/semantics/rdflib_backend.py`；`server/app/semantics/rdflib_documents.py`；`server/app/semantics/rdflib_rules.py`；`server/app/semantics/rules.py`。
- 证据：`docs/acceptance-runs/2026-12-05/backend/existing-full-outcomes.jsonl`。
- 覆盖限制：仅覆盖列明测试函数与固定断言；未测量分支覆盖率，角色成功路径见各测试实际范围，真实知识资料与真实外部服务另计

### BK-F-053 · A · 枚举引用与删除保护

- 实现：`IMPLEMENTED`；执行：`PASS`；断言：`ASSERTION_VERIFIED`；数据：`SYNTHETIC_REGRESSION`。
- API：`DELETE /api/v1/governance/enum-dictionaries/{dictionary_id}`；`DELETE /api/v1/governance/enums/{dictionary_id}`；`POST /api/v1/governance/enum-dictionaries`；`POST /api/v1/governance/enums`
- 角色：ADMIN、EDITOR。
- 前提：已引用字典及非法默认/重复值；按fixture隔离元库与源库，无真实密钥和开发库。
- 操作：保存引用再删除/更新。
- 预期：引用默认被验证，有引用不能删，重复名和值拒绝
- 测试与断言：
  - `server/tests/test_m4_enum_dictionaries.py:137`，`test_validation_duplicate_name_and_values`；1个精确nodeid，6处断言/异常预期。
  - `server/tests/test_m4_enum_dictionaries.py:164`，`test_explicit_reference_default_validation_and_delete_protection`；1个精确nodeid，23处断言/异常预期。
- 精确nodeid：
  - `tests/test_m4_enum_dictionaries.py::test_explicit_reference_default_validation_and_delete_protection`
  - `tests/test_m4_enum_dictionaries.py::test_validation_duplicate_name_and_values`
- 源文件：`server/app/api/v1/enum_dictionaries.py`；`server/app/core/db.py`；`server/app/core/error_codes.py`；`server/app/core/errors.py`；`server/app/domain/enum_dictionary_service.py`；`server/app/domain/iri_service.py`；`server/app/domain/type_service.py`。
- 证据：`docs/acceptance-runs/2026-12-05/backend/existing-full-outcomes.jsonl`。
- 覆盖限制：仅覆盖列明测试函数与固定断言；未测量分支覆盖率，角色成功路径见各测试实际范围，真实知识资料与真实外部服务另计

### BK-F-054 · A · 模板冻结与内置只读

- 实现：`IMPLEMENTED`；执行：`PASS`；断言：`ASSERTION_VERIFIED`；数据：`SYNTHETIC_REGRESSION`。
- API：`POST /api/v1/governance/templates/{template_id}/copy`；`PUT /api/v1/governance/templates/{template_id}`
- 角色：ADMIN、EDITOR。
- 前提：内置模板和固定资源；按fixture隔离元库与源库，无真实密钥和开发库。
- 操作：改内置/复制/升资源。
- 预期：内置拒绝修改，副本独立，引用资源版本固定
- 测试与断言：
  - `server/tests/test_m4_templates.py:107`，`test_lifecycle_pins_resources_and_renames_reference_display`；1个精确nodeid，13处断言/异常预期。
  - `server/tests/test_m4_templates.py:153`，`test_builtin_readonly_and_copy_creates_independent_custom`；1个精确nodeid，9处断言/异常预期。
- 精确nodeid：
  - `tests/test_m4_templates.py::test_builtin_readonly_and_copy_creates_independent_custom`
  - `tests/test_m4_templates.py::test_lifecycle_pins_resources_and_renames_reference_display`
- 源文件：`server/app/api/v1/templates.py`；`server/app/core/db.py`；`server/app/domain/core_check_service.py`；`server/app/domain/iri_service.py`；`server/app/domain/ontology_service.py`；`server/app/domain/status_service.py`；`server/app/domain/type_service.py`。
- 证据：`docs/acceptance-runs/2026-12-05/backend/existing-full-outcomes.jsonl`。
- 覆盖限制：仅覆盖列明测试函数与固定断言；未测量分支覆盖率，角色成功路径见各测试实际范围，真实知识资料与真实外部服务另计

### BK-F-055 · A · 条款CRUD及修订冲突

- 实现：`IMPLEMENTED`；执行：`PASS`；断言：`ASSERTION_VERIFIED`；数据：`SYNTHETIC_REGRESSION`。
- API：`POST /api/v1/governance/clauses`；`PUT /api/v1/governance/clauses/{clause_id}`
- 角色：ADMIN、EDITOR。
- 前提：合成条款和编辑令牌；按fixture隔离元库与源库，无真实密钥和开发库。
- 操作：CRUD分页、过期/缺令牌更新。
- 预期：分页搜索准确，过期及缺If-Match拒绝
- 测试与断言：
  - `server/tests/test_m4_clauses.py:73`，`test_crud_paging_and_search`；1个精确nodeid，17处断言/异常预期。
  - `server/tests/test_m4_clauses.py:235`，`test_revision_conflict_and_missing_if_match`；1个精确nodeid，4处断言/异常预期。
- 精确nodeid：
  - `tests/test_m4_clauses.py::test_crud_paging_and_search`
  - `tests/test_m4_clauses.py::test_revision_conflict_and_missing_if_match`
- 源文件：`server/app/api/v1/clauses.py`；`server/app/core/db.py`。
- 证据：`docs/acceptance-runs/2026-12-05/backend/existing-full-outcomes.jsonl`。
- 覆盖限制：仅覆盖列明测试函数与固定断言；未测量分支覆盖率，角色成功路径见各测试实际范围，真实知识资料与真实外部服务另计

### BK-F-056 · C · 文档重复与失败索引保护

- 实现：`IMPLEMENTED`；执行：`PASS`；断言：`ASSERTION_VERIFIED`；数据：`SYNTHETIC_REGRESSION`。
- API：`POST /api/v1/knowledge-bases/{kb_id}/documents`；`POST /api/v1/knowledge-bases/{kb_id}/documents/{document_id}/reprocess`
- 角色：ADMIN、EDITOR。
- 前提：旧active index及重复字节/失败重处理；按fixture隔离元库与源库，无真实密钥和开发库。
- 操作：重复上传及重处理失败。
- 预期：hash幂等，失败保留旧索引；初次嵌入失败仍有关键词索引
- 测试与断言：
  - `server/tests/test_knowledge_service.py:109`，`test_duplicate_raw_hash_and_committed_queue`；1个精确nodeid，5处断言/异常预期。
  - `server/tests/test_knowledge_service.py:183`，`test_failed_reparse_retains_old_index`；1个精确nodeid，3处断言/异常预期。
  - `server/tests/test_knowledge_service.py:211`，`test_first_embedding_failure_keeps_keyword_but_retry_preserves_old`；1个精确nodeid，5处断言/异常预期。
- 精确nodeid：
  - `tests/test_knowledge_service.py::test_duplicate_raw_hash_and_committed_queue`
  - `tests/test_knowledge_service.py::test_failed_reparse_retains_old_index`
  - `tests/test_knowledge_service.py::test_first_embedding_failure_keeps_keyword_but_retry_preserves_old`
- 源文件：`server/app/api/v1/knowledge.py`；`server/app/core/db.py`；`server/app/core/errors.py`；`server/app/domain/ai_model_service.py`；`server/app/domain/knowledge_parser.py`。
- 证据：`docs/acceptance-runs/2026-12-05/backend/snapshot-knowledge-outcomes.jsonl`。
- 覆盖限制：仅覆盖列明测试函数与固定断言；未测量分支覆盖率，角色成功路径见各测试实际范围，真实知识资料与真实外部服务另计

### BK-F-057 · C · 归档与晚到worker隔离

- 实现：`IMPLEMENTED`；执行：`PASS`；断言：`ASSERTION_VERIFIED`；数据：`SYNTHETIC_REGRESSION`。
- API：`POST /api/v1/knowledge-bases/{kb_id}/documents/{document_id}/archive`；`POST /api/v1/knowledge-bases/{kb_id}/documents/{document_id}/restore`
- 角色：ADMIN、EDITOR。
- 前提：活动索引及在途/失效任务；按fixture隔离元库与源库，无真实密钥和开发库。
- 操作：归档/新代次/取消后晚到提交。
- 预期：晚到不发布新active index，归档/代次/取消优先
- 测试与断言：
  - `server/tests/test_knowledge_service.py:277`，`test_archive_restore_fences_inflight_index`；2个精确nodeid，4处断言/异常预期。
  - `server/tests/test_knowledge_service.py:315`，`test_new_generation_and_expired_lease_fence_stale_workers`；1个精确nodeid，6处断言/异常预期。
  - `server/tests/test_knowledge_service.py:541`，`test_cancellation_wins_before_publication_commit`；1个精确nodeid，4处断言/异常预期。
- 精确nodeid：
  - `tests/test_knowledge_service.py::test_archive_restore_fences_inflight_index[False]`
  - `tests/test_knowledge_service.py::test_archive_restore_fences_inflight_index[True]`
  - `tests/test_knowledge_service.py::test_cancellation_wins_before_publication_commit`
  - `tests/test_knowledge_service.py::test_new_generation_and_expired_lease_fence_stale_workers`
- 源文件：`server/app/api/v1/knowledge.py`；`server/app/core/db.py`；`server/app/core/errors.py`；`server/app/domain/ai_model_service.py`；`server/app/domain/knowledge_parser.py`。
- 证据：`docs/acceptance-runs/2026-12-05/backend/snapshot-knowledge-outcomes.jsonl`。
- 覆盖限制：仅覆盖列明测试函数与固定断言；未测量分支覆盖率，角色成功路径见各测试实际范围，真实知识资料与真实外部服务另计

### BK-F-058 · C · 检索原文位置与错库

- 实现：`IMPLEMENTED`；执行：`PASS`；断言：`ASSERTION_VERIFIED`；数据：`SYNTHETIC_REGRESSION`。
- API：`GET /api/v1/knowledge-bases/{kb_id}/evidence/{chunk_id}`；`POST /api/v1/knowledge-bases/{kb_id}/search`
- 角色：ADMIN、EDITOR、VIEWER。
- 前提：两个知识库及固定合成段落；按fixture隔离元库与源库，无真实密钥和开发库。
- 操作：检索取证、错库读、归档。
- 预期：offset截取原文一致，错库404，归档不进检索
- 测试与断言：
  - `server/tests/test_knowledge_retrieval.py:143`，`test_keyword_evidence_exact_location_archive_and_wrong_base`；1个精确nodeid，8处断言/异常预期。
- 精确nodeid：
  - `tests/test_knowledge_retrieval.py::test_keyword_evidence_exact_location_archive_and_wrong_base`
- 源文件：`server/app/api/v1/knowledge_retrieval.py`；`server/app/core/db.py`；`server/app/core/error_codes.py`；`server/app/core/errors.py`；`server/app/core/knowledge_ai.py`；`server/app/domain/account_service.py`；`server/app/domain/ai_model_service.py`；`server/app/domain/knowledge_answering.py`；`server/app/domain/knowledge_embedding.py`；`server/app/domain/knowledge_retrieval.py`；`server/app/domain/knowledge_service.py`。
- 证据：`docs/acceptance-runs/2026-12-05/backend/snapshot-knowledge-outcomes.jsonl`。
- 覆盖限制：仅覆盖列明测试函数与固定断言；未测量分支覆盖率，角色成功路径见各测试实际范围，真实知识资料与真实外部服务另计

### BK-F-059 · C · 人工关联固定graph不造事实

- 实现：`IMPLEMENTED`；执行：`PASS`；断言：`ASSERTION_VERIFIED`；数据：`SYNTHETIC_REGRESSION`。
- API：`GET /api/v1/knowledge-bases/graph-evidence`；`POST /api/v1/knowledge-bases/{kb_id}/evidence/{chunk_id}/links`
- 角色：ADMIN、EDITOR、VIEWER。
- 前提：文档chunk及历史graph事实；按fixture隔离元库与源库，无真实密钥和开发库。
- 操作：建人工链接再切graph/归档。
- 预期：链接固定版本、不生成新事实，失效/归档重验
- 测试与断言：
  - `server/tests/test_knowledge_retrieval.py:311`，`test_manual_graph_reference_is_version_pinned_and_not_a_new_fact`；1个精确nodeid，10处断言/异常预期。
  - `server/tests/test_knowledge_retrieval.py:495`，`test_graph_references_recheck_historical_and_archived_state`；6个精确nodeid，18处断言/异常预期。
- 精确nodeid：
  - `tests/test_knowledge_retrieval.py::test_graph_references_recheck_historical_and_archived_state[False-base_archive]`
  - `tests/test_knowledge_retrieval.py::test_graph_references_recheck_historical_and_archived_state[False-document_archive]`
  - `tests/test_knowledge_retrieval.py::test_graph_references_recheck_historical_and_archived_state[False-reprocess]`
  - `tests/test_knowledge_retrieval.py::test_graph_references_recheck_historical_and_archived_state[True-base_archive]`
  - `tests/test_knowledge_retrieval.py::test_graph_references_recheck_historical_and_archived_state[True-document_archive]`
  - `tests/test_knowledge_retrieval.py::test_graph_references_recheck_historical_and_archived_state[True-reprocess]`
  - `tests/test_knowledge_retrieval.py::test_manual_graph_reference_is_version_pinned_and_not_a_new_fact`
- 源文件：`server/app/api/v1/knowledge_retrieval.py`；`server/app/core/db.py`；`server/app/core/error_codes.py`；`server/app/core/errors.py`；`server/app/core/knowledge_ai.py`；`server/app/domain/account_service.py`；`server/app/domain/ai_model_service.py`；`server/app/domain/knowledge_answering.py`；`server/app/domain/knowledge_embedding.py`；`server/app/domain/knowledge_retrieval.py`；`server/app/domain/knowledge_service.py`。
- 证据：`docs/acceptance-runs/2026-12-05/backend/snapshot-knowledge-outcomes.jsonl`。
- 覆盖限制：仅覆盖列明测试函数与固定断言；未测量分支覆盖率，角色成功路径见各测试实际范围，真实知识资料与真实外部服务另计

### BK-F-060 · C · 模型协议与候选索引指纹

- 实现：`IMPLEMENTED`；执行：`PASS`；断言：`ASSERTION_VERIFIED`；数据：`SYNTHETIC_MODEL_PROTOCOL`。
- API：`POST /api/v1/knowledge-bases/{kb_id}/answer`；`POST /api/v1/knowledge-bases/{kb_id}/search`
- 角色：ADMIN、EDITOR、VIEWER。
- 前提：合成默认CHAT/EMBEDDING和MockTransport；按fixture隔离元库与源库，无真实密钥和开发库。
- 操作：调用中切模型默认。
- 预期：所选协议与捕获指纹保持，变更阻止旧索引发布，旧索引保留；非真实效果
- 测试与断言：
  - `server/tests/test_ai_model_runtime.py:122`，`test_database_defaults_drive_embedding_and_chat_transport`；1个精确nodeid，11处断言/异常预期。
  - `server/tests/test_ai_model_runtime.py:194`，`test_query_await_switch_uses_captured_fingerprint_for_candidates_and_response`；2个精确nodeid，11处断言/异常预期。
  - `server/tests/test_ai_model_runtime.py:265`，`test_worker_switch_fails_before_next_batch_or_publish_and_keeps_old_index`；8个精确nodeid，12处断言/异常预期。
- 精确nodeid：
  - `tests/test_ai_model_runtime.py::test_database_defaults_drive_embedding_and_chat_transport`
  - `tests/test_ai_model_runtime.py::test_query_await_switch_uses_captured_fingerprint_for_candidates_and_response[False]`
  - `tests/test_ai_model_runtime.py::test_query_await_switch_uses_captured_fingerprint_for_candidates_and_response[True]`
  - `tests/test_ai_model_runtime.py::test_worker_switch_fails_before_next_batch_or_publish_and_keeps_old_index[credential-1]`
  - `tests/test_ai_model_runtime.py::test_worker_switch_fails_before_next_batch_or_publish_and_keeps_old_index[credential-40]`
  - `tests/test_ai_model_runtime.py::test_worker_switch_fails_before_next_batch_or_publish_and_keeps_old_index[disabled-1]`
  - `tests/test_ai_model_runtime.py::test_worker_switch_fails_before_next_batch_or_publish_and_keeps_old_index[disabled-40]`
  - `tests/test_ai_model_runtime.py::test_worker_switch_fails_before_next_batch_or_publish_and_keeps_old_index[selection-1]`
  - `tests/test_ai_model_runtime.py::test_worker_switch_fails_before_next_batch_or_publish_and_keeps_old_index[selection-40]`
  - `tests/test_ai_model_runtime.py::test_worker_switch_fails_before_next_batch_or_publish_and_keeps_old_index[version-1]`
  - `tests/test_ai_model_runtime.py::test_worker_switch_fails_before_next_batch_or_publish_and_keeps_old_index[version-40]`
- 源文件：`server/app/api/v1/knowledge_retrieval.py`；`server/app/core/config.py`；`server/app/core/db.py`；`server/app/core/error_codes.py`；`server/app/core/errors.py`；`server/app/core/knowledge_ai.py`；`server/app/domain/ai_model_service.py`；`server/app/domain/knowledge_answering.py`；`server/app/domain/knowledge_embedding.py`；`server/app/domain/knowledge_parser.py`；`server/app/domain/knowledge_retrieval.py`；`server/app/domain/knowledge_service.py`。
- 证据：`docs/acceptance-runs/2026-12-05/backend/snapshot-knowledge-outcomes.jsonl`。
- 覆盖限制：仅覆盖列明测试函数与固定断言；未测量分支覆盖率，角色成功路径见各测试实际范围，真实知识资料与真实外部服务另计

### BK-F-061 · C · 问答原文与伪造引用拒绝

- 实现：`IMPLEMENTED`；执行：`PASS`；断言：`ASSERTION_VERIFIED`；数据：`SYNTHETIC_MODEL_PROTOCOL`。
- API：`POST /api/v1/knowledge-bases/{kb_id}/answer`
- 角色：ADMIN、EDITOR、VIEWER。
- 前提：固定段落与伪造citation；按fixture隔离元库与源库，无真实密钥和开发库。
- 操作：解析问答及无证据请求。
- 预期：仅精确原文摘录；未知/伪造引用拒绝，无证据不调用模型
- 测试与断言：
  - `server/tests/test_knowledge_answering.py:26`，`test_answer_returns_only_exact_excerpts_not_generated_claims`；1个精确nodeid，3处断言/异常预期。
  - `server/tests/test_knowledge_answering.py:40`，`test_no_evidence_does_not_call_model`；1个精确nodeid，2处断言/异常预期。
  - `server/tests/test_knowledge_answering.py:56`，`test_unknown_or_invented_citations_fail_closed`；4个精确nodeid，2处断言/异常预期。
- 精确nodeid：
  - `tests/test_knowledge_answering.py::test_answer_returns_only_exact_excerpts_not_generated_claims`
  - `tests/test_knowledge_answering.py::test_no_evidence_does_not_call_model`
  - `tests/test_knowledge_answering.py::test_unknown_or_invented_citations_fail_closed[citation0]`
  - `tests/test_knowledge_answering.py::test_unknown_or_invented_citations_fail_closed[citation1]`
  - `tests/test_knowledge_answering.py::test_unknown_or_invented_citations_fail_closed[citation2]`
  - `tests/test_knowledge_answering.py::test_unknown_or_invented_citations_fail_closed[citation3]`
- 源文件：`server/app/api/v1/knowledge_retrieval.py`；`server/app/core/db.py`；`server/app/core/error_codes.py`；`server/app/core/errors.py`；`server/app/core/knowledge_ai.py`；`server/app/domain/ai_model_service.py`；`server/app/domain/knowledge_answering.py`；`server/app/domain/knowledge_embedding.py`；`server/app/domain/knowledge_parser.py`；`server/app/domain/knowledge_ranking.py`；`server/app/domain/knowledge_retrieval.py`；`server/app/domain/knowledge_service.py`。
- 证据：`docs/acceptance-runs/2026-12-05/backend/snapshot-knowledge-outcomes.jsonl`。
- 覆盖限制：仅覆盖列明测试函数与固定断言；未测量分支覆盖率，角色成功路径见各测试实际范围，真实知识资料与真实外部服务另计

### BK-F-062 · D · 注册默认关闭且不能提权

- 实现：`IMPLEMENTED`；执行：`PASS`；断言：`ASSERTION_VERIFIED`；数据：`SYNTHETIC_REGRESSION`。
- API：`GET /api/v1/auth/config`；`POST /api/v1/auth/register`
- 角色：ANONYMOUS_OR_SESSION_CONTRACT。
- 前提：独立账号库及关闭/开启注册；按fixture隔离元库与源库，无真实密钥和开发库。
- 操作：匿名注册。
- 预期：默认403不建账号，开启仅VIEWER
- 测试与断言：
  - `server/tests/test_account.py:180`，`test_public_registration_is_closed_by_default`；1个精确nodeid，4处断言/异常预期。
  - `server/tests/test_account.py:198`，`test_public_registration_creates_viewer_when_enabled`；1个精确nodeid，5处断言/异常预期。
- 精确nodeid：
  - `tests/test_account.py::test_public_registration_creates_viewer_when_enabled`
  - `tests/test_account.py::test_public_registration_is_closed_by_default`
- 源文件：`server/app/api/v1/auth.py`；`server/app/core/config.py`；`server/app/core/db.py`；`server/app/core/error_codes.py`；`server/app/core/errors.py`。
- 证据：`docs/acceptance-runs/2026-12-05/backend/existing-full-outcomes.jsonl`。
- 覆盖限制：仅覆盖列明测试函数与固定断言；未测量分支覆盖率，角色成功路径见各测试实际范围，真实知识资料与真实外部服务另计

### BK-F-063 · D · 刷新重放和注销撤销

- 实现：`IMPLEMENTED`；执行：`PASS`；断言：`ASSERTION_VERIFIED`；数据：`SYNTHETIC_REGRESSION`。
- API：`POST /api/v1/auth/logout`；`POST /api/v1/auth/refresh`
- 角色：ADMIN、ANONYMOUS_OR_SESSION_CONTRACT、EDITOR、VIEWER。
- 前提：有效访问/刷新令牌；按fixture隔离元库与源库，无真实密钥和开发库。
- 操作：刷新重放注销。
- 预期：刷新轮转重放拒绝，注销同时撤销两类令牌，缺body仍撤销
- 测试与断言：
  - `server/tests/test_account.py:383`，`test_refresh_rotates_and_replay_is_rejected`；1个精确nodeid，7处断言/异常预期。
  - `server/tests/test_account.py:491`，`test_logout_revokes_both_tokens`；1个精确nodeid，5处断言/异常预期。
  - `server/tests/test_account.py:519`，`test_logout_without_body_still_revokes_access_token`；1个精确nodeid，4处断言/异常预期。
- 精确nodeid：
  - `tests/test_account.py::test_logout_revokes_both_tokens`
  - `tests/test_account.py::test_logout_without_body_still_revokes_access_token`
  - `tests/test_account.py::test_refresh_rotates_and_replay_is_rejected`
- 源文件：`server/app/api/v1/auth.py`；`server/app/core/config.py`；`server/app/core/db.py`；`server/app/core/error_codes.py`；`server/app/core/errors.py`。
- 证据：`docs/acceptance-runs/2026-12-05/backend/existing-full-outcomes.jsonl`。
- 覆盖限制：仅覆盖列明测试函数与固定断言；未测量分支覆盖率，角色成功路径见各测试实际范围，真实知识资料与真实外部服务另计

### BK-F-064 · D · 自助改密及管理员防自锁

- 实现：`IMPLEMENTED`；执行：`PASS`；断言：`ASSERTION_VERIFIED`；数据：`SYNTHETIC_REGRESSION`。
- API：`PATCH /api/v1/users/{user_id}`；`PUT /api/v1/users/me/password`
- 角色：ADMIN、EDITOR、VIEWER。
- 前提：当前/其它会话及ADMIN；按fixture隔离元库与源库，无真实密钥和开发库。
- 操作：自助改密、自禁用/降权、发重置链接。
- 预期：保当前撤其它会话，ADMIN不能锁死自己，重置仅ADMIN且排除自己
- 测试与断言：
  - `server/tests/test_account.py:571`，`test_change_password_keeps_current_session_and_kills_others`；1个精确nodeid，14处断言/异常预期。
  - `server/tests/test_account.py:1096`，`test_reset_link_requires_admin_and_excludes_self`；1个精确nodeid，4处断言/异常预期。
  - `server/tests/test_account.py:1338`，`test_admin_cannot_lock_itself_out`；1个精确nodeid，4处断言/异常预期。
- 精确nodeid：
  - `tests/test_account.py::test_admin_cannot_lock_itself_out`
  - `tests/test_account.py::test_change_password_keeps_current_session_and_kills_others`
  - `tests/test_account.py::test_reset_link_requires_admin_and_excludes_self`
- 源文件：`server/app/api/v1/accounts.py`；`server/app/core/config.py`；`server/app/core/db.py`；`server/app/core/error_codes.py`；`server/app/core/errors.py`。
- 证据：`docs/acceptance-runs/2026-12-05/backend/existing-full-outcomes.jsonl`。
- 覆盖限制：仅覆盖列明测试函数与固定断言；未测量分支覆盖率，角色成功路径见各测试实际范围，真实知识资料与真实外部服务另计

### BK-F-065 · D · 浏览器origin及CSRF

- 实现：`IMPLEMENTED`；执行：`PASS`；断言：`ASSERTION_VERIFIED`；数据：`SYNTHETIC_REGRESSION`。
- API：`POST /api/v1/auth/browser/login`；`POST /api/v1/auth/browser/refresh`
- 角色：ANONYMOUS_OR_SESSION_CONTRACT。
- 前提：合成会话及明确HTTPS origin；按fixture隔离元库与源库，无真实密钥和开发库。
- 操作：错误origin/重复缺CSRF请求。
- 预期：严格拒绝且无写副作用，JSON仅access，刷新cookie不暴露
- 测试与断言：
  - `server/tests/test_browser_session.py:267`，`test_browser_operations_require_exact_origin_and_csrf_without_side_effects`；25个精确nodeid，4处断言/异常预期。
  - `server/tests/test_browser_session.py:814`，`test_browser_openapi_declares_access_only_and_required_headers`；5个精确nodeid，4处断言/异常预期。
- 精确nodeid：
  - `tests/test_browser_session.py::test_browser_openapi_declares_access_only_and_required_headers[POST-login]`
  - `tests/test_browser_session.py::test_browser_openapi_declares_access_only_and_required_headers[POST-logout]`
  - `tests/test_browser_session.py::test_browser_openapi_declares_access_only_and_required_headers[POST-refresh]`
  - `tests/test_browser_session.py::test_browser_openapi_declares_access_only_and_required_headers[POST-register]`
  - `tests/test_browser_session.py::test_browser_openapi_declares_access_only_and_required_headers[PUT-password]`
  - `tests/test_browser_session.py::test_browser_operations_require_exact_origin_and_csrf_without_side_effects[headers0-422-POST-login]`
  - `tests/test_browser_session.py::test_browser_operations_require_exact_origin_and_csrf_without_side_effects[headers0-422-POST-logout]`
  - `tests/test_browser_session.py::test_browser_operations_require_exact_origin_and_csrf_without_side_effects[headers0-422-POST-refresh]`
  - `tests/test_browser_session.py::test_browser_operations_require_exact_origin_and_csrf_without_side_effects[headers0-422-POST-register]`
  - `tests/test_browser_session.py::test_browser_operations_require_exact_origin_and_csrf_without_side_effects[headers0-422-PUT-password]`
  - `tests/test_browser_session.py::test_browser_operations_require_exact_origin_and_csrf_without_side_effects[headers1-422-POST-login]`
  - `tests/test_browser_session.py::test_browser_operations_require_exact_origin_and_csrf_without_side_effects[headers1-422-POST-logout]`
  - `tests/test_browser_session.py::test_browser_operations_require_exact_origin_and_csrf_without_side_effects[headers1-422-POST-refresh]`
  - `tests/test_browser_session.py::test_browser_operations_require_exact_origin_and_csrf_without_side_effects[headers1-422-POST-register]`
  - `tests/test_browser_session.py::test_browser_operations_require_exact_origin_and_csrf_without_side_effects[headers1-422-PUT-password]`
  - `tests/test_browser_session.py::test_browser_operations_require_exact_origin_and_csrf_without_side_effects[headers2-403-POST-login]`
  - `tests/test_browser_session.py::test_browser_operations_require_exact_origin_and_csrf_without_side_effects[headers2-403-POST-logout]`
  - `tests/test_browser_session.py::test_browser_operations_require_exact_origin_and_csrf_without_side_effects[headers2-403-POST-refresh]`
  - `tests/test_browser_session.py::test_browser_operations_require_exact_origin_and_csrf_without_side_effects[headers2-403-POST-register]`
  - `tests/test_browser_session.py::test_browser_operations_require_exact_origin_and_csrf_without_side_effects[headers2-403-PUT-password]`
  - `tests/test_browser_session.py::test_browser_operations_require_exact_origin_and_csrf_without_side_effects[headers3-403-POST-login]`
  - `tests/test_browser_session.py::test_browser_operations_require_exact_origin_and_csrf_without_side_effects[headers3-403-POST-logout]`
  - `tests/test_browser_session.py::test_browser_operations_require_exact_origin_and_csrf_without_side_effects[headers3-403-POST-refresh]`
  - `tests/test_browser_session.py::test_browser_operations_require_exact_origin_and_csrf_without_side_effects[headers3-403-POST-register]`
  - `tests/test_browser_session.py::test_browser_operations_require_exact_origin_and_csrf_without_side_effects[headers3-403-PUT-password]`
  - `tests/test_browser_session.py::test_browser_operations_require_exact_origin_and_csrf_without_side_effects[headers4-403-POST-login]`
  - `tests/test_browser_session.py::test_browser_operations_require_exact_origin_and_csrf_without_side_effects[headers4-403-POST-logout]`
  - `tests/test_browser_session.py::test_browser_operations_require_exact_origin_and_csrf_without_side_effects[headers4-403-POST-refresh]`
  - `tests/test_browser_session.py::test_browser_operations_require_exact_origin_and_csrf_without_side_effects[headers4-403-POST-register]`
  - `tests/test_browser_session.py::test_browser_operations_require_exact_origin_and_csrf_without_side_effects[headers4-403-PUT-password]`
- 源文件：`server/app/api/v1/browser_auth.py`；`server/app/core/config.py`；`server/app/core/db.py`；`server/app/core/error_codes.py`；`server/app/core/errors.py`。
- 证据：`docs/acceptance-runs/2026-12-05/backend/existing-full-outcomes.jsonl`。
- 覆盖限制：仅覆盖列明测试函数与固定断言；未测量分支覆盖率，角色成功路径见各测试实际范围，真实知识资料与真实外部服务另计

### BK-F-066 · D · 模型管理权限与脱敏

- 实现：`IMPLEMENTED`；执行：`PASS`；断言：`ASSERTION_VERIFIED`；数据：`SYNTHETIC_MODEL_PROTOCOL`。
- API：`POST /api/v1/ai/model-configs`；`PUT /api/v1/ai/model-defaults/{capability}`
- 角色：ADMIN。
- 前提：三角色及合成key；按fixture隔离元库与源库，无真实密钥和开发库。
- 操作：管理模型配置/默认。
- 预期：仅ADMIN可管理，凭据加密且不回传，修订冲突被拒绝
- 测试与断言：
  - `server/tests/test_ai_model_configs.py:130`，`test_admin_crud_encrypts_and_never_returns_secret`；1个精确nodeid，14处断言/异常预期。
  - `server/tests/test_ai_model_configs.py:307`，`test_revisions_defaults_permissions_and_restart_persistence`；1个精确nodeid，12处断言/异常预期。
- 精确nodeid：
  - `tests/test_ai_model_configs.py::test_admin_crud_encrypts_and_never_returns_secret`
  - `tests/test_ai_model_configs.py::test_revisions_defaults_permissions_and_restart_persistence`
- 源文件：`server/app/api/v1/ai_model_configs.py`；`server/app/core/crypto.py`；`server/app/core/db.py`；`server/app/domain/account_service.py`；`server/app/domain/ai_model_service.py`。
- 证据：`docs/acceptance-runs/2026-12-05/backend/existing-full-outcomes.jsonl`。
- 覆盖限制：仅覆盖列明测试函数与固定断言；未测量分支覆盖率，角色成功路径见各测试实际范围，真实知识资料与真实外部服务另计

### BK-F-067 · A · 运行报告冻结和脱敏

- 实现：`IMPLEMENTED`；执行：`PASS`；断言：`ASSERTION_VERIFIED`；数据：`SYNTHETIC_REGRESSION`。
- API：`GET /api/v1/extraction/runs/{run_id}/export`
- 角色：ADMIN、EDITOR、VIEWER。
- 前提：历史成功与失败/取消运行；按fixture隔离元库与源库，无真实密钥和开发库。
- 操作：导出报告。
- 预期：固定运行口径，不含凭据/raw error/源行，失败取消不伪造publication
- 测试与断言：
  - `server/tests/test_m4_run_export.py:123`，`test_historical_report_ignores_current_mapping_and_graph`；1个精确nodeid，6处断言/异常预期。
  - `server/tests/test_m4_run_export.py:147`，`test_failed_and_cancelled_runs_never_export_a_publication`；2个精确nodeid，4处断言/异常预期。
  - `server/tests/test_m4_run_export.py:177`，`test_export_allowlist_excludes_credentials_raw_errors_and_rows`；1个精确nodeid，6处断言/异常预期。
- 精确nodeid：
  - `tests/test_m4_run_export.py::test_export_allowlist_excludes_credentials_raw_errors_and_rows`
  - `tests/test_m4_run_export.py::test_failed_and_cancelled_runs_never_export_a_publication[CANCELLED]`
  - `tests/test_m4_run_export.py::test_failed_and_cancelled_runs_never_export_a_publication[FAILED]`
  - `tests/test_m4_run_export.py::test_historical_report_ignores_current_mapping_and_graph`
- 源文件：`server/app/api/v1/extraction.py`；`server/app/core/db.py`；`server/app/domain/extraction_service.py`；`server/app/domain/extraction_task_service.py`；`server/app/domain/run_export_service.py`；`server/app/domain/run_type_statistics.py`；`server/app/semantics/rules.py`。
- 证据：`docs/acceptance-runs/2026-12-05/backend/existing-full-outcomes.jsonl`。
- 覆盖限制：仅覆盖列明测试函数与固定断言；未测量分支覆盖率，角色成功路径见各测试实际范围，真实知识资料与真实外部服务另计

### BK-F-068 · E · AI建模复核与原子应用

- 实现：`IMPLEMENTED`；执行：`PASS`；断言：`ASSERTION_VERIFIED`；数据：`SYNTHETIC_MODEL_PROTOCOL`。
- API：`POST /api/v1/ai/ontology-modeling/proposals`；`POST /api/v1/ai/ontology-modeling/proposals/{proposal_id}/apply`
- 角色：ADMIN、EDITOR。
- 前提：固定上下文及合成候选，人工复核；按fixture隔离元库与源库，无真实密钥和开发库。
- 操作：生成、审查、改上下文、应用。
- 预期：过期/伪造证据拒绝，复核后原子写入，幂等回执不重复资产
- 测试与断言：
  - `server/tests/test_ontology_modeling_api.py:212`，`test_generation_review_atomic_apply_and_idempotent_receipt`；1个精确nodeid，12处断言/异常预期。
  - `server/tests/test_ontology_modeling_api.py:386`，`test_generation_context_change_rejects_stale_model_result`；1个精确nodeid，1处断言/异常预期。
  - `server/tests/test_ontology_modeling_api.py:434`，`test_injection_remains_material_and_fabricated_evidence_blocks`；1个精确nodeid，4处断言/异常预期。
- 精确nodeid：
  - `tests/test_ontology_modeling_api.py::test_generation_context_change_rejects_stale_model_result`
  - `tests/test_ontology_modeling_api.py::test_generation_review_atomic_apply_and_idempotent_receipt`
  - `tests/test_ontology_modeling_api.py::test_injection_remains_material_and_fabricated_evidence_blocks`
- 源文件：`server/app/api/v1/ontology_modeling.py`；`server/app/core/ai_client.py`；`server/app/core/crypto.py`；`server/app/core/db.py`；`server/app/core/error_codes.py`；`server/app/core/errors.py`；`server/app/domain/account_service.py`；`server/app/domain/ai_model_service.py`；`server/app/domain/iri_service.py`；`server/app/domain/ontology_modeling_apply.py`；`server/app/domain/ontology_modeling_context.py`；`server/app/domain/ontology_modeling_prompts.py`；`server/app/domain/ontology_service.py`；`server/app/semantics/modeling.py`；`server/app/semantics/rdflib_modeling.py`。
- 证据：`docs/acceptance-runs/2026-12-05/backend/existing-full-outcomes.jsonl`。
- 覆盖限制：仅覆盖列明测试函数与固定断言；未测量分支覆盖率，角色成功路径见各测试实际范围，真实知识资料与真实外部服务另计

### BK-F-069 · E · 抽取和证据归属调用方回滚

- 实现：`IMPLEMENTED`；执行：`PASS`；断言：`ASSERTION_VERIFIED`；数据：`SYNTHETIC_REGRESSION`。
- API：`POST /api/v1/extraction/runs`
- 角色：ADMIN、EDITOR。
- 前提：旧成功graph、调用方事务及故障注入；按fixture隔离元库与源库，无真实密钥和开发库。
- 操作：运行后回滚或真实阶段失败。
- 预期：候选事实、证据与current共同回滚，旧证据保持
- 测试与断言：
  - `server/tests/test_evidence.py:172`，`test_run_publication_and_evidence_follow_caller_rollback`；2个精确nodeid，18处断言/异常预期。
  - `server/tests/test_evidence.py:234`，`test_real_stage_failure_rolls_back_candidate_and_preserves_previous_evidence`；2个精确nodeid，16处断言/异常预期。
- 精确nodeid：
  - `tests/test_evidence.py::test_real_stage_failure_rolls_back_candidate_and_preserves_previous_evidence[publication]`
  - `tests/test_evidence.py::test_real_stage_failure_rolls_back_candidate_and_preserves_previous_evidence[source_evidence]`
  - `tests/test_evidence.py::test_run_publication_and_evidence_follow_caller_rollback[False]`
  - `tests/test_evidence.py::test_run_publication_and_evidence_follow_caller_rollback[True]`
- 源文件：`server/app/api/v1/extraction.py`；`server/app/core/db.py`；`server/app/core/error_codes.py`；`server/app/core/errors.py`；`server/app/domain/evidence_service.py`；`server/app/domain/extraction_service.py`；`server/app/domain/extraction_task_service.py`；`server/app/domain/mapping_service.py`；`server/app/domain/metadata_service.py`；`server/app/domain/run_export_service.py`；`server/app/domain/run_type_statistics.py`；`server/app/domain/source_service.py`；`server/app/semantics/rdflib_rules.py`；`server/app/semantics/rules.py`。
- 证据：`docs/acceptance-runs/2026-12-05/backend/existing-full-outcomes.jsonl`。
- 覆盖限制：仅覆盖列明测试函数与固定断言；未测量分支覆盖率，角色成功路径见各测试实际范围，真实知识资料与真实外部服务另计

## API逐操作对账

盘点覆盖率229/229；授权拒绝334个nodeid。以下functional_status全部NOT_RUN，表示未为每个API取得完整正向业务成功验收。对应业务断言仅在前面的BUSINESS_SCENARIO计数。

| 本次ID     | API入口                                                                             | authorization_status | functional_status |
| ---------- | ----------------------------------------------------------------------------------- | -------------------- | ----------------- |
| BK-API-001 | `POST /api/v1/ai/documents/extract`                                                 | PASS                 | NOT_RUN           |
| BK-API-002 | `POST /api/v1/ai/mappings/{mapping_id}/suggest-mapping`                             | PASS                 | NOT_RUN           |
| BK-API-003 | `GET /api/v1/ai/model-configs`                                                      | PASS                 | NOT_RUN           |
| BK-API-004 | `POST /api/v1/ai/model-configs`                                                     | PASS                 | NOT_RUN           |
| BK-API-005 | `DELETE /api/v1/ai/model-configs/{config_id}`                                       | PASS                 | NOT_RUN           |
| BK-API-006 | `GET /api/v1/ai/model-configs/{config_id}`                                          | PASS                 | NOT_RUN           |
| BK-API-007 | `PUT /api/v1/ai/model-configs/{config_id}`                                          | PASS                 | NOT_RUN           |
| BK-API-008 | `GET /api/v1/ai/model-defaults`                                                     | PASS                 | NOT_RUN           |
| BK-API-009 | `PUT /api/v1/ai/model-defaults/{capability}`                                        | PASS                 | NOT_RUN           |
| BK-API-010 | `POST /api/v1/ai/ontologies/{ontology_id}/suggest-completion`                       | PASS                 | NOT_RUN           |
| BK-API-011 | `GET /api/v1/ai/ontology-modeling/applications/by-key`                              | PASS                 | NOT_RUN           |
| BK-API-012 | `GET /api/v1/ai/ontology-modeling/candidate-schema`                                 | PASS                 | NOT_RUN           |
| BK-API-013 | `GET /api/v1/ai/ontology-modeling/capabilities`                                     | PASS                 | NOT_RUN           |
| BK-API-014 | `GET /api/v1/ai/ontology-modeling/proposals`                                        | PASS                 | NOT_RUN           |
| BK-API-015 | `POST /api/v1/ai/ontology-modeling/proposals`                                       | PASS                 | NOT_RUN           |
| BK-API-016 | `GET /api/v1/ai/ontology-modeling/proposals/{proposal_id}`                          | PASS                 | NOT_RUN           |
| BK-API-017 | `POST /api/v1/ai/ontology-modeling/proposals/{proposal_id}/apply`                   | PASS                 | NOT_RUN           |
| BK-API-018 | `PUT /api/v1/ai/ontology-modeling/proposals/{proposal_id}/candidate`                | PASS                 | NOT_RUN           |
| BK-API-019 | `POST /api/v1/ai/ontology-modeling/proposals/{proposal_id}/discard`                 | PASS                 | NOT_RUN           |
| BK-API-020 | `GET /api/v1/ai/ontology-modeling/proposals/{proposal_id}/preview`                  | PASS                 | NOT_RUN           |
| BK-API-021 | `POST /api/v1/ai/ontology-modeling/proposals/{proposal_id}/validate`                | PASS                 | NOT_RUN           |
| BK-API-022 | `GET /api/v1/ai/suggestions`                                                        | PASS                 | NOT_RUN           |
| BK-API-023 | `GET /api/v1/ai/suggestions/{suggestion_id}`                                        | PASS                 | NOT_RUN           |
| BK-API-024 | `POST /api/v1/ai/suggestions/{suggestion_id}/apply`                                 | PASS                 | NOT_RUN           |
| BK-API-025 | `POST /api/v1/ai/suggestions/{suggestion_id}/discard`                               | PASS                 | NOT_RUN           |
| BK-API-026 | `GET /api/v1/asset-audit-logs`                                                      | PASS                 | NOT_RUN           |
| BK-API-027 | `GET /api/v1/audit-logs`                                                            | PASS                 | NOT_RUN           |
| BK-API-028 | `POST /api/v1/auth/browser/login`                                                   | NOT_RUN              | NOT_RUN           |
| BK-API-029 | `POST /api/v1/auth/browser/logout`                                                  | NOT_RUN              | NOT_RUN           |
| BK-API-030 | `PUT /api/v1/auth/browser/password`                                                 | NOT_RUN              | NOT_RUN           |
| BK-API-031 | `POST /api/v1/auth/browser/refresh`                                                 | NOT_RUN              | NOT_RUN           |
| BK-API-032 | `POST /api/v1/auth/browser/register`                                                | NOT_RUN              | NOT_RUN           |
| BK-API-033 | `GET /api/v1/auth/config`                                                           | NOT_RUN              | NOT_RUN           |
| BK-API-034 | `POST /api/v1/auth/forgot-password`                                                 | NOT_RUN              | NOT_RUN           |
| BK-API-035 | `POST /api/v1/auth/login`                                                           | NOT_RUN              | NOT_RUN           |
| BK-API-036 | `POST /api/v1/auth/logout`                                                          | PASS                 | NOT_RUN           |
| BK-API-037 | `GET /api/v1/auth/me`                                                               | PASS                 | NOT_RUN           |
| BK-API-038 | `POST /api/v1/auth/refresh`                                                         | NOT_RUN              | NOT_RUN           |
| BK-API-039 | `POST /api/v1/auth/register`                                                        | NOT_RUN              | NOT_RUN           |
| BK-API-040 | `POST /api/v1/auth/reset-password`                                                  | NOT_RUN              | NOT_RUN           |
| BK-API-041 | `GET /api/v1/dashboard/stats`                                                       | PASS                 | NOT_RUN           |
| BK-API-042 | `GET /api/v1/datasources`                                                           | PASS                 | NOT_RUN           |
| BK-API-043 | `POST /api/v1/datasources`                                                          | PASS                 | NOT_RUN           |
| BK-API-044 | `GET /api/v1/datasources/metadata/tables/{table_name}/references`                   | PASS                 | NOT_RUN           |
| BK-API-045 | `GET /api/v1/datasources/metadata/{snapshot_id}`                                    | PASS                 | NOT_RUN           |
| BK-API-046 | `POST /api/v1/datasources/preview`                                                  | PASS                 | NOT_RUN           |
| BK-API-047 | `POST /api/v1/datasources/test-connection`                                          | PASS                 | NOT_RUN           |
| BK-API-048 | `DELETE /api/v1/datasources/{ds_id}`                                                | PASS                 | NOT_RUN           |
| BK-API-049 | `GET /api/v1/datasources/{ds_id}`                                                   | PASS                 | NOT_RUN           |
| BK-API-050 | `PUT /api/v1/datasources/{ds_id}`                                                   | PASS                 | NOT_RUN           |
| BK-API-051 | `POST /api/v1/datasources/{ds_id}/metadata/capture`                                 | PASS                 | NOT_RUN           |
| BK-API-052 | `GET /api/v1/datasources/{ds_id}/metadata/latest`                                   | PASS                 | NOT_RUN           |
| BK-API-053 | `GET /api/v1/datasources/{ds_id}/metadata/snapshots`                                | PASS                 | NOT_RUN           |
| BK-API-054 | `POST /api/v1/datasources/{ds_id}/test-connection`                                  | PASS                 | NOT_RUN           |
| BK-API-055 | `GET /api/v1/domains`                                                               | PASS                 | NOT_RUN           |
| BK-API-056 | `POST /api/v1/domains`                                                              | PASS                 | NOT_RUN           |
| BK-API-057 | `DELETE /api/v1/domains/{domain_id}`                                                | PASS                 | NOT_RUN           |
| BK-API-058 | `GET /api/v1/domains/{domain_id}`                                                   | PASS                 | NOT_RUN           |
| BK-API-059 | `PUT /api/v1/domains/{domain_id}`                                                   | PASS                 | NOT_RUN           |
| BK-API-060 | `GET /api/v1/domains/{domain_id}/members`                                           | PASS                 | NOT_RUN           |
| BK-API-061 | `POST /api/v1/domains/{domain_id}/members`                                          | PASS                 | NOT_RUN           |
| BK-API-062 | `DELETE /api/v1/domains/{domain_id}/members/{member_id}`                            | PASS                 | NOT_RUN           |
| BK-API-063 | `POST /api/v1/domains/{domain_id}/publications`                                     | PASS                 | NOT_RUN           |
| BK-API-064 | `POST /api/v1/domains/{domain_id}/publish`                                          | PASS                 | NOT_RUN           |
| BK-API-065 | `GET /api/v1/domains/{domain_id}/publish-check`                                     | PASS                 | NOT_RUN           |
| BK-API-066 | `GET /api/v1/entity-types`                                                          | PASS                 | NOT_RUN           |
| BK-API-067 | `POST /api/v1/entity-types`                                                         | PASS                 | NOT_RUN           |
| BK-API-068 | `GET /api/v1/entity-types/page`                                                     | PASS                 | NOT_RUN           |
| BK-API-069 | `GET /api/v1/entity-types/stats`                                                    | PASS                 | NOT_RUN           |
| BK-API-070 | `DELETE /api/v1/entity-types/{type_id}`                                             | PASS                 | NOT_RUN           |
| BK-API-071 | `GET /api/v1/entity-types/{type_id}`                                                | PASS                 | NOT_RUN           |
| BK-API-072 | `PUT /api/v1/entity-types/{type_id}`                                                | PASS                 | NOT_RUN           |
| BK-API-073 | `POST /api/v1/entity-types/{type_id}/publish`                                       | PASS                 | NOT_RUN           |
| BK-API-074 | `PATCH /api/v1/entity-types/{type_id}/rename`                                       | PASS                 | NOT_RUN           |
| BK-API-075 | `POST /api/v1/entity-types/{type_id}/unpublish`                                     | PASS                 | NOT_RUN           |
| BK-API-076 | `GET /api/v1/entity-types/{type_id}/usages`                                         | PASS                 | NOT_RUN           |
| BK-API-077 | `GET /api/v1/extraction/entities`                                                   | PASS                 | NOT_RUN           |
| BK-API-078 | `GET /api/v1/extraction/entities/{iri}/detail`                                      | PASS                 | NOT_RUN           |
| BK-API-079 | `GET /api/v1/extraction/entity-detail`                                              | PASS                 | NOT_RUN           |
| BK-API-080 | `GET /api/v1/extraction/evidence`                                                   | PASS                 | NOT_RUN           |
| BK-API-081 | `GET /api/v1/extraction/evidence/fusion`                                            | PASS                 | NOT_RUN           |
| BK-API-082 | `GET /api/v1/extraction/evidence/fusion/{iri}`                                      | PASS                 | NOT_RUN           |
| BK-API-083 | `GET /api/v1/extraction/evidence/trace`                                             | PASS                 | NOT_RUN           |
| BK-API-084 | `GET /api/v1/extraction/evidence/trace/entity`                                      | PASS                 | NOT_RUN           |
| BK-API-085 | `GET /api/v1/extraction/evidence/trace/entity/{iri}`                                | PASS                 | NOT_RUN           |
| BK-API-086 | `GET /api/v1/extraction/evidence/trace/reverse`                                     | PASS                 | NOT_RUN           |
| BK-API-087 | `GET /api/v1/extraction/graph-view`                                                 | PASS                 | NOT_RUN           |
| BK-API-088 | `GET /api/v1/extraction/graph/current`                                              | PASS                 | NOT_RUN           |
| BK-API-089 | `GET /api/v1/extraction/graph/revisions`                                            | PASS                 | NOT_RUN           |
| BK-API-090 | `GET /api/v1/extraction/graph/{base_id}/diff/{target_id}`                           | PASS                 | NOT_RUN           |
| BK-API-091 | `GET /api/v1/extraction/graph/{graph_revision_id}/entities`                         | PASS                 | NOT_RUN           |
| BK-API-092 | `GET /api/v1/extraction/graph/{graph_revision_id}/layout-recommendations`           | PASS                 | NOT_RUN           |
| BK-API-093 | `GET /api/v1/extraction/graph/{graph_revision_id}/path`                             | PASS                 | NOT_RUN           |
| BK-API-094 | `POST /api/v1/extraction/graph/{graph_revision_id}/switch`                          | PASS                 | NOT_RUN           |
| BK-API-095 | `GET /api/v1/extraction/graph/{graph_revision_id}/triples`                          | PASS                 | NOT_RUN           |
| BK-API-096 | `GET /api/v1/extraction/runs`                                                       | PASS                 | NOT_RUN           |
| BK-API-097 | `POST /api/v1/extraction/runs`                                                      | PASS                 | NOT_RUN           |
| BK-API-098 | `GET /api/v1/extraction/runs/{run_id}`                                              | PASS                 | NOT_RUN           |
| BK-API-099 | `GET /api/v1/extraction/runs/{run_id}/export`                                       | PASS                 | NOT_RUN           |
| BK-API-100 | `GET /api/v1/extraction/runs/{run_id}/quarantine`                                   | PASS                 | NOT_RUN           |
| BK-API-101 | `GET /api/v1/extraction/runs/{run_id}/type-statistics`                              | PASS                 | NOT_RUN           |
| BK-API-102 | `GET /api/v1/extraction/tasks`                                                      | PASS                 | NOT_RUN           |
| BK-API-103 | `POST /api/v1/extraction/tasks`                                                     | PASS                 | NOT_RUN           |
| BK-API-104 | `GET /api/v1/extraction/tasks/page`                                                 | PASS                 | NOT_RUN           |
| BK-API-105 | `GET /api/v1/extraction/tasks/{task_id}`                                            | PASS                 | NOT_RUN           |
| BK-API-106 | `POST /api/v1/extraction/tasks/{task_id}/cancel`                                    | PASS                 | NOT_RUN           |
| BK-API-107 | `GET /api/v1/governance/clauses`                                                    | PASS                 | NOT_RUN           |
| BK-API-108 | `POST /api/v1/governance/clauses`                                                   | PASS                 | NOT_RUN           |
| BK-API-109 | `DELETE /api/v1/governance/clauses/{clause_id}`                                     | PASS                 | NOT_RUN           |
| BK-API-110 | `GET /api/v1/governance/clauses/{clause_id}`                                        | PASS                 | NOT_RUN           |
| BK-API-111 | `PUT /api/v1/governance/clauses/{clause_id}`                                        | PASS                 | NOT_RUN           |
| BK-API-112 | `GET /api/v1/governance/enum-dictionaries`                                          | PASS                 | NOT_RUN           |
| BK-API-113 | `POST /api/v1/governance/enum-dictionaries`                                         | PASS                 | NOT_RUN           |
| BK-API-114 | `DELETE /api/v1/governance/enum-dictionaries/{dictionary_id}`                       | PASS                 | NOT_RUN           |
| BK-API-115 | `GET /api/v1/governance/enum-dictionaries/{dictionary_id}`                          | PASS                 | NOT_RUN           |
| BK-API-116 | `PUT /api/v1/governance/enum-dictionaries/{dictionary_id}`                          | PASS                 | NOT_RUN           |
| BK-API-117 | `GET /api/v1/governance/enum-dictionaries/{dictionary_id}/references`               | PASS                 | NOT_RUN           |
| BK-API-118 | `GET /api/v1/governance/enum-dictionaries/{dictionary_id}/revisions`                | PASS                 | NOT_RUN           |
| BK-API-119 | `GET /api/v1/governance/enums`                                                      | PASS                 | NOT_RUN           |
| BK-API-120 | `POST /api/v1/governance/enums`                                                     | PASS                 | NOT_RUN           |
| BK-API-121 | `DELETE /api/v1/governance/enums/{dictionary_id}`                                   | PASS                 | NOT_RUN           |
| BK-API-122 | `GET /api/v1/governance/enums/{dictionary_id}`                                      | PASS                 | NOT_RUN           |
| BK-API-123 | `PUT /api/v1/governance/enums/{dictionary_id}`                                      | PASS                 | NOT_RUN           |
| BK-API-124 | `GET /api/v1/governance/enums/{dictionary_id}/references`                           | PASS                 | NOT_RUN           |
| BK-API-125 | `GET /api/v1/governance/enums/{dictionary_id}/revisions`                            | PASS                 | NOT_RUN           |
| BK-API-126 | `GET /api/v1/governance/rules`                                                      | PASS                 | NOT_RUN           |
| BK-API-127 | `POST /api/v1/governance/rules`                                                     | PASS                 | NOT_RUN           |
| BK-API-128 | `DELETE /api/v1/governance/rules/{rule_id}`                                         | PASS                 | NOT_RUN           |
| BK-API-129 | `GET /api/v1/governance/rules/{rule_id}`                                            | PASS                 | NOT_RUN           |
| BK-API-130 | `PUT /api/v1/governance/rules/{rule_id}`                                            | PASS                 | NOT_RUN           |
| BK-API-131 | `POST /api/v1/governance/rules/{rule_id}/test`                                      | PASS                 | NOT_RUN           |
| BK-API-132 | `GET /api/v1/governance/templates`                                                  | PASS                 | NOT_RUN           |
| BK-API-133 | `POST /api/v1/governance/templates`                                                 | PASS                 | NOT_RUN           |
| BK-API-134 | `POST /api/v1/governance/templates/from-ontology`                                   | PASS                 | NOT_RUN           |
| BK-API-135 | `GET /api/v1/governance/templates/resources`                                        | PASS                 | NOT_RUN           |
| BK-API-136 | `DELETE /api/v1/governance/templates/{template_id}`                                 | PASS                 | NOT_RUN           |
| BK-API-137 | `GET /api/v1/governance/templates/{template_id}`                                    | PASS                 | NOT_RUN           |
| BK-API-138 | `PUT /api/v1/governance/templates/{template_id}`                                    | PASS                 | NOT_RUN           |
| BK-API-139 | `POST /api/v1/governance/templates/{template_id}/copy`                              | PASS                 | NOT_RUN           |
| BK-API-140 | `POST /api/v1/governance/templates/{template_id}/core-check`                        | PASS                 | NOT_RUN           |
| BK-API-141 | `POST /api/v1/governance/templates/{template_id}/instantiate`                       | PASS                 | NOT_RUN           |
| BK-API-142 | `GET /api/v1/health`                                                                | NOT_RUN              | NOT_RUN           |
| BK-API-143 | `GET /api/v1/knowledge-bases`                                                       | PASS                 | NOT_RUN           |
| BK-API-144 | `POST /api/v1/knowledge-bases`                                                      | PASS                 | NOT_RUN           |
| BK-API-145 | `GET /api/v1/knowledge-bases/capabilities`                                          | PASS                 | NOT_RUN           |
| BK-API-146 | `GET /api/v1/knowledge-bases/graph-evidence`                                        | PASS                 | NOT_RUN           |
| BK-API-147 | `GET /api/v1/knowledge-bases/{kb_id}`                                               | PASS                 | NOT_RUN           |
| BK-API-148 | `PUT /api/v1/knowledge-bases/{kb_id}`                                               | PASS                 | NOT_RUN           |
| BK-API-149 | `POST /api/v1/knowledge-bases/{kb_id}/answer`                                       | PASS                 | NOT_RUN           |
| BK-API-150 | `POST /api/v1/knowledge-bases/{kb_id}/archive`                                      | PASS                 | NOT_RUN           |
| BK-API-151 | `GET /api/v1/knowledge-bases/{kb_id}/documents`                                     | PASS                 | NOT_RUN           |
| BK-API-152 | `POST /api/v1/knowledge-bases/{kb_id}/documents`                                    | PASS                 | NOT_RUN           |
| BK-API-153 | `GET /api/v1/knowledge-bases/{kb_id}/documents/{document_id}`                       | PASS                 | NOT_RUN           |
| BK-API-154 | `POST /api/v1/knowledge-bases/{kb_id}/documents/{document_id}/archive`              | PASS                 | NOT_RUN           |
| BK-API-155 | `GET /api/v1/knowledge-bases/{kb_id}/documents/{document_id}/original`              | PASS                 | NOT_RUN           |
| BK-API-156 | `POST /api/v1/knowledge-bases/{kb_id}/documents/{document_id}/reprocess`            | PASS                 | NOT_RUN           |
| BK-API-157 | `POST /api/v1/knowledge-bases/{kb_id}/documents/{document_id}/restore`              | PASS                 | NOT_RUN           |
| BK-API-158 | `GET /api/v1/knowledge-bases/{kb_id}/documents/{document_id}/tasks`                 | PASS                 | NOT_RUN           |
| BK-API-159 | `GET /api/v1/knowledge-bases/{kb_id}/evidence/{chunk_id}`                           | PASS                 | NOT_RUN           |
| BK-API-160 | `POST /api/v1/knowledge-bases/{kb_id}/evidence/{chunk_id}/links`                    | PASS                 | NOT_RUN           |
| BK-API-161 | `POST /api/v1/knowledge-bases/{kb_id}/restore`                                      | PASS                 | NOT_RUN           |
| BK-API-162 | `POST /api/v1/knowledge-bases/{kb_id}/search`                                       | PASS                 | NOT_RUN           |
| BK-API-163 | `GET /api/v1/mappings`                                                              | PASS                 | NOT_RUN           |
| BK-API-164 | `POST /api/v1/mappings`                                                             | PASS                 | NOT_RUN           |
| BK-API-165 | `GET /api/v1/mappings/revisions/{revision_id}`                                      | PASS                 | NOT_RUN           |
| BK-API-166 | `GET /api/v1/mappings/revisions/{revision_id}/graph-context`                        | PASS                 | NOT_RUN           |
| BK-API-167 | `DELETE /api/v1/mappings/{mapping_id}`                                              | PASS                 | NOT_RUN           |
| BK-API-168 | `GET /api/v1/mappings/{mapping_id}`                                                 | PASS                 | NOT_RUN           |
| BK-API-169 | `POST /api/v1/mappings/{mapping_id}/compile`                                        | PASS                 | NOT_RUN           |
| BK-API-170 | `GET /api/v1/mappings/{mapping_id}/draft`                                           | PASS                 | NOT_RUN           |
| BK-API-171 | `PUT /api/v1/mappings/{mapping_id}/draft`                                           | PASS                 | NOT_RUN           |
| BK-API-172 | `POST /api/v1/mappings/{mapping_id}/publish`                                        | PASS                 | NOT_RUN           |
| BK-API-173 | `GET /api/v1/mappings/{mapping_id}/published`                                       | PASS                 | NOT_RUN           |
| BK-API-174 | `GET /api/v1/namespaces`                                                            | PASS                 | NOT_RUN           |
| BK-API-175 | `POST /api/v1/namespaces`                                                           | PASS                 | NOT_RUN           |
| BK-API-176 | `GET /api/v1/namespaces/iri/build`                                                  | PASS                 | NOT_RUN           |
| BK-API-177 | `GET /api/v1/namespaces/iri/impact/{resource_id}`                                   | PASS                 | NOT_RUN           |
| BK-API-178 | `GET /api/v1/namespaces/iri/validate`                                               | PASS                 | NOT_RUN           |
| BK-API-179 | `DELETE /api/v1/namespaces/{namespace_id}`                                          | PASS                 | NOT_RUN           |
| BK-API-180 | `GET /api/v1/ontologies`                                                            | PASS                 | NOT_RUN           |
| BK-API-181 | `POST /api/v1/ontologies`                                                           | PASS                 | NOT_RUN           |
| BK-API-182 | `POST /api/v1/ontologies/import/preview`                                            | PASS                 | NOT_RUN           |
| BK-API-183 | `POST /api/v1/ontologies/import/restore`                                            | PASS                 | NOT_RUN           |
| BK-API-184 | `POST /api/v1/ontologies/import/restore-preview`                                    | PASS                 | NOT_RUN           |
| BK-API-185 | `DELETE /api/v1/ontologies/{ontology_id}`                                           | PASS                 | NOT_RUN           |
| BK-API-186 | `GET /api/v1/ontologies/{ontology_id}`                                              | PASS                 | NOT_RUN           |
| BK-API-187 | `PUT /api/v1/ontologies/{ontology_id}`                                              | PASS                 | NOT_RUN           |
| BK-API-188 | `GET /api/v1/ontologies/{ontology_id}/canvas`                                       | PASS                 | NOT_RUN           |
| BK-API-189 | `PUT /api/v1/ontologies/{ontology_id}/canvas`                                       | PASS                 | NOT_RUN           |
| BK-API-190 | `GET /api/v1/ontologies/{ontology_id}/conflicts`                                    | PASS                 | NOT_RUN           |
| BK-API-191 | `POST /api/v1/ontologies/{ontology_id}/domain-members`                              | PASS                 | NOT_RUN           |
| BK-API-192 | `GET /api/v1/ontologies/{ontology_id}/export`                                       | PASS                 | NOT_RUN           |
| BK-API-193 | `POST /api/v1/ontologies/{ontology_id}/import`                                      | PASS                 | NOT_RUN           |
| BK-API-194 | `POST /api/v1/ontologies/{ontology_id}/publish`                                     | PASS                 | NOT_RUN           |
| BK-API-195 | `GET /api/v1/ontologies/{ontology_id}/refs`                                         | PASS                 | NOT_RUN           |
| BK-API-196 | `POST /api/v1/ontologies/{ontology_id}/refs`                                        | PASS                 | NOT_RUN           |
| BK-API-197 | `DELETE /api/v1/ontologies/{ontology_id}/refs/{ref_id}`                             | PASS                 | NOT_RUN           |
| BK-API-198 | `GET /api/v1/ontologies/{ontology_id}/revisions/{revision}/contents`                | PASS                 | NOT_RUN           |
| BK-API-199 | `GET /api/v1/ontologies/{ontology_id}/revisions/{revision}/resources/{resource_id}` | PASS                 | NOT_RUN           |
| BK-API-200 | `GET /api/v1/ontologies/{ontology_id}/revisions/{revision}/rules/{rule_id}`         | PASS                 | NOT_RUN           |
| BK-API-201 | `GET /api/v1/ontologies/{ontology_id}/rules`                                        | PASS                 | NOT_RUN           |
| BK-API-202 | `GET /api/v1/relations`                                                             | PASS                 | NOT_RUN           |
| BK-API-203 | `POST /api/v1/relations`                                                            | PASS                 | NOT_RUN           |
| BK-API-204 | `DELETE /api/v1/relations/{relation_id}`                                            | PASS                 | NOT_RUN           |
| BK-API-205 | `GET /api/v1/relations/{relation_id}`                                               | PASS                 | NOT_RUN           |
| BK-API-206 | `PUT /api/v1/relations/{relation_id}`                                               | PASS                 | NOT_RUN           |
| BK-API-207 | `POST /api/v1/relations/{relation_id}/publish`                                      | PASS                 | NOT_RUN           |
| BK-API-208 | `PATCH /api/v1/relations/{relation_id}/rename`                                      | PASS                 | NOT_RUN           |
| BK-API-209 | `POST /api/v1/relations/{relation_id}/unpublish`                                    | PASS                 | NOT_RUN           |
| BK-API-210 | `GET /api/v1/relations/{relation_id}/usages`                                        | PASS                 | NOT_RUN           |
| BK-API-211 | `GET /api/v1/roles`                                                                 | PASS                 | NOT_RUN           |
| BK-API-212 | `GET /api/v1/users`                                                                 | PASS                 | NOT_RUN           |
| BK-API-213 | `POST /api/v1/users`                                                                | PASS                 | NOT_RUN           |
| BK-API-214 | `PUT /api/v1/users/me/password`                                                     | PASS                 | NOT_RUN           |
| BK-API-215 | `GET /api/v1/users/me/profile`                                                      | PASS                 | NOT_RUN           |
| BK-API-216 | `PATCH /api/v1/users/me/profile`                                                    | PASS                 | NOT_RUN           |
| BK-API-217 | `PATCH /api/v1/users/{user_id}`                                                     | PASS                 | NOT_RUN           |
| BK-API-218 | `POST /api/v1/users/{user_id}/password-reset`                                       | PASS                 | NOT_RUN           |
| BK-API-219 | `POST /api/v1/validation/graph/{graph_revision_id}`                                 | PASS                 | NOT_RUN           |
| BK-API-220 | `POST /api/v1/validation/ontologies/{ontology_id}`                                  | PASS                 | NOT_RUN           |
| BK-API-221 | `GET /api/v1/validation/reports/{report_id}`                                        | PASS                 | NOT_RUN           |
| BK-API-222 | `GET /api/v1/validation/reports/{report_id}/export`                                 | PASS                 | NOT_RUN           |
| BK-API-223 | `GET /api/v1/validation/reports/{report_id}/results`                                | PASS                 | NOT_RUN           |
| BK-API-224 | `GET /api/v1/view-templates`                                                        | PASS                 | NOT_RUN           |
| BK-API-225 | `POST /api/v1/view-templates`                                                       | PASS                 | NOT_RUN           |
| BK-API-226 | `GET /api/v1/view-templates/semantic-fields`                                        | PASS                 | NOT_RUN           |
| BK-API-227 | `DELETE /api/v1/view-templates/{template_id}`                                       | PASS                 | NOT_RUN           |
| BK-API-228 | `GET /api/v1/view-templates/{template_id}`                                          | PASS                 | NOT_RUN           |
| BK-API-229 | `GET /api/v1/view-templates/{template_id}/applicable`                               | PASS                 | NOT_RUN           |

## 领域、配置、fixture与真实依赖

65个领域模块、28个配置字段、136个既有fixture的交叉盘点在JSON独立数组。直接import、字段在测试源码出现、schema存在均只表示关联，不能推导业务完整通过。fixture分类保留临时文件/内存库、FK设置、清理归属和外部调用屏障；共同conftest并不统一提供DB隔离。

| 边界                         | 状态    | 原因                                                                            |
| ---------------------------- | ------- | ------------------------------------------------------------------------------- |
| 真实CHAT/EMBEDDING效果       | BLOCKED | 禁止读取真实密钥、没有端点/预算/资料外发授权；MockTransport通过不能验收真实效果 |
| 真实PostgreSQL源连接         | BLOCKED | 没有独立受限远程测试源；禁止用开发库，驱动/方言参数测试不能证明连接成功         |
| 真实MySQL源连接              | BLOCKED | 没有独立受限远程测试源；禁止用开发库，驱动/方言参数测试不能证明连接成功         |
| 生产PostgreSQL元库迁移与容量 | BLOCKED | 本轮仅在独立SQLite空库验证迁移；没有生产环境授权和容量条件                      |

## 剩余范围

- 真实CHAT/EMBEDDING效果、真实PostgreSQL/MySQL源连接、生产PostgreSQL元库迁移/容量BLOCKED。
- 229项API完整正向逐操作验收仍NOT_RUN；334项拒绝断言只能证明选定授权负向契约。
- 69业务场景是列明断言覆盖，测试映射/参数化见每行，不代表全产品分支穷尽；合成数据不计NASA真实资料验收。
- 首次全量来自可变源码目录，启动HEAD由主会话确认1f91d90，旧runner未采集spawn时hash；无法证明旧进程内存字节码。知识受影响范围465项与契约341项已在固定快照重验。
- 后续源仓库知识检索修改不属于本验收版本，不能外推到当前开发代码。
- 部分领域/独立router fixture不带全应用鉴权；角色映射以路由Depends核对，成功调用的全应用鉴权另需对应测试。
- fixture的FK开启及清理方式不同，清单已记录；不能据此宣称生产约束或远程连接覆盖。
- 独立Quality及主会话完整UI/真实资料验收由主会话整合；本包不代报其结果。
