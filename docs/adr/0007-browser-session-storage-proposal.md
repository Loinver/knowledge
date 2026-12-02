# ADR 0007 · 浏览器会话与旧 JSON 客户端并行

- 2026-12-01 提案，2026-12-02 批准隔离同源 HTTPS 实施。本轮以 `c316000` 及其工作区改动为基线。
- [ADR 0002](0002-account-auth.md) 的随机不透明令牌、数据库摘要和吊销机制继续适用。2026-12-02 确认本次继续支持旧 JSON 登录客户端。正式域名、代理方式和跨域支持待定。

## 协议与启用

默认客户端继续使用原 JSON 接口。浏览器构建显式设置 `VITE_BROWSER_SESSION=true`，后端 `KG_BROWSER_SESSION_ORIGIN` 设置为同一 HTTPS origin。反向代理应传递外部 Host，后端只从受信任的代理接收外部协议。隔离回归的 TLS 终止在本机 Vite。业务 API 继续使用 Bearer access 鉴权。

专用路由位于 `/api/v1/auth/browser`。登录、注册、刷新和退出使用 POST，改密使用 PUT。写请求须同时满足精确 Origin、自定义请求头 `X-KG-CSRF: 1` 和 HTTPS 目标地址检查。该请求头是同源客户端标志，没有保密要求。改密还校验 access 和 refresh 属于同一会话。成功签发响应的 data 只包含 `access_token` 和 `expires_in`，响应禁止缓存。只有 `Set-Cookie` 签发 refresh，使用 host-only 的 `__Host-kg-refresh`、`Path=/`、`Secure`、`HttpOnly` 与 `SameSite=Strict`。

## 用户可见行为

浏览器首次进入新模式会清理旧 Web Storage 凭据，已有 JSON 登录用户重新登录。重载、打开新标签或 access 过期时，由浏览器携带 cookie 续期。access 保存在标签内存，跨标签存储仅记录身份代次与退出状态。登录、换账号、改密、刷新和退出共用同一把 Web Lock。浏览器缺少所需锁或可用存储时，登录页解释原因并禁止发送凭据。

退出会先清除本地身份。离线导致服务端吊销未确认时，本地标记阻止自动恢复。重新联网后显式登录先完成旧会话的退出。改密或重置会吊销相关凭据。服务端保留原 JSON 登录、注册、刷新和改密协议以及原数据表。

## 回退

在浏览器模式下完成在线退出，再切回默认前端并重新登录。若先切换了前端，登录页和注册页会提供“清理浏览器会话”。保持同源 HTTPS，点击后由浏览器携带 cookie 完成退出，成功后可使用旧 JSON 登录。离线时可在联网后重试。服务端关闭签发后仍保留受保护的退出接口。退役旧接口前需确认外部调用方和支持期限。

## 验证范围

[服务端定向测试](../../server/tests/test_browser_session.py)核对新旧 HTTP 契约、会话绑定、审计、轮转与撤销。[前端状态测试](../../web/src/stores/__tests__/browser-session.test.mjs)覆盖延迟响应、身份切换、离线退出和锁内重验。[浏览器用例](../../e2e/browser-session.browser.ts)通过登录页与个人中心操作真实的隔离 FastAPI 服务。运行 `pnpm exec playwright test --config=e2e/browser-session.config.ts`，需要本地 OpenSSL 和 Chromium。测试证书、私钥和元数据库仅在临时目录生成。

用 `KG_E2E_SESSION_ROLLBACK=1 pnpm exec playwright test --config=e2e/browser-session.config.ts` 单独验证默认前端的清理入口。这一回归使用真实的浏览器 cookie，预置旧标签留下的本地退出标记，然后实际断网、联网重试并重新登录。后端停用签发后的退出由服务端 HTTP 测试覆盖。

[CI 工作流](../../.github/workflows/lint.yml)中的 `browser-session` 和 `browser-session-rollback` 分别运行上述两组用例，各自在独立 runner 启动隔离服务。

生产代理、真实域名和跨域配置仍待验证。开启默认客户端、支持跨域或移除旧接口均需后续决定。
