import type { GraphView } from '@/api/graph'

import { assignLevels, layeredResult } from './layered.ts'
import type { GraphViewEdge, GraphViewNode, LayoutPlugin } from './model.ts'
import { force, gridLayout } from './network.ts'

/**
 * G-16 本体模式图：类型级视图——实体类型聚合为节点（标签带计数）、
 * 关系聚合为类型边（props.count 为实例边数），点击下钻由外层处理。
 */
export const schema: LayoutPlugin = {
  id: 'schema',
  compute: (graph) => {
    const aggregated = typeGraph(graph)
    return { ...force.compute(aggregated), edges: aggregated.edges }
  },
}

/** 类型级聚合图（G-18/G-19 公共基础）。 */
function typeGraph(graph: Pick<GraphView, 'nodes' | 'edges'>): {
  nodes: GraphViewNode[]
  edges: GraphViewEdge[]
} {
  const byType = new Map<string, GraphViewNode[]>()
  for (const node of graph.nodes) {
    byType.set(node.type_iri, [...(byType.get(node.type_iri) ?? []), node])
  }
  const typeOf = new Map(graph.nodes.map((node) => [node.iri, node.type_iri] as const))
  const byPair = new Map<string, GraphViewEdge>()
  for (const edge of graph.edges) {
    const st = typeOf.get(edge.subject)
    const ot = typeOf.get(edge.object_)
    if (!st || !ot) continue
    const key = JSON.stringify([st, edge.predicate, ot, edge.kind])
    const previous = byPair.get(key)
    if (previous) {
      previous.props = { count: Number(previous.props?.count) + 1 }
    } else {
      byPair.set(key, { ...edge, subject: st, object_: ot, props: { count: 1 } })
    }
  }
  const edges = [...byPair.values()]
  const nodes: GraphViewNode[] = [...byType.entries()].map(([type, members]) => ({
    ...members[0]!,
    iri: type,
    type_iri: type,
    row_key: String(members.length),
    attrs: {
      name: type.split(/[/#]/).filter(Boolean).at(-1) || type,
      __typeCount__: members.length,
    },
    distance: 0,
  }))
  return { nodes, edges }
}

/** G-18 桑基（类型级流向）：类型分层排布，边宽以 count 标注。 */
export const sankey: LayoutPlugin = {
  id: 'sankey',
  compute: (graph) => {
    const aggregated = typeGraph(graph)
    const levels = assignLevels(aggregated)
    return {
      ...(levels ? layeredResult(levels, aggregated) : gridLayout(aggregated.nodes)),
      edges: aggregated.edges,
    }
  },
}

/** G-19 弦图（类型级圆周）：类型节点圆周分布，边带实例计数。 */
export const chord: LayoutPlugin = {
  id: 'chord',
  compute: (graph) => {
    const aggregated = typeGraph(graph)
    const size = 760
    return {
      width: size,
      height: size,
      groups: [],
      edges: aggregated.edges,
      nodes: aggregated.nodes.map((node, index) => {
        const angle = (2 * Math.PI * index) / aggregated.nodes.length - Math.PI / 2
        return {
          ...node,
          x: size / 2 + Math.cos(angle) * (size / 2 - 130),
          y: size / 2 + Math.sin(angle) * (size / 2 - 130),
        }
      }),
      edgePaths: {},
    }
  },
}
