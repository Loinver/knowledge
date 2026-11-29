<script setup lang="ts">
import { useI18n } from 'vue-i18n'

import type { KnowledgeDocument } from '@/api/knowledge'
import { UiTag } from '@/components/ui'

import { useKnowledgeMessage } from '../composables/useKnowledge'
defineProps<{ document: KnowledgeDocument }>()
const { t } = useI18n()
const { reason } = useKnowledgeMessage()
</script>

<template>
  <div class="document-status" data-testid="kb-document-status">
    <div class="document-index-state">
      <UiTag size="small" :type="document.searchable ? 'success' : 'default'">{{
        t(document.searchable ? 'kb.searchable' : 'kb.notSearchable')
      }}</UiTag>
      <span class="kb-muted">{{
        t('kb.indexGeneration', { n: document.active_generation ?? '—' })
      }}</span>
    </div>
    <div class="kb-muted">
      {{ t('kb.semantic') }} · {{ t(`kb.semanticStatus.${document.semantic_status}`) }}
    </div>
    <div
      v-if="document.latest_task"
      data-testid="kb-latest-task"
      class="document-task-state"
      :class="
        ['FAILED', 'INTERRUPTED'].includes(document.latest_task.status)
          ? 'kb-task-failed'
          : 'kb-muted'
      "
    >
      {{ t('kb.latestTask') }} · {{ t(`kb.taskStatus.${document.latest_task.status}`) }} ·
      {{ t('kb.generation', { n: document.latest_task.generation }) }}
      <div>
        {{ t(`kb.phase.${document.latest_task.phase}`) }} ·
        {{
          t('kb.taskProgress', {
            done: document.latest_task.processed_chunks,
            total: document.latest_task.total_chunks,
          })
        }}
      </div>
      <div v-if="document.latest_task.error_reason">
        {{ reason(document.latest_task.error_reason) }}
      </div>
    </div>
  </div>
</template>

<style scoped>
.document-status {
  display: grid;
  gap: 6px;
  min-width: 0;
}
.document-index-state {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.document-task-state {
  padding-top: 6px;
  border-top: 1px solid var(--border-muted);
  line-height: 1.7;
}
.kb-task-failed {
  color: var(--danger);
  font-size: var(--font-small);
}
</style>
