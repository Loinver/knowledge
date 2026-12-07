<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'

import { knowledgeApi, type KnowledgeEvidence, type KnowledgeHit } from '@/api/knowledge'
import { UiAlert, UiButton, UiTag } from '@/components/ui'

import { useHitLocation, useKnowledgeActor, useKnowledgeRead } from '../composables/useKnowledge'
import { citationText } from '../knowledgeReading'

const props = defineProps<{
  hit: KnowledgeHit
  quote: string
  evidence?: KnowledgeEvidence
  hideDocument?: boolean
}>()
const { t } = useI18n()
const router = useRouter()
const actor = useKnowledgeActor()
const location = useHitLocation(() => props.hit)
const key = computed(() =>
  JSON.stringify([actor.value, props.hit.kb_id, props.hit.chunk_id, props.quote]),
)
const { data, loading, error, reload } = useKnowledgeRead((signal) => {
  void key.value
  return props.evidence
    ? Promise.resolve(props.evidence)
    : knowledgeApi.evidence(props.hit.kb_id, props.hit.chunk_id, signal)
})
const copied = ref('')
const copying = ref(false)
watch(
  key,
  () => {
    copied.value = ''
    copying.value = false
  },
  { flush: 'sync' },
)
const traceable = computed(
  () =>
    data.value?.hit.chunk_id === props.hit.chunk_id &&
    data.value.hit.index_id === props.hit.index_id &&
    data.value.hit.text.includes(props.quote),
)
async function copy() {
  if (!data.value || !traceable.value || loading.value || error.value || copying.value) return
  const currentKey = key.value
  copying.value = true
  try {
    const path = router.resolve({
      name: 'knowledge-base-search',
      params: { id: props.hit.kb_id },
      query: { evidence: props.hit.chunk_id },
    }).href
    const state = [
      data.value.historical ? t('kb.historicalEvidence') : '',
      data.value.archived ? t('kb.archivedEvidence') : '',
    ]
      .filter(Boolean)
      .join(' · ')
    await navigator.clipboard.writeText(
      citationText(
        props.quote,
        props.hit,
        location.value,
        t('kb.generation', { n: props.hit.generation }),
        new URL(path, window.location.origin).href,
        state,
      ),
    )
    if (key.value === currentKey) copied.value = t('kb.reading.copied')
  } catch {
    if (key.value === currentKey) copied.value = t('kb.reading.copyFailed')
  } finally {
    if (key.value === currentKey) copying.value = false
  }
}
</script>

<template>
  <div class="kb-stack kb-citation-source">
    <div class="kb-meta">
      <span v-if="!hideDocument" class="kb-wrap">{{ hit.document_name }}</span
      ><span>{{ location }}</span
      ><span>{{ t('kb.generation', { n: hit.generation }) }}</span>
      <UiTag v-if="data?.historical" type="warning">{{ t('kb.reading.historical') }}</UiTag>
      <UiTag v-if="data?.archived" type="warning">{{ t('kb.archived') }}</UiTag>
    </div>
    <p v-if="loading" role="status" class="kb-muted">{{ t('kb.reading.checking') }}</p>
    <UiAlert v-if="error" type="warning"
      >{{ error }} <UiButton size="small" @click="reload">{{ t('kb.retry') }}</UiButton></UiAlert
    >
    <p v-if="data && !traceable" role="alert">{{ t('kb.reading.sourceMismatch') }}</p>
    <div class="kb-actions">
      <UiButton
        size="small"
        :disabled="!traceable || loading || !!error"
        :loading="copying"
        @click="copy"
        >{{ t('kb.reading.copy') }}</UiButton
      >
      <span v-if="copied" role="status" class="kb-muted">{{ copied }}</span>
    </div>
  </div>
</template>
