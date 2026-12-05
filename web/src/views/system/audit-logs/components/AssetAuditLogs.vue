<script setup lang="ts">
import { computed, h, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'

import type {
  AssetAuditAction,
  AssetAuditLog,
  AssetAuditQuery,
  AssetAuditVersion,
  AssetType,
} from '@/api/asset-audit'
import { assetAuditApi } from '@/api/asset-audit'
import { correlationId } from '@/api/errorDiagnostics'
import type { DataTableColumns } from '@/components/ui'
import {
  FormField,
  SearchPanel,
  SearchTable,
  UiButton,
  UiCard,
  UiDatePicker,
  UiEmpty,
  UiSelect,
  UiTag,
} from '@/components/ui'
import { boundedPage, positiveInteger } from '@/components/ui/tableTypes'
import { useAsyncData } from '@/composables/useAsyncData'
import { useListPageSize } from '@/composables/useListPageSize'

import { auditObjectTarget } from '../auditObjectTarget'

const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()
const actions: AssetAuditAction[] = [
  'CREATE',
  'EDIT',
  'RENAME',
  'ASSEMBLE',
  'PUBLISH',
  'UNPUBLISH',
  'DELETE',
  'SWITCH_CURRENT',
  'IMPORT',
]
const objectTypes: AssetType[] = [
  'NAMESPACE',
  'ENTITY_TYPE',
  'RELATION_TYPE',
  'BUSINESS_DOMAIN',
  'ONTOLOGY',
  'MAPPING',
  'DATASOURCE',
  'RULE',
  'ASSEMBLY_TEMPLATE',
  'ENUM_DICTIONARY',
  'STANDARD_CLAUSE',
  'GRAPH_REVISION',
]
const listPath = route.path
const { pageSize, pageSizes, resolvePageSize } = useListPageSize(
  'asset-audit',
  () => route.query.asset_page_size,
)
function routeString(key: string) {
  return typeof route.query[key] === 'string' ? (route.query[key] as string) : ''
}
function routeDate(key: string) {
  const value = routeString(key)
  return value && Number.isFinite(Date.parse(value)) ? new Date(value).toISOString() : undefined
}
function routeQuery() {
  return {
    page: positiveInteger(Number(routeString('asset_page')), 1),
    size: resolvePageSize(route.query.asset_page_size),
    q:
      typeof route.query.asset_q === 'string'
        ? route.query.asset_q
        : (correlationId(route.query.correlation) ?? ''),
    action: actions.includes(routeString('asset_action') as AssetAuditAction)
      ? (routeString('asset_action') as AssetAuditAction)
      : undefined,
    object_type: objectTypes.includes(routeString('asset_object_type') as AssetType)
      ? (routeString('asset_object_type') as AssetType)
      : undefined,
    result: ['OK', 'FAILED'].includes(routeString('asset_result'))
      ? (routeString('asset_result') as AssetAuditLog['result'])
      : undefined,
    since: routeDate('asset_since'),
    until: routeDate('asset_until'),
  }
}
const initialQuery = routeQuery()
const page = ref(initialQuery.page)
const query = ref(initialQuery.q)
const expanded = ref(false)
const action = ref<AssetAuditAction | null>(initialQuery.action ?? null)
const objectType = ref<AssetType | null>(initialQuery.object_type ?? null)
const result = ref<AssetAuditLog['result'] | null>(initialQuery.result ?? null)
const timeRange = ref<[number, number] | null>(
  initialQuery.since && initialQuery.until
    ? [Date.parse(initialQuery.since), Date.parse(initialQuery.until)]
    : null,
)
const applied = reactive<AssetAuditQuery>({
  q: initialQuery.q || undefined,
  action: initialQuery.action,
  object_type: initialQuery.object_type,
  result: initialQuery.result,
  since: initialQuery.since,
  until: initialQuery.until,
})
let restoringQuery = false
const pendingQueryWrites = new Set<string>()
function replaceQuery(location: Parameters<typeof router.replace>[0]) {
  const signature = JSON.stringify(currentQuery())
  pendingQueryWrites.add(signature)
  void router.replace(location).finally(() => pendingQueryWrites.delete(signature))
}
watch(
  pageSize,
  () => {
    if (!restoringQuery) page.value = 1
  },
  { flush: 'sync' },
)
const { data, error, loading, reload } = useAsyncData((signal) => {
  const requestedPage = page.value
  const size = pageSize.value
  return assetAuditApi
    .page({ ...applied, page: requestedPage, page_size: size }, signal)
    .then((response) => {
      if (!signal.aborted) page.value = boundedPage(requestedPage, response.total, size)
      return response
    })
})
const currentQuery = () => ({
  page: page.value,
  size: pageSize.value,
  q: applied.q ?? '',
  action: applied.action,
  object_type: applied.object_type,
  result: applied.result,
  since: applied.since,
  until: applied.until,
})
watch(
  () => route.query,
  () => {
    if (route.path !== listPath) return
    const next = routeQuery()
    if (pendingQueryWrites.delete(JSON.stringify(next))) {
      syncQuery()
      return
    }
    if (JSON.stringify(next) === JSON.stringify(currentQuery())) return
    restoringQuery = true
    page.value = next.page
    pageSize.value = next.size
    query.value = next.q
    action.value = next.action ?? null
    objectType.value = next.object_type ?? null
    result.value = next.result ?? null
    timeRange.value =
      next.since && next.until ? [Date.parse(next.since), Date.parse(next.until)] : null
    Object.assign(applied, {
      q: next.q || undefined,
      action: next.action,
      object_type: next.object_type,
      result: next.result,
      since: next.since,
      until: next.until,
    })
    restoringQuery = false
  },
  { flush: 'sync' },
)
function syncQuery() {
  if (route.path !== listPath || JSON.stringify(routeQuery()) === JSON.stringify(currentQuery()))
    return
  replaceQuery({
    query: {
      ...route.query,
      asset_page: page.value > 1 ? page.value : undefined,
      asset_page_size: pageSize.value,
      asset_q: applied.q ?? '',
      asset_action: applied.action,
      asset_object_type: applied.object_type,
      asset_result: applied.result,
      asset_since: applied.since,
      asset_until: applied.until,
    },
  })
}
watch(currentQuery, syncQuery)
const actionOptions = computed(() =>
  actions.map((value) => ({
    value,
    label: t(`assetAudit.actions.${value}`),
  })),
)
const objectOptions = computed(() =>
  objectTypes.map((value) => ({
    value,
    label: t(`assetAudit.objects.${value}`),
  })),
)
const resultOptions = computed(() =>
  ['OK', 'FAILED'].map((value) => ({
    value,
    label: t(`system.results.${value}`),
  })),
)

function versionText(version: AssetAuditVersion | null) {
  if (!version) return t('assetAudit.unavailable')
  const parts = Object.entries(version)
    .filter(([, value]) => value !== null && value !== undefined)
    .map(([key, value]) => `${t(`assetAudit.versions.${key}`)}: ${value}`)
  return parts.length ? parts.join(' · ') : t('assetAudit.unversioned')
}

const columns = computed<DataTableColumns<AssetAuditLog>>(() => [
  {
    title: t('system.time'),
    key: 'created_at',
    width: 180,
    render: (row) =>
      new Intl.DateTimeFormat(locale.value, {
        dateStyle: 'short',
        timeStyle: 'medium',
      }).format(new Date(row.created_at)),
  },
  {
    title: t('assetAudit.actorId'),
    key: 'actor_id',
    width: 275,
    render: (row) => h('code', row.actor_id),
  },
  {
    title: t('system.action'),
    key: 'action',
    width: 130,
    render: (row) => t(`assetAudit.actions.${row.action}`),
  },
  {
    title: t('assetAudit.object'),
    key: 'object_type',
    width: 180,
    render: (row) =>
      h('div', { class: 'system-object' }, [
        h('strong', t(`assetAudit.objects.${row.object_type}`)),
        h('code', row.object_id ?? t('assetAudit.unassigned')),
        auditObjectTarget(row)
          ? h(
              UiButton,
              { size: 'small', onClick: () => router.push(auditObjectTarget(row)!) },
              { default: () => t('assetAudit.openCurrent') },
            )
          : h(
              'span',
              { class: 'ledger-description' },
              t(
                row.action === 'DELETE' && row.result === 'OK'
                  ? 'assetAudit.deletedObject'
                  : 'assetAudit.noObjectDestination',
              ),
            ),
      ]),
  },
  {
    title: t('assetAudit.before'),
    key: 'version_before',
    width: 210,
    render: (row) => versionText(row.version_before),
  },
  {
    title: t('assetAudit.after'),
    key: 'version_after',
    width: 210,
    render: (row) => versionText(row.version_after),
  },
  {
    title: t('system.result'),
    key: 'result',
    width: 100,
    render: (row) =>
      h(
        UiTag,
        { size: 'small', type: row.result === 'OK' ? 'success' : 'error' },
        {
          default: () => t(`system.results.${row.result}`),
        },
      ),
  },
  {
    title: t('assetAudit.errorCode'),
    key: 'error_code',
    width: 220,
    render: (row) => row.error_code ?? '-',
  },
  {
    title: t('assetAudit.correlationId'),
    key: 'correlation_id',
    width: 275,
    render: (row) => h('code', row.correlation_id),
  },
])

function search() {
  Object.assign(applied, {
    q: query.value.trim() || undefined,
    action: action.value ?? undefined,
    object_type: objectType.value ?? undefined,
    result: result.value ?? undefined,
    since: timeRange.value ? new Date(timeRange.value[0]).toISOString() : undefined,
    until: timeRange.value ? new Date(timeRange.value[1]).toISOString() : undefined,
  })
  page.value = 1
  reload()
}

function clearSearch() {
  query.value = ''
  search()
}

function reset() {
  query.value = ''
  action.value = null
  objectType.value = null
  result.value = null
  timeRange.value = null
  search()
}
</script>

<template>
  <UiCard size="small" class="asset-audit ledger-panel"
    ><header class="ledger-heading">
      <h2>{{ t('assetAudit.title') }}</h2>
      <span v-if="data && !loading">{{ t('assetAudit.total', { count: data.total }) }}</span>
    </header>
    <p class="ledger-description">{{ t('assetAudit.openCurrentHint') }}</p>

    <SearchTable
      v-model:page="page"
      v-model:page-size="pageSize"
      :searchable="false"
      mode="remote"
      :total="data?.total ?? 0"
      :pagination="{ showSizePicker: true, pageSizes }"
      :error="error"
      size="small"
      :columns="columns"
      :rows="data?.items ?? []"
      :loading="loading"
      :row-key="(row: AssetAuditLog) => row.id"
      :scroll-x="1750"
      @retry="reload"
    >
      <template #search
        ><SearchPanel
          v-model:query="query"
          v-model:expanded="expanded"
          :loading="loading"
          :placeholder="t('assetAudit.searchHint')"
          @submit="search"
          @clear="clearSearch"
          @reset="reset"
          ><template #filter
            ><div class="flex flex-wrap items-end gap-3">
              <FormField :label="t('system.action')" :show-feedback="false">
                <UiSelect
                  v-model:value="action"
                  :aria-label="t('system.action')"
                  :options="actionOptions"
                  clearable
                />
              </FormField>
              <FormField :label="t('assetAudit.objectType')" :show-feedback="false">
                <UiSelect
                  v-model:value="objectType"
                  :aria-label="t('assetAudit.objectType')"
                  :options="objectOptions"
                  clearable
                />
              </FormField>
              <div class="filter-actions">
                <UiButton :loading="loading" @click="reload">{{ t('graph.refresh') }}</UiButton>
              </div>
            </div></template
          >
          <template #advanced>
            <div class="audit-advanced-filters">
              <FormField :label="t('system.result')" :show-feedback="false">
                <UiSelect
                  v-model:value="result"
                  :aria-label="t('system.result')"
                  :options="resultOptions"
                  clearable
                />
              </FormField>
              <FormField
                :label="t('assetAudit.timeRange')"
                :show-feedback="false"
                class="time-filter"
              >
                <UiDatePicker
                  v-model:value="timeRange"
                  type="datetimerange"
                  :aria-label="t('assetAudit.timeRange')"
                  clearable
                />
              </FormField>
            </div> </template></SearchPanel
      ></template>
      <template #empty
        ><UiEmpty :description="error ? t('assetAudit.loadFailed') : t('assetAudit.empty')"
      /></template>
    </SearchTable>
    <details class="audit-explanation">
      <summary>{{ t('assetAudit.title') }}</summary>
      <p>{{ t('assetAudit.hint') }}</p>
    </details>
  </UiCard>
</template>

<style scoped src="../../SystemWorkspace.css"></style>

<style scoped>
.asset-audit {
  margin-bottom: var(--space-4);
}
.audit-advanced-filters {
  display: flex;
  flex-wrap: wrap;
  align-items: end;
  gap: 16px;
}
.audit-advanced-filters .time-filter {
  flex: 1 1 320px;
  min-width: 0;
}
.audit-explanation {
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid var(--border-muted);
  font-size: var(--font-small);
  color: var(--foreground-muted);
}
.audit-explanation summary {
  cursor: pointer;
}
.audit-explanation p {
  line-height: 1.7;
}
.audit-hint {
  margin-top: 0;
  color: var(--text-secondary);
}
.audit-filters {
  display: grid;
  grid-template-columns: minmax(210px, 2fr) repeat(3, minmax(140px, 1fr));
  gap: var(--space-3);
  margin-bottom: var(--space-4);
  padding-bottom: 20px;
  border-bottom: 1px solid var(--border);
}
.time-filter {
  grid-column: span 2;
}
.time-filter :deep(.ui-date-picker) {
  width: 100%;
}
.filter-actions {
  display: flex;
  align-items: end;
  gap: var(--space-2);
  grid-column: span 2;
}
.audit-error {
  margin-bottom: var(--space-3);
}
.audit-pagination {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--space-3);
  margin-top: var(--space-4);
}
@media (max-width: 900px) {
  .audit-filters {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 560px) {
  .audit-filters {
    grid-template-columns: minmax(0, 1fr);
  }
  .time-filter,
  .filter-actions {
    grid-column: auto;
  }
  .filter-actions {
    flex-wrap: wrap;
  }
}
</style>
