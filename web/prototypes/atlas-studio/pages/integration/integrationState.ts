import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue'

import { demo, SAMPLE } from '../../state'

export type ConnectionStatus = 'NOT_RUN' | 'RUNNING' | 'CONNECTED' | 'DISCONNECTED'
export interface Source {
  id: string
  name: string
  kind: 'PostgreSQL'
  host: string
  port: string
  database: string
  username: string
  secret: string
  ssl: boolean
  status: ConnectionStatus
  tested: string
}
export interface Column {
  name: string
  type: string
  required: boolean
  label: string
}
export interface CatalogTable {
  name: string
  label: string
  columns: Column[]
  rows: Record<string, string | boolean | null>[]
}
export interface FieldMap {
  source: string
  target: string
  transform: 'NONE' | 'TRIM' | 'LOWER' | 'DATE' | 'BOOLEAN'
  nullPolicy: 'REJECT' | 'SKIP' | 'DEFAULT'
  defaultValue: string
}
export interface TargetField {
  name: string
  type: string
  required: boolean
}
export interface MappingRevision {
  id: string
  version: string
  ontologyId: string
  ontologyVersion: string
  sourceId: string
  table: string
  target: string
  fields: FieldMap[]
  targetFields: TargetField[]
  status: 'PUBLISHED'
}
export interface MappingDraft {
  id: string
  name: string
  sourceId: string
  table: string
  target: string
  fields: FieldMap[]
  status: 'DRAFT'
}
export interface MappingIssue {
  field: string
  code: 'requiredMissing' | 'duplicateTarget' | 'typeMismatch' | 'unknownField' | 'defaultMissing'
}
export interface Failure {
  row: string
  field: string
  code: 'requiredMissing' | 'duplicateRecord' | 'invalidDate'
  value: string
}
export interface Run {
  id: string
  taskId: string
  revision: MappingRevision
  status: 'RUNNING' | 'SUCCESS' | 'PARTIAL' | 'FAILED'
  processed: number
  total: number
  accepted: number
  failed: number
  progress: number
  started: string
  duration: number
  failures: Failure[]
  logs: { time: string; code: string; detail: string }[]
  records: Record<string, string | boolean | null>[]
}
export interface Task {
  id: string
  name: string
  revision: MappingRevision
  sourceId: string
  namespace: string
  status: 'ENABLED' | 'RUNNING'
  lastRun: string
  policy: 'ISOLATE' | 'STRICT'
}
export interface AiSuggestion {
  id: string
  subject: string
  predicate: string
  object: string
  quote: string
  confidence: number
  status: 'DRAFT' | 'PASS' | 'ARCHIVED'
  selected: boolean
}
export const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T
const employeeColumns: Column[] = [
  { name: 'employee_id', type: 'varchar', required: true, label: 'employeeId' },
  { name: 'name', type: 'varchar', required: true, label: 'employeeName' },
  { name: 'email', type: 'varchar', required: false, label: 'email' },
  { name: 'department_id', type: 'varchar', required: false, label: 'departmentId' },
  { name: 'hire_date', type: 'date', required: false, label: 'hireDate' },
  { name: 'active', type: 'boolean', required: false, label: 'active' },
]
export const catalogTables: CatalogTable[] = [
  {
    name: 'employees',
    label: 'employees',
    columns: employeeColumns,
    rows: [
      {
        employee_id: 'EMP-001',
        name: 'personLin',
        email: 'lin@example.org',
        department_id: 'D-001',
        hire_date: '2021-03-15',
        active: true,
      },
      {
        employee_id: 'EMP-002',
        name: 'personChen',
        email: 'chen.zhi@example.org',
        department_id: 'D-001',
        hire_date: '2022-07-01',
        active: true,
      },
      {
        employee_id: 'EMP-003',
        name: 'personZhou',
        email: null,
        department_id: 'D-002',
        hire_date: '2023-01-09',
        active: false,
      },
      {
        employee_id: 'EMP-004',
        name: null,
        email: 'missing@example.org',
        department_id: 'D-001',
        hire_date: '2024-06-10',
        active: true,
      },
      {
        employee_id: 'EMP-005',
        name: 'personWu',
        email: 'wu@example.org',
        department_id: 'D-002',
        hire_date: 'not-a-date',
        active: true,
      },
      {
        employee_id: 'EMP-001',
        name: 'personLin',
        email: 'duplicate@example.org',
        department_id: 'D-001',
        hire_date: '2021-03-15',
        active: true,
      },
    ],
  },
  {
    name: 'departments',
    label: 'departments',
    columns: [
      { name: 'department_id', label: 'departmentId', type: 'varchar', required: true },
      { name: 'name', label: 'departmentName', type: 'varchar', required: true },
      { name: 'organization_id', label: 'organizationId', type: 'varchar', required: true },
    ],
    rows: [
      { department_id: 'D-001', name: 'departmentRD', organization_id: 'ORG-001' },
      { department_id: 'D-002', name: 'departmentManufacturing', organization_id: 'ORG-001' },
    ],
  },
  {
    name: 'projects',
    label: 'projects',
    columns: [
      { name: 'project_id', label: 'projectId', type: 'varchar', required: true },
      { name: 'name', label: 'projectName', type: 'varchar', required: true },
      { name: 'department_id', label: 'departmentId', type: 'varchar', required: false },
    ],
    rows: [{ project_id: 'P-001', name: 'projectAtlas', department_id: 'D-001' }],
  },
  {
    name: 'project_participations',
    label: 'projectParticipations',
    columns: [
      { name: 'participation_id', label: 'participationId', type: 'varchar', required: true },
      { name: 'employee_id', label: 'employeeId', type: 'varchar', required: true },
      { name: 'project_id', label: 'projectId', type: 'varchar', required: true },
      { name: 'role', label: 'participationRole', type: 'varchar', required: false },
    ],
    rows: [
      {
        participation_id: 'PART-002',
        employee_id: 'EMP-001',
        project_id: 'P-001',
        role: 'roleResearch',
      },
      {
        participation_id: 'PART-003',
        employee_id: 'EMP-001',
        project_id: 'P-001',
        role: 'roleReview',
      },
    ],
  },
  {
    name: 'suppliers',
    label: 'suppliers',
    columns: [
      { name: 'supplier_id', label: 'supplierId', type: 'varchar', required: true },
      { name: 'name', label: 'supplierName', type: 'varchar', required: true },
      { name: 'organization_id', label: 'organizationId', type: 'varchar', required: true },
    ],
    rows: [{ supplier_id: 'SUP-001', name: 'supplierPrecision', organization_id: 'ORG-001' }],
  },
  {
    name: 'documents',
    label: 'documents',
    columns: [
      { name: 'document_id', label: 'documentId', type: 'varchar', required: true },
      { name: 'title', label: 'documentTitle', type: 'varchar', required: true },
      { name: 'department_id', label: 'departmentId', type: 'varchar', required: true },
    ],
    rows: [{ document_id: SAMPLE.docId, title: 'documentHandbook', department_id: 'D-001' }],
  },
]
const defaultFields = employeeColumns.map((column): FieldMap => ({
  source: column.name,
  target: column.name,
  transform: column.name === 'hire_date' ? 'DATE' : 'NONE',
  nullPolicy: column.required ? 'REJECT' : 'SKIP',
  defaultValue: '',
}))
const frozenFields: TargetField[] = employeeColumns.map((column) => ({
  name: column.name,
  type: column.type === 'varchar' ? 'string' : column.type,
  required: column.required,
}))
export const ontologyTargetFields: TargetField[] = clone(frozenFields)
const baseline: MappingRevision = {
  id: SAMPLE.mappingId,
  version: SAMPLE.mappingVersion,
  ontologyId: SAMPLE.ontologyId,
  ontologyVersion: SAMPLE.ontologyVersion,
  sourceId: SAMPLE.sourceId,
  table: SAMPLE.table,
  target: 'Employee',
  fields: clone(defaultFields),
  targetFields: frozenFields,
  status: 'PUBLISHED',
}
const initialRun: Run = {
  id: SAMPLE.runId,
  taskId: SAMPLE.taskId,
  revision: clone(baseline),
  status: 'PARTIAL',
  processed: 6,
  total: 6,
  accepted: 3,
  failed: 3,
  progress: 100,
  started: '2026-11-29T09:42:18+08:00',
  duration: 4.2,
  failures: [
    { row: 'EMP-004', field: 'name', code: 'requiredMissing', value: 'null' },
    { row: 'EMP-005', field: 'hire_date', code: 'invalidDate', value: 'not-a-date' },
    { row: 'EMP-001', field: 'employee_id', code: 'duplicateRecord', value: 'EMP-001' },
  ],
  logs: [
    { time: '09:42:18', code: 'runStarted', detail: SAMPLE.mappingVersion },
    { time: '09:42:19', code: 'sourceRead', detail: 'public.employees' },
    { time: '09:42:21', code: 'isolated', detail: '3' },
    { time: '09:42:22', code: 'runFinished', detail: 'PARTIAL' },
  ],
  records: clone(catalogTables[0]!.rows.slice(0, 3)),
}

/** Public read contract for prototype graph, evidence and dashboard pages. All state is memory only. */
export const integrationState = reactive({
  sources: [
    {
      id: SAMPLE.sourceId,
      name: 'erp',
      kind: 'PostgreSQL',
      host: 'erp.demo.invalid',
      port: '5432',
      database: 'enterprise_demo',
      username: 'prototype_reader',
      secret: '',
      ssl: true,
      status: 'CONNECTED',
      tested: '2026-11-29T09:40:00+08:00',
    } as Source,
  ],
  catalog: catalogTables,
  selectedTable: SAMPLE.table as string,
  sourceDraft: null as Source | null,
  mapping: {
    id: SAMPLE.mappingId,
    name: 'employeeMapping',
    sourceId: SAMPLE.sourceId,
    table: SAMPLE.table,
    target: 'Employee',
    fields: clone(defaultFields),
    status: 'DRAFT',
  } as MappingDraft,
  revisions: [clone(baseline)] as MappingRevision[],
  tasks: [
    {
      id: SAMPLE.taskId,
      name: 'employeeTask',
      revision: clone(baseline),
      sourceId: SAMPLE.sourceId,
      namespace: 'https://example.org/enterprise/',
      status: 'ENABLED',
      lastRun: SAMPLE.runId,
      policy: 'ISOLATE',
    } as Task,
  ],
  runs: [initialRun] as Run[],
  currentRunId: SAMPLE.runId as string,
  suggestions: [] as AiSuggestion[],
  aiText: '',
})
export const latestRevision = computed(() => integrationState.revisions.at(-1)!)
export const currentResult = computed(() =>
  integrationState.runs.find((run) => run.id === integrationState.currentRunId),
)
// Both prototype hosts may select historical results. Keep the two public pointers identical.
const stopHostSync = watch(
  () => demo.currentRun,
  (id) => {
    if (integrationState.currentRunId !== id) integrationState.currentRunId = id
  },
  { flush: 'sync' },
)
const stopDomainSync = watch(
  () => integrationState.currentRunId,
  (id) => {
    if (demo.currentRun !== id) demo.currentRun = id
  },
  { flush: 'sync' },
)
if (import.meta.hot)
  import.meta.hot.dispose(() => {
    stopHostSync()
    stopDomainSync()
  })
export function switchCurrentRun(id: string): boolean {
  const run = integrationState.runs.find((item) => item.id === id)
  if (!run || run.status === 'FAILED' || run.accepted === 0) return false
  integrationState.currentRunId = id
  return true
}
export const targetProperties = computed(
  () => demo.assets.find((asset) => asset.name === 'Employee')?.properties ?? [],
)
export function validateMapping(
  fields: FieldMap[],
  targets: TargetField[] = targetProperties.value,
  table = 'employees',
): MappingIssue[] {
  const issues: MappingIssue[] = []
  const columns = catalogTables.find((item) => item.name === table)?.columns ?? []
  for (const target of targets) {
    const assigned = fields.filter((field) => field.target === target.name)
    if (target.required && !assigned.length)
      issues.push({ field: target.name, code: 'requiredMissing' })
    if (assigned.length > 1)
      assigned.forEach((field) => issues.push({ field: field.source, code: 'duplicateTarget' }))
  }
  for (const field of fields.filter((item) => item.target)) {
    const source = columns.find((column) => column.name === field.source)
    const target = targets.find((item) => item.name === field.target)
    if (!source || !target) {
      issues.push({ field: field.source, code: 'unknownField' })
      continue
    }
    const sourceType = source.type === 'varchar' ? 'string' : source.type
    const outputType =
      field.transform === 'DATE'
        ? 'date'
        : field.transform === 'BOOLEAN'
          ? 'boolean'
          : ['TRIM', 'LOWER'].includes(field.transform)
            ? 'string'
            : sourceType
    if (
      outputType !== target.type ||
      (['TRIM', 'LOWER'].includes(field.transform) && sourceType !== 'string')
    )
      issues.push({ field: field.source, code: 'typeMismatch' })
    if (field.nullPolicy === 'DEFAULT' && !field.defaultValue.trim())
      issues.push({ field: field.source, code: 'defaultMissing' })
  }
  return issues
}
export function publishMapping(draft: MappingDraft): MappingRevision | null {
  if (
    demo.role !== 'admin' ||
    demo.scenario === 'error' ||
    !draft.name.trim() ||
    validateMapping(draft.fields, targetProperties.value, draft.table).length ||
    validateMapping(draft.fields, ontologyTargetFields, draft.table).length
  )
    return null
  const version = `1.${Number(latestRevision.value.version.split('.')[1]) + 1}`
  const revision: MappingRevision = {
    id: draft.id,
    version,
    ontologyId: SAMPLE.ontologyId,
    ontologyVersion: SAMPLE.ontologyVersion,
    sourceId: draft.sourceId,
    table: draft.table,
    target: draft.target,
    fields: clone(draft.fields.filter((field) => field.target)),
    targetFields: clone(ontologyTargetFields),
    status: 'PUBLISHED',
  }
  integrationState.mapping = clone(draft)
  integrationState.revisions.push(clone(revision))
  demo.mappingVersion = version
  return revision
}
export function createTask(name: string, policy: Task['policy'], namespace: string): Task | null {
  if (
    demo.role !== 'admin' ||
    demo.scenario === 'error' ||
    !name.trim() ||
    !/^https?:\/\/.+\/$/.test(namespace)
  )
    return null
  const task: Task = {
    id: `TASK-EMP-${integrationState.tasks.length + 1}`,
    name: name.trim(),
    revision: clone(latestRevision.value),
    sourceId: latestRevision.value.sourceId,
    namespace,
    status: 'ENABLED',
    lastRun: '',
    policy,
  }
  integrationState.tasks.unshift(task)
  return task
}
export function executeRun(task: Task, mode: 'data' | 'partial' | 'error' = 'partial'): Run | null {
  if (demo.role !== 'admin' || task.status === 'RUNNING') return null
  const rows = clone(catalogTables.find((table) => table.name === task.revision.table)?.rows ?? [])
  const failures: Failure[] = []
  const accepted: Run['records'] = []
  const ids = new Set<string>()
  for (const row of rows) {
    const record: Record<string, string | boolean | null> = {}
    let failure: Failure | undefined
    for (const field of task.revision.fields) {
      const target = task.revision.targetFields.find((item) => item.name === field.target)
      let value = row[field.source] ?? null
      if (value === null && field.nullPolicy === 'DEFAULT') value = field.defaultValue
      if ((value === null || value === '') && target?.required)
        failure = {
          row: String(row.employee_id ?? '—'),
          field: field.target,
          code: 'requiredMissing',
          value: 'null',
        }
      if (value !== null && field.transform === 'DATE' && Number.isNaN(Date.parse(String(value))))
        failure = {
          row: String(row.employee_id ?? '—'),
          field: field.target,
          code: 'invalidDate',
          value: String(value),
        }
      if (typeof value === 'string' && field.transform === 'TRIM') value = value.trim()
      if (typeof value === 'string' && field.transform === 'LOWER') value = value.toLowerCase()
      if (value !== null && field.transform === 'BOOLEAN')
        value = value === true || value === 'true' || value === '1'
      record[field.target] = value
    }
    const id = String(record.employee_id ?? '')
    if (ids.has(id)) failure = { row: id, field: 'employee_id', code: 'duplicateRecord', value: id }
    if (failure) failures.push(failure)
    else {
      ids.add(id)
      accepted.push(record)
    }
  }
  const strictFailed =
    mode === 'error' || (task.policy === 'STRICT' && failures.length > 0) || accepted.length === 0
  const run: Run = {
    id: `RUN-1129-${String(integrationState.runs.length + 1).padStart(2, '0')}`,
    taskId: task.id,
    revision: clone(task.revision),
    status: strictFailed ? 'FAILED' : failures.length ? 'PARTIAL' : 'SUCCESS',
    processed: mode === 'error' ? 0 : rows.length,
    total: rows.length,
    accepted: strictFailed ? 0 : accepted.length,
    failed: mode === 'error' ? rows.length : failures.length,
    progress: 100,
    started: new Date().toISOString(),
    duration: 1.2,
    failures: mode === 'error' ? [] : failures,
    logs: [
      { time: '00:00.0', code: 'runStarted', detail: task.revision.version },
      {
        time: '00:00.4',
        code: mode === 'error' ? 'sourceFailed' : 'sourceRead',
        detail: task.revision.table,
      },
      {
        time: '00:00.8',
        code: strictFailed ? 'pointerPreserved' : 'isolated',
        detail: String(failures.length),
      },
      {
        time: '00:01.2',
        code: 'runFinished',
        detail: strictFailed ? 'FAILED' : failures.length ? 'PARTIAL' : 'SUCCESS',
      },
    ],
    records: strictFailed ? [] : accepted,
  }
  integrationState.runs.unshift(run)
  task.lastRun = run.id
  if (!strictFailed) {
    integrationState.currentRunId = run.id
    demo.currentRun = run.id
  }
  return run
}
/** Delayed mock operation, invalidated on unmount. No network or persistent background work. */
export function useSimulation() {
  const busy = ref(false)
  let timer: ReturnType<typeof setTimeout> | undefined
  let release: ((value: boolean) => void) | undefined
  onBeforeUnmount(() => {
    clearTimeout(timer)
    release?.(false)
  })
  async function simulate(action: () => void): Promise<boolean> {
    if (busy.value) return false
    busy.value = true
    const finished = await new Promise<boolean>((resolve) => {
      release = resolve
      timer = setTimeout(() => resolve(true), 900)
    })
    if (finished) action()
    busy.value = false
    release = undefined
    return finished
  }
  return { busy, simulate }
}
