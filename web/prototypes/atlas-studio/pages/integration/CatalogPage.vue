<script setup lang="ts">
import './integration.css'

import {
  ArrowRight,
  ChevronDown,
  Columns3,
  Database,
  FileSearch,
  FolderTree,
  Search,
  Table2,
} from '@lucide/vue'
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'

import { Button } from '@/components/ui/primitives/button'
import { Input } from '@/components/ui/primitives/input'

import PageHeader from '../../components/PageHeader.vue'
import StateSurface from '../../components/StateSurface.vue'
import { demo, SAMPLE } from '../../state'
import { catalogTables, integrationState } from './integrationState'

const { t } = useI18n()
const router = useRouter()
const route = useRoute()
const treeSearch = ref('')
const rowSearch = ref('')
const page = ref(1)
const tab = ref('fields')
const schemaOpen = ref(true)
const column = ref(String(route.query.field ?? ''))
const schemaName = 'public'
const snapshotTime = '2026-11-29 · 09:40'
const preview = computed(() => route.name === 'sample-preview')
const table = computed(() =>
  catalogTables.find(
    (item) => item.name === String(route.query.table ?? integrationState.selectedTable),
  ),
)
const sourceId = computed(() => String(route.query.source ?? SAMPLE.sourceId))
const source = computed(() => integrationState.sources.find((item) => item.id === sourceId.value))
const treeTables = computed(() =>
  catalogTables.filter((item) =>
    `${item.name} ${t(`p.integration.${item.label}`)}`
      .toLowerCase()
      .includes(treeSearch.value.toLowerCase()),
  ),
)
const dataRows = computed(() => {
  if (!table.value) return []
  const base = table.value.rows
  const all: Record<string, string | boolean | null>[] =
    demo.scenario === 'many'
      ? Array.from({ length: 72 }, (_, index) => ({
          ...base[index % base.length],
          employee_id: `EMP-${String(index + 1).padStart(3, '0')}`,
        }))
      : base
  return all.filter((row) =>
    Object.values(row).some((value) =>
      display(value).toLowerCase().includes(rowSearch.value.toLowerCase()),
    ),
  )
})
const rows = computed(() => dataRows.value.slice((page.value - 1) * 10, page.value * 10))
const selectedColumn = computed(() =>
  table.value?.columns.find((item) => item.name === column.value),
)
const translationValues = new Set([
  'personLin',
  'personChen',
  'personZhou',
  'personWu',
  'departmentRD',
  'departmentManufacturing',
  'projectAtlas',
  'roleResearch',
  'roleReview',
  'supplierPrecision',
  'documentHandbook',
])
function display(value: unknown): string {
  if (value == null) return t('p.integration.nullValue')
  if (typeof value === 'boolean')
    return t(value ? 'p.integration.trueValue' : 'p.integration.falseValue')
  if (typeof value === 'string' && translationValues.has(value)) return t(`p.integration.${value}`)
  return String(value)
}
function selectTable(name: string) {
  integrationState.selectedTable = name
  column.value = ''
  router.push({ name: route.name!, query: { source: sourceId.value, table: name } })
}
function goPreview() {
  router.push({
    name: 'sample-preview',
    query: { source: sourceId.value, table: table.value?.name },
  })
}
function map() {
  router.push({
    name: 'mapping-wizard',
    query: { source: sourceId.value, table: table.value?.name, mapping: SAMPLE.mappingId },
  })
}
watch([() => route.query.table, rowSearch, () => demo.scenario], () => {
  page.value = 1
})
watch(
  () => route.query.field,
  () => {
    column.value = String(route.query.field ?? '')
  },
)
// Shared data values stay identifiers; labels are resolved in the active locale.
const tableTitle = computed(() => (table.value ? t(`p.integration.${table.value.label}`) : ''))
const tableDescription = computed(() =>
  demo.scenario === 'long'
    ? t('p.integration.longTableDescription')
    : t('p.integration.tableDescription'),
)
</script>

<template>
  <div class="page integration-page catalog-page">
    <PageHeader
      :title="t(preview ? 'p.integration.previewTitle' : 'p.integration.catalogTitle')"
      :description="
        t(preview ? 'p.integration.previewDescription' : 'p.integration.catalogDescription')
      "
      :back="
        preview
          ? '/datasources/catalog?table=' + (table?.name ?? SAMPLE.table) + '&source=' + sourceId
          : '/datasources'
      "
      :eyebrow="t('p.integration.dataAccess')"
    >
      <Button
        v-if="table && source && demo.role === 'admin' && demo.scenario !== 'forbidden'"
        @click="map"
        ><ArrowRight />{{ t('p.integration.configureMapping') }}</Button
      >
    </PageHeader>
    <StateSurface>
      <div v-if="!source || !table" class="empty-surface">
        <FileSearch :size="32" />
        <h2>{{ t('p.integration.catalogNotFound') }}</h2>
        <Button variant="outline" @click="router.push('/datasources')">{{
          t('p.integration.returnSources')
        }}</Button>
      </div>
      <div v-else class="catalog-layout">
        <aside class="panel catalog-tree">
          <div class="tree-header">
            <FolderTree :size="17" /><strong>{{ t('p.integration.dataTree') }}</strong>
          </div>
          <div class="tree-search">
            <Search :size="14" /><Input
              v-model="treeSearch"
              :placeholder="t('p.integration.searchTables')"
              :aria-label="t('p.integration.searchTables')"
            />
          </div>
          <div class="tree-source">
            <Database :size="16" /><span>{{
              source.name === 'erp' ? t('p.integration.erp') : source.name
            }}</span>
          </div>
          <button
            class="schema-toggle"
            :aria-expanded="schemaOpen"
            @click="schemaOpen = !schemaOpen"
          >
            <ChevronDown :size="14" :class="{ rotated: !schemaOpen }" /><span class="int-code">{{
              schemaName
            }}</span
            ><span class="int-muted">{{ treeTables.length }}</span>
          </button>
          <div v-if="schemaOpen" class="tree-tables">
            <button
              v-for="item in treeTables"
              :key="item.name"
              class="tree-table"
              :class="{ selected: table.name === item.name }"
              :aria-current="table.name === item.name ? 'page' : undefined"
              @click="selectTable(item.name)"
            >
              <Table2 :size="15" />
              <div>
                <span class="int-code">{{ item.name }}</span
                ><small>{{ t(`p.integration.${item.label}`) }}</small>
              </div>
            </button>
            <p v-if="!treeTables.length" class="int-muted">
              {{ t('p.integration.noMatchingTables') }}
            </p>
          </div>
          <div class="tree-bottom int-muted">
            {{ t('p.integration.metadataSnapshot') }}
            <div class="int-code">{{ snapshotTime }}</div>
          </div>
        </aside>
        <section class="catalog-content">
          <div class="catalog-heading">
            <div>
              <div class="int-meta">
                <span>{{ source.database }}</span
                ><span>{{ '/' }}</span
                ><span>{{ schemaName }}</span>
              </div>
              <h2 class="int-title">
                <Table2 :size="20" />{{ tableTitle
                }}<span class="int-code muted">{{ table.name }}</span>
              </h2>
              <p class="muted int-break">{{ tableDescription }}</p>
            </div>
            <Button v-if="!preview" variant="outline" @click="goPreview"
              ><FileSearch />{{ t('p.integration.openPreview') }}</Button
            >
          </div>
          <div class="int-tabs" role="tablist" :aria-label="t('p.integration.catalogViews')">
            <button
              role="tab"
              :aria-selected="!preview && tab === 'fields'"
              @click="
                preview
                  ? router.push({ name: 'data-catalog', query: route.query })
                  : (tab = 'fields')
              "
            >
              <Columns3 :size="14" />{{
                t('p.integration.fieldsCount', { count: table.columns.length })
              }}</button
            ><button
              role="tab"
              :aria-selected="preview || tab === 'samples'"
              @click="preview ? undefined : (tab = 'samples')"
            >
              {{ t('p.integration.samples') }}
            </button>
          </div>
          <div v-if="!preview && tab === 'fields'" class="panel">
            <div class="table-wrap">
              <table class="int-table">
                <thead>
                  <tr>
                    <th>{{ t('p.integration.fieldName') }}</th>
                    <th>{{ t('p.integration.fieldLabel') }}</th>
                    <th>{{ t('p.integration.dataType') }}</th>
                    <th>{{ t('p.integration.required') }}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr
                    v-for="item in table.columns"
                    :key="item.name"
                    :class="{ 'int-selected': item.name === column }"
                  >
                    <td>
                      <button class="link-button int-code" @click="column = item.name">
                        {{ item.name }}
                      </button>
                    </td>
                    <td>{{ t(`p.integration.${item.label}`) }}</td>
                    <td class="int-code">{{ item.type }}</td>
                    <td>{{ t(item.required ? 'p.integration.yes' : 'p.integration.no') }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
          <div v-else class="panel">
            <div class="sample-toolbar">
              <Input
                v-model="rowSearch"
                class="int-search"
                :placeholder="t('p.integration.searchSamples')"
                :aria-label="t('p.integration.searchSamples')"
              /><span class="int-muted">{{ t('p.integration.sampleLimit') }}</span>
            </div>
            <div class="table-wrap">
              <table class="int-table sample-table">
                <thead>
                  <tr>
                    <th v-for="item in table.columns" :key="item.name">
                      <button
                        class="sample-column int-code"
                        :class="{ selected: column === item.name }"
                        @click="column = item.name"
                      >
                        {{ item.name }}
                      </button>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(row, index) in rows" :key="index">
                    <td
                      v-for="item in table.columns"
                      :key="item.name"
                      :class="{
                        'int-selected': item.name === column,
                        'int-error-cell':
                          (row[item.name] == null && item.required) ||
                          row[item.name] === 'not-a-date',
                      }"
                    >
                      <span :class="item.name === 'name' ? '' : 'int-code'">{{
                        display(row[item.name])
                      }}</span>
                    </td>
                  </tr>
                  <tr v-if="!rows.length">
                    <td :colspan="table.columns.length">{{ t('p.integration.noMatchingRows') }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div class="int-footer">
              <span>{{ t('p.integration.recordsCount', { count: dataRows.length }) }}</span>
              <div class="int-action-row">
                <Button variant="outline" size="sm" :disabled="page === 1" @click="page--">{{
                  t('p.integration.previous')
                }}</Button
                ><span>{{ t('p.integration.pageNumber', { n: page }) }}</span
                ><Button
                  variant="outline"
                  size="sm"
                  :disabled="page * 10 >= dataRows.length"
                  @click="page++"
                  >{{ t('p.integration.next') }}</Button
                >
              </div>
            </div>
          </div>
          <div v-if="selectedColumn" class="int-note column-detail">
            <div class="int-action-row">
              <Columns3 :size="16" /><strong class="int-code">{{ selectedColumn.name }}</strong
              ><span>{{ t(`p.integration.${selectedColumn.label}`) }}</span>
            </div>
            <p>
              {{
                t('p.integration.columnDetails', {
                  type: selectedColumn.type,
                  required: t(selectedColumn.required ? 'p.integration.yes' : 'p.integration.no'),
                })
              }}
            </p>
            <div class="column-examples">
              <span class="int-muted">{{ t('p.integration.sampleValues') }}</span
              ><span v-for="(row, index) in table.rows.slice(0, 3)" :key="index" class="int-code">{{
                display(row[selectedColumn.name])
              }}</span>
            </div>
          </div>
          <div
            v-if="table.name === 'employees' && (preview || tab === 'samples')"
            class="callout warning"
          >
            {{ t('p.integration.sampleQualityHint') }}
          </div>
          <p class="int-note">{{ t('p.integration.catalogMappingHint') }}</p>
        </section>
      </div>
    </StateSurface>
  </div>
</template>

<style scoped>
.catalog-layout {
  display: grid;
  grid-template-columns: 250px minmax(0, 1fr);
  gap: 24px;
}
.catalog-tree {
  padding: 0;
  overflow: hidden;
}
.tree-header,
.tree-source {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 17px 16px;
  font-size: 13px;
}
.tree-search {
  padding: 0 12px 8px;
  display: flex;
  align-items: center;
  gap: 6px;
}
.tree-source {
  margin-top: 8px;
  border-top: 1px solid var(--border-default);
  font-weight: 500;
  overflow-wrap: anywhere;
}
.schema-toggle {
  display: flex;
  width: 100%;
  gap: 9px;
  align-items: center;
  padding: 8px 18px;
  border: 0;
  background: transparent;
  color: var(--foreground-primary);
  cursor: pointer;
}
.schema-toggle .int-muted {
  margin-left: auto;
}
.rotated {
  transform: rotate(-90deg);
}
.tree-tables {
  padding: 3px 8px 14px 20px;
}
.tree-table {
  display: flex;
  gap: 9px;
  width: 100%;
  align-items: center;
  padding: 10px;
  text-align: left;
  border: 0;
  border-radius: 6px;
  color: var(--foreground-muted);
  background: transparent;
  cursor: pointer;
}
.tree-table div {
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.tree-table small {
  font-size: 12px;
}
.tree-table.selected {
  color: var(--action-primary);
  background: var(--action-soft);
}
.tree-bottom {
  border-top: 1px solid var(--border-default);
  padding: 16px;
  line-height: 1.8;
}
.catalog-content {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.catalog-heading {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  align-items: flex-start;
}
.catalog-heading h2 {
  margin-top: 10px;
}
.catalog-heading p {
  font-size: 13px;
  line-height: 1.6;
}
.int-tabs {
  margin-bottom: 0;
}
.int-tabs button {
  display: flex;
  align-items: center;
  gap: 7px;
}
.sample-toolbar {
  padding: 14px 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
}
.sample-table {
  min-width: 760px;
}
.sample-column {
  background: none;
  border: 0;
  color: inherit;
  padding: 0;
  cursor: pointer;
}
.sample-column.selected {
  color: var(--action-primary);
}
.int-error-cell {
  color: var(--status-violation);
}
.column-examples {
  display: flex;
  gap: 16px;
  flex-wrap: wrap;
}
@media (max-width: 1024px) {
  .catalog-layout {
    grid-template-columns: 210px minmax(0, 1fr);
    gap: 16px;
  }
}
@media (max-width: 760px) {
  .catalog-layout {
    grid-template-columns: 1fr;
  }
  .tree-tables {
    display: flex;
    flex-wrap: wrap;
  }
  .tree-table {
    width: auto;
  }
  .tree-bottom {
    display: none;
  }
  .catalog-heading {
    flex-wrap: wrap;
  }
}
</style>
