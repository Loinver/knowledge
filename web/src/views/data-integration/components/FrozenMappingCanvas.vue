<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, useRoute } from 'vue-router'

import { extractionApi } from '@/api/extraction'
import { mappingsApi } from '@/api/mappings'
import { UiAlert, UiButton, UiSpin } from '@/components/ui'
import { useAsyncData } from '@/composables/useAsyncData'

import MappingTypeCanvas from './MappingTypeCanvas.vue'

const props = defineProps<{
  revisionId: number
  runId?: number | null
  executionStatus: string
  progress?: Record<string, unknown> | null
  taskError?: string | null
}>()
const { t, locale } = useI18n()
const route = useRoute()
const knowledgeReturn = computed(() =>
  typeof route.query.kbReturn === 'string' &&
  /^\/knowledge-bases\/[1-9]\d*\/search(?:\?|$)/.test(route.query.kbReturn)
    ? route.query.kbReturn
    : undefined,
)
const context = useAsyncData(async (signal) => {
  const id = props.revisionId
  const [revision, graph] = await Promise.all([
    mappingsApi.revision(id, signal),
    mappingsApi.graphContext(id, signal),
  ])
  return { revision, graph }
})
const statistics = useAsyncData((signal) => {
  const id = props.runId
  const status = props.executionStatus
  return id && !['RUNNING', 'UNFINISHED', 'PENDING'].includes(status)
    ? extractionApi.typeStatistics(id, signal)
    : Promise.resolve(null)
})
const phase = computed(() =>
  typeof props.progress?.phase === 'string' ? props.progress.phase : null,
)
const typeExecutionStatus = computed(() =>
  props.executionStatus === 'CANCELLED' && props.taskError === 'cancelled_before_start'
    ? 'PENDING'
    : props.executionStatus,
)
const number = (value: number | null | undefined) =>
  value === null || value === undefined
    ? t('common.noneValue')
    : new Intl.NumberFormat(locale.value).format(value)
const otherResults = computed(() => {
  const data = context.data.value
  if (!data) return []
  const configured = new Set(
    data.graph.types
      .filter((type) =>
        (type.kind === 'ENTITY' ? data.revision.entity_maps : data.revision.rel_maps).some(
          (map) => map[type.kind === 'ENTITY' ? 'entity_type' : 'relation_type'] === type.name,
        ),
      )
      .map((type) => `${type.kind}:${type.iri}`),
  )
  return (
    statistics.data.value?.types.filter(
      (item) =>
        !configured.has(`${item.kind}:${item.type_iri}`) &&
        !(
          item.type_name &&
          (item.kind === 'ENTITY' ? data.revision.entity_maps : data.revision.rel_maps).some(
            (map) =>
              map[item.kind === 'ENTITY' ? 'entity_type' : 'relation_type'] === item.type_name,
          )
        ),
    ) ?? []
  )
})
</script>
<template>
  <section class="frozen-type-view" data-testid="frozen-type-view">
    <UiAlert v-if="context.error.value" type="error"
      >{{ context.error.value
      }}<UiButton @click="context.reload">{{ t('extractionUi.retry') }}</UiButton></UiAlert
    >
    <p v-if="context.loading.value" role="status">{{ t('mappingCanvas.loading') }}</p>
    <p v-if="executionStatus !== 'CREATE'" class="execution-status">
      {{ t('mappingCanvas.runStatus') }} ·
      {{
        executionStatus === 'UNFINISHED'
          ? t('mappingCanvas.unfinished')
          : t(`tasks.statuses.${executionStatus}`, executionStatus)
      }}
    </p>
    <p v-if="executionStatus === 'CANCELLED' && taskError === 'cancelled_before_start'">
      {{ t('mappingCanvas.cancelledBeforeStart') }}
    </p>
    <div v-if="executionStatus === 'RUNNING' || executionStatus === 'UNFINISHED'" role="status">
      <p>{{ t('mappingCanvas.stageOnly') }}</p>
      <strong>{{
        phase ? t(`tasks.phases.${phase}`, phase) : t('extractionUi.notRecorded')
      }}</strong>
      <span v-for="key in ['entity_count', 'triple_count', 'quarantine_count']" :key="key">
        <template v-if="typeof progress?.[key] === 'number'">
          · {{ t(`runs.counts.${key}`, key) }} {{ number(progress?.[key] as number) }}</template
        ></span
      >
    </div>
    <UiAlert v-if="statistics.error.value" type="error"
      >{{ statistics.error.value
      }}<UiButton @click="statistics.reload">{{ t('extractionUi.retry') }}</UiButton></UiAlert
    >
    <div v-if="statistics.data.value" class="type-results" role="status">
      <template v-if="statistics.data.value.state === 'AVAILABLE'">
        <strong>{{
          t('mappingCanvas.resultSummary', {
            entities: number(statistics.data.value.entity_total),
            relations: number(statistics.data.value.relation_total),
            derived: number(statistics.data.value.derived_total),
          })
        }}</strong>
        <p>
          {{
            t(
              statistics.data.value.result_kind === 'PUBLISHED'
                ? 'mappingCanvas.published'
                : 'mappingCanvas.candidate',
            )
          }}
        </p>
        <p>{{ t('mappingCanvas.resultScope') }}</p>
        <p v-if="statistics.data.value.no_op">{{ t('mappingCanvas.noOp') }}</p>
        <RouterLink
          v-if="statistics.data.value.graph_revision_id"
          :to="{
            name: 'graph-entities',
            query: { graph: statistics.data.value.graph_revision_id, kbReturn: knowledgeReturn },
          }"
          >{{ t('page.graphEntities') }}</RouterLink
        >
        <details v-if="otherResults.length">
          <summary>{{ t('mappingCanvas.otherResults') }}</summary>
          <p v-for="item in otherResults" :key="`${item.kind}:${item.type_iri}`">
            {{ t(`mappingCanvas.${item.kind}`) }} · {{ item.type_iri }} · {{ number(item.count) }}
          </p>
        </details>
      </template>
      <p v-else>{{ t('mappingCanvas.unavailable') }}</p>
    </div>
    <UiSpin :show="context.loading.value || statistics.loading.value">
      <MappingTypeCanvas
        v-if="context.data.value"
        :key="revisionId"
        :context="context.data.value.graph"
        :entity-maps="context.data.value.revision.entity_maps"
        :relation-maps="context.data.value.revision.rel_maps"
        :results="statistics.data.value"
        :execution-status="typeExecutionStatus"
      />
    </UiSpin>
  </section>
</template>
<style scoped>
.frozen-type-view {
  display: grid;
  gap: 12px;
  min-width: 0;
}
.type-results {
  padding: 12px;
  background: var(--bg-base);
  border: 1px solid var(--border);
  border-radius: var(--radius-medium);
  font-size: 13px;
}
.type-results p {
  color: var(--text-secondary);
  line-height: 1.6;
}
.type-results details {
  overflow-wrap: anywhere;
}
.execution-status {
  font-weight: 600;
}
.type-results a:focus-visible,
.type-results summary:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 3px;
}
</style>
