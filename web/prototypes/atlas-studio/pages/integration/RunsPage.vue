<script setup lang="ts">
import './integration.css'

import {
  ArrowRight,
  CircleAlert,
  Clock3,
  Download,
  FileText,
  GitBranch,
  Search,
  X,
} from '@lucide/vue'
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'

import { Button } from '@/components/ui/primitives/button'
import { Input } from '@/components/ui/primitives/input'

import PageHeader from '../../components/PageHeader.vue'
import StateSurface from '../../components/StateSurface.vue'
import StatusBadge from '../../components/StatusBadge.vue'
import { demo, notify } from '../../state'
import { integrationState, type Run, switchCurrentRun } from './integrationState'

const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()
const search = ref('')
const filter = ref('ALL')
const page = ref(1)
const tab = ref('summary')
const selectedId = computed(() => String(route.query.run ?? ''))
const selectedRun = computed(() => integrationState.runs.find((run) => run.id === selectedId.value))
const taskId = computed(() => String(route.query.task ?? ''))
const filtered = computed(() =>
  integrationState.runs.filter(
    (run) =>
      (!taskId.value || run.taskId === taskId.value) &&
      (filter.value === 'ALL' || filter.value === run.status) &&
      `${run.id} ${run.taskId}`.toLowerCase().includes(search.value.toLowerCase()),
  ),
)
const rows = computed(() => filtered.value.slice((page.value - 1) * 10, page.value * 10))
watch([search, filter, taskId], () => {
  page.value = 1
})
watch(selectedId, () => {
  tab.value = 'summary'
})
function select(id: string) {
  router.replace({ query: { ...route.query, run: id || undefined } })
}
function date(value: string) {
  return new Intl.DateTimeFormat(locale.value.startsWith('zh') ? 'zh-CN' : 'en-US', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(new Date(value))
}
function graph(run: Run) {
  router.push({ path: '/graph', query: { run: run.id, entity: 'EMP-001' } })
}
function mapping(run: Run) {
  router.push({
    path: '/extraction',
    query: { mapping: run.revision.id, version: run.revision.version },
  })
}
function makeCurrent(run: Run) {
  if (demo.role === 'admin' && switchCurrentRun(run.id))
    notify(t('p.integration.resultSwitched', { id: run.id }))
}
function exportRun(run: Run) {
  const content = {
    prototype: true,
    runId: run.id,
    taskId: run.taskId,
    status: run.status,
    mapping: run.revision.version,
    ontology: run.revision.ontologyVersion,
    processed: run.processed,
    accepted: run.accepted,
    failed: run.failed,
    records: run.records,
    failures: run.failures,
    logs: run.logs,
  }
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(content, null, 2)], { type: 'application/json' }),
  )
  const link = document.createElement('a')
  link.href = url
  link.download = `${run.id}-prototype.json`
  link.click()
  URL.revokeObjectURL(url)
}
function failureSource(run: Run, field: string) {
  router.push({
    name: 'sample-preview',
    query: { source: run.revision.sourceId, table: run.revision.table, field },
  })
}
</script>

<template>
  <div class="page integration-page runs-page">
    <PageHeader
      :title="t('p.integration.runsTitle')"
      :description="t('p.integration.runsDescription')"
      :eyebrow="t('p.integration.mappingExtraction')"
      ><Button variant="outline" @click="router.push('/extraction/tasks')"
        >{{ t('p.integration.viewTasks') }}<ArrowRight /></Button
    ></PageHeader>
    <div class="int-toolbar">
      <div class="int-action-row int-search">
        <Search :size="16" /><Input
          v-model="search"
          :placeholder="t('p.integration.searchRuns')"
          :aria-label="t('p.integration.searchRuns')"
        />
      </div>
      <div class="int-action-row">
        <Button
          v-if="taskId"
          variant="ghost"
          @click="router.replace({ query: { ...route.query, task: undefined } })"
          >{{ t('p.integration.clearTaskFilter', { task: taskId }) }}<X /></Button
        ><label class="int-action-row"
          ><span class="int-muted">{{ t('p.integration.runStatus') }}</span
          ><select v-model="filter" class="int-select status-select">
            <option value="ALL">{{ t('p.integration.allStatus') }}</option>
            <option
              v-for="status in ['SUCCESS', 'PARTIAL', 'FAILED']"
              :key="status"
              :value="status"
            >
              {{ t(`p.status.${status}`) }}
            </option>
          </select></label
        >
      </div>
    </div>
    <StateSurface :empty="filtered.length === 0"
      ><div :class="{ 'runs-split': selectedRun }">
        <div class="panel">
          <div class="table-wrap">
            <table class="int-table">
              <thead>
                <tr>
                  <th>{{ t('p.integration.runId') }}</th>
                  <th>{{ t('p.integration.runStatus') }}</th>
                  <th>{{ t('p.integration.processed') }}</th>
                  <th>{{ t('p.integration.startedAt') }}</th>
                  <th>{{ t('p.integration.duration') }}</th>
                  <th>{{ t('p.integration.actions') }}</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="run in rows"
                  :key="run.id"
                  :class="{ 'int-selected': run.id === selectedId }"
                >
                  <td>
                    <button class="link-button int-code int-strong" @click="select(run.id)">
                      {{ run.id }}
                    </button>
                    <div class="int-muted int-code">{{ run.taskId }}</div>
                    <div v-if="run.id === integrationState.currentRunId" class="current-result">
                      {{ t('p.integration.currentResult') }}
                    </div>
                  </td>
                  <td>
                    <StatusBadge :status="run.status" />
                    <div class="int-progress run-progress">
                      <span :style="{ width: run.progress + '%' }" />
                    </div>
                  </td>
                  <td>
                    <span class="int-code">{{ run.processed + ' / ' + run.total }}</span>
                    <div :class="run.failed ? 'int-error' : 'int-muted'">
                      {{ t('p.integration.failureCount', { count: run.failed }) }}
                    </div>
                  </td>
                  <td class="int-code">{{ date(run.started) }}</td>
                  <td class="int-code">{{ t('p.integration.seconds', { n: run.duration }) }}</td>
                  <td>
                    <Button variant="ghost" size="sm" @click="select(run.id)"
                      >{{ t('p.integration.runDetails') }}<ArrowRight
                    /></Button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <div class="int-footer">
            <span>{{ t('p.integration.recordsCount', { count: filtered.length }) }}</span>
            <div class="int-action-row">
              <Button variant="outline" size="sm" :disabled="page === 1" @click="page--">{{
                t('p.integration.previous')
              }}</Button
              ><span>{{ t('p.integration.pageNumber', { n: page }) }}</span
              ><Button
                variant="outline"
                size="sm"
                :disabled="page * 10 >= filtered.length"
                @click="page++"
                >{{ t('p.integration.next') }}</Button
              >
            </div>
          </div>
        </div>
        <aside v-if="selectedRun" class="int-detail run-detail">
          <div class="int-detail-head">
            <div>
              <h2 class="int-title"><FileText :size="18" />{{ t('p.integration.runDetails') }}</h2>
              <p class="int-code muted">{{ selectedRun.id }}</p>
            </div>
            <Button
              variant="ghost"
              size="icon-sm"
              :aria-label="t('p.integration.closeDetails')"
              @click="select('')"
              ><X
            /></Button>
          </div>
          <div class="int-action-row">
            <StatusBadge :status="selectedRun.status" /><span class="int-meta"
              ><Clock3 :size="13" />{{
                t('p.integration.seconds', { n: selectedRun.duration })
              }}</span
            >
          </div>
          <div
            class="int-tabs detail-tabs"
            role="tablist"
            :aria-label="t('p.integration.runViews')"
          >
            <button
              v-for="value in ['summary', 'failures', 'logs', 'results']"
              :key="value"
              role="tab"
              :aria-selected="tab === value"
              @click="tab = value"
            >
              {{ t(`p.integration.runTab.${value}`)
              }}<span v-if="value === 'failures'">{{
                ' (' + selectedRun.failures.length + ')'
              }}</span>
            </button>
          </div>
          <template v-if="tab === 'summary'"
            ><dl class="int-detail-grid">
              <div>
                <dt>{{ t('p.integration.taskId') }}</dt>
                <dd>
                  <button
                    class="link-button int-code"
                    @click="
                      router.push({ name: 'extraction-tasks', query: { task: selectedRun.taskId } })
                    "
                  >
                    {{ selectedRun.taskId }}
                  </button>
                </dd>
              </div>
              <div>
                <dt>{{ t('p.integration.startedAt') }}</dt>
                <dd class="int-code">{{ date(selectedRun.started) }}</dd>
              </div>
              <div>
                <dt>{{ t('p.integration.mappingVersion') }}</dt>
                <dd>
                  <button class="link-button int-code" @click="mapping(selectedRun)">
                    {{ 'v' + selectedRun.revision.version }}
                  </button>
                </dd>
              </div>
              <div>
                <dt>{{ t('p.integration.ontologyVersionLabel') }}</dt>
                <dd class="int-code">{{ 'v' + selectedRun.revision.ontologyVersion }}</dd>
              </div>
              <div>
                <dt>{{ t('p.integration.accepted') }}</dt>
                <dd class="int-code">{{ selectedRun.accepted }}</dd>
              </div>
              <div>
                <dt>{{ t('p.integration.failed') }}</dt>
                <dd class="int-code">{{ selectedRun.failed }}</dd>
              </div>
            </dl>
            <div
              class="callout"
              :class="
                selectedRun.status === 'FAILED'
                  ? 'danger'
                  : selectedRun.status === 'PARTIAL'
                    ? 'warning'
                    : 'success'
              "
            >
              {{
                t(
                  selectedRun.status === 'FAILED'
                    ? 'p.integration.runFailurePreserved'
                    : selectedRun.status === 'PARTIAL'
                      ? 'p.integration.runPartialHint'
                      : 'p.integration.runSuccessHint',
                  { count: selectedRun.accepted },
                )
              }}
            </div>
            <div class="int-note">
              <span class="int-muted">{{ t('p.integration.sourceTable') }}</span>
              <p class="int-code">
                {{ selectedRun.revision.sourceId + ' / public.' + selectedRun.revision.table }}
              </p>
            </div></template
          >
          <div v-else-if="tab === 'failures'" class="failure-list">
            <div
              v-for="(failure, index) in selectedRun.failures"
              :key="index"
              class="failure-record"
            >
              <div class="int-action-row">
                <CircleAlert :size="15" /><strong class="int-code">{{ failure.row }}</strong>
              </div>
              <p>{{ t(`p.integration.issue.${failure.code}`, { field: failure.field }) }}</p>
              <div class="int-code muted">{{ failure.field + ' = ' + failure.value }}</div>
              <Button variant="ghost" size="sm" @click="failureSource(selectedRun, failure.field)"
                >{{ t('p.integration.locateSource') }}<ArrowRight
              /></Button>
            </div>
            <div v-if="!selectedRun.failures.length" class="int-note">
              {{
                t(
                  selectedRun.status === 'FAILED'
                    ? 'p.integration.noRowFailuresSourceError'
                    : 'p.integration.noFailures',
                )
              }}
            </div>
          </div>
          <div v-else-if="tab === 'logs'" class="log-list">
            <div v-for="(entry, index) in selectedRun.logs" :key="index" class="log-entry">
              <span class="int-code muted">{{ entry.time }}</span>
              <div>
                <strong>{{ t(`p.integration.log.${entry.code}`) }}</strong>
                <div class="int-code muted">{{ entry.detail }}</div>
              </div>
            </div>
          </div>
          <div v-else>
            <div v-if="selectedRun.records.length" class="result-list">
              <div
                v-for="record in selectedRun.records"
                :key="String(record.employee_id)"
                class="result-record"
              >
                <div>
                  <strong>{{
                    record.name === 'personLin' ||
                    record.name === 'personChen' ||
                    record.name === 'personZhou'
                      ? t('p.integration.' + record.name)
                      : record.name
                  }}</strong>
                  <p class="int-code muted">{{ record.employee_id }}</p>
                </div>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  :aria-label="t('p.integration.openEntityGraph')"
                  @click="
                    router.push({
                      path: '/graph',
                      query: { run: selectedRun.id, entity: String(record.employee_id) },
                    })
                  "
                  ><ArrowRight
                /></Button>
              </div>
            </div>
            <p v-else class="int-note">{{ t('p.integration.failedNoResults') }}</p>
          </div>
          <div class="run-detail-actions">
            <Button
              v-if="
                demo.role === 'admin' &&
                selectedRun.accepted &&
                selectedRun.id !== integrationState.currentRunId
              "
              variant="outline"
              @click="makeCurrent(selectedRun)"
              >{{ t('p.integration.setCurrentResult') }}</Button
            ><Button variant="outline" @click="exportRun(selectedRun)"
              ><Download />{{ t('p.integration.exportManifest') }}</Button
            ><Button :disabled="!selectedRun.accepted" @click="graph(selectedRun)"
              ><GitBranch />{{ t('p.integration.openGraph') }}</Button
            >
          </div>
        </aside>
      </div>
      <p v-if="selectedId && !selectedRun" class="callout warning">
        {{ t('p.integration.runNotFound') }}
      </p>
      <p class="int-note">{{ t('p.integration.runsMockHint') }}</p></StateSurface
    >
  </div>
</template>

<style scoped>
.status-select {
  width: 140px;
}
.runs-split {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 440px;
  gap: 20px;
  align-items: start;
}
.run-progress {
  margin-top: 10px;
}
.current-result {
  display: inline-block;
  margin-top: 7px;
  font-size: 12px;
  color: var(--action-primary);
  background: var(--action-soft);
  padding: 2px 7px;
  border-radius: 4px;
}
.detail-tabs {
  margin-top: 20px;
}
.run-detail {
  display: flex;
  flex-direction: column;
}
.run-detail .int-note {
  margin: 16px 0;
}
.run-detail-actions {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  padding-top: 20px;
  margin-top: 16px;
  border-top: 1px solid var(--border-default);
}
.failure-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.failure-record {
  border: 1px solid var(--border-default);
  border-radius: 8px;
  padding: 14px;
  font-size: 13px;
}
.failure-record .int-action-row {
  color: var(--status-violation);
}
.failure-record p {
  line-height: 1.6;
}
.failure-record button {
  padding-left: 0;
  margin-top: 8px;
}
.log-list {
  display: flex;
  flex-direction: column;
  gap: 20px;
  padding: 6px 0;
}
.log-entry {
  display: grid;
  grid-template-columns: 70px minmax(0, 1fr);
  gap: 12px;
  font-size: 13px;
  position: relative;
}
.log-entry strong {
  font-weight: 500;
}
.log-entry div div {
  margin-top: 6px;
}
.result-list {
  display: flex;
  flex-direction: column;
}
.result-record {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 0;
  border-bottom: 1px solid var(--border-default);
  font-size: 14px;
}
.result-record p {
  margin: 5px 0 0;
}
@media (max-width: 1280px) {
  .runs-split {
    grid-template-columns: 1fr;
  }
}
</style>
