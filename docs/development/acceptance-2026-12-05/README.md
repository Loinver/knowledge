# 2026-12-05 知识中台全功能自动化验收

本目录记录项目 K 本次验收的规格、覆盖对账、复现方法及结果。执行中的 `NOT_RUN` 不能当作完成，最终结论以运行报告为准。

交付入口：[验收报告](report.md)、[覆盖矩阵JSON](coverage-matrix.json)、[覆盖矩阵CSV](coverage-matrix.csv)、[真实来源与独立预期](sources-and-oracle.md)、[缺陷与缺口](defects-and-blockers.md)、[证据索引](evidence-index.md)。

源码仓库保存本目录报告、清单及复现工具；`docs/acceptance-runs/` 下的日志、截图、trace 和原始证据为本地运行产物，已被 Git 忽略。报告以代码格式保留这些产物的仓库相对路径，供持有原始运行目录的人核对；它们不是可从源码仓库访问的链接。其他环境需按下方命令重新运行，历史结果不代表当前版本重新验收通过。

2026-12-07修正：[五项审查问题、11例定向运行及D03](correction-2026-12-07.md)。本次10 PASS、1 FAIL，完整验收仍为局部验证。旧PASS仅在真实文件、执行前后源码集合及最终退出记录可核对时用于当前前端覆盖，不按同名测试直接继承。[12月6日复核](review-2026-12-06.md)保留当时的结果与阻塞时间语义。

## 当前规格与边界

- 目标：从当前实现和有效契约盘点全部功能，准备有来源的真实知识与独立预期，实现并运行可重复测试，交付覆盖矩阵、证据及缺陷清单。
- 开始基线：`b3e153a4b0c8c6d555a5e32cfb8ed06e3039a9e4`，分支 `codex/frontend-workspace-ux`，包含任务开始时的未提交修改。其他会话随后将这些修改提交为 `1f91d90e46a7d36f892184d8bce4d8c1a8241ee5`；已核对原始脏文件字节未被改写。本次只新增/维护测试及验收文档。
- 实际验收版本：固定到 `1f91d90e46a7d36f892184d8bce4d8c1a8241ee5` 的独立源码快照，叠加本次测试。其他会话随后继续编辑的文档知识功能不属于本次已验证版本，不能将结果外推到这些进行中的修改。
- 禁止：产品重构、修改预期掩盖缺陷、提交/推送/发布、CI/CD修改、使用开发或生产数据库、读取或输出真实模型密钥。
- 环境：每套浏览器配置创建独立元数据库；真实资料源库与元库分离，测试中需要变更源数据时只改本次复制件。独立账号使用 `example.org`。不复用开发服务器。
- 主线：A结构化知识、B版本与失败保护、C文档知识、D权限管理、E业务变体；所有能力按实际实现标为已实现/部分实现/未实现/依赖外部配置。
- 预期：执行前固定来源、主键、事实、计数口径、引用位置及无资料支持的问题；不得由系统实际输出生成正确答案。
- 验收：功能—场景—用例—证据逐项对账，退出码和实际结果完整保留。测试状态 `PASS/FAIL/BLOCKED/NOT_RUN/N/A` 与产品校验 `PASS/VIOLATION/NA/NOT_RUN` 分开。

## 专家协作

主会话承担 linyer Chief，负责资料、测试环境、跨层主线、结果整合与交付。独立前端专家盘点路由/页面操作；后端专家盘点API/领域契约并执行pytest；另一前端执行者实现真实资料浏览器主线。最终独立质量复核核对隔离边界、覆盖口径和证据。角色规则来自本项目 `.agents/skills/linyer/SKILL.md` 与 `/Users/linyer/Public/Linyer`，项目身份已按 `knowledge/projects.json` 核对。

## 资料和模型边界

主资料是 NASA 官方 Earth Facts、Mars Facts。原始HTML、原文段落转成的Markdown、源SQLite与独立预期只保存在被Git忽略的 `docs/acceptance-runs/2026-12-05/sources/`。导入的是Markdown，不能据此宣称支持原生HTML/PDF/Word。来源、日期、精确段落定位及SHA-256在该目录 `manifest.json`，独立预期在 `expected.json`。获取脚本在 `scripts/acceptance/prepare-sources.py`；源网页改变导致定位失败时必须复核，不自动更新预期。

本次没有另行授权的真实模型端点、资料外发范围或预算，真实模型效果测试为 `BLOCKED`。现有AI及建模专项使用本地协议夹具，单列协议兼容结果。现有 `samples` 和业务异常夹具是虚构回归数据；不能计入真实知识验收。没有可用的脱敏真实业务数据时，该分类数量为0，不能以虚构数据替代。

## 重复执行

依赖沿用仓库已安装的 `pnpm`、Playwright Chromium、`server/.venv`，不新增依赖。

```sh
# 首次下载；目录存在且非空会拒绝覆盖
server/.venv/bin/python scripts/acceptance/prepare-sources.py

# 显式收集专项，核对默认选择之外的用例
python3 scripts/acceptance/browser-suites.py --collect-only

# 创建精确源码快照；只复制已授权的测试/工具，不读取开发库或.env
python3 scripts/acceptance/snapshot.py --revision 1f91d90e46a7d36f892184d8bce4d8c1a8241ee5

# 后续验收命令在上一步输出的 snapshot 目录执行。
# 快照链接既有依赖，直接使用已安装CLI，避免包管理器自动安装修改共享依赖。
# 真实资料浏览器全流程（固定8143/5219，保留trace和本次元数据库）
node node_modules/@playwright/test/cli.js test --config=e2e/acceptance/real.config.ts

# 既有浏览器全部配置顺序运行（8123/5199及专项专用端口）
python3 scripts/acceptance/browser-suites.py --root docs/acceptance-runs/2026-12-05/replay-001

# 补充功能验收：明确选择每个专项；串行启动隔离服务，逐套保留最终退出码
python3 scripts/acceptance/supplemental-suites.py --root docs/acceptance-runs/2026-12-05/replay-002 --label-prefix supplement --suite entry --suite account --suite workspace-role --suite semantic-asset --suite graph --suite dashboard --suite integration --suite document --suite governance --suite ontology --suite registration-disabled --suite development-reset --suite account-https

# 前端单测/工具测试；runner记录命令、退出码和日志
python3 scripts/acceptance/run-command.py --root docs/acceptance-runs/2026-12-05/replay-001 --label frontend-unit -- node --test 'web/src/**/*.test.mjs'
```

执行器拒绝覆盖已存在的同名运行目录。复跑用新 `--root` 或新 `--label`；真实主线的配置输出位置见其脚本。不可删除未确认归属的目录来让命令运行。证据不使用Playwright默认的 `test-results` 根目录，避免启动测试时清掉其它证据。旧测试两处共享 `/tmp` 截图路径已迁到用例专属输出目录。

`snapshot.py` 对正在被另一聊天改写的 `e2e/knowledge-base.spec.ts` 应用本次固定基线的证据路径补丁，不复制后来产品的测试流程。补丁已在独立临时目录重放，得到与实际执行快照相同的字节（`snapshot-patch-selfcheck.json`）。当前共享工作区该文件及知识产品的后续修改均保留。

浏览器需本机允许绑定回环端口；端口已占用时停止启动，不复用已有服务。真实资料主线的专有元数据库与源副本保留供持久化核验；默认和补充配置的`e2e/global-teardown.ts`会清理其自建临时数据库，本次定向运行保留的是trace、请求和日志，不能声称这些数据库仍可复核。服务进程由Playwright回收。清理只限可确认归属的测试资源，不清理用户资源。

`run-command.py`在带所有权标记的固定快照内，按`REPOSITORY_SOURCE_SET_V1`归档执行前源码集合并复核执行后身份；Node命令另采集含文件路径的结构化事件。集合覆盖测试、辅助函数、根配置、产品源码及依赖声明，是保守范围，不是运行时导入追踪，也未锁定软链接依赖安装内容和集合外动态资源。普通工作区执行缺少该采集时可以保留原始结果，但不能据此获得当前前端覆盖PASS；不要事后回填执行身份。

真实主线结束后，可用 `server/.venv/bin/python scripts/acceptance/verify-persistence.py --evidence <本次acceptance-evidence.json> --output <新的核验JSON路径>` 以SQLite只读模式核对持久化记录与独立预期。`server/.venv/bin/python scripts/acceptance/report.py --real-evidence <本次acceptance-evidence.json>` 将经过断言核对的场景映射与本次完成的运行结果合并；候选文件、标题相近和收集成功都不会自动转成PASS。再执行 `server/.venv/bin/python scripts/acceptance/audit-artifacts.py` 对账唯一场景ID、状态、证据路径、指标公式、浏览器最终结果去重及固定产品文件hash。

后端隔离执行及完整命令见 [后端执行器说明](../../../scripts/acceptance/backend/README.md) 与 [本次后端结果](backend-run.md)。执行清单中的复验不重复增加唯一nodeid分母。

## 指标口径

功能清单覆盖率以所有已发现的路由、页面、API和领域能力对账为分母；不以测试文件数量当功能数量。场景矩阵每行代表一个可说明验收结果的场景，允许同一功能按角色、版本、故障分行。自动化实现率为有可执行且匹配场景断言的行/适用行；执行率为实际执行到业务断言的行/适用行；通过率为PASS行/(PASS+FAIL行)。BLOCKED与NOT_RUN保留在适用行中且不计通过。N/A必须有实现或有效契约依据。仅部分断言运行的长流程不能整行PASS。
