# Atlas Studio · 知识中台设计原型

独立、可交互的 Vue 3 / TypeScript 原型，复用项目已有 shadcn-vue、Tailwind 4、Lucide Vue 和画布基础能力。业务主线为「标准语义资产 → 本体装配与校验 → 数据接入 → 映射与抽取 → 图谱与证据」，同时覆盖知识库、治理、系统及账户页面。

核验日期：2026-11-29；Git 基线：`0076737`。本轮范围为本目录及 `web/src/locales/{zh-CN,en-US}.json` 的新增 `p` 命名空间；交付指南记录在下方链接。其他已有工作树改动不属于本轮，包版本不代表正式发布版本。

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

最终语料入口统一为生产两份语言文件的 `p` 命名空间；整合后的检查状态见交付指南末尾。

## 定向检查入口

```sh
# 原型及直接引用的生产组件类型检查
pnpm -C web exec vue-tsc --noEmit -p prototypes/atlas-studio/tsconfig.json --pretty false

# 原型源码、语言键
pnpm exec eslint web/prototypes/atlas-studio
node scripts/check-i18n-keys.mjs

# 草稿状态；需开发服务已运行的浏览器检查
pnpm -C web exec node --test prototypes/atlas-studio/tests/drafts.test.mjs
pnpm -C web exec node prototypes/atlas-studio/tests/interactions.mjs
pnpm -C web exec node prototypes/atlas-studio/tests/smoke.mjs
pnpm -C web exec node prototypes/atlas-studio/tests/responsive.mjs
pnpm -C web exec node prototypes/atlas-studio/tests/boundaries.mjs
pnpm -C web exec node prototypes/atlas-studio/tests/contrast.mjs
pnpm -C web exec node prototypes/atlas-studio/tests/visual-boundaries.mjs
```

浏览器脚本依赖现有 Playwright Chromium，使用开发端口 `4317`，结果和预览写入 `/tmp/atlas-review/`。这些命令是复核入口；文档执行者本轮实际运行了补充要求的 20 组合对比度检查（20/20，最小 4.72:1），其他业务测试采用主会话及各域提供的证据。最终验证结果与独立审查范围集中在交付指南第 8 节。
