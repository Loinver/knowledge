<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

import type { RunStartResponse } from '@/api/extraction'
import type { MappingPreview, MappingRevision } from '@/api/mappings'
import type { Ontology } from '@/api/ontology'
import { FormField } from '@/components/business'
import {
  UiAlert,
  UiButton,
  UiCard,
  UiEmpty,
  UiInput,
  UiInputNumber,
  UiTable,
  UiTag,
} from '@/components/ui'

// Display inputs only. Selection, draft/revision ownership, commands and routing stay in the page.
const props = defineProps<{
  mode: 'review' | 'run'
  sampleLimit: number | null
  namespace: string
  canWrite: boolean
  isPublished: boolean
  readOnly: boolean
  canSaveDraft: boolean
  hasDatasource: boolean
  working: boolean
  preview: MappingPreview | null
  resultErrorCount: number
  currentPreviewIsClean: boolean
  entityCount: number
  relationCount: number
  ontologyStatus: Ontology['status'] | undefined
  ontologyRevision: number | undefined
  ontologyIri: string | undefined
  canPublish: boolean
  canRun: boolean
  publishedRevision: Pick<MappingRevision, 'revision' | 'onto_version'> | null
  runResult: RunStartResponse | null
}>()
const emit = defineEmits<{
  'update:sampleLimit': [value: number | null]
  'update:namespace': [value: string]
  preview: []
  correctField: [entityType: string, table: string, attribute: string]
  correctRelation: [relationType: string, table: string]
  publish: []
  run: []
  viewRunHistory: [runId: number]
  viewGraph: [graphId: number]
}>()
const { t } = useI18n()
const currentRunGraph = computed(() => {
  const result = props.runResult
  return result?.graph_revision?.run_id === result?.run.id ? result?.graph_revision : null
})
const retainedGraph = computed(() =>
  props.runResult?.graph_revision && !currentRunGraph.value ? props.runResult.graph_revision : null,
)
function recordOf(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {}
}
function displayCell(value: unknown): string {
  if (value === null || value === undefined) return t('dataAccess.mapping.nullValue')
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean')
    return String(value)
  try {
    return JSON.stringify(value)
  } catch {
    return t('dataAccess.mapping.unavailableValue')
  }
}
function statusLabel(status: string): string {
  const key = `dataAccess.mapping.cellStatus.${status}`
  const translated = t(key)
  return translated === key ? status : translated
}
function previewTitle(name: string, table: string) {
  return `${name} · ${table}`
}
</script>

<template>
  <div v-if="mode === 'review'" class="step-content">
    <div class="preview-toolbar">
      <div>
        <h3>{{ t('dataAccess.mapping.previewTitle') }}</h3>
        <p>{{ t('dataAccess.mapping.previewHint') }}</p>
      </div>
      <div class="inline-actions">
        <FormField
          class="limit-input"
          path="sampleLimit"
          :label="t('dataAccess.mapping.sampleLimit')"
          ><UiInputNumber
            :value="sampleLimit"
            :min="1"
            :max="100"
            @update:value="emit('update:sampleLimit', $event)" /></FormField
        ><UiButton
          type="primary"
          :disabled="!canWrite || (!isPublished && !canSaveDraft) || !hasDatasource || working"
          :loading="working"
          @click="emit('preview')"
          >{{ t('dataAccess.mapping.runPreview') }}</UiButton
        >
      </div>
    </div>
    <div v-if="preview" class="stats-grid">
      <div class="stat-card">
        <strong>{{ preview.summary.entity_count ?? preview.entities.length }}</strong
        ><span>{{ t('dataAccess.mapping.entityMaps') }}</span>
      </div>
      <div class="stat-card">
        <strong>{{ preview.summary.relation_count ?? preview.relations.length }}</strong
        ><span>{{ t('dataAccess.mapping.relationMaps') }}</span>
      </div>
      <div class="stat-card" :class="resultErrorCount ? 'bad' : 'good'">
        <strong>{{ resultErrorCount }}</strong
        ><span>{{ t('dataAccess.mapping.fieldErrors') }}</span>
      </div>
      <div class="stat-card">
        <strong>{{ preview.onto_version }}</strong
        ><span>{{ t('dataAccess.mapping.ontologyRevision') }}</span>
      </div>
    </div>
    <UiAlert v-if="preview" :type="resultErrorCount ? 'warning' : 'success'" :show-icon="true">{{
      resultErrorCount
        ? t('dataAccess.mapping.previewHasErrors', { count: resultErrorCount })
        : t('dataAccess.mapping.previewPassed')
    }}</UiAlert>
    <UiEmpty
      v-if="!preview"
      class="page-empty"
      :description="t('dataAccess.mapping.previewNotRun')"
    />
    <UiCard
      v-for="entity in preview?.entities ?? []"
      :key="entity.entity_type + entity.table"
      :title="previewTitle(entity.entity_type, entity.table)"
      size="small"
      class="preview-card"
    >
      <div class="table-scroll">
        <UiTable>
          <thead>
            <tr>
              <th>{{ t('dataAccess.mapping.rowIndex') }}</th>
              <th>{{ t('dataAccess.mapping.sourceKey') }}</th>
              <th v-for="cell in entity.rows[0]?.cells ?? []" :key="cell.target_attr">
                {{ cell.target_attr }}<small>{{ cell.source_field }}</small>
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in entity.rows" :key="row.row_index">
              <td>{{ row.row_index + 1 }}</td>
              <td class="mono">
                {{ row.source_key ?? t('dataAccess.mapping.nullValue') }}
              </td>
              <td
                v-for="cell in row.cells"
                :key="cell.target_attr"
                :class="'cell-' + cell.status"
                :title="statusLabel(cell.status)"
              >
                <UiButton
                  v-if="cell.status === 'error' && !readOnly"
                  text
                  type="error"
                  @click="emit('correctField', entity.entity_type, entity.table, cell.target_attr)"
                >
                  {{ displayCell(cell.value) }} ·
                  {{ t('extractionUi.correctField', { field: cell.target_attr }) }}
                </UiButton>
                <span v-else>{{ displayCell(cell.value) }}</span>
              </td>
            </tr>
          </tbody>
        </UiTable>
      </div>
      <div v-if="entity.errors.length" class="error-list">
        <div v-for="(item, index) in entity.errors" :key="index">
          <UiTag type="error" size="small">{{
            recordOf(item).code ?? t('dataAccess.mapping.fieldError')
          }}</UiTag
          ><span>{{ recordOf(item).field ?? recordOf(item).level ?? entity.entity_type }}</span>
          <UiButton
            v-if="!readOnly && recordOf(item).field"
            text
            type="primary"
            @click="
              emit('correctField', entity.entity_type, entity.table, String(recordOf(item).field))
            "
            >{{ t('extractionUi.correctField', { field: recordOf(item).field }) }}</UiButton
          >
        </div>
      </div>
    </UiCard>
    <UiCard
      v-for="relation in preview?.relations ?? []"
      :key="relation.relation_type + relation.table"
      :title="previewTitle(relation.relation_type, relation.table)"
      size="small"
      class="preview-card"
      ><div class="relation-result">
        <UiTag size="small">{{ t('dataAccess.mapping.relationModes.' + relation.mode) }}</UiTag
        ><span>{{ t('dataAccess.mapping.previewRows', { count: relation.rows.length }) }}</span
        ><span v-if="relation.errors.length" class="warning-copy">{{
          t('dataAccess.mapping.previewErrorCount', { count: relation.errors.length })
        }}</span>
      </div>
      <div v-if="relation.errors.length" class="error-list">
        <div v-for="(issue, index) in relation.errors" :key="index">
          <UiTag type="error">{{
            recordOf(issue).code ?? t('dataAccess.mapping.fieldError')
          }}</UiTag>
          <span>{{ recordOf(issue).field ?? relation.relation_type }}</span>
          <UiButton
            v-if="!readOnly"
            text
            type="primary"
            @click="emit('correctRelation', relation.relation_type, relation.table)"
            >{{
              t('extractionUi.correctField', {
                field: recordOf(issue).field ?? relation.relation_type,
              })
            }}</UiButton
          >
        </div>
      </div></UiCard
    >
  </div>

  <div v-else class="step-content">
    <UiCard :title="t('dataAccess.mapping.publishAndRun')" size="small">
      <div v-if="!isPublished" class="publish-panel">
        <p>{{ t('dataAccess.mapping.publishHint') }}</p>
        <div class="publish-facts">
          <span>{{ t('dataAccess.mapping.configuredEntityCount', { count: entityCount }) }}</span
          ><span>{{
            t('dataAccess.mapping.configuredRelationCount', {
              count: relationCount,
            })
          }}</span
          ><span>{{ t('dataAccess.mapping.previewErrorCount', { count: resultErrorCount }) }}</span
          ><span v-if="ontologyRevision !== undefined">{{
            t('dataAccess.mapping.ontologyRevisionToFreeze', {
              revision: ontologyRevision,
            })
          }}</span>
        </div>
        <UiAlert v-if="ontologyStatus !== 'PUBLISHED'" type="warning" :show-icon="true">{{
          t('dataAccess.mapping.publishOntologyFirst')
        }}</UiAlert>
        <UiAlert v-else-if="!preview" type="info" :show-icon="true">{{
          t('dataAccess.mapping.previewBeforePublish')
        }}</UiAlert>
        <UiAlert v-else-if="!currentPreviewIsClean" type="warning" :show-icon="true">{{
          t('dataAccess.mapping.fixErrorsBeforePublish')
        }}</UiAlert>
        <UiButton
          type="primary"
          :disabled="!canPublish || working"
          :loading="working"
          @click="emit('publish')"
          >{{ t('dataAccess.mapping.publishMapping') }}</UiButton
        >
      </div>
      <div v-else-if="publishedRevision" class="publish-panel">
        <UiAlert type="success" :show-icon="true">{{
          t('dataAccess.mapping.mappingPublished', {
            revision: publishedRevision.revision,
            ontologyRevision: publishedRevision.onto_version,
          })
        }}</UiAlert>
        <FormField
          class="field-group namespace-field"
          path="namespace"
          :label="t('dataAccess.mapping.runNamespace')"
          ><UiInput
            :value="namespace"
            :placeholder="ontologyIri"
            @update:value="emit('update:namespace', $event)"
        /></FormField>
        <div class="inline-actions">
          <UiButton
            type="primary"
            :disabled="!canRun || working"
            :loading="working"
            @click="emit('run')"
            >{{ t('dataAccess.mapping.startRun') }}</UiButton
          ><UiButton
            v-if="runResult"
            secondary
            @click="emit('viewRunHistory', runResult!.run.id)"
            >{{ t('dataAccess.mapping.viewRunHistory') }}</UiButton
          >
        </div>
        <UiButton v-if="currentRunGraph" secondary @click="emit('viewGraph', currentRunGraph.id)">{{
          t('page.graphBrowse')
        }}</UiButton>
        <div v-if="runResult" class="run-result">
          <strong>{{ t('dataAccess.mapping.runCreated', { id: runResult.run.id }) }}</strong
          ><span>{{
            t('dataAccess.mapping.runStatus', {
              status: t('runs.statuses.' + runResult.run.status, runResult.run.status),
            })
          }}</span
          ><span>{{
            t('dataAccess.mapping.graphRevision', {
              revision: currentRunGraph?.id ?? t('dataAccess.mapping.noGraphRevision'),
            })
          }}</span>
        </div>
        <UiAlert v-if="retainedGraph" type="info">
          {{
            t('dataAccess.mapping.retainedResult', {
              run: retainedGraph.run_id,
              graph: retainedGraph.id,
            })
          }}
          <UiButton secondary @click="emit('viewGraph', retainedGraph.id)">{{
            t('dataAccess.mapping.viewRetainedResult')
          }}</UiButton>
        </UiAlert>
      </div>
    </UiCard>
  </div>
</template>

<style scoped>
.inline-actions,
.preview-toolbar,
.relation-result {
  display: flex;
  align-items: center;
  gap: var(--space-3);
}

.preview-toolbar h3 {
  margin: 0;
  color: var(--text);
  font-size: var(--font-h2);
  font-weight: 550;
}

.step-content {
  display: grid;
  gap: var(--space-4);
  min-height: 340px;
  padding: var(--space-5);
}

.field-group {
  display: grid;
  min-width: 0;
  gap: var(--space-1);
  color: var(--text-secondary);
  font-size: var(--font-small);
}

.field-group > span {
  color: var(--text-secondary);
}

.warning-copy {
  color: var(--s-notrun);
}

.page-empty {
  padding: var(--space-5);
}

.inline-actions {
  flex-wrap: wrap;
}

.table-scroll {
  width: 100%;
  overflow: auto;
}

.table-scroll :deep(.ui-table) {
  width: 100%;
  border-collapse: collapse;
  color: var(--text);
  font-size: var(--font-small);
  white-space: nowrap;
}

.table-scroll th,
.table-scroll td {
  padding: 9px 12px;
  border-bottom: 1px solid var(--border-subtle);
  text-align: left;
  vertical-align: top;
}

.table-scroll th {
  position: sticky;
  top: 0;
  z-index: 1;
  background: var(--bg-surface);
  color: var(--text-tertiary);
  font-size: 11px;
  font-weight: 500;
}

.table-scroll th small {
  display: block;
  color: var(--text-disabled);
  font-family: var(--font-mono);
  font-weight: 400;
}

.table-scroll tbody tr:hover {
  background: var(--bg-hover);
}

.mono {
  font-family: var(--font-mono);
}

.preview-toolbar p,
.publish-panel p {
  margin: var(--space-1) 0 0;
  color: var(--text-secondary);
  font-size: var(--font-small);
}

.preview-toolbar {
  justify-content: space-between;
  flex-wrap: wrap;
}

.preview-toolbar > div:first-child {
  min-width: 230px;
}

.limit-input {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  color: var(--text-secondary);
  font-size: var(--font-small);
}

.limit-input :deep(.ui-input-wrap) {
  width: 100px;
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: var(--space-3);
}

.stat-card {
  display: grid;
  gap: 4px;
  padding: 14px;
  border: 1px solid var(--border-subtle);
  border-radius: var(--r-md);
  background: var(--bg-surface);
}

.stat-card strong {
  color: var(--text);
  font-family: var(--font-mono);
  font-size: 20px;
  font-weight: 500;
}

.stat-card span {
  color: var(--text-tertiary);
  font-size: var(--font-small);
}

.stat-card.good strong {
  color: var(--s-pass);
}

.stat-card.bad strong {
  color: var(--s-violation);
}

.preview-card :deep([data-slot='card-content']) {
  padding-top: 0;
}

.cell-error {
  color: var(--s-violation);
  background: color-mix(in srgb, var(--s-violation) 10%, transparent);
}

.cell-empty {
  color: var(--text-tertiary);
  font-style: italic;
}

.error-list {
  display: grid;
  gap: var(--space-2);
  padding-top: var(--space-3);
}

.error-list > div {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  color: var(--text-secondary);
  font-size: var(--font-small);
}

.relation-result {
  color: var(--text-secondary);
  font-size: var(--font-small);
}

.publish-panel {
  display: grid;
  justify-items: start;
  gap: var(--space-4);
  max-width: 760px;
}

.publish-facts {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-3);
  color: var(--text-secondary);
  font-size: var(--font-small);
}

.namespace-field {
  width: min(520px, 100%);
}

.run-result {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-3);
  color: var(--text-secondary);
  font-size: var(--font-small);
}

.run-result strong {
  color: var(--s-pass);
}
@media (max-width: 900px) {
  .step-content {
    padding: var(--space-3);
  }
  .stats-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
