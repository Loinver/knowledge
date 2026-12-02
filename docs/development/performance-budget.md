# 前端体积预算与图布局容量基准

核验日期：2026-12-01。项目 K，最终业务代码基线 `1ed6abb` 加本批工具差异；阈值来源保留各次测量说明。本工具属于 P2 任务 FE07，仅提供显式检查入口，不修改产品行为、Vite 配置或 CI。后续接入构建或 CI 需独立 review。

## 显式命令

前置条件：使用仓库现有依赖，Node 满足根 `package.json` 的 `>=22.18.0`；本轮 Node `v22.22.3`、web 本地 Vite `6.4.3`。不安装依赖。

```sh
pnpm run check:budget:web
pnpm run benchmark:graph
node --test scripts/__tests__/check-web-budget.test.mjs scripts/__tests__/benchmark-graph.test.mjs
```

需要保存可复验 JSON 时直接运行 Node 入口，避免 pnpm 的命令提示混入文件：

```sh
node scripts/check-web-budget.mjs > /tmp/knowledge-fe07-budget.json
node scripts/benchmark-graph.mjs > /tmp/knowledge-fe07-graph.json
```

两个工具成功退出 0；预算超限、缺入口/路由块/静态依赖、非法预算 schema、缺图输入或计算结果不满足断言时退出 1。失败输出 JSON `status: FAIL`，错误说明同时写 stderr。体积工具支持 `--budget path.json`，用于显式验证其他预算；不会改写预算文件。

## 生产 JavaScript 预算

[检查工具](../../scripts/check-web-budget.mjs) 用 `createRequire(web/package.json)` 定位本地 Vite，再动态 import。读取现有生产配置，用 `build.write:false` 在内存中构建，`emptyOutDir:false` 保留已有 dist，`watch:null` 禁止后台 watch；`configLoader:runner` 避免写入临时配置包。不写 dist、不启动服务，不运行 vue-tsc；本命令不代表完整产品构建或发布验收。

入口必须唯一且对应 `web/index.html`。三个路由按 `facadeModuleId` 对应源码定位，不依赖带 hash 的文件名：

- `src/views/ontology/designer/DesignerPage.vue`
- `src/views/data-integration/mapping/MappingWorkbenchPage.vue`
- `src/views/graph/browse/GraphBrowsePage.vue`

统计入口块、入口静态闭包、全部 JavaScript chunks，以及三个路由块与各自静态闭包。闭包包含起始块，只递归 `imports`，按文件名去重，排除 `dynamicImports`；循环依赖不会重复计数。全部 JS 包含动态路由块；CSS、图片等非 JS assets 不在本预算范围。

测量对象是 Vite 完成生产转换、分块与压缩后返回的内存 JS chunk code（inline 测量），不读取既有 dist；不包含 CSS、HTML 或浏览器成本。`rawBytes` 使用 UTF-8 字节数；`gzipBytes` 使用 Node `gzipSync` 默认参数逐文件压缩后相加，不把闭包拼成一段再压缩。JSON 包含逐块字节数、SHA-256、静态/动态 imports 和闭包文件名，支持按同一源码与依赖环境复验。每次比较应保持 Node、Vite、`pnpm-lock.yaml` 及源码/配置一致；JSON 记录本轮 Node/Vite，预算基线元数据仅包含 date/node，不能由此假定依赖一致。路由闭包可能包含已加载的入口/共享运行时；它表示完整静态依赖集合，不是已缓存首屏后的增量下载量，不能把三个闭包直接求和。

[预算配置](../../scripts/web-performance-budget.json) schemaVersion 为 1，强制存在全部入口及路由的 raw/gzip 正整数字节上限；未知字段、遗漏字段、无效基线日期/Node 或非整数/零/负数上限明确失败。实测值等于上限时通过。上限使用 `ceil(基线 × 1.10)`，约 10% 余量用于提示体积回退，并非性能 SLA、网络传输保证或浏览器响应时间门槛。

### 基线与阈值来源

主会话提供的 `/tmp/knowledge-p2-build-baseline.json`：2026-12-01、Node `v22.22.3`，作为入口、全部 JS 和三个单路由块的阈值基线。补充路由闭包由本工具在同日共享工作区实测；两次工作区已发生组件修改，不能宣称同版本控制实验。

| 指标                                             | 阈值基线 raw / gzip 字节 |  raw / gzip 上限 |
| ------------------------------------------------ | -----------------------: | ---------------: |
| entry                                            |          444529 / 150289 |  488982 / 165318 |
| entryStaticClosure（2 chunks）                   |          664707 / 230164 |  731178 / 253181 |
| allJavaScript（114 chunks）                      |         1751036 / 584977 | 1926140 / 643475 |
| DesignerPage 单块                                |            86853 / 26498 |    95539 / 29148 |
| MappingWorkbenchPage 单块                        |            74268 / 17859 |    81695 / 19645 |
| GraphBrowsePage 单块                             |           127009 / 39441 |   139710 / 43386 |
| DesignerPage 静态闭包（31 chunks，补测）         |          839805 / 291274 |  923786 / 320402 |
| MappingWorkbenchPage 静态闭包（37 chunks，补测） |          887877 / 303427 |  976665 / 333770 |
| GraphBrowsePage 静态闭包（36 chunks，补测）      |          966497 / 335197 | 1063147 / 368717 |

P0 前审计入口闭包 gzip `271362` 仅为历史参考，未用于阈值，也不作为同版本性能对照。预算调整需说明源码/依赖变化与新测量依据，不为消除失败盲目提高上限。

## 图布局容量基准

[容量工具](../../scripts/benchmark-graph.mjs) 直接导入既有 `layouts/index.ts` 的 `resolveLayout(...).compute` 和 `graphLayout.ts` 的 `graphPaths`。不导入其他 scripts，不修改全局环境变量、产品模块或图数据；不调用 DOM、不启动服务、无浏览器/E2E。

两份虚构夹具固定 200 nodes，分别 199 edges 与 1000 edges。前 199 条构成有根链，稠密夹具额外 801 条使用固定 seed `0x20261201`、32-bit LCG（乘数 1664525、增量 1013904223）生成端点，保留不同事实 ID；可能包含同端点的平行事实。JSON 记录种子、生成器标识、输入与输出 SHA-256。

每个节点有名称、每条边有谓词，输入潜在标签分别为 `200+199=399`、`200+1000=1200`；输出另记节点、路径及潜在标签数。这里的标签数是可计算的潜在数量，不等于画布缩放/选择策略实际显示的 SVG 文本数量。

| 本轮布局  | 路径参数与覆盖                                                           |
| --------- | ------------------------------------------------------------------------ |
| type_grid | scale=1、radius=42、avoidNodes=false                                     |
| force     | scale=1、radius=42、avoidNodes=false；包含现有同步 220 ticks             |
| org_tree  | scale=1、radius=42、avoidNodes=true；对应 GraphCanvas 当前组织树避障路径 |
| nary      | scale=1、radius=42、avoidNodes=false                                     |

两种容量 × 四种布局共 8 cases。GraphCanvas 的 `equity_tree` 等其他层级模式也开启 avoidNodes，但本轮未测，不能由 org_tree 结果推广。节点选中放大、实际 camera、拖动、布局语义 context、其他布局和真实数据分布未覆盖。

每 case 热身 3 次，固定重复 20 次；分别记录 compute、graphPaths 与两者总耗时，使用 nearest-rank 的 p50/p95，并保留原始毫秒样本。克隆、序列化、哈希、结果校验都在计时区间外。每次检查结果确定性、数值有限/无 NaN、节点与事实 ID 不丢失、路径与标签锚点存在、输入不变。`PASS` 只表示这些断言成立，不设容易受机器负载影响的时间硬门槛。

基准衡量 Node 纯计算容量，不测浏览器 FPS、SVG 渲染、布局绘制、点击命中、交互延迟或网络性能。力导向和稠密组织树避障可能明显慢于网格；保留实测值给主会话判断，工具不改变算法和产品行为。

## 本轮验证边界

定向工具测试覆盖超限退出、非法 schema/缺失输入、静态闭包去重及动态排除、UTF-8/gzip 度量、固定种子夹具、百分位计算、结果/输入断言，以及 mock 本地 Vite 的 write:false 与已有 dist 保留。真实内存构建和完整 8-case 基准由上方两个入口复验，最终实测以运行输出 JSON 为准。

整组工具测试99项通过，其中新增预算/基准测试11项。CLI测试曾发现macOS临时路径别名导致入口不执行却退出0；入口现用真实路径比较，测试同时覆盖显式符号链接启动、有效JSON报告和失败退出码，未通过删断言绕过。

主会话独立核对工具的入口定位、闭包去重、动态依赖排除、字节与gzip口径、失败退出和计时范围。未接入CI或修改Vite；工具单测与纯计算通过不代表完整产品行为或发布验收。

最终内存构建预算通过：入口静态闭包 `664707 / 230139` raw/gzip字节，全部114个JS块 `1752815 / 585640` 字节。后续组件修改和产物hash改变会使gzip小幅变化，不能把几字节差异当作性能优化结论。

本次固定夹具8个case均满足有限几何、确定性、身份完整和输入不变断言，合计compute与路径计算耗时如下（毫秒，四舍五入至两位）：

| 节点/边  | 布局      |    p50 |     p95 |
| -------- | --------- | -----: | ------: |
| 200/199  | type_grid |   0.66 |    1.13 |
| 200/199  | force     | 218.08 |  272.91 |
| 200/199  | org_tree  |   3.49 |    3.95 |
| 200/199  | nary      |   1.54 |    2.14 |
| 200/1000 | type_grid |   1.70 |    3.68 |
| 200/1000 | force     | 277.17 |  301.79 |
| 200/1000 | org_tree  | 968.31 | 1077.96 |
| 200/1000 | nary      |   4.56 |    5.52 |

环境为Darwin x64、Node v22.22.3；表中为综合回归结束后的最终复测值，原始输出保存在本轮临时文件 `/tmp/knowledge-final-graph.json`。未隔离操作系统和其他应用负载，结果只是本次环境下的观察值。稠密组织树避障和同步力导向值得下一次针对性性能调查，不能由这些Node耗时推断浏览器FPS。本批没有调整布局算法或容量上限。
