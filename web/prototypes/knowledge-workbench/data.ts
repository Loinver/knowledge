// All data here is local to the prototype. REFERENCE reproduces the inspected,
// non-sensitive six-type sample; DENSE adds clearly labelled fictional records.
import referenceSnapshot from './reference-snapshot.json'

export type DataMode = 'REFERENCE' | 'DENSE'
export type ViewState = 'READY' | 'LOADING' | 'EMPTY' | 'ERROR'
export type ResourceStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED'
export type ValidationState = 'PASS' | 'VIOLATION' | 'NA' | 'NOT_RUN'
export type PageId =
  | 'dashboard'
  | 'assets'
  | 'designer'
  | 'sources'
  | 'mapping'
  | 'runs'
  | 'graph'
  | 'governance'
  | 'knowledge'
  | 'system'

export interface Localized {
  'zh-CN': string
  'en-US': string
}
export interface Property {
  name: string
  label: Localized
  datatype: 'string' | 'integer' | 'date' | 'decimal' | 'enum' | 'anyURI'
  required: boolean
}
export interface Asset {
  id: number
  name: string
  label: Localized
  definition: Localized
  iri: string
  domain: 'enterprise' | 'people' | 'delivery' | 'procurement'
  status: ResourceStatus
  revision: number
  baseRevision?: number
  validation: ValidationState
  relations: number
  props: Property[]
  updated: string
}

const text = (zh: string, en: string): Localized => ({ 'zh-CN': zh, 'en-US': en })
const property = (
  name: string,
  zh: string,
  en: string,
  datatype: Property['datatype'] = 'string',
  required = true,
): Property => ({ name, label: text(zh, en), datatype, required })

// Names, labels, properties, constraints and revisions were verified against
// the read-only copy of the existing six-type sample on 2026-11-27.
export const referenceAssets: Asset[] = referenceSnapshot as Asset[]

const additions: Array<
  [string, string, string, Asset['domain'], ResourceStatus, ValidationState, string]
> = [
  [
    'SupplierQualificationReview',
    '供应商准入资质审查与年度复核记录',
    'Supplier qualification and annual review',
    'procurement',
    'DRAFT',
    'VIOLATION',
    '记录供应商资质证明、证书有效期与年度复核结论；每次复核保留独立记录。',
  ],
  [
    'ProjectParticipation',
    '项目参与与阶段职责记录',
    'Project participation and stage responsibilities',
    'delivery',
    'DRAFT',
    'NOT_RUN',
    '记录员工在不同项目阶段的职责、起止日期与投入。同一员工参与同一项目可以有多条记录。',
  ],
  [
    'Position',
    '岗位与任职资格',
    'Position and qualifications',
    'people',
    'PUBLISHED',
    'PASS',
    '组织定义的职责与任职资格，不等同于在岗员工。',
  ],
  [
    'Skill',
    '专业技能',
    'Professional skill',
    'people',
    'PUBLISHED',
    'PASS',
    '用于描述岗位要求和人员能力的专业技能。',
  ],
  [
    'Milestone',
    '项目验收里程碑',
    'Acceptance milestone',
    'delivery',
    'DRAFT',
    'NOT_RUN',
    '具有验收依据和计划日期的项目关键成果。',
  ],
  [
    'Equipment',
    '生产设备与运维资产',
    'Production and maintenance equipment',
    'procurement',
    'PUBLISHED',
    'PASS',
    '可追溯设备身份、运行位置与维保记录。',
  ],
  [
    'Certificate',
    '专业资格证书',
    'Professional certificate',
    'people',
    'PUBLISHED',
    'NA',
    '保留证书发行机构、有效期与对应专业资格。',
  ],
  [
    'CostCenter',
    '成本中心与预算归集单元',
    'Cost center and budget unit',
    'enterprise',
    'DRAFT',
    'NOT_RUN',
    '用于核算归集，不作为组织部门身份的替代。',
  ],
  [
    'ContractAcceptance',
    '采购合同交付验收与缺陷整改记录',
    'Contract acceptance and defect remediation',
    'procurement',
    'DRAFT',
    'VIOLATION',
    '针对每次交付独立记录验收结果与整改证据。',
  ],
  [
    'OrganizationUnitLegacy',
    '组织机构历史编码对照',
    'Legacy organization identifiers',
    'enterprise',
    'ARCHIVED',
    'NA',
    '历史编码保留用于回溯；不用于新本体装配。',
  ],
  [
    'Office',
    '办公地点',
    'Office location',
    'enterprise',
    'PUBLISHED',
    'PASS',
    '组织使用的办公场所，关联地址与设施。',
  ],
  [
    'EmploymentContractLegacy',
    '历史劳动合同分类',
    'Legacy employment contract categories',
    'people',
    'ARCHIVED',
    'NOT_RUN',
    '历史分类定义；归档并不表示其校验已执行。',
  ],
]
export const denseAssets: Asset[] = [
  ...referenceAssets,
  ...additions.map(([name, zh, en, domain, status, validation, definition], index): Asset => ({
    id: 100 + index,
    name,
    label: text(zh, en),
    definition: text(definition, `Definition of ${en.toLowerCase()}. Demonstration record.`),
    iri: `https://example.org/enterprise/${name}`,
    domain,
    status,
    revision: status === 'DRAFT' ? 0 : status === 'ARCHIVED' ? 2 : 3,
    validation,
    relations: (index % 5) + 1,
    props: [
      property('recordId', '业务记录编号', 'Business record ID'),
      property('name', '名称', 'Name'),
      property('validFrom', '生效日期', 'Valid from', 'date'),
      property('validUntil', '有效期至', 'Valid until', 'date', false),
      property('description', '说明与来源依据', 'Description and basis', 'string', false),
      ...(index % 2 === 0
        ? [
            property('reviewConclusion', '复核结论', 'Review conclusion', 'enum'),
            property('sourceDocument', '来源文档 IRI', 'Source document IRI', 'anyURI'),
            property('revisionNumber', '业务修订号', 'Business revision', 'integer'),
          ]
        : []),
    ],
    updated: `2026-11-${String(27 - (index % 7)).padStart(2, '0')}T06:24:00Z`,
  })),
]
export function assetsFor(mode: DataMode): Asset[] {
  return mode === 'REFERENCE' ? referenceAssets : denseAssets
}
export function localized(value: Localized, locale: string): string {
  return value[locale === 'en-US' ? 'en-US' : 'zh-CN']
}
export function statsFor(mode: DataMode) {
  return mode === 'REFERENCE'
    ? {
        types: 6,
        relations: 7,
        domains: 1,
        ontologies: 1,
        sources: 1,
        mappings: 1,
        runs: 1,
        graphs: 1,
        graph: 1,
        entities: 49,
        facts: 87,
        quarantine: 0,
      }
    : {
        types: 18,
        relations: 20,
        domains: 4,
        ontologies: 3,
        sources: 4,
        mappings: 6,
        runs: 12,
        graphs: 8,
        graph: 8,
        entities: 2486,
        facts: 6741,
        quarantine: 7,
      }
}

export interface Run {
  id: number
  name: Localized
  status: 'SUCCESS' | 'PARTIAL' | 'FAILED' | 'CANCELLED'
  time: string
  duration: string
  entities: number | null
  facts: number | null
  quarantine: number | null
  current: boolean
  mapping: number
  error: string | null
}
export const referenceRuns: Run[] = [
  {
    id: 1,
    name: text('企业经营全量映射', 'Enterprise full mapping'),
    status: 'SUCCESS',
    time: '2026-11-07T12:36:00Z',
    duration: '8s',
    entities: 49,
    facts: 87,
    quarantine: 0,
    current: true,
    mapping: 1,
    error: null,
  },
]
export const denseRuns: Run[] = [
  {
    id: 12,
    name: text('企业经营业务全量抽取', 'Enterprise full extraction'),
    status: 'SUCCESS',
    time: '2026-11-27T06:24:00Z',
    duration: '42s',
    entities: 2486,
    facts: 6741,
    quarantine: 0,
    current: true,
    mapping: 6,
    error: null,
  },
  {
    id: 11,
    name: text('供应商准入与年度复核关系抽取', 'Supplier annual review extraction'),
    status: 'PARTIAL',
    time: '2026-11-27T05:15:00Z',
    duration: '1m 28s',
    entities: 382,
    facts: 910,
    quarantine: 7,
    current: false,
    mapping: 4,
    error: 'KG.INSTANCE_VALIDATION_FAILED',
  },
  {
    id: 10,
    name: text('项目参与与阶段职责同步', 'Project participation synchronization'),
    status: 'FAILED',
    time: '2026-11-27T04:36:00Z',
    duration: '16s',
    entities: null,
    facts: null,
    quarantine: null,
    current: false,
    mapping: 3,
    error: 'KG.SOURCE_UNAVAILABLE',
  },
  {
    id: 9,
    name: text('人员任职主数据抽取', 'Employment master data extraction'),
    status: 'SUCCESS',
    time: '2026-11-26T09:42:00Z',
    duration: '34s',
    entities: 1840,
    facts: 4882,
    quarantine: 0,
    current: false,
    mapping: 2,
    error: null,
  },
  {
    id: 8,
    name: text('采购合同交付与验收证据抽取', 'Contract acceptance evidence extraction'),
    status: 'CANCELLED',
    time: '2026-11-26T06:28:00Z',
    duration: '9s',
    entities: null,
    facts: null,
    quarantine: null,
    current: false,
    mapping: 5,
    error: null,
  },
  {
    id: 7,
    name: text('企业经营业务全量抽取', 'Enterprise full extraction'),
    status: 'SUCCESS',
    time: '2026-11-25T08:12:00Z',
    duration: '39s',
    entities: 2461,
    facts: 6630,
    quarantine: 0,
    current: false,
    mapping: 6,
    error: null,
  },
]

export const modulePages: Array<{ id: PageId; icon: string; children: string[] }> = [
  { id: 'dashboard', icon: 'dashboard', children: [] },
  {
    id: 'assets',
    icon: 'ontology',
    children: [
      'namespaces',
      'entityTypes',
      'relationTypes',
      'domains',
      'dictionaries',
      'templates',
    ],
  },
  {
    id: 'designer',
    icon: 'modeling',
    children: ['ontologyLibrary', 'ontologyDesigner', 'validationReports'],
  },
  { id: 'sources', icon: 'datasource', children: ['sourceLibrary', 'dataCatalog'] },
  {
    id: 'mapping',
    icon: 'extraction',
    children: ['mappingDesign', 'extractionTasks', 'extractionRuns'],
  },
  { id: 'graph', icon: 'graph', children: ['graphExplore', 'entityInstances', 'evidence'] },
  {
    id: 'governance',
    icon: 'governance',
    children: ['standardClauses', 'ruleLibrary', 'versionExchange'],
  },
  { id: 'knowledge', icon: 'book', children: [] },
  { id: 'system', icon: 'system', children: ['users', 'roles', 'audit', 'models'] },
]
