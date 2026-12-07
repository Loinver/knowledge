<script setup lang="ts">
import { computed, h, onBeforeUnmount, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'

import type { AuditAction, AuditLog } from '@/api/auth'
import { authApi } from '@/api/auth'
import { getSessionGeneration, subscribeTokens } from '@/api/tokens'
import PageHeader from '@/components/PageHeader.vue'
import type { DataTableColumns } from '@/components/ui'
import {
  FormField,
  SearchTable,
  UiButton,
  UiCard,
  UiEmpty,
  UiSelect,
  UiTabPane,
  UiTabs,
  UiTag,
} from '@/components/ui'
import { positiveInteger } from '@/components/ui/tableTypes'
import { useApiError } from '@/composables/useApiError'
import { useListPageSize } from '@/composables/useListPageSize'
import { useAuthStore } from '@/stores/auth'
import AssetAuditLogs from '@/views/system/audit-logs/components/AssetAuditLogs.vue'

const { t, locale } = useI18n()
const { toMessage } = useApiError()
const auth = useAuthStore()

const ACTIONS: AuditAction[] = [
  'LOGIN',
  'LOGOUT',
  'REGISTER',
  'PASSWORD_CHANGED',
  'RESET_REQUESTED',
  'PASSWORD_RESET',
  'PROFILE_UPDATED',
  'ROLE_CHANGED',
  'STATUS_CHANGED',
]

const route = useRoute()
const router = useRouter()
const listPath = route.path
const { pageSize, pageSizes, resolvePageSize } = useListPageSize(
  'account-audit',
  () => route.query.page_size,
)
function routeQuery() {
  return {
    page: positiveInteger(Number(typeof route.query.page === 'string' ? route.query.page : ''), 1),
    size: resolvePageSize(route.query.page_size),
    q: typeof route.query.q === 'string' ? route.query.q : '',
    action:
      typeof route.query.action === 'string' && ACTIONS.includes(route.query.action as AuditAction)
        ? (route.query.action as AuditAction)
        : null,
  }
}
const initialQuery = routeQuery()
let restoringQuery = false
const pendingQueryWrites = new Set<string>()
function replaceQuery(location: Parameters<typeof router.replace>[0]) {
  const signature = JSON.stringify(currentQuery())
  pendingQueryWrites.add(signature)
  void router.replace(location).finally(() => pendingQueryWrites.delete(signature))
}
const items = ref<AuditLog[]>([])
const total = ref(0)
const page = ref(initialQuery.page)
const loading = ref(false)
const error = ref('')
let generation = 0
let alive = true

const query = ref(initialQuery.q)
const keyword = ref(initialQuery.q)
const actionFilter = ref<AuditAction | null>(initialQuery.action)
const listSession = ref(getSessionGeneration())
const stopListSession = subscribeTokens(() => {
  listSession.value = getSessionGeneration()
})
const listIdentity = computed(() =>
  JSON.stringify([listSession.value, auth.user?.id, auth.user?.role, auth.user?.status]),
)
const listQuery = computed(() => ({
  q: keyword.value || undefined,
  action: actionFilter.value ?? undefined,
  page: page.value,
  page_size: pageSize.value,
}))
const listKey = computed(() => JSON.stringify([listIdentity.value, listQuery.value]))
watch(
  listKey,
  () => {
    generation++
    items.value = []
    total.value = 0
    error.value = ''
    loading.value = false
  },
  { flush: 'sync' },
)
onBeforeUnmount(() => {
  alive = false
  generation++
  stopListSession()
})
const actionOptions = computed(() =>
  ACTIONS.map((value) => ({ value, label: t(`system.actions.${value}`) })),
)

const columns = computed<DataTableColumns<AuditLog>>(() => [
  { title: t('system.actor'), key: 'actor' },
  {
    title: t('system.action'),
    key: 'action',
    render: (row) => t(`system.actions.${row.action}`),
  },
  {
    title: t('system.target'),
    key: 'target',
    render: (row) => row.target ?? '-',
  },
  {
    title: t('system.result'),
    key: 'result',
    render: (row) =>
      h(
        UiTag,
        { size: 'small', type: row.result === 'OK' ? 'success' : 'error' },
        { default: () => t(`system.results.${row.result}`) },
      ),
  },
  { title: t('system.ip'), key: 'ip', render: (row) => h('code', row.ip ?? '-') },
  {
    title: t('system.time'),
    key: 'created_at',
    render: (row) =>
      new Intl.DateTimeFormat(locale.value, { dateStyle: 'short', timeStyle: 'medium' }).format(
        new Date(row.created_at),
      ),
  },
])

async function load() {
  if (!alive) return
  const request = ++generation
  const session = getSessionGeneration()
  const key = listKey.value
  const owns = () =>
    alive && request === generation && session === getSessionGeneration() && key === listKey.value
  loading.value = true
  error.value = ''
  try {
    const result = await authApi.auditLogs(listQuery.value)
    if (!owns()) return
    if (page.value > Math.max(1, Math.ceil(result.total / pageSize.value))) {
      page.value = Math.max(1, Math.ceil(result.total / pageSize.value))
      return
    }
    items.value = result.items
    total.value = result.total
  } catch (err) {
    if (owns()) error.value = toMessage(err)
  } finally {
    if (owns()) loading.value = false
  }
}

function search() {
  const next = query.value.trim()
  if (keyword.value === next && page.value === 1) void load()
  else {
    keyword.value = next
    page.value = 1
  }
}
function clearSearch() {
  query.value = ''
  search()
}
function resetSearch() {
  query.value = ''
  actionFilter.value = null
  search()
}

watch(listKey, load, { immediate: true })
watch(
  [pageSize, actionFilter],
  () => {
    if (!restoringQuery) page.value = 1
  },
  { flush: 'sync' },
)
const currentQuery = () => ({
  page: page.value,
  size: pageSize.value,
  q: keyword.value,
  action: actionFilter.value,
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
    query.value = keyword.value = next.q
    actionFilter.value = next.action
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
      page: page.value > 1 ? page.value : undefined,
      page_size: pageSize.value,
      q: keyword.value || undefined,
      action: actionFilter.value ?? undefined,
    },
  })
}
watch([page, pageSize, keyword, actionFilter], syncQuery)
</script>

<template>
  <section class="system-page audit-page">
    <PageHeader :title="t('page.systemAuditLogs')" :description="t('system.auditHint')" />
    <UiTabs class="audit-tabs" type="line" default-value="assets"
      ><UiTabPane name="assets" :tab="t('assetAudit.title')"><AssetAuditLogs /></UiTabPane
      ><UiTabPane name="account" :tab="t('assetAudit.accountTitle')">
        <UiCard size="small" class="ledger-panel"
          ><header class="ledger-heading">
            <div>
              <h2>{{ t('operationsUi.auditLedger') }}</h2>
              <p class="ledger-description">{{ t('assetAudit.accountTitle') }}</p>
            </div>
            <span v-if="!error && !loading">{{ t('assetAudit.total', { count: total }) }}</span>
          </header>

          <SearchTable
            v-model:page="page"
            v-model:query="query"
            v-model:page-size="pageSize"
            mode="remote"
            :total="total"
            :pagination="{ showSizePicker: true, pageSizes }"
            :search-placeholder="t('system.searchAuditLogs')"
            :error="error"
            size="small"
            :columns="columns"
            :rows="items"
            :loading="loading"
            :row-key="(row: AuditLog) => row.id"
            :scroll-x="820"
            @submit="search"
            @clear="clearSearch"
            @reset="resetSearch"
            @retry="load"
          >
            <template #filter
              ><div class="flex flex-wrap items-end gap-3">
                <FormField
                  :label="t('system.action')"
                  label-placement="top"
                  :label-width="72"
                  :show-feedback="false"
                >
                  <UiSelect
                    v-model:value="actionFilter"
                    :options="actionOptions"
                    clearable
                    class="filter-select"
                  />
                </FormField>
                <UiButton :loading="loading" @click="load">{{ t('graph.refresh') }}</UiButton>
              </div></template
            >
            <template #empty><UiEmpty :description="t('common.empty')" /></template>
          </SearchTable>
        </UiCard> </UiTabPane
    ></UiTabs>
  </section>
</template>

<style scoped src="../SystemWorkspace.css"></style>

<style scoped>
.filters {
  display: grid;
  grid-template-columns: minmax(180px, 2fr) auto minmax(150px, 1fr) auto;
  gap: 12px;
  align-items: end;
  margin-bottom: 20px;
  padding-bottom: 20px;
  border-bottom: 1px solid var(--border);
}
.audit-tabs {
  padding: 0;
  min-width: 0;
}
@media (max-width: 900px) {
  .filters {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 600px) {
  .filters {
    grid-template-columns: minmax(0, 1fr);
  }
}
.filter-select {
  width: 100%;
}
.pagination {
  justify-content: flex-end;
  margin-top: var(--space-4);
}
</style>
