import type { GraphView } from '@/api/graph'

import type { SemanticContext, SemanticNotice } from './semanticView.ts'

export type GraphViewNode = GraphView['nodes'][number]

export type GraphViewEdge = GraphView['edges'][number]

export type PositionedNode = GraphViewNode & { x: number; y: number }

export type EdgePathOverride = { path: string; label?: { x: number; y: number } }

export type LayoutMark = {
  id: string
  /** 实例 IRI：携带则点击可下钻；类型区块不可点。 */
  iri?: string
  kind: 'rect' | 'circle' | 'sector'
  /** 标签锚点（也是 rect/circle 的几何中心）。 */
  x: number
  y: number
  /** rect 尺寸（中心对称）。 */
  w?: number
  h?: number
  /** circle 半径。 */
  r?: number
  /** sector 的完整 SVG path（环形扇区）。 */
  path?: string
  /** 类型色。 */
  fill: string
  label?: string
  sublabel?: string
  labelY?: number
}

export type LayoutTitle = {
  id: string
  x: number
  y: number
  text: string
  anchor?: 'start' | 'middle' | 'end'
}

export type LayoutResult = {
  width: number
  height: number
  groups: { type: string; y: number; nodes: PositionedNode[] }[]
  nodes: PositionedNode[]
  /** 布局可覆写边路径（树形折线等）；缺省时用 graphPaths 的曲线。 */
  edgePaths?: Record<number, EdgePathOverride>
  /** 划分图标记（旭日/矩形树/打包）：存在时画布只渲染标记，不渲染节点-边。 */
  marks?: LayoutMark[]
  /** 纯文字标注（甘特时间轴刻度、小多图图块标题）：不参与交互，只做刻度与分组说明。 */
  titles?: LayoutTitle[]
  /** 布局可收窄参与绘制的边（小多图各图块只画块内边）；缺省时画布用原始边。 */
  edges?: GraphViewEdge[]
  notices?: SemanticNotice[]
}

export type LayoutCompute = (
  graph: Pick<GraphView, 'nodes' | 'edges'>,
  context?: SemanticContext,
) => LayoutResult

export type LayoutPlugin = { id: string; compute: LayoutCompute }

export const NODE_W = 160

export const NODE_H = 52
