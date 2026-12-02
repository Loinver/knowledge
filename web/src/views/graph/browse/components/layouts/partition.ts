import {
  hierarchy,
  pack as d3pack,
  partition as d3partition,
  treemap as d3treemap,
  treemapSquarify,
} from 'd3-hierarchy'

import type { GraphView } from '@/api/graph'

import { clip, typeColor } from './markPresentation.ts'
import type { GraphViewNode, LayoutMark, LayoutPlugin } from './model.ts'
import type { SemanticContext } from './semanticView.ts'
import { numericValue, semanticValue } from './semanticView.ts'

type PartitionDatum = {
  name: string
  iri?: string
  typeIri?: string
  children?: PartitionDatum[]
  value?: number
}

function partitionRoot(graph: Pick<GraphView, 'nodes'>, context?: SemanticContext): PartitionDatum {
  const byType = new Map<string, GraphViewNode[]>()
  for (const node of graph.nodes) {
    byType.set(node.type_iri, [...(byType.get(node.type_iri) ?? []), node])
  }
  return {
    name: '__ontology__',
    children: [...byType.entries()].map(([type, members]) => ({
      name: type,
      typeIri: type,
      children: members.map((member) => ({
        name: String(member.attrs.name ?? member.row_key),
        iri: member.iri,
        typeIri: type,
        value: context
          ? (numericValue(
              semanticValue(
                member,
                context.config.measure_property_iri,
                context.fields,
                context.instanceNamespace,
              ),
            ) ?? 0)
          : 1,
      })),
    })),
  }
}

function shortType(iri: string): string {
  return iri.split(/[/#]/).filter(Boolean).at(-1) || iri
}

/** 环形扇区 path（角度从正上方顺时针）。 */
function sectorPath(
  cx: number,
  cy: number,
  inner: number,
  outer: number,
  a0: number,
  a1: number,
): string {
  const point = (radius: number, angle: number) =>
    `${(cx + radius * Math.sin(angle)).toFixed(2)},${(cy - radius * Math.cos(angle)).toFixed(2)}`
  // A full ring needs two arcs per circle: one arc with coincident endpoints has no area.
  if (a1 - a0 >= Math.PI * 2 - 1e-6) {
    const middle = a0 + Math.PI
    return [
      `M ${point(outer, a0)}`,
      `A ${outer} ${outer} 0 1 1 ${point(outer, middle)}`,
      `A ${outer} ${outer} 0 1 1 ${point(outer, a0)}`,
      `L ${point(inner, a0)}`,
      `A ${inner} ${inner} 0 1 0 ${point(inner, middle)}`,
      `A ${inner} ${inner} 0 1 0 ${point(inner, a0)}`,
      'Z',
    ].join(' ')
  }
  const largeArc = a1 - a0 > Math.PI ? 1 : 0
  return [
    `M ${point(outer, a0)}`,
    `A ${outer} ${outer} 0 ${largeArc} 1 ${point(outer, a1)}`,
    `L ${point(inner, a1)}`,
    `A ${inner} ${inner} 0 ${largeArc} 0 ${point(inner, a0)}`,
    'Z',
  ].join(' ')
}

/** G-03 旭日图：内环类型、外环实例，实例角度按计数占比分配。 */
export const sunburst: LayoutPlugin = {
  id: 'sunburst',
  compute: (graph, context) => {
    const W = 760
    const cx = W / 2
    const cy = W / 2
    const types = [...new Set(graph.nodes.map((node) => node.type_iri))]
    const root = d3partition<PartitionDatum>().size([2 * Math.PI, 1])(
      hierarchy<PartitionDatum>(partitionRoot(graph, context), (d) => d.children).sum(
        (d) => d.value ?? 0,
      ),
    )
    const r0 = 120
    const r1 = 250
    const r2 = W / 2 - 16
    const marks: LayoutMark[] = []
    root.each((item) => {
      if (item.depth === 0) return
      const isType = item.depth === 1
      const typeIri = item.data.typeIri ?? ''
      const inner = isType ? r0 : r1
      const outer = isType ? r1 : r2
      const mid = (item.x0 + item.x1) / 2
      const labelRadius = (inner + outer) / 2
      marks.push({
        id: isType ? `type:${typeIri}` : `inst:${item.data.iri}`,
        iri: isType ? undefined : item.data.iri,
        kind: 'sector',
        path: sectorPath(cx, cy, inner, outer, item.x0, item.x1),
        x: cx + labelRadius * Math.sin(mid),
        y: cy - labelRadius * Math.cos(mid),
        fill: typeColor(typeIri, types),
        label: clip(isType ? shortType(typeIri) : item.data.name, 10),
        sublabel: isType ? `${item.value ?? 0}` : undefined,
      })
    })
    return {
      width: W,
      height: W,
      groups: types.map((type) => ({ type, y: 0, nodes: [] })),
      nodes: [],
      marks,
    }
  },
}

/** G-04 矩形树图：类型分块、实例占面积（按实例计数），可下钻点击。 */
export const treemapLayout: LayoutPlugin = {
  id: 'treemap',
  compute: (graph, context) => {
    const W = 1240
    const H = 760
    const types = [...new Set(graph.nodes.map((node) => node.type_iri))]
    const root = d3treemap<PartitionDatum>()
      .tile(treemapSquarify)
      .size([W, H])
      .paddingInner(3)
      .paddingTop(22)(
      hierarchy<PartitionDatum>(partitionRoot(graph, context), (d) => d.children).sum(
        (d) => d.value ?? 0,
      ),
    )
    const marks: LayoutMark[] = []
    root.each((item) => {
      if (item.depth === 0) return
      const isType = item.depth === 1
      const w = item.x1 - item.x0
      const h = item.y1 - item.y0
      const typeIri = item.data.typeIri ?? ''
      marks.push({
        id: isType ? `type:${typeIri}` : `inst:${item.data.iri}`,
        iri: isType ? undefined : item.data.iri,
        kind: 'rect',
        x: (item.x0 + item.x1) / 2,
        y: (item.y0 + item.y1) / 2,
        w,
        h,
        fill: typeColor(typeIri, types),
        label: clip(isType ? shortType(typeIri) : item.data.name, isType ? 16 : 12),
        sublabel: isType && h > 50 ? `${item.value ?? 0}` : undefined,
        labelY: isType ? item.y0 + 14 : undefined,
      })
    })
    return {
      width: W,
      height: H,
      groups: types.map((type) => ({ type, y: 0, nodes: [] })),
      nodes: [],
      marks,
    }
  },
}

/** G-05 圆形打包图：类型大圆嵌套实例小圆（按实例计数定半径）。 */
export const pack: LayoutPlugin = {
  id: 'pack',
  compute: (graph, context) => {
    const W = 760
    const types = [...new Set(graph.nodes.map((node) => node.type_iri))]
    const root = d3pack<PartitionDatum>().size([W, W]).padding(4)(
      hierarchy<PartitionDatum>(partitionRoot(graph, context), (d) => d.children).sum(
        (d) => d.value ?? 0,
      ),
    )
    const marks: LayoutMark[] = []
    root.each((item) => {
      if (item.depth === 0) return
      const isType = item.depth === 1
      const typeIri = item.data.typeIri ?? ''
      marks.push({
        id: isType ? `type:${typeIri}` : `inst:${item.data.iri}`,
        iri: isType ? undefined : item.data.iri,
        kind: 'circle',
        x: item.x ?? 0,
        y: item.y ?? 0,
        r: item.r ?? 0,
        fill: typeColor(typeIri, types),
        label: clip(isType ? shortType(typeIri) : item.data.name, 12),
        sublabel: isType && (item.r ?? 0) > 40 ? `${item.value ?? 0}` : undefined,
      })
    })
    return {
      width: W,
      height: W,
      groups: types.map((type) => ({ type, y: 0, nodes: [] })),
      nodes: [],
      marks,
    }
  },
}
