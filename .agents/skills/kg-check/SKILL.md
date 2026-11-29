---
name: kg-check
description: 知识中台仓库的交付自检：依据改动与风险选择静态、测试、i18n、接口和文档检查，核对项目硬规则。用于本仓库收尾、已授权提交或相关校验失败排查；不默认全仓修复、全量测试或提交。
---

# 知识中台 · 完工自检

硬规则与自检清单的真值源是仓库根 `AGENTS.md`；本 skill 只给执行顺序。两者不一致时以 `AGENTS.md` 为准。

## 步骤

先核对本次差异与验收，按[文档同步规范](../../conventions/documentation.md)及当前用户/项目规则选择适用步骤。局部且可逆的改动用能覆盖目标的最小检查；跨层契约、核心链路或证据不足时扩展验证。遇到相关失败先定位与修复，再继续受影响检查，不顺带修复无关基线。

1. **检查与修复**：先只读检查差异和相关规则。确有格式或 lint 失败时，对受影响文件使用项目已有修复工具；只有已授权且需要全仓修复时才执行 `make fix`，随后检查无关 diff。
2. **静态检查**：按改动选择定向 ESLint/Prettier、Vue 类型检查、Ruff/Mypy 或架构边界测试；一端模块级检查可用 `make lint-web` / `make lint-server`，需要全仓覆盖时用 `make lint`。命令以当前 Makefile 与包脚本为准。
3. **测试**：先运行覆盖变更行为的定向测试；按影响扩展到 `make test-web`、`make test-server` 或 `make test`。全量测试不是每次收尾的默认前置，不把未运行的检查写成通过。
4. **i18n**：改了 `web/src/locales/` 或新增文案时跑 `node scripts/check-i18n-keys.mjs`。
5. **接口契约**：改了后端路由或 Pydantic schema 时跑 `make check-api`；不一致则 `pnpm -C web gen:api` 重新生成，禁止手改 `web/src/api/schema.d.ts`。
6. **主流程**：交互、跨层流程或验收依赖浏览器证据时，运行相关 Playwright 场景；涉及全链路或现有定向证据不足时跑 `make test-e2e`。优先用已有浏览器环境，缺依赖时按当前权限与授权补齐，不自动安装全局工具。
7. **新依赖**：跑 `pnpm run check:licenses:web` 或 `pnpm run check:licenses:server`，并按 `.agents/conventions/security-and-license.md` 在 PR 描述中写明许可。
8. **人工核对**：逐条过根 `AGENTS.md`「完工自检」，重点是后端不返回中文句子、未执行校验返回 `NOT_RUN`、`git status` 中没有 `demo/`、`.workbuddy/`、`node_modules/`、`.venv/`、`dist/`。
9. **文档影响**：按 [文档同步规范](../../conventions/documentation.md)核对受影响功能、实现和现存文档；功能登记存在时核对编号，缺失时说明人工核对范围及 `NOT_RUN` 项。运行 `pnpm run check:docs`；提交前运行 `pnpm run check:docs:staged`。交付写明文档更新或具体无需更新依据。纯文档任务执行相关结构、格式和内容核验，不重复全量业务测试；检查脚本变化补定向行为测试。
10. **提交**：仅在用户要求提交时执行 `pnpm run commit`；提交信息由 git-cz 生成，不手写提交绕过项目流程，也不在普通自检时自动暂存或提交。

## 汇报

如实列出每一步的结果：通过、失败（附关键输出）或跳过（附原因）。没跑的步骤不要写成通过。

## 常见失败

- 后端命令找不到：必须用 `server/.venv/bin/` 下的 ruff / mypy / pytest。
- `curl` 本地服务返回 502：本机有 HTTP 代理，加 `--noproxy '*'`。
- 其余已知坑见 `.agents/AGENTS.md`「已知坑」。
