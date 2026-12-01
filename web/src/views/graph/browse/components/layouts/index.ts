/** SVG 图谱浏览布局入口：公开契约、注册顺序与语义配置解析。 */
import { chord, sankey, schema } from './aggregated.ts'
import { bipartite, supplyChain } from './bipartite.ts'
import { geo } from './geo.ts'
import { clanTree, controlChain, equityTree } from './layered.ts'
import type { LayoutPlugin, LayoutResult } from './model.ts'
import { force, gridLayout, nary, ring, typeGrid } from './network.ts'
import { pack, sunburst, treemapLayout } from './partition.ts'
import {
  fieldsFor,
  hasSemanticConfig,
  nodeTime,
  numericValue,
  semanticBindings,
  type SemanticNotice,
  semanticValue,
} from './semanticView.ts'
import { smallMultiples } from './smallMultiples.ts'
import { gantt, timeline } from './temporal.ts'
import { community, cycleView, findCycleNodes } from './topology.ts'
import { impact, indentTree, orgTree } from './trees.ts'

export { typeColor } from './markPresentation.ts'
export type {
  EdgePathOverride,
  GraphViewEdge,
  GraphViewNode,
  LayoutCompute,
  LayoutMark,
  LayoutPlugin,
  LayoutResult,
  LayoutTitle,
  PositionedNode,
} from './model.ts'
export { NODE_H, NODE_W } from './model.ts'

export const LAYOUTS: LayoutPlugin[] = [
  typeGrid,
  ring,
  force,
  orgTree,
  indentTree,
  equityTree,
  controlChain,
  supplyChain,
  timeline,
  schema,
  clanTree,
  cycleView,
  bipartite,
  community,
  nary,
  sankey,
  chord,
  geo,
  impact,
  sunburst,
  treemapLayout,
  pack,
  gantt,
  smallMultiples,
]

export const LAYOUT_IDS = LAYOUTS.map((layout) => layout.id)

export function resolveLayout(id: string | null | undefined, hasCenter: boolean): LayoutPlugin {
  const found = id ? LAYOUTS.find((layout) => layout.id === id) : undefined
  const plugin = found ?? (hasCenter ? ring : typeGrid)
  return {
    id: plugin.id,
    compute: (graph, context) => {
      if (!context) return plugin.compute(graph)
      const empty = (key: string): LayoutResult => ({
        width: 900,
        height: 480,
        nodes: [],
        groups: [],
        edges: [],
        notices: [{ key }],
      })
      if (id && !found) return { ...gridLayout(graph.nodes), notices: [{ key: 'unsupported' }] }
      const bindings = semanticBindings(plugin.id)
      if (context.stale) return empty('stale')
      if (context.pending && bindings.length) return empty('loading')
      if (context.legacy) return { ...plugin.compute(graph), notices: [{ key: 'legacy' }] }
      if (!bindings.length)
        return {
          ...plugin.compute(graph),
          notices: hasSemanticConfig(context.config) ? [{ key: 'unsupported' }] : [],
        }
      if (bindings.some((key) => !context.config[key])) return empty('missing')
      if (
        bindings.some(
          (key) =>
            !fieldsFor(key, context.fields).some((field) => field.iri === context.config[key]),
        )
      )
        return empty('invalidConfig')

      if (bindings.includes('hierarchy_relation_iri')) {
        const relation = context.fields.find(
          (field) =>
            field.kind === 'RELATION' && field.iri === context.config.hierarchy_relation_iri,
        )
        const instancePredicate =
          context.instanceNamespace && relation
            ? `${context.instanceNamespace}${relation.name}`
            : null
        const edges = graph.edges.filter(
          (edge) =>
            edge.predicate === context.config.hierarchy_relation_iri ||
            edge.predicate === instancePredicate ||
            edge.predicate === relation?.name,
        )
        if (!edges.length) return empty('noRelation')
        if (findCycleNodes(graph.nodes, edges).size) return empty('invalidHierarchy')
        if (['org_tree', 'indent_tree', 'impact'].includes(plugin.id)) {
          const parents = new Map<string, string>()
          for (const edge of edges) {
            if (parents.has(edge.subject) && parents.get(edge.subject) !== edge.object_)
              return empty('invalidHierarchy')
            parents.set(edge.subject, edge.object_)
          }
        }
        const result = plugin.compute({ ...graph, edges })
        return { ...result, edges }
      }
      const notices: SemanticNotice[] = []
      let reason = 'invalidMeasure'
      const nodes = graph.nodes.filter((node) => {
        if (bindings.includes('time_property_iri')) {
          reason = 'invalidTime'
          return nodeTime(node, context) !== null
        }
        if (bindings.includes('latitude_property_iri')) {
          reason = 'invalidCoordinates'
          const lat = numericValue(
            semanticValue(
              node,
              context.config.latitude_property_iri,
              context.fields,
              context.instanceNamespace,
            ),
          )
          const lon = numericValue(
            semanticValue(
              node,
              context.config.longitude_property_iri,
              context.fields,
              context.instanceNamespace,
            ),
          )
          return (
            lat !== null && lon !== null && lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180
          )
        }
        const value = numericValue(
          semanticValue(
            node,
            context.config.measure_property_iri,
            context.fields,
            context.instanceNamespace,
          ),
        )
        return value !== null && value > 0
      })
      if (nodes.length < graph.nodes.length)
        notices.push({ key: reason, count: graph.nodes.length - nodes.length })
      if (!nodes.length) return { ...empty('noData'), notices: [...notices, { key: 'noData' }] }
      if (plugin.id === 'geo') {
        // Equirectangular WGS84: explicit degrees, fixed world extent, never inferred regions.
        return {
          width: 1240,
          height: 680,
          groups: [],
          edges: [],
          notices,
          nodes: nodes.map((node) => ({
            ...node,
            x:
              80 +
              (Number(
                semanticValue(
                  node,
                  context.config.longitude_property_iri,
                  context.fields,
                  context.instanceNamespace,
                ),
              ) +
                180) *
                3,
            y:
              70 +
              (90 -
                Number(
                  semanticValue(
                    node,
                    context.config.latitude_property_iri,
                    context.fields,
                    context.instanceNamespace,
                  ),
                )) *
                3,
          })),
        }
      }
      const keep = new Set(nodes.map((node) => node.iri))
      const edges = graph.edges.filter((edge) => keep.has(edge.subject) && keep.has(edge.object_))
      const result = plugin.compute({ nodes, edges }, context)
      if (plugin.id === 'gantt') notices.push({ key: 'instantOnly' })
      return { ...result, edges, notices }
    },
  }
}
