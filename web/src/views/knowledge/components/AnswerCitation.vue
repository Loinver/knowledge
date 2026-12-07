<script setup lang="ts">
import { useI18n } from 'vue-i18n'

import type { KnowledgeHit } from '@/api/knowledge'
import { UiButton } from '@/components/ui'

import CitationSource from './CitationSource.vue'

defineProps<{ citation: { quote: string; source: KnowledgeHit }; number: number }>()
defineEmits<{ evidence: [event: MouseEvent] }>()
const { t } = useI18n()
</script>

<template>
  <blockquote class="kb-quote kb-stack">
    <p class="kb-wrap">{{ citation.quote }}</p>
    <UiButton text type="primary" @click="$emit('evidence', $event)">{{
      t('kb.citation', { n: number, name: citation.source.document_name })
    }}</UiButton>
    <CitationSource :hit="citation.source" :quote="citation.quote" />
  </blockquote>
</template>

<style scoped>
.kb-quote {
  margin: 0;
  border-left: 3px solid var(--action-primary);
  padding: var(--space-2) var(--space-4);
  background: var(--surface-muted);
}
.kb-quote :deep(.ui-button) {
  white-space: normal;
  overflow-wrap: anywhere;
}
</style>
