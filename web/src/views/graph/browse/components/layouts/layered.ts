import type { GraphView } from '@/api/graph'

import type { LayoutPlugin, LayoutResult, PositionedNode } from './model.ts'
import { NODE_W } from './model.ts'
import { gridLayout } from './network.ts'

/**
 * 分层：把节点按边的上下方向（up -> down）做最长路径分层，
 * 环上节点落到最后一层；层内按 IRI 稳定排序。无可用边返回 null。
 */
export function assignLevels(
  graph: Pick<GraphView, 'nodes' | 'edges'>,
): { level: Map<string, number>; order: Map<string, number> } | null {
  const iris = new Set(graph.nodes.map((node) => node.iri))
  const incoming = new Map<string, string[]>()
  const outgoing = new Map<string, string[]>()
  let usable = 0
  for (const edge of graph.edges) {
    if (!iris.has(edge.subject) || !iris.has(edge.object_) || edge.subject === edge.object_)
      continue
    usable += 1
    outgoing.set(edge.subject, [...(outgoing.get(edge.subject) ?? []), edge.object_])
    incoming.set(edge.object_, [...(incoming.get(edge.object_) ?? []), edge.subject])
  }
  if (!usable) return null
  const level = new Map<string, number>()
  const queue: string[] = []
  for (const iri of iris) {
    if (!incoming.get(iri)?.length) {
      level.set(iri, 0)
      queue.push(iri)
    }
  }
  // 环安全：真实场景会有刻意保留的持股环（如 1002<->1007），
  // 层级上限 = 节点数，环上的节点停止增长，绝不允许无限松弛。
  const levelCap = iris.size
  while (queue.length) {
    const current = queue.shift()!
    const currentLevel = level.get(current) ?? 0
    if (currentLevel >= levelCap) continue
    for (const next of outgoing.get(current) ?? []) {
      if ((level.get(next) ?? -Infinity) < currentLevel + 1 && currentLevel + 1 <= levelCap) {
        level.set(next, currentLevel + 1)
        queue.push(next)
      }
    }
  }
  const maxAssigned = Math.max(-1, ...level.values())
  for (const iri of iris) {
    if (!level.has(iri)) level.set(iri, maxAssigned + 1)
  }
  const perLevel = new Map<number, string[]>()
  for (const node of graph.nodes) {
    const lv = level.get(node.iri) ?? 0
    perLevel.set(lv, [...(perLevel.get(lv) ?? []), node.iri])
  }
  const order = new Map<string, number>()
  for (const [, list] of [...perLevel.entries()].sort((a, b) => a[0] - b[0])) {
    list.sort((a, b) => a.localeCompare(b)).forEach((iri, index) => order.set(iri, index))
  }
  return { level, order }
}

export function layeredResult(
  levels: { level: Map<string, number>; order: Map<string, number> },
  graph: Pick<GraphView, 'nodes' | 'edges'>,
): LayoutResult {
  const { level, order } = levels
  const perLevel = new Map<number, PositionedNode[]>()
  for (const node of graph.nodes) {
    const lv = level.get(node.iri) ?? 0
    const index = order.get(node.iri) ?? 0
    const placed: PositionedNode = {
      ...node,
      x: 140 + index * (NODE_W + 90),
      y: 80 + lv * 170,
    }
    perLevel.set(lv, [...(perLevel.get(lv) ?? []), placed])
  }
  const maxLevel = Math.max(0, ...perLevel.keys())
  const maxRow = Math.max(1, ...[...perLevel.values()].map((nodes) => nodes.length))
  return {
    width: Math.max(900, 240 + maxRow * (NODE_W + 90)),
    height: Math.max(480, 160 + maxLevel * 170),
    groups: [],
    nodes: [...perLevel.values()].flat(),
    edgePaths: {},
  }
}

/** G-06 股权穿透图：股东在上、被投企业在下分层；比例在边上显示（props）。 */
export const equityTree: LayoutPlugin = {
  id: 'equity_tree',
  compute: (graph) => {
    const levels = assignLevels(graph)
    return levels ? layeredResult(levels, graph) : gridLayout(graph.nodes)
  },
}

/** G-07 实际控制人链：优先用派生乘积边（间接持股）分层成链。 */
export const controlChain: LayoutPlugin = {
  id: 'control_chain',
  compute: (graph) => {
    const derived = graph.edges.filter((edge) => edge.kind === 'DERIVED' && edge.props)
    const levels = assignLevels(derived.length ? { nodes: graph.nodes, edges: derived } : graph)
    return levels ? layeredResult(levels, graph) : gridLayout(graph.nodes)
  },
}

// ===== 第三批增强形态（P1/P2） =====
function layeredHorizontal(
  levels: { level: Map<string, number>; order: Map<string, number> },
  graph: Pick<GraphView, 'nodes' | 'edges'>,
): LayoutResult {
  const { level, order } = levels
  const perLevel = new Map<number, PositionedNode[]>()
  for (const node of graph.nodes) {
    const lv = level.get(node.iri) ?? 0
    const index = order.get(node.iri) ?? 0
    perLevel.set(lv, [
      ...(perLevel.get(lv) ?? []),
      { ...node, x: 120 + lv * 190, y: 80 + index * 120 },
    ])
  }
  const maxLevel = Math.max(0, ...perLevel.keys())
  const maxRow = Math.max(1, ...[...perLevel.values()].map((nodes) => nodes.length))
  return {
    width: Math.max(900, 260 + maxLevel * 190),
    height: Math.max(480, 160 + maxRow * 120),
    groups: [],
    nodes: [...perLevel.values()].flat(),
    edgePaths: {},
  }
}

/** G-08 集团族谱：横向控股树（层沿横轴、成员沿纵轴）。 */
export const clanTree: LayoutPlugin = {
  id: 'clan_tree',
  compute: (graph) => {
    const levels = assignLevels(graph)
    return levels ? layeredHorizontal(levels, graph) : gridLayout(graph.nodes)
  },
}
