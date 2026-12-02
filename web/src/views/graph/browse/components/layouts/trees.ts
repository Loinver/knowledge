import { hierarchy, tree as d3tree } from 'd3-hierarchy'

import type {
  EdgePathOverride,
  GraphViewEdge,
  GraphViewNode,
  LayoutPlugin,
  PositionedNode,
} from './model.ts'
import { NODE_H, NODE_W } from './model.ts'
import { gridLayout } from './network.ts'

/**
 * 从边集合取一父映射：edge (child -> parent) 语义（自引用/汇报线）。
 * 每个节点只保留第一条父边，因此产物必是森林，环结构会产生空根集。
 */
function parentLinks(
  nodes: GraphViewNode[],
  edges: GraphViewEdge[],
): Map<string, { parent: string; edgeId: number }> {
  const iris = new Set(nodes.map((node) => node.iri))
  const parents = new Map<string, { parent: string; edgeId: number }>()
  for (const edge of edges) {
    if (!iris.has(edge.subject) || !iris.has(edge.object_)) continue
    if (edge.subject === edge.object_) continue
    if (!parents.has(edge.subject)) {
      parents.set(edge.subject, { parent: edge.object_, edgeId: edge.id })
    }
  }
  return parents
}

function elbow(
  source: { x: number; y: number },
  target: { x: number; y: number },
): EdgePathOverride {
  const midY = (source.y + target.y) / 2
  return {
    path: `M ${source.x} ${source.y} C ${source.x} ${midY}, ${target.x} ${midY}, ${target.x} ${target.y}`,
    label: { x: (source.x + target.x) / 2, y: midY },
  }
}

function edgeOverrides(
  placed: PositionedNode[],
  parents: Map<string, { parent: string; edgeId: number }>,
): Record<number, EdgePathOverride> {
  const byIri = new Map(placed.map((node) => [node.iri, node]))
  const overrides: Record<number, EdgePathOverride> = {}
  for (const [child, link] of parents) {
    const source = byIri.get(child)
    const target = byIri.get(link.parent)
    if (source && target) overrides[link.edgeId] = elbow(source, target)
  }
  return overrides
}

function treeLayoutFactory(id: string, horizontal: boolean): LayoutPlugin {
  return {
    id,
    compute: (graph) => {
      const parents = parentLinks(graph.nodes, graph.edges)
      const rootIris = graph.nodes.filter((node) => !parents.has(node.iri)).map((node) => node.iri)
      const hasAnyLink = parents.size > 0
      if (!hasAnyLink || !rootIris.length) {
        // 无父子结构或全为环：退化为网格（环检测见后端规则阶段）
        return gridLayout(graph.nodes)
      }
      const byIri = new Map(graph.nodes.map((node) => [node.iri, node]))
      const childrenOf = (iri: string) =>
        graph.nodes.filter((node) => parents.get(node.iri)?.parent === iri).map((node) => node.iri)
      const data = hierarchy('__root__', (iri: string) =>
        iri === '__root__' ? rootIris : childrenOf(iri),
      )
      d3tree<string>().nodeSize(horizontal ? [NODE_H + 46, 230] : [NODE_W + 85, 165])(data)
      const placed: PositionedNode[] = []
      data.each((item) => {
        const node = byIri.get(item.data)
        if (!node) return // 虚根不渲染
        const px = (horizontal ? item.y : item.x) ?? 0
        const py = (horizontal ? item.x : item.y) ?? 0
        const x = horizontal ? px + 90 : px + 140
        const y = horizontal ? py + 70 : py + 60
        placed.push({ ...node, x, y })
      })
      const maxBreadth = Math.max(...placed.map((node) => (horizontal ? node.y : node.x)), 0)
      const maxDepth = Math.max(...placed.map((node) => (horizontal ? node.x : node.y)), 0)
      void 0
      const width = horizontal ? Math.max(900, maxDepth + NODE_W + 130) : maxBreadth + NODE_W + 200
      const height = horizontal ? maxBreadth + NODE_H + 140 : maxDepth + NODE_H + 130
      return {
        width,
        height: Math.max(480, height),
        groups: [],
        nodes: placed,
        edgePaths: edgeOverrides(placed, parents),
      }
    },
  }
}

/** G-01 组织架构树：自引用边（child -> parent）折线树，支持子树筛选与汇报线切换。 */
export const orgTree = treeLayoutFactory('org_tree', false)

/** G-02 缩进目录树：横向树（左根右叶），适合懒加载与键盘导航。 */
export const indentTree = treeLayoutFactory('indent_tree', true)

/**
 * G-27 影响面：被依赖者在上的依赖树。
 * 与组织树相反，这里 subject 是"依赖方上方的被依赖方"——
 * 即边 (a -> b) 表示 a 依赖 b，b 应在 a 之上，受影响面自上而下展开。
 */
function impactParentLinks(
  nodes: GraphViewNode[],
  edges: GraphViewEdge[],
): Map<string, { parent: string; edgeId: number }> {
  const iris = new Set(nodes.map((node) => node.iri))
  const parents = new Map<string, { parent: string; edgeId: number }>()
  for (const edge of edges) {
    if (!iris.has(edge.subject) || !iris.has(edge.object_)) continue
    if (edge.subject === edge.object_) continue
    // 反向：object 是被依赖方（父），subject 是依赖方（子）
    if (!parents.has(edge.subject)) {
      parents.set(edge.subject, { parent: edge.object_, edgeId: edge.id })
    }
  }
  return parents
}

export const impact: LayoutPlugin = {
  id: 'impact',
  compute: (graph) => {
    const parents = impactParentLinks(graph.nodes, graph.edges)
    const rootIris = graph.nodes.filter((node) => !parents.has(node.iri)).map((node) => node.iri)
    if (!parents.size || !rootIris.length) return gridLayout(graph.nodes)
    const byIri = new Map(graph.nodes.map((node) => [node.iri, node]))
    const childrenOf = (iri: string) =>
      graph.nodes.filter((node) => parents.get(node.iri)?.parent === iri).map((node) => node.iri)
    const data = hierarchy('__root__', (iri: string) =>
      iri === '__root__' ? rootIris : childrenOf(iri),
    )
    d3tree<string>().nodeSize([NODE_W + 85, 165])(data)
    const placed: PositionedNode[] = []
    data.each((item) => {
      const node = byIri.get(item.data)
      if (!node) return
      const px = item.x ?? 0
      const py = item.y ?? 0
      placed.push({ ...node, x: px + 140, y: py + 60 })
    })
    if (!placed.length) return gridLayout(graph.nodes)
    const maxBreadth = Math.max(...placed.map((node) => node.x), 0)
    const maxDepth = Math.max(...placed.map((node) => node.y), 0)
    const overrides: Record<number, EdgePathOverride> = {}
    for (const [child, link] of parents) {
      const source = placed.find((node) => node.iri === child)
      const target = placed.find((node) => node.iri === link.parent)
      if (source && target) overrides[link.edgeId] = elbow(target, source)
    }
    return {
      width: Math.max(900, maxBreadth + NODE_W + 200),
      height: Math.max(480, maxDepth + NODE_H + 130),
      groups: [],
      nodes: placed,
      edgePaths: overrides,
    }
  },
}
