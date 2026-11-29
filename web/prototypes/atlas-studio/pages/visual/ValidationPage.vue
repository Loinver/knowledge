<script setup lang="ts">
import { ArrowUpRight, Download, Play, RotateCcw } from '@lucide/vue'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'

import { Button } from '@/components/ui/primitives/button'
import { Input } from '@/components/ui/primitives/input'

import Modal from '../../components/Modal.vue'
import PageHeader from '../../components/PageHeader.vue'
import StateSurface from '../../components/StateSurface.vue'
import StatusBadge from '../../components/StatusBadge.vue'
import { demo, notify } from '../../state'
import type { Check } from './model'
import {
  checks,
  cloneOntology,
  ontologyIdFromQuery,
  ontologyModels,
  runChecks,
  validationFor,
} from './model'

const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()
const filter = ref('all')
const query = ref('')
const selected = ref<Check | null>(null)
const ontologyId = computed(() => ontologyIdFromQuery(route.query))
const ontology = computed(() => ontologyModels[ontologyId.value] ?? cloneOntology(ontologyId.value))
const validation = computed(() => validationFor(ontologyId.value))
const report = computed(() => checks(ontology.value))
const rows = computed(() =>
  report.value.filter(
    (check) =>
      (filter.value === 'all' || check.status === filter.value) &&
      `${check.id} ${t(`p.visual.validation.${check.key}`)} ${check.target}`
        .toLowerCase()
        .includes(query.value.toLowerCase()),
  ),
)
const summary = computed(() =>
  report.value.some((check) => check.status === 'VIOLATION')
    ? 'VIOLATION'
    : report.value.some((check) => check.status === 'NOT_RUN')
      ? 'NOT_RUN'
      : 'PASS',
)
const runAt = computed(() =>
  validation.value.savedAt
    ? new Intl.DateTimeFormat(locale.value, { dateStyle: 'medium', timeStyle: 'short' }).format(
        new Date(validation.value.savedAt),
      )
    : t('p.visual.validation.neverRun'),
)
function run() {
  runChecks(demo.scenario === 'error' || demo.scenario === 'partial', ontologyId.value)
  if (validation.value.failed) {
    notify(t('p.visual.validation.failed'), 'error')
    return
  }
  notify(t('p.visual.validation.finished'), 'info')
}
function locate(check: Check) {
  router.push({
    path: '/ontology/designer',
    query: {
      ontology: ontologyId.value,
      focus: check.id === 'A03' ? 'memberOf' : ontology.value.identityType,
      return: route.fullPath,
    },
  })
}
function resetValidation() {
  validation.value.ran = false
  validation.value.failed = false
  validation.value.savedAt = ''
}
function exportReport() {
  const blob = new Blob(
    [
      JSON.stringify(
        {
          prototype: true,
          ontologyId: ontologyId.value,
          version: ontology.value.version,
          overall: summary.value,
          checks: report.value,
        },
        null,
        2,
      ),
    ],
    { type: 'application/json' },
  )
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = 'atlas-validation-simulated.json'
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  notify(t('p.visual.validation.exported'), 'info')
}
</script>

<template>
  <div class="page">
    <PageHeader
      :title="t('p.visual.validation.title')"
      :description="t('p.visual.validation.description')"
      :eyebrow="t('p.visual.designer.eyebrow')"
      ><Button variant="outline" @click="exportReport"
        ><Download />{{ t('p.visual.validation.export') }}</Button
      ><Button :disabled="demo.role !== 'admin' || demo.scenario === 'loading'" @click="run"
        ><Play />{{ t('p.visual.validation.run') }}</Button
      ></PageHeader
    >
    <div class="callout warning">{{ t('p.visual.validation.simulated') }}</div>
    <section class="report-summary panel">
      <div>
        <p class="eyebrow">{{ t('p.visual.validation.currentVersion') }}</p>
        <h2>
          {{
            t(
              ontologyId === 'onto-project'
                ? 'p.visual.names.projectOntology'
                : 'p.visual.names.enterprise',
            )
          }}
        </h2>
        <p class="mono muted">{{ ontologyId }} · {{ ontology.version }}</p>
      </div>
      <div>
        <StatusBadge :status="summary" />
        <p class="muted">{{ runAt }}</p>
      </div>
      <p class="summary-hint">
        {{
          summary === 'VIOLATION'
            ? t('p.visual.validation.hasIssues')
            : t('p.visual.validation.incomplete')
        }}
      </p>
    </section>
    <div class="status-key">
      <div v-for="status in ['PASS', 'VIOLATION', 'NA', 'NOT_RUN']" :key="status">
        <StatusBadge :status="status" /><span>{{ t(`p.visual.validation.meaning${status}`) }}</span>
      </div>
    </div>
    <section class="panel report-table">
      <div class="toolbar">
        <Input
          v-model="query"
          :aria-label="t('p.visual.validation.search')"
          :placeholder="t('p.visual.validation.search')"
        /><select v-model="filter" :aria-label="t('p.visual.validation.filter')">
          <option value="all">{{ t('p.visual.validation.all') }}</option>
          <option
            v-for="status in ['PASS', 'VIOLATION', 'NA', 'NOT_RUN']"
            :key="status"
            :value="status"
          >
            {{ t(`p.status.${status}`) }}
          </option></select
        ><Button variant="ghost" @click="resetValidation"
          ><RotateCcw />{{ t('p.visual.validation.reset') }}</Button
        >
      </div>
      <StateSurface :empty="rows.length === 0"
        ><div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>{{ t('p.visual.validation.rule') }}</th>
                <th>{{ t('p.visual.validation.result') }}</th>
                <th>{{ t('p.visual.validation.target') }}</th>
                <th>{{ t('p.visual.validation.explanation') }}</th>
                <th>{{ t('p.visual.validation.actions') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="check in rows" :key="check.id">
                <td>
                  <span class="mono muted">{{ check.id }}</span
                  ><strong>{{ t(`p.visual.validation.${check.key}`) }}</strong>
                </td>
                <td><StatusBadge :status="check.status" /></td>
                <td class="mono">{{ check.target }}</td>
                <td class="explanation">
                  {{
                    t(
                      `p.visual.validation.${check.key}${check.status === 'PASS' ? 'Pass' : 'Hint'}`,
                    )
                  }}
                </td>
                <td>
                  <div class="row">
                    <Button variant="link" size="sm" @click="selected = check">{{
                      t('p.visual.validation.details')
                    }}</Button
                    ><Button
                      v-if="check.id === 'A03' || check.id === 'A01'"
                      variant="outline"
                      size="sm"
                      @click="locate(check)"
                      >{{ t('p.visual.validation.locate') }}<ArrowUpRight
                    /></Button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table></div
      ></StateSurface>
    </section>
    <Modal
      :open="selected !== null"
      :title="selected ? `${selected.id} · ${t(`p.visual.validation.${selected.key}`)}` : ''"
      :description="t('p.visual.validation.ruleDetail')"
      wide
      @update:open="
        (value) => {
          if (!value) selected = null
        }
      "
      ><template v-if="selected"
        ><StatusBadge :status="selected.status" />
        <p class="mono">{{ selected.target }}</p>
        <p>
          {{
            t(`p.visual.validation.${selected.key}${selected.status === 'PASS' ? 'Pass' : 'Hint'}`)
          }}
        </p>
        <div v-if="selected.id === 'A08'" class="callout warning">
          {{ t('p.visual.validation.reasoningUnavailable') }}
        </div>
        <div v-else-if="selected.id === 'A03'" class="callout">
          {{ t('p.visual.validation.fixHint') }}
        </div></template
      ><template #footer
        ><Button variant="outline" @click="selected = null">{{ t('p.visual.common.close') }}</Button
        ><Button v-if="selected && ['A01', 'A03'].includes(selected.id)" @click="locate(selected)"
          >{{ t('p.visual.validation.locate') }}<ArrowUpRight /></Button></template
    ></Modal>
  </div>
</template>

<style scoped>
.report-summary {
  display: flex;
  gap: 24px;
  align-items: center;
  flex-wrap: wrap;
  margin-top: 20px;
}
.report-summary > div:first-child {
  flex: 1;
}
.report-summary h2 {
  font-size: 20px;
}
.summary-hint {
  width: 100%;
  margin: 0;
  border-top: 1px solid var(--border-default);
  padding-top: 14px;
  color: var(--foreground-muted);
}
.status-key {
  display: flex;
  gap: 24px;
  flex-wrap: wrap;
  padding: 22px 0;
}
.status-key > div {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--foreground-muted);
}
.report-table {
  padding: 0;
}
.report-table .toolbar {
  padding: 16px 20px;
  gap: 12px;
  flex-wrap: wrap;
}
.toolbar :deep(input) {
  max-width: 350px;
}
select {
  background: var(--surface-panel);
  color: var(--foreground-primary);
  border: 1px solid var(--border-default);
  padding: 9px 12px;
  border-radius: 6px;
}
.data-table {
  min-width: 940px;
}
.data-table td strong {
  display: block;
  font-weight: 500;
  margin-top: 4px;
}
.explanation {
  max-width: 340px;
  white-space: normal;
  line-height: 1.65;
  font-size: 13px;
}
.row {
  flex-wrap: wrap;
}
</style>
