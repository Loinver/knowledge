<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'

import { extractionApi } from '@/api/extraction'
import { graphApi } from '@/api/graph'
import type { components } from '@/api/schema'
import { UiAlert, UiButton, UiTag } from '@/components/ui'
import { useAsyncData } from '@/composables/useAsyncData'

const props = defineProps<{ graphId: number }>()
const { t, locale } = useI18n()
const { data, loading, error, reload } = useAsyncData(async (signal) => {
  const graphId = props.graphId
  const graph = await graphApi.view(
    { graph_revision_id: graphId, node_limit: 1, edge_limit: 1 },
    signal,
  )
  if (signal.aborted) return null
  if (graph.graph_revision_id !== graphId) throw { code: 'KG.INVALID_REQUEST' }
  const report = JSON.parse(
    await (await extractionApi.exportRun(graph.run_id, signal)).text(),
  ) as components['schemas']['ExtractionRunExport']
  if (report.run_id !== graph.run_id) throw { code: 'KG.INVALID_REQUEST' }
  return { graph, report }
})
const number = (value: unknown) =>
  typeof value === 'number' && Number.isFinite(value)
    ? new Intl.NumberFormat(locale.value).format(value)
    : t('extractionUi.notRecorded')
</script>

<template>
  <section class="observation-panel panel" :aria-busy="loading">
    <header class="panel-heading">
      <h2>{{ t('dashboard.currentGraph') }}</h2>
      <span class="scope-note">{{ t('workbenchDashboard.sharedResult') }}</span>
    </header>
    <div class="result-identity">
      <div>
        <h3 class="result-value">{{ t('dashboard.resultSet', { id: graphId }) }}</h3>
        <p>{{ t('workbenchDashboard.resultHint') }}</p>
      </div>
      <UiTag
        v-if="data"
        :type="
          data.report.status === 'SUCCESS'
            ? 'success'
            : data.report.status === 'FAILED'
              ? 'error'
              : 'warning'
        "
      >
        {{ t(`runs.statuses.${data.report.status}`) }}
      </UiTag>
    </div>
    <UiAlert v-if="error" type="error" :title="error">
      <UiButton size="small" @click="reload">{{ t('dashboard.retry') }}</UiButton>
    </UiAlert>
    <p v-else-if="loading" class="inline-state" role="status">{{ t('common.loading') }}</p>
    <template v-else-if="data">
      <div class="result-summary">
        <div>
          <strong class="result-count mono">{{ number(data.graph.entity_total) }}</strong
          ><span>{{ t('workbenchDashboard.entities') }}</span>
        </div>
        <div>
          <strong class="result-count mono">{{ number(data.report.counts.triple_count) }}</strong
          ><span>{{ t('workbenchDashboard.producedFacts') }}</span>
        </div>
        <div>
          <strong class="result-count mono">{{ number(data.graph.quarantine_count) }}</strong
          ><span>{{ t('workbenchDashboard.runQuarantine') }}</span>
        </div>
        <RouterLink :to="{ name: 'graph-browse', query: { graph: graphId } }"
          ><UiButton type="primary">{{ t('dashboard.goGraphBrowse') }}</UiButton></RouterLink
        >
      </div>
      <dl class="provenance-line" :aria-label="t('extractionUi.versionChain')">
        <div>
          <dt>{{ t('page.ontologies') }}</dt>
          <dd>
            {{
              data.graph.ontology_revision === null || data.graph.ontology_revision === undefined
                ? t('extractionUi.notRecorded')
                : t('extractionUi.frozenVersion', { version: data.graph.ontology_revision })
            }}
          </dd>
        </div>
        <div>
          <dt>{{ t('runs.mappingRevision') }}</dt>
          <dd class="mono">{{ number(data.report.mapping_revision_id) }}</dd>
        </div>
        <div>
          <dt>{{ t('graph.run') }}</dt>
          <dd>
            <RouterLink :to="{ name: 'extraction-runs', query: { run: data.graph.run_id } }">{{
              t('extractionUi.runTitle', { id: data.graph.run_id })
            }}</RouterLink>
          </dd>
        </div>
      </dl>
    </template>
  </section>
</template>
