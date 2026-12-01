# Atlas Studio · 知识中台设计原型

独立、可交互的 Vue 3 / TypeScript 原型，复用项目已有 shadcn-vue、Tailwind 4、Lucide Vue 和画布基础能力。业务主线为「标准语义资产 → 本体装配与校验 → 数据接入 → 映射与抽取 → 图谱与证据」，同时覆盖知识库、治理、系统及账户页面。

首次交付核验日期：2026-11-29；Git 基线：`0076737`。原型交付指南记录在下方链接。2026-12-01 的 FE-02 整改以 `4a6c5b0` 加当前工作区为基线，将原型 `p` 命名空间从生产语言包移至本目录的 `locales/`，并同步入口、检查、测试与开发说明。其他执行者的工作区改动不属于 FE-02，包版本不代表正式发布版本。

## 启动与预览

前置条件：仓库依赖已安装；使用根 `package.json` 声明的 Node `>=22.18.0` 和 pnpm `11.7.0`。以下命令在仓库根目录执行，无需启动 FastAPI。

```sh
# 开发服务：http://127.0.0.1:4317/#/
pnpm -C web exec vite --config prototypes/atlas-studio/vite.config.mts

# 独立构建：产物仅在本目录 dist/
pnpm -C web exec vite build --config prototypes/atlas-studio/vite.config.mts

# 构建后预览：http://127.0.0.1:4318/#/
pnpm -C web exec vite preview --config prototypes/atlas-studio/vite.config.mts
```

源码服务端口启用 `strictPort`，占用时先处理占用进程。页面使用 hash 路由，例如 `http://127.0.0.1:4317/#/ontology/entity-types/Employee`。直接刷新会恢复内存夹具。

静态交付包位于 `/tmp/atlas-studio-delivery/atlas-studio-static.zip`，已构建并通过独立静态服务的 41 路由加载检查。包可解压后独立浏览，无需项目依赖或后端；将下方目录替换为解压后含 `index.html` 的目录，打开 `http://127.0.0.1:4318/#/`：

```sh
python3 -m http.server 4318 --bind 127.0.0.1 --directory /path/to/unpacked-static
```

## 从哪里开始评审

- [交付指南](../../../docs/development/knowledge-prototype.md)：按原始交付 1–8 顺序组织，含 41 路由、六流程、九场景、截图索引及验收证据。
- [DESIGN.md](./DESIGN.md)：真实浅深色 token、布局尺度、组件及状态事实。
- [设计 sidecar](./.impeccable/design.json)：扩展层，记录阴影、动效、断点及可独立渲染的组件示例。

默认以演示管理员进入工作台。右下角「原型演示」可切换九种数据场景及管理员 / 只读评审者，也可进入账户与错误页面；它独立于正式业务导航。顶栏切换主题和语言，`Ctrl/⌘ K` 搜索现有菜单入口。

所有业务修改只存在当前浏览器页面内存；场景恢复只切回有数据视图，不撤销已保存的模拟编辑，完整重置请刷新。演示角色和登录表单不提供真实认证。数据库连接、SHACL/OWL 推理、AI 服务、发信和生产持久化均为 `NOT_RUN`。模拟运行、人工采纳及局部结构校验的结果不能作为真实服务通过证据。

## 语言资源边界

- 生产语言资源保留在 `web/src/locales/{zh-CN,en-US}.json`，不包含 `p`；生产入口无需加载原型资源。
- 原型专用文案维护在本目录 `locales/{zh-CN,en-US}.json`，只包含 `p` 命名空间，现有 `p.*` 调用保持兼容。
- [locales/index.ts](./locales/index.ts) 在原型入口合并生产公共资源与原型独立资源；共享组件继续使用 `common.*` 等生产键。隔离由资源文件与导入边界实现，不使用运行时过滤。
- `scripts/check-i18n-keys.mjs` 分别检查两套双语资源的键完整性、消息结构与命名空间归属，并检查生产源码中的 `p.*` 字面量和原型导入。它是静态检查，不执行任意动态构造的键或导入路径。

资产契约检查直接读取原型 `locales/`；合并入口的回归测试还核对两种语言的公共与原型取词。

## 定向检查入口

```sh
# 原型及直接引用的生产组件类型检查
pnpm -C web exec vue-tsc --noEmit -p prototypes/atlas-studio/tsconfig.json --pretty false

# 原型源码、语言键
pnpm exec eslint web/prototypes/atlas-studio
node scripts/check-i18n-keys.mjs

# 全部原型 Node 测试及既有资产契约检查，无需开发服务
pnpm -C web exec node --test 'prototypes/**/*.test.mjs' prototypes/atlas-studio/pages/assets/__tests__/assets-contract.mjs

# 双语完整性和隔离边界的独立工具回归
node --test scripts/__tests__/check-i18n-keys.test.mjs

# 以下为浏览器检查，需开发服务已运行
pnpm -C web exec node prototypes/atlas-studio/tests/interactions.mjs
pnpm -C web exec node prototypes/atlas-studio/tests/smoke.mjs
pnpm -C web exec node prototypes/atlas-studio/tests/responsive.mjs
pnpm -C web exec node prototypes/atlas-studio/tests/boundaries.mjs
pnpm -C web exec node prototypes/atlas-studio/tests/contrast.mjs
pnpm -C web exec node prototypes/atlas-studio/tests/visual-boundaries.mjs
```

浏览器脚本依赖现有 Playwright Chromium，使用开发端口 `4317`，结果和预览写入 `/tmp/atlas-review/`。这些命令是复核入口；2026-11-29 的文档执行者实际运行了补充要求的 20 组合对比度检查（20/20，最小 4.72:1），其他业务测试采用当时主会话及各域提供的证据。历史验证结果与独立审查范围集中在交付指南第 8 节。FE-02 整改已执行生产与原型 Node 测试及不写盘生产构建，结果见指南第 7 节；浏览器与 E2E 未重新执行。
