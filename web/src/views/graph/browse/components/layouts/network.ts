import { forceCenter, forceCollide, forceLink, forceManyBody, forceSimulation } from 'd3-force'

import { NODE_RADIUS } from '../../../../../components/graph/viewport.ts'
import type { GraphViewNode, LayoutPlugin, LayoutResult } from './model.ts'

export function gridLayout(nodes: GraphViewNode[]): LayoutResult {
  let row = 0
  const groups = [...new Set(nodes.map((node) => node.type_iri))].map((type) => {
    const members = nodes.filter((node) => node.type_iri === type)
    const y = row * 110 + 35
    const placed = members.map((node, index) => ({
      ...node,
      x: 115 + (index % 4) * 215,
      y: y + 55 + Math.floor(index / 4) * 110,
    }))
    row += Math.ceil(members.length / 4) + 1
    return { type, y, nodes: placed }
  })
  return {
    width: 900,
    height: Math.max(480, row * 110),
    groups,
    nodes: groups.flatMap((group) => group.nodes),
  }
}

/** 通用网格（全图总览，按类型分行）。 */
export const typeGrid: LayoutPlugin = {
  id: 'type_grid',
  compute: (graph) => gridLayout(graph.nodes),
}

function ringLayout(nodes: GraphViewNode[]): LayoutResult {
  const rings = [0, 1, 2].map((distance) => nodes.filter((node) => node.distance === distance))
  const radii = [0, Math.max(210, (rings[1]!.length * 180) / (2 * Math.PI)), 0]
  radii[2] = rings[2]!.length
    ? Math.max(radii[1]! + 210, (rings[2]!.length * 180) / (2 * Math.PI))
    : 0
  const size = Math.max(700, Math.max(...radii) * 2 + 220)
  return {
    width: size,
    height: size,
    groups: [],
    nodes: rings.flatMap((ring, distance) =>
      ring.map((node, index) => {
        const angle = (2 * Math.PI * index) / ring.length - Math.PI / 2
        return {
          ...node,
          x: size / 2 + Math.cos(angle) * radii[distance]!,
          y: size / 2 + Math.sin(angle) * radii[distance]!,
        }
      }),
    ),
  }
}

/** G-11 自我中心距离环（1/2 度，中心高亮）。 */
export const ring: LayoutPlugin = { id: 'ring', compute: (graph) => ringLayout(graph.nodes) }

/** G-10 力导向关系网络：确定性模拟（固定迭代 + 固定初值），可测可复现。 */
export const force: LayoutPlugin = {
  id: 'force',
  compute: (graph) => {
    const nodes = graph.nodes.map((node, index) => ({
      ...node,
      x: ((index * 97) % 860) + 40,
      y: ((index * 53) % 560) + 40,
    }))
    const byIri = new Map(nodes.map((node) => [node.iri, node]))
    const links = graph.edges
      .filter((edge) => byIri.has(edge.subject) && byIri.has(edge.object_))
      .map((edge) => ({ source: byIri.get(edge.subject)!, target: byIri.get(edge.object_)! }))
    forceSimulation(nodes as never)
      .force(
        'link',
        forceLink(links as never)
          .distance(170)
          .strength(0.5),
      )
      .force('charge', forceManyBody().strength(-360))
      .force('center', forceCenter(450, 330))
      .force('collide', forceCollide(95))
      .stop()
      .tick(220)
    const placed = nodes.map((node) => ({
      ...node,
      x: Math.max(90, Math.min(830, node.x ?? 450)),
      y: Math.max(50, Math.min(620, node.y ?? 330)),
    }))
    return { width: 900, height: 660, groups: [], nodes: placed }
  },
}

/** G-15 多方关系：枢纽居中内环，邻居按枢纽分组进入自适应同心层。 */
export const nary: LayoutPlugin = {
  id: 'nary',
  compute: (graph) => {
    const degree = new Map<string, number>()
    for (const edge of graph.edges) {
      degree.set(edge.subject, (degree.get(edge.subject) ?? 0) + 1)
      degree.set(edge.object_, (degree.get(edge.object_) ?? 0) + 1)
    }
    const sorted = [...graph.nodes].sort(
      (a, b) => (degree.get(b.iri) ?? 0) - (degree.get(a.iri) ?? 0),
    )
    const hubs = sorted.slice(0, Math.max(1, Math.ceil(graph.nodes.length / 6)))
    const hubSet = new Set(hubs.map((node) => node.iri))
    const spokes = sorted.filter((node) => !hubSet.has(node.iri))
    // 圆盘直径加留白；用弦长限制层容量，避免固定圆周挤压高阶节点。
    const spacing = NODE_RADIUS * 2 + 24
    const hubRadius =
      hubs.length > 1 ? Math.max(110, spacing / (2 * Math.sin(Math.PI / hubs.length))) : 0
    const byHub = new Map<string | undefined, GraphViewNode[]>()
    for (const node of spokes) {
      const hub =
        graph.edges.find(
          (edge) =>
            (edge.subject === node.iri && hubSet.has(edge.object_)) ||
            (edge.object_ === node.iri && hubSet.has(edge.subject)),
        ) ?? null
      const key = hub ? (hubSet.has(hub.subject) ? hub.subject : hub.object_) : undefined
      byHub.set(key, [...(byHub.get(key) ?? []), node])
    }
    // 共享外层避免多个枢纽的独立圆盘互相覆盖；同枢纽邻居保持连续顺序。
    const members = [
      ...hubs.flatMap((hub) => byHub.get(hub.iri) ?? []),
      ...(byHub.get(undefined) ?? []),
    ]
    const rings: { radius: number; nodes: GraphViewNode[] }[] = []
    let offset = 0
    let radius = Math.max(230, hubRadius + spacing)
    while (offset < members.length) {
      const capacity = Math.floor(Math.PI / Math.asin(spacing / (2 * radius)))
      rings.push({ radius, nodes: members.slice(offset, offset + capacity) })
      offset += capacity
      radius += spacing
    }
    const extent = (rings.at(-1)?.radius ?? hubRadius) + NODE_RADIUS + 32
    const width = Math.max(1560, Math.ceil(extent * 2))
    const height = Math.max(680, Math.ceil(extent * 2))
    const placeRing = (nodes: GraphViewNode[], radius: number) =>
      nodes.map((node, index) => {
        const angle = (2 * Math.PI * index) / nodes.length - Math.PI / 2
        return {
          ...node,
          x: width / 2 + Math.cos(angle) * radius,
          y: height / 2 + Math.sin(angle) * radius,
        }
      })
    return {
      width,
      height,
      groups: [],
      nodes: [
        ...placeRing(hubs, hubRadius),
        ...rings.flatMap((ring) => placeRing(ring.nodes, ring.radius)),
      ],
      edgePaths: {},
    }
  },
}
