import type { GraphViewNode, LayoutPlugin, PositionedNode } from './model.ts'
import { gridLayout } from './network.ts'

const REGION_KEYS = ['region', 'province', 'city', 'address', 'location', '地区', '城市', '地址']

function regionOf(attrs: Record<string, unknown>): string | null {
  for (const key of REGION_KEYS) {
    const value = attrs[key]
    if (typeof value === 'string' && value.trim()) return value.trim()
  }
  return null
}

/** G-25 地理分布：按区域属性聚块（无地图瓦片，区域名标注在块首节点）；无区域属性退化网格。 */
export const geo: LayoutPlugin = {
  id: 'geo',
  compute: (graph) => {
    const buckets = new Map<string, GraphViewNode[]>()
    let hasRegion = false
    for (const node of graph.nodes) {
      const region = regionOf(node.attrs)
      if (region === null) continue
      hasRegion = true
      buckets.set(region, [...(buckets.get(region) ?? []), node])
    }
    if (!hasRegion) return gridLayout(graph.nodes)
    const regionless = graph.nodes.filter((node) => regionOf(node.attrs) === null)
    const placed: PositionedNode[] = []
    let blockX = 60
    let blockY = 60
    let rowHeight = 0
    for (const [region, members] of [...buckets.entries()].sort(
      (a, b) => b[1].length - a[1].length,
    )) {
      const cols = Math.min(4, members.length)
      const blockWidth = cols * 215
      if (blockX + blockWidth > 1560 && blockX > 60) {
        blockX = 60
        blockY += rowHeight + 190
        rowHeight = 0
      }
      members.forEach((node, i) => {
        placed.push({
          ...node,
          x: blockX + 115 + (i % cols) * 215,
          y: blockY + 95 + Math.floor(i / cols) * 110,
        })
      })
      if (placed.length) {
        const first = placed[placed.length - members.length]!
        placed[placed.length - members.length] = {
          ...first,
          attrs: { ...first.attrs, __region__: region },
        }
      }
      rowHeight = Math.max(rowHeight, Math.ceil(members.length / cols) * 110 + 80)
      blockX += blockWidth + 120
    }
    // 无区域属性的节点排在收尾块，绝不静默丢弃
    if (regionless.length) {
      const cols = Math.min(4, regionless.length)
      regionless.forEach((node, i) => {
        placed.push({
          ...node,
          x: blockX + 115 + (i % cols) * 215,
          y: blockY + 95 + Math.floor(i / cols) * 110,
        })
      })
    }
    return {
      width: 1620,
      height: Math.max(480, blockY + rowHeight + 140),
      groups: [],
      nodes: placed,
      edgePaths: {},
    }
  },
}
