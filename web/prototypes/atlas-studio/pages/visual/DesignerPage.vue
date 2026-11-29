<script setup lang="ts">
import {
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  LockKeyhole,
  Plus,
  Save,
  Sparkles,
} from '@lucide/vue'
import { computed, nextTick, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'

import { Button } from '@/components/ui/primitives/button'
import { Input } from '@/components/ui/primitives/input'
import { Switch } from '@/components/ui/primitives/switch'

import Modal from '../../components/Modal.vue'
import PageHeader from '../../components/PageHeader.vue'
import StateSurface from '../../components/StateSurface.vue'
import StatusBadge from '../../components/StatusBadge.vue'
import { demo, notify, requestLeave, SAMPLE, useDraft } from '../../state'
import DesignerCanvas from './DesignerCanvas.vue'
import {
  canonicalRelations,
  checks,
  cloneOntology,
  frozenOntologies,
  ontologyIdFromQuery,
  ontologyModels,
  runChecks,
  saveOntology,
  typeLabel,
  validationFor,
} from './model'

const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()
const ontologyId = computed(() => ontologyIdFromQuery(route.query))
const supported = computed(() => Boolean(ontologyModels[ontologyId.value]))
const ontologyTitle = computed(() =>
  t(
    ontologyId.value === 'onto-project'
      ? 'p.visual.names.projectOntology'
      : 'p.visual.names.enterprise',
  ),
)
const model = ref(cloneOntology(ontologyId.value))
const baseline = ref(JSON.stringify(model.value))
const dirty = computed(() => !frozen.value && JSON.stringify(model.value) !== baseline.value)
const frozen = ref(
  route.query.version === frozenOntologies[ontologyId.value]?.version ||
    route.query.frozen === 'true',
)
const editable = computed(() => supported.value && demo.role === 'admin' && !frozen.value)
const canvas = ref<InstanceType<typeof DesignerCanvas> | null>(null)
const showResources = ref(true)
const showInspector = ref(true)
const mobilePane = ref('canvas')
const resourceSearch = ref('')
const selected = ref<number | null>(1)
const selectedLink = ref<number | null>(route.query.focus ? 1 : null)
const error = ref('')
const showAI = ref(false)
const aiAccepted = ref(false)
const checked = ref(false)
const showConnect = ref(false)
const connection = ref({ source: 1, target: 2, relation: 'memberOf' })
const node = computed(() => model.value.nodes.find((entry) => entry.id === selected.value))
const link = computed(() => model.value.links.find((entry) => entry.id === selectedLink.value))
const properties = computed(
  () =>
    (frozen.value ? model.value.resourceSnapshots : demo.assets).find(
      (asset) => asset.name === node.value?.type,
    )?.properties ?? [],
)
const resources = computed(() =>
  demo.assets.filter((asset) =>
    `${asset.name} ${typeLabel(asset.name, locale.value)}`
      .toLowerCase()
      .includes(resourceSearch.value.toLowerCase()),
  ),
)
const report = computed(() => checks(model.value))
const violations = computed(() => report.value.filter((item) => item.status === 'VIOLATION'))
function discard() {
  model.value = cloneOntology(ontologyId.value)
  baseline.value = JSON.stringify(model.value)
  error.value = ''
}
function save() {
  if (!editable.value) return false
  if (demo.scenario === 'error') {
    error.value = t('p.visual.designer.saveFailed')
    return false
  }
  if (!model.value.nodes.length) {
    error.value = t('p.visual.designer.needNode')
    return false
  }
  if (!saveOntology(model.value)) return false
  baseline.value = JSON.stringify(model.value)
  error.value = ''
  notify(t('p.visual.designer.saved'))
  return true
}
useDraft(dirty, save, discard)
async function versionChange(event: Event) {
  const wanted = (event.target as HTMLSelectElement).value
  if (dirty.value && !(await requestLeave())) {
    ;(event.target as HTMLSelectElement).value = frozen.value ? 'published' : 'draft'
    return
  }
  frozen.value = wanted === 'published'
  model.value = frozen.value
    ? cloneOntology(ontologyId.value, true)
    : cloneOntology(ontologyId.value)
  baseline.value = JSON.stringify(model.value)
  checked.value = false
  await nextTick()
  canvas.value?.defaultView()
}
function add(type: string) {
  if (!editable.value) return
  const next = Math.max(0, ...model.value.nodes.map((entry) => entry.id)) + 1
  model.value.nodes.push({
    id: next,
    type,
    x: 90 + (next % 3) * 280,
    y: 600 + Math.floor(next / 3) * 200,
  })
  selected.value = next
  selectedLink.value = null
  showInspector.value = true
  mobilePane.value = 'properties'
  void nextTick(() => canvas.value?.defaultView())
}
function selectNode(id: number) {
  selected.value = id
  selectedLink.value = null
  showInspector.value = true
  mobilePane.value = 'properties'
}
function selectEdge(id: number) {
  selectedLink.value = id
  selected.value = null
  showInspector.value = true
  mobilePane.value = 'properties'
}
function validate() {
  runChecks(demo.scenario === 'error', ontologyId.value)
  checked.value = true
  if (validationFor(ontologyId.value).failed) {
    error.value = t('p.visual.validation.failed')
    return
  }
  error.value = ''
  notify(t('p.visual.designer.checked', { count: violations.value.length }), 'info')
}
function connect() {
  if (!editable.value) return
  if (
    !model.value.nodes.some((entry) => entry.id === connection.value.source) ||
    !model.value.nodes.some((entry) => entry.id === connection.value.target)
  )
    return
  const id = Math.max(0, ...model.value.links.map((entry) => entry.id)) + 1
  model.value.links.push({ ...connection.value, id, zh: '', en: '', min: 0 })
  showConnect.value = false
  selectEdge(id)
}
function acceptAI() {
  if (!editable.value) return
  const member = model.value.links.find((entry) => entry.relation === 'memberOf')
  if (member) member.min = 1
  model.value.required['Employee.department_id'] = true
  aiAccepted.value = true
  showAI.value = false
  selectedLink.value = member?.id ?? null
  selected.value = null
  notify(t('p.visual.designer.aiApplied'), 'info')
}
watch(
  () => route.query.focus,
  (value) => {
    if (value) {
      if (value === 'memberOf')
        selectEdge(model.value.links.find((link) => link.relation === 'memberOf')?.id ?? 1)
      else selectNode(model.value.nodes.find((node) => node.type === value)?.id ?? 1)
      checked.value = true
    }
  },
)
watch(
  model,
  () => {
    if (!frozen.value) {
      validationFor(ontologyId.value).ran = false
      checked.value = false
    }
  },
  { deep: true },
)
if (frozen.value) model.value = cloneOntology(ontologyId.value, true)
watch([ontologyId, () => route.query.version], () => {
  frozen.value =
    route.query.version === frozenOntologies[ontologyId.value]?.version ||
    route.query.frozen === 'true'
  model.value = cloneOntology(ontologyId.value, frozen.value)
  baseline.value = JSON.stringify(model.value)
  selected.value = model.value.nodes[0]?.id ?? null
  selectedLink.value = null
  checked.value = false
  aiAccepted.value = false
  error.value = ''
  void nextTick(() => canvas.value?.fit())
})
</script>

<template>
  <div class="page designer-page">
    <PageHeader
      :title="t('p.visual.designer.title')"
      :description="t('p.visual.designer.description')"
      back="/ontology/ontologies"
      :eyebrow="t('p.visual.designer.eyebrow')"
    >
      <Button
        variant="outline"
        :disabled="!editable || !model.links.some((link) => link.relation === 'memberOf')"
        @click="showAI = true"
        ><Sparkles />{{ t('p.visual.designer.ai') }}</Button
      >
      <Button variant="outline" :disabled="!supported" @click="validate"
        ><CheckCheck />{{ t('p.visual.designer.validate') }}</Button
      >
      <Button :disabled="!editable || !dirty" @click="save"
        ><Save />{{ t('p.visual.designer.save') }}</Button
      >
    </PageHeader>
    <div class="toolbar version-bar">
      <strong>{{ supported ? ontologyTitle : ontologyId }}</strong
      ><span class="mono">{{ ontologyId }}</span>
      <select
        :value="frozen ? 'published' : 'draft'"
        :aria-label="t('p.visual.designer.version')"
        :disabled="!supported"
        @change="versionChange"
      >
        <option value="draft">
          {{
            t('p.visual.designer.draftVersion', { version: ontologyModels[ontologyId]?.version })
          }}
        </option>
        <option value="published">
          {{
            t('p.visual.designer.frozenVersion', { version: frozenOntologies[ontologyId]?.version })
          }}
        </option>
      </select>
      <StatusBadge :status="frozen ? 'PUBLISHED' : 'DRAFT'" /><span v-if="dirty" class="unsaved">{{
        t('p.visual.designer.unsaved')
      }}</span>
      <span class="spacer" /><Button
        variant="ghost"
        size="sm"
        :aria-expanded="showResources"
        @click="showResources = !showResources"
        ><ChevronLeft />{{ t('p.visual.designer.resources') }}</Button
      ><Button
        variant="ghost"
        size="sm"
        :aria-expanded="showInspector"
        @click="showInspector = !showInspector"
        >{{ t('p.visual.designer.properties') }}<ChevronRight
      /></Button>
    </div>
    <div v-if="frozen" class="callout warning">
      <LockKeyhole :size="16" />{{ t('p.visual.designer.frozenHint', { version: model.version }) }}
    </div>
    <div v-if="demo.role === 'viewer'" class="callout warning">
      {{ t('p.visual.common.viewer') }}
    </div>
    <div v-if="!supported" class="callout warning">
      {{ t('p.visual.designer.unknownOntology', { id: ontologyId }) }}
    </div>
    <div class="callout" data-testid="resource-contract">
      {{ t(frozen ? 'p.visual.designer.snapshotContract' : 'p.visual.designer.liveContract') }}
    </div>
    <div v-if="error" role="alert" class="callout danger">{{ error }}</div>
    <StateSurface>
      <div class="mobile-tabs tabs">
        <button
          v-for="pane in ['resources', 'canvas', 'properties']"
          :key="pane"
          class="tab"
          :class="{ active: mobilePane === pane }"
          @click="mobilePane = pane"
        >
          {{ t(`p.visual.designer.${pane}`) }}
        </button>
      </div>
      <div class="workbench panel" :data-pane="mobilePane">
        <aside v-if="showResources || mobilePane === 'resources'" class="resource-pane">
          <h2 class="section-title">{{ t('p.visual.designer.resources') }}</h2>
          <p class="muted">{{ t('p.visual.designer.resourcesHint') }}</p>
          <Input
            v-model="resourceSearch"
            :placeholder="t('p.visual.designer.searchResources')"
            :aria-label="t('p.visual.designer.searchResources')"
          />
          <button
            v-for="asset in resources"
            :key="asset.id"
            class="resource-item"
            :disabled="!editable"
            @click="add(asset.name)"
          >
            <span class="icon-box"><Plus :size="16" /></span
            ><span
              ><strong>{{ typeLabel(asset.name, locale) }}</strong
              ><small class="mono">{{ asset.name }}</small></span
            ><span class="muted">{{
              t('p.visual.designer.propertyCount', { count: asset.properties.length })
            }}</span>
          </button>
          <p v-if="!resources.length" class="muted">{{ t('p.visual.common.noResults') }}</p>
          <div class="resource-note callout">
            {{ t('p.visual.designer.referencedVersion', { version: SAMPLE.ontologyVersion }) }}
          </div>
        </aside>
        <main class="canvas-pane">
          <div class="canvas-heading">
            <span>{{ t('p.visual.designer.canvas') }}</span
            ><span class="muted">{{
              t('p.visual.designer.graphCount', {
                nodes: model.nodes.length,
                edges: model.links.length,
              })
            }}</span
            ><Button
              variant="ghost"
              size="sm"
              :disabled="!editable || model.nodes.length < 2"
              @click="showConnect = true"
              ><Plus />{{ t('p.visual.designer.addRelation') }}</Button
            >
          </div>
          <DesignerCanvas
            ref="canvas"
            :model="model"
            :selected="selected"
            :selected-link="selectedLink"
            :readonly="!editable"
            :frozen="frozen"
            @select="selectNode"
            @select-link="selectEdge"
            @move="
              (id, point) => {
                const target = model.nodes.find((n) => n.id === id)
                if (target && editable) Object.assign(target, point)
              }
            "
          />
        </main>
        <aside v-if="showInspector || mobilePane === 'properties'" class="property-pane">
          <h2 class="section-title">{{ t('p.visual.designer.properties') }}</h2>
          <template v-if="link"
            ><StatusBadge :status="frozen ? 'PUBLISHED' : 'DRAFT'" />
            <h3>{{ t(`p.visual.relations.${link.relation}`) }}</h3>
            <p class="mono muted">
              {{ model.nodes.find((n) => n.id === link?.source)?.type }}
              {{ t('p.visual.common.arrow') }}
              {{ model.nodes.find((n) => n.id === link?.target)?.type }}
            </p>
            <Button
              v-if="canonicalRelations[link.relation]"
              variant="link"
              @click="
                router.push(`/ontology/relation-types/${canonicalRelations[link?.relation || '']}`)
              "
              >{{ t('p.visual.graph.relationSource') }}</Button
            >
            <label class="field" for="relation-zh"
              >{{ t('p.visual.designer.zhName')
              }}<Input
                id="relation-zh"
                v-model="link.zh"
                :placeholder="t(`p.visual.relations.${link.relation}`)"
                :disabled="!editable"
            /></label>
            <label class="field" for="relation-en"
              >{{ t('p.visual.designer.enName')
              }}<Input
                id="relation-en"
                v-model="link.en"
                :placeholder="link.relation"
                :disabled="!editable"
            /></label>
            <label class="field" for="relation-min"
              >{{ t('p.visual.designer.minCount')
              }}<select id="relation-min" v-model.number="link.min" :disabled="!editable">
                <option :value="0">{{ t('p.visual.designer.optional') }}</option>
                <option :value="1">{{ t('p.visual.designer.atLeastOne') }}</option></select
              ><small class="muted">{{ t('p.visual.designer.minHint') }}</small></label
            >
          </template>
          <template v-else-if="node"
            ><h3>{{ typeLabel(node.type, locale) }}</h3>
            <p class="mono muted">{{ node.type }}</p>
            <p class="muted">{{ t('p.visual.designer.nodeHint') }}</p>
            <div v-for="property in properties" :key="property.id" class="property-row">
              <div>
                <strong class="mono">{{ property.name }}</strong
                ><small>{{ property.type }}</small>
              </div>
              <Switch
                :model-value="model.required[`${node.type}.${property.name}`] ?? property.required"
                :disabled="!editable"
                :aria-label="t('p.visual.designer.requiredField', { name: property.name })"
                @update:model-value="model.required[`${node?.type}.${property.name}`] = $event"
              />
            </div>
            <Button variant="link" @click="router.push(`/ontology/entity-types/${node.type}`)">{{
              t('p.visual.designer.viewSource')
            }}</Button></template
          >
          <p v-else class="muted">{{ t('p.visual.designer.selectHint') }}</p>
          <div v-if="checked" class="validation-block">
            <h3>{{ t('p.visual.designer.validationResults') }}</h3>
            <button
              v-for="item in report"
              :key="item.id"
              class="check-item"
              @click="item.id === 'A03' ? selectEdge(1) : selectNode(1)"
            >
              <StatusBadge :status="item.status" /><span
                >{{ item.id }} · {{ t(`p.visual.validation.${item.key}`) }}</span
              ></button
            ><Button
              variant="link"
              @click="router.push({ path: '/graph/reports', query: { ontology: ontologyId } })"
              >{{ t('p.visual.designer.fullReport') }}</Button
            >
          </div>
        </aside>
      </div>
    </StateSurface>
    <Modal
      v-model:open="showAI"
      :title="t('p.visual.designer.aiTitle')"
      :description="t('p.visual.designer.aiHint')"
      wide
      ><div class="callout warning">
        <Sparkles :size="18" />{{ t('p.visual.designer.aiUnconfirmed') }}
      </div>
      <div class="ai-proposal">
        <h3>{{ t('p.visual.designer.aiProposal') }}</h3>
        <p>{{ t('p.visual.designer.aiReason') }}</p>
        <code>{{ t('p.visual.designer.aiPath') }}</code>
        <p class="muted">{{ t('p.visual.designer.aiScope') }}</p>
      </div>
      <template #footer
        ><Button variant="outline" @click="showAI = false">{{ t('p.visual.common.cancel') }}</Button
        ><Button :disabled="!editable || aiAccepted" @click="acceptAI">{{
          t('p.visual.designer.acceptAI')
        }}</Button></template
      ></Modal
    >
    <Modal v-model:open="showConnect" :title="t('p.visual.designer.addRelation')" wide
      ><div class="form-grid">
        <label class="field"
          >{{ t('p.visual.designer.source')
          }}<select v-model.number="connection.source">
            <option v-for="entry in model.nodes" :key="entry.id" :value="entry.id">
              {{ typeLabel(entry.type, locale) }} · {{ entry.id }}
            </option>
          </select></label
        ><label class="field"
          >{{ t('p.visual.designer.target')
          }}<select v-model.number="connection.target">
            <option v-for="entry in model.nodes" :key="entry.id" :value="entry.id">
              {{ typeLabel(entry.type, locale) }} · {{ entry.id }}
            </option>
          </select></label
        ><label class="field"
          >{{ t('p.visual.designer.relation')
          }}<select v-model="connection.relation">
            <option
              v-for="name in ['memberOf', 'participates', 'belongsTo', 'supplies', 'describes']"
              :key="name"
              :value="name"
            >
              {{ t(`p.visual.relations.${name}`) }}
            </option>
          </select></label
        >
      </div>
      <template #footer
        ><Button variant="outline" @click="showConnect = false">{{
          t('p.visual.common.cancel')
        }}</Button
        ><Button :disabled="!editable" @click="connect">{{
          t('p.visual.designer.connect')
        }}</Button></template
      ></Modal
    >
  </div>
</template>

<style scoped>
.designer-page {
  max-width: none;
}
.version-bar {
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 12px;
}
.spacer {
  flex: 1;
}
.unsaved {
  font-size: 12px;
  color: var(--status-violation);
}
.workbench {
  display: flex;
  padding: 0;
  min-height: 660px;
  height: max(660px, calc(100dvh - 310px));
  overflow: hidden;
}
.resource-pane,
.property-pane {
  flex: 0 0 auto;
  width: 224px;
  padding: 18px;
  background: var(--surface-panel);
  overflow: auto;
  min-width: 210px;
  max-width: 360px;
  resize: horizontal;
}
.resource-pane {
  border-right: 1px solid var(--border-default);
}
.property-pane {
  width: 282px;
  border-left: 1px solid var(--border-default);
}
.canvas-pane {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}
.canvas-pane :deep(.designer-canvas) {
  flex: 1;
}
.canvas-heading {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  border-bottom: 1px solid var(--border-default);
  font-size: 12px;
}
.canvas-heading > .muted {
  flex: 1;
}
.resource-item {
  display: flex;
  width: 100%;
  gap: 10px;
  align-items: center;
  text-align: left;
  padding: 12px 0;
  border: 0;
  border-bottom: 1px solid var(--border-default);
  color: var(--foreground-primary);
  background: transparent;
  cursor: pointer;
}
.resource-item:hover {
  color: var(--action-primary);
}
.resource-item:disabled {
  cursor: default;
}
.resource-item strong,
.resource-item small {
  display: block;
}
.resource-item small,
.resource-item > .muted {
  font-size: 12px;
}
.resource-item > .muted {
  margin-left: auto;
}
.resource-note {
  margin-top: 18px;
  font-size: 12px;
}
.property-row {
  padding: 12px 0;
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-bottom: 1px solid var(--border-default);
  gap: 8px;
  font-size: 12px;
}
.property-row small {
  display: block;
  color: var(--foreground-muted);
}
.validation-block {
  margin-top: 24px;
  padding-top: 16px;
  border-top: 1px solid var(--border-default);
}
.check-item {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  width: 100%;
  padding: 10px 0;
  background: transparent;
  border: 0;
  color: var(--foreground-primary);
  text-align: left;
  cursor: pointer;
  font-size: 12px;
}
.ai-proposal {
  padding: 20px 0;
}
.mobile-tabs {
  display: none;
}
select {
  color: var(--foreground-primary);
  background: var(--surface-panel);
  border: 1px solid var(--border-default);
  border-radius: 6px;
  padding: 8px;
  max-width: 100%;
}
@media (max-width: 1280px) {
  .resource-pane {
    width: 218px;
    min-width: 200px;
  }
  .property-pane {
    width: 270px;
    min-width: 250px;
  }
}
@media (max-width: 1100px) {
  .mobile-tabs {
    display: flex;
  }
  .workbench[data-pane='canvas'] > aside,
  .workbench[data-pane='resources'] > .canvas-pane,
  .workbench[data-pane='resources'] > .property-pane,
  .workbench[data-pane='properties'] > .canvas-pane,
  .workbench[data-pane='properties'] > .resource-pane {
    display: none;
  }
  .workbench[data-pane='resources'] > .resource-pane,
  .workbench[data-pane='properties'] > .property-pane {
    width: 100%;
    max-width: none;
    resize: none;
    border: 0;
  }
  .workbench {
    min-height: 600px;
  }
  .version-bar > .mono {
    display: none;
  }
}
@media (max-width: 700px) {
  .workbench {
    min-height: 420px;
    height: 420px;
  }
}
</style>
