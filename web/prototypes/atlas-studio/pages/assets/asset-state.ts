import { reactive } from 'vue'

import { type Asset, demo, type Property, SAMPLE, type Status } from '../../state'

export const assetKinds = [
  'namespaces',
  'entity-types',
  'relation-types',
  'domains',
  'enum-dictionaries',
  'assembly-templates',
  'ontologies',
] as const
export type AssetKind = (typeof assetKinds)[number]
export type AssetRecord = Asset & {
  values?: Record<string, string | number>
  items?: string[]
  source?: string
  target?: string
  cardinality?: string
}
export const kindColumns: Record<AssetKind, string[]> = {
  namespaces: ['prefix', 'iri', 'resources'],
  'entity-types': ['domain', 'properties'],
  'relation-types': ['source', 'target', 'cardinality'],
  domains: ['code', 'parent', 'resources'],
  'enum-dictionaries': ['code', 'items'],
  'assembly-templates': ['entities', 'relations', 'base'],
  ontologies: ['entities', 'relations', 'frozen'],
}
export const paths: Record<AssetKind, string> = {
  namespaces: '/ontology/namespaces',
  'entity-types': '/ontology/entity-types',
  'relation-types': '/ontology/relation-types',
  domains: '/ontology/domains',
  'enum-dictionaries': '/governance/enum-dictionaries',
  'assembly-templates': '/governance/templates',
  ontologies: '/ontology/ontologies',
}
const make = (
  id: string,
  name: string,
  label: string,
  values: Record<string, string | number> = {},
  status: Status = 'PUBLISHED',
): AssetRecord => ({
  id,
  name,
  label,
  enLabel: name,
  domain: 'hr',
  status,
  version: status === 'DRAFT' ? '2.4' : '2.3',
  updated: '2026-11-29T09:30:00+08:00',
  owner: 'Lin Yu',
  description: '',
  properties: [],
  values,
})
export const records = reactive<Record<Exclude<AssetKind, 'entity-types'>, AssetRecord[]>>({
  namespaces: [
    make('ns-enterprise', 'Enterprise', '企业基础', {
      prefix: 'ent',
      iri: 'https://example.org/enterprise#',
      resources: 26,
    }),
    make('ns-hr', 'HumanResources', '人力资源', {
      prefix: 'hr',
      iri: 'https://example.org/hr#',
      resources: 12,
    }),
    make(
      'ns-project',
      'ProjectManagement',
      '项目管理',
      { prefix: 'prj', iri: 'https://example.org/project#', resources: 8 },
      'DRAFT',
    ),
  ],
  'relation-types': [
    {
      ...make('WorksIn', 'WorksIn', '隶属部门'),
      source: 'Employee',
      target: 'Department',
      cardinality: 'N:1',
      properties: [
        {
          id: 'since',
          name: 'since',
          label: '生效日期',
          type: 'date',
          required: false,
          description: '',
        },
      ],
    },
    {
      ...make('ParticipatesIn', 'ParticipatesIn', '参与项目'),
      source: 'Employee',
      target: 'Project',
      cardinality: 'N:N',
      properties: [
        {
          id: 'role',
          name: 'role',
          label: '角色',
          type: 'string',
          required: true,
          description: '',
        },
      ],
    },
    {
      ...make('Supplies', 'Supplies', '供应产品', {}, 'DRAFT'),
      source: 'Supplier',
      target: 'Product',
      cardinality: '1:N',
    },
  ],
  domains: [
    make('hr', 'HumanResources', '人力资源', { code: 'HR', parent: 'Enterprise', resources: 7 }),
    make('project', 'ProjectManagement', '项目管理', {
      code: 'PM',
      parent: 'Enterprise',
      resources: 6,
    }),
    make('supply', 'SupplyChain', '供应链', { code: 'SC', parent: 'Enterprise', resources: 5 }),
  ],
  'enum-dictionaries': [
    {
      ...make('enum-status', 'EmploymentStatus', '雇佣状态', { code: 'EMP_STATUS' }),
      items: ['ACTIVE', 'ON_LEAVE', 'INACTIVE'],
    },
    {
      ...make('enum-project', 'ProjectPhase', '项目阶段', { code: 'PROJECT_PHASE' }),
      items: ['PLANNING', 'EXECUTING', 'CLOSED'],
    },
    {
      ...make(
        'enum-role',
        'ParticipationRole',
        '参与角色',
        { code: 'PARTICIPATION_ROLE' },
        'DRAFT',
      ),
      items: ['OWNER', 'MEMBER', 'OBSERVER'],
    },
  ],
  'assembly-templates': [
    make('template-hr', 'HumanResources', '人力资源装配模板', {
      entities: 7,
      relations: 4,
      base: '2.3',
    }),
    make('template-project', 'ProjectDelivery', '项目交付装配模板', {
      entities: 6,
      relations: 5,
      base: '2.3',
    }),
    make(
      'template-supply',
      'SupplyChain',
      '供应链装配模板',
      { entities: 5, relations: 3, base: '2.4' },
      'DRAFT',
    ),
  ],
  ontologies: [
    make(SAMPLE.ontologyId, 'Enterprise', '企业知识本体', {
      entities: 18,
      relations: 8,
      frozen: SAMPLE.ontologyVersion,
    }),
    make('onto-project', 'ProjectDelivery', '项目交付本体', {
      entities: 6,
      relations: 5,
      frozen: '1.0',
    }),
    make(
      'onto-supply',
      'SupplyChain',
      '供应链本体',
      { entities: 5, relations: 3, frozen: '2.4' },
      'DRAFT',
    ),
  ],
})
export const overflow = reactive<Partial<Record<AssetKind, AssetRecord[]>>>({})
export function rowsFor(kind: AssetKind): AssetRecord[] {
  const base = kind === 'entity-types' ? demo.assets : records[kind]
  if (demo.scenario !== 'many') return base
  if (!overflow[kind])
    overflow[kind] = Array.from({ length: 54 }, (_, i) => ({
      ...cloneAsset(base[i % base.length] || make('Resource', 'Resource', '资源')),
      id: `${kind}-sample-${i}`,
      name: `SampleResource${i + 1}`,
      label: `示例资源 ${i + 1}`,
      enLabel: `Sample resource ${i + 1}`,
      status: i % 3 === 0 ? 'DRAFT' : 'PUBLISHED',
    }))
  return [...base, ...overflow[kind]!]
}
export function findAsset(
  kind: 'entity-types' | 'relation-types',
  id: string,
): AssetRecord | undefined {
  const rows = kind === 'entity-types' ? demo.assets : records[kind]
  return [...rows, ...(overflow[kind] || [])].find((row) => row.id === id || row.name === id)
}
export function cloneAsset<T extends Asset>(asset: T): T {
  return JSON.parse(JSON.stringify(asset)) as T
}
// Published references remain separate from the mutable draft, including Employee's initial 2.3.
export const frozen = reactive<Record<string, AssetRecord>>({})
for (const row of [...demo.assets, ...records['relation-types']])
  frozen[row.id] = { ...cloneAsset(row), version: '2.3', status: 'PUBLISHED' }
export const listState = reactive<
  Record<
    string,
    {
      search: string
      status: string
      sort: string
      page: number
      size: number
      columns: string[]
      selected: string[]
    }
  >
>({})
export function getListState(key: string, columns: string[]) {
  return (listState[key] ||= {
    search: '',
    status: '',
    sort: 'updated',
    page: 1,
    size: 10,
    columns: [...new Set(columns)],
    selected: [],
  })
}
export function propertyErrors(properties: Property[]): Record<string, string> {
  const errors: Record<string, string> = {}
  if (!properties.length) errors._form = 'oneProperty'
  const names = new Set<string>()
  for (const p of properties) {
    if (!p.name.trim()) errors[p.id] = 'requiredName'
    else if (!/^[a-z][a-z0-9_]*$/.test(p.name)) errors[p.id] = 'invalidProperty'
    else if (names.has(p.name)) errors[p.id] = 'duplicateProperty'
    else if (!p.label.trim()) errors[p.id] = 'requiredLabel'
    names.add(p.name)
  }
  return errors
}
export function commitDraft(target: AssetRecord, draft: AssetRecord): void {
  const copy = cloneAsset(draft)
  Object.assign(target, copy, {
    version: '2.4',
    status: 'DRAFT',
    updated: new Date().toISOString(),
  })
}
export function downloadText(name: string, text: string, type = 'application/json') {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  URL.revokeObjectURL(url)
}
