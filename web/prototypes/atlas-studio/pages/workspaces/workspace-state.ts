import { reactive } from 'vue'

import { SAMPLE } from '../../state'

export type Bilingual = { zh: string; en: string }
export type RoleCode = 'ADMIN' | 'EDITOR' | 'VIEWER'
export interface WorkspaceUser {
  id: string
  username: string
  name: Bilingual
  email: string
  role: RoleCode
  enabled: boolean
}
export interface WorkspaceDocument {
  id: string
  kbId: string
  title: Bilingual
  status: 'SUCCESS' | 'RUNNING' | 'FAILED' | 'NOT_RUN'
  archived: boolean
  generation: number
  sections: { id: string; heading: Bilingual; text: Bilingual; entity?: string }[]
}
export const workspace = reactive({
  currentUserId: SAMPLE.employeeId as string,
  knowledgeListPath: '/knowledge-bases',
  bases: [
    {
      id: SAMPLE.kbId as string,
      name: { zh: '企业知识库', en: 'Enterprise knowledge' },
      description: {
        zh: '串联员工手册、研发项目与制造标准，所有结论均可回到来源。',
        en: 'Connect employee guidance, R&D projects and manufacturing standards with traceable sources.',
      },
      archived: false,
    },
    {
      id: 'kb-quality',
      name: { zh: '质量与工艺规范', en: 'Quality & process standards' },
      description: {
        zh: '质量检验与工艺说明的独立资料集。',
        en: 'A separate collection of quality inspection and process guidance.',
      },
      archived: false,
    },
  ],
  documents: [
    {
      id: SAMPLE.docId,
      kbId: SAMPLE.kbId,
      title: { zh: '员工手册', en: 'Employee handbook' },
      status: 'SUCCESS',
      archived: false,
      generation: 2,
      sections: [
        {
          id: 'chunk-handbook-01',
          heading: { zh: '01 / 组织与员工', en: '01 / People & organization' },
          text: {
            zh: '林语（EMP-001）是研发部员工，员工类型为 Employee。部门编号 department_id 为 D-001；员工编号 employee_id、姓名 name 和电子邮箱 email（lin@example.org）由 ERP employees 表提供。',
            en: 'Lin Yu (EMP-001) is an Employee in R&D, department_id D-001. The ERP employees table supplies employee_id, name and email (lin@example.org).',
          },
          entity: SAMPLE.employeeId,
        },
        {
          id: 'chunk-handbook-02',
          heading: { zh: '02 / 项目参与与职责', en: '02 / Project participation' },
          text: {
            zh: '林语参与知识工程项目（P-001），负责研发数据规范与员工资料校核。研发部主管审核项目参与记录；同一员工的不同参与记录分别保留。',
            en: 'Lin Yu participates in the Knowledge Engineering Project (P-001), maintaining R&D data standards and employee records. The R&D lead reviews participation records; distinct participations are retained.',
          },
          entity: SAMPLE.employeeId,
        },
        {
          id: 'chunk-handbook-03',
          heading: { zh: '03 / 入职与在职状态', en: '03 / Onboarding & employment' },
          text: {
            zh: '入职日期 hire_date 为 2021-03-15，在职状态 active 为 true，均来自 ERP 员工表。员工手册提供业务解释，抽取运行 RUN-1129-01 为 PARTIAL：处理 6 行、接受 3 行、隔离 3 行。手册不替代源数据。',
            en: 'hire_date is 2021-03-15 and active is true, both from the ERP employees table. The handbook explains business meaning. Run RUN-1129-01 is PARTIAL: 6 rows processed, 3 accepted and 3 quarantined. The handbook does not replace source data.',
          },
        },
      ],
    },
    {
      id: 'doc-project',
      kbId: SAMPLE.kbId,
      title: { zh: '知识工程项目说明', en: 'Knowledge Engineering Project brief' },
      status: 'SUCCESS',
      archived: false,
      generation: 1,
      sections: [
        {
          id: 'chunk-project-01',
          heading: { zh: '01 / 项目范围', en: '01 / Project scope' },
          text: {
            zh: '知识工程项目 P-001 将 Employee 员工、Department 部门与 Project 项目串联。本体 onto-enterprise 2.3 与映射 map-employees 1.2 冻结引用版本。抽取运行 RUN-1129-01 为 PARTIAL，处理 6 行、接受 3 行、隔离 3 行；接受记录关联员工 EMP-001 林语与研发部 D-001。',
            en: 'The Knowledge Engineering Project P-001 connects Employee, Department and Project assets. Ontology onto-enterprise 2.3 and mapping map-employees 1.2 freeze referenced versions. Run RUN-1129-01 is PARTIAL: 6 processed, 3 accepted and 3 quarantined. Accepted records link Employee EMP-001 Lin Yu to R&D D-001.',
          },
          entity: SAMPLE.employeeId,
        },
      ],
    },
    {
      id: 'doc-process',
      kbId: SAMPLE.kbId,
      title: { zh: '工艺说明待校核', en: 'Process guide pending review' },
      status: 'FAILED',
      archived: false,
      generation: 0,
      sections: [],
    },
  ] as WorkspaceDocument[],
  users: [
    {
      id: SAMPLE.employeeId,
      username: 'linyu',
      name: { zh: '林语', en: 'Lin Yu' },
      email: 'lin@example.org',
      role: 'ADMIN',
      enabled: true,
    },
    {
      id: 'EMP-002',
      username: 'chenzhi',
      name: { zh: '陈知', en: 'Chen Zhi' },
      email: 'chenzhi@example.org',
      role: 'EDITOR',
      enabled: true,
    },
    {
      id: 'EMP-003',
      username: 'zhouyan',
      name: { zh: '周研', en: 'Zhou Yan' },
      email: 'zhouyan@example.org',
      role: 'VIEWER',
      enabled: false,
    },
  ] as WorkspaceUser[],
  roles: [
    { code: 'ADMIN', read: true, test: true, write: true, admin: true },
    { code: 'EDITOR', read: true, test: true, write: true, admin: false },
    { code: 'VIEWER', read: true, test: true, write: false, admin: false },
  ] as { code: RoleCode; read: boolean; test: boolean; write: boolean; admin: boolean }[],
  models: [
    {
      id: 'model-chat',
      name: 'Atlas Chat',
      capability: 'CHAT',
      model: 'demo-chat',
      endpoint: 'https://models.example.org/v1',
      version: '1.0',
      timeout: 30,
      enabled: true,
      selected: true,
      tested: false,
    },
    {
      id: 'model-embedding',
      name: 'Atlas Embedding',
      capability: 'EMBEDDING',
      model: 'demo-embedding',
      endpoint: 'https://models.example.org/v1',
      version: '1.0',
      timeout: 30,
      enabled: true,
      selected: true,
      tested: false,
    },
  ],
  profile: { name: { zh: '林语', en: 'Lin Yu' }, avatar: '' },
  passwordChanged: false,
  audit: [
    {
      id: 'AUD-001',
      time: '2026-11-29T09:42:00+08:00',
      actor: 'linyu',
      kind: 'asset',
      action: 'runCompleted',
      object: SAMPLE.runId as string,
      status: 'PARTIAL',
      processed: 6,
      accepted: 3,
      quarantined: 3,
    },
    {
      id: 'AUD-002',
      time: '2026-11-29T09:30:00+08:00',
      actor: 'linyu',
      kind: 'asset',
      action: 'mappingPublished',
      object: SAMPLE.mappingId as string,
      status: 'SUCCESS',
    },
    {
      id: 'AUD-003',
      time: '2026-11-29T09:20:00+08:00',
      actor: 'chenzhi',
      kind: 'operation',
      action: 'signedIn',
      object: 'chenzhi',
      status: 'SUCCESS',
    },
    {
      id: 'AUD-004',
      time: '2026-11-29T09:10:00+08:00',
      actor: 'linyu',
      kind: 'operation',
      action: 'indexFailed',
      object: 'doc-process',
      status: 'FAILED',
    },
  ],
})

export function localize(value: Bilingual, locale: string) {
  return locale.startsWith('zh') ? value.zh : value.en
}
export function recordAudit(
  action: string,
  object: string,
  kind = 'operation',
  status = 'SUCCESS',
) {
  workspace.audit.unshift({
    id: `AUD-${Date.now()}-${workspace.audit.length}`,
    time: new Date().toISOString(),
    actor: workspace.users.find((user) => user.id === workspace.currentUserId)?.username || 'linyu',
    kind,
    action,
    object,
    status,
  })
}
export function emailValid(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
}

let expandedDemo = false
export function expandWorkspaceDemo() {
  if (expandedDemo) return
  expandedDemo = true
  for (let index = 1; index <= 18; index++) {
    const suffix = String(index).padStart(2, '0')
    workspace.bases.push({
      id: `kb-reference-${suffix}`,
      name: { zh: `知识工程参考资料 ${suffix}`, en: `Knowledge engineering references ${suffix}` },
      description: {
        zh: '知识工程项目 P-001 的研发资料分册，演示较多记录的浏览与筛选。',
        en: 'R&D reference volume for the Knowledge Engineering Project P-001, demonstrating larger collections.',
      },
      archived: index % 6 === 0,
    })
    workspace.documents.push({
      id: `doc-reference-${suffix}`,
      kbId: SAMPLE.kbId,
      title: { zh: `知识工程项目参考 ${suffix}`, en: `Knowledge engineering reference ${suffix}` },
      status: 'SUCCESS',
      archived: false,
      generation: 1,
      sections: [
        {
          id: `chunk-reference-${suffix}`,
          heading: { zh: '01 / 研发资料', en: '01 / R&D references' },
          text: {
            zh: `参考分册 ${suffix}：林语（EMP-001）在研发部 D-001 参与知识工程项目 P-001，员工邮箱 lin@example.org，入职日期 2021-03-15。`,
            en: `Reference volume ${suffix}: Lin Yu (EMP-001) in R&D D-001 participates in the Knowledge Engineering Project P-001. Employee email: lin@example.org; hire_date: 2021-03-15.`,
          },
          entity: SAMPLE.employeeId,
        },
      ],
    })
    workspace.users.push({
      id: `USER-DEMO-${suffix}`,
      username: `reviewer${suffix}`,
      name: { zh: `评审用户 ${suffix}`, en: `Review user ${suffix}` },
      email: `reviewer${suffix}@example.org`,
      role: index % 3 === 0 ? 'EDITOR' : 'VIEWER',
      enabled: index % 5 !== 0,
    })
    workspace.audit.push({
      id: `AUD-DEMO-${suffix}`,
      time: `2026-11-28T09:${suffix}:00+08:00`,
      actor: `reviewer${suffix}`,
      kind: index % 2 === 0 ? 'asset' : 'operation',
      action: index % 2 === 0 ? 'documentAdded' : 'signedIn',
      object: index % 2 === 0 ? `doc-reference-${suffix}` : `reviewer${suffix}`,
      status: 'SUCCESS',
    })
  }
}
