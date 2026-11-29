<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'

import type { Camera } from '../../../src/components/graph/viewport'
import {
  fitCamera,
  resizeCamera,
  wheelCamera,
  zoomAt,
} from '../../../src/components/graph/viewport'
import Badge from '../components/Badge.vue'
import Icon from '../components/Icon.vue'
import StateSurface from '../components/StateSurface.vue'
import type { DataMode, PageId, ViewState } from '../data'
import { assetsFor, localized, referenceAssets, statsFor } from '../data'

const props = defineProps<{
  mode: 'designer' | 'graph'
  dataMode: DataMode
  state: ViewState
  canWrite: boolean
}>()
const emit = defineEmits<{ retry: []; notify: [message: string]; navigate: [page: PageId] }>()
const { t, locale } = useI18n()
const isGraph = computed(() => props.mode === 'graph')
const poolOpen = ref(true)
const inspectorOpen = ref(true)
const focusMode = ref(false)
const frozen = ref('WORKING')
const query = ref('')
const selectedId = ref(7)
const selectedInstance = ref('e101')
const selectedFact = ref<number | null>(null)
const inspectorTab = ref('properties')
function togglePool() {
  poolOpen.value = !poolOpen.value
  focusMode.value = false
}
function toggleInspector() {
  inspectorOpen.value = !inspectorOpen.value
  focusMode.value = false
}
function showRelations() {
  inspectorTab.value = 'relations'
  inspectorOpen.value = true
}
function showValidation() {
  inspectorTab.value = 'validation'
  inspectorOpen.value = true
  emit('notify', t('designer.validationBoundary'))
}
const stats = computed(() => statsFor(props.dataMode))
const assets = computed(() => assetsFor(props.dataMode))
const selected = computed(
  () => assets.value.find((asset) => asset.id === selectedId.value) || referenceAssets[4]!,
)
const filtered = computed(() =>
  assets.value.filter((asset) =>
    [asset.name, localized(asset.label, locale.value)].some((value) =>
      value.toLowerCase().includes(query.value.toLowerCase()),
    ),
  ),
)
const graphInstances = [
  {
    id: 'c1',
    zh: '澄川数智科技有限公司',
    en: 'Chengchuan Digital Technology',
    type: 'Company',
    x: 420,
    y: 68,
    icon: 'ontology',
  },
  {
    id: 'd11',
    zh: '产品研发部',
    en: 'Product development',
    type: 'Department',
    x: 155,
    y: 245,
    icon: 'ontology',
  },
  {
    id: 'e101',
    zh: '林知远',
    en: 'Lin Zhiyuan',
    type: 'Employee',
    x: 420,
    y: 330,
    icon: 'account',
  },
  {
    id: 'e102',
    zh: '周明川',
    en: 'Zhou Mingchuan',
    type: 'Employee',
    x: 150,
    y: 505,
    icon: 'account',
  },
  {
    id: 'p401',
    zh: '青岳设备运维知识库',
    en: 'Qingyue maintenance knowledge base',
    type: 'Project',
    x: 705,
    y: 245,
    icon: 'folder',
  },
  {
    id: 'ct501',
    zh: '青岳运维平台一期合同',
    en: 'Qingyue maintenance phase-one contract',
    type: 'Contract',
    x: 710,
    y: 505,
    icon: 'file',
  },
  {
    id: 'cu301',
    zh: '青岳装备制造有限公司',
    en: 'Qingyue Equipment Manufacturing',
    type: 'Customer',
    x: 440,
    y: 590,
    icon: 'ontology',
  },
]
const instanceLabel = (item: (typeof graphInstances)[number]) =>
  locale.value === 'en-US' ? item.en : item.zh
const currentInstance = computed(
  () => graphInstances.find((item) => item.id === selectedInstance.value) || graphInstances[2]!,
)
const nodes = referenceAssets.map((asset) => ({
  asset,
  point: (
    {
      Company: [330, 40],
      Department: [35, 230],
      Employee: [35, 440],
      Customer: [625, 230],
      Project: [330, 440],
      Contract: [625, 440],
    } as Record<string, number[]>
  )[asset.name]!,
}))
const edges = [
  {
    id: 'department-company',
    label: '部门归属企业',
    en: 'Belongs to company',
    path: 'M141 230 C141 170 265 94 330 94',
    x: 232,
    y: 166,
  },
  {
    id: 'employee-department',
    label: '员工就职部门',
    en: 'Works in',
    path: 'M141 440 L141 342',
    x: 141,
    y: 391,
  },
  {
    id: 'customer-company',
    label: '客户服务企业',
    en: 'Served by',
    path: 'M731 230 C731 170 605 94 542 94',
    x: 642,
    y: 166,
  },
  {
    id: 'project-customer',
    label: '项目服务客户',
    en: 'Project for',
    path: 'M542 476 C586 476 593 287 625 287',
    x: 582,
    y: 376,
  },
  {
    id: 'contract-customer',
    label: '合同签约客户',
    en: 'Contract with',
    path: 'M731 440 L731 342',
    x: 731,
    y: 391,
  },
  {
    id: 'contract-project',
    label: '合同覆盖项目',
    en: 'Covers project',
    path: 'M731 552 L731 610 Q731 622 718 622 L448 622 Q436 622 436 610 L436 552',
    x: 582,
    y: 622,
  },
  {
    id: 'project-employee',
    label: '项目人员参与',
    en: 'Project participation',
    path: 'M330 476 C286 400 282 400 247 476',
    x: 288,
    y: 412,
  },
]
const factEdges = [
  {
    id: 101,
    path: 'M183 216 L389 91',
    label: '部门归属企业',
    en: 'Belongs to company',
    x: 270,
    y: 139,
  },
  { id: 102, path: 'M386 318 L188 256', label: '员工就职部门', en: 'Works in', x: 274, y: 285 },
  { id: 103, path: 'M154 469 L155 281', label: '员工就职部门', en: 'Works in', x: 155, y: 375 },
  {
    id: 701,
    path: 'M673 260 Q548 257 455 317',
    label: '项目人员参与 · 701',
    en: 'Participation · 701',
    x: 559,
    y: 261,
  },
  {
    id: 702,
    path: 'M677 273 Q574 395 454 342',
    label: '项目人员参与 · 702',
    en: 'Participation · 702',
    x: 569,
    y: 370,
  },
  {
    id: 104,
    path: 'M710 469 L708 281',
    label: '合同覆盖项目',
    en: 'Covers project',
    x: 710,
    y: 404,
  },
  {
    id: 105,
    path: 'M678 522 L475 578',
    label: '合同签约客户',
    en: 'Contract with',
    x: 589,
    y: 551,
  },
]
const factRecords: Record<
  number,
  {
    subject: string
    object: string
    predicate: string
    table: string
    columns: string
    attributes: Array<{ name: string; value: string }>
  }
> = {
  101: {
    subject: 'd11',
    object: 'c1',
    predicate: 'DepartmentCompany',
    table: 'departments',
    columns: 'department_id, company_id',
    attributes: [],
  },
  102: {
    subject: 'e101',
    object: 'd11',
    predicate: 'EmployeeDepartment',
    table: 'employees',
    columns: 'employee_id, department_id',
    attributes: [],
  },
  103: {
    subject: 'e102',
    object: 'd11',
    predicate: 'EmployeeDepartment',
    table: 'employees',
    columns: 'employee_id, department_id',
    attributes: [],
  },
  701: {
    subject: 'p401',
    object: 'e101',
    predicate: 'ProjectParticipation',
    table: 'project_participations',
    columns: 'project_id, employee_id, role',
    attributes: [
      { name: 'role', value: 'DELIVERY_LEAD' },
      { name: 'allocation', value: '80%' },
      { name: 'join_date', value: '2025-03-01' },
    ],
  },
  702: {
    subject: 'p401',
    object: 'e101',
    predicate: 'ProjectParticipation',
    table: 'project_participations',
    columns: 'project_id, employee_id, role',
    attributes: [
      { name: 'role', value: 'ARCHITECT_ADVISOR' },
      { name: 'allocation', value: '20%' },
      { name: 'join_date', value: '2026-01-01' },
    ],
  },
  104: {
    subject: 'ct501',
    object: 'p401',
    predicate: 'ContractProject',
    table: 'contracts',
    columns: 'contract_id, project_id',
    attributes: [],
  },
  105: {
    subject: 'ct501',
    object: 'cu301',
    predicate: 'ContractCustomer',
    table: 'contracts',
    columns: 'contract_id, customer_id',
    attributes: [],
  },
}
const evidenceId = computed(
  () =>
    selectedFact.value ||
    (
      { c1: 101, d11: 101, e101: 701, e102: 103, p401: 701, ct501: 104, cu301: 105 } as Record<
        string,
        number
      >
    )[selectedInstance.value],
)
const evidence = computed(() => factRecords[evidenceId.value]!)
const evidenceLabel = computed(() => {
  const edge = factEdges.find((item) => item.id === evidenceId.value)!
  return locale.value === 'en-US' ? edge.en : edge.label
})
const evidenceSubject = computed(() =>
  instanceLabel(graphInstances.find((item) => item.id === evidence.value.subject)!),
)
const evidenceObject = computed(() =>
  instanceLabel(graphInstances.find((item) => item.id === evidence.value.object)!),
)
const evidenceSiblings = computed(() =>
  Object.entries(factRecords)
    .filter(
      ([, item]) =>
        item.subject === evidence.value.subject &&
        item.object === evidence.value.object &&
        item.predicate === evidence.value.predicate,
    )
    .map(([id]) => Number(id)),
)
const relatedRelations = computed(() =>
  isGraph.value
    ? factEdges.filter((edge) => {
        const record = factRecords[edge.id]!
        const subject = selectedFact.value ? evidence.value.subject : selectedInstance.value
        return record.subject === subject || record.object === subject
      })
    : edges.filter((edge) => edge.id.includes(selected.value.name.toLowerCase())),
)
const instanceProperties = computed(() =>
  selectedFact.value
    ? [
        { name: 'subject', value: evidenceSubject.value },
        { name: 'predicate', value: evidence.value.predicate },
        { name: 'object', value: evidenceObject.value },
        ...evidence.value.attributes,
      ]
    : currentInstance.value.type === 'Employee'
      ? [
          {
            name: 'name',
            label: currentInstance.value.zh,
            value: instanceLabel(currentInstance.value),
          },
          {
            name: 'email',
            label: t('graph.email'),
            value:
              currentInstance.value.id === 'e101'
                ? 'lin.zhiyuan@example.org'
                : 'zhou.mingchuan@example.org',
          },
          {
            name: 'hire_date',
            label: t('graph.hireDate'),
            value: currentInstance.value.id === 'e101' ? '2021-03-15' : '2020-06-08',
          },
        ]
      : [
          { name: 'name', label: t('graph.name'), value: instanceLabel(currentInstance.value) },
          {
            name: 'source_key',
            label: t('graph.rowKey'),
            value: currentInstance.value.id.replace(/\D/g, ''),
          },
        ],
)

const canvas = ref<HTMLElement | null>(null)
const size = ref({ width: 800, height: 660 })
const camera = ref<Camera>({ x: 0, y: 0, scale: 1 })
const transform = computed(
  () => `translate(${camera.value.x},${camera.value.y}) scale(${camera.value.scale})`,
)
let observer: ResizeObserver | undefined
let didFit = false
function fit() {
  camera.value = fitCamera(
    { x: 0, y: 0, width: 872, height: isGraph.value ? 665 : 660 },
    size.value,
    32,
  )
}
function observeCanvas(element: HTMLElement | null) {
  observer?.disconnect()
  if (!element) return
  observer = new ResizeObserver(([entry]) => {
    if (!entry) return
    const next = { width: entry.contentRect.width, height: entry.contentRect.height }
    camera.value = resizeCamera(camera.value, size.value, next)
    size.value = next
    if (!didFit) {
      didFit = true
      fit()
    }
  })
  observer.observe(element)
}
watch(canvas, observeCanvas)
watch(
  () => props.dataMode,
  () => {
    selectedId.value = 7
    selectedInstance.value = 'e101'
    selectedFact.value = null
    query.value = ''
    nextTick(fit)
  },
)
function wheel(event: WheelEvent) {
  event.preventDefault()
  const rect = canvas.value!.getBoundingClientRect()
  camera.value = wheelCamera(
    camera.value,
    event,
    { x: event.clientX - rect.left, y: event.clientY - rect.top },
    size.value,
  )
}
function zoom(factor: number) {
  camera.value = zoomAt(
    camera.value,
    { x: size.value.width / 2, y: size.value.height / 2 },
    camera.value.scale * factor,
  )
}
let drag: { pointer: number; x: number; y: number; camera: Camera } | null = null
function startPan(event: PointerEvent) {
  if ((event.target as Element).closest('[data-node], [data-edge], button')) return
  drag = {
    pointer: event.pointerId,
    x: event.clientX,
    y: event.clientY,
    camera: { ...camera.value },
  }
  canvas.value?.setPointerCapture(event.pointerId)
}
function pan(event: PointerEvent) {
  if (!drag) return
  camera.value = {
    ...drag.camera,
    x: drag.camera.x + event.clientX - drag.x,
    y: drag.camera.y + event.clientY - drag.y,
  }
}
function endPan() {
  drag = null
}
function selectAsset(id: number) {
  selectedId.value = id
  selectedFact.value = null
  inspectorOpen.value = true
  inspectorTab.value = 'properties'
}
function selectInstance(id: string) {
  selectedInstance.value = id
  selectedFact.value = null
  inspectorOpen.value = true
  inspectorTab.value = 'properties'
}
function selectEvidence(id: number) {
  selectedFact.value = id
  inspectorOpen.value = true
  inspectorTab.value = 'evidence'
}
function keydown(event: KeyboardEvent) {
  if ((event.target as Element).matches('input, select, textarea')) return
  if (event.key === 'Escape') {
    inspectorOpen.value = false
    return
  }
  if (event.key === 'Home') {
    event.preventDefault()
    fit()
  }
  const deltas: Record<string, [number, number]> = {
    ArrowLeft: [40, 0],
    ArrowRight: [-40, 0],
    ArrowUp: [0, 40],
    ArrowDown: [0, -40],
  }
  const delta = deltas[event.key]
  if (delta && canvas.value?.contains(document.activeElement)) {
    event.preventDefault()
    camera.value = { ...camera.value, x: camera.value.x + delta[0], y: camera.value.y + delta[1] }
  }
}
onMounted(() => window.addEventListener('keydown', keydown))
onBeforeUnmount(() => {
  observer?.disconnect()
  window.removeEventListener('keydown', keydown)
})
const selectedTitle = computed(() =>
  isGraph.value
    ? selectedFact.value
      ? t('graph.factTitle', { id: selectedFact.value })
      : instanceLabel(currentInstance.value)
    : localized(selected.value.label, locale.value),
)
const selectedMachine = computed(() =>
  isGraph.value
    ? selectedFact.value
      ? `${evidence.value.predicate}/${selectedFact.value}`
      : `${currentInstance.value.type}/${currentInstance.value.id.replace(/\D/g, '')}`
    : selected.value.name,
)
const nameLines = (value: string) =>
  value.length > 14
    ? [value.slice(0, 14), value.slice(14, 28) + (value.length > 28 ? '…' : '')]
    : [value]
</script>

<template>
  <section
    class="designer-page"
    :class="{ 'graph-workspace': isGraph, 'focus-workspace': focusMode }"
  >
    <header class="workspace-heading">
      <div class="workspace-object">
        <Icon :name="isGraph ? 'graph' : 'modeling'" :size="22" />
        <div>
          <h1>{{ t(isGraph ? 'graph.title' : 'designer.title') }}</h1>
          <span>{{
            t(isGraph ? 'graph.objectContext' : 'designer.objectContext', {
              revision: dataMode === 'REFERENCE' ? 1 : 3,
              graph: stats.graph,
            })
          }}</span>
        </div>
        <Badge :code="isGraph ? 'READ_ONLY' : frozen === 'WORKING' ? 'WORKING' : 'PUBLISHED'" />
      </div>
      <div class="workspace-heading-actions">
        <button
          class="button button-quiet"
          :aria-pressed="poolOpen && !focusMode"
          @click="togglePool"
        >
          <Icon name="list" :size="16" />{{ t('designer.resources') }}</button
        ><button
          class="button button-quiet"
          :aria-pressed="focusMode"
          @click="focusMode = !focusMode"
        >
          <Icon name="expand" :size="16" />{{
            t(focusMode ? 'designer.exitFocus' : 'designer.focus')
          }}</button
        ><button
          v-if="!isGraph"
          class="button"
          :disabled="!canWrite || frozen !== 'WORKING'"
          @click="showValidation"
        >
          <Icon name="governance" :size="16" />{{ t('designer.validate') }}</button
        ><button
          v-if="!isGraph"
          class="button button-primary"
          :disabled="!canWrite || frozen !== 'WORKING'"
          @click="$emit('notify', t('designer.publishBoundary'))"
        >
          {{ t('designer.publish') }}</button
        ><button v-else class="button" @click="$emit('navigate', 'runs')">
          {{ t('graph.viewRun') }}<Icon name="arrow" :size="15" />
        </button>
      </div>
    </header>

    <div
      class="workspace-grid"
      :class="{
        'pool-hidden': !poolOpen || focusMode,
        'inspector-hidden': !inspectorOpen || focusMode,
      }"
    >
      <aside
        v-if="poolOpen && !focusMode"
        class="resource-pool"
        :aria-label="t('designer.resources')"
      >
        <header>
          <h2>{{ t(isGraph ? 'graph.loaded' : 'designer.resources') }}</h2>
          <button
            class="icon-button"
            :aria-label="t('designer.closeResources')"
            @click="poolOpen = false"
          >
            <Icon name="close" :size="15" />
          </button>
        </header>
        <label class="search-input resource-search"
          ><Icon name="search" :size="15" /><span class="sr-only">{{ t('designer.search') }}</span
          ><input v-model="query" :placeholder="t('designer.search')" /></label
        ><template v-if="!isGraph"
          ><label class="pool-version"
            ><span>{{ t('designer.version') }}</span
            ><select v-model="frozen">
              <option value="WORKING">{{ t('designer.working') }}</option>
              <option value="PUBLISHED">
                {{ t('designer.frozenVersion', { revision: dataMode === 'REFERENCE' ? 1 : 3 }) }}
              </option>
            </select></label
          >
          <div class="pool-section-label">
            <span>{{ t('designer.entityTypes') }}</span
            ><span class="mono">{{ filtered.length }}</span>
          </div>
          <div class="resource-list">
            <button
              v-for="asset in filtered"
              :key="asset.id"
              :class="{
                selected: selectedId === asset.id,
                'not-on-canvas': !referenceAssets.some((node) => node.id === asset.id),
              }"
              :title="localized(asset.label, locale)"
              @click="selectAsset(asset.id)"
            >
              <Icon name="ontology" :size="14" /><span>{{ localized(asset.label, locale) }}</span
              ><span
                class="resource-state-dot"
                :class="`resource-${asset.status.toLowerCase()}`"
                :title="t(`status.${asset.status}`)"
              ></span>
            </button>
          </div>
          <div class="pool-section-label relation-section">
            <span>{{ t('designer.relationTypes') }}</span
            ><span class="mono">{{ edges.length }}</span>
          </div>
          <div class="resource-list relation-pool">
            <button
              v-for="edge in edges"
              :key="edge.id"
              :title="locale === 'en-US' ? edge.en : edge.label"
              @click="showRelations"
            >
              <Icon name="link" :size="14" /><span>{{
                locale === 'en-US' ? edge.en : edge.label
              }}</span>
            </button>
          </div></template
        ><template v-else
          ><div class="pool-section-label">
            <span>{{ t('graph.neighborhood') }}</span
            ><span class="mono">{{ graphInstances.length }}</span>
          </div>
          <div class="resource-list graph-resource-list">
            <button
              v-for="item in graphInstances.filter((node) =>
                [instanceLabel(node), node.type].some((value) =>
                  value.toLowerCase().includes(query.toLowerCase()),
                ),
              )"
              :key="item.id"
              :class="{ selected: selectedInstance === item.id && !selectedFact }"
              @click="selectInstance(item.id)"
            >
              <Icon :name="item.icon" :size="16" /><span
                >{{ instanceLabel(item) }}<small class="mono">{{ item.type }}</small></span
              >
            </button>
          </div>
          <div class="pool-context">
            <span>{{ t('graph.resultContext', { id: stats.graph }) }}</span
            ><strong>{{
              t('graph.frozenContext', { revision: dataMode === 'REFERENCE' ? 1 : 3 })
            }}</strong>
          </div></template
        >
        <footer class="resource-pool-footer">
          <Icon name="link" :size="14" /><span>{{
            t(isGraph ? 'graph.loadedHint' : 'designer.resourceHint')
          }}</span>
        </footer>
      </aside>

      <div
        ref="canvas"
        class="design-canvas"
        tabindex="0"
        :aria-label="t('designer.canvas')"
        @wheel="wheel"
        @pointerdown="startPan"
        @pointermove="pan"
        @pointerup="endPan"
        @pointercancel="endPan"
      >
        <StateSurface
          v-if="state !== 'READY'"
          :state="state"
          @retry="$emit('retry')"
          @clear="$emit('retry')"
        />
        <template v-else>
          <div class="canvas-context">
            <span class="canvas-domain"
              ><Icon :name="isGraph ? 'account' : 'ontology'" :size="14" />{{
                t(isGraph ? 'graph.focusContext' : 'designer.domain')
              }}</span
            ><span>{{
              t(isGraph ? 'graph.visibleContext' : 'designer.visibleContext', {
                count: graphInstances.length,
                total: stats.entities,
              })
            }}</span>
          </div>
          <svg
            class="workspace-svg"
            :viewBox="`0 0 ${size.width} ${size.height}`"
            :aria-label="t(isGraph ? 'graph.diagram' : 'designer.diagram')"
          >
            <defs>
              <marker
                id="workbench-arrow"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 0 L 10 5 L 0 10 z" class="edge-arrow" />
              </marker>
            </defs>
            <g :transform="transform" data-camera>
              <template v-if="!isGraph">
                <g
                  v-for="edge in edges"
                  :key="edge.id"
                  class="ontology-edge"
                  data-edge
                  :aria-label="locale === 'en-US' ? edge.en : edge.label"
                >
                  <path :d="edge.path" marker-end="url(#workbench-arrow)" />
                  <rect
                    :x="edge.x - (locale === 'en-US' ? 65 : 49)"
                    :y="edge.y - 13"
                    :width="locale === 'en-US' ? 130 : 98"
                    height="26"
                    rx="4"
                  />
                  <text :x="edge.x" :y="edge.y + 4" text-anchor="middle">
                    {{ locale === 'en-US' ? edge.en : edge.label }}
                  </text>
                </g>
                <g
                  v-for="node in nodes"
                  :key="node.asset.id"
                  class="ontology-node"
                  :class="{ selected: selectedId === node.asset.id }"
                  :transform="`translate(${node.point[0]},${node.point[1]})`"
                  role="button"
                  tabindex="0"
                  :aria-label="
                    t('designer.selectObject', { name: localized(node.asset.label, locale) })
                  "
                  :aria-pressed="selectedId === node.asset.id"
                  data-node
                  @click="selectAsset(node.asset.id)"
                  @keydown.enter.prevent="selectAsset(node.asset.id)"
                  @keydown.space.prevent="selectAsset(node.asset.id)"
                >
                  <title>{{ localized(node.asset.label, locale) }} · {{ node.asset.iri }}</title>
                  <rect width="212" height="112" rx="7" />
                  <rect class="node-glyph-bg" x="15" y="16" width="25" height="25" rx="5" />
                  <path
                    class="node-glyph-path"
                    d="M22 25l6-3 6 3-6 3-6-3Zm0 4 6 3 6-3m-12 4 6 3 6-3"
                  />
                  <text x="49" y="33" class="node-title">
                    {{ localized(node.asset.label, locale) }}
                  </text>
                  <text x="16" y="62" class="node-machine">{{ node.asset.name }}</text>
                  <line x1="16" y1="76" x2="196" y2="76" class="node-divider" />
                  <text x="16" y="97" class="node-footer">
                    {{ t('designer.nodeProperties', { count: node.asset.props.length }) }}
                  </text>
                  <text x="196" y="97" text-anchor="end" class="node-version">
                    {{ t('designer.nodeRevision', { revision: node.asset.revision }) }}
                  </text>
                  <circle cx="0" cy="56" r="3.5" class="node-port" />
                  <circle cx="212" cy="56" r="3.5" class="node-port" />
                </g>
              </template>
              <template v-else>
                <g
                  v-for="edge in factEdges"
                  :key="edge.id"
                  class="fact-edge"
                  :class="{
                    selected: selectedFact === edge.id,
                    'multiple-fact': [701, 702].includes(edge.id),
                  }"
                  role="button"
                  tabindex="0"
                  data-edge
                  :aria-label="t('graph.selectFact', { id: edge.id })"
                  @click="selectEvidence(edge.id)"
                  @keydown.enter.prevent="selectEvidence(edge.id)"
                >
                  <path :d="edge.path" class="fact-hit" />
                  <path :d="edge.path" class="fact-line" marker-end="url(#workbench-arrow)" />
                  <rect :x="edge.x - 67" :y="edge.y - 13" width="134" height="26" rx="4" />
                  <text :x="edge.x" :y="edge.y + 4" text-anchor="middle">
                    {{ locale === 'en-US' ? edge.en : edge.label }}
                  </text>
                </g>
                <g
                  v-for="item in graphInstances"
                  :key="item.id"
                  :transform="`translate(${item.x},${item.y})`"
                  class="instance-node"
                  :class="{
                    selected: selectedInstance === item.id && !selectedFact,
                    'person-node': item.type === 'Employee',
                  }"
                  role="button"
                  tabindex="0"
                  data-node
                  :aria-label="t('graph.selectInstance', { name: instanceLabel(item) })"
                  :aria-pressed="selectedInstance === item.id && !selectedFact"
                  @click="selectInstance(item.id)"
                  @keydown.enter.prevent="selectInstance(item.id)"
                >
                  <title>{{ instanceLabel(item) }}</title>
                  <circle r="36" />
                  <path
                    v-if="item.type === 'Employee'"
                    d="M0 0a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm-15 16v-3C-15 4 15 4 15 13v3Z"
                  />
                  <path v-else d="M-11-6 0-12 11-6 0 0l-11-6Zm0 0v15L0 15 11 9V-6M0 0v15" />
                  <text text-anchor="middle" y="59" class="instance-title">
                    <tspan
                      v-for="(line, index) in nameLines(instanceLabel(item))"
                      :key="index"
                      x="0"
                      :dy="index === 0 ? 0 : 18"
                    >
                      {{ line }}
                    </tspan>
                  </text>
                </g>
              </template>
            </g>
          </svg>
          <div class="canvas-tools">
            <button class="icon-button" :aria-label="t('designer.zoomOut')" @click="zoom(1 / 1.18)">
              <Icon name="minus" :size="17" /></button
            ><span class="zoom-value mono">{{
              t('designer.zoomPercent', { value: Math.round(camera.scale * 100) })
            }}</span
            ><button class="icon-button" :aria-label="t('designer.zoomIn')" @click="zoom(1.18)">
              <Icon name="plus" :size="17" /></button
            ><span class="tool-divider"></span
            ><button class="text-button" @click="fit">
              <Icon name="expand" :size="15" />{{ t('designer.fit') }}</button
            ><span class="tool-divider"></span
            ><button class="text-button" :aria-pressed="inspectorOpen" @click="toggleInspector">
              <Icon name="panel" :size="15" />{{ t('designer.inspector') }}
            </button>
          </div>
        </template>
      </div>

      <aside
        v-if="inspectorOpen && !focusMode"
        class="designer-inspector"
        :aria-label="t('designer.inspector')"
      >
        <div class="inspector-kicker">
          <span
            ><Icon
              :name="isGraph ? (selectedFact ? 'link' : 'account') : 'ontology'"
              :size="15"
            />{{
              t(
                isGraph
                  ? selectedFact
                    ? 'graph.fact'
                    : 'graph.instance'
                  : 'designer.selectedObject',
              )
            }}</span
          ><button
            class="icon-button"
            :aria-label="t('designer.closeInspector')"
            @click="inspectorOpen = false"
          >
            <Icon name="close" :size="16" />
          </button>
        </div>
        <header class="object-identity">
          <h2>{{ selectedTitle }}</h2>
          <span class="machine-name mono">{{ selectedMachine }}</span>
          <div class="object-status">
            <Badge :code="isGraph ? 'READ_ONLY' : selected.status" /><span class="mono">{{
              isGraph
                ? t('graph.resultContext', { id: stats.graph })
                : selected.revision
                  ? t('designer.nodeRevision', { revision: selected.revision })
                  : t('asset.noPublishedVersion')
            }}</span>
          </div>
        </header>
        <div class="inspector-tabs" role="tablist" :aria-label="t('designer.inspectorTabs')">
          <button
            v-for="tab in isGraph
              ? ['properties', 'relations', 'evidence']
              : ['properties', 'relations', 'validation']"
            :key="tab"
            role="tab"
            :aria-selected="inspectorTab === tab"
            :class="{ active: inspectorTab === tab }"
            @click="inspectorTab = tab"
          >
            {{ t(`designer.${tab}`) }}
          </button>
        </div>
        <div class="inspector-scroll">
          <template v-if="!isGraph && inspectorTab === 'properties'"
            ><div class="frozen-note">
              <Icon name="link" :size="15" /><span>{{
                referenceAssets.some((asset) => asset.id === selected.id)
                  ? t('designer.referenceHint', { revision: selected.revision })
                  : t('designer.libraryObjectHint')
              }}</span>
            </div>
            <section class="inspector-section">
              <div class="section-title-line">
                <h3>{{ t('asset.properties') }}</h3>
                <span class="tiny-count">{{ selected.props.length }}</span>
              </div>
              <div v-for="field in selected.props" :key="field.name" class="designer-property">
                <div>
                  <strong>{{ localized(field.label, locale) }}</strong
                  ><span class="type-label mono">{{ field.datatype }}</span>
                </div>
                <code>{{ field.name }}</code
                ><span class="property-constraint">{{
                  t(field.required ? 'asset.required' : 'asset.optional')
                }}</span>
              </div>
            </section>
            <section class="inspector-section">
              <h3>{{ t('asset.identifier') }}</h3>
              <code class="inspector-iri">{{ selected.iri }}</code>
              <dl class="object-facts">
                <div>
                  <dt>{{ t('asset.domain') }}</dt>
                  <dd>{{ t(`domain.${selected.domain}`) }}</dd>
                </div>
              </dl>
            </section>
            <div class="object-validation">
              <Icon name="clock" :size="17" />
              <div>
                <strong>{{ t('validation.NOT_RUN') }}</strong>
                <p>{{ t('designer.noValidation') }}</p>
              </div>
            </div></template
          >
          <template v-else-if="!isGraph && inspectorTab === 'validation'"
            ><section class="inspector-section">
              <h3>{{ t('designer.assetValidation') }}</h3>
              <p class="inspector-note">{{ t('designer.noValidation') }}</p>
              <div class="validation-four">
                <div v-for="code in ['PASS', 'VIOLATION', 'NA', 'NOT_RUN']" :key="code">
                  <Badge :code="code" :dot="false" /><strong>{{ t('common.unknown') }}</strong>
                </div>
              </div>
              <button
                class="button"
                :disabled="!canWrite || frozen !== 'WORKING'"
                @click="$emit('notify', t('designer.validationBoundary'))"
              >
                {{ t('designer.validate') }}
              </button>
            </section></template
          >
          <template v-else-if="isGraph && inspectorTab === 'evidence'"
            ><section class="inspector-section evidence-section">
              <div class="section-title-line">
                <h3>{{ t('graph.sourceEvidence') }}</h3>
                <Badge code="FROZEN" :dot="false" />
              </div>
              <div class="evidence-triple">
                <span>{{ evidenceSubject }}</span
                ><strong>{{ evidenceLabel }}</strong
                ><span>{{ evidenceObject }}</span>
              </div>
              <dl class="evidence-fields">
                <div>
                  <dt>{{ t('graph.connection') }}</dt>
                  <dd>{{ t('graph.connectionValue') }}</dd>
                </div>
                <div>
                  <dt>{{ t('graph.table') }}</dt>
                  <dd class="mono">{{ evidence.table }}</dd>
                </div>
                <div>
                  <dt>{{ t('graph.rowKey') }}</dt>
                  <dd class="mono">{{ evidenceId }}</dd>
                </div>
                <div>
                  <dt>{{ t('graph.column') }}</dt>
                  <dd class="mono">{{ evidence.columns }}</dd>
                </div>
                <div>
                  <dt>{{ t('graph.run') }}</dt>
                  <dd class="mono">
                    {{ t('graph.runId', { id: dataMode === 'REFERENCE' ? 1 : 12 }) }}
                  </dd>
                </div>
                <div>
                  <dt>{{ t('graph.ontologyRevision') }}</dt>
                  <dd class="mono">
                    {{ t('designer.nodeRevision', { revision: dataMode === 'REFERENCE' ? 1 : 3 }) }}
                  </dd>
                </div>
                <div>
                  <dt>{{ t('graph.mappingRevision') }}</dt>
                  <dd class="mono">
                    {{ t('designer.nodeRevision', { revision: dataMode === 'REFERENCE' ? 1 : 6 }) }}
                  </dd>
                </div>
              </dl>
              <h3 class="evidence-row-title">
                {{ t(evidenceSiblings.length > 1 ? 'graph.sameEndpoints' : 'graph.sourceRecord') }}
              </h3>
              <button
                v-for="id in evidenceSiblings"
                :key="id"
                class="source-evidence-record"
                :class="{ selected: evidenceId === id }"
                @click="selectEvidence(id)"
              >
                <span class="mono">{{ `#${id}` }}</span
                ><span
                  >{{
                    t(
                      id === 701
                        ? 'graph.deliveryRole'
                        : id === 702
                          ? 'graph.architectRole'
                          : 'graph.sourceRecord',
                    )
                  }}<small>{{
                    [701, 702].includes(id)
                      ? t(id === 701 ? 'graph.firstStage' : 'graph.secondStage')
                      : evidence.table
                  }}</small></span
                ><Icon name="chevron" :size="15" />
              </button>
              <p class="evidence-disclosure">{{ t('graph.demoEvidence') }}</p>
            </section></template
          >
          <template v-else-if="isGraph && inspectorTab === 'properties'"
            ><div class="frozen-note">
              <Icon name="link" :size="15" /><span>{{
                t('graph.frozenContext', { revision: dataMode === 'REFERENCE' ? 1 : 3 })
              }}</span>
            </div>
            <section class="inspector-section">
              <h3>{{ t(selectedFact ? 'graph.factProperties' : 'graph.instanceProperties') }}</h3>
              <div v-for="field in instanceProperties" :key="field.name" class="instance-property">
                <span class="mono">{{ field.name }}</span
                ><strong>{{ field.value }}</strong>
              </div>
            </section>
            <section class="inspector-section">
              <h3>{{ t('asset.identifier') }}</h3>
              <code class="inspector-iri">{{
                `https://example.org/enterprise/${selectedMachine}`
              }}</code>
            </section>
            <div class="object-validation">
              <Icon name="link" :size="17" />
              <div>
                <strong>{{ t('graph.traceable') }}</strong>
                <p>{{ t('graph.traceHint') }}</p>
              </div>
            </div></template
          >
          <template v-else
            ><section class="inspector-section">
              <h3>{{ t('designer.relatedObjects') }}</h3>
              <div v-for="relation in relatedRelations" :key="relation.id" class="related-object">
                <Icon name="link" :size="16" /><span>{{
                  locale === 'en-US' ? relation.en : relation.label
                }}</span
                ><Icon name="arrow" :size="15" />
              </div>
              <p class="inspector-note">
                {{ t(isGraph ? 'graph.multipleFactHint' : 'designer.relationHint') }}
              </p>
            </section></template
          >
        </div>
        <footer class="inspector-actions">
          <button
            class="button button-primary"
            @click="isGraph ? (inspectorTab = 'evidence') : $emit('navigate', 'assets')"
          >
            <Icon :name="isGraph ? 'link' : 'external'" :size="16" />{{
              t(isGraph ? 'graph.openEvidence' : 'designer.assetDetail')
            }}</button
          ><button
            v-if="!isGraph"
            class="button button-quiet danger-text"
            :disabled="
              !canWrite ||
              frozen !== 'WORKING' ||
              !referenceAssets.some((node) => node.id === selected.id)
            "
            @click="$emit('notify', t('designer.removeBoundary'))"
          >
            {{ t('designer.remove') }}
          </button>
        </footer>
      </aside>
    </div>
    <footer class="workspace-status">
      <span
        ><span class="status-dot"></span
        >{{
          t(isGraph ? 'graph.statusSummary' : 'designer.statusSummary', {
            count: graphInstances.length,
            total: stats.entities,
          })
        }}</span
      ><span>{{ t('designer.gestureHint') }}</span>
    </footer>
  </section>
</template>
