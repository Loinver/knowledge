<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'

import Badge from '../components/Badge.vue'
import Icon from '../components/Icon.vue'
import StateSurface from '../components/StateSurface.vue'
import type { Asset, DataMode, PageId, ResourceStatus, ViewState } from '../data'
import { assetsFor, localized } from '../data'

const props = defineProps<{
  dataMode: DataMode
  state: ViewState
  direction: string
  initialSelection: number
  canWrite: boolean
}>()
const emit = defineEmits<{ retry: []; notify: [message: string]; navigate: [page: PageId] }>()
const { t, locale } = useI18n()
const query = ref('')
const status = ref<ResourceStatus | 'ALL'>('ALL')
const domain = ref('ALL')
const validation = ref('ALL')
const density = ref('normal')
const checked = ref<number[]>([])
const selectedId = ref<number | null>(props.initialSelection)
const inspectorTab = ref('overview')
const overrides = ref<Asset[]>([])
const assets = computed(() => {
  const source = assetsFor(props.dataMode)
  return [
    ...source.map((asset) => overrides.value.find((draft) => draft.id === asset.id) || asset),
    ...overrides.value.filter((asset) => !source.some((original) => original.id === asset.id)),
  ]
})
const name = (asset: Asset) => localized(asset.label, locale.value)
const publishedRevision = (asset: Asset) => asset.revision || asset.baseRevision || 0
const publishedLabel = (asset: Asset) =>
  publishedRevision(asset)
    ? t('designer.nodeRevision', { revision: publishedRevision(asset) })
    : t('asset.noPublishedVersion')
const visible = computed(() =>
  assets.value.filter(
    (asset) =>
      (status.value === 'ALL' || asset.status === status.value) &&
      (domain.value === 'ALL' || asset.domain === domain.value) &&
      (validation.value === 'ALL' || asset.validation === validation.value) &&
      [name(asset), asset.name, asset.iri].some((value) =>
        value.toLowerCase().includes(query.value.toLowerCase()),
      ),
  ),
)
const selected = computed(() => assets.value.find((asset) => asset.id === selectedId.value))
const tabs: Array<ResourceStatus | 'ALL'> = ['ALL', 'DRAFT', 'PUBLISHED', 'ARCHIVED']
const count = (value: ResourceStatus | 'ALL') =>
  assets.value.filter((asset) => value === 'ALL' || asset.status === value).length
const lanes: ResourceStatus[] = ['DRAFT', 'PUBLISHED', 'ARCHIVED']
const laneAssets = (value: ResourceStatus) =>
  visible.value.filter((asset) => asset.status === value)
const effectiveState = computed<ViewState>(() =>
  props.state !== 'READY' ? props.state : visible.value.length ? 'READY' : 'EMPTY',
)
const date = (value: string) =>
  new Intl.DateTimeFormat(locale.value, { month: '2-digit', day: '2-digit' }).format(
    new Date(value),
  )
const allChecked = computed(
  () =>
    visible.value.length > 0 && visible.value.every((asset) => checked.value.includes(asset.id)),
)
function checkAll(event: Event) {
  checked.value = (event.target as HTMLInputElement).checked
    ? visible.value.map((asset) => asset.id)
    : []
}
function select(asset: Asset) {
  selectedId.value = asset.id
  inspectorTab.value = 'overview'
}
function clear() {
  query.value = ''
  domain.value = 'ALL'
  status.value = 'ALL'
  validation.value = 'ALL'
  emit('retry')
}
watch([status, domain, validation, query], () => {
  checked.value = []
  if (selected.value && !visible.value.some((asset) => asset.id === selectedId.value))
    selectedId.value = null
})
watch(
  () => props.dataMode,
  () => {
    overrides.value = []
    checked.value = []
    clear()
    selectedId.value = props.initialSelection
  },
)
const editor = ref<HTMLDialogElement | null>(null)
const editorMode = ref<'DETAIL' | 'EDIT' | 'CREATE'>('DETAIL')
const editZh = ref('')
const editEn = ref('')
const editDefinition = ref('')
const editName = ref('')
async function openEditor(mode: 'DETAIL' | 'EDIT' | 'CREATE') {
  editorMode.value = mode
  editZh.value = mode === 'CREATE' ? '' : selected.value?.label['zh-CN'] || ''
  editEn.value = mode === 'CREATE' ? '' : selected.value?.label['en-US'] || ''
  editDefinition.value = mode === 'CREATE' ? '' : selected.value?.definition['zh-CN'] || ''
  editName.value = mode === 'CREATE' ? '' : selected.value?.name || ''
  editor.value?.showModal()
  await nextTick()
  if (mode !== 'DETAIL') editor.value?.querySelector<HTMLInputElement>('#asset-edit-label')?.focus()
}
function saveDemo() {
  if (!props.canWrite) return
  if (selected.value && editorMode.value === 'EDIT') {
    const draft: Asset = {
      ...selected.value,
      label: { 'zh-CN': editZh.value, 'en-US': editEn.value },
      definition: { 'zh-CN': editDefinition.value, 'en-US': selected.value.definition['en-US'] },
      baseRevision: selected.value.revision || selected.value.baseRevision,
      revision: 0,
      status: 'DRAFT',
      validation: 'NOT_RUN',
      updated: '2026-11-27T07:00:00Z',
    }
    overrides.value = [...overrides.value.filter((item) => item.id !== draft.id), draft]
  } else if (editorMode.value === 'CREATE') {
    const id = Math.max(...assets.value.map((asset) => asset.id)) + 1
    const draft: Asset = {
      id,
      name: editName.value,
      label: { 'zh-CN': editZh.value, 'en-US': editEn.value || editName.value },
      definition: { 'zh-CN': editDefinition.value, 'en-US': '' },
      iri: `https://example.org/enterprise/${editName.value}`,
      domain: 'enterprise',
      status: 'DRAFT',
      revision: 0,
      validation: 'NOT_RUN',
      relations: 0,
      props: [],
      updated: '2026-11-27T07:00:00Z',
    }
    overrides.value = [...overrides.value, draft]
    clear()
    selectedId.value = id
  }
  editor.value?.close()
  emit('notify', t('asset.localSaved'))
}
async function copyIri() {
  if (!selected.value) return
  try {
    await navigator.clipboard.writeText(selected.value.iri)
    emit('notify', t('asset.copied'))
  } catch {
    emit('notify', t('asset.copyUnavailable'))
  }
}
function exportSelection() {
  const data = visible.value.filter((asset) => checked.value.includes(asset.id))
  const blob = new Blob(
    [JSON.stringify({ prototype: true, simulated: true, assets: data }, null, 2)],
    { type: 'application/json' },
  )
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = 'knowledge-prototype-selection.json'
  anchor.click()
  URL.revokeObjectURL(url)
  emit('notify', t('asset.localExport'))
}
function refreshDemo() {
  emit('retry')
  emit('notify', t('prototype.refreshed'))
}
</script>

<template>
  <section
    class="asset-page"
    :class="{
      'flow-asset-page': direction === 'a',
      'has-inspector': !!selected && effectiveState === 'READY',
    }"
  >
    <header class="page-heading">
      <div>
        <div class="eyebrow">{{ t('asset.eyebrow') }}</div>
        <div class="title-line">
          <h1>{{ t('page.assets') }}</h1>
          <span class="count-label">{{ t('asset.total', { count: assets.length }) }}</span>
        </div>
        <p>{{ t('asset.subtitle') }}</p>
      </div>
      <button class="button button-primary" :disabled="!canWrite" @click="openEditor('CREATE')">
        <Icon name="plus" :size="17" />{{ t('asset.create') }}
      </button>
    </header>

    <div class="asset-content">
      <div class="asset-index">
        <div class="asset-filters">
          <label class="search-input"
            ><Icon name="search" :size="17" /><span class="sr-only">{{ t('asset.search') }}</span
            ><input v-model="query" :placeholder="t('asset.search')" type="search"
          /></label>
          <label class="filter-select"
            ><span class="sr-only">{{ t('asset.domain') }}</span
            ><select v-model="domain">
              <option value="ALL">{{ t('asset.allDomains') }}</option>
              <option
                v-for="value in dataMode === 'REFERENCE'
                  ? ['enterprise']
                  : ['enterprise', 'people', 'delivery', 'procurement']"
                :key="value"
                :value="value"
              >
                {{ t(`domain.${value}`) }}
              </option>
            </select></label
          >
          <label class="filter-select validation-filter"
            ><span class="sr-only">{{ t('asset.validation') }}</span
            ><select v-model="validation">
              <option value="ALL">{{ t('asset.allValidation') }}</option>
              <option
                v-for="value in ['PASS', 'VIOLATION', 'NA', 'NOT_RUN']"
                :key="value"
                :value="value"
              >
                {{ t(`status.${value}`) }}
              </option>
            </select></label
          >
          <button class="icon-button" :aria-label="t('action.refresh')" @click="refreshDemo">
            <Icon name="refresh" :size="17" />
          </button>
        </div>

        <div v-if="checked.length" class="selection-toolbar">
          <strong>{{ t('asset.selectedCount', { count: checked.length }) }}</strong
          ><button class="text-button" @click="exportSelection">
            <Icon name="download" :size="15" />{{ t('asset.exportSelection') }}</button
          ><button class="text-button" @click="checked = []">
            {{ t('action.clearSelection') }}
          </button>
        </div>
        <div v-else class="index-tabs" role="tablist" :aria-label="t('asset.statusFilter')">
          <button
            v-for="value in tabs"
            :key="value"
            role="tab"
            :aria-selected="status === value"
            :class="{ active: status === value }"
            @click="status = value"
          >
            {{ value === 'ALL' ? t('asset.all') : t(`status.${value}`)
            }}<span>{{ count(value) }}</span></button
          ><label v-if="direction !== 'a'" class="density-control"
            ><span class="sr-only">{{ t('asset.density') }}</span
            ><select v-model="density">
              <option value="normal">{{ t('asset.normalDensity') }}</option>
              <option value="compact">{{ t('asset.compactDensity') }}</option>
            </select></label
          >
        </div>

        <StateSurface
          v-if="effectiveState !== 'READY'"
          :state="effectiveState"
          @retry="emit('retry')"
          @clear="clear"
        />
        <template v-else-if="direction !== 'a'">
          <div class="asset-table-scroll" :class="{ 'density-compact': density === 'compact' }">
            <table class="asset-table">
              <colgroup>
                <col class="selection-column" />
                <col class="identity-column" />
                <col class="status-column" />
                <col class="number-column" />
                <col class="number-column" />
                <col class="validation-column" />
                <col class="version-column" />
                <col class="more-column" />
              </colgroup>
              <thead>
                <tr>
                  <th>
                    <input
                      type="checkbox"
                      :checked="allChecked"
                      :aria-label="t('asset.selectAll')"
                      @change="checkAll"
                    />
                  </th>
                  <th scope="col">{{ t('asset.identity') }}</th>
                  <th scope="col">{{ t('asset.lifecycle') }}</th>
                  <th scope="col" class="numeric">{{ t('asset.properties') }}</th>
                  <th scope="col" class="numeric">{{ t('asset.relations') }}</th>
                  <th scope="col">{{ t('asset.validation') }}</th>
                  <th scope="col">{{ t('asset.version') }}</th>
                  <th>
                    <span class="sr-only">{{ t('asset.actions') }}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="asset in visible"
                  :key="asset.id"
                  :class="{ selected: selectedId === asset.id }"
                  :data-asset-id="asset.id"
                >
                  <td>
                    <input
                      v-model="checked"
                      type="checkbox"
                      :value="asset.id"
                      :aria-label="t('asset.select', { name: name(asset) })"
                    />
                  </td>
                  <td class="identity-cell">
                    <button class="asset-name" :title="name(asset)" @click="select(asset)">
                      <span class="entity-glyph"><Icon name="ontology" :size="15" /></span
                      ><span>{{ name(asset) }}</span>
                    </button>
                    <div class="asset-secondary">
                      <span class="mono" :title="asset.name">{{ asset.name }}</span
                      ><span class="secondary-domain">{{ t(`domain.${asset.domain}`) }}</span>
                    </div>
                  </td>
                  <td><Badge :code="asset.status" /></td>
                  <td class="numeric mono">{{ asset.props.length }}</td>
                  <td class="numeric mono">{{ asset.relations }}</td>
                  <td><Badge :code="asset.validation" :dot="false" /></td>
                  <td class="mono version-text">
                    {{ publishedLabel(asset) }}
                  </td>
                  <td>
                    <button
                      class="icon-button"
                      :aria-label="t('asset.inspect', { name: name(asset) })"
                      @click="select(asset)"
                    >
                      <Icon name="chevron" :size="16" />
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <footer class="index-footer">
            <span>{{
              t('asset.visibleCount', { count: visible.length, total: assets.length })
            }}</span
            ><span>{{ t('asset.keyHint') }}</span>
            <div class="pagination">
              <button class="icon-button" disabled :aria-label="t('action.previous')">
                <Icon name="back" :size="15" /></button
              ><span>{{ t('asset.pageOne') }}</span
              ><button class="icon-button" disabled :aria-label="t('action.next')">
                <Icon name="arrow" :size="15" />
              </button>
            </div>
          </footer>
        </template>
        <div v-else class="asset-lanes">
          <section v-for="lane in lanes" :key="lane" class="asset-lane">
            <header>
              <span class="lane-mark" :class="`lane-${lane.toLowerCase()}`"></span>
              <h2>{{ t(`status.${lane}`) }}</h2>
              <span class="mono">{{ laneAssets(lane).length }}</span>
            </header>
            <p class="lane-description">{{ t(`asset.lane${lane}`) }}</p>
            <button
              v-for="asset in laneAssets(lane)"
              :key="asset.id"
              class="asset-card"
              :class="{ selected: selectedId === asset.id }"
              @click="select(asset)"
            >
              <div class="asset-card-domain">
                <Icon name="ontology" :size="19" /><span>{{ t(`domain.${asset.domain}`) }}</span
                ><Icon name="more" :size="17" />
              </div>
              <h3>{{ name(asset) }}</h3>
              <span class="asset-card-machine mono">{{ asset.name }}</span>
              <div class="asset-card-metrics">
                <span>{{ t('asset.propCount', { count: asset.props.length }) }}</span
                ><span>{{ t('asset.relCount', { count: asset.relations }) }}</span>
              </div>
              <div class="asset-card-footer">
                <Badge :code="asset.validation" :dot="false" /><span class="mono">{{
                  publishedLabel(asset)
                }}</span>
              </div>
            </button>
            <p v-if="!laneAssets(lane).length" class="lane-empty">{{ t('asset.laneEmpty') }}</p>
          </section>
        </div>
      </div>

      <aside
        v-if="selected && effectiveState === 'READY'"
        class="asset-inspector"
        :aria-label="t('asset.inspector')"
      >
        <div class="inspector-kicker">
          <span><Icon name="ontology" :size="15" />{{ t('asset.objectType') }}</span
          ><button
            class="icon-button"
            :aria-label="t('asset.closeInspector')"
            @click="selectedId = null"
          >
            <Icon name="close" :size="17" />
          </button>
        </div>
        <header class="object-identity">
          <h2>{{ name(selected) }}</h2>
          <span class="machine-name mono">{{ selected.name }}</span>
          <div class="object-status">
            <Badge :code="selected.status" /><span class="mono">{{
              selected.baseRevision
                ? t('asset.baseRevision', { revision: selected.baseRevision })
                : publishedLabel(selected)
            }}</span
            ><button
              class="icon-button"
              :aria-label="t('asset.expand')"
              @click="openEditor('DETAIL')"
            >
              <Icon name="external" :size="16" />
            </button>
          </div>
        </header>
        <div class="inspector-tabs" role="tablist" :aria-label="t('asset.inspectorTabs')">
          <button
            v-for="tab in ['overview', 'properties', 'references']"
            :key="tab"
            role="tab"
            :aria-selected="inspectorTab === tab"
            :class="{ active: inspectorTab === tab }"
            @click="inspectorTab = tab"
          >
            {{ t(`asset.${tab}`)
            }}<span v-if="tab === 'properties'">{{ selected.props.length }}</span>
          </button>
        </div>
        <div class="inspector-scroll">
          <template v-if="inspectorTab === 'overview'">
            <div
              class="object-validation"
              :class="{ violation: selected.validation === 'VIOLATION' }"
            >
              <Icon
                :name="
                  selected.validation === 'VIOLATION'
                    ? 'warning'
                    : selected.validation === 'PASS'
                      ? 'check'
                      : 'clock'
                "
                :size="17"
              />
              <div>
                <strong>{{ t(`validation.${selected.validation}`) }}</strong>
                <p>
                  {{
                    t(
                      selected.validation === 'NOT_RUN'
                        ? 'asset.notRunHint'
                        : selected.validation === 'VIOLATION'
                          ? 'asset.violationHint'
                          : 'asset.validationHint',
                    )
                  }}
                </p>
              </div>
            </div>
            <section class="inspector-section">
              <div class="section-title-line">
                <h3>{{ t('asset.properties') }}</h3>
                <button class="text-button" @click="inspectorTab = 'properties'">
                  {{ t('action.viewAll') }}<Icon name="arrow" :size="14" />
                </button>
              </div>
              <div
                v-for="field in selected.props.slice(0, 4)"
                :key="field.name"
                class="property-preview"
              >
                <span
                  >{{ localized(field.label, locale)
                  }}<small class="mono">{{ field.name }}</small></span
                ><span class="type-label mono">{{ field.datatype }}</span>
              </div>
            </section>
            <section class="inspector-section">
              <h3>{{ t('asset.definition') }}</h3>
              <p class="definition-text">
                {{ localized(selected.definition, locale) || t('asset.noDefinition') }}
              </p>
            </section>
            <section class="inspector-section">
              <h3>{{ t('asset.identifier') }}</h3>
              <div class="iri-box">
                <code>{{ selected.iri }}</code
                ><button class="icon-button" :aria-label="t('asset.copyIri')" @click="copyIri">
                  <Icon name="copy" :size="15" />
                </button>
              </div>
              <dl class="object-facts">
                <div>
                  <dt>{{ t('asset.domain') }}</dt>
                  <dd>{{ t(`domain.${selected.domain}`) }}</dd>
                </div>
                <div>
                  <dt>{{ t('asset.namespace') }}</dt>
                  <dd class="mono">{{ t('asset.namespaceValue') }}</dd>
                </div>
                <div>
                  <dt>{{ t('asset.updated') }}</dt>
                  <dd class="mono">{{ date(selected.updated) }}</dd>
                </div>
              </dl>
            </section>
          </template>
          <template v-else-if="inspectorTab === 'properties'"
            ><section class="inspector-section">
              <p class="inspector-note">{{ t('asset.propertiesHint') }}</p>
              <div v-for="field in selected.props" :key="field.name" class="property-detail">
                <div>
                  <strong>{{ localized(field.label, locale) }}</strong
                  ><span class="type-label mono">{{ field.datatype }}</span>
                </div>
                <code>{{ field.name }}</code
                ><small>{{ t(field.required ? 'asset.required' : 'asset.optional') }}</small>
              </div>
            </section></template
          >
          <template v-else
            ><section class="inspector-section">
              <p class="inspector-note">
                {{ t(publishedRevision(selected) ? 'asset.frozenHint' : 'asset.noReferences') }}
              </p>
              <div v-if="publishedRevision(selected)" class="reference-item">
                <Icon name="modeling" /><span
                  ><strong>{{ t('asset.ontologyName') }}</strong
                  ><small>{{
                    t('asset.fixedReference', { revision: publishedRevision(selected) })
                  }}</small></span
                ><button
                  class="icon-button"
                  :aria-label="t('action.openDesigner')"
                  @click="emit('navigate', 'designer')"
                >
                  <Icon name="arrow" :size="16" />
                </button>
              </div>
              <div v-if="publishedRevision(selected)" class="reference-item">
                <Icon name="extraction" /><span
                  ><strong>{{ t('asset.mappingName') }}</strong
                  ><small>{{ t('asset.mappingReference') }}</small></span
                ><button
                  class="icon-button"
                  :aria-label="t('page.mapping')"
                  @click="emit('navigate', 'mapping')"
                >
                  <Icon name="arrow" :size="16" />
                </button>
              </div></section
          ></template>
        </div>
        <footer class="inspector-actions">
          <button
            class="button button-primary"
            :disabled="!canWrite || selected.status === 'ARCHIVED'"
            @click="openEditor('EDIT')"
          >
            <Icon name="edit" :size="16" />{{
              t(selected.status === 'PUBLISHED' ? 'asset.revise' : 'asset.editDraft')
            }}</button
          ><button class="button button-quiet" @click="openEditor('DETAIL')">
            {{ t('asset.fullDetail') }}
          </button>
          <p>{{ t('asset.versionHint') }}</p>
        </footer>
      </aside>
    </div>

    <dialog ref="editor" class="asset-editor-dialog" :aria-label="t('asset.editDialog')">
      <form @submit.prevent="saveDemo">
        <header class="dialog-heading">
          <div>
            <div class="eyebrow">{{ t('asset.objectType') }}</div>
            <h2>
              {{
                t(
                  editorMode === 'DETAIL'
                    ? 'asset.detailTitle'
                    : editorMode === 'CREATE'
                      ? 'asset.create'
                      : 'asset.revisionTitle',
                  { name: selected ? name(selected) : '' },
                )
              }}
            </h2>
          </div>
          <button
            type="button"
            class="icon-button"
            :aria-label="t('action.close')"
            @click="editor?.close()"
          >
            <Icon name="close" />
          </button>
        </header>
        <div class="editor-body">
          <div class="editor-form">
            <section>
              <h3>{{ t('asset.basic') }}</h3>
              <div class="form-grid">
                <label for="asset-edit-label"
                  >{{ t('asset.chineseLabel')
                  }}<input
                    id="asset-edit-label"
                    v-model="editZh"
                    required
                    :readonly="editorMode === 'DETAIL'" /></label
                ><label for="asset-edit-english"
                  >{{ t('asset.englishLabel')
                  }}<input
                    id="asset-edit-english"
                    v-model="editEn"
                    :readonly="editorMode === 'DETAIL'" /></label
                ><label for="asset-edit-name" class="span-two"
                  >{{ t('asset.machineLabel')
                  }}<input
                    id="asset-edit-name"
                    v-model="editName"
                    :readonly="editorMode !== 'CREATE'"
                    :required="editorMode === 'CREATE'"
                    pattern="[A-Z][A-Za-z0-9]*"
                    class="mono"
                  /><small>{{ t('asset.machineHint') }}</small></label
                ><label for="asset-edit-definition" class="span-two"
                  >{{ t('asset.definition')
                  }}<textarea
                    id="asset-edit-definition"
                    v-model="editDefinition"
                    rows="3"
                    :readonly="editorMode === 'DETAIL'"
                  ></textarea>
                </label>
              </div>
            </section>
            <section v-if="selected && editorMode !== 'CREATE'">
              <h3>{{ t('asset.properties') }}</h3>
              <table class="editor-properties">
                <thead>
                  <tr>
                    <th>{{ t('asset.identity') }}</th>
                    <th>{{ t('asset.datatype') }}</th>
                    <th>{{ t('asset.constraint') }}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="field in selected.props" :key="field.name">
                    <td>
                      {{ localized(field.label, locale)
                      }}<small class="mono">{{ field.name }}</small>
                    </td>
                    <td class="mono">{{ field.datatype }}</td>
                    <td>{{ t(field.required ? 'asset.required' : 'asset.optional') }}</td>
                  </tr>
                </tbody>
              </table>
            </section>
          </div>
          <aside class="editor-context">
            <Badge :code="editorMode === 'DETAIL' ? selected?.status || 'DRAFT' : 'DRAFT'" />
            <h3>{{ t('asset.versionContext') }}</h3>
            <p>{{ t('asset.frozenHint') }}</p>
            <div
              v-if="selected && editorMode !== 'CREATE' && publishedRevision(selected)"
              class="reference-item"
            >
              <Icon name="modeling" /><span
                ><strong>{{ t('asset.ontologyName') }}</strong
                ><small>{{
                  t('asset.fixedReference', {
                    revision: selected ? publishedRevision(selected) : 0,
                  })
                }}</small></span
              >
            </div>
            <div class="object-validation">
              <Icon name="clock" />
              <div>
                <strong>{{ t('validation.NOT_RUN') }}</strong>
                <p>
                  {{
                    t(
                      editorMode !== 'CREATE' && selected && publishedRevision(selected)
                        ? 'asset.newDraftHint'
                        : 'asset.firstDraftHint',
                    )
                  }}
                </p>
              </div>
            </div>
            <p class="prototype-inline-note">{{ t('prototype.editBoundary') }}</p>
          </aside>
        </div>
        <footer class="dialog-footer">
          <span>{{ t('prototype.editBoundary') }}</span
          ><button type="button" class="button" @click="editor?.close()">
            {{ t(editorMode === 'DETAIL' ? 'action.close' : 'action.cancel') }}</button
          ><button
            v-if="editorMode === 'DETAIL'"
            type="button"
            class="button button-primary"
            :disabled="!canWrite || selected?.status === 'ARCHIVED'"
            @click="editorMode = 'EDIT'"
          >
            {{ t('asset.revise') }}</button
          ><button v-else type="submit" class="button button-primary" :disabled="!canWrite">
            {{ t('asset.saveLocalDraft') }}
          </button>
        </footer>
      </form>
    </dialog>
  </section>
</template>
