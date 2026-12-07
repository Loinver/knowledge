<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

import type { KnowledgeHit } from '@/api/knowledge'
import { UiButton, UiTag } from '@/components/ui'

import { useHitLocation } from '../composables/useKnowledge'
import { querySegments } from '../knowledgeReading'
const props = defineProps<{ hit: KnowledgeHit; query?: string; mode?: string }>()
defineEmits<{ evidence: [event: MouseEvent] }>()
const { t, locale } = useI18n()
const location = useHitLocation(() => props.hit)
const segments = computed(() =>
  querySegments(props.hit.text, props.query ?? '', props.mode ?? 'KEYWORD'),
)
const score = (value: number) =>
  new Intl.NumberFormat(locale.value, { maximumFractionDigits: 4 }).format(value)
</script>

<template>
  <article class="kb-panel kb-stack kb-search-hit" data-testid="kb-search-hit">
    <div class="kb-hit-heading">
      <h2 class="kb-wrap" :title="hit.document_name">{{ hit.document_name }}</h2>
      <UiButton secondary size="small" @click="$emit('evidence', $event)">{{
        t('kb.viewEvidence')
      }}</UiButton>
    </div>
    <div class="kb-meta">
      <span class="kb-wrap">{{ hit.kb_name }}</span
      ><span class="kb-wrap">{{ location }}</span>
    </div>
    <p class="kb-hit-text kb-wrap">
      <template v-for="(part, index) in segments" :key="index"
        ><mark v-if="part.matched">{{ part.text }}</mark
        ><template v-else>{{ part.text }}</template></template
      >
    </p>
    <details class="kb-hit-footer">
      <summary>{{ t('kb.retrieval.advanced') }}</summary>
      <div class="kb-meta">
        <span>{{ t('kb.generation', { n: hit.generation }) }}</span>
        <span>{{ t('kb.rankScore', { score: score(hit.score) }) }}</span>
        <span v-if="hit.keyword_score != null">{{
          t('kb.keywordScore', { score: score(hit.keyword_score) })
        }}</span>
        <span v-if="hit.similarity != null">{{
          t('kb.cosineScore', { score: score(hit.similarity) })
        }}</span>
      </div>
      <div class="kb-hit-identity">
        <code>{{ hit.chunk_id }}</code>
        <UiTag v-if="hit.graph_links?.length" size="small">{{
          t('kb.manualLinks', { n: hit.graph_links.length })
        }}</UiTag>
      </div>
      <p class="kb-muted">{{ t('kb.scoreExplanation') }}</p>
    </details>
  </article>
</template>

<style scoped>
.kb-search-hit {
  padding: 20px 0;
  border: 0;
  border-bottom: 1px solid var(--border-default);
  border-radius: 0;
  background: transparent;
  gap: 12px;
}
.kb-hit-heading {
  display: flex;
  justify-content: space-between;
  gap: var(--space-3);
  align-items: flex-start;
}
.kb-hit-heading h2 {
  margin: 0;
  font-size: 17px;
  min-width: 0;
  line-height: 1.55;
}
.kb-hit-heading :deep(.ui-button) {
  flex-shrink: 0;
}
.kb-hit-text {
  margin: 0;
  max-width: 90ch;
  line-height: 1.8;
  padding: 4px 0;
  color: var(--foreground-primary);
}
.kb-hit-footer {
  display: grid;
  gap: 8px;
  padding-top: 12px;
  border-top: 1px solid var(--border-muted);
}
.kb-hit-text mark {
  background: var(--action-soft);
  color: var(--action-primary);
}
.kb-hit-identity code {
  overflow-wrap: anywhere;
}
.kb-hit-identity {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  color: var(--foreground-muted);
  font-size: 12px;
}
@media (max-width: 600px) {
  .kb-hit-heading {
    flex-wrap: wrap;
  }
}
</style>
