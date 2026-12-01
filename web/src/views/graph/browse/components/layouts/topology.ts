import type { GraphViewEdge, GraphViewNode, LayoutPlugin, PositionedNode } from './model.ts'
import { gridLayout } from './network.ts'

/** 强连通分量找出全部环上实体；迭代遍历避免长链耗尽调用栈。 */
export function findCycleNodes(nodes: GraphViewNode[], edges: GraphViewEdge[]): Set<string> {
  const iris = new Set(nodes.map((node) => node.iri))
  const adj = new Map<string, string[]>()
  const reverse = new Map<string, string[]>()
  const inCycle = new Set<string>()
  for (const edge of edges) {
    if (!iris.has(edge.subject) || !iris.has(edge.object_)) continue
    adj.set(edge.subject, [...(adj.get(edge.subject) ?? []), edge.object_])
    reverse.set(edge.object_, [...(reverse.get(edge.object_) ?? []), edge.subject])
    if (edge.subject === edge.object_) inCycle.add(edge.subject)
  }
  const visited = new Set<string>()
  const finished: string[] = []
  for (const root of iris) {
    if (visited.has(root)) continue
    const stack: [string, boolean][] = [[root, false]]
    while (stack.length) {
      const [node, exiting] = stack.pop()!
      if (exiting) {
        finished.push(node)
        continue
      }
      if (visited.has(node)) continue
      visited.add(node)
      stack.push([node, true])
      for (const next of adj.get(node) ?? []) if (!visited.has(next)) stack.push([next, false])
    }
  }
  visited.clear()
  for (const root of finished.reverse()) {
    if (visited.has(root)) continue
    const members: string[] = []
    const stack = [root]
    while (stack.length) {
      const node = stack.pop()!
      if (visited.has(node)) continue
      visited.add(node)
      members.push(node)
      stack.push(...(reverse.get(node) ?? []).filter((next) => !visited.has(next)))
    }
    if (members.length > 1) for (const node of members) inCycle.add(node)
  }
  return inCycle
}

/** G-09 环路检测视图：环上实体内环居中，环外实体外圈网格。 */
export const cycleView: LayoutPlugin = {
  id: 'cycle_view',
  compute: (graph) => {
    const cycleNodes = findCycleNodes(graph.nodes, graph.edges)
    const onCycle = graph.nodes.filter((node) => cycleNodes.has(node.iri))
    const offCycle = graph.nodes.filter((node) => !cycleNodes.has(node.iri))
    const radius = 150
    const center = 480
    const ringNodes = onCycle.map((node, index) => {
      const angle = (2 * Math.PI * index) / onCycle.length - Math.PI / 2
      return { ...node, x: center + Math.cos(angle) * radius, y: 330 + Math.sin(angle) * radius }
    })
    const rest = gridLayout(offCycle)
    const shifted = rest.nodes.map((node) => ({ ...node, x: node.x + 900 }))
    return {
      width: Math.max(1400, 900 + rest.width),
      height: Math.max(660, rest.height),
      groups: rest.groups.map((group) => ({ ...group, nodes: [] })),
      nodes: [...ringNodes, ...shifted],
      edgePaths: {},
    }
  },
}

/** 连通分量（无向）：社区划分基础。 */
function components(nodes: GraphViewNode[], edges: GraphViewEdge[]): GraphViewNode[][] {
  const adj = new Map<string, string[]>()
  for (const edge of edges) {
    adj.set(edge.subject, [...(adj.get(edge.subject) ?? []), edge.object_])
    adj.set(edge.object_, [...(adj.get(edge.object_) ?? []), edge.subject])
  }
  const seen = new Set<string>()
  const out: GraphViewNode[][] = []
  for (const node of nodes) {
    if (seen.has(node.iri)) continue
    const members: GraphViewNode[] = []
    const queue = [node.iri]
    seen.add(node.iri)
    while (queue.length) {
      const current = queue.shift()!
      const self = nodes.find((item) => item.iri === current)
      if (self) members.push(self)
      for (const next of adj.get(current) ?? []) {
        if (!seen.has(next)) {
          seen.add(next)
          queue.push(next)
        }
      }
    }
    out.push(members)
  }
  return out.sort((a, b) => b.length - a.length)
}

/** G-14 社区聚类：连通分量分块排布，块间留白，最大块在前。 */
export const community: LayoutPlugin = {
  id: 'community',
  compute: (graph) => {
    const groups = components(graph.nodes, graph.edges)
    const placed: PositionedNode[] = []
    let blockX = 60
    let blockY = 60
    let rowHeight = 0
    let index = 0
    for (const members of groups) {
      const cols = Math.min(4, members.length)
      const blockWidth = cols * 215
      if (blockX + blockWidth > 1560 && blockX > 60) {
        blockX = 60
        blockY += rowHeight + 150
        rowHeight = 0
      }
      members.forEach((node, i) => {
        placed.push({
          ...node,
          x: blockX + 115 + (i % cols) * 215,
          y: blockY + 55 + Math.floor(i / cols) * 110,
        })
      })
      rowHeight = Math.max(rowHeight, Math.ceil(members.length / cols) * 110)
      blockX += blockWidth + 120
      index += 1
    }
    void index
    return {
      width: 1620,
      height: Math.max(480, blockY + rowHeight + 140),
      groups: [],
      nodes: placed,
      edgePaths: {},
    }
  },
}
