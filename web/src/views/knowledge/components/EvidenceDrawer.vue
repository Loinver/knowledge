<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { onBeforeRouteUpdate, RouterLink, useRoute, useRouter } from 'vue-router'

import { knowledgeApi, type KnowledgeEvidence } from '@/api/knowledge'
import { UiAlert, UiButton, UiDrawer, UiDrawerContent, UiSpin, UiTag } from '@/components/ui'
import { useAuthStore } from '@/stores/auth'

import {
  evidenceSegments,
  useKnowledgeAction,
  useKnowledgeActor,
  useKnowledgeRead,
} from '../composables/useKnowledge'
import CitationSource from './CitationSource.vue'
import GraphLinkForm from './GraphLinkForm.vue'

const props = defineProps<{ kbId: number; baseArchived: boolean; inline?: boolean }>()
defineEmits<{ closed: [] }>()
const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const actor = useKnowledgeActor()
// A role change cancels writes but preserves the user's draft/read context.
const readActor = computed(() => JSON.stringify(JSON.parse(actor.value).slice(0, 2)))
const reader = ref<HTMLElement | null>(null)
defineExpose({ focusReader: () => reader.value?.focus() })
const chunk = computed(() => (typeof route.query.evidence === 'string' ? route.query.evidence : ''))
const readKey = computed(() => JSON.stringify([props.kbId, chunk.value, readActor.value]))
const { data, error, loading, reload } = useKnowledgeRead((signal) => {
  const requestKey = readKey.value
  const kb = props.kbId
  const evidence = chunk.value
  return evidence
    ? knowledgeApi.evidence(kb, evidence, signal).then((value) => ({ ...value, requestKey }))
    : Promise.resolve(null)
})
const snapshot = shallowRef<{ key: string; value: NonNullable<typeof data.value> } | null>(null)
watch(
  data,
  (value) => {
    if (
      value?.requestKey === readKey.value &&
      value.hit.kb_id === props.kbId &&
      value.hit.chunk_id === chunk.value
    )
      snapshot.value = { key: value.requestKey, value }
  },
  { flush: 'sync' },
)
const current = computed(() =>
  snapshot.value?.key === readKey.value ? snapshot.value.value : null,
)
const {
  busy,
  error: actionError,
  run,
} = useKnowledgeAction(() => JSON.stringify([readKey.value, actor.value]))
const canWrite = computed(
  () =>
    ['ADMIN', 'EDITOR'].includes(auth.user?.role ?? '') &&
    !props.baseArchived &&
    !current.value?.archived &&
    !current.value?.historical &&
    !!current.value &&
    !error.value &&
    !loading.value,
)
const segments = computed(() =>
  current.value
    ? evidenceSegments(
        current.value.normalized_text,
        current.value.hit.location.start_offset,
        current.value.hit.location.end_offset,
      )
    : ['', '', ''],
)
const highlight = ref<HTMLElement | null>(null)
const linkForm = ref<InstanceType<typeof GraphLinkForm> | null>(null)
watch(data, async (value) => {
  if (value) {
    await nextTick()
    if (value === data.value) highlight.value?.scrollIntoView({ block: 'nearest' })
  }
})
function close() {
  if (linkForm.value && !linkForm.value.confirmClose()) return
  void router.push({ query: { ...route.query, evidence: undefined } })
}
onBeforeRouteUpdate((to, from) => {
  if (to.query.evidence !== from.query.evidence || to.params.id !== from.params.id) {
    return linkForm.value?.confirmClose() ?? true
  }
  return true
})
const downloadUrls = new Set<string>()
onBeforeUnmount(() => downloadUrls.forEach((url) => URL.revokeObjectURL(url)))
async function download() {
  const hit = current.value?.hit
  if (!hit || busy.value || loading.value || error.value) return
  const blob = await run((signal) => knowledgeApi.original(props.kbId, hit.document_id, signal))
  if (!blob) return
  const url = URL.createObjectURL(blob)
  downloadUrls.add(url)
  const a = document.createElement('a')
  a.href = url
  a.download = hit.document_name
  a.click()
}
function acceptRefreshed(value: KnowledgeEvidence) {
  if (value.hit.kb_id === props.kbId && value.hit.chunk_id === chunk.value && !loading.value) {
    data.value = { ...value, requestKey: readKey.value }
  }
}
</script>

<template>
  <component
    :is="inline ? 'aside' : UiDrawer"
    :class="{ 'kb-evidence-reader': inline }"
    :aria-label="t('kb.evidence')"
    :show="!!chunk"
    :width="'min(760px, 100vw)'"
    :close-on-esc="!busy"
    :mask-closable="!busy"
    @update:show="!$event && close()"
    @after-leave="$emit('closed')"
    @keydown.esc="inline && !busy && close()"
  >
    <UiDrawerContent :title="t('kb.evidence')" :closable="!inline && !busy">
      <template v-if="inline" #header>
        <span>{{ t('kb.evidence') }}</span>
        <UiButton size="small" :disabled="busy" @click="close">{{ t('kb.backToSearch') }}</UiButton>
      </template>
      <div ref="reader" tabindex="-1" class="kb-stack kb-inspector-content">
        <UiAlert v-if="error" type="error" role="alert"
          >{{ error }} <UiButton @click="reload">{{ t('kb.retry') }}</UiButton></UiAlert
        >
        <UiAlert v-if="actionError" type="error" role="alert">{{ actionError }}</UiAlert>
        <UiSpin :show="loading">
          <p v-if="loading" role="status">{{ t('kb.loading') }}</p>
          <div v-if="current" class="kb-stack">
            <h2 class="kb-wrap">{{ current.hit.document_name }}</h2>
            <UiAlert v-if="current.historical || current.archived" type="warning">{{
              t(current.archived ? 'kb.archivedEvidence' : 'kb.historicalEvidence')
            }}</UiAlert>
            <CitationSource
              :hit="current.hit"
              :quote="current.hit.text"
              :evidence="current"
              hide-document
            />
            <RouterLink
              v-if="current.historical && !current.archived && !baseArchived"
              :to="{
                name: 'knowledge-base-search',
                params: { id: kbId },
                query: { ...route.query, evidence: undefined },
              }"
              >{{ t('kb.backToSearch') }}</RouterLink
            >
            <div class="kb-actions">
              <UiButton :loading="busy" @click="download">{{ t('kb.original') }}</UiButton>
            </div>
            <details>
              <summary>{{ t('kb.retrieval.advanced') }}</summary>
              <UiTag size="small"
                >{{ current.parser_version }} · {{ current.chunker_version }}</UiTag
              >
              <p class="kb-wrap">{{ current.hit.index_id }}</p>
            </details>
            <p class="kb-muted">{{ t('kb.normalizedSource') }}</p>
            <div class="kb-source" tabindex="0" :aria-label="t('kb.evidence')">
              <span>{{ segments[0] }}</span
              ><mark ref="highlight" data-testid="kb-evidence-highlight">{{ segments[1] }}</mark
              ><span>{{ segments[2] }}</span>
            </div>
            <h2>{{ t('kb.manualReference') }}</h2>
            <p class="kb-muted">{{ t('kb.manualExplanation') }}</p>
            <div v-for="link in current.hit.graph_links" :key="link.id" class="kb-panel kb-stack">
              <RouterLink
                :to="{
                  name: 'graph-browse',
                  query: {
                    graph: link.graph_revision_id,
                    center: link.entity_iri,
                    kbReturn: route.fullPath,
                  },
                }"
                >{{ t('kb.exploreGraph') }}</RouterLink
              >
              <span
                >{{ t('kb.manualReference') }} ·
                {{ t('kb.graphRevision', { n: link.graph_revision_id }) }}</span
              >
              <RouterLink
                class="kb-wrap"
                :to="{
                  name: 'graph-entity-detail',
                  params: { id: link.entity_iri },
                  query: { graph: link.graph_revision_id, kbReturn: route.fullPath },
                }"
                >{{ link.entity_iri }}</RouterLink
              >
              <RouterLink
                v-if="link.fact_id"
                class="kb-wrap"
                :to="{
                  name: 'graph-evidence',
                  query: {
                    graph: link.graph_revision_id,
                    subject: link.entity_iri,
                    predicate: link.predicate,
                    object: link.object_iri,
                    fact_id: link.fact_id,
                    kbReturn: route.fullPath,
                  },
                }"
                >{{ t('kb.fact', { n: link.fact_id }) }} · {{ link.predicate }} ·
                {{ link.object_iri }}</RouterLink
              >
            </div>
            <GraphLinkForm
              :key="`${kbId}:${chunk}`"
              ref="linkForm"
              :kb-id="kbId"
              :evidence="current"
              :base-archived="baseArchived"
              :disabled="loading || !!error || !data"
              @saved="reload"
              @refreshed="acceptRefreshed"
            />
            <p v-if="!canWrite" class="kb-muted">{{ t('kb.linkReadonly') }}</p>
          </div>
        </UiSpin>
      </div>
    </UiDrawerContent>
  </component>
</template>

<style scoped>
.kb-evidence-reader {
  min-width: 0;
  position: sticky;
  top: 12px;
  max-height: calc(100vh - 100px);
  overflow: auto;
  border: 1px solid var(--border-default);
  border-radius: var(--radius-panel);
  background: var(--surface-panel);
}
.kb-evidence-reader :deep(.ui-overlay-title) {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  width: 100%;
}
@media (max-width: 1050px) {
  .kb-evidence-reader {
    position: static;
    max-height: none;
  }
}
</style>
