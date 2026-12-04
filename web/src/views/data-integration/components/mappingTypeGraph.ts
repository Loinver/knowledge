import type { RunTypeStatistics } from '@/api/extraction'
import type { MappingGraphContext, MappingRevision } from '@/api/mappings'

export type TypeKind = 'ENTITY' | 'RELATION'
export type ConfigurationState = 'UNMAPPED' | 'CONFIGURED' | 'INCOMPLETE' | 'ISSUE'
export interface MappingSelection {
  kind: TypeKind
  name: string
  mapIndex?: number
  field?: string
}
export interface MappingIssue extends MappingSelection {
  table?: string
  message: string
}
export interface TypeNode extends MappingSelection {
  key: string
  iri: string
  label: string
  state: ConfigurationState
  maps: {
    index: number
    value: Record<string, unknown>
    state: ConfigurationState
    issues: MappingIssue[]
  }[]
  sourceIri?: string | null
  targetIri?: string | null
  issues: MappingIssue[]
}
export function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
}
export function records(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value) ? value.map(record) : []
}
function endpointComplete(value: unknown): boolean {
  const spec = record(value)
  const candidates = records(spec.candidates)
  const via = record(spec.via)
  return (
    (!spec.via || !!(via.table && via.field)) &&
    (candidates.length
      ? candidates.every((c) => !!(c.field && c.ref_table && (!spec.type_field || c.when)))
      : !!(spec.field && spec.ref_table))
  )
}
export function mapComplete(map: Record<string, unknown>, kind: TypeKind): boolean {
  if (!map.table) return false
  if (kind === 'RELATION')
    return map.mode === 'FK'
      ? !!map.fk_field
      : ['JUNCTION', 'ASSOCIATIVE'].includes(String(map.mode)) &&
          endpointComplete(map.source) &&
          endpointComplete(map.target) &&
          records(map.attributes).every((a) => !!a.field)
  const fields = records(map.field_maps)
  return (
    fields.length > 0 &&
    fields.every(
      (f) =>
        !!(f.target_attr && f.source_field) &&
        (f.null_policy !== 'DEFAULT' ||
          (f.default_value !== null &&
            f.default_value !== undefined &&
            String(f.default_value).trim() !== '')),
    ) &&
    (!(Array.isArray(map.match_keys) && map.match_keys.length) ||
      !!(map.fusion && Array.isArray(map.key_fields) && map.key_fields.length))
  )
}
export function buildTypeNodes(
  context: MappingGraphContext,
  entityMaps: MappingRevision['entity_maps'],
  relationMaps: MappingRevision['rel_maps'],
  locale: string,
  issues: MappingIssue[] = [],
): TypeNode[] {
  const types = [...context.types]
  for (const [kind, maps] of [
    ['ENTITY', entityMaps],
    ['RELATION', relationMaps],
  ] as const) {
    for (const map of maps) {
      const name = String(map[kind === 'ENTITY' ? 'entity_type' : 'relation_type'] ?? '')
      if (name && !types.some((type) => type.kind === kind && type.name === name))
        types.push({
          id: -1,
          name,
          iri: `missing:${kind}:${name}`,
          kind,
          label_i18n: null,
          properties: [],
        })
    }
  }
  return types.map((type) => {
    const source = type.kind === 'ENTITY' ? entityMaps : relationMaps
    const problems = issues.filter((issue) => issue.kind === type.kind && issue.name === type.name)
    const missingEndpoint = type.kind === 'RELATION' && (!type.source_iri || !type.target_iri)
    const maps = source
      .map((value, index) => {
        const mapIssues = problems.filter((issue) =>
          issue.mapIndex !== undefined
            ? issue.mapIndex === index
            : !issue.table || issue.table === value.table,
        )
        const state: ConfigurationState =
          mapIssues.length || type.id < 0
            ? 'ISSUE'
            : missingEndpoint || !mapComplete(value, type.kind)
              ? 'INCOMPLETE'
              : 'CONFIGURED'
        return { value, index, state, issues: mapIssues }
      })
      .filter(
        ({ value }) =>
          value[type.kind === 'ENTITY' ? 'entity_type' : 'relation_type'] === type.name,
      )
    const state: ConfigurationState =
      problems.length || type.id < 0
        ? 'ISSUE'
        : !maps.length
          ? 'UNMAPPED'
          : maps.some((map) => map.state === 'INCOMPLETE')
            ? 'INCOMPLETE'
            : 'CONFIGURED'
    return {
      key: `${type.kind}:${type.iri}`,
      kind: type.kind,
      name: type.name,
      iri: type.iri,
      label: type.label_i18n?.[locale] || type.name,
      state,
      maps,
      sourceIri: type.source_iri,
      targetIri: type.target_iri,
      issues: problems,
    }
  })
}
export function typeCount(node: TypeNode, result?: RunTypeStatistics | null): number | null {
  if (result?.state !== 'AVAILABLE') return null
  return (
    result.types.find(
      (item) =>
        item.kind === node.kind &&
        (item.type_iri === node.iri ||
          (node.iri.startsWith('missing:') && item.type_name === node.name)),
    )?.count ?? 0
  )
}
export function executionState(
  node: TypeNode,
  status: string,
  result?: RunTypeStatistics | null,
): string {
  if (!node.maps.length) return 'OUT_OF_SCOPE'
  if (status === 'PENDING' || status === 'CREATE') return 'NOT_RUN'
  if (status === 'RUNNING' || status === 'UNFINISHED') return 'UNKNOWN'
  if (status === 'FAILED' || status === 'CANCELLED') return 'UNKNOWN'
  const count = typeCount(node, result)
  if (count === null) return 'UNKNOWN'
  return count > 0 ? 'HAS_DATA' : 'NO_DATA'
}

export interface PositionedNode {
  id: string
  x: number
  y: number
  width: number
  height: number
  type: TypeNode
  mapIndex?: number
  contextOnly?: boolean
}
export interface DiagramEdge {
  id: string
  path: string
  kind: 'mapping' | 'source' | 'target'
}
export function layoutTypes(
  types: TypeNode[],
  contextKeys: ReadonlySet<string> = new Set(),
): {
  nodes: PositionedNode[]
  edges: DiagramEdge[]
  width: number
  height: number
} {
  const nodes: PositionedNode[] = []
  const edges: DiagramEdge[] = []
  let entityY = 40
  let relationY = 40
  for (const type of types) {
    const entity = type.kind === 'ENTITY'
    const contextOnly = contextKeys.has(type.key)
    const maps = contextOnly ? [] : type.maps
    const y = entity ? entityY : relationY
    const block = Math.max(1, maps.length) * 124
    const target = {
      id: type.key,
      x: entity ? 340 : 760,
      y: y + (block - 104) / 2,
      width: 240,
      height: 104,
      type,
      contextOnly,
    }
    nodes.push(target)
    maps.forEach((map, i) => {
      const source = {
        id: `${type.key}:map:${map.index}`,
        x: entity ? 20 : 1100,
        y: y + i * 124,
        width: 230,
        height: 100,
        type,
        mapIndex: map.index,
      }
      nodes.push(source)
      const x1 = entity ? source.x + source.width : source.x
      const x2 = entity ? target.x : target.x + target.width
      const y1 = source.y + 50
      const y2 = target.y + 52
      const middle = (x1 + x2) / 2
      edges.push({
        id: source.id,
        kind: 'mapping',
        path: `M${x1} ${y1} C${middle} ${y1} ${middle} ${y2} ${x2} ${y2}`,
      })
    })
    if (entity) entityY += block + 32
    else relationY += block + 32
  }
  const entityNodes = new Map(
    nodes
      .filter((n) => n.type.kind === 'ENTITY' && n.mapIndex === undefined)
      .map((n) => [n.type.iri, n]),
  )
  nodes
    .filter((n) => n.type.kind === 'RELATION' && n.mapIndex === undefined)
    .forEach((rel, i) => {
      for (const side of ['source', 'target'] as const) {
        const entity = entityNodes.get(
          side === 'source' ? (rel.type.sourceIri ?? '') : (rel.type.targetIri ?? ''),
        )
        if (!entity) continue
        const x1 = entity.x + entity.width
        const y1 = entity.y + (side === 'source' ? 30 : 74)
        const x2 = rel.x
        const y2 = rel.y + (side === 'source' ? 30 : 74)
        const track = 620 + (i % 5) * 18 + (side === 'target' ? 9 : 0)
        const path =
          side === 'source'
            ? `M${x1} ${y1} H${track} V${y2} H${x2}`
            : `M${x2} ${y2} H${track} V${y1} H${x1}`
        edges.push({ id: `${rel.id}:${side}`, kind: side, path })
      }
    })
  return {
    nodes,
    edges,
    width: types.some((t) => t.kind === 'RELATION') ? 1360 : 620,
    height: Math.max(entityY, relationY, 280),
  }
}
