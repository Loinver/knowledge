import type { LayoutPlugin, PositionedNode } from './model.ts'

/** G-17 客商供应链图：买卖两端分列，双角色节点居中，金额在边上（props）。 */
export const supplyChain: LayoutPlugin = {
  id: 'supply_chain',
  compute: (graph) => {
    const iris = new Set(graph.nodes.map((node) => node.iri))
    const left = new Set<string>()
    const right = new Set<string>()
    for (const edge of graph.edges) {
      if (!iris.has(edge.subject) || !iris.has(edge.object_) || edge.subject === edge.object_)
        continue
      left.add(edge.subject)
      right.add(edge.object_)
    }
    for (const iri of [...left]) {
      if (!right.has(iri)) continue
      left.delete(iri)
      right.delete(iri)
    }
    const middle = graph.nodes.filter((node) => !left.has(node.iri) && !right.has(node.iri))
    const columns: Set<string>[] = [left, right]
    const placed: PositionedNode[] = []
    columns.forEach((column, columnIndex) => {
      graph.nodes
        .filter((node) => column.has(node.iri))
        .forEach((node, index) => {
          placed.push({ ...node, x: columnIndex === 0 ? 170 : 790, y: 70 + index * 120 })
        })
    })
    middle.forEach((node, index) => {
      placed.push({ ...node, x: 480, y: 70 + index * 120 })
    })
    const rows = Math.max(left.size, right.size, middle.length, 3)
    return {
      width: 990,
      height: Math.max(480, 140 + rows * 120),
      groups: [],
      nodes: placed,
      edgePaths: {},
    }
  },
}

/** G-13 二部图：按边的方向把节点分到左右两列（通用二部布局）。 */
export const bipartite: LayoutPlugin = {
  id: 'bipartite',
  compute: (graph) => supplyChain.compute(graph),
}
