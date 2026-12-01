import type { GraphViewNode, LayoutPlugin, LayoutTitle, PositionedNode } from './model.ts'

/**
 * G-31 小多图对比：取实例最多的那一类实体，按度数取前若干个作为小图中心，
 * 每个中心画一张 1 跳邻域小图，网格并排、**统一半径**（同一比例尺），
 * 便于横向比较不同企业的关系规模；图块标题标注中心实体与邻居数。
 */
export const smallMultiples: LayoutPlugin = {
  id: 'small_multiples',
  compute: (graph) => {
    const degree = new Map<string, number>()
    const neighbours = new Map<string, string[]>()
    for (const edge of graph.edges) {
      degree.set(edge.subject, (degree.get(edge.subject) ?? 0) + 1)
      degree.set(edge.object_, (degree.get(edge.object_) ?? 0) + 1)
      const forward = neighbours.get(edge.subject) ?? []
      forward.push(edge.object_)
      neighbours.set(edge.subject, forward)
      const backward = neighbours.get(edge.object_) ?? []
      backward.push(edge.subject)
      neighbours.set(edge.object_, backward)
    }
    const byIri = new Map(graph.nodes.map((node) => [node.iri, node] as const))
    const byType = new Map<string, GraphViewNode[]>()
    for (const node of graph.nodes) {
      byType.set(node.type_iri, [...(byType.get(node.type_iri) ?? []), node])
    }
    const target = [...byType.entries()].sort(
      (a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]),
    )[0]
    if (!target) {
      return { width: 940, height: 480, groups: [], nodes: [], titles: [] }
    }
    const centres = [...target[1]]
      .sort(
        (a, b) => (degree.get(b.iri) ?? 0) - (degree.get(a.iri) ?? 0) || a.iri.localeCompare(b.iri),
      )
      .slice(0, 6)

    const TILE_W = 470
    const TILE_H = 400
    // 统一比例尺：所有小图用同一邻居半径，图块大小也一致。
    const RADIUS = 125
    const MAX_NEIGHBOURS = 6
    const columns = Math.min(3, centres.length)
    const rowsCount = Math.ceil(centres.length / columns)

    const titles: LayoutTitle[] = []
    const placed: PositionedNode[] = []
    const used = new Set<string>()
    const tileSets: Set<string>[] = []

    centres.forEach((centre, index) => {
      if (used.has(centre.iri)) return
      const cx = (index % columns) * TILE_W + TILE_W / 2
      const cy = Math.floor(index / columns) * TILE_H + TILE_H / 2
      const ring = [...new Set(neighbours.get(centre.iri) ?? [])]
        .filter((iri) => !used.has(iri) && byIri.has(iri))
        .sort((a, b) => (degree.get(b) ?? 0) - (degree.get(a) ?? 0) || a.localeCompare(b))
        .slice(0, MAX_NEIGHBOURS)
      const members = [centre, ...ring.map((iri) => byIri.get(iri)!)]
      const tile = new Set(members.map((node) => node.iri))
      tileSets.push(tile)
      members.forEach((node) => used.add(node.iri))

      placed.push({ ...centre, x: cx, y: cy })
      ring.forEach((iri, ringIndex) => {
        const node = byIri.get(iri)!
        const angle = (2 * Math.PI * ringIndex) / ring.length - Math.PI / 2
        placed.push({
          ...node,
          x: cx + Math.cos(angle) * RADIUS,
          y: cy + Math.sin(angle) * RADIUS,
        })
      })
      titles.push({
        id: `tile:${centre.iri}`,
        x: cx,
        y: cy - TILE_H / 2 + 30,
        text: `${String(centre.attrs.name ?? centre.row_key)} · ${ring.length}`,
        anchor: 'middle',
      })
    })

    // 只保留落在同一个图块内的边：跨图块的边会把两张小图连起来，破坏"并排对比"。
    const edges = graph.edges.filter((edge) =>
      tileSets.some((tile) => tile.has(edge.subject) && tile.has(edge.object_)),
    )

    return {
      width: columns * TILE_W,
      height: Math.max(480, rowsCount * TILE_H),
      groups: [],
      nodes: placed,
      titles,
      edges,
    }
  },
}
