# API 兼容性门禁

核验日期：2026-12-01。本文件描述本轮新增的 CI 配置与本地门禁；未执行远端 CI，也未更改 GitHub 分支保护设置。

## 基线和导出

`lint` 工作流的 `api-compatibility` 任务在普通 `pull_request` 与 `main` 的 `push` 上运行。PR 使用事件中的目标分支 `base.sha`，比较对象为 checkout 默认检出的合并结果；push 使用事件中的 `before`。缺失、全零或无效 SHA 直接失败，不回退为当前版本自比较。基线源码另检出到 `.api-compat-base`；两边分别创建虚拟环境、按各自 `server/pyproject.toml` 安装依赖，再导入 `app.main` 导出 OpenAPI，不启动 lifespan。

两个导出过程都强制使用内存 SQLite，并直接保存 Python JSON 输出，保留超出 JavaScript 安全整数范围的原始值。依赖仍按各版本现有范围解析，没有新增锁定策略；若实际解析结果使契约变化，旧复核指纹失效。任务只有代码读取权限，不使用 `pull_request_target` 或部署凭据。基线安装/导出失败也是任务失败。

## 严格阻断与人工复核

[比较器](../../scripts/openapi-compatibility.mjs)的有限结构规则保持不变。[门禁](../../scripts/api-compatibility-gate.mjs)保留全部报告，人工项即使出现在字节相同的契约中也需要复核；不按代码、条数或“未修改”自动忽略。

| 门禁状态        | 退出码 | 行为                                       |
| --------------- | ------ | ------------------------------------------ |
| `compatible`    | 0      | 比较器覆盖范围内通过，不代表服务器行为验收 |
| `reviewed`      | 0      | 全部人工项对应精确复核记录；原报告仍保留   |
| `breaking`      | 1      | 阻断，复核记录不能豁免                     |
| `manual-review` | 2      | 阻断，等待人工审查并记录                   |
| `invalid`       | 3      | 阻断，包括坏契约、缺失/格式错误的复核文件  |

每条复核记录绑定四个 SHA-256：基础契约原始字节、当前契约原始字节、完整比较报告，以及比较器和门禁源码。原始字节哈希避免大整数被解析舍入后错误复用批准。任一契约、报告或检查器变化都必须重新核对；记录不绑定包含其自身的提交 SHA。

审查流程：

1. 下载工作流 `api-compatibility` 产物中的 `base.json`、`head.json`、`report.json`。本地也可分别从隔离检出导出契约，再运行下述命令。
2. 审查原始契约差异及报告中所有人工项，包括不支持的组合、格式、引用和数值。不能只核对报告条数；无效输入或已判破坏须修正源码。
3. 审查通过后，将报告的完整 `fingerprint` 复制到 [.github/api-compatibility-reviews.json](../../.github/api-compatibility-reviews.json) 的 `reviews` 数组，补充非空 `reviewer`、`reason`、`evidence`。证据应指向可查阅的审查结论，理由说明兼容依据和审查范围。初始文件为空，没有预批准当前210个人工项。
4. 重新运行门禁并提交复核记录；后续代码变动若改变指纹，则必须重新审查。记录中的姓名并非密码签名，脚本只校验字段和指纹，身份与证据真实性由代码审查负责。

```sh
pnpm run check:api:gate --base /tmp/base.json --head /tmp/head.json \
  --reviews .github/api-compatibility-reviews.json --output /tmp/report.json
```

工作流保留原始契约及报告7天；若在导出前失败，产物可能不完整，不能当作检查通过。仓库管理员需将该任务设为受保护分支的必需检查，工作流文件本身不更改仓库合并规则。

`check:api` 继续检查生成 TypeScript 漂移，与此门禁相互独立。测试覆盖精确批准、过期指纹、坏记录、大整数舍入、破坏/无效输入不可豁免及事件基线选择。真实接口集成、服务端语义和数据库兼容性仍需相应测试，不能由契约报告替代。

## 2026-12-02 本地契约复核

本地以 `main@4a6c5b0` 为基础，使用同一套已安装依赖按工作流命令分别导出契约。基础版本的 219 个操作全部保留，当前共 221 个。将两侧各 105 处人工提示解析到实际值，展开本地 schema 引用后逐项比较。两侧的 41 处 format、28 处 pattern、16 处 oneOf、16 处 discriminator、各一处 anyOf、$schema、$id 和 maximum 均相同。422 错误位置的 anyOf 仍接受字符串和整数。审计查询上限按原始 JSON 整数读取，精确值均为 `9223372036854775807`。

旧路径仅业务域发布的成功响应声明变为 `DomainPublishResult`，实际顶层 `revision` 和 `edit_revision` 与原实现一致。[域发布测试](../../server/tests/test_domain_publish_contract.py)覆盖有无令牌、冲突和失败回滚。已有组件定义中仅 `MetadataSnapshotOut` 的 catalog 和 diff 改为嵌套模型。历史采集器和差异生成器写入的数据通过[元数据 HTTP 测试](../../server/tests/test_metadata_contract.py)，保留 `schema` 别名、空 diff 及已有字段值，缺省的可选 details 序列化为 null。此结论覆盖应用生成的快照。新增的[实体](../../server/tests/test_entity_types_page.py)和[任务](../../server/tests/test_extraction_task_pagination.py)分页端点保留旧数组入口，覆盖总数、空页、越界及新旧调用方。

复核记录仅匹配本次导出的四项指纹。远端工作流按实际事件和依赖重新导出，两次导出不同即重新复核。

### 业务域发布入口迁移

本批在同一基线下新增 `POST /api/v1/domains/{domain_id}/publications`。分开部署前后端时，先让全部 API 实例支持新入口，再更新前端。正式页面携带详情的编辑修订号，服务端将两个修订号放入成功响应的 `data`。缺失或无效的编辑令牌返回 422，真实冲突返回 409，刷新并由用户重新确认后才能再次发布。旧前端和脚本继续使用 `/publish` 的顶层 JSON，可省略编辑令牌。旧入口退役仍需确认调用方和支持期限。

2026-12-02 确认本次继续支持无编辑令牌的旧发布客户端。仓库内的业务域页面和五场景脚本均已使用 `/publications`。外部调用方可以继续使用 `/publish`，退役日期待定。

将本批修改前后的 OpenAPI 按原始 JSON 数值逐项比较，差异为一个新增操作和两个新增模型 `ApiResponse_DomainPublishResult_`、`ErrorResponse`。与 `main@4a6c5b0` 比较的操作数为 219/222，原 210 条人工提示的内容与位置均与上一次复核一致。[HTTP 契约测试](../../server/tests/test_domain_publish_contract.py)核对两套响应、失败回滚和冻结版本，[审计测试](../../server/tests/test_asset_audit.py)核对角色、关联 ID 与发布结果，[浏览器回归](../../e2e/domain-member-revision.spec.ts)核对页面实际请求、冲突和恢复。

### 浏览器会话

相对上一候选，新契约新增五个 `/api/v1/auth/browser` 操作、`BrowserAccess` 和该模型的成功响应外壳。已有路径与模型逐项相同。与 `main@4a6c5b0` 对比的操作数为 219/227。210 条人工提示中，注册用户名与邮箱的 pattern 提示因同一请求模型的首次引用移到浏览器注册路径而改变位置，两个约束值及其余提示相同。独立质量复核核对了原始导出、响应外壳及旧 JSON 兼容断言。浏览器运行条件和同源 HTTPS 验证入口见 [ADR 0007](../adr/0007-browser-session-storage-proposal.md)。

### 跨 Python 版本导出复核

PR #1 的运行 46846309584 在 Python 3.12 中为六个操作生成了 HTTP 422 描述 `Unprocessable Entity`。浏览器会话的五个操作及业务域发布入口现显式声明已审查的 `Unprocessable Content`。独立复核逐值比较了修正契约和上一份已审契约，确认六处响应只调整了 `description` 和 `content` 的键序。基线、比较器和兼容报告指纹均与上一条审查记录相同，新记录绑定修正后原始导出的完整指纹。

## 2026-12-04 PR #2 契约复核

Zeno（Codex 独立 Quality，陆小凤 / EX-QUALITY）对 `bdb2ff5` 到 `a4e3ed6` 的 API 契约完成只读审查，结论 PASS。本地重新导出的当前契约与 GitHub Actions 运行 `47256399933` 的契约指纹一致。复核记录绑定原始基线、当前契约、完整比较报告及检查器四项指纹。

227 个旧操作全部保留。新增两个 GET 读取冻结映射上下文和运行类型统计。表引用查询追加可选的 `schema` 参数，实体与关系发布追加可选的 `If-Edit-Match` 请求头。两个既有元数据响应模型追加可选字段，保留原字段及必填要求。210 条人工项解析为 105 对，实际约束值及引用链逐项一致，审计查询大整数上限精确为 `9223372036854775807`。

43 项定向 pytest 通过，覆盖旧发布调用、过期令牌、失败回滚、并发发布、元数据引用、冻结上下文和完整统计。另通过主应用入口发起 10 次原始 HTTP 请求，核对响应外壳、VIEWER 读取、401/404、冻结内容与完整计数，读取前后 54 张表内容一致。生成 TypeScript 类型无漂移。验证使用本地 Python 3.13 和 SQLite，生产数据库并发验证为 `NOT_RUN`。浏览器回归和远端 CI 状态需使用各自执行结果。

定向 pytest 从 `server/` 运行，使用显式测试节点。

```sh
PYTHONDONTWRITEBYTECODE=1 \
KG_DATABASE_URL='sqlite:///:memory:' \
KG_CREATE_TABLES_ON_STARTUP=false \
KG_KNOWLEDGE_WORKERS_ENABLED=false \
.venv/bin/pytest -p no:cacheprovider \
  tests/test_mapping_type_canvas.py \
  tests/test_type_publish_edit_match.py \
  tests/test_metadata_contract.py \
  tests/test_m2_metadata.py::test_table_references_include_relation_sources_endpoints_and_hops \
  tests/test_m2_metadata.py::test_reference_schema_scope_versions_and_unresolved_endpoints \
  tests/test_m3_extraction.py::test_partial_mapping_executes_only_configured_types \
  tests/test_m3_extraction.py::test_idempotent_rerun \
  tests/test_m3_extraction.py::test_failure_protection_zero_output \
  tests/test_m3_extraction.py::test_result_set_switch \
  tests/test_m3_extraction.py::test_evidence_traceability \
  tests/test_m3_extraction.py::test_three_relation_modes
```

## 2026-12-05 PR #3 契约复核

核验范围为 `main@5d5b731a30793e7878c662d1555d78a599a06060` 到 PR #3 的 `b3e153a4b0c8c6d555a5e32cfb8ed06e3039a9e4`，以及本次复核记录和文档。PR 在 `server/`、`scripts/` 与 `.github/` 下没有差异。失败的 [GitHub Actions 运行 47523197292](https://github.com/Loinver/knowledge/actions/runs/47523197292/job/145683848277) 已完成契约导出，门禁以 `manual-review`、退出码 2 阻断；已有 PR #2 记录绑定的是另一组基础与候选契约，不能复用。

下载该运行的 `api-compatibility` 产物 `15933524427`，校验 ZIP 的 SHA-256 为 `6cb35a613deaeb5b76f388e0bb6650497c07e75bb0e3cfb88d26bee5f8b42ad6`。其中 `base.json` 与 `head.json` 各 851246 字节，逐字节相同；本地 Python 3.13 按现有导出脚本生成的契约也与之相同。三者 SHA-256 均为 `ee09a3edb476e58e27be3871a58d9acb88da9c2c80ef7196a07ee6fdb9c9335d`。本地使用原有复核文件重现了完整 CI 报告及四项指纹：229 个操作全部保留，210 条人工项，破坏项和错误项均为 0。

主会话将 210 条人工项配成 105 对，逐项核对提示代码、位置、实际值、展开模型和引用链，共解析 99 个不同的本地引用。每侧分类如下：

| 人工项                    |    数量 | 直接核验结果                                             |
| ------------------------- | ------: | -------------------------------------------------------- |
| `format`                  |      41 | 格式值逐项相同                                           |
| `pattern`                 |      28 | 正则约束逐项相同                                         |
| `oneOf` / `discriminator` | 16 / 16 | 分支、鉴别字段及引用映射相同，引用均可解析               |
| `anyOf`                   |       1 | 422 错误位置继续接受字符串和整数                         |
| `$schema` / `$id`         |   1 / 1 | 声明逐项相同                                             |
| `maximum`                 |       1 | 使用 Python 整数读取，精确上限均为 `9223372036854775807` |

新增的主会话复核记录仅绑定本次原始契约、完整报告和检查器四项指纹。比较器、门禁与工作流保持原有规则。原始产物运行门禁得到 `reviewed`、退出码 0；保留全部 210 条人工项。改动契约原始字节仍需重新复核，删除既有操作仍被判为破坏性变更。门禁和比较器现有 75 项定向测试通过，命令如下：

```sh
node --test scripts/__tests__/api-compatibility-gate.test.mjs \
  scripts/__tests__/openapi-compatibility.test.mjs
```

独立 Quality 执行者 Erdos 因服务限流 `429 Too Many Requests` 未能启动，独立复核为 `NOT_RUN`；本条记录署名主会话，不代表独立审查已通过。本条记录只证明本地契约门禁结果，远端 CI 尚未复跑；前端和浏览器检查的后续结果见 [PR #3 CI 检查修复记录](ci-check-fixes-2026-12-05.md)。

## 2026-12-07 PR #3 知识库契约复核

基线为 `main@5d5b731a30793e7878c662d1555d78a599a06060`，候选为 `a628a3bf06ab8bcf4576c1040be6d1148a1e1000`。下载 [运行 47766966674](https://github.com/Loinver/knowledge/actions/runs/47766966674) 的 `api-compatibility` 原始产物（ID `16037081608`），使用当前检查器和原复核文件重现完整报告与四项指纹。检查器、门禁和工作流均未修改。结构比较没有破坏项或错误项，人工项为 214 条。

主会话使用 Python 原始整数解析，逐项解析 105 对既有提示、99 个本地引用以及组合模型，实际约束值和展开内容一致。审计查询上限仍精确为 `9223372036854775807`。既有 229 个操作声明逐值一致，旧模型仅 `KnowledgeSearchRequest` 增加 `document_ids` 和 `formats`，原字段、必填项及默认值不变。新增两个固定索引内容/分块 GET 和五个响应模型，没有持久化格式或迁移变化。

另四条人工项是搜索和回答两个入口各增加两个可选属性。省略或使用空数组时保留旧默认范围；文档与格式取交集，在排名前过滤，覆盖统计和回答取证沿用同一范围。`document_ids` 最多 100 项，`formats` 限定 `txt/md/csv`。过去被忽略的额外字段现在受到校验，例如 `document_ids: null`、字符串、超过 100 项，或 `formats: ["pdf"]` 会返回 422。仓库调用方使用合法字段，未知外部调用方的额外属性用法未经验证；新前端需要配套新后端，不能将结构报告解释为所有未知输入均兼容。详见[知识库功能说明](document-knowledge-improvements.md#实现与契约)。

重新执行 `cd server && PYTHONDONTWRITEBYTECODE=1 .venv/bin/pytest -p no:cacheprovider tests/test_knowledge_scope_content.py -q`，33 项通过。覆盖旧请求和空范围、筛选交集、越界及外库文档拒绝、回答来源预算，以及新读取接口的 401、VIEWER 读取、归属、代次冲突、归档、分页、Unicode 偏移、读取前后数据库不变。沿用已记录的知识库实现独立复核 PASS，限定范围见该功能说明；本次新增独立契约执行者 Bernoulli 返回 429，未形成独立结论。新增精确记录署名主会话，不声称独立契约复核通过。

本次四项 SHA-256 依次为基础 `ee09a3edb476e58e27be3871a58d9acb88da9c2c80ef7196a07ee6fdb9c9335d`、候选 `a369a5dbc06360af6c2b9205c5aa4dc2e3c7fa7abf3e8627098a535eb6f3c54f`、报告 `56dcf65fa84e241576cd102a76a5ccdf08b2ea7c9d2cd2e719b56111b842852e`、检查器 `e397983af0cb845402af7afffb6a8b156b38fb61030debcc7b1811418bdf9df5`。原始报告和全部人工项继续保留，任何指纹变化都需重审。此处是契约复核记录，合并前的远端检查以 PR 最新运行结果为准；生产 PostgreSQL、真实模型质量和未知外部客户端为 `NOT_RUN`。
