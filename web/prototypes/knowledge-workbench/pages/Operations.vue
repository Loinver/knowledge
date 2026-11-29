<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'

import Badge from '../components/Badge.vue'
import Icon from '../components/Icon.vue'
import type { DataMode, PageId, Run } from '../data'
import { denseRuns, localized, referenceRuns, statsFor } from '../data'

const props = defineProps<{
  kind: PageId
  dataMode: DataMode
  canWrite: boolean
  initialSelection: number
}>()
defineEmits<{ notify: [message: string]; navigate: [page: PageId] }>()
const { t, locale } = useI18n()
const query = ref('')
const status = ref('ALL')
const selectedId = ref(runsInitial())
function runsInitial() {
  return props.initialSelection === 7
    ? props.dataMode === 'REFERENCE'
      ? 1
      : 11
    : props.initialSelection
}
const runs = computed(() => (props.dataMode === 'REFERENCE' ? referenceRuns : denseRuns))
const visibleRuns = computed(() =>
  runs.value.filter(
    (run) =>
      (status.value === 'ALL' || run.status === status.value) &&
      localized(run.name, locale.value).toLowerCase().includes(query.value.toLowerCase()),
  ),
)
const selectedRun = computed(() => visibleRuns.value.find((run) => run.id === selectedId.value))
const stats = computed(() => statsFor(props.dataMode))
const sources = computed(() =>
  props.dataMode === 'REFERENCE'
    ? [
        {
          key: 'DBX',
          name: t('mapping.sourceName'),
          kind: 'SQLite',
          status: 'CONNECTED',
          tables: 8,
          revision: 1,
        },
      ]
    : [
        {
          key: 'DBX',
          name: t('mapping.sourceName'),
          kind: 'SQLite',
          status: 'CONNECTED',
          tables: 8,
          revision: 3,
        },
        {
          key: 'HR',
          name: t('source.people'),
          kind: 'PostgreSQL',
          status: 'CONNECTED',
          tables: 24,
          revision: 5,
        },
        {
          key: 'PRJ',
          name: t('source.projects'),
          kind: 'MySQL',
          status: 'DISCONNECTED',
          tables: 16,
          revision: 2,
        },
        {
          key: 'SUP',
          name: t('source.procurement'),
          kind: 'PostgreSQL',
          status: 'CONNECTED',
          tables: 32,
          revision: 4,
        },
      ],
)
const selectedSource = ref(props.dataMode === 'REFERENCE' ? 'DBX' : 'PRJ')
const sourceDetail = computed(() =>
  sources.value.find((source) => source.key === selectedSource.value),
)
const visibleSources = computed(() =>
  sources.value.filter((source) => source.name.toLowerCase().includes(query.value.toLowerCase())),
)
const number = (value: number | null) =>
  value === null ? t('common.unknown') : new Intl.NumberFormat(locale.value).format(value)
const time = (value: string) =>
  new Intl.DateTimeFormat(locale.value, {
    timeZone: 'Asia/Shanghai',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value))
function stageState(run: Run, index: number): string {
  if (run.status === 'FAILED') return index === 0 ? 'FAILED' : 'NOT_RUN'
  if (run.status === 'CANCELLED') return index === 0 ? 'CANCELLED' : 'NOT_RUN'
  if (run.status === 'PARTIAL' && index === 2) return 'VIOLATION'
  if (run.status === 'PARTIAL' && index === 3) return 'PARTIAL'
  return 'SUCCESS'
}
watch(
  () => props.dataMode,
  () => {
    selectedId.value = props.dataMode === 'REFERENCE' ? 1 : 11
    status.value = 'ALL'
    query.value = ''
  },
)
watch(
  () => props.kind,
  () => {
    query.value = ''
    status.value = 'ALL'
  },
)
</script>
<template>
  <section class="operations-page page-scroll">
    <header class="page-heading">
      <div>
        <div class="eyebrow">
          {{ t(kind === 'system' ? 'system.eyebrow' : 'operations.eyebrow') }}
        </div>
        <h1>{{ t(`page.${kind}`) }}</h1>
        <p>
          {{
            t(
              kind === 'runs'
                ? 'run.subtitle'
                : kind === 'sources'
                  ? 'source.subtitle'
                  : 'system.subtitle',
            )
          }}
        </p>
      </div>
      <button
        v-if="kind === 'sources'"
        class="button button-primary"
        :disabled="!canWrite"
        @click="$emit('notify', t('source.createBoundary'))"
      >
        <Icon name="plus" :size="16" />{{ t('source.create') }}</button
      ><button v-else class="button" @click="$emit('notify', t('prototype.refreshed'))">
        <Icon name="refresh" :size="16" />{{ t('action.refresh') }}
      </button>
    </header>
    <template v-if="kind === 'runs'"
      ><div class="run-filter-bar">
        <label class="search-input"
          ><Icon name="search" :size="17" /><span class="sr-only">{{ t('run.search') }}</span
          ><input v-model="query" type="search" :placeholder="t('run.search')"
        /></label>
        <div class="inline-filter-tabs">
          <button
            v-for="value in ['ALL', 'SUCCESS', 'PARTIAL', 'FAILED', 'CANCELLED']"
            :key="value"
            :class="{ active: status === value }"
            @click="status = value"
          >
            {{ t(value === 'ALL' ? 'asset.all' : `status.${value}`)
            }}<span>{{
              runs.filter((run) => value === 'ALL' || run.status === value).length
            }}</span>
          </button>
        </div>
      </div>
      <div class="run-workspace" :class="{ 'has-run-detail': !!selectedRun }">
        <div class="run-index panel">
          <table class="operations-table run-table">
            <thead>
              <tr>
                <th>{{ t('run.object') }}</th>
                <th>{{ t('run.output') }}</th>
                <th>{{ t('run.quarantine') }}</th>
                <th>{{ t('run.status') }}</th>
                <th>{{ t('run.duration') }}</th>
                <th>{{ t('run.time') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="run in visibleRuns"
                :key="run.id"
                :class="{ selected: selectedId === run.id }"
              >
                <td>
                  <button class="asset-name" @click="selectedId = run.id">
                    {{ localized(run.name, locale) }}</button
                  ><small class="mono"
                    >{{ t('run.context', { id: run.id, revision: run.mapping })
                    }}<span v-if="run.current" class="current-tag">{{
                      t('run.current')
                    }}</span></small
                  >
                </td>
                <td class="mono output-cell">
                  <strong>{{ number(run.entities) }}</strong
                  ><small>{{ t('run.facts', { count: number(run.facts) }) }}</small>
                </td>
                <td class="mono" :class="{ 'danger-text': !!run.quarantine }">
                  {{ number(run.quarantine) }}
                </td>
                <td><Badge :code="run.status" /></td>
                <td class="mono">{{ run.duration }}</td>
                <td class="mono subtle-label">{{ time(run.time) }}</td>
              </tr>
              <tr v-if="!visibleRuns.length">
                <td colspan="6" class="table-empty">{{ t('state.empty') }}</td>
              </tr>
            </tbody>
          </table>
          <footer class="index-footer">
            <span>{{ t('asset.total', { count: visibleRuns.length }) }}</span
            ><span>{{ t('run.pointer', { id: stats.graph }) }}</span>
          </footer>
        </div>
        <aside v-if="selectedRun" class="run-detail panel">
          <header class="panel-heading">
            <div>
              <span class="eyebrow">{{ t('run.report') }}</span>
              <h2>{{ t('dashboard.runNumber', { id: selectedRun.id }) }}</h2>
            </div>
            <button class="icon-button" :aria-label="t('action.close')" @click="selectedId = -1">
              <Icon name="close" :size="16" />
            </button>
          </header>
          <div class="run-detail-identity">
            <Badge :code="selectedRun.status" />
            <p>{{ localized(selectedRun.name, locale) }}</p>
            <code>{{ t('run.snapshot', { revision: selectedRun.mapping }) }}</code>
          </div>
          <section class="run-stages">
            <h3>{{ t('run.stages') }}</h3>
            <div v-for="(key, index) in ['read', 'identity', 'validation', 'result']" :key="key">
              <span
                class="run-stage-symbol"
                :class="{
                  failed: ['FAILED', 'VIOLATION'].includes(stageState(selectedRun, index)),
                  partial: stageState(selectedRun, index) === 'PARTIAL',
                  unrun: ['NOT_RUN', 'CANCELLED'].includes(stageState(selectedRun, index)),
                }"
                ><Icon
                  :name="
                    stageState(selectedRun, index) === 'SUCCESS'
                      ? 'check'
                      : ['NOT_RUN', 'CANCELLED'].includes(stageState(selectedRun, index))
                        ? 'minus'
                        : 'warning'
                  "
                  :size="15" /></span
              ><strong>{{ t(`run.stage${key}`) }}</strong
              ><small>{{
                t(
                  stageState(selectedRun, index) === 'SUCCESS'
                    ? 'run.completed'
                    : `status.${stageState(selectedRun, index)}`,
                )
              }}</small>
            </div>
          </section>
          <div v-if="selectedRun.status === 'PARTIAL'" class="run-problem">
            <Icon name="warning" :size="19" />
            <h3>{{ t('run.partialTitle', { count: selectedRun.quarantine }) }}</h3>
            <p>{{ t('run.partialHint') }}</p>
            <div class="quarantine-row">
              <code>{{ t('run.sampleRecord') }}</code
              ><span>{{ t('run.sampleReason') }}</span>
            </div>
            <button class="text-button" @click="$emit('notify', t('run.quarantineBoundary'))">
              {{ t('run.openQuarantine') }}<Icon name="arrow" :size="15" />
            </button>
          </div>
          <div v-else-if="selectedRun.status === 'FAILED'" class="run-problem">
            <Icon name="warning" :size="19" />
            <h3>{{ t('run.failureTitle') }}</h3>
            <code>{{ selectedRun.error }}</code>
            <p>{{ t('run.failureHint') }}</p>
            <button class="text-button" @click="$emit('navigate', 'sources')">
              {{ t('run.checkSource') }}<Icon name="arrow" :size="15" />
            </button>
          </div>
          <div class="run-pointer-note">
            <Icon name="link" :size="16" /><span>{{
              t(selectedRun.current ? 'run.thisCurrent' : 'run.retained', { id: stats.graph })
            }}</span>
          </div>
          <footer class="inspector-actions">
            <button class="button" @click="$emit('notify', t('run.exportBoundary'))">
              <Icon name="download" :size="16" />{{ t('run.export') }}</button
            ><button
              class="button button-primary"
              :disabled="!selectedRun.current"
              @click="$emit('navigate', 'graph')"
            >
              {{ t('run.openGraph') }}<Icon name="arrow" :size="16" />
            </button>
          </footer>
        </aside></div
    ></template>
    <template v-else-if="kind === 'sources'"
      ><div class="source-summary-strip">
        <span>{{ t('source.registered', { count: sources.length }) }}</span
        ><span
          ><span class="status-dot success-dot"></span
          >{{
            t('source.connected', {
              count: sources.filter((source) => source.status === 'CONNECTED').length,
            })
          }}</span
        ><span
          ><span class="status-dot warning-dot"></span
          >{{
            t('source.disconnected', {
              count: sources.filter((source) => source.status === 'DISCONNECTED').length,
            })
          }}</span
        >
      </div>
      <div class="source-layout">
        <section class="source-index panel">
          <div class="asset-filters">
            <label class="search-input"
              ><Icon name="search" :size="17" /><span class="sr-only">{{ t('source.search') }}</span
              ><input v-model="query" :placeholder="t('source.search')"
            /></label>
          </div>
          <table class="operations-table">
            <thead>
              <tr>
                <th>{{ t('source.identity') }}</th>
                <th>{{ t('source.type') }}</th>
                <th>{{ t('source.state') }}</th>
                <th>{{ t('source.snapshot') }}</th>
                <th>{{ t('source.action') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="sourceItem in visibleSources"
                :key="sourceItem.key"
                :class="{ selected: selectedSource === sourceItem.key }"
              >
                <td>
                  <button class="asset-name" @click="selectedSource = sourceItem.key">
                    {{ sourceItem.name }}</button
                  ><small class="mono">{{ sourceItem.key }}</small>
                </td>
                <td class="mono">{{ sourceItem.kind }}</td>
                <td><Badge :code="sourceItem.status" /></td>
                <td>
                  <strong class="mono">{{ `r${sourceItem.revision}` }}</strong
                  ><small>{{ t('source.tables', { count: sourceItem.tables }) }}</small>
                </td>
                <td>
                  <button class="text-button" @click="selectedSource = sourceItem.key">
                    {{ t('source.catalog') }}<Icon name="arrow" :size="15" />
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </section>
        <aside v-if="sourceDetail" class="source-detail panel">
          <header class="panel-heading">
            <h2>{{ t('source.structure') }}</h2>
            <Badge :code="sourceDetail.status" />
          </header>
          <h3>{{ sourceDetail.name }}</h3>
          <div class="source-connection">
            <Icon name="datasource" :size="23" /><span
              ><strong>{{ sourceDetail.kind }}</strong
              ><small>{{ t('source.readOnly') }}</small></span
            >
          </div>
          <dl class="object-facts">
            <div>
              <dt>{{ t('source.snapshot') }}</dt>
              <dd class="mono">{{ `r${sourceDetail.revision}` }}</dd>
            </div>
            <div>
              <dt>{{ t('source.tableCount') }}</dt>
              <dd class="mono">{{ sourceDetail.tables }}</dd>
            </div>
          </dl>
          <h3>{{ t('source.mainTables') }}</h3>
          <button
            v-for="table in ['employees', 'departments', 'projects', 'project_participations']"
            :key="table"
            class="source-table-link"
            @click="$emit('notify', t('prototype.notDesigned', { page: t('nav.dataCatalog') }))"
          >
            <Icon name="grid" :size="16" /><span class="mono">{{ table }}</span
            ><Icon name="chevron" :size="14" />
          </button>
          <p class="inspector-note">{{ t('source.snapshotHint') }}</p>
          <button
            class="button"
            :disabled="!canWrite"
            @click="$emit('notify', t('source.testBoundary'))"
          >
            {{ t('source.test') }}
          </button>
        </aside>
      </div></template
    >
    <template v-else
      ><div class="system-role-strip">
        <span v-for="role in ['ADMIN', 'EDITOR', 'VIEWER']" :key="role"
          ><Icon name="account" :size="17" /><strong>{{ t(`role.${role}`) }}</strong
          ><code>{{ role }}</code></span
        >
      </div>
      <section class="system-matrix panel">
        <header class="panel-heading">
          <div>
            <h2>{{ t('system.matrix') }}</h2>
            <p>{{ t('system.matrixHint') }}</p>
          </div>
          <span class="subtle-label">{{ t('system.builtIn') }}</span>
        </header>
        <table class="operations-table permissions-table">
          <thead>
            <tr>
              <th>{{ t('system.capability') }}</th>
              <th v-for="role in ['ADMIN', 'EDITOR', 'VIEWER']" :key="role">
                {{ t(`role.${role}`) }}<small class="mono">{{ role }}</small>
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="(key, index) in ['read', 'preview', 'edit', 'publish', 'users', 'models']"
              :key="key"
            >
              <th scope="row">
                <strong>{{ t(`system.capability${key}`) }}</strong
                ><small>{{ t(`system.scope${key}`) }}</small>
              </th>
              <td v-for="(role, roleIndex) in ['ADMIN', 'EDITOR', 'VIEWER']" :key="role">
                <span
                  class="permission-value"
                  :class="{
                    denied: (roleIndex === 2 && index > 1) || (roleIndex === 1 && index > 3),
                  }"
                  ><Icon
                    :name="
                      (roleIndex === 2 && index > 1) || (roleIndex === 1 && index > 3)
                        ? 'minus'
                        : 'check'
                    "
                    :size="17"
                  />{{
                    t(
                      (roleIndex === 2 && index > 1) || (roleIndex === 1 && index > 3)
                        ? 'system.denied'
                        : 'system.allowed',
                    )
                  }}</span
                >
              </td>
            </tr>
          </tbody>
        </table>
        <footer class="system-note">
          <Icon name="governance" :size="18" /><span>{{ t('system.permissionHint') }}</span>
        </footer>
      </section></template
    >
  </section>
</template>
