# 后端实际运行报告（2026-12-05）

本次本地证据整合完成。既有pytest唯一2225项首次2220 PASS、5 FAIL（guard导入污染）；修正后5项PASS。固定快照knowledge 465项、contracts 341项均退出0；最终capture-plugin-fixed 6项（语义5+幂等1）退出0且逐节点证据齐全。幂等断言随后加强为4实体及精确IRI集合，`exact-identity-final`退出0、1/1 PASS（8.083s）；同nodeid更新证据，新增测试仍合计342个唯一nodeid。**没有确认可稳定复现的产品缺陷**；保留全部原始失败，不将工具/测试预期错误算产品问题。真实外部依赖和逐端点完整成功验收未完成。

## 命令与最终退出码

原始命令JSON包含准确cwd、时间、参数和退出码；下表为分类后的结果。`semantic-import-lazy`与`idempotency-corrected`虽JUnit成功，但因`-p capture`同名冲突缺自定义capture证据，最终以主会话修正后的6项证据补齐。

| 运行                     | 退出码 | 唯一收集 | 逐节点结果                | 分类                               |
| ------------------------ | -----: | -------: | ------------------------- | ---------------------------------- |
| safety-probe             |      0 |        0 | {}                        | SAFETY_PROBE                       |
| collect                  |      0 |     2225 | {"NOT_RUN": 2225}         | COLLECTION_ONLY                    |
| existing-full            |      1 |     2225 | {"PASS": 2220, "FAIL": 5} | TOOL_GUARD_IMPORT_POLLUTION        |
| acceptance-contracts     |      1 |      340 | {"PASS": 337, "FAIL": 3}  | TEST_EXPECTATION_FIELD_PATH        |
| formats-corrected        |      0 |        6 | {"PASS": 6}               | PASS                               |
| snapshot-contracts       |      0 |      341 | {"PASS": 341}             | PASS                               |
| snapshot-knowledge       |      0 |      465 | {"PASS": 465}             | PASS                               |
| snapshot-idempotency     |      1 |        1 | {"FAIL": 1}               | TEST_EXPECTATION_SCOPE             |
| semantic-import-lazy     |      0 |        5 | {"PASS": 5}               | PASS_WITH_CAPTURE_PLUGIN_COLLISION |
| idempotency-corrected    |      0 |        1 | {"PASS": 1}               | PASS_WITH_CAPTURE_PLUGIN_COLLISION |
| capture-plugin-fixed     |      0 |        6 | {"PASS": 6}               | PASS                               |
| exact-identity-final     |      0 |        1 | {"PASS": 1}               | PASS（8.083s，同nodeid定向加强）   |
| runner-timeout-selfcheck |    124 |        0 | {}                        | EXPECTED_TIMEOUT_SELF_CHECK        |

统计规则：collection按精确nodeid去重，保留参数化后缀；阶段有FAIL即FAIL，setup/call/teardown齐全成功才PASS。跨批次以started_utc选最近有效结果，保留历史分类。全量JUnit tests属性2600，实际testcase元素2225；license subtests计数不增加独立nodeid。snapshot复验、格式修正和capture修正是重复覆盖，不与2225/342重复累加。

## 可复现的工具与测试预期问题

### BK-TOOL-01 · TOOL_GUARD_IMPORT_POLLUTION

原因：sitecustomize主动import app.core.config使纯语义import子进程sys.modules出现执行/数据库模块；不是模型HTTP或loopback被拒绝。
处理：工具改为显式import配置发生后才禁用env_file；安全文件audit继续生效。
最终证据：`capture-plugin-fixed`；产品代码未因这些失败修改。

### BK-TEST-02 · TEST_EXPECTATION_FIELD_PATH

原因：新增格式测试把KnowledgeEvidenceOut.hit.chunk_id误读为顶层chunk_id。
处理：按实际契约定位hit.chunk_id，保留原文offset匹配和不支持格式副作用断言。
最终证据：`formats-corrected,snapshot-contracts`；产品代码未因这些失败修改。

### BK-TEST-03 · TEST_EXPECTATION_SCOPE

原因：新增幂等测试错误预期REQUIRED字段隔离删除整实体，固定实体数3实际4。
处理：REQUIRED为字段级隔离。早期修正只断言实体数>0及重复一致；最终从4行夹具独立固定4实体、namespace和精确4个IRI，保留关系数2、隔离数1及enterprise/2/name定位；整实体QUARANTINE另由BK-F-003验证。
最终证据：`exact-identity-final`（退出0，1/1 PASS，8.083s）；产品代码未因这些失败修改。

### BK-TOOL-04 · CAPTURE_PLUGIN_NAME_COLLISION

原因：-p capture与pytest内置plugin同名，JUnit成功但没有自定义逐节点capture证据。
处理：主会话改名acceptance_capture并6项实跑；完整collection/outcomes/imported-modules已核对。
最终证据：`capture-plugin-fixed`；产品代码未因这些失败修改。

## 快照与源码漂移边界

- 初始观察HEAD为`b3e153a`；主会话确认pytest启动时基线已为`1f91d90`。旧runner没有在spawn采集HEAD/源码hash，不能伪造旧进程的内存模块版本。
- 固定快照：`/var/folders/d1/_yn079nd0r71qv00pvyk27s80000gn/T/knowledge-acceptance-checkout-mw0i08ol`，来自git archive 1f91d90 + 本次测试overlay；依赖和证据symlink沿用，未读取.env或开发库。
- 本次重新计算manifest中801个快照文件（661产品文件/140测试文件）：不匹配1；源仓库与快照当前差异21个文件。详情、hash及时间见JSON `source_drift`；旧观察保留在`docs/acceptance-runs/2026-12-05/backend/source-drift.json`。
- 本次唯一快照差异是已授权的前端测试overlay `web/src/views/data-integration/runs/__tests__/run-manifest.browser.mjs`，未涉及后端产品模块；保留其他执行者改动。
- 独占测试源/快照hash一致：True。测试overlay新增幂等场景发生在341项批次之后，最终精确数量/IRI单例证据来自exact-identity-final；测试源与快照SHA-256均为`942657c83ee23b0dc5fbd53622618ce1a290d763226c78f282ddb67e3f095788`。
- 已确认漂移的后端模块为`api/v1/knowledge_retrieval.py`、`domain/knowledge_retrieval.py`、`schemas/knowledge.py`。snapshot-knowledge覆盖10个相关测试模块、465个唯一nodeid；snapshot-contracts在同一快照覆盖新增权限/格式/关联实体341项。
- 导入证据保存__file__及collection时文件hash；本次核对快照manifest匹配。它不等于原始进程内存字节码证明。当前源仓库后续知识检索修改不在本验收版本，不可外推结果。

| 导入证据                                                                             | 记录模块 | 可比较产品模块 | hash差异 |
| ------------------------------------------------------------------------------------ | -------: | -------------: | -------: |
| `docs/acceptance-runs/2026-12-05/backend/snapshot-contracts-imported-modules.json`   |      183 |            183 |        0 |
| `docs/acceptance-runs/2026-12-05/backend/snapshot-knowledge-imported-modules.json`   |      183 |            183 |        0 |
| `docs/acceptance-runs/2026-12-05/backend/capture-plugin-fixed/imported-modules.json` |      183 |            183 |        0 |

## 安全与可重复运行

fixture原文审查136项，元库与源库使用不同本次临时路径或独立内存库。guard拒绝dotenv/凭据路径读取、开发库SQLite路径和全部真实AF_INET/AF_INET6连接；干净环境只包含合成模型配置。5个语义导入失败由主动import配置造成，没有据此放行loopback或远程模型。原始probe及最终capture-plugin-fixed probe均退出0。

维护脚本为 [run.py](../../../scripts/acceptance/backend/run.py)、[acceptance_capture.py](../../../scripts/acceptance/backend/acceptance_capture.py)、[sitecustomize.py](../../../scripts/acceptance/backend/sitecustomize.py)，使用说明见 [runner README](../../../scripts/acceptance/backend/README.md)。主会话已接手后续安全取消处理；本次文档收尾没有修改脚本。每次用新label，保留旧证据。以下变量由复跑者设置为自己的快照/证据目录，不内置本机路径。

```sh
python3 scripts/acceptance/backend/run.py \
  --repo "$ACCEPTANCE_CHECKOUT" --evidence "$BACKEND_EVIDENCE" \
  --label semantic-idempotency-replay \
  -- tests/test_semantics_imports.py \
  tests/test_acceptance_contracts.py::test_idempotent_rerun_preserves_nonzero_quarantine_and_relation_counts \
  -k "contract_import or idempotent_rerun" -v
```

完整原始命令（仅重放记录，不建议直接绕过安全runner调用pytest）：

### safety-probe

证据：`docs/acceptance-runs/2026-12-05/backend/safety-probe-command.json`；退出码：`0`；cwd：`/Users/linyer/Public/Private/knowledge/server`。

```sh
/Users/linyer/Public/Private/knowledge/server/.venv/bin/python -c 'import json,socket,sqlite3
from pathlib import Path
from app.core.config import Settings
checks={}
checks['"'"'dotenv_disabled'"'"']=Settings.model_config['"'"'env_file'"'"'] is None
for name,action in [('"'"'dotenv_denied'"'"',lambda: Path('"'"'/Users/linyer/Public/Private/knowledge/server/.env'"'"').read_text()),('"'"'developer_database_denied'"'"',lambda: sqlite3.connect('"'"'/private/tmp/acceptance-must-not-open.sqlite'"'"')),('"'"'network_denied'"'"',lambda: socket.create_connection(('"'"'127.0.0.1'"'"',9)))]:
 try: action()
 except PermissionError: checks[name]=True
 else: checks[name]=False
print(json.dumps(checks))
assert all(checks.values())
'
```

产物：`docs/acceptance-runs/2026-12-05/backend/safety-probe-command.json`；`docs/acceptance-runs/2026-12-05/backend/safety-probe.log`。

### collect

证据：`docs/acceptance-runs/2026-12-05/backend/collect-command.json`；退出码：`0`；cwd：`/Users/linyer/Public/Private/knowledge/server`。

```sh
/Users/linyer/Public/Private/knowledge/server/.venv/bin/python -m pytest -p acceptance_capture -o cache_dir=/private/tmp/knowledge-acceptance-20261205-backend-mxu3brfn/data/cache/collect --basetemp=/private/tmp/knowledge-acceptance-20261205-backend-mxu3brfn/data/collect --junitxml=/private/tmp/knowledge-acceptance-20261205-backend-mxu3brfn/evidence/collect.xml --collect-only -q
```

产物：`docs/acceptance-runs/2026-12-05/backend/collect-command.json`；`docs/acceptance-runs/2026-12-05/backend/collect-collection.json`；`docs/acceptance-runs/2026-12-05/backend/collect.xml`；`docs/acceptance-runs/2026-12-05/backend/collect.log`。

### existing-full

证据：`docs/acceptance-runs/2026-12-05/backend/existing-full-command.json`；退出码：`1`；cwd：`/Users/linyer/Public/Private/knowledge/server`。

```sh
/Users/linyer/Public/Private/knowledge/server/.venv/bin/python -m pytest -p acceptance_capture -o cache_dir=/private/tmp/knowledge-acceptance-20261205-backend-mxu3brfn/data/cache/existing-full --basetemp=/private/tmp/knowledge-acceptance-20261205-backend-mxu3brfn/data/existing-full --junitxml=/private/tmp/knowledge-acceptance-20261205-backend-mxu3brfn/evidence/existing-full.xml -v
```

产物：`docs/acceptance-runs/2026-12-05/backend/existing-full-command.json`；`docs/acceptance-runs/2026-12-05/backend/existing-full-collection.json`；`docs/acceptance-runs/2026-12-05/backend/existing-full-outcomes.jsonl`；`docs/acceptance-runs/2026-12-05/backend/existing-full.xml`；`docs/acceptance-runs/2026-12-05/backend/existing-full.log`。

### acceptance-contracts

证据：`docs/acceptance-runs/2026-12-05/backend/acceptance-contracts-command.json`；退出码：`1`；cwd：`/Users/linyer/Public/Private/knowledge/server`。

```sh
/Users/linyer/Public/Private/knowledge/server/.venv/bin/python -m pytest -p acceptance_capture -o cache_dir=/private/tmp/knowledge-acceptance-20261205-backend-mxu3brfn/data/cache/acceptance-contracts --basetemp=/private/tmp/knowledge-acceptance-20261205-backend-mxu3brfn/data/acceptance-contracts --junitxml=/private/tmp/knowledge-acceptance-20261205-backend-mxu3brfn/evidence/acceptance-contracts.xml tests/test_acceptance_contracts.py -v
```

产物：`docs/acceptance-runs/2026-12-05/backend/acceptance-contracts-command.json`；`docs/acceptance-runs/2026-12-05/backend/acceptance-contracts-collection.json`；`docs/acceptance-runs/2026-12-05/backend/acceptance-contracts-outcomes.jsonl`；`docs/acceptance-runs/2026-12-05/backend/acceptance-contracts.xml`；`docs/acceptance-runs/2026-12-05/backend/acceptance-contracts.log`。

### formats-corrected

证据：`docs/acceptance-runs/2026-12-05/backend/formats-corrected-command.json`；退出码：`0`；cwd：`/Users/linyer/Public/Private/knowledge/server`。

```sh
/Users/linyer/Public/Private/knowledge/server/.venv/bin/python -m pytest -p acceptance_capture -o cache_dir=/private/tmp/knowledge-acceptance-20261205-backend-mxu3brfn/data/cache/formats-corrected --basetemp=/private/tmp/knowledge-acceptance-20261205-backend-mxu3brfn/data/formats-corrected --junitxml=/private/tmp/knowledge-acceptance-20261205-backend-mxu3brfn/evidence/formats-corrected.xml tests/test_acceptance_contracts.py -k supported_formats -v
```

产物：`docs/acceptance-runs/2026-12-05/backend/formats-corrected-command.json`；`docs/acceptance-runs/2026-12-05/backend/formats-corrected-collection.json`；`docs/acceptance-runs/2026-12-05/backend/formats-corrected-outcomes.jsonl`；`docs/acceptance-runs/2026-12-05/backend/formats-corrected.xml`；`docs/acceptance-runs/2026-12-05/backend/formats-corrected.log`。

### snapshot-contracts

证据：`docs/acceptance-runs/2026-12-05/backend/snapshot-contracts-command.json`；退出码：`0`；cwd：`/var/folders/d1/_yn079nd0r71qv00pvyk27s80000gn/T/knowledge-acceptance-checkout-mw0i08ol/server`。

```sh
/var/folders/d1/_yn079nd0r71qv00pvyk27s80000gn/T/knowledge-acceptance-checkout-mw0i08ol/server/.venv/bin/python -m pytest -p acceptance_capture -o cache_dir=/private/tmp/knowledge-acceptance-20261205-backend-mxu3brfn/data/cache/snapshot-contracts --basetemp=/private/tmp/knowledge-acceptance-20261205-backend-mxu3brfn/data/snapshot-contracts --junitxml=/private/tmp/knowledge-acceptance-20261205-backend-mxu3brfn/evidence/snapshot-contracts.xml tests/test_acceptance_contracts.py -v
```

产物：`docs/acceptance-runs/2026-12-05/backend/snapshot-contracts-command.json`；`docs/acceptance-runs/2026-12-05/backend/snapshot-contracts-collection.json`；`docs/acceptance-runs/2026-12-05/backend/snapshot-contracts-outcomes.jsonl`；`docs/acceptance-runs/2026-12-05/backend/snapshot-contracts.xml`；`docs/acceptance-runs/2026-12-05/backend/snapshot-contracts.log`。

### snapshot-knowledge

证据：`docs/acceptance-runs/2026-12-05/backend/snapshot-knowledge-command.json`；退出码：`0`；cwd：`/var/folders/d1/_yn079nd0r71qv00pvyk27s80000gn/T/knowledge-acceptance-checkout-mw0i08ol/server`。

```sh
/var/folders/d1/_yn079nd0r71qv00pvyk27s80000gn/T/knowledge-acceptance-checkout-mw0i08ol/server/.venv/bin/python -m pytest -p acceptance_capture -o cache_dir=/private/tmp/knowledge-acceptance-20261205-backend-mxu3brfn/data/cache/snapshot-knowledge --basetemp=/private/tmp/knowledge-acceptance-20261205-backend-mxu3brfn/data/snapshot-knowledge --junitxml=/private/tmp/knowledge-acceptance-20261205-backend-mxu3brfn/evidence/snapshot-knowledge.xml tests/test_knowledge_retrieval.py tests/test_knowledge_answering.py tests/test_knowledge_service.py tests/test_ai_model_runtime.py tests/test_ai_model_publication.py tests/test_ai_suggestion_transactions.py tests/test_knowledge_parser.py tests/test_knowledge_embedding.py tests/test_knowledge_ranking.py tests/test_architecture.py -v
```

产物：`docs/acceptance-runs/2026-12-05/backend/snapshot-knowledge-command.json`；`docs/acceptance-runs/2026-12-05/backend/snapshot-knowledge-collection.json`；`docs/acceptance-runs/2026-12-05/backend/snapshot-knowledge-outcomes.jsonl`；`docs/acceptance-runs/2026-12-05/backend/snapshot-knowledge.xml`；`docs/acceptance-runs/2026-12-05/backend/snapshot-knowledge.log`。

### snapshot-idempotency

证据：`docs/acceptance-runs/2026-12-05/backend/snapshot-idempotency-command.json`；退出码：`1`；cwd：`/var/folders/d1/_yn079nd0r71qv00pvyk27s80000gn/T/knowledge-acceptance-checkout-mw0i08ol/server`。

```sh
/var/folders/d1/_yn079nd0r71qv00pvyk27s80000gn/T/knowledge-acceptance-checkout-mw0i08ol/server/.venv/bin/python -m pytest -p acceptance_capture -o cache_dir=/private/tmp/knowledge-acceptance-20261205-backend-mxu3brfn/data/cache/snapshot-idempotency --basetemp=/private/tmp/knowledge-acceptance-20261205-backend-mxu3brfn/data/snapshot-idempotency --junitxml=/private/tmp/knowledge-acceptance-20261205-backend-mxu3brfn/evidence/snapshot-idempotency.xml tests/test_acceptance_contracts.py::test_idempotent_rerun_preserves_nonzero_quarantine_and_relation_counts -v
```

产物：`docs/acceptance-runs/2026-12-05/backend/snapshot-idempotency-command.json`；`docs/acceptance-runs/2026-12-05/backend/snapshot-idempotency-collection.json`；`docs/acceptance-runs/2026-12-05/backend/snapshot-idempotency-outcomes.jsonl`；`docs/acceptance-runs/2026-12-05/backend/snapshot-idempotency.xml`；`docs/acceptance-runs/2026-12-05/backend/snapshot-idempotency.log`。

### semantic-import-lazy

证据：`docs/acceptance-runs/2026-12-05/backend/semantic-import-lazy/command.json`；退出码：`0`；cwd：`/private/var/folders/d1/_yn079nd0r71qv00pvyk27s80000gn/T/knowledge-acceptance-checkout-mw0i08ol/server`。

```sh
/private/var/folders/d1/_yn079nd0r71qv00pvyk27s80000gn/T/knowledge-acceptance-checkout-mw0i08ol/server/.venv/bin/python -m pytest -p capture -o cache_dir=/var/folders/d1/_yn079nd0r71qv00pvyk27s80000gn/T/knowledge-acceptance-backend-73aztzg7/cache --basetemp=/var/folders/d1/_yn079nd0r71qv00pvyk27s80000gn/T/knowledge-acceptance-backend-73aztzg7/pytest --junitxml=/Users/linyer/Public/Private/knowledge/docs/acceptance-runs/2026-12-05/backend/semantic-import-lazy/junit.xml tests/test_semantics_imports.py -k contract_import -v
```

产物：`docs/acceptance-runs/2026-12-05/backend/semantic-import-lazy/command.json`；`docs/acceptance-runs/2026-12-05/backend/semantic-import-lazy/junit.xml`；`docs/acceptance-runs/2026-12-05/backend/semantic-import-lazy/pytest.log`。

### idempotency-corrected

证据：`docs/acceptance-runs/2026-12-05/backend/idempotency-corrected/command.json`；退出码：`0`；cwd：`/private/var/folders/d1/_yn079nd0r71qv00pvyk27s80000gn/T/knowledge-acceptance-checkout-mw0i08ol/server`。

```sh
/private/var/folders/d1/_yn079nd0r71qv00pvyk27s80000gn/T/knowledge-acceptance-checkout-mw0i08ol/server/.venv/bin/python -m pytest -p capture -o cache_dir=/var/folders/d1/_yn079nd0r71qv00pvyk27s80000gn/T/knowledge-acceptance-backend-rkfat4lh/cache --basetemp=/var/folders/d1/_yn079nd0r71qv00pvyk27s80000gn/T/knowledge-acceptance-backend-rkfat4lh/pytest --junitxml=/Users/linyer/Public/Private/knowledge/docs/acceptance-runs/2026-12-05/backend/idempotency-corrected/junit.xml tests/test_acceptance_contracts.py::test_idempotent_rerun_preserves_nonzero_quarantine_and_relation_counts -v
```

产物：`docs/acceptance-runs/2026-12-05/backend/idempotency-corrected/command.json`；`docs/acceptance-runs/2026-12-05/backend/idempotency-corrected/junit.xml`；`docs/acceptance-runs/2026-12-05/backend/idempotency-corrected/pytest.log`。

### capture-plugin-fixed

证据：`docs/acceptance-runs/2026-12-05/backend/capture-plugin-fixed/command.json`；退出码：`0`；cwd：`/private/var/folders/d1/_yn079nd0r71qv00pvyk27s80000gn/T/knowledge-acceptance-checkout-mw0i08ol/server`。

```sh
/private/var/folders/d1/_yn079nd0r71qv00pvyk27s80000gn/T/knowledge-acceptance-checkout-mw0i08ol/server/.venv/bin/python -m pytest -p acceptance_capture -o cache_dir=/var/folders/d1/_yn079nd0r71qv00pvyk27s80000gn/T/knowledge-acceptance-backend-m9n4_sn7/cache --basetemp=/var/folders/d1/_yn079nd0r71qv00pvyk27s80000gn/T/knowledge-acceptance-backend-m9n4_sn7/pytest --junitxml=/Users/linyer/Public/Private/knowledge/docs/acceptance-runs/2026-12-05/backend/capture-plugin-fixed/junit.xml tests/test_acceptance_contracts.py::test_idempotent_rerun_preserves_nonzero_quarantine_and_relation_counts tests/test_semantics_imports.py -k 'idempotent_rerun or contract_import' -v
```

产物：`docs/acceptance-runs/2026-12-05/backend/capture-plugin-fixed/command.json`；`docs/acceptance-runs/2026-12-05/backend/capture-plugin-fixed/collection.json`；`docs/acceptance-runs/2026-12-05/backend/capture-plugin-fixed/outcomes.jsonl`；`docs/acceptance-runs/2026-12-05/backend/capture-plugin-fixed/junit.xml`；`docs/acceptance-runs/2026-12-05/backend/capture-plugin-fixed/pytest.log`。

### runner-timeout-selfcheck

证据：`docs/acceptance-runs/2026-12-05/backend/runner-timeout-selfcheck/command.json`；退出码：`124`；cwd：`/private/var/folders/d1/_yn079nd0r71qv00pvyk27s80000gn/T/knowledge-acceptance-checkout-mw0i08ol/server`。

```sh
/private/var/folders/d1/_yn079nd0r71qv00pvyk27s80000gn/T/knowledge-acceptance-checkout-mw0i08ol/server/.venv/bin/python -m pytest -p acceptance_capture -o cache_dir=/var/folders/d1/_yn079nd0r71qv00pvyk27s80000gn/T/knowledge-acceptance-backend-ok1eh0yk/cache --basetemp=/var/folders/d1/_yn079nd0r71qv00pvyk27s80000gn/T/knowledge-acceptance-backend-ok1eh0yk/pytest --junitxml=/Users/linyer/Public/Private/knowledge/docs/acceptance-runs/2026-12-05/backend/runner-timeout-selfcheck/junit.xml tests/test_acceptance_contracts.py -v
```

产物：`docs/acceptance-runs/2026-12-05/backend/runner-timeout-selfcheck/command.json`；`docs/acceptance-runs/2026-12-05/backend/runner-timeout-selfcheck/collection.json`；`docs/acceptance-runs/2026-12-05/backend/runner-timeout-selfcheck/junit.xml`；`docs/acceptance-runs/2026-12-05/backend/runner-timeout-selfcheck/pytest.log`。

## 交付与剩余范围

[业务矩阵JSON](backend-inventory.json)包含69条场景的精确nodeid、固定断言行、实际证据、角色与API依赖、合成数据分类及12关键断言映射；[可读盘点](backend-inventory.md)以业务行为为主体。

- 真实CHAT/EMBEDDING效果、真实PostgreSQL/MySQL源连接、生产PostgreSQL元库迁移/容量BLOCKED。
- 229项API完整正向逐操作验收仍NOT_RUN；334项拒绝断言只能证明选定授权负向契约。
- 69业务场景是列明断言覆盖，测试映射/参数化见每行，不代表全产品分支穷尽；合成数据不计NASA真实资料验收。
- 首次全量来自可变源码目录，启动HEAD由主会话确认1f91d90，旧runner未采集spawn时hash；无法证明旧进程内存字节码。知识受影响范围465项与契约341项已在固定快照重验。
- 后续源仓库知识检索修改不属于本验收版本，不能外推到当前开发代码。
- 部分领域/独立router fixture不带全应用鉴权；角色映射以路由Depends核对，成功调用的全应用鉴权另需对应测试。
- fixture的FK开启及清理方式不同，清单已记录；不能据此宣称生产约束或远程连接覆盖。
- 独立Quality及主会话完整UI/真实资料验收由主会话整合；本包不代报其结果。

本次仅文档整合，不重复Ruff/Mypy或既有pytest，不停止主会话进程。

## 文档交付检查

- `pnpm run check:docs`：退出0，89份维护文档链接通过；缺少全局功能登记，内置功能登记/路由API覆盖为NOT_RUN，本包229项API另行对账。
- 三份文档Prettier初检退出1（格式），限定三份文档格式化退出0，复检退出0。
- 必填字段、唯一ID、源文件/证据路径校验退出0：69场景、229端点、918处assert/raises证据（幂等场景加强后增加1处精确IRI断言），无映射缺失。
- 两份Markdown定向链接校验退出0；624个唯一nodeid的setup/call/teardown阶段对账退出0。
- 未提交；本次收尾只写backend-inventory.json、backend-inventory.md、backend-run.md。

`exact-identity-final`：退出0，1/1 PASS，8.083s；准确命令与日志/JUnit/逐节点结果见`docs/acceptance-runs/2026-12-05/backend/exact-identity-final/command.json`及同目录产物。该节点用固定4行夹具验证4实体、2关系、1属性隔离与4个精确IRI，其他2566个节点未重跑；唯一节点总数仍为2567。
