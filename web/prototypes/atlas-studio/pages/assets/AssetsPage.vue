<script setup lang="ts">
import {
  ArrowDownUp,
  ArrowUpRight,
  Boxes,
  ChevronLeft,
  ChevronRight,
  Columns3,
  Download,
  Plus,
  Search,
} from '@lucide/vue'
import { computed, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'

import { Button } from '@/components/ui/primitives/button'
import { Checkbox } from '@/components/ui/primitives/checkbox'
import { Input } from '@/components/ui/primitives/input'

import Modal from '../../components/Modal.vue'
import PageHeader from '../../components/PageHeader.vue'
import StateSurface from '../../components/StateSurface.vue'
import StatusBadge from '../../components/StatusBadge.vue'
import { demo, notify, requestLeave, SAMPLE, useDraft } from '../../state'
import {
  type AssetKind,
  assetKinds,
  type AssetRecord,
  cloneAsset,
  downloadText,
  getListState,
  kindColumns,
  records,
  rowsFor,
} from './asset-state'

const route = useRoute()
const router = useRouter()
const { t, locale } = useI18n()
const kind = computed<AssetKind>(() =>
  assetKinds.includes(route.name as AssetKind) ? (route.name as AssetKind) : 'entity-types',
)
const state = computed(() =>
  getListState(kind.value, [...kindColumns[kind.value], 'status', 'version', 'updated']),
)
const allColumns = computed(() => [
  ...kindColumns[kind.value],
  'status',
  'version',
  'updated',
  'owner',
])
const columnsOpen = ref(false)
const isAdmin = computed(() => demo.role === 'admin' && demo.scenario !== 'forbidden')
const label = (row: AssetRecord) => (locale.value.startsWith('en') ? row.enLabel : row.label)
const date = (value: string) =>
  new Intl.DateTimeFormat(locale.value, { month: 'short', day: 'numeric' }).format(new Date(value))
function cell(row: AssetRecord, key: string) {
  if (key === 'domain') return t(`p.assets.domain.${row.domain}`)
  if (key === 'properties') return row.properties.length
  if (key === 'items') return row.items?.length || 0
  if (key === 'updated') return date(row.updated)
  if (key === 'owner')
    return row.owner === '林语' ? 'Lin Yu' : row.owner === '陈知' ? 'Chen Zhi' : row.owner
  if (key === 'version') return row.version
  return row.values?.[key] ?? row[key as 'source' | 'target' | 'cardinality'] ?? t('p.assets.none')
}
const filtered = computed(() => {
  const query = state.value.search.trim().toLocaleLowerCase()
  return rowsFor(kind.value)
    .filter(
      (row) =>
        (!state.value.status || row.status === state.value.status) &&
        (!query ||
          [row.name, row.label, row.enLabel, row.domain, ...Object.values(row.values || {})]
            .join(' ')
            .toLocaleLowerCase()
            .includes(query)),
    )
    .sort((a, b) =>
      state.value.sort === 'name'
        ? a.name.localeCompare(b.name)
        : state.value.sort === 'version'
          ? b.version.localeCompare(a.version, undefined, { numeric: true })
          : b.updated.localeCompare(a.updated),
    )
})
const pages = computed(() => Math.max(1, Math.ceil(filtered.value.length / state.value.size)))
const visible = computed(() =>
  filtered.value.slice(
    (state.value.page - 1) * state.value.size,
    state.value.page * state.value.size,
  ),
)
watch(
  () => [kind.value, state.value.search, state.value.status, state.value.size, state.value.sort],
  () => {
    state.value.page = 1
  },
)
watch(pages, (n) => {
  if (state.value.page > n) state.value.page = n
})
const selected = computed(() =>
  rowsFor(kind.value).filter((row) => state.value.selected.includes(row.id)),
)
const allChecked = computed(
  () =>
    visible.value.length > 0 && visible.value.every((row) => state.value.selected.includes(row.id)),
)
function toggleRow(id: string, value: boolean | 'indeterminate') {
  state.value.selected =
    value === true
      ? [...new Set([...state.value.selected, id])]
      : state.value.selected.filter((item) => item !== id)
}
function toggleAll(value: boolean | 'indeterminate') {
  visible.value.forEach((row) => toggleRow(row.id, value))
}
function toggleColumn(key: string, value: boolean | 'indeterminate') {
  state.value.columns =
    value === true
      ? [...state.value.columns, key]
      : state.value.columns.filter((item) => item !== key)
}
const newOpen = ref(false)
const form = reactive({
  name: '',
  label: '',
  enLabel: '',
  domain: 'hr',
  extra: '',
  source: 'Employee',
  target: 'Department',
})
const blankForm = JSON.stringify(form)
const formErrors = ref<Record<string, string>>({})
const detail = ref<AssetRecord | null>(null)
const dictionaryEditing = ref(false)
const dictionaryText = ref('')
const dictionaryError = ref('')
const dirty = computed(
  () =>
    (newOpen.value && JSON.stringify(form) !== blankForm) ||
    (dictionaryEditing.value && dictionaryText.value !== detail.value?.items?.join('\n')),
)
function discard() {
  Object.assign(form, JSON.parse(blankForm))
  newOpen.value = false
  dictionaryEditing.value = false
  formErrors.value = {}
}
function createResource(): boolean {
  if (!isAdmin.value) return false
  formErrors.value = {}
  if (!form.name.trim()) formErrors.value.name = t('p.assets.errors.requiredName')
  else if (!/^[A-Z][A-Za-z0-9]*$/.test(form.name))
    formErrors.value.name = t('p.assets.errors.invalidResource')
  else if (rowsFor(kind.value).some((row) => row.name === form.name))
    formErrors.value.name = t('p.assets.errors.duplicateResource')
  if (!form.label.trim()) formErrors.value.label = t('p.assets.errors.requiredLabel')
  if (kind.value === 'namespaces' && !/^https?:\/\/[^\s]+[#/]$/.test(form.extra))
    formErrors.value.extra = t('p.assets.errors.invalidIri')
  if (kind.value === 'enum-dictionaries' && !form.extra.trim())
    formErrors.value.extra = t('p.assets.errors.oneItem')
  if (Object.keys(formErrors.value).length) return false
  if (demo.scenario === 'error' || demo.scenario === 'partial') {
    formErrors.value._form = t('p.assets.errors.simulated')
    return false
  }
  const row: AssetRecord = {
    id:
      kind.value === 'entity-types' || kind.value === 'relation-types'
        ? form.name
        : `${kind.value}-${Date.now()}`,
    name: form.name,
    label: form.label,
    enLabel: form.enLabel || form.name,
    domain: form.domain,
    status: 'DRAFT',
    version: '2.4',
    updated: new Date().toISOString(),
    owner: 'Lin Yu',
    description: '',
    properties:
      kind.value === 'entity-types'
        ? [
            {
              id: 'id',
              name: 'id',
              label: t('p.assets.propertyLabels.id'),
              type: 'string',
              required: true,
              description: '',
            },
          ]
        : [],
    values: {
      code: form.name.toUpperCase(),
      prefix: form.name.toLowerCase(),
      iri: form.extra,
      resources: 0,
      entities: 0,
      relations: 0,
      base: '2.3',
      frozen: '2.4',
      parent: 'Enterprise',
    },
  }
  if (kind.value === 'relation-types')
    Object.assign(row, { source: form.source, target: form.target, cardinality: 'N:1' })
  if (kind.value === 'enum-dictionaries')
    row.items = [
      ...new Set(
        form.extra
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean),
      ),
    ]
  if (kind.value === 'entity-types') demo.assets.unshift(row)
  else records[kind.value].unshift(row)
  state.value.search = ''
  state.value.status = 'DRAFT'
  state.value.page = 1
  if (demo.scenario === 'empty' || demo.scenario === 'no-results') demo.scenario = 'data'
  discard()
  notify(t('p.assets.created', { name: row.name }))
  return true
}
function saveDictionary(): boolean {
  if (!detail.value || !isAdmin.value) return false
  const items = dictionaryText.value
    .split('\n')
    .map((value) => value.trim())
    .filter(Boolean)
  dictionaryError.value = !items.length
    ? t('p.assets.errors.oneItem')
    : new Set(items).size !== items.length
      ? t('p.assets.errors.duplicateItem')
      : demo.scenario === 'error' || demo.scenario === 'partial'
        ? t('p.assets.errors.simulated')
        : ''
  if (dictionaryError.value) return false
  detail.value.items = items
  detail.value.status = 'DRAFT'
  detail.value.version = '2.4'
  detail.value.updated = new Date().toISOString()
  dictionaryEditing.value = false
  notify(t('p.assets.dictionarySaved'))
  return true
}
useDraft(dirty, () => (dictionaryEditing.value ? saveDictionary() : createResource()), discard)
async function closeNew(value: boolean) {
  if (value || (await requestLeave())) {
    newOpen.value = value
    if (!value) discard()
  }
}
async function closeDetail(value: boolean) {
  if (!value && (await requestLeave())) {
    dictionaryEditing.value = false
    detail.value = null
  }
}
function openDetail(row: AssetRecord) {
  if (kind.value === 'entity-types' || kind.value === 'relation-types')
    router.push({
      name: kind.value === 'entity-types' ? 'entity-detail' : 'relation-detail',
      params: { id: row.id },
    })
  else {
    detail.value = row
    dictionaryEditing.value = false
    dictionaryText.value = row.items?.join('\n') || ''
  }
}
const exportOpen = ref(false)
const exportText = ref('')
function previewExport(rows: AssetRecord[]) {
  detail.value = null
  exportText.value = JSON.stringify(
    { prototype: true, resourceKind: kind.value, resources: rows.map(cloneAsset) },
    null,
    2,
  )
  exportOpen.value = true
}
const archiveOpen = ref(false)
function archiveDrafts() {
  if (!isAdmin.value) return
  selected.value
    .filter((row) => row.status === 'DRAFT')
    .forEach((row) => {
      row.status = 'ARCHIVED'
      row.updated = new Date().toISOString()
    })
  state.value.selected = []
  archiveOpen.value = false
}
</script>

<template>
  <section class="page asset-list-page">
    <PageHeader
      :title="t(`p.assets.kinds.${kind}`)"
      :description="t(`p.assets.descriptions.${kind}`)"
      :eyebrow="t('p.assets.eyebrow')"
    >
      <Button variant="outline" @click="previewExport(filtered)"
        ><Download />{{ t('p.assets.export') }}</Button
      >
      <Button v-if="isAdmin" @click="newOpen = true"><Plus />{{ t('p.assets.create') }}</Button>
    </PageHeader>
    <div v-if="kind === 'entity-types'" class="asset-guide">
      <Boxes :size="20" />
      <div>
        <strong>{{ t('p.assets.guideTitle') }}</strong>
        <p>{{ t('p.assets.guideText') }}</p>
      </div>
      <Button
        variant="ghost"
        @click="router.push({ name: 'entity-detail', params: { id: 'Employee' } })"
        >{{ t('p.assets.openEmployee') }}<ArrowUpRight
      /></Button>
    </div>
    <div class="panel list-panel">
      <div class="toolbar asset-toolbar">
        <div class="search-control">
          <Search :size="17" /><Input
            v-model="state.search"
            :aria-label="t('p.assets.search')"
            :placeholder="t('p.assets.search')"
          />
        </div>
        <select v-model="state.status" :aria-label="t('p.assets.statusFilter')">
          <option value="">{{ t('p.assets.allStatuses') }}</option>
          <option
            v-for="status in ['DRAFT', 'PUBLISHED', 'ARCHIVED']"
            :key="status"
            :value="status"
          >
            {{ t(`p.status.${status}`) }}
          </option>
        </select>
        <label class="sort-control"
          ><ArrowDownUp :size="15" /><select v-model="state.sort" :aria-label="t('p.assets.sort')">
            <option value="updated">{{ t('p.assets.sortUpdated') }}</option>
            <option value="name">{{ t('p.assets.sortName') }}</option>
            <option value="version">{{ t('p.assets.sortVersion') }}</option>
          </select></label
        >
        <span class="toolbar-spacer" /><Button
          variant="outline"
          :aria-expanded="columnsOpen"
          @click="columnsOpen = !columnsOpen"
          ><Columns3 />{{ t('p.assets.columns') }}</Button
        >
      </div>
      <div v-if="columnsOpen" class="column-picker">
        <label v-for="key in allColumns" :key="key"
          ><Checkbox
            :model-value="state.columns.includes(key)"
            @update:model-value="toggleColumn(key, $event)"
          />{{ t(`p.assets.columnsLabels.${key}`) }}</label
        >
      </div>
      <div v-if="selected.length" class="selection-bar">
        <strong>{{ t('p.assets.selected', { count: selected.length }) }}</strong
        ><Button variant="ghost" size="sm" @click="previewExport(selected)">{{
          t('p.assets.exportSelected')
        }}</Button
        ><Button
          v-if="isAdmin"
          variant="ghost"
          size="sm"
          :disabled="!selected.some((row) => row.status === 'DRAFT')"
          @click="archiveOpen = true"
          >{{ t('p.assets.archiveDrafts') }}</Button
        ><Button variant="ghost" size="sm" @click="state.selected = []">{{
          t('p.assets.clearSelection')
        }}</Button>
      </div>
      <StateSurface :empty="filtered.length === 0">
        <div class="table-wrap">
          <table class="data-table asset-table">
            <thead>
              <tr>
                <th class="selection-cell">
                  <Checkbox
                    :model-value="allChecked"
                    :aria-label="t('p.assets.selectAll')"
                    @update:model-value="toggleAll"
                  />
                </th>
                <th>{{ t('p.assets.columnsLabels.name') }}</th>
                <th v-for="key in state.columns" :key="key">
                  {{ t(`p.assets.columnsLabels.${key}`) }}
                </th>
                <th>{{ t('p.assets.actions') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="row in visible"
                :key="row.id"
                :class="{ selected: state.selected.includes(row.id) }"
              >
                <td>
                  <Checkbox
                    :model-value="state.selected.includes(row.id)"
                    :aria-label="t('p.assets.selectRow', { name: row.name })"
                    @update:model-value="toggleRow(row.id, $event)"
                  />
                </td>
                <td class="name-cell">
                  <button class="link-button" @click="openDetail(row)">
                    {{ label(row)
                    }}<span v-if="demo.scenario === 'long'" class="long-name">{{
                      t('p.assets.longSuffix')
                    }}</span></button
                  ><span class="mono muted">{{ row.name }}</span>
                </td>
                <td
                  v-for="key in state.columns"
                  :key="key"
                  :class="{
                    mono: [
                      'iri',
                      'code',
                      'prefix',
                      'source',
                      'target',
                      'cardinality',
                      'version',
                      'frozen',
                    ].includes(key),
                  }"
                >
                  <StatusBadge v-if="key === 'status'" :status="row.status" /><span
                    v-else
                    :title="String(cell(row, key))"
                    >{{ cell(row, key) }}</span
                  >
                </td>
                <td>
                  <Button variant="ghost" size="sm" @click="openDetail(row)"
                    >{{ t('p.assets.view') }}<ArrowUpRight :size="14"
                  /></Button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </StateSurface>
      <div class="list-footer">
        <span class="muted">{{ t('p.assets.total', { count: filtered.length }) }}</span
        ><label
          >{{ t('p.assets.perPage')
          }}<select v-model.number="state.size" :aria-label="t('p.assets.perPage')">
            <option v-for="size in [5, 10, 20]" :key="size" :value="size">{{ size }}</option>
          </select></label
        >
        <div class="row">
          <Button
            variant="outline"
            size="icon-sm"
            :disabled="state.page <= 1"
            :aria-label="t('p.assets.previous')"
            @click="state.page--"
            ><ChevronLeft /></Button
          ><span>{{ t('p.assets.pageNumber', { page: state.page, pages }) }}</span
          ><Button
            variant="outline"
            size="icon-sm"
            :disabled="state.page >= pages"
            :aria-label="t('p.assets.next')"
            @click="state.page++"
            ><ChevronRight
          /></Button>
        </div>
      </div>
    </div>
    <Modal
      :open="newOpen"
      :title="t('p.assets.createTitle', { kind: t(`p.assets.kinds.${kind}`) })"
      :description="t('p.assets.createHint')"
      @update:open="closeNew"
    >
      <form id="asset-create" class="form-grid" @submit.prevent="createResource">
        <div class="field">
          <label for="asset-name">{{ t('p.assets.machineName') }}</label
          ><Input
            id="asset-name"
            v-model="form.name"
            :aria-invalid="!!formErrors.name"
            :aria-describedby="formErrors.name ? 'asset-name-error' : undefined"
            placeholder="ResourceName"
          /><small id="asset-name-error" class="field-error">{{ formErrors.name }}</small>
        </div>
        <div class="field">
          <label for="asset-label">{{ t('p.assets.zhLabel') }}</label
          ><Input id="asset-label" v-model="form.label" :aria-invalid="!!formErrors.label" /><small
            class="field-error"
            >{{ formErrors.label }}</small
          >
        </div>
        <div class="field">
          <label for="asset-en-label">{{ t('p.assets.enLabel') }}</label
          ><Input id="asset-en-label" v-model="form.enLabel" />
        </div>
        <div class="field">
          <label for="asset-domain">{{ t('p.assets.columnsLabels.domain') }}</label
          ><select id="asset-domain" v-model="form.domain">
            <option v-for="domain in ['hr', 'project', 'supply']" :key="domain" :value="domain">
              {{ t(`p.assets.domain.${domain}`) }}
            </option>
          </select>
        </div>
        <div v-if="kind === 'namespaces' || kind === 'enum-dictionaries'" class="field full-field">
          <label for="asset-extra">{{
            t(kind === 'namespaces' ? 'p.assets.columnsLabels.iri' : 'p.assets.enumValues')
          }}</label
          ><Input
            id="asset-extra"
            v-model="form.extra"
            :placeholder="
              kind === 'namespaces' ? 'https://example.org/resource#' : 'ACTIVE, INACTIVE'
            "
            :aria-invalid="!!formErrors.extra"
          /><small class="field-error">{{ formErrors.extra }}</small>
        </div>
        <template v-if="kind === 'relation-types'"
          ><div v-for="side in ['source', 'target'] as const" :key="side" class="field">
            <label :for="`asset-${side}`">{{ t(`p.assets.columnsLabels.${side}`) }}</label
            ><select :id="`asset-${side}`" v-model="form[side]">
              <option v-for="asset in demo.assets" :key="asset.id" :value="asset.name">
                {{ label(asset) }} · {{ asset.name }}
              </option>
            </select>
          </div></template
        >
        <p v-if="formErrors._form" class="callout danger full-field" role="alert">
          {{ formErrors._form }}
        </p>
      </form>
      <template #footer
        ><Button variant="outline" @click="closeNew(false)">{{ t('p.assets.cancel') }}</Button
        ><Button type="submit" form="asset-create" :disabled="!isAdmin">{{
          t('p.assets.createDraft')
        }}</Button></template
      >
    </Modal>
    <Modal
      :open="!!detail"
      :title="detail ? label(detail) : ''"
      :description="detail?.name"
      wide
      @update:open="closeDetail"
    >
      <template v-if="detail"
        ><div class="row">
          <StatusBadge :status="detail.status" /><span class="mono">{{
            t('p.assets.versionLabel', { version: detail.version })
          }}</span>
        </div>
        <div class="detail-grid">
          <div v-for="key in kindColumns[kind]" :key="key" class="detail-item">
            <span>{{ t(`p.assets.columnsLabels.${key}`) }}</span
            ><strong>{{ cell(detail, key) }}</strong>
          </div>
        </div>
        <div v-if="detail.items" class="stack">
          <h3 class="section-title">{{ t('p.assets.enumValues') }}</h3>
          <template v-if="dictionaryEditing"
            ><label for="dictionary-items">{{ t('p.assets.onePerLine') }}</label
            ><textarea
              id="dictionary-items"
              v-model="dictionaryText"
              rows="6"
              :aria-invalid="!!dictionaryError"
            />
            <p v-if="dictionaryError" class="field-error" role="alert">{{ dictionaryError }}</p>
            <Button :disabled="!isAdmin" @click="saveDictionary">{{
              t('p.assets.save')
            }}</Button></template
          ><template v-else
            ><div class="enum-items">
              <span v-for="item in detail.items" :key="item" class="mono">{{ item }}</span>
            </div>
            <Button v-if="isAdmin" variant="outline" @click="dictionaryEditing = true">{{
              t('p.assets.editDraft')
            }}</Button></template
          >
        </div>
        <div v-if="kind === 'ontologies' || kind === 'assembly-templates'" class="callout">
          <p>{{ t('p.assets.freezeHint') }}</p>
          <Button
            variant="outline"
            @click="
              router.push({
                name: 'designer',
                query: {
                  id: kind === 'ontologies' ? detail.id : SAMPLE.ontologyId,
                  template: kind === 'assembly-templates' ? detail.id : undefined,
                },
              })
            "
            >{{ t('p.assets.openDesigner') }}<ArrowUpRight
          /></Button>
        </div>
        <div v-if="kind === 'namespaces' || kind === 'domains'" class="stack">
          <h3 class="section-title">{{ t('p.assets.linkedAssets') }}</h3>
          <Button
            v-for="asset in demo.assets.filter((row) => row.domain === detail?.domain).slice(0, 4)"
            :key="asset.id"
            variant="ghost"
            @click="router.push({ name: 'entity-detail', params: { id: asset.id } })"
            >{{ label(asset) }}<span class="mono muted">{{ asset.name }}</span
            ><ArrowUpRight
          /></Button>
        </div> </template
      ><template #footer
        ><Button variant="outline" @click="closeDetail(false)">{{ t('p.assets.close') }}</Button
        ><Button
          v-if="detail && !dictionaryEditing"
          variant="outline"
          @click="previewExport([detail])"
          ><Download />{{ t('p.assets.export') }}</Button
        ></template
      >
    </Modal>
    <Modal
      :open="exportOpen"
      :title="t('p.assets.exportPreview')"
      :description="t('p.assets.simulationHint')"
      wide
      @update:open="exportOpen = $event"
    >
      <pre class="export-preview">{{ exportText }}</pre>
      <template #footer
        ><Button variant="outline" @click="exportOpen = false">{{ t('p.assets.close') }}</Button
        ><Button @click="downloadText(`${kind}.prototype.json`, exportText)"
          ><Download />{{ t('p.assets.download') }}</Button
        ></template
      ></Modal
    >
    <Modal
      :open="archiveOpen"
      :title="t('p.assets.archiveDrafts')"
      :description="t('p.assets.archiveHint')"
      @update:open="archiveOpen = $event"
      ><ul>
        <li v-for="row in selected.filter((item) => item.status === 'DRAFT')" :key="row.id">
          {{ label(row) }} · {{ row.version }}
        </li>
      </ul>
      <template #footer
        ><Button variant="outline" @click="archiveOpen = false">{{ t('p.assets.cancel') }}</Button
        ><Button variant="destructive" @click="archiveDrafts">{{
          t('p.assets.confirmArchive')
        }}</Button></template
      ></Modal
    >
  </section>
</template>

<style scoped>
.asset-list-page {
  min-width: 0;
}
.asset-list-page :deep([data-slot='input']) {
  color: var(--foreground-primary);
}
.asset-list-page :deep([data-slot='button'][data-variant='default']) {
  color: var(--action-foreground);
}
.asset-list-page :deep([data-slot='button'][data-variant='outline']) {
  background: var(--surface-panel);
  color: var(--foreground-primary);
}
.asset-guide {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 18px 20px;
  border: 1px solid var(--border-default);
  border-radius: 10px;
  background: var(--action-soft);
  margin-bottom: 20px;
}
.asset-guide > svg {
  color: var(--action-primary);
  flex-shrink: 0;
}
.asset-guide div {
  flex: 1;
}
.asset-guide p {
  margin: 4px 0 0;
  color: var(--foreground-muted);
  font-size: 13px;
}
.list-panel {
  padding: 0;
  overflow: hidden;
}
.asset-toolbar {
  padding: 16px 18px;
  flex-wrap: wrap;
}
.search-control {
  position: relative;
  width: min(340px, 100%);
}
.search-control svg {
  position: absolute;
  left: 12px;
  top: 50%;
  transform: translateY(-50%);
  color: var(--foreground-muted);
}
.search-control :deep(input) {
  padding-left: 38px;
}
.toolbar-spacer {
  flex: 1;
}
.sort-control {
  display: flex;
  gap: 8px;
  align-items: center;
  color: var(--foreground-muted);
}
select,
textarea {
  border: 1px solid var(--border-default);
  background: var(--surface-panel);
  color: var(--foreground-primary);
  border-radius: 7px;
  min-height: 36px;
  padding: 7px 10px;
  font: inherit;
}
textarea {
  width: 100%;
}
select:focus-visible,
textarea:focus-visible {
  outline: 2px solid var(--action-primary);
  outline-offset: 2px;
}
.column-picker {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  padding: 16px 20px;
  border-top: 1px solid var(--border-default);
  background: var(--surface-background);
}
.column-picker label {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
}
.selection-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  padding: 8px 18px;
  background: var(--action-soft);
}
.asset-table {
  min-width: 760px;
}
.asset-table td {
  max-width: 300px;
}
.asset-table td span[title] {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.asset-table tr.selected {
  background: var(--action-soft);
}
.selection-cell {
  width: 42px;
}
.name-cell {
  min-width: 200px;
}
.name-cell > span {
  display: block;
  font-size: 12px;
  margin-top: 3px;
}
.name-cell .link-button {
  text-align: left;
  white-space: normal;
}
.long-name {
  display: block;
  max-width: 300px;
  font-weight: normal;
  font-size: 12px;
}
.list-footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 18px;
  padding: 14px 18px;
  border-top: 1px solid var(--border-default);
  font-size: 13px;
}
.list-footer > span {
  flex: 1;
}
.list-footer label {
  display: flex;
  align-items: center;
  gap: 8px;
}
.full-field {
  grid-column: 1/-1;
}
.field-error {
  color: var(--status-violation);
  font-size: 12px;
  min-height: 16px;
}
.enum-items {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}
.enum-items span {
  padding: 8px 12px;
  background: var(--surface-background);
  border: 1px solid var(--border-default);
  border-radius: 6px;
}
.export-preview {
  max-height: 50vh;
  overflow: auto;
  padding: 18px;
  border: 1px solid var(--border-default);
  border-radius: 8px;
  background: var(--surface-background);
  font-size: 12px;
}
@media (max-width: 700px) {
  .asset-guide {
    align-items: flex-start;
    flex-wrap: wrap;
  }
  .asset-guide div {
    min-width: 200px;
  }
  .asset-toolbar {
    gap: 10px;
  }
  .search-control {
    width: 100%;
  }
  .list-footer {
    justify-content: center;
  }
  .list-footer > span {
    flex-basis: 100%;
  }
  .form-grid {
    grid-template-columns: 1fr;
  }
}
</style>
