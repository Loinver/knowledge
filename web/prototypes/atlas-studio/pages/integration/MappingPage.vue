<script setup lang="ts">
import './integration.css'

import {
  ArrowRight,
  CheckCheck,
  CircleAlert,
  Columns3,
  FileCheck2,
  GitBranch,
  LockKeyhole,
  Save,
  SlidersHorizontal,
  WandSparkles,
} from '@lucide/vue'
import { computed, nextTick, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'

import { Button } from '@/components/ui/primitives/button'
import { Input } from '@/components/ui/primitives/input'

import Modal from '../../components/Modal.vue'
import PageHeader from '../../components/PageHeader.vue'
import StateSurface from '../../components/StateSurface.vue'
import StatusBadge from '../../components/StatusBadge.vue'
import { demo, notify, SAMPLE, useDraft } from '../../state'
import {
  catalogTables,
  clone,
  type FieldMap,
  integrationState,
  latestRevision,
  type MappingDraft,
  type MappingIssue,
  ontologyTargetFields,
  publishMapping,
  targetProperties,
  validateMapping,
} from './integrationState'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const form = reactive<MappingDraft>(clone(integrationState.mapping))
const dirty = ref(false)
const checked = ref(false)
const issues = ref<MappingIssue[]>([])
const selected = ref('employee_id')
const error = ref('')
const frozenOpen = ref(false)
const publishOpen = ref(false)
const historical = computed(() => !!route.query.version)
const displayedRevision = computed(() =>
  route.query.version
    ? integrationState.revisions.find((item) => item.version === String(route.query.version))
    : latestRevision.value,
)
const revision = computed(() => displayedRevision.value ?? latestRevision.value)
const mappingTargets = computed(() =>
  historical.value
    ? revision.value.targetFields.map((item) => ({ ...item, id: item.name }))
    : targetProperties.value,
)
const isAdmin = computed(
  () => demo.role === 'admin' && demo.scenario !== 'forbidden' && !historical.value,
)
const table = computed(() => catalogTables.find((item) => item.name === form.table))
const source = computed(() => integrationState.sources.find((item) => item.id === form.sourceId))
const field = computed(() => form.fields.find((item) => item.source === selected.value))
const complete = computed(() => form.fields.filter((item) => item.target).length)
const validationStatus = computed(() =>
  !checked.value ? 'NOT_RUN' : issues.value.length ? 'VIOLATION' : 'PASS',
)
const contextFound = computed(
  () =>
    !!source.value &&
    !!table.value &&
    (!historical.value || !!displayedRevision.value) &&
    (!route.query.mapping || route.query.mapping === SAMPLE.mappingId),
)
const targetLabel = computed(() => {
  const employee = demo.assets.find((item) => item.name === 'Employee')
  return employee ? t('p.integration.employeeEntity') : ''
})
const mappingName = computed({
  get: () => (form.name === 'employeeMapping' ? t('p.integration.employeeMapping') : form.name),
  set: (value: string) => {
    form.name = value
  },
})
function initialize() {
  if (historical.value && displayedRevision.value) {
    Object.assign(form, {
      ...clone(integrationState.mapping),
      ...clone(displayedRevision.value),
      status: 'DRAFT',
    })
    dirty.value = false
    checked.value = false
    issues.value = []
    return
  }
  if (!historical.value && !dirty.value) Object.assign(form, clone(integrationState.mapping))
  const nextTable = String(route.query.table ?? integrationState.mapping.table)
  form.sourceId = String(route.query.source ?? integrationState.mapping.sourceId)
  if (nextTable !== form.table) {
    form.table = nextTable
    form.fields = (catalogTables.find((item) => item.name === nextTable)?.columns ?? []).map(
      (item): FieldMap => ({
        source: item.name,
        target: '',
        transform: 'NONE',
        nullPolicy: 'SKIP',
        defaultValue: '',
      }),
    )
    selected.value = form.fields[0]?.source ?? ''
  }
}
initialize()
watch(() => [route.query.table, route.query.source, route.query.version], initialize)
function changed() {
  if (!isAdmin.value) return
  dirty.value = true
  checked.value = false
  issues.value = []
  error.value = ''
}
function validate() {
  const currentIssues = validateMapping(
    form.fields,
    historical.value ? revision.value.targetFields : targetProperties.value,
    form.table,
  )
  const frozenIssues = historical.value
    ? []
    : validateMapping(form.fields, ontologyTargetFields, form.table)
  issues.value = [...currentIssues, ...frozenIssues].filter(
    (issue, index, list) =>
      list.findIndex((item) => item.field === issue.field && item.code === issue.code) === index,
  )
  checked.value = true
  return issues.value.length === 0
}
function save(): boolean {
  if (!isAdmin.value || !contextFound.value) return false
  if (!form.name.trim()) {
    error.value = t('p.integration.mappingNameRequired')
    return false
  }
  if (demo.scenario === 'error') {
    error.value = t('p.integration.saveFailed')
    return false
  }
  integrationState.mapping = clone(form)
  dirty.value = false
  error.value = ''
  notify(t('p.integration.mappingSaved'))
  return true
}
function discard() {
  Object.assign(form, clone(integrationState.mapping))
  dirty.value = false
  checked.value = false
  issues.value = []
  error.value = ''
}
useDraft(dirty, save, discard)
function requestPublish() {
  if (!isAdmin.value) return
  if (!validate()) {
    error.value = t('p.integration.fixBeforePublish')
    return
  }
  if (!form.name.trim()) {
    error.value = t('p.integration.mappingNameRequired')
    return
  }
  publishOpen.value = true
}
function publish() {
  const revision = publishMapping(form)
  if (!revision) {
    error.value = t('p.integration.publishFailed')
    publishOpen.value = false
    return
  }
  dirty.value = false
  publishOpen.value = false
  error.value = ''
  notify(t('p.integration.mappingPublished', { version: revision.version }))
}
async function locate(issue: MappingIssue) {
  selected.value =
    form.fields.find((item) => item.source === issue.field)?.source ??
    form.fields.find((item) => !item.target)?.source ??
    form.fields[0]?.source ??
    ''
  await nextTick()
  const input = document.getElementById(`mapping-target-${selected.value}`)
  input?.focus()
  input?.scrollIntoView({ block: 'center', behavior: 'auto' })
}
function hasIssue(name: string) {
  return issues.value.some(
    (issue) =>
      issue.field === name ||
      form.fields.find((item) => item.source === name)?.target === issue.field,
  )
}
function invalidExample() {
  if (!isAdmin.value || form.table !== 'employees') return
  for (const item of form.fields) {
    item.target = item.source
    item.transform = 'NONE'
  }
  form.fields.find((item) => item.source === 'name')!.target = ''
  form.fields.find((item) => item.source === 'email')!.target = 'employee_id'
  form.fields.find((item) => item.source === 'active')!.target = 'hire_date'
  changed()
  validate()
}
function alignFields() {
  if (!isAdmin.value) return
  for (const item of form.fields) {
    item.target = targetProperties.value.some((target) => target.name === item.source)
      ? item.source
      : ''
    item.transform = item.source === 'hire_date' ? 'DATE' : 'NONE'
    item.nullPolicy = targetProperties.value.find((target) => target.name === item.target)?.required
      ? 'REJECT'
      : 'SKIP'
  }
  changed()
}
function transformed(value: unknown) {
  if (value == null)
    return field.value?.nullPolicy === 'DEFAULT'
      ? field.value.defaultValue
      : t('p.integration.nullValue')
  let result =
    typeof value === 'boolean'
      ? t(value ? 'p.integration.trueValue' : 'p.integration.falseValue')
      : String(value)
  if (['personLin', 'personChen', 'personZhou', 'personWu'].includes(result))
    result = t(`p.integration.${result}`)
  if (field.value?.transform === 'TRIM') return result.trim()
  if (field.value?.transform === 'LOWER') return result.toLowerCase()
  if (field.value?.transform === 'DATE')
    return Number.isNaN(Date.parse(result)) ? t('p.integration.invalidDate') : result.slice(0, 10)
  return result
}
function goTasks() {
  router.push({
    name: 'extraction-tasks',
    query: { mapping: SAMPLE.mappingId, version: latestRevision.value.version },
  })
}
function closeFrozenAndGoTasks() {
  frozenOpen.value = false
  goTasks()
}
</script>

<template>
  <div class="page integration-page mapping-page">
    <PageHeader
      :title="t('p.integration.mappingTitle')"
      :description="t('p.integration.mappingDescription')"
      :eyebrow="t('p.integration.mappingExtraction')"
      :back="'/datasources/preview?table=' + form.table + '&source=' + form.sourceId"
    >
      <Button variant="outline" @click="frozenOpen = true"
        ><GitBranch />{{
          t('p.integration.publishedVersion', { version: revision.version })
        }}</Button
      ><Button v-if="isAdmin" variant="outline" @click="save"
        ><Save />{{ t('p.integration.saveDraft') }}</Button
      ><Button v-if="isAdmin" @click="requestPublish"
        ><FileCheck2 />{{ t('p.integration.publishMapping') }}</Button
      >
    </PageHeader>
    <StateSurface>
      <div v-if="!contextFound" class="empty-surface">
        <CircleAlert :size="30" />
        <h2>{{ t('p.integration.mappingContextMissing') }}</h2>
        <Button variant="outline" @click="router.push('/datasources')">{{
          t('p.integration.returnSources')
        }}</Button>
      </div>
      <template v-else>
        <div class="mapping-context">
          <label class="int-label mapping-name"
            ><span>{{ t('p.integration.mappingName') }}</span
            ><Input v-model="mappingName" :disabled="!isAdmin" @update:model-value="changed"
          /></label>
          <div class="context-entry">
            <span class="int-muted">{{ t('p.integration.sourceTable') }}</span
            ><strong class="int-code"
              >{{ source?.name === 'erp' ? t('p.integration.erp') : source?.name
              }}{{ ' / public.' + form.table }}</strong
            >
          </div>
          <ArrowRight :size="18" class="muted context-arrow" />
          <div class="context-entry">
            <span class="int-muted">{{ t('p.integration.targetOntology') }}</span
            ><strong
              >{{ t('p.integration.enterpriseOntology')
              }}<span class="int-code">{{ ' · v' + SAMPLE.ontologyVersion }}</span></strong
            >
          </div>
          <StatusBadge :status="historical ? 'PUBLISHED' : 'DRAFT'" /><span
            v-if="dirty"
            class="int-muted"
            >{{ t('p.integration.unsaved') }}</span
          >
        </div>
        <div v-if="error" class="callout danger" role="alert">{{ error }}</div>
        <div v-if="historical" class="callout warning">
          {{ t('p.integration.historicalMappingHint', { version: revision.version })
          }}<Button
            variant="ghost"
            size="sm"
            @click="router.push({ path: '/extraction', query: { mapping: form.id } })"
            >{{ t('p.integration.editCurrentDraft') }}</Button
          >
        </div>
        <div v-else-if="!isAdmin" class="callout warning">
          {{ t('p.integration.viewerMapping') }}
        </div>
        <div class="mapping-workspace">
          <section class="panel mapping-grid">
            <div class="mapping-grid-heading">
              <div>
                <h2 class="int-title">
                  <Columns3 :size="17" />{{ t('p.integration.fieldMappings') }}
                </h2>
                <p class="int-muted">
                  {{
                    t('p.integration.mappingCompleteness', {
                      count: complete,
                      total: form.fields.length,
                    })
                  }}
                </p>
              </div>
              <Button v-if="isAdmin" variant="ghost" size="sm" @click="alignFields"
                ><WandSparkles />{{ t('p.integration.matchByName') }}</Button
              >
            </div>
            <div class="mapping-column-head">
              <span>{{ t('p.integration.sourceField') }}</span
              ><span /><span>{{ t('p.integration.targetField', { name: targetLabel }) }}</span>
            </div>
            <div
              v-for="item in form.fields"
              :id="'mapping-row-' + item.source"
              :key="item.source"
              class="mapping-line"
              :class="{ selected: item.source === selected, invalid: hasIssue(item.source) }"
            >
              <button
                class="source-field"
                :aria-label="t('p.integration.configureTransform', { field: item.source })"
                :aria-pressed="selected === item.source"
                @click="selected = item.source"
              >
                <span class="int-code" :title="item.source">{{
                  demo.scenario === 'long' && item.source === 'department_id'
                    ? t('p.integration.longFieldName')
                    : item.source
                }}</span
                ><span class="int-muted">{{
                  table?.columns.find((column) => column.name === item.source)?.type
                }}</span>
              </button>
              <div class="mapping-connector">
                <span class="connector-dot" /><span class="connector-line" /><ArrowRight
                  :size="15"
                />
              </div>
              <div class="target-field">
                <select
                  :id="'mapping-target-' + item.source"
                  v-model="item.target"
                  class="int-select"
                  :aria-label="t('p.integration.chooseTargetFor', { field: item.source })"
                  :aria-invalid="hasIssue(item.source)"
                  :disabled="!isAdmin"
                  @change="changed"
                >
                  <option value="">{{ t('p.integration.notMapped') }}</option>
                  <option v-for="target in mappingTargets" :key="target.id" :value="target.name">
                    {{ target.name + (target.required ? ' *' : '') + ' · ' + target.type }}
                  </option></select
                ><button v-if="item.target" class="transform-link" @click="selected = item.source">
                  <SlidersHorizontal :size="12" />{{
                    t(`p.integration.transform.${item.transform}`)
                  }}
                </button>
              </div>
            </div>
            <div class="mapping-grid-footer">
              <span class="int-muted">{{ t('p.integration.requiredMarker') }}</span
              ><Button
                v-if="isAdmin && form.table === 'employees'"
                variant="ghost"
                size="sm"
                @click="invalidExample"
                >{{ t('p.integration.loadInvalidExample') }}</Button
              >
            </div>
          </section>
          <aside class="panel transform-panel">
            <h2 class="int-title">
              <SlidersHorizontal :size="17" />{{ t('p.integration.transformTitle') }}
            </h2>
            <template v-if="field"
              ><div class="selected-field int-code">
                {{ field.source }}<ArrowRight :size="13" />{{
                  field.target || t('p.integration.notMapped')
                }}
              </div>
              <label class="int-label"
                ><span>{{ t('p.integration.transformMethod') }}</span
                ><select
                  v-model="field.transform"
                  class="int-select"
                  :disabled="!isAdmin"
                  @change="changed"
                >
                  <option
                    v-for="value in ['NONE', 'TRIM', 'LOWER', 'DATE', 'BOOLEAN']"
                    :key="value"
                    :value="value"
                  >
                    {{ t(`p.integration.transform.${value}`) }}
                  </option></select
                ><small>{{ t('p.integration.transformHint') }}</small></label
              ><label class="int-label"
                ><span>{{ t('p.integration.nullPolicy') }}</span
                ><select
                  v-model="field.nullPolicy"
                  class="int-select"
                  :disabled="!isAdmin"
                  @change="changed"
                >
                  <option
                    v-for="value in ['REJECT', 'SKIP', 'DEFAULT']"
                    :key="value"
                    :value="value"
                  >
                    {{ t(`p.integration.null.${value}`) }}
                  </option>
                </select></label
              ><label v-if="field.nullPolicy === 'DEFAULT'" class="int-label"
                ><span>{{ t('p.integration.defaultValueRequired') }}</span
                ><Input
                  v-model="field.defaultValue"
                  :disabled="!isAdmin"
                  @update:model-value="changed"
              /></label>
              <div class="transform-preview">
                <h3>{{ t('p.integration.transformPreview') }}</h3>
                <div
                  v-for="(row, index) in table?.rows.slice(0, 3)"
                  :key="index"
                  class="preview-line"
                >
                  <span class="int-code">{{
                    row[field.source] == null
                      ? t('p.integration.nullValue')
                      : transformed(row[field.source])
                  }}</span
                  ><ArrowRight :size="13" /><strong class="int-code">{{
                    transformed(row[field.source])
                  }}</strong>
                </div>
              </div></template
            >
            <p v-else class="int-muted">{{ t('p.integration.selectFieldHint') }}</p>
            <p class="int-note">{{ t('p.integration.draftFreezeHint') }}</p>
          </aside>
        </div>
        <section class="panel validation-panel">
          <div class="int-toolbar">
            <div class="int-action-row">
              <h2 class="int-title">
                <CheckCheck :size="18" />{{ t('p.integration.validationTitle') }}
              </h2>
              <StatusBadge :status="validationStatus" />
            </div>
            <Button variant="outline" @click="validate">{{
              t('p.integration.validateMapping')
            }}</Button>
          </div>
          <div v-if="checked && issues.length" class="validation-list">
            <button
              v-for="(issue, index) in issues"
              :key="index"
              class="validation-issue"
              @click="locate(issue)"
            >
              <CircleAlert :size="15" /><span>{{
                t(`p.integration.issue.${issue.code}`, { field: issue.field })
              }}</span
              ><span class="issue-locate"
                >{{ t('p.integration.locate') }}<ArrowRight :size="13"
              /></span>
            </button>
          </div>
          <p v-else class="int-muted">
            {{
              t(
                checked
                  ? 'p.integration.mappingValidationPassed'
                  : 'p.integration.mappingValidationNotRun',
              )
            }}
          </p>
        </section>
        <div class="int-toolbar mapping-next">
          <span class="int-meta"
            ><LockKeyhole :size="14" />{{
              t('p.integration.frozenReference', { version: SAMPLE.ontologyVersion })
            }}</span
          ><Button variant="outline" @click="goTasks"
            >{{ t('p.integration.viewTasks') }}<ArrowRight
          /></Button>
        </div>
      </template>
    </StateSurface>
    <Modal
      v-model:open="publishOpen"
      :title="t('p.integration.publishConfirmTitle')"
      :description="t('p.integration.publishConfirmDescription')"
      ><div class="integration-page">
        <div class="int-note">
          {{
            t('p.integration.freezeConfirmation', {
              ontology: SAMPLE.ontologyVersion,
              version: revision.version,
            })
          }}
        </div>
      </div>
      <template #footer
        ><Button variant="outline" @click="publishOpen = false">{{
          t('p.integration.keepEditing')
        }}</Button
        ><Button :disabled="!isAdmin" @click="publish">{{
          t('p.integration.confirmPublish')
        }}</Button></template
      ></Modal
    >
    <Modal
      v-model:open="frozenOpen"
      :title="t('p.integration.frozenVersionTitle', { version: revision.version })"
      :description="t('p.integration.frozenVersionDescription')"
      wide
      ><div class="integration-page">
        <div class="callout success">
          {{ t('p.integration.frozenReference', { version: revision.ontologyVersion }) }}
        </div>
        <div class="table-wrap">
          <table class="int-table">
            <thead>
              <tr>
                <th>{{ t('p.integration.sourceField') }}</th>
                <th>{{ t('p.integration.targetProperty') }}</th>
                <th>{{ t('p.integration.transformMethod') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="item in revision.fields" :key="item.source">
                <td class="int-code">{{ item.source }}</td>
                <td class="int-code">{{ item.target }}</td>
                <td>{{ t(`p.integration.transform.${item.transform}`) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
      <template #footer
        ><Button variant="outline" @click="frozenOpen = false">{{
          t('p.integration.close')
        }}</Button
        ><Button @click="closeFrozenAndGoTasks"
          >{{ t('p.integration.viewTasks') }}<ArrowRight /></Button></template
    ></Modal>
  </div>
</template>

<style scoped>
.mapping-context {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 20px;
  padding: 16px 20px;
  border: 1px solid var(--border-default);
  background: var(--surface-panel);
  border-radius: 10px;
  margin-bottom: 20px;
}
.mapping-name {
  width: 220px;
}
.context-entry {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}
.context-entry strong {
  font-size: 13px;
  overflow-wrap: anywhere;
}
.mapping-workspace {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 320px;
  gap: 20px;
  align-items: start;
}
.mapping-grid {
  overflow: hidden;
  padding: 0;
}
.mapping-grid-heading {
  padding: 18px 20px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.mapping-grid-heading p {
  margin: 7px 0 0;
}
.mapping-column-head,
.mapping-line {
  display: grid;
  grid-template-columns: minmax(150px, 1fr) 54px minmax(180px, 1.12fr);
  align-items: center;
  gap: 0;
}
.mapping-column-head {
  padding: 12px 20px;
  background: var(--surface-background);
  border-top: 1px solid var(--border-default);
  color: var(--foreground-muted);
  font-size: 12px;
}
.mapping-line {
  padding: 15px 20px;
  border-top: 1px solid var(--border-default);
  min-height: 82px;
}
.mapping-line.selected {
  background: var(--action-soft);
  box-shadow: inset 3px 0 var(--action-primary);
}
.mapping-line.invalid {
  box-shadow: inset 3px 0 var(--status-violation);
}
.source-field {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 7px;
  background: transparent;
  border: 0;
  color: var(--foreground-primary);
  padding: 4px 10px 4px 0;
  cursor: pointer;
  min-width: 0;
  text-align: left;
}
.source-field .int-code {
  font-size: 13px;
  overflow-wrap: anywhere;
  line-height: 1.5;
}
.mapping-connector {
  display: flex;
  align-items: center;
  color: var(--action-primary);
  padding-right: 8px;
}
.connector-dot {
  border: 1px solid currentColor;
  width: 6px;
  height: 6px;
  border-radius: 50%;
}
.connector-line {
  flex: 1;
  height: 1px;
  background: var(--border-default);
}
.target-field {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 5px;
  min-width: 0;
}
.target-field select {
  font-family: ui-monospace, SFMono-Regular, monospace;
  font-size: 12px;
}
.target-field select[aria-invalid='true'] {
  border-color: var(--status-violation);
}
.transform-link {
  display: flex;
  gap: 5px;
  align-items: center;
  color: var(--foreground-muted);
  border: 0;
  background: transparent;
  font-size: 12px;
  cursor: pointer;
}
.mapping-grid-footer {
  padding: 13px 20px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-top: 1px solid var(--border-default);
  gap: 12px;
}
.transform-panel {
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}
.selected-field {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 7px;
  font-weight: 600;
  padding-bottom: 16px;
  border-bottom: 1px solid var(--border-default);
}
.transform-preview {
  border-top: 1px solid var(--border-default);
  padding-top: 16px;
}
.transform-preview h3 {
  font-size: 13px;
  margin: 0 0 10px;
  font-weight: 500;
}
.preview-line {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 18px minmax(0, 1fr);
  gap: 6px;
  align-items: center;
  padding: 8px 0;
  font-size: 12px;
}
.validation-panel {
  margin-top: 20px;
  padding: 18px 20px;
}
.validation-panel .int-toolbar {
  margin-bottom: 0;
}
.validation-list {
  display: flex;
  flex-direction: column;
  gap: 7px;
  margin-top: 14px;
}
.validation-issue {
  display: flex;
  align-items: center;
  gap: 9px;
  width: 100%;
  padding: 11px 12px;
  border: 1px solid var(--border-default);
  border-radius: 6px;
  background: var(--surface-background);
  color: var(--status-violation);
  font-size: 13px;
  cursor: pointer;
  text-align: left;
}
.issue-locate {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 5px;
  white-space: nowrap;
}
.mapping-next {
  margin-top: 20px;
}
@media (max-width: 1200px) {
  .mapping-workspace {
    grid-template-columns: minmax(0, 1fr) 280px;
    gap: 14px;
  }
}
@media (max-width: 1024px) {
  .mapping-workspace {
    grid-template-columns: 1fr;
  }
  .transform-panel {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .transform-panel h2,
  .transform-panel .selected-field,
  .transform-panel .int-note {
    grid-column: 1/-1;
  }
}
@media (max-width: 650px) {
  .mapping-column-head,
  .mapping-line {
    grid-template-columns: minmax(0, 1fr) 26px minmax(0, 1.15fr);
    padding-left: 12px;
    padding-right: 12px;
  }
  .mapping-grid-heading,
  .mapping-grid-footer {
    flex-wrap: wrap;
  }
  .transform-panel {
    display: flex;
  }
  .context-arrow {
    display: none;
  }
}
</style>
