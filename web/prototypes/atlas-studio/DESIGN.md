---
name: Atlas Studio
description: 知识中台独立高保真原型的已实现设计系统
colors:
  surface-background: '#f7f8fa'
  surface-panel: '#fff'
  surface-raised: '#fff'
  surface-overlay: '#fff'
  surface-inset: '#f0f2f4'
  surface-muted: '#f5f6f7'
  surface-hover: '#edf1f0'
  surface-selected: '#eaf3f0'
  surface-input: '#fff'
  surface-canvas: '#f7f9f9'
  foreground-primary: '#232b2b'
  foreground-secondary: '#515e5d'
  foreground-muted: '#626d6e'
  foreground-disabled: '#929b9c'
  action-primary: '#147461'
  action-hover: '#0d6150'
  action-pressed: '#0b5144'
  action-foreground: '#fff'
  action-soft: '#e9f4ef'
  border-default: '#dfe4e5'
  border-muted: '#e9ecee'
  border-emphasis: '#b9c8c3'
  focus-ring: '#147461'
  status-pass: '#24765a'
  status-violation: '#ba4144'
  status-na: '#637078'
  status-not-run: '#946514'
  status-info: '#426f9d'
  graph-entity: '#398372'
  graph-relation: '#5576a3'
  graph-derived-color: '#8a6ba4'
  graph-evidence: '#998052'
  graph-quarantine: '#a77830'
  graph-current: '#147461'
  semantic-ai: '#78619b'
  semantic-ai-soft: '#f1edf7'
  dark-surface-background: '#151a1c'
  dark-surface-panel: '#1d2426'
  dark-surface-raised: '#252d30'
  dark-surface-overlay: '#252d30'
  dark-surface-inset: '#111719'
  dark-surface-muted: '#242c2f'
  dark-surface-hover: '#2d383a'
  dark-surface-selected: '#223d35'
  dark-surface-input: '#1a2224'
  dark-surface-canvas: '#171e20'
  dark-foreground-primary: '#e4ebea'
  dark-foreground-secondary: '#bdc8c6'
  dark-foreground-muted: '#a0adac'
  dark-foreground-disabled: '#6c7c7b'
  dark-action-primary: '#8bccb4'
  dark-action-hover: '#a7ddc8'
  dark-action-pressed: '#6cbaa0'
  dark-action-foreground: '#142c22'
  dark-action-soft: '#223c33'
  dark-border-default: '#364244'
  dark-border-muted: '#2d3739'
  dark-border-emphasis: '#566d67'
  dark-focus-ring: '#8bccb4'
  dark-status-pass: '#8bccaa'
  dark-status-violation: '#f09b9f'
  dark-status-na: '#a0adac'
  dark-status-not-run: '#e1be78'
  dark-status-info: '#aac8ec'
  dark-graph-entity: '#84c3ae'
  dark-graph-relation: '#9fb9de'
  dark-graph-derived-color: '#c5a9df'
  dark-graph-evidence: '#d6bd86'
  dark-graph-quarantine: '#e1be78'
  dark-graph-current: '#8bccb4'
  dark-semantic-ai: '#c4abdf'
  dark-semantic-ai-soft: '#352d41'
typography:
  headline:
    fontFamily: '-apple-system, BlinkMacSystemFont, Segoe UI, PingFang SC, Hiragino Sans GB, Microsoft YaHei, sans-serif'
    fontSize: '26px'
    fontWeight: 650
    lineHeight: 1.35
    letterSpacing: '-0.035em'
  title:
    fontSize: '17px'
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: '-0.02em'
  section:
    fontSize: '15px'
    fontWeight: 600
    lineHeight: 1.35
  body:
    fontFamily: '-apple-system, BlinkMacSystemFont, Segoe UI, PingFang SC, Hiragino Sans GB, Microsoft YaHei, sans-serif'
    fontSize: '14px'
    lineHeight: 1.5
    letterSpacing: '0.005em'
  table:
    fontSize: '13px'
  caption:
    fontSize: '12px'
  mono:
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'
    fontSize: '12px'
rounded:
  small: '4px'
  control: '7px'
  panel: '11px'
  overlay: '12px'
  pill: '999px'
spacing:
  space-1: '4px'
  space-2: '8px'
  space-3: '12px'
  space-4: '16px'
  space-5: '24px'
  space-6: '32px'
  space-7: '40px'
  space-8: '48px'
components:
  button-primary:
    backgroundColor: '{colors.action-primary}'
    textColor: '{colors.action-foreground}'
    typography: '{typography.body}'
    rounded: '{rounded.control}'
    padding: '0 10px'
    height: '36px'
  button-primary-hover:
    backgroundColor: '{colors.action-hover}'
  button-primary-active:
    backgroundColor: '{colors.action-pressed}'
  button-primary-dark:
    backgroundColor: '{colors.dark-action-primary}'
    textColor: '{colors.dark-action-foreground}'
  button-outline:
    backgroundColor: '{colors.surface-background}'
    textColor: '{colors.foreground-primary}'
    rounded: '{rounded.control}'
    height: '36px'
  button-ghost:
    backgroundColor: 'transparent'
    textColor: '{colors.foreground-primary}'
    rounded: '{rounded.control}'
    height: '36px'
  button-link:
    backgroundColor: 'transparent'
    textColor: '{colors.action-primary}'
  input:
    textColor: '{colors.foreground-primary}'
    typography: '{typography.body}'
    rounded: '{rounded.control}'
    padding: '4px 10px'
    height: '36px'
  nav-selected:
    backgroundColor: '{colors.action-soft}'
    textColor: '{colors.action-primary}'
    rounded: '{rounded.control}'
    padding: '11px 12px'
  panel:
    backgroundColor: '{colors.surface-panel}'
    rounded: '{rounded.panel}'
  status-pass:
    backgroundColor: 'color-mix(in srgb, var(--status-pass) 8%, var(--surface-panel))'
    textColor: '{colors.status-pass}'
    padding: '3px 7px'
    rounded: '5px'
  modal:
    backgroundColor: '{colors.surface-overlay}'
    rounded: '{rounded.overlay}'
    padding: '26px'
    width: 'min(520px, calc(100vw - 32px))'
---

# Design System: Atlas Studio

## Overview

**Creative North Star: "可追溯的知识工作台"**

以继续工作、资产语义和可信证据组织业务信息，保持状态与版本上下文可见。灰白与石墨承载日常操作，青绿强调可执行动作，AI 和图谱分类色承担对应语义。深色通过中性表面的明度区分层级，保持长时间工作所需的克制与密度。

核验日期：2026-11-29；基线：`0076737`。本文件从原型 `studio.css`、生产 `styles/tokens.css`、实际 UI import 及页面样式抽取；frontmatter 是记录的 token 层，运行时真值仍在源码。原型及新增 `p` 语料以外的工作树改动不属于本轮。A–D 图片未提供，仅依据文字 brief；无照片或 AI 栅格素材。

**Key Characteristics:**

- 灰白 / 石墨表面与青绿动作色，状态有文字和图标。
- 紧凑导航、明确标题与主操作，业务内容保持可追溯上下文。
- 表格、表单及画布共用主题，辅助面板按宽度切换。

## Colors

frontmatter 原名对应 `studio.css` 中去掉 `--` 的变量；`dark-` 前缀记录 `[data-theme='dark']` 的同名覆盖，保留源码的 CSS 色值格式。浅色 `foreground-muted` 当前为 `#626d6e`，深色为 `#a0adac`；旧浅色值不应沿用。

| 语义 / 别名                               | 实际变量                                                                                                                        | 用途                                               |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| background / surface / foreground         | `--surface-background` / `--surface-panel` / `--foreground-primary`                                                             | 全局底、内容表面、正文                             |
| muted                                     | `--surface-muted` + `--foreground-muted`                                                                                        | 弱背景与辅助文字，前景和背景角色分开               |
| raised / overlay / inset / input / canvas | `--surface-raised` / `--surface-overlay` / `--surface-inset` / `--surface-input` / `--surface-canvas`                           | 表面层级及工作区域                                 |
| hover / selected                          | `--surface-hover` / `--surface-selected`，菜单使用 `--action-soft`                                                              | 悬停与选中背景                                     |
| primary                                   | `--action-primary` / `--action-hover` / `--action-pressed` / `--action-foreground`                                              | 默认、悬停、按下及按钮文字                         |
| border / focus                            | `--border-default` / `--border-muted` / `--border-emphasis` / `--focus-ring`                                                    | 分隔、强调边框及键盘焦点                           |
| success / destructive / warning           | `--status-pass` / `--status-violation` / `--status-not-run`                                                                     | 成功、违规、警示；NOT_RUN 标记仍采用中性图标与文字 |
| NA / info                                 | `--status-na` / `--status-info`                                                                                                 | 不适用及信息提示                                   |
| accent / AI                               | `--semantic-ai` / `--semantic-ai-soft`                                                                                          | 智能辅助语义，不作为通用主按钮色                   |
| graph                                     | `--graph-entity` / `--graph-relation` / `--graph-derived-color` / `--graph-evidence` / `--graph-quarantine` / `--graph-current` | 实体、关系、推导、证据、隔离及当前选择             |

生产兼容别名 `--primary/--muted/--destructive/--ring` 由 `tokens.css` 指向上述语义变量；Tailwind 的 `accent` 实际映射 `--shadcn-accent`（悬停表面），原型 `--accent` 则为 AI 色，两者用途不能混淆。图谱页面还有局部类型图例；token 列表不等于每一类节点均直接以该 token 着色。

本次常用文字色对比度实测为浅深色各 10 对，共 20/20 达到 4.5:1，最小 4.72:1；证据 `/tmp/atlas-review/contrast.json`。范围含辅助文字与 panel/muted/background/inset/selected、主按钮、软强调和错误 / 警示文字，不代表完整 WCAG 验收、所有色对或所有状态都经过测量。sidecar 的八阶 tonalRamp 是面板展示用合成元数据，不是源码采用的配色或已测量色对。

## Typography

正文使用生产 `--font-sans` 的中文系统字体栈；数字、IRI、时间和版本使用 `--font-mono` 及 tabular nums。没有下载字体或另设营销展示字体。

实际层级为 h1 26px / 650、h2 17px / 600、h3 15px / 600、正文 14px、表格 13px、辅助文字 12px；标题行高继承 1.35，正文继承 1.5。表格主名称常用 13px / 550。窄屏全局 h1 调为 23px，局部业务标题仍以页面源码为准。原始 brief 的建议尺度不覆盖这些实测源码值。

## Layout

桌面壳层为 240px 侧栏和 56px 顶栏；折叠侧栏为 72px。页面默认上下 20px、左右 24px 边距，大屏沿用同一尺度；1279px 及以下侧栏为 216px、页面边距 20px，767px 及以下侧栏转为 240px 抽屉，页面顶部与两侧边距 16px、底部预留 65px 操作空间。详情与列表返回通过共享状态 / URL 保留筛选、页码及合理滚动位置。

间距基底沿用生产 4/8/12/16/24/32/40/48px；实际组合还使用 10、18、20、22、28px。工作台主栏与辅助栏的间距统一为 16px，与并排的继续工作卡片间距一致；767px 及以下单列区块间距为 20px。常规控件 36px，小控件 32px，大控件 40px；默认表格行 48px、紧凑 40px，表头 42px，近期资产局部行 62px。表格横向滚动在 `.table-wrap` 内。

设计器资源区默认 224px、属性区 282px，可水平调整且有宽度限制；图谱过滤 232px、详情 300px。1280px 及以下收紧辅助宽度，1100px 及以下以资源 / 画布 / 属性或过滤 / 画布 / 详情切换代替同时挤压三栏。设计器画布区域最小 660px 高（中窄屏 600px），图谱最小 640px 高；没有为满足截图而把这些工作区高度定义为任意页面的通用规则。

这些是源码布局事实。75 组合响应式已提供通过证据，但视觉修正后的截图及整体验收仍由主会话更新，见 [交付指南](../../../docs/development/knowledge-prototype.md)。

## Elevation & Depth

日常面板通过细边框和表面明度分层。结构面板无常态阴影；Dialog 和反馈 toast 复用 overlay 阴影，演示触发器有轻阴影，不能描述为全系统无阴影。

sidecar 记录浅色 overlay `0 14px 48px rgb(24 42 36 / 16%)`、深色 overlay `0 14px 48px rgb(0 0 0 / 32%)` 和演示触发器 `0 2px 8px rgb(20 38 30 / 5%)`。遮罩浅色继承生产 `rgb(15 23 36 / 48%)`，深色原型覆盖为 `rgb(0 6 8 / 65%)`；焦点 outline 为 2px、offset 3px，shadcn primitive 另有 ring-3。

## Shapes

原型控件 7px、面板 11px、浮层 12px；生产小形状 4px、pill 999px。状态标记局部 5px，callout 8px，业务块还使用 9/10px。边框通常 1px；圆形头像、节点类型标识和 pill 仅在对应组件使用，不能为统一圆角把它们改成同一矩形。

## Components

| 组件 / 来源                                                         | 形态与适用状态                                                                                                                                                                                                              |
| ------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Button`，生产 `ui/primitives/button`                               | default / outline / secondary / ghost / destructive / link；主色 hover / pressed，非菜单按钮按下位移 1px；焦点 ring、禁用及 aria-invalid；加载反馈由业务 busy / 图标组合                                                    |
| `Input`，生产 `ui/primitives/input`                                 | 36px、7px；透明基础底色及深色 input 混合背景；placeholder、focus ring、禁用 / aria-invalid；搜索在外围叠加 Lucide 图标                                                                                                      |
| `Checkbox/Switch`，生产 primitives                                  | checked / unchecked、禁用、focus / aria-invalid；表格选择与开关直接沿用 Reka Vue 事件契约                                                                                                                                   |
| 原生 `select/textarea/radio/date`；生产 `UiSelect`                  | select / textarea 常规最小 36px、textarea 最小 90px；radio 用主强调；审计执行人用 UiSelect 组合选择，日期用原生控件                                                                                                         |
| `Modal`，组合生产 Dialog                                            | 默认宽 520px、wide 780px，都限制为 viewport 减 32px；最大高度 viewport 减 48px并内部滚动；焦点进入、Tab 锁定、Esc 关闭与触发焦点恢复；草稿决策有保存 / 放弃 / 留在编辑                                                      |
| DropdownMenu / TooltipProvider                                      | 用户菜单直接复用；TooltipProvider 延迟 250ms；图标按钮实际也依靠 title / aria-label，不声称每个按钮都渲染 Tooltip                                                                                                           |
| 导航 / 面包屑 / tabs / 树 / 分页                                    | 壳层复用 `visibleMenu/menuTrail/menuLeaves`；菜单 hover 与 soft 选中；tabs 用下划线和文字；树选中联动内容；详情不平铺进侧栏                                                                                                 |
| 表格 / 面板                                                         | 原生业务表格，13px；行 hover、selected、checkbox、密度及显示列；panel 背景与边框，填充由业务布局决定，不套固定卡片间距                                                                                                      |
| `StatusBadge`                                                       | 原型新增；枚举同时显示 Lucide 图标和翻译文字。PASS/PUBLISHED 等 success，VIOLATION/FAILED 等 danger，DRAFT/PARTIAL warning；NA/NOT_RUN 区分图标及文本                                                                       |
| `StateSurface` / callout / toast / 进度                             | 原型新增场景组合；六行骨架、空数据、无结果、权限、错误及部分失败；role=status / alert；业务进度使用模拟运行计数，失败保留输入                                                                                               |
| `PageHeader`                                                        | 原型新增；标题、说明、返回及主操作。可选 eyebrow 存在于源码，但未将其装饰样式确立为新页面规则                                                                                                                               |
| `GraphCanvas`，生产 `views/graph/browse/components/GraphCanvas.vue` | 图谱页直接复用；选择、展开、过滤、平移、缩放与详情外围由原型组合，节点名 / 关系标签保持可读                                                                                                                                 |
| `DesignerCanvas`，原型组合                                          | 复用生产 `components/graph/viewport` 的 `fitCamera/resizeCamera/wheelCamera/zoomAt` 与 `designerGeometry` 的 `designerEdges`；资源、节点及属性交互为原型实现；窄屏默认 95% 聚焦节点，工具栏置于画布左上，适应全图为显式操作 |

图标使用实际 `@lucide/vue`（清单版本 1.77.0），常用 16/18/20px；控件来自现有 shadcn-vue 源码，底层 `reka-ui` 清单版本 2.11.0，Tailwind 4.3.5。版本描述是当前清单事实，未初始化或升级依赖。

动效事实：token fast 160ms、普通按钮 / 链接 170ms、移动导航 180ms，Dialog primitive 100ms，骨架 1.5s、spinner 1s。减少动态效果偏好禁用循环动画和过渡。组件片段只作 sidecar 静态样式预览，不替代 Vue 行为或实际可访问性验证。

## Do's and Don'ts

### Do:

- **Do** 以文字、图标和状态色共同表达结果，保留 PASS / VIOLATION / NA / NOT_RUN 四态。
- **Do** 复用现有 Vue primitives 与画布基础能力，保持版本和证据上下文。
- **Do** 将普通滚轮用于画布平移，显式按钮或 Ctrl/⌘ 用于缩放。
- **Do** 对失败保留输入，对草稿离开提供保存、放弃和继续编辑。

### Don't:

- **Don't** 将模拟连接、运行、AI 采纳或未执行校验写成真实服务通过。
- **Don't** 用整页重渐变、霓虹描边、玻璃表面或装饰性大脑图片替代业务内容。
- **Don't** 将已发布版本与草稿混同，或让上游修改静默影响冻结引用。
- **Don't** 将 20 个常用文字色对通过写成完整 WCAG 验收。

未规范化或修复：源码可选 eyebrow 未收录为可复用视觉规范；独立 QA 提出的修正已实现并经定向回归验证，最终复核结论见交付指南。本轮只记录真实 token / 组件，不将未决缺陷固化为新规则，也不在文档任务中改源码。
