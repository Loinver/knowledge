<script setup lang="ts">
import { computed, ref, useId } from 'vue'
import { useI18n } from 'vue-i18n'

import type { KnowledgeCapabilities, KnowledgeDocument } from '@/api/knowledge'
import { UiAlert, UiButton, UiTag } from '@/components/ui'
import { apiErrorDetails } from '@/composables/useApiError'

import { useKnowledgeMessage } from '../composables/useKnowledge'
import type { UploadQueue, UploadQueueRow } from '../composables/useUploadQueue'
import { knowledgeFailureStage } from '../composables/useUploadQueue'
import DocumentStatus from './DocumentStatus.vue'

const props = defineProps<{
  queue: UploadQueue
  capabilities: KnowledgeCapabilities | null
  baseArchived: boolean
  capabilityError: string
}>()
const emit = defineEmits<{
  start: []
  open: [document: KnowledgeDocument]
  reload: []
}>()
const { t } = useI18n()
const { message } = useKnowledgeMessage()
const input = ref<HTMLInputElement | null>(null)
const id = useId()
const rows = computed(() => props.queue.rows.value)
const canSelect = computed(() => props.queue.canSend.value)
const hint = computed(() =>
  props.capabilities
    ? t('kb.uploadHint', {
        formats: props.capabilities.supported_formats.map((format) => `.${format}`).join(', '),
        size: props.capabilities.max_file_bytes / 1024 / 1024,
        documents: props.capabilities.max_documents_per_base,
        chunks: props.capabilities.max_chunks_per_document,
        baseChunks: props.capabilities.max_chunks_per_base,
      })
    : t('kb.loading'),
)

function select(event: Event) {
  const target = event.target as HTMLInputElement
  props.queue.add(Array.from(target.files ?? []))
  target.value = ''
}
function drop(event: DragEvent) {
  if (canSelect.value) props.queue.add(Array.from(event.dataTransfer?.files ?? []))
}
function dragover(event: DragEvent) {
  if (canSelect.value) event.preventDefault()
}
function statusType(row: UploadQueueRow) {
  if (row.state === 'UPLOADED') return 'success'
  if (row.state === 'INVALID' || row.state === 'FAILED') return 'error'
  if (row.state === 'UNKNOWN' || row.state === 'STOPPED') return 'warning'
  return 'default'
}
function displayedDocument(document: KnowledgeDocument) {
  return props.baseArchived ? { ...document, searchable: false } : document
}
function failureStage(row: UploadQueueRow) {
  if (row.state !== 'FAILED') return null
  const { code, params } = apiErrorDetails(row.cause)
  return knowledgeFailureStage(code, typeof params.reason === 'string' ? params.reason : null)
}
</script>

<template>
  <section
    class="kb-panel kb-stack kb-batch-upload"
    data-testid="kb-batch-upload"
    :aria-labelledby="`${id}-title`"
  >
    <header class="kb-panel-heading">
      <h2 :id="`${id}-title`">{{ t('kb.batch.title') }}</h2>
      <UiTag size="small">{{ t(baseArchived ? 'kb.archived' : 'kb.active') }}</UiTag>
    </header>
    <UiAlert v-if="capabilityError" type="error" role="alert">
      {{ capabilityError }}
      <UiButton @click="emit('reload')">{{ t('kb.retry') }}</UiButton>
    </UiAlert>
    <UiAlert v-if="queue.blocked.value" type="warning" role="status">
      {{ t('kb.batch.contextStopped') }}
    </UiAlert>
    <div
      class="kb-batch-drop"
      :aria-disabled="!canSelect"
      @dragover="dragover"
      @drop.prevent="drop"
    >
      <label :for="`${id}-input`">{{ t('kb.batch.select') }}</label>
      <p :id="`${id}-drop`" class="kb-muted">{{ t('kb.batch.drop') }}</p>
      <input
        :id="`${id}-input`"
        ref="input"
        type="file"
        multiple
        data-testid="upload-input"
        class="kb-file w-full rounded-md border border-input bg-background p-2 focus-visible:outline-ring"
        :accept="capabilities?.supported_formats.map((format) => `.${format}`).join(',')"
        :disabled="!canSelect"
        :aria-describedby="`${id}-drop ${id}-hint`"
        @change="select"
      />
    </div>
    <p :id="`${id}-hint`" class="kb-muted">{{ hint }}</p>
    <p class="kb-muted">{{ t('kb.batch.dedupHint') }}</p>
    <div class="kb-batch-controls">
      <UiButton
        type="primary"
        data-testid="kb-batch-start"
        :disabled="!queue.canSend.value || queue.busy.value || !queue.readyCount.value"
        @click="emit('start')"
        >{{ t('kb.batch.start') }}</UiButton
      >
      <UiButton
        v-if="queue.running.value || queue.busy.value"
        data-testid="kb-batch-stop"
        @click="queue.stop"
        >{{ t('kb.batch.stop') }}</UiButton
      >
      <UiButton
        v-if="rows.length"
        :disabled="queue.busy.value || queue.running.value"
        @click="queue.clear"
        >{{ t('kb.batch.clear') }}</UiButton
      >
    </div>
    <p role="status" aria-live="polite" data-testid="kb-batch-summary">
      {{
        t('kb.batch.summary', {
          count: rows.length,
          bytes: queue.totalBytes.value,
          ready: queue.readyCount.value,
          invalid: queue.invalidCount.value,
        })
      }}
    </p>
    <p v-if="queue.busy.value" role="status">{{ t('kb.batch.uploadingHint') }}</p>
    <p v-if="rows.some((row) => row.state === 'STOPPED')" class="kb-muted">
      {{ t('kb.batch.stoppedHint') }}
    </p>
    <ol v-if="rows.length" class="kb-batch-rows" :aria-label="t('kb.batch.queue')">
      <li
        v-for="row in rows"
        :key="row.id"
        class="kb-batch-row"
        data-testid="kb-batch-row"
        :data-state="row.state"
      >
        <div class="kb-batch-row-heading">
          <strong class="kb-wrap">{{ row.name }}</strong>
          <UiTag :type="statusType(row)" size="small">{{ t(`kb.batch.state.${row.state}`) }}</UiTag>
        </div>
        <span class="kb-muted">{{ t('kb.byteSize', { n: row.size }) }}</span>
        <p v-if="row.invalid" class="kb-batch-error" role="alert">
          {{ t(`kb.batch.invalid.${row.invalid}`) }}
        </p>
        <p v-if="row.state === 'UNKNOWN'" role="alert">{{ t('kb.batch.unknownHint') }}</p>
        <p v-if="failureStage(row)" class="kb-batch-error" data-testid="kb-upload-failure-stage">
          {{ t(`kb.batch.${failureStage(row)}Failure`) }}
        </p>
        <p v-if="row.cause" class="kb-batch-error">{{ message(row.cause) }}</p>
        <template v-if="row.document">
          <p v-if="row.state === 'DUPLICATE'" data-testid="kb-batch-duplicate">
            {{ t('kb.batch.duplicateHint', { name: row.document.name }) }}
            <UiTag v-if="row.document.archived" type="warning" size="small">{{
              t('kb.archived')
            }}</UiTag>
          </p>
          <p v-else>{{ t('kb.batch.acceptedHint') }}</p>
          <p class="kb-muted">{{ t('kb.batch.processingAndIndex') }}</p>
          <DocumentStatus :document="displayedDocument(row.document)" />
          <p v-if="row.polling === 'PAUSED' || row.polling === 'ERROR'" role="status">
            {{ t('kb.batch.pollPaused') }}
            <span v-if="row.pollCause">{{ message(row.pollCause) }}</span>
            <UiButton :disabled="!queue.canSend.value" @click="queue.pollDocument(row)">{{
              t('kb.refresh')
            }}</UiButton>
          </p>
        </template>
        <div class="kb-batch-controls">
          <UiButton
            v-if="row.document"
            size="small"
            data-testid="kb-batch-open"
            @click="emit('open', row.document)"
            >{{ t('kb.batch.open') }}</UiButton
          >
          <UiButton
            v-if="['FAILED', 'UNKNOWN', 'STOPPED'].includes(row.state)"
            size="small"
            data-testid="kb-batch-retry"
            :disabled="!queue.canSend.value || queue.busy.value || queue.running.value"
            :aria-label="t('kb.batch.retryFile', { name: row.name })"
            @click="queue.retry(row.id)"
            >{{ t(row.state === 'UNKNOWN' ? 'kb.batch.retryUnknown' : 'kb.batch.retry') }}</UiButton
          >
          <UiButton
            v-if="row.state !== 'UPLOADING'"
            size="small"
            :aria-label="t('kb.batch.removeFile', { name: row.name })"
            @click="queue.remove(row.id)"
            >{{ t('kb.batch.remove') }}</UiButton
          >
        </div>
      </li>
    </ol>
    <p v-else class="kb-muted">{{ t('kb.batch.empty') }}</p>
    <p v-if="capabilities && !capabilities.embedding_configured" class="kb-muted">
      {{ t('kb.semanticUnavailable') }}
    </p>
  </section>
</template>

<style scoped>
.kb-batch-upload {
  background: var(--surface-muted);
}
.kb-batch-drop {
  display: grid;
  gap: 8px;
  padding: 12px;
  border: 1px dashed var(--border-default);
  border-radius: var(--radius-panel);
}
.kb-batch-controls,
.kb-batch-row-heading {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.kb-batch-row-heading {
  justify-content: space-between;
  align-items: baseline;
}
.kb-batch-rows {
  display: grid;
  gap: 12px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.kb-batch-row {
  display: grid;
  gap: 8px;
  min-width: 0;
  padding: 12px;
  border: 1px solid var(--border-default);
  border-radius: var(--radius-panel);
  background: var(--surface-panel);
}
.kb-batch-error {
  color: var(--danger);
}
.kb-batch-upload p {
  margin: 0;
  overflow-wrap: anywhere;
}
</style>
