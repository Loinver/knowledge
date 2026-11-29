import { reactive } from 'vue'

import type { GraphView } from '@/api/graph'

import type { Asset } from '../../state'
import { demo, SAMPLE } from '../../state'
import type { FieldMap, Run } from '../integration/integrationState'
import { currentResult, integrationState } from '../integration/integrationState'

export type Entity = {
  id: string
  type: string
  nameKey: string
  iri: string
  attrs: Record<string, string | boolean | null>
}
export const entities = reactive<Entity[]>([
  {
    id: 'EMP-001',
    type: 'Employee',
    nameKey: 'lin',
    iri: 'https://example.org/employee/EMP-001',
    attrs: {
      employee_id: 'EMP-001',
      email: 'lin@example.org',
      department_id: 'D-001',
      hire_date: '2021-03-15',
      active: true,
    },
  },
  {
    id: 'D-001',
    type: 'Department',
    nameKey: 'research',
    iri: 'https://example.org/department/D-001',
    attrs: { id: 'D-001', organization_id: 'ORG-001' },
  },
  {
    id: 'P-001',
    type: 'Project',
    nameKey: 'engineering',
    iri: 'https://example.org/project/P-001',
    attrs: { id: 'P-001', status: 'ACTIVE' },
  },
  {
    id: 'ORG-001',
    type: 'Organization',
    nameKey: 'company',
    iri: 'https://example.org/organization/ORG-001',
    attrs: { id: 'ORG-001', sector: 'Manufacturing' },
  },
  {
    id: 'SUP-001',
    type: 'Supplier',
    nameKey: 'supplier',
    iri: 'https://example.org/supplier/SUP-001',
    attrs: { id: 'SUP-001', organization_id: 'ORG-001' },
  },
  {
    id: 'DOC-001',
    type: 'Document',
    nameKey: 'handbook',
    iri: 'https://example.org/document/doc-handbook',
    attrs: { id: SAMPLE.docId, knowledge_base_id: SAMPLE.kbId },
  },
  {
    id: 'PROD-001',
    type: 'Product',
    nameKey: 'product',
    iri: 'https://example.org/product/PROD-001',
    attrs: { id: 'PROD-001' },
  },
])
export const additionalEntities = reactive<Entity[]>(
  Array.from({ length: 42 }, (_, index) => {
    const id = `EMP-${String(index + 100).padStart(3, '0')}`
    return {
      id,
      type: 'Employee',
      nameKey: 'sampleEmployee',
      iri: `https://example.org/employee/${id}`,
      attrs: {
        employee_id: id,
        email: `sample.${index + 100}@example.org`,
        department_id: 'D-001',
        hire_date: '2024-01-15',
        active: index % 4 !== 0,
      },
    }
  }),
)
export const facts = [
  { id: 1, source: 'EMP-001', target: 'D-001', relation: 'memberOf', field: 'department_id' },
  { id: 2, source: 'EMP-001', target: 'P-001', relation: 'participates', field: 'project_id' },
  { id: 3, source: 'EMP-001', target: 'P-001', relation: 'participates', field: 'project_id' },
  { id: 4, source: 'D-001', target: 'ORG-001', relation: 'belongsTo', field: 'organization_id' },
  { id: 5, source: 'SUP-001', target: 'PROD-001', relation: 'supplies', field: 'product_id' },
  { id: 6, source: 'DOC-001', target: 'D-001', relation: 'describes', field: 'department_id' },
  { id: 7, source: 'PROD-001', target: 'ORG-001', relation: 'belongsTo', field: 'organization_id' },
] as const
export const canonicalRelations: Record<string, string> = {
  memberOf: 'WorksIn',
  participates: 'ParticipatesIn',
  supplies: 'Supplies',
}
export function relationIri(relation: string) {
  return canonicalRelations[relation]
    ? `https://example.org/enterprise#${canonicalRelations[relation]}`
    : `https://example.org/prototype#${relation}`
}
export const relations = [...new Set(facts.map((fact) => fact.relation))]
export const visual = reactive({
  selectedId: SAMPLE.employeeId as string,
  selectedFact: null as number | null,
  visibleIds: ['EMP-001', 'D-001', 'P-001'],
  enabledRelations: [...relations] as string[],
  list: { query: '', type: 'all', page: 1, sort: 'id' },
  validation: { ran: false, savedAt: '', failed: false },
  ontology: {
    id: SAMPLE.ontologyId as string,
    resourceMode: 'live' as 'live' | 'snapshot',
    identityType: 'Employee' as string,
    identityField: 'employee_id' as string,
    version: '2.4',
    required: { 'Employee.department_id': false } as Record<string, boolean>,
    resourceSnapshots: JSON.parse(JSON.stringify(demo.assets)) as Asset[],
    nodes: [
      { id: 1, type: 'Employee', x: 60, y: 100 },
      { id: 2, type: 'Department', x: 450, y: 100 },
      { id: 3, type: 'Project', x: 260, y: 380 },
    ],
    links: [
      { id: 1, source: 1, target: 2, relation: 'memberOf', zh: '', en: '', min: 0 },
      { id: 2, source: 1, target: 3, relation: 'participates', zh: '', en: '', min: 0 },
    ],
  },
})
export type Ontology = typeof visual.ontology
export type OntologyLink = Ontology['links'][number]
export const frozenOntology: Ontology = JSON.parse(
  JSON.stringify({ ...visual.ontology, version: SAMPLE.ontologyVersion }),
) as Ontology
frozenOntology.links[0]!.min = 1
frozenOntology.resourceMode = 'snapshot'
export const ontologyModels = reactive<Record<string, Ontology>>({
  [SAMPLE.ontologyId]: visual.ontology,
  'onto-project': {
    ...(JSON.parse(JSON.stringify(visual.ontology)) as Ontology),
    id: 'onto-project',
    version: '1.1',
    identityType: 'Project',
    identityField: 'id',
    required: {},
    nodes: [
      { id: 1, type: 'Employee', x: 60, y: 100 },
      { id: 2, type: 'Project', x: 450, y: 100 },
      { id: 3, type: 'Participation', x: 260, y: 380 },
    ],
    links: [{ id: 1, source: 1, target: 2, relation: 'participates', zh: '', en: '', min: 0 }],
  },
})
export const frozenOntologies: Record<string, Ontology> = {
  [SAMPLE.ontologyId]: frozenOntology,
  'onto-project': {
    ...(JSON.parse(JSON.stringify(ontologyModels['onto-project'])) as Ontology),
    version: '1.0',
    resourceMode: 'snapshot',
  },
}
const validationById = reactive<Record<string, typeof visual.validation>>({
  [SAMPLE.ontologyId]: visual.validation,
})
export function validationFor(id = SAMPLE.ontologyId as string) {
  return (validationById[id] ??= { ran: false, savedAt: '', failed: false })
}
export function ontologyIdFromQuery(query: Record<string, unknown>) {
  return typeof query.ontology === 'string'
    ? query.ontology
    : typeof query.id === 'string'
      ? query.id
      : SAMPLE.ontologyId
}
export function cloneOntology(id = SAMPLE.ontologyId as string, frozen = false): Ontology {
  const source = frozen ? frozenOntologies[id] : ontologyModels[id]
  return JSON.parse(
    JSON.stringify(source ?? { ...visual.ontology, id, nodes: [], links: [] }),
  ) as Ontology
}
export function saveOntology(model: Ontology) {
  if (!ontologyModels[model.id] || model.resourceMode === 'snapshot') return false
  const saved = JSON.parse(JSON.stringify(model)) as Ontology
  ontologyModels[model.id] = saved
  if (model.id === SAMPLE.ontologyId) visual.ontology = saved
  return true
}
export function resultForRun(id?: string): Run | undefined {
  return id ? integrationState.runs.find((run) => run.id === id) : currentResult.value
}
export function resultEntities(run: Run | undefined = currentResult.value): Entity[] {
  const accepted =
    run?.records
      .map((record) => {
        const id = String(record.employee_id ?? '')
        const nameKey =
          ({ personLin: 'lin', personChen: 'chen', personZhou: 'zhou' } as Record<string, string>)[
            String(record.name)
          ] ?? 'sampleEmployee'
        return {
          id,
          type: 'Employee',
          nameKey,
          iri: `https://example.org/employee/${id}`,
          attrs: { ...record },
        }
      })
      .filter((entity) => entity.id) ?? []
  return [...accepted, ...entities.filter((entity) => entity.type !== 'Employee')]
}
export function entityById(id: string, run: Run | undefined = currentResult.value) {
  return [...resultEntities(run), ...(demo.scenario === 'many' ? additionalEntities : [])].find(
    (entity) => entity.id === id || entity.iri === id,
  )
}
export function typeLabel(type: string, locale: string) {
  const asset = demo.assets.find((entry) => entry.name === type)
  return locale.startsWith('zh') ? (asset?.label ?? type) : (asset?.enLabel ?? type)
}
function transformValue(value: string | boolean | null, mapping: FieldMap) {
  if (value === null && mapping.nullPolicy === 'DEFAULT') value = mapping.defaultValue
  if (typeof value === 'string' && mapping.transform === 'TRIM') return value.trim()
  if (typeof value === 'string' && mapping.transform === 'LOWER') return value.toLowerCase()
  if (value !== null && mapping.transform === 'BOOLEAN')
    return value === true || value === 'true' || value === '1'
  return value
}
/** Frozen mapping plus accepted output. Raw catalog values are current samples, never run snapshots. */
export function fieldTrace(run: Run | undefined, entityId: string, target: string) {
  const accepted = run?.records.find((record) => record.employee_id === entityId)
  const mappings = run?.revision.fields.filter((mapping) => mapping.target === target) ?? []
  if (!run || !accepted || mappings.length !== 1 || !Object.hasOwn(accepted, target)) return null
  const mapping = mappings[0]!
  const identity = run.revision.fields.find((entry) => entry.target === 'employee_id')
  const candidates =
    integrationState.catalog.find((table) => table.name === run.revision.table)?.rows ?? []
  const sourceRow = identity
    ? candidates.find(
        (row) =>
          String(transformValue(row[identity.source] ?? null, identity)) === entityId &&
          transformValue(row[mapping.source] ?? null, mapping) === accepted[target],
      )
    : undefined
  return {
    target,
    source: mapping.source,
    transform: mapping.transform,
    outputValue: accepted[target],
    sourceValue: sourceRow?.[mapping.source],
    sourceRow,
    sourceKind: 'CURRENT_CATALOG_SAMPLE' as const,
  }
}
export function factsForRun(run: Run | undefined = currentResult.value) {
  return facts.filter(
    (fact) =>
      fact.relation !== 'memberOf' ||
      fieldTrace(run, fact.source, fact.field)?.outputValue === fact.target,
  )
}
export function contextTrace(factId: number) {
  const fact = facts.find((entry) => entry.id === factId)
  const ref =
    factId === 2 || factId === 3
      ? {
          table: 'project_participations',
          key: 'participation_id',
          row: `PART-00${factId}`,
          field: 'project_id',
        }
      : factId === 6
        ? { table: 'documents', key: 'document_id', row: SAMPLE.docId, field: 'department_id' }
        : null
  if (!fact || !ref) return null
  const row = integrationState.catalog
    .find((table) => table.name === ref.table)
    ?.rows.find(
      (row) =>
        row[ref.key] === ref.row &&
        row[ref.field] === fact.target &&
        (fact.relation !== 'participates' || row.employee_id === fact.source),
    )
  return row
    ? {
        table: ref.table,
        rowKey: ref.row,
        source: ref.field,
        value: row[ref.field],
        row,
        origin: 'CONTEXT_FIXTURE' as const,
      }
    : null
}
export function graphView(
  label: (key: string, id?: string) => string,
  search = '',
  run: Run | undefined = currentResult.value,
): GraphView {
  const runIdentity = Number(run?.id.split('-').at(-1) ?? 1) || 1
  const shown = [
    ...resultEntities(run),
    ...(demo.scenario === 'many' ? additionalEntities : []),
  ].filter((entity) => visual.visibleIds.includes(entity.id))
  const matched = search.trim().toLowerCase()
  const nodes = shown.filter(
    (entity) =>
      !matched ||
      `${entity.id} ${label(entity.nameKey, entity.id)} ${entity.type}`
        .toLowerCase()
        .includes(matched),
  )
  const allowed = new Set(nodes.map((entity) => entity.id))
  return {
    graph_revision_id: runIdentity,
    run_id: runIdentity,
    ontology_id: 1,
    ontology_revision: Number(run?.revision.ontologyVersion.replace('.', '') ?? 23),
    instance_namespace: 'https://example.org/',
    entity_total: resultEntities(run).length,
    quarantine_count: run?.failed ?? 0,
    truncated: false,
    nodes: nodes.map((entity, index) => ({
      id: index + 1,
      graph_revision_id: runIdentity,
      iri: entity.iri,
      type_iri: `https://example.org/type/${entity.type}`,
      row_key: entity.id,
      attrs: { ...entity.attrs, name: label(entity.nameKey, entity.id) },
      distance: entity.id === visual.selectedId ? 0 : 1,
    })),
    edges: factsForRun(run)
      .filter(
        (fact) =>
          allowed.has(fact.source) &&
          allowed.has(fact.target) &&
          visual.enabledRelations.includes(fact.relation),
      )
      .map((fact) => ({
        id: fact.id,
        graph_revision_id: runIdentity,
        subject: entityById(fact.source, run)!.iri,
        object_: entityById(fact.target, run)!.iri,
        predicate: relationIri(fact.relation),
        kind: 'DIRECT' as const,
        props: {
          record_id: `PART-${fact.id.toString().padStart(3, '0')}`,
          origin: fact.relation === 'memberOf' ? 'RUN_RESULT' : 'CONTEXT_FIXTURE',
        },
      })),
    type_counts: [],
  }
}
export function expandNeighbors(id: string, run: Run | undefined = currentResult.value) {
  const added = factsForRun(run)
    .filter(
      (fact) =>
        (fact.source === id || fact.target === id) &&
        visual.enabledRelations.includes(fact.relation),
    )
    .flatMap((fact) => [fact.source, fact.target])
  const before = visual.visibleIds.length
  visual.visibleIds = [...new Set([...visual.visibleIds, ...added])]
  return visual.visibleIds.length - before
}
export type Check = {
  id: string
  status: 'PASS' | 'VIOLATION' | 'NA' | 'NOT_RUN'
  key: string
  target: string
}
export function checks(ontology: Ontology = visual.ontology): Check[] {
  const validation = validationFor(ontology.id)
  const ran = validation.ran && !validation.failed
  const member = ontology.links.find((link) => link.relation === 'memberOf')
  const assets = ontology.resourceMode === 'snapshot' ? ontology.resourceSnapshots : demo.assets
  const identity = assets
    .find((asset) => asset.name === ontology.identityType)
    ?.properties.find((property) => property.name === ontology.identityField)
  return [
    {
      id: 'A01',
      status: ran
        ? ontology.nodes.some((node) => node.type === ontology.identityType) &&
          identity &&
          (ontology.required[`${ontology.identityType}.${ontology.identityField}`] ??
            identity.required)
          ? 'PASS'
          : 'VIOLATION'
        : 'NOT_RUN',
      key: 'identity',
      target: `${ontology.identityType}.${ontology.identityField}`,
    },
    {
      id: 'A03',
      status: ran
        ? !ontology.nodes.some((node) => node.type === 'Department')
          ? 'NA'
          : member && member.min >= 1
            ? 'PASS'
            : 'VIOLATION'
        : 'NOT_RUN',
      key: 'cardinality',
      target: 'Employee → Department',
    },
    { id: 'A06', status: ran ? 'NA' : 'NOT_RUN', key: 'exchange', target: 'owl:equivalentClass' },
    { id: 'A08', status: 'NOT_RUN', key: 'reasoning', target: 'OWL 2 DL' },
  ]
}
export function runChecks(fail = false, id = SAMPLE.ontologyId as string) {
  const validation = validationFor(id)
  validation.failed = fail
  validation.ran = !fail
  validation.savedAt = new Date().toISOString()
}
