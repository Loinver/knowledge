import { clip, typeColor } from './markPresentation.ts'
import type {
  GraphViewNode,
  LayoutMark,
  LayoutPlugin,
  LayoutTitle,
  PositionedNode,
} from './model.ts'
import { nodeTime, utcTime } from './semanticView.ts'

const ISO_DATE = /^\d{4}-\d{2}-\d{2}/

function firstDateAttr(attrs: Record<string, unknown>): string | null {
  for (const value of Object.values(attrs)) {
    if (typeof value === 'string' && ISO_DATE.test(value)) return value.slice(0, 10)
  }
  return null
}

/** G-21 时间轴：按类型分泳道，横轴按首个日期属性（无日期的排尾部并标记）。 */
export const timeline: LayoutPlugin = {
  id: 'timeline',
  compute: (graph, context) => {
    const dated = graph.nodes.map((node) => ({
      node,
      date: context ? nodeTime(node, context) : utcTime(firstDateAttr(node.attrs)),
    }))
    const times = dated.filter((item) => item.date !== null).map((item) => item.date!)
    const min = times.length ? Math.min(...times) : 0
    const max = times.length ? Math.max(...times) : 1
    const span = Math.max(1, max - min)
    const types = [...new Set(graph.nodes.map((node) => node.type_iri))]
    const laneOf = new Map(types.map((type, index) => [type, index] as const))
    const laneHeight = 130
    const placed = dated.map(({ node, date }) => {
      const lane = laneOf.get(node.type_iri) ?? 0
      const ratio = date !== null ? (date - min) / span : 1.04
      return { ...node, x: 90 + ratio * 1060, y: 60 + lane * laneHeight + 36 }
    })
    return {
      width: 1240,
      height: Math.max(480, 120 + types.length * laneHeight + 70),
      groups: [],
      nodes: placed,
      edgePaths: {},
    }
  },
}

// ===== 时间与组合（G-22 甘特、G-31 小多图）=====

/** 从 attrs 里取全部 ISO 日期，返回 [最早, 最晚]；只有一个日期即零长度区间。 */
function dateRange(attrs: Record<string, unknown>): [string, string] | null {
  const dates = Object.values(attrs)
    .filter((value): value is string => typeof value === 'string' && ISO_DATE.test(value))
    .map((value) => value.slice(0, 10))
    .sort()
  if (!dates.length) return null
  return [dates[0]!, dates[dates.length - 1]!]
}

/**
 * G-22 履历甘特图：按类型分泳道，每个有起止日期的实体画一根甘特条，
 * 横轴是统一时间轴（顶部给出年月刻度）。同一泳道内时间上重叠的区间
 * 用告警色高亮，便于发现"同一部门同时有两条在职记录"这类问题。
 */
export const gantt: LayoutPlugin = {
  id: 'gantt',
  compute: (graph, context) => {
    const types = [...new Set(graph.nodes.map((node) => node.type_iri))]
    const rows = graph.nodes
      .map((node) => {
        const time = context ? nodeTime(node, context) : null
        const instant = time === null ? null : new Date(time).toISOString()
        return {
          node,
          range: context ? (instant ? [instant, instant] : null) : dateRange(node.attrs),
        }
      })
      .filter(
        (item): item is { node: GraphViewNode; range: [string, string] } => item.range !== null,
      )
    if (!rows.length) {
      return { width: 1240, height: 480, groups: [], nodes: [], marks: [], titles: [] }
    }

    const times = rows.flatMap((item) => item.range.map((date) => new Date(date).getTime()))
    const min = Math.min(...times)
    const max = Math.max(...times)
    const span = Math.max(1, max - min)

    const GUTTER = 130
    const PLOT = 1010
    const ROW_H = 40
    const LANE_GAP = 30
    const plotX = (time: number) => GUTTER + ((time - min) / span) * PLOT

    const marks: LayoutMark[] = []
    const titles: LayoutTitle[] = []
    const groups: { type: string; y: number; nodes: PositionedNode[] }[] = []
    const placed: PositionedNode[] = []

    // 顶部时间刻度：最多 7 个等距年月，首尾必在轴端点内。
    const ticks = Math.min(7, Math.max(2, new Set(rows.map((r) => r.range[0].slice(0, 7))).size))
    for (let index = 0; index < ticks; index += 1) {
      const ratio = ticks === 1 ? 0 : index / (ticks - 1)
      const time = min + ratio * span
      titles.push({
        id: `tick-${index}`,
        x: plotX(time),
        y: 34,
        text: new Date(time).toISOString().slice(0, 7),
        anchor: 'middle',
      })
    }

    let y = 80
    for (const type of types) {
      const lane = rows.filter((item) => item.node.type_iri === type)
      if (!lane.length) continue
      groups.push({ type, y: y - 16, nodes: [] })
      for (const { node, range } of lane) {
        const start = new Date(range[0]).getTime()
        const end = new Date(range[1]).getTime()
        const x0 = plotX(start)
        const x1 = plotX(end)
        const width = Math.max(12, x1 - x0)
        const overlapped = lane.some(
          (other) =>
            other.node.iri !== node.iri &&
            new Date(other.range[0]).getTime() < end &&
            start < new Date(other.range[1]).getTime(),
        )
        marks.push({
          id: `bar:${node.iri}`,
          iri: node.iri,
          kind: 'rect',
          x: x0 + width / 2,
          y,
          w: width,
          h: 20,
          fill: overlapped ? 'var(--s-violation)' : typeColor(type, types),
          label: clip(String(node.attrs.name ?? node.row_key), 16),
          sublabel: `${range[0]} → ${range[1]}`,
        })
        placed.push({ ...node, x: x0 + width / 2, y })
        y += ROW_H
      }
      y += LANE_GAP
    }

    return {
      width: GUTTER + PLOT + 70,
      height: Math.max(480, y + 40),
      groups,
      nodes: placed,
      marks,
      titles,
    }
  },
}
