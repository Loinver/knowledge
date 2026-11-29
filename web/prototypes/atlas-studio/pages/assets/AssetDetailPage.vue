<script setup lang="ts">
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  FileText,
  GitBranch,
  History,
  LockKeyhole,
  Pencil,
  Plus,
  Save,
  Trash2,
} from '@lucide/vue'
import { computed, nextTick, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'

import { Button } from '@/components/ui/primitives/button'
import { Input } from '@/components/ui/primitives/input'
import { Switch } from '@/components/ui/primitives/switch'

import PageHeader from '../../components/PageHeader.vue'
import StateSurface from '../../components/StateSurface.vue'
import StatusBadge from '../../components/StatusBadge.vue'
import { demo, notify, requestLeave, SAMPLE, useDraft } from '../../state'
import {
  type AssetRecord,
  cloneAsset,
  commitDraft,
  findAsset,
  frozen,
  paths,
  propertyErrors,
  records,
} from './asset-state'

const route = useRoute()
const router = useRouter()
const { t, locale, te } = useI18n()
const kind = computed(() =>
  route.name === 'relation-detail' ? ('relation-types' as const) : ('entity-types' as const),
)
const target = computed(() => findAsset(kind.value, String(route.params.id || 'Employee')))
const tabs = ['basic', 'properties', 'relations', 'constraints', 'references', 'versions'] as const
const memories = reactive<Record<string, string>>({})
const tab = computed({
  get: () => memories[`${kind.value}:${route.params.id}`] || 'basic',
  set: (value) => {
    memories[`${kind.value}:${route.params.id}`] = value
  },
})
const viewVersion = ref<'draft' | 'frozen'>('draft')
const shown = computed(() =>
  viewVersion.value === 'frozen' && target.value
    ? frozen[target.value.id] || target.value
    : target.value,
)
const editing = ref(false)
const draft = ref<AssetRecord | null>(null)
const baseline = ref('')
const errors = ref<Record<string, string>>({})
const saveError = ref('')
const checked = ref(false)
const editorTab = ref('properties')
const selectedProperty = ref('')
const dirty = computed(
  () => editing.value && !!draft.value && JSON.stringify(draft.value) !== baseline.value,
)
const isAdmin = computed(() => demo.role === 'admin' && demo.scenario !== 'forbidden')
const label = (asset: AssetRecord) => (locale.value.startsWith('en') ? asset.enLabel : asset.label)
const propertyLabel = (name: string, text: string) =>
  locale.value.startsWith('en')
    ? te(`p.assets.propertyLabels.${name}`)
      ? t(`p.assets.propertyLabels.${name}`)
      : name
    : text
const related = computed(() =>
  kind.value === 'relation-types' && shown.value
    ? [shown.value]
    : (viewVersion.value === 'frozen'
        ? Object.values(frozen).filter((row) => row.source)
        : records['relation-types']
      ).filter((row) => row.source === target.value?.name || row.target === target.value?.name),
)
const hasEmployeeMapping = computed(() =>
  ['Employee', 'Department', 'WorksIn'].includes(shown.value?.name || ''),
)
function discard() {
  editing.value = false
  draft.value = null
  errors.value = {}
  saveError.value = ''
  checked.value = false
}
function focusError(id: string) {
  editorTab.value = id.startsWith('_') ? 'basic' : 'properties'
  selectedProperty.value = id
  nextTick(() =>
    document.getElementById(id.startsWith('_') ? 'edit-label' : `property-name-${id}`)?.focus(),
  )
}
function selectProperty(id: string) {
  selectedProperty.value = id
  checked.value = false
}
function selectVersion(version: 'draft' | 'frozen') {
  viewVersion.value = version
  tab.value = 'properties'
}
async function startEdit(section = 'properties', propertyId = '') {
  if (!target.value || !isAdmin.value) return
  draft.value = cloneAsset(target.value)
  baseline.value = JSON.stringify(draft.value)
  editorTab.value = section
  selectedProperty.value = propertyId || draft.value.properties[0]?.id || ''
  editing.value = true
  errors.value = {}
  checked.value = false
  saveError.value = ''
  await nextTick()
  document.getElementById(propertyId ? `property-name-${propertyId}` : 'edit-label')?.focus()
}
function validate(): boolean {
  if (!draft.value) return false
  errors.value = propertyErrors(draft.value.properties)
  if (kind.value === 'relation-types' && !draft.value.properties.length) delete errors.value._form
  if (!draft.value.label.trim()) errors.value._label = 'requiredLabel'
  if (kind.value === 'relation-types' && (!draft.value.source || !draft.value.target))
    errors.value._relation = 'requiredEndpoints'
  checked.value = true
  return Object.keys(errors.value).length === 0
}
function save(): boolean {
  if (!isAdmin.value || !draft.value || !target.value) return false
  saveError.value = ''
  if (!validate()) {
    editorTab.value = errors.value._label ? 'basic' : 'properties'
    return false
  }
  if (demo.scenario === 'error' || demo.scenario === 'partial') {
    saveError.value = t('p.assets.errors.simulated')
    return false
  }
  commitDraft(target.value, draft.value)
  tab.value = editorTab.value
  viewVersion.value = 'draft'
  discard()
  notify(t('p.assets.detail.saved', { name: target.value.name }))
  return true
}
useDraft(dirty, save, discard)
async function cancelEdit() {
  if (await requestLeave()) discard()
}
function addProperty() {
  if (!draft.value || !isAdmin.value) return
  const id = `property-${Date.now()}-${draft.value.properties.length}`
  draft.value.properties.push({
    id,
    name: '',
    label: '',
    type: 'string',
    required: false,
    description: '',
  })
  selectedProperty.value = id
  checked.value = false
  nextTick(() => document.getElementById(`property-name-${id}`)?.focus())
}
function removeProperty(id: string) {
  if (!draft.value || !isAdmin.value) return
  draft.value.properties = draft.value.properties.filter((p) => p.id !== id)
  delete errors.value[id]
  selectedProperty.value = draft.value.properties[0]?.id || ''
  checked.value = false
}
const currentProperty = computed(() =>
  draft.value?.properties.find((p) => p.id === selectedProperty.value),
)
const versionDiff = computed(() => {
  if (!target.value || !frozen[target.value.id]) return []
  const old = frozen[target.value.id]!.properties
  return target.value.properties
    .filter((p) => JSON.stringify(p) !== JSON.stringify(old.find((item) => item.id === p.id)))
    .map((p) => p.name || p.id)
})
watch(
  () => JSON.stringify(draft.value),
  () => {
    checked.value = false
  },
)
watch(
  () => [route.name, route.params.id],
  () => {
    discard()
    viewVersion.value = 'draft'
    if (route.query.edit && isAdmin.value) startEdit(String(route.query.edit))
  },
  { immediate: true },
)
</script>

<template>
  <section class="page asset-detail-page">
    <PageHeader
      :title="
        shown
          ? editing
            ? t('p.assets.detail.editTitle', { name: label(shown) })
            : label(shown)
          : t('p.assets.detail.notFound')
      "
      :description="shown ? shown.name : t('p.assets.detail.notFoundHint')"
      :back="paths[kind]"
      :eyebrow="t(`p.assets.kinds.${kind}`)"
    >
      <template v-if="editing"
        ><Button variant="outline" @click="cancelEdit">{{ t('p.assets.cancel') }}</Button
        ><Button :disabled="!isAdmin" @click="save"
          ><Save />{{ t('p.assets.detail.saveDraft') }}</Button
        ></template
      >
      <Button v-else-if="target && isAdmin" @click="startEdit('properties')"
        ><Pencil />{{ t('p.assets.detail.editProperties') }}</Button
      >
    </PageHeader>
    <StateSurface :empty="!shown">
      <template v-if="shown">
        <div class="asset-version-strip">
          <StatusBadge :status="editing ? 'DRAFT' : shown.status" /><span class="mono">{{
            t('p.assets.versionLabel', { version: editing ? '2.4' : shown.version })
          }}</span
          ><span class="muted">{{ t(`p.assets.domain.${shown.domain}`) }}</span
          ><span class="strip-spacer" /><span v-if="editing" class="draft-indicator">{{
            dirty ? t('p.assets.detail.unsaved') : t('p.assets.detail.noChanges')
          }}</span
          ><label v-else class="version-select"
            >{{ t('p.assets.detail.viewVersion')
            }}<select v-model="viewVersion">
              <option value="draft">
                {{ t('p.assets.detail.currentVersion', { version: target?.version }) }}
              </option>
              <option v-if="target && frozen[target.id]" value="frozen">
                {{ t('p.assets.detail.frozenVersion') }}
              </option>
            </select></label
          >
        </div>
        <div v-if="viewVersion === 'frozen' && !editing" class="callout freeze-callout">
          <LockKeyhole :size="17" /><span>{{ t('p.assets.detail.frozenHint') }}</span>
        </div>
        <template v-if="editing && draft">
          <div class="editor-top">
            <div>
              <h2 class="section-title">{{ t('p.assets.detail.editorHeading') }}</h2>
              <p class="muted">{{ t('p.assets.detail.editorHint') }}</p>
            </div>
            <StatusBadge
              :status="checked ? (Object.keys(errors).length ? 'VIOLATION' : 'PASS') : 'NOT_RUN'"
            />
          </div>
          <div v-if="Object.keys(errors).length" class="callout danger" role="alert">
            <strong>{{
              t('p.assets.detail.validationFailed', { count: Object.keys(errors).length })
            }}</strong>
            <ul>
              <li v-for="(error, id) in errors" :key="id">
                <button class="error-link" @click="focusError(id)">
                  {{ t(`p.assets.errors.${error}`) }}
                </button>
              </li>
            </ul>
          </div>
          <p v-if="saveError" class="callout danger" role="alert">{{ saveError }}</p>
          <div class="tabs" role="tablist" :aria-label="t('p.assets.detail.editSections')">
            <button
              v-for="section in ['basic', 'properties']"
              :key="section"
              class="tab"
              role="tab"
              :aria-selected="editorTab === section"
              @click="editorTab = section"
            >
              {{ t(`p.assets.detail.tabs.${section}`)
              }}<span v-if="section === 'properties'">{{ draft.properties.length }}</span>
            </button>
          </div>
          <div v-if="editorTab === 'basic'" class="panel basic-editor">
            <div class="form-grid">
              <div class="field">
                <label for="edit-name">{{ t('p.assets.machineName') }}</label
                ><Input id="edit-name" :model-value="draft.name" disabled /><small class="muted">{{
                  t('p.assets.detail.nameLocked')
                }}</small>
              </div>
              <div class="field">
                <label for="edit-domain">{{ t('p.assets.columnsLabels.domain') }}</label
                ><select id="edit-domain" v-model="draft.domain">
                  <option
                    v-for="domain in ['hr', 'project', 'supply']"
                    :key="domain"
                    :value="domain"
                  >
                    {{ t(`p.assets.domain.${domain}`) }}
                  </option>
                </select>
              </div>
              <div class="field">
                <label for="edit-label">{{ t('p.assets.zhLabel') }}</label
                ><Input
                  id="edit-label"
                  v-model="draft.label"
                  :aria-invalid="!!errors._label"
                /><small v-if="errors._label" class="field-error">{{
                  t(`p.assets.errors.${errors._label}`)
                }}</small>
              </div>
              <div class="field">
                <label for="edit-en-label">{{ t('p.assets.enLabel') }}</label
                ><Input id="edit-en-label" v-model="draft.enLabel" />
              </div>
              <div class="field full-field">
                <label for="edit-description">{{ t('p.assets.detail.description') }}</label
                ><textarea id="edit-description" v-model="draft.description" rows="4" />
              </div>
              <template v-if="kind === 'relation-types'"
                ><div v-for="side in ['source', 'target'] as const" :key="side" class="field">
                  <label :for="`edit-${side}`">{{ t(`p.assets.columnsLabels.${side}`) }}</label
                  ><select :id="`edit-${side}`" v-model="draft[side]">
                    <option v-for="asset in demo.assets" :key="asset.id" :value="asset.name">
                      {{ label(asset) }} · {{ asset.name }}
                    </option>
                  </select>
                </div>
                <div class="field">
                  <label for="edit-cardinality">{{ t('p.assets.columnsLabels.cardinality') }}</label
                  ><select id="edit-cardinality" v-model="draft.cardinality">
                    <option v-for="value in ['1:1', '1:N', 'N:1', 'N:N']" :key="value">
                      {{ value }}
                    </option>
                  </select>
                </div></template
              >
            </div>
          </div>
          <div v-else class="property-workspace">
            <div class="panel property-editor">
              <div class="toolbar">
                <strong>{{
                  t('p.assets.detail.propertyCount', { count: draft.properties.length })
                }}</strong
                ><Button variant="outline" size="sm" :disabled="!isAdmin" @click="addProperty"
                  ><Plus />{{ t('p.assets.detail.addProperty') }}</Button
                >
              </div>
              <div class="table-wrap">
                <table class="data-table editable-table">
                  <thead>
                    <tr>
                      <th>{{ t('p.assets.machineName') }}</th>
                      <th>{{ t('p.assets.detail.displayLabel') }}</th>
                      <th>{{ t('p.assets.detail.dataType') }}</th>
                      <th>{{ t('p.assets.detail.required') }}</th>
                      <th>{{ t('p.assets.actions') }}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr
                      v-for="property in draft.properties"
                      :key="property.id"
                      :class="{
                        'invalid-row': errors[property.id],
                        'focused-row': selectedProperty === property.id,
                      }"
                    >
                      <td>
                        <Input
                          :id="`property-name-${property.id}`"
                          v-model="property.name"
                          class="mono"
                          :aria-label="t('p.assets.machineName')"
                          :aria-invalid="!!errors[property.id]"
                          :aria-describedby="
                            errors[property.id] ? `error-${property.id}` : undefined
                          "
                          @focus="selectProperty(property.id)"
                        /><small
                          v-if="errors[property.id]"
                          :id="`error-${property.id}`"
                          class="field-error"
                          >{{ t(`p.assets.errors.${errors[property.id]}`) }}</small
                        >
                      </td>
                      <td>
                        <Input
                          v-model="property.label"
                          :aria-label="t('p.assets.detail.displayLabel')"
                          @focus="selectProperty(property.id)"
                        />
                      </td>
                      <td>
                        <select
                          v-model="property.type"
                          :aria-label="t('p.assets.detail.dataType')"
                          @change="checked = false"
                        >
                          <option
                            v-for="type in [
                              'string',
                              'integer',
                              'decimal',
                              'boolean',
                              'date',
                              'datetime',
                              'iri',
                            ]"
                            :key="type"
                            :value="type"
                          >
                            {{ t(`p.assets.types.${type}`) }}
                          </option>
                        </select>
                      </td>
                      <td>
                        <Switch
                          v-model="property.required"
                          :aria-label="t('p.assets.detail.requiredFor', { name: property.name })"
                          @update:model-value="checked = false"
                        />
                      </td>
                      <td>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          :disabled="
                            !isAdmin || (kind === 'entity-types' && draft.properties.length === 1)
                          "
                          :aria-label="t('p.assets.detail.removeProperty', { name: property.name })"
                          @click="removeProperty(property.id)"
                          ><Trash2 :size="15"
                        /></Button>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <div class="editor-footnote">
                <Check :size="15" />{{ t('p.assets.detail.continuousHint') }}
              </div>
            </div>
            <aside class="panel property-inspector">
              <h3 class="section-title">{{ t('p.assets.detail.propertySettings') }}</h3>
              <template v-if="currentProperty"
                ><span class="mono inspector-name">{{
                  currentProperty.name || t('p.assets.detail.unnamed')
                }}</span>
                <div class="field">
                  <label for="property-description">{{ t('p.assets.detail.description') }}</label
                  ><textarea
                    id="property-description"
                    v-model="currentProperty.description"
                    rows="5"
                    :placeholder="t('p.assets.detail.propertyDescriptionHint')"
                  />
                </div>
                <div class="callout">
                  <FileText :size="18" />
                  <p>{{ t('p.assets.detail.propertyConstraintHint') }}</p>
                </div></template
              >
              <p v-else class="muted">{{ t('p.assets.detail.selectProperty') }}</p>
            </aside>
          </div>
          <footer class="editor-savebar">
            <span class="muted">{{ t('p.assets.detail.saveHint') }}</span
            ><Button variant="outline" :disabled="!isAdmin" @click="validate"
              ><Check />{{ t('p.assets.detail.validate') }}</Button
            ><Button :disabled="!isAdmin" @click="save"
              ><Save />{{ t('p.assets.detail.saveDraft') }}</Button
            >
          </footer>
        </template>
        <template v-else>
          <div class="tabs detail-tabs" role="tablist" :aria-label="t('p.assets.detail.sections')">
            <button
              v-for="item in tabs"
              :id="`asset-tab-${item}`"
              :key="item"
              role="tab"
              class="tab"
              :aria-selected="tab === item"
              :aria-controls="`asset-panel-${item}`"
              @click="tab = item"
            >
              {{ t(`p.assets.detail.tabs.${item}`)
              }}<span v-if="item === 'properties'">{{ shown.properties.length }}</span>
            </button>
          </div>
          <div
            :id="`asset-panel-${tab}`"
            role="tabpanel"
            :aria-labelledby="`asset-tab-${tab}`"
            class="detail-content"
          >
            <div v-if="tab === 'basic'" class="basic-layout">
              <div class="panel">
                <h2 class="section-title">{{ t('p.assets.detail.definition') }}</h2>
                <p class="definition-text">
                  {{
                    locale.startsWith('en')
                      ? t('p.assets.detail.definitionEnglish', { name: shown.enLabel })
                      : shown.description ||
                        t('p.assets.detail.definitionEnglish', { name: label(shown) })
                  }}
                </p>
                <div class="detail-grid">
                  <div class="detail-item">
                    <span>{{ t('p.assets.machineName') }}</span
                    ><strong class="mono">{{ shown.name }}</strong>
                  </div>
                  <div class="detail-item">
                    <span>{{ t('p.assets.columnsLabels.domain') }}</span
                    ><strong>{{ t(`p.assets.domain.${shown.domain}`) }}</strong>
                  </div>
                  <div class="detail-item full-field">
                    <span>{{ t('p.assets.columnsLabels.iri') }}</span
                    ><strong class="mono iri-text">{{
                      `https://example.org/enterprise#${shown.name}`
                    }}</strong>
                  </div>
                  <div class="detail-item">
                    <span>{{ t('p.assets.columnsLabels.updated') }}</span
                    ><strong>{{
                      new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(
                        new Date(shown.updated),
                      )
                    }}</strong>
                  </div>
                  <div class="detail-item">
                    <span>{{ t('p.assets.enLabel') }}</span
                    ><strong>{{ shown.enLabel || t('p.assets.detail.untranslated') }}</strong>
                  </div>
                </div>
                <Button v-if="isAdmin" variant="outline" @click="startEdit('basic')"
                  ><Pencil />{{ t('p.assets.detail.editBasic') }}</Button
                >
              </div>
              <aside class="panel lineage-panel">
                <GitBranch :size="24" />
                <h3 class="section-title">{{ t('p.assets.detail.lineage') }}</h3>
                <div class="lineage-step">
                  <span>{{ t('p.assets.detail.standard') }}</span
                  ><button
                    class="link-button"
                    @click="
                      router.push({ name: 'governance-clauses', query: { id: 'clause-identity' } })
                    "
                  >
                    {{ t('p.assets.detail.standardLabel') }}<ArrowUpRight :size="14" />
                  </button>
                </div>
                <div class="lineage-step">
                  <span>{{ t('p.assets.kinds.ontologies') }}</span
                  ><button
                    class="link-button"
                    @click="
                      router.push({
                        name: 'designer',
                        query: { id: SAMPLE.ontologyId, version: SAMPLE.ontologyVersion },
                      })
                    "
                  >
                    {{ t('p.assets.detail.enterpriseOntology') }}</button
                  ><span class="mono">{{ SAMPLE.ontologyVersion }}</span>
                </div>
                <p class="muted">{{ t('p.assets.detail.freezeReferenceHint') }}</p>
              </aside>
            </div>
            <div v-else-if="tab === 'properties'" class="panel property-read-panel">
              <div class="toolbar">
                <h2 class="section-title">
                  {{ t('p.assets.detail.propertyCount', { count: shown.properties.length }) }}
                </h2>
                <Button v-if="isAdmin" variant="outline" @click="startEdit('properties')"
                  ><Pencil />{{ t('p.assets.detail.editProperties') }}</Button
                >
              </div>
              <div class="table-wrap">
                <table class="data-table">
                  <thead>
                    <tr>
                      <th>{{ t('p.assets.detail.displayLabel') }}</th>
                      <th>{{ t('p.assets.machineName') }}</th>
                      <th>{{ t('p.assets.detail.dataType') }}</th>
                      <th>{{ t('p.assets.detail.required') }}</th>
                      <th>{{ t('p.assets.detail.description') }}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="p in shown.properties" :key="p.id">
                      <td>
                        <button
                          class="link-button"
                          :disabled="!isAdmin"
                          @click="startEdit('properties', p.id)"
                        >
                          {{ propertyLabel(p.name, p.label) }}
                        </button>
                      </td>
                      <td class="mono">{{ p.name }}</td>
                      <td>{{ t(`p.assets.types.${p.type}`) }}</td>
                      <td>
                        {{
                          p.required
                            ? t('p.assets.detail.isRequired')
                            : t('p.assets.detail.optional')
                        }}
                      </td>
                      <td class="muted">
                        {{
                          p.description ||
                          t('p.assets.detail.defaultPropertyDescription', {
                            name: propertyLabel(p.name, p.label),
                          })
                        }}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <p v-if="!shown.properties.length" class="muted no-props">
                {{ t('p.assets.detail.noRelationProperties') }}
              </p>
            </div>
            <div v-else-if="tab === 'relations'" class="panel">
              <h2 class="section-title">{{ t('p.assets.detail.relationHeading') }}</h2>
              <div v-for="relation in related" :key="relation.id" class="relation-row">
                <button
                  class="endpoint"
                  @click="router.push({ name: 'entity-detail', params: { id: relation.source } })"
                >
                  <strong class="mono">{{ relation.source }}</strong>
                </button>
                <div class="relation-connector">
                  <span class="mono muted">{{ relation.cardinality }}</span
                  ><ArrowRight :size="22" /><button
                    class="link-button"
                    @click="router.push({ name: 'relation-detail', params: { id: relation.id } })"
                  >
                    {{ label(relation) }}
                  </button>
                </div>
                <button
                  class="endpoint"
                  @click="router.push({ name: 'entity-detail', params: { id: relation.target } })"
                >
                  <strong class="mono">{{ relation.target }}</strong>
                </button>
              </div>
              <p v-if="!related.length" class="muted">{{ t('p.assets.detail.noRelations') }}</p>
            </div>
            <div v-else-if="tab === 'constraints'" class="panel">
              <h2 class="section-title">{{ t('p.assets.detail.constraintHeading') }}</h2>
              <p class="muted">{{ t('p.assets.detail.constraintHint') }}</p>
              <div
                v-for="p in shown.properties.filter((property) => property.required)"
                :key="p.id"
                class="constraint-row"
              >
                <FileText :size="19" />
                <div>
                  <strong class="mono">{{ p.name }}</strong>
                  <p>{{ t('p.assets.detail.requiredConstraint') }}</p>
                </div>
                <StatusBadge status="NOT_RUN" /><Button
                  variant="ghost"
                  @click="
                    router.push({
                      name: 'governance-rules',
                      query: { id: 'rule-required', asset: shown.name, property: p.name },
                    })
                  "
                  >{{ t('p.assets.detail.viewRule') }}<ArrowUpRight
                /></Button>
              </div>
              <div class="constraint-row">
                <FileText :size="19" />
                <div>
                  <strong>{{ t('p.assets.detail.typeConstraint') }}</strong>
                  <p>{{ t('p.assets.detail.typeConstraintHint') }}</p>
                </div>
                <StatusBadge status="NOT_RUN" /><Button
                  variant="ghost"
                  @click="
                    router.push({
                      name: 'governance-rules',
                      query: { id: 'rule-type', asset: shown.name },
                    })
                  "
                  >{{ t('p.assets.detail.viewRule') }}<ArrowUpRight
                /></Button>
              </div>
            </div>
            <div v-else-if="tab === 'references'" class="panel">
              <h2 class="section-title">{{ t('p.assets.detail.referenceHeading') }}</h2>
              <div class="reference-row">
                <div>
                  <strong>{{ t('p.assets.detail.enterpriseOntology') }}</strong>
                  <p class="mono muted">{{ SAMPLE.ontologyId }} · {{ SAMPLE.ontologyVersion }}</p>
                </div>
                <StatusBadge status="PUBLISHED" /><Button
                  variant="outline"
                  @click="
                    router.push({
                      name: 'designer',
                      query: { id: SAMPLE.ontologyId, version: SAMPLE.ontologyVersion },
                    })
                  "
                  >{{ t('p.assets.detail.viewSource') }}<ArrowUpRight
                /></Button>
              </div>
              <div v-if="hasEmployeeMapping" class="reference-row">
                <div>
                  <strong>{{ t('p.assets.detail.employeeMapping') }}</strong>
                  <p class="mono muted">{{ SAMPLE.mappingId }} · {{ SAMPLE.mappingVersion }}</p>
                </div>
                <StatusBadge status="PUBLISHED" /><Button
                  variant="outline"
                  @click="
                    router.push({ name: 'mapping-wizard', query: { mapping: SAMPLE.mappingId } })
                  "
                  >{{ t('p.assets.detail.viewSource') }}<ArrowUpRight
                /></Button>
              </div>
              <div v-if="hasEmployeeMapping" class="reference-row">
                <div>
                  <strong>{{ t('p.assets.detail.employeeTask') }}</strong>
                  <p class="mono muted">{{ SAMPLE.taskId }} · {{ SAMPLE.runId }}</p>
                </div>
                <StatusBadge status="SUCCESS" /><Button
                  variant="outline"
                  @click="router.push({ name: 'extraction-runs', query: { run: SAMPLE.runId } })"
                  >{{ t('p.assets.detail.viewSource') }}<ArrowUpRight
                /></Button>
              </div>
              <p class="callout">{{ t('p.assets.detail.freezeReferenceHint') }}</p>
            </div>
            <div v-else-if="tab === 'versions'" class="panel">
              <h2 class="section-title">{{ t('p.assets.detail.versionHeading') }}</h2>
              <div class="version-row">
                <History :size="20" />
                <div>
                  <strong>{{
                    t('p.assets.detail.currentVersion', { version: target?.version })
                  }}</strong>
                  <p class="muted">{{ t('p.assets.detail.draftDescription') }}</p>
                  <p v-if="versionDiff.length" class="mono">
                    {{ t('p.assets.detail.changedProperties', { names: versionDiff.join(', ') }) }}
                  </p>
                </div>
                <StatusBadge :status="target?.status || 'DRAFT'" /><Button
                  variant="outline"
                  @click="selectVersion('draft')"
                  >{{ t('p.assets.view') }}</Button
                >
              </div>
              <div v-if="target && frozen[target.id]" class="version-row">
                <LockKeyhole :size="20" />
                <div>
                  <strong>{{ t('p.assets.detail.frozenVersion') }}</strong>
                  <p class="muted">{{ t('p.assets.detail.frozenDescription') }}</p>
                </div>
                <StatusBadge status="PUBLISHED" /><Button
                  variant="outline"
                  @click="selectVersion('frozen')"
                  >{{ t('p.assets.detail.viewSnapshot') }}</Button
                >
              </div>
            </div>
          </div>
        </template>
      </template>
    </StateSurface>
    <Button v-if="!target" variant="outline" @click="router.push(paths[kind])"
      ><ArrowLeft />{{ t('p.assets.detail.returnList') }}</Button
    >
  </section>
</template>

<style scoped>
.asset-detail-page {
  min-width: 0;
}
.asset-detail-page :deep([data-slot='input']) {
  color: var(--foreground-primary);
}
.asset-detail-page :deep([data-slot='button'][data-variant='default']) {
  color: var(--action-foreground);
}
.asset-detail-page :deep([data-slot='button'][data-variant='outline']) {
  background: var(--surface-panel);
  color: var(--foreground-primary);
}
.asset-detail-page :deep([data-slot='button'][data-variant='ghost']) {
  color: var(--foreground-primary);
}
.basic-layout > .panel,
.detail-content > .panel:not(.property-read-panel),
.basic-editor {
  padding: 24px;
}
.asset-version-strip {
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
  align-items: center;
  padding: 12px 0 20px;
  font-size: 13px;
}
.strip-spacer {
  flex: 1;
}
.version-select {
  display: flex;
  align-items: center;
  gap: 10px;
}
.draft-indicator {
  color: var(--action-primary);
}
.freeze-callout {
  display: flex;
  gap: 10px;
  align-items: center;
  margin-bottom: 20px;
}
.detail-tabs {
  margin-bottom: 24px;
  overflow: auto;
}
.tab span {
  font-size: 12px;
  padding: 1px 6px;
  border-radius: 5px;
  background: var(--surface-background);
  margin-left: 8px;
}
.basic-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 300px;
  gap: 24px;
}
.definition-text {
  font-size: 15px;
  line-height: 1.8;
  max-width: 68ch;
  margin: 16px 0 28px;
}
.iri-text {
  word-break: break-all;
}
.lineage-panel > svg {
  color: var(--action-primary);
  margin-bottom: 12px;
}
.lineage-step {
  border-left: 2px solid var(--border-default);
  padding: 6px 0 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 7px;
  margin: 16px 0;
}
.lineage-step > span:first-child {
  color: var(--foreground-muted);
  font-size: 12px;
}
.lineage-panel p {
  font-size: 13px;
  line-height: 1.7;
}
.property-read-panel,
.property-editor {
  padding: 0;
  overflow: hidden;
}
.property-read-panel .toolbar,
.property-editor .toolbar {
  padding: 18px 20px;
  justify-content: space-between;
}
.property-read-panel table {
  min-width: 700px;
}
.no-props {
  padding: 20px;
}
.relation-row {
  display: flex;
  gap: 24px;
  align-items: center;
  padding: 24px 0;
  border-bottom: 1px solid var(--border-default);
}
.endpoint {
  padding: 16px 22px;
  border-radius: 8px;
  border: 1px solid var(--border-default);
  background: var(--surface-background);
  color: var(--foreground-primary);
}
.endpoint:focus-visible {
  outline: 2px solid var(--action-primary);
}
.relation-connector {
  display: flex;
  align-items: center;
  gap: 10px;
  flex: 1;
  justify-content: center;
  flex-wrap: wrap;
}
.relation-connector > svg {
  color: var(--foreground-muted);
}
.constraint-row,
.reference-row,
.version-row {
  display: flex;
  gap: 16px;
  align-items: center;
  padding: 20px 0;
  border-bottom: 1px solid var(--border-default);
}
.constraint-row > div,
.reference-row > div,
.version-row > div {
  flex: 1;
  min-width: 0;
}
.constraint-row p,
.reference-row p,
.version-row p {
  margin: 5px 0 0;
  font-size: 13px;
  color: var(--foreground-muted);
}
.constraint-row svg,
.version-row > svg {
  color: var(--foreground-muted);
}
.editor-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  margin: 8px 0 20px;
}
.editor-top p {
  font-size: 13px;
  margin-top: 6px;
}
.property-workspace {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 260px;
  gap: 20px;
  margin-top: 20px;
}
.editable-table {
  min-width: 660px;
}
.editable-table th:first-child {
  width: 28%;
}
.editable-table th:nth-child(2) {
  width: 25%;
}
.editable-table td {
  vertical-align: top;
  padding: 12px;
}
.editable-table select {
  width: 100%;
}
.editable-table :deep([data-slot='switch']) {
  margin-top: 9px;
}
.invalid-row {
  background: color-mix(in srgb, var(--status-violation) 6%, transparent);
}
.focused-row {
  box-shadow: inset 3px 0 var(--action-primary);
}
.field-error {
  display: block;
  margin-top: 6px;
  color: var(--status-violation);
  font-size: 12px;
}
.property-inspector {
  align-self: start;
  padding: 20px;
}
.inspector-name {
  display: block;
  padding: 16px 0;
  word-break: break-all;
}
.property-inspector .callout {
  margin-top: 20px;
  font-size: 13px;
  line-height: 1.6;
}
.property-inspector .callout svg {
  color: var(--action-primary);
}
.editor-footnote {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 16px 20px;
  color: var(--foreground-muted);
  font-size: 12px;
  border-top: 1px solid var(--border-default);
}
.editor-savebar {
  position: sticky;
  bottom: 0;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  padding: 16px 20px;
  margin-top: 24px;
  border: 1px solid var(--border-default);
  border-radius: 10px;
  background: var(--surface-panel);
  z-index: 5;
}
.editor-savebar > span {
  flex: 1;
  font-size: 13px;
}
.error-link {
  color: var(--status-violation);
  text-align: left;
  text-decoration: underline;
}
.full-field {
  grid-column: 1/-1;
}
.basic-editor {
  margin-top: 20px;
}
select,
textarea {
  font: inherit;
  color: var(--foreground-primary);
  background: var(--surface-panel);
  border: 1px solid var(--border-default);
  padding: 8px 10px;
  border-radius: 7px;
  min-height: 36px;
}
textarea {
  width: 100%;
}
select:focus-visible,
textarea:focus-visible {
  outline: 2px solid var(--action-primary);
  outline-offset: 2px;
}
@media (max-width: 1200px) {
  .property-workspace {
    grid-template-columns: minmax(0, 1fr);
  }
  .property-inspector {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 16px;
  }
  .property-inspector .field {
    grid-column: 1/-1;
  }
  .basic-layout {
    grid-template-columns: minmax(0, 1fr) 260px;
  }
}
@media (max-width: 760px) {
  .basic-layout {
    grid-template-columns: 1fr;
  }
  .property-inspector {
    display: block;
  }
  .constraint-row,
  .reference-row,
  .version-row,
  .relation-row {
    flex-wrap: wrap;
  }
  .relation-row {
    gap: 12px;
  }
  .relation-connector {
    min-width: 100px;
  }
  .version-select {
    width: 100%;
  }
  .editor-savebar > span {
    flex-basis: 100%;
  }
  .form-grid {
    grid-template-columns: 1fr;
  }
}
</style>
