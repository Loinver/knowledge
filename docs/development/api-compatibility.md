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
