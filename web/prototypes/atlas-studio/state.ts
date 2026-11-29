import { onBeforeUnmount, reactive, type Ref, shallowRef } from 'vue'

export type Scenario =
  'data' | 'empty' | 'no-results' | 'loading' | 'partial' | 'error' | 'forbidden' | 'long' | 'many'
export type Status =
  | 'DRAFT'
  | 'PUBLISHED'
  | 'ARCHIVED'
  | 'PASS'
  | 'VIOLATION'
  | 'NA'
  | 'NOT_RUN'
  | 'SUCCESS'
  | 'PARTIAL'
  | 'FAILED'
  | 'RUNNING'
  | 'CONNECTED'
  | 'DISCONNECTED'
  | 'ENABLED'
  | 'DISABLED'
export const SAMPLE = Object.freeze({
  ontologyId: 'onto-enterprise',
  ontologyVersion: '2.3',
  mappingId: 'map-employees',
  mappingVersion: '1.2',
  sourceId: 'ds-erp',
  table: 'employees',
  runId: 'RUN-1129-01',
  taskId: 'TASK-EMP',
  employeeId: 'EMP-001',
  kbId: 'kb-manufacturing',
  docId: 'doc-handbook',
})
export interface Property {
  id: string
  name: string
  label: string
  type: string
  required: boolean
  description: string
}
export interface Asset {
  id: string
  name: string
  label: string
  enLabel: string
  domain: string
  status: Status
  version: string
  updated: string
  owner: string
  description: string
  properties: Property[]
}
const prop = (name: string, label: string, type = 'string', required = false): Property => ({
  id: name,
  name,
  label,
  type,
  required,
  description: '',
})
const assetNames = [
  ['Employee', '员工', 'hr'],
  ['Department', '部门', 'hr'],
  ['Project', '项目', 'project'],
  ['Supplier', '供应商', 'supply'],
  ['Product', '产品', 'supply'],
  ['Contract', '合同', 'project'],
  ['Organization', '组织', 'hr'],
  ['Position', '岗位', 'hr'],
  ['Equipment', '设备', 'supply'],
  ['Material', '物料', 'supply'],
  ['Order', '订单', 'supply'],
  ['Customer', '客户', 'project'],
  ['Certificate', '资质证书', 'supply'],
  ['Location', '场所', 'hr'],
  ['Document', '文档', 'project'],
  ['Milestone', '里程碑', 'project'],
  ['BusinessEvent', '业务事件', 'project'],
  ['Participation', '项目参与记录', 'project'],
]
export const demo = reactive({
  scenario: 'data' as Scenario,
  role: 'admin' as 'admin' | 'viewer',
  theme: 'light' as 'light' | 'dark',
  collapsed: false,
  notice: '',
  noticeKind: 'success' as 'success' | 'error' | 'info',
  currentRun: SAMPLE.runId as string,
  ontologyVersion: SAMPLE.ontologyVersion as string,
  mappingVersion: SAMPLE.mappingVersion as string,
  assets: assetNames.map(([name, label, domain], index): Asset => ({
    id: name!,
    name: name!,
    label: label!,
    enLabel: name!,
    domain: domain!,
    status: index % 4 === 0 ? 'DRAFT' : 'PUBLISHED',
    version: index === 0 ? '2.4' : '2.3',
    updated: `2026-11-${String(29 - (index % 8)).padStart(2, '0')}T09:30:00+08:00`,
    owner: index % 2 === 0 ? '林语' : '陈知',
    description: `${label}的标准语义定义、属性约束与业务引用。`,
    properties:
      name === 'Employee'
        ? [
            prop('employee_id', '员工编号', 'string', true),
            prop('name', '姓名', 'string', true),
            prop('email', '电子邮箱'),
            prop('department_id', '部门编号'),
            prop('hire_date', '入职日期', 'date'),
            prop('active', '在职状态', 'boolean'),
          ]
        : [
            prop('id', '唯一标识', 'string', true),
            prop('name', '名称', 'string', true),
            prop('description', '说明'),
          ],
  })),
})
export function notify(message: string, kind: 'success' | 'error' | 'info' = 'success') {
  demo.notice = message
  demo.noticeKind = kind
}
type Draft = { dirty: Ref<boolean>; save: () => boolean | Promise<boolean>; discard: () => void }
export const activeDraft = shallowRef<Draft | null>(null)
export function useDraft(dirty: Ref<boolean>, save: Draft['save'], discard: Draft['discard']) {
  const draft = { dirty, save, discard }
  activeDraft.value = draft
  onBeforeUnmount(() => {
    if (activeDraft.value === draft) activeDraft.value = null
  })
}
export const leavePrompt = reactive({ open: false })
let finishLeave: ((value: boolean) => void) | null = null
let pendingLeave: Promise<boolean> | null = null
let pendingDraft: Draft | null = null
let resolvingLeave = false
export function requestLeave(): Promise<boolean> {
  if (pendingLeave) return pendingLeave
  if (!activeDraft.value?.dirty.value) return Promise.resolve(true)
  pendingDraft = activeDraft.value
  leavePrompt.open = true
  pendingLeave = new Promise((resolve) => {
    finishLeave = resolve
  })
  return pendingLeave
}
export async function resolveLeave(action: 'save' | 'discard' | 'stay') {
  if (!pendingLeave || resolvingLeave) return
  resolvingLeave = true
  let allowed = false
  try {
    if (action === 'save') allowed = Boolean(await pendingDraft?.save())
    if (action === 'discard') {
      pendingDraft?.discard()
      allowed = true
    }
  } finally {
    const finish = finishLeave
    leavePrompt.open = false
    finishLeave = null
    pendingLeave = null
    pendingDraft = null
    resolvingLeave = false
    finish?.(allowed)
  }
}
export function resetScenario() {
  demo.scenario = 'data'
}
