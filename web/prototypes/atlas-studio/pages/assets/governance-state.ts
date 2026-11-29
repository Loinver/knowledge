import { reactive } from 'vue'

import { type Asset, demo, type Status } from '../../state'
import { cloneAsset, frozen } from './asset-state'

export interface GovernanceItem {
  id: string
  key: string
  code: string
  category: string
  scope: string
  status: Status
  version: string
  source: string
  enabled: boolean
  expression: string
}
export const clauses = reactive<GovernanceItem[]>([
  {
    id: 'clause-identity',
    key: 'identity',
    code: 'GB/T · 5.2.1',
    category: 'identity',
    scope: 'Employee',
    status: 'PUBLISHED',
    version: '2.3',
    source: 'GB/T 18391 · §5.2.1',
    enabled: true,
    expression: '',
  },
  {
    id: 'clause-type',
    key: 'datatype',
    code: 'GB/T · 5.3.2',
    category: 'datatype',
    scope: 'Employee.*',
    status: 'PUBLISHED',
    version: '2.3',
    source: 'GB/T 18391 · §5.3.2',
    enabled: true,
    expression: '',
  },
  {
    id: 'clause-reference',
    key: 'reference',
    code: 'STD · 6.1',
    category: 'reference',
    scope: 'WorksIn',
    status: 'DRAFT',
    version: '2.4',
    source: 'Enterprise Standard · §6.1',
    enabled: true,
    expression: '',
  },
])
export const rules = reactive<GovernanceItem[]>([
  {
    id: 'rule-required',
    key: 'required',
    code: 'A01',
    category: 'identity',
    scope: 'Employee.employee_id',
    status: 'NOT_RUN',
    version: '2.3',
    source: 'GB/T 18391 · §5.2.1',
    enabled: true,
    expression: 'Employee.employee_id: minCount = 1; name: minCount = 1',
  },
  {
    id: 'rule-type',
    key: 'type',
    code: 'A02',
    category: 'datatype',
    scope: 'Employee.*',
    status: 'NOT_RUN',
    version: '2.3',
    source: 'GB/T 18391 · §5.3.2',
    enabled: true,
    expression: 'Each property must declare a supported datatype.',
  },
  {
    id: 'rule-unique',
    key: 'unique',
    code: 'A03',
    category: 'identity',
    scope: 'Employee.employee_id',
    status: 'NOT_RUN',
    version: '2.3',
    source: 'GB/T 18391 · §5.2.1',
    enabled: true,
    expression: 'Employee.employee_id: unique across extracted instances',
  },
  {
    id: 'rule-optional',
    key: 'optional',
    code: 'A08',
    category: 'reasoning',
    scope: 'Employee',
    status: 'NA',
    version: '2.3',
    source: 'Enterprise Standard · §6.1',
    enabled: false,
    expression: 'Optional semantic reasoning (not connected in this prototype).',
  },
])
const extra = reactive<Record<string, GovernanceItem[]>>({})
export function governanceRows(area: 'clauses' | 'rules') {
  const base = area === 'clauses' ? clauses : rules
  if (demo.scenario !== 'many') return base
  extra[area] ||= Array.from({ length: 42 }, (_, i) => ({
    ...base[i % base.length]!,
    id: `${area}-sample-${i}`,
    code: `DEMO-${String(i + 1).padStart(3, '0')}`,
  }))
  return [...base, ...extra[area]!]
}
export const publishedVersions = reactive<Record<string, Asset[]>>({
  '2.3': Object.values(frozen)
    .filter((row) => demo.assets.some((asset) => asset.id === row.id))
    .map(cloneAsset),
})
