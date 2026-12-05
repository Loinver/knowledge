<script setup lang="ts">
import '../integration.css'

import { useIntervalFn, useMediaQuery } from '@vueuse/core'
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, useRoute, useRouter } from 'vue-router'

import type { ExtractionRun } from '@/api/extraction'
import { extractionApi } from '@/api/extraction'
import type { components } from '@/api/schema'
import SearchTable from '@/components/business/SearchTable.vue'
import PageHeader from '@/components/PageHeader.vue'
import type { DataTableColumns } from '@/components/ui'
import {
  ListPanel,
  RowActions,
  TableToolbar,
  UiAlert,
  UiButton,
  UiDrawer,
  UiSelect,
  UiSpin,
  UiTag,
} from '@/components/ui'
import { positiveInteger } from '@/components/ui/tableTypes'
import { useApiError } from '@/composables/useApiError'
import { useListPageSize } from '@/composables/useListPageSize'
import FrozenMappingCanvas from '@/views/data-integration/components/FrozenMappingCanvas.vue'

import RunQuarantine from './components/RunQuarantine.vue'

const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()
const listPath = route.path
const { toMessage } = useApiError()
const { pageSize, pageSizes, resolvePageSize } = useListPageSize(
  'extraction-runs',
  () => route.query.page_size,
)
function routeQuery() {
  return {
    page: positiveInteger(Number(typeof route.query.page === 'string' ? route.query.page : ''), 1),
    size: resolvePageSize(route.query.page_size),
    status:
      typeof route.query.status === 'string' &&
      ['ALL', 'SUCCESS', 'PARTIAL', 'FAILED', 'CANCELLED', 'UNFINISHED'].includes(
        route.query.status,
      )
        ? route.query.status
        : 'ALL',
  }
}
const initialQuery = routeQuery()
const page = ref(initialQuery.page)
const statusFilter = ref(initialQuery.status)
const data = ref<ExtractionRun[] | null>(null)
const error = ref('')
const loading = ref(false)
const hasNext = ref(false)
const emptyTail = ref(false)
let listController: AbortController | undefined
let alive = true
let restoringQuery = false
let acceptedKey = ''
const pendingQueryWrites = new Set<string>()
function replaceQuery(location: Parameters<typeof router.replace>[0]) {
  const signature = JSON.stringify(currentQuery())
  pendingQueryWrites.add(signature)
  void router.replace(location).finally(() => pendingQueryWrites.delete(signature))
}
let previousBatch: { page: number; size: number; rows: ExtractionRun[] } | undefined
const batchKey = () => `${page.value}:${pageSize.value}`
watch(
  pageSize,
  () => {
    if (!restoringQuery) page.value = 1
    previousBatch = undefined
  },
  { flush: 'sync' },
)
watch(
  [page, pageSize],
  () => {
    listController?.abort()
  },
  { flush: 'sync' },
)
async function reload() {
  listController?.abort()
  const request = new AbortController()
  listController = request
  const requestedPage = page.value
  const size = pageSize.value
  const owns = () => alive && !request.signal.aborted && listController === request
  loading.value = true
  error.value = ''
  emptyTail.value = false
  data.value = null
  hasNext.value = false
  try {
    const rows = await extractionApi.list(requestedPage, request.signal, size)
    if (!owns()) return
    if (
      !rows.length &&
      previousBatch?.page === requestedPage - 1 &&
      previousBatch.size === size &&
      previousBatch.rows.length === size
    ) {
      // Reuse the successful batch once. Do not refetch an exact-multiple empty tail in a loop.
      acceptedKey = `${previousBatch.page}:${size}`
      data.value = previousBatch.rows
      emptyTail.value = true
      loading.value = false
      page.value = previousBatch.page
      return
    }
    data.value = rows
    hasNext.value = rows.length === size
    if (rows.length) previousBatch = { page: requestedPage, size, rows }
  } catch (cause) {
    if (owns()) error.value = toMessage(cause)
  } finally {
    if (owns()) loading.value = false
  }
}
watch(
  [page, pageSize],
  () => {
    if (batchKey() === acceptedKey) acceptedKey = ''
    else void reload()
  },
  { immediate: true },
)
const currentQuery = () => ({ page: page.value, size: pageSize.value, status: statusFilter.value })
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
    acceptedKey = ''
    restoringQuery = true
    page.value = next.page
    pageSize.value = next.size
    statusFilter.value = next.status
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
      status: statusFilter.value === 'ALL' ? undefined : statusFilter.value,
    },
  })
}
watch([page, pageSize, statusFilter], syncQuery)
const filteredRuns = computed(() =>
  (data.value ?? []).filter(
    (run) =>
      statusFilter.value === 'ALL' ||
      (statusFilter.value === 'UNFINISHED'
        ? !run.finished_at
        : !!run.finished_at && run.status === statusFilter.value),
  ),
)
const columns = computed<DataTableColumns<ExtractionRun>>(() => [
  { key: 'id', title: t('graph.run'), width: 130, format: 'raw' },
  { key: 'mapping_revision_id', title: t('runs.mappingRevision'), width: 150, format: 'raw' },
  { key: 'status', title: t('common.status'), width: 130 },
  { key: 'started_at', title: t('runs.startedAt'), width: 210 },
  { key: 'finished_at', title: t('runs.finishedAt'), width: 210 },
  { key: 'actions', title: t('runs.report'), width: 200, fixed: 'right' },
])
const numberFormat = computed(() => new Intl.NumberFormat(locale.value))
const downloading = ref<number | null>(null)
const downloadError = ref('')
const showSummary = ref(false)
const narrow = useMediaQuery('(max-width: 1100px)')
let summaryOrigin: HTMLElement | null = null
const showQuarantine = ref(false)
const selectedRun = ref<ExtractionRun | null>(null)
const selectedId = ref<number | null>(null)
const report = ref<components['schemas']['ExtractionRunExport'] | null>(null)
const reportError = ref('')
const reportLoading = ref(false)
let reportController: AbortController | undefined
const counts = computed(() => report.value?.counts ?? selectedRun.value?.counts ?? {})
const finishedAt = computed(() =>
  report.value ? report.value.finished_at : selectedRun.value?.finished_at,
)
const runStatus = computed(() =>
  finishedAt.value ? (report.value?.status ?? selectedRun.value?.status ?? '') : 'UNFINISHED',
)
const countKeys = ['entity_count', 'triple_count', 'quarantine_count'] as const
function countValue(key: string): string {
  return typeof counts.value[key] === 'number'
    ? new Intl.NumberFormat(locale.value).format(counts.value[key] as number)
    : t('extractionUi.notRecorded')
}
function openQuarantine(run: ExtractionRun): void {
  void openSummary(run.id, run)
  showQuarantine.value = true
}
async function openSummary(id: number, run?: ExtractionRun, refresh = false): Promise<void> {
  if (!showSummary.value && typeof document !== 'undefined')
    summaryOrigin = document.activeElement instanceof HTMLElement ? document.activeElement : null
  reportController?.abort()
  const request = new AbortController()
  reportController = request
  selectedId.value = id
  if (!refresh) {
    showQuarantine.value = false
    selectedRun.value = run ?? null
    report.value = null
  }
  reportError.value = ''
  reportLoading.value = true
  showSummary.value = true
  try {
    const blob = await extractionApi.exportRun(id, request.signal)
    const result = JSON.parse(await blob.text()) as components['schemas']['ExtractionRunExport']
    if (request.signal.aborted) return
    if (result.run_id !== id) throw { code: 'KG.INVALID_REQUEST' }
    report.value = result
  } catch (cause) {
    if (!request.signal.aborted) reportError.value = toMessage(cause)
  } finally {
    if (!request.signal.aborted) reportLoading.value = false
  }
}
useIntervalFn(() => {
  if (
    showSummary.value &&
    selectedId.value &&
    runStatus.value === 'UNFINISHED' &&
    !reportLoading.value &&
    !document.hidden
  ) {
    void openSummary(selectedId.value, undefined, true)
  }
}, 2000)
watch(
  showSummary,
  (open) => {
    if (!open) {
      reportController?.abort()
      void nextTick(() => summaryOrigin?.isConnected && summaryOrigin.focus())
    }
  },
  { flush: 'sync' },
)
watch(
  () => route?.query.run,
  (value) => {
    const id = Number(value)
    if (Number.isInteger(id) && id > 0) void openSummary(id)
  },
  { immediate: true },
)
const controller = new AbortController()
onBeforeUnmount(() => {
  alive = false
  listController?.abort()
  controller.abort()
  reportController?.abort()
})
const dateFormat = computed(
  () => new Intl.DateTimeFormat(locale.value, { dateStyle: 'medium', timeStyle: 'short' }),
)

function formatTime(value: string) {
  // Existing SQLite list responses omit the offset even though stored times are UTC.
  const timestamp = /(?:Z|[+-]\d{2}:\d{2})$/i.test(value) ? value : `${value}Z`
  return dateFormat.value.format(new Date(timestamp))
}

async function download(id: number) {
  if (downloading.value !== null) return
  downloading.value = id
  downloadError.value = ''
  try {
    const blob = await extractionApi.exportRun(id, controller.signal)
    if (controller.signal.aborted) return
    const url = URL.createObjectURL(blob)
    try {
      const link = document.createElement('a')
      link.href = url
      link.download = `run-${id}.json`
      link.click()
    } finally {
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    }
  } catch (err: unknown) {
    if (!controller.signal.aborted) {
      downloadError.value = toMessage(err)
    }
  } finally {
    downloading.value = null
  }
}
</script>

<template>
  <section class="integration-page runs-page">
    <PageHeader :title="t('page.extractionRuns')">
      <template #actions>
        <UiButton :disabled="loading" @click="reload">{{ t('graph.refresh') }}</UiButton>
      </template>
    </PageHeader>
    <UiAlert v-if="downloadError" type="error">
      {{ downloadError }}
    </UiAlert>
    <div class="runs-workspace" :class="{ 'has-selection': showSummary }">
      <ListPanel class="integration-ledger">
        <template #header>
          <nav class="integration-status-tabs" :aria-label="t('common.status')">
            <button
              v-for="status in ['ALL', 'SUCCESS', 'PARTIAL', 'FAILED', 'CANCELLED', 'UNFINISHED']"
              :key="status"
              type="button"
              :aria-pressed="statusFilter === status"
              :class="{ active: statusFilter === status }"
              @click="statusFilter = status"
            >
              {{
                status === 'ALL'
                  ? t('dataAccess.redesign.allStatuses')
                  : status === 'UNFINISHED'
                    ? t('runs.unfinished')
                    : t(`runs.statuses.${status}`)
              }}
              <span>{{
                loading || error
                  ? t('common.noneValue')
                  : numberFormat.format(
                      (data ?? []).filter(
                        (run) =>
                          status === 'ALL' ||
                          (status === 'UNFINISHED'
                            ? !run.finished_at
                            : !!run.finished_at && run.status === status),
                      ).length,
                    )
              }}</span>
            </button>
          </nav>
        </template>
        <template #summary>
          <TableToolbar :loading="loading">
            <template #summary
              ><h2>{{ t('runs.report') }}</h2></template
            >
            <template #actions
              ><span
                >{{ t('dataAccess.redesign.pageFilter') }} ·
                {{ t('runs.page', { page: numberFormat.format(page) }) }}</span
              ></template
            >
          </TableToolbar>
          <p v-if="data && !loading && !error" class="integration-caption" role="status">
            {{
              t('runs.batchScope', {
                count: numberFormat.format(data.length),
                matched: numberFormat.format(filteredRuns.length),
              })
            }}
          </p>
          <UiAlert v-if="emptyTail" type="info" role="status">{{ t('runs.emptyTail') }}</UiAlert>
        </template>
        <SearchTable
          :rows="filteredRuns"
          :columns="columns"
          row-key="id"
          mode="none"
          :searchable="false"
          :loading="loading"
          :error="error"
          :label="t('runs.report')"
          :empty-text="t('runs.empty')"
          :scroll-x="1030"
          :selection="selectedId === null ? [] : [selectedId]"
          @retry="reload"
        >
          <template #toolbar />
          <template #cell-id="{ row }">
            <UiButton text type="primary" @click="openSummary(row.id, row)">{{
              t('extractionUi.runTitle', { id: row.id })
            }}</UiButton>
          </template>
          <template #cell-status="{ row }">
            <UiTag
              :type="
                row.finished_at && row.status === 'SUCCESS'
                  ? 'success'
                  : row.finished_at && row.status === 'FAILED'
                    ? 'error'
                    : row.finished_at && row.status === 'PARTIAL'
                      ? 'warning'
                      : 'default'
              "
              >{{
                row.finished_at
                  ? t('runs.statuses.' + row.status, row.status)
                  : t('runs.unfinished')
              }}</UiTag
            >
          </template>
          <template #cell-started_at="{ row }">{{ formatTime(row.started_at) }}</template>
          <template #cell-finished_at="{ row }">{{
            row.finished_at ? formatTime(row.finished_at) : t('common.noneValue')
          }}</template>
          <template #cell-actions="{ row }">
            <RowActions :row="row">
              <UiButton text type="primary" @click="openSummary(row.id, row)">{{
                t('extractionUi.summary')
              }}</UiButton>
              <UiButton
                v-if="
                  row.finished_at &&
                  (row.status === 'PARTIAL' ||
                    row.status === 'FAILED' ||
                    Number(row.counts?.quarantine_count) > 0)
                "
                text
                type="warning"
                @click="openQuarantine(row)"
                >{{ t('extractionUi.counts.quarantine_count') }}</UiButton
              >
              <UiButton
                quaternary
                :disabled="downloading !== null"
                :loading="downloading === row.id"
                @click="download(row.id)"
                >{{ t('runs.download') }}</UiButton
              >
            </RowActions>
          </template>
        </SearchTable>
        <template #footer>
          <nav class="integration-pager" :aria-label="t('page.extractionRuns')">
            <span>{{ t('ds.pagination.pageSize') }}</span>
            <UiSelect
              v-model:value="pageSize"
              :options="pageSizes.map((value) => ({ label: numberFormat.format(value), value }))"
              :aria-label="t('ds.pagination.pageSize')"
              :disabled="loading"
            />
            <UiButton :disabled="loading || page === 1" @click="page--">
              {{ t('runs.previous') }}
            </UiButton>
            <span aria-live="polite">{{
              t('runs.page', { page: numberFormat.format(page) })
            }}</span>
            <UiButton :disabled="loading || !!error || !hasNext" @click="page++">
              {{ t('runs.next') }}
            </UiButton>
          </nav>
          <p class="integration-caption">{{ t('runs.batchHint') }}</p>
          <p class="integration-caption">{{ t('runs.exportNote') }}</p>
        </template>
      </ListPanel>
      <component
        :is="narrow ? UiDrawer : 'aside'"
        v-if="showSummary"
        :show="narrow"
        width="min(1060px, 100vw)"
        class="run-inspector"
        :aria-label="t('extractionUi.runTitle', { id: selectedId })"
        @update:show="!$event && (showSummary = false)"
      >
        <header class="run-inspector-heading">
          <h2>{{ t('extractionUi.runTitle', { id: selectedId }) }}</h2>
          <UiButton size="small" quaternary @click="showSummary = false">{{
            t('common.close')
          }}</UiButton>
        </header>
        <UiSpin :show="reportLoading" :aria-busy="reportLoading">
          <div class="summary-content">
            <UiAlert v-if="reportError" type="error"
              >{{ reportError
              }}<UiButton
                :disabled="reportLoading"
                @click="openSummary(selectedId!, selectedRun ?? undefined)"
                >{{ t('extractionUi.retry') }}</UiButton
              ></UiAlert
            >
            <template v-if="report || selectedRun">
              <FrozenMappingCanvas
                :revision-id="(report?.mapping_revision_id ?? selectedRun?.mapping_revision_id)!"
                :run-id="selectedId"
                :execution-status="runStatus"
                :progress="counts"
              />
              <UiTag
                :type="
                  runStatus === 'SUCCESS'
                    ? 'success'
                    : runStatus === 'FAILED'
                      ? 'error'
                      : runStatus === 'PARTIAL'
                        ? 'warning'
                        : 'default'
                "
                >{{
                  runStatus === 'UNFINISHED'
                    ? t('runs.unfinished')
                    : t(`runs.statuses.${runStatus}`, runStatus)
                }}</UiTag
              >
              <UiAlert v-if="['FAILED', 'CANCELLED'].includes(runStatus)" type="warning">{{
                t('extractionUi.resultProtected')
              }}</UiAlert>
              <ol class="run-milestones" :aria-label="t('runWorkbench.recordedStages')">
                <li>
                  <span>{{ t('runs.startedAt') }}</span
                  ><strong>{{
                    report?.started_at || selectedRun?.started_at
                      ? formatTime((report?.started_at ?? selectedRun?.started_at)!)
                      : t('extractionUi.notRecorded')
                  }}</strong>
                </li>
                <li>
                  <span>{{ t('runs.finishedAt') }}</span
                  ><strong>{{ finishedAt ? formatTime(finishedAt) : t('runs.unfinished') }}</strong>
                </li>
                <li>
                  <span>{{ t('extractionUi.publication') }}</span
                  ><strong>{{
                    reportLoading || reportError
                      ? t('extractionUi.notRecorded')
                      : report?.publication
                        ? t('graph.resultSet', { id: report.publication.graph_revision_id })
                        : t('runWorkbench.notPublished')
                  }}</strong>
                </li>
              </ol>
              <p class="hint">{{ t('runWorkbench.stageScope') }}</p>
              <div class="count-grid">
                <div v-for="key in countKeys" :key="key" class="count">
                  <strong>{{ countValue(key) }}</strong
                  ><span>{{ t(`extractionUi.counts.${key}`) }}</span>
                </div>
              </div>
              <h3>{{ t('extractionUi.versionChain') }}</h3>
              <dl>
                <dt>{{ t('runs.mappingRevision') }}</dt>
                <dd>
                  {{
                    report?.mapping_revision_id ??
                    selectedRun?.mapping_revision_id ??
                    t('extractionUi.notRecorded')
                  }}
                </dd>
                <dt>{{ t('dataAccess.mapping.ontologyRevision') }}</dt>
                <dd>
                  {{
                    report?.ontology_revision ??
                    selectedRun?.cfg_snapshot?.onto_version ??
                    t('extractionUi.notRecorded')
                  }}
                </dd>
                <dt>{{ t('tasks.datasource') }}</dt>
                <dd>
                  {{
                    report?.datasource_id ??
                    selectedRun?.cfg_snapshot?.datasource_id ??
                    t('extractionUi.notRecorded')
                  }}
                </dd>
                <dt>{{ t('runs.startedAt') }}</dt>
                <dd>
                  {{
                    report?.started_at || selectedRun?.started_at
                      ? formatTime((report?.started_at ?? selectedRun?.started_at)!)
                      : t('extractionUi.notRecorded')
                  }}
                </dd>
                <dt>{{ t('runs.finishedAt') }}</dt>
                <dd>{{ finishedAt ? formatTime(finishedAt) : t('runs.unfinished') }}</dd>
              </dl>
              <h3>{{ t('extractionUi.publication') }}</h3>
              <div v-if="report?.publication" class="publication">
                <strong>{{
                  t('graph.resultSet', { id: report.publication.graph_revision_id })
                }}</strong>
                <time :datetime="report.publication.published_at">{{
                  formatTime(report.publication.published_at)
                }}</time>
                <p class="hint">{{ t('graph.history') }}</p>
                <RouterLink
                  :to="{
                    name: 'graph-browse',
                    query: {
                      graph: report.publication.graph_revision_id,
                      kbReturn: route.query.kbReturn,
                    },
                  }"
                  >{{ t('page.graphBrowse') }}</RouterLink
                >
                <RouterLink
                  :to="{
                    name: 'graph-entities',
                    query: {
                      graph: report.publication.graph_revision_id,
                      kbReturn: route.query.kbReturn,
                    },
                  }"
                  >{{ t('page.graphEntities') }}</RouterLink
                >
              </div>
              <UiAlert v-else-if="!reportLoading && !reportError" type="info">{{
                t('extractionUi.noPublication')
              }}</UiAlert>
              <p class="hint">{{ t('extractionUi.reportScope') }}</p>
              <details v-if="report">
                <summary>{{ t('extractionUi.reportDetails') }}</summary>
                <pre>{{ JSON.stringify(report, null, 2) }}</pre>
              </details>
              <section class="quarantine-section">
                <div class="integration-panel-heading">
                  <h3>{{ t('extractionUi.counts.quarantine_count') }}</h3>
                  <UiButton
                    :disabled="selectedId === null"
                    :aria-expanded="showQuarantine"
                    @click="showQuarantine = !showQuarantine"
                    >{{ t(showQuarantine ? 'common.close' : 'extractionUi.summary') }}</UiButton
                  >
                </div>
                <RunQuarantine
                  v-if="showQuarantine && selectedId !== null"
                  :key="selectedId"
                  :run-id="selectedId"
                />
              </section>
            </template>
          </div>
        </UiSpin>
        <footer class="run-inspector-footer">
          <UiButton
            :disabled="selectedId === null || downloading !== null"
            :loading="downloading === selectedId"
            @click="download(selectedId!)"
            >{{ t('runs.download') }}</UiButton
          >
        </footer>
      </component>
    </div>
  </section>
</template>

<style scoped>
.runs-page {
  display: grid;
  gap: 16px;
}
.runs-workspace {
  display: grid;
  min-width: 0;
  gap: 16px;
  align-items: start;
}
.runs-workspace.has-selection {
  grid-template-columns: minmax(0, 0.85fr) minmax(0, 1.15fr);
}
.run-inspector {
  min-width: 0;
  border: 1px solid var(--border-muted);
  border-radius: var(--radius-panel);
  background: var(--surface-panel);
  overflow: auto;
  max-height: calc(100vh - 160px);
  position: sticky;
  top: 0;
}
.run-inspector-heading,
.run-inspector-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 16px;
  position: sticky;
  z-index: 1;
  background: var(--surface-panel);
}
.run-inspector-heading {
  top: 0;
  border-bottom: 1px solid var(--border-muted);
}
.run-inspector-heading h2 {
  font-size: var(--font-h2);
  margin: 0;
}
.run-inspector-footer {
  bottom: 0;
  border-top: 1px solid var(--border-muted);
}
.run-inspector .summary-content {
  padding: 16px;
}
.run-milestones {
  display: grid;
  gap: 12px;
  padding: 0;
  margin: 0;
  list-style: none;
}
.run-milestones li {
  display: grid;
  grid-template-columns: 80px minmax(0, 1fr);
  gap: 12px;
  font-size: var(--font-caption);
}
.run-milestones span {
  color: var(--foreground-secondary);
}
.run-milestones strong {
  font-weight: 500;
  overflow-wrap: anywhere;
}
@media (max-width: 1100px) {
  .runs-workspace.has-selection {
    grid-template-columns: minmax(0, 1fr);
  }
  .run-inspector {
    max-height: 100vh;
    position: fixed;
  }
}
.summary-content {
  display: grid;
  gap: 16px;
}
.integration-pager {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: var(--space-3);
}
.publication {
  display: grid;
  gap: 8px;
}
.summary-content > :deep(.ui-tag) {
  justify-self: start;
}
.count-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}
.count {
  display: grid;
  gap: 8px;
  padding: 12px;
  background: var(--bg-surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-medium);
}
.count strong {
  font: 600 var(--font-h2) var(--font-mono);
}
.count span,
dt,
.hint {
  color: var(--text-secondary);
}
h3 {
  margin: 0;
  font-size: var(--font-h2);
}
dl {
  display: grid;
  grid-template-columns: 140px minmax(0, 1fr);
  gap: 12px;
  margin: 0;
}
dd {
  margin: 0;
  overflow-wrap: anywhere;
}
pre {
  margin: 0;
  padding: 12px;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  font: 12px var(--font-mono);
  background: var(--bg-surface);
  border: 1px solid var(--border);
}
summary {
  cursor: pointer;
  color: var(--action-primary);
  margin-bottom: 12px;
}
</style>
