<script setup lang="ts">
import './knowledge.css'

import { useMediaQuery } from '@vueuse/core'
import { computed, nextTick, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, useRoute, useRouter } from 'vue-router'

import { knowledgeApi, type KnowledgeSearchRequest } from '@/api/knowledge'
import PageHeader from '@/components/PageHeader.vue'
import { FormField, SearchPanel } from '@/components/ui'
import {
  UiAlert,
  UiButton,
  UiEmpty,
  UiInputNumber,
  UiPagination,
  UiSelect,
  UiSpin,
} from '@/components/ui'
import { useListPageSize } from '@/composables/useListPageSize'
import { usePageIdentity } from '@/layout/navigation/usePageIdentity'

import AnswerCitation from './components/AnswerCitation.vue'
import EvidenceDrawer from './components/EvidenceDrawer.vue'
import SearchHit from './components/SearchHit.vue'
import { positivePage, useKnowledgeActor, useKnowledgeRead } from './composables/useKnowledge'
import {
  restoreDocumentContext,
  searchDocuments,
  searchFormats,
  searchTopK,
} from './knowledgeNavigation'
import { groupHits } from './knowledgeReading'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const id = computed(() => Number(route.params.id))
const actor = useKnowledgeActor()
const narrow = useMediaQuery('(max-width: 1050px)')
const evidenceOpen = computed(
  () => typeof route.query.evidence === 'string' && !!route.query.evidence,
)
const resultRegion = ref<HTMLElement | null>(null)
const evidenceReader = ref<InstanceType<typeof EvidenceDrawer> | null>(null)
const base = useKnowledgeRead((signal) => {
  void actor.value
  return knowledgeApi.get(id.value, signal)
})
usePageIdentity(() => (base.data.value?.id === id.value ? base.data.value.name : ''))
const capabilities = useKnowledgeRead((signal) => {
  void actor.value
  return knowledgeApi.capabilities(signal)
})
const documents = useKnowledgeRead((signal) => {
  void actor.value
  return knowledgeApi.documents(
    id.value,
    { page: 1, page_size: 100, status: 'active', sort: 'name' },
    signal,
  )
})
const documentIds = ref<string[]>([])
const formats = ref<('txt' | 'md' | 'csv')[]>([])
const topK = ref(50)
const groupByDocument = computed(() => route.query.group === 'document')
const documentOptions = computed(
  () => documents.data.value?.items.map((doc) => ({ value: doc.id, label: doc.name })) ?? [],
)
const topKOptions = [5, 10, 20, 50].map((value) => ({ value, label: String(value) }))
const formatOptions = ['txt', 'md', 'csv'].map((value) => ({ value, label: value.toUpperCase() }))
const q = ref('')
const mode = ref<NonNullable<KnowledgeSearchRequest['mode']>>('KEYWORD')
const kind = ref('search')
const threshold = ref<number | null>(0.25)
const expanded = ref(false)
const { pageSize, pageSizes, resolvePageSize } = useListPageSize(
  'knowledge-search-hits',
  () => route.query.page_size,
  { sizes: [10, 20, 50], defaultSize: 10, useDefaultPreference: false },
)
watch(
  () => route.query.page_size,
  (value) => {
    pageSize.value = resolvePageSize(value)
  },
  { flush: 'sync' },
)
const requestKey = computed(() =>
  JSON.stringify([
    id.value,
    typeof route.query.q === 'string' ? route.query.q : '',
    route.query.mode === 'SEMANTIC' || route.query.mode === 'HYBRID' ? route.query.mode : 'KEYWORD',
    route.query.kind === 'answer' ? 'answer' : 'search',
    typeof route.query.min_similarity === 'string' &&
    Number.isFinite(Number(route.query.min_similarity))
      ? Math.max(-1, Math.min(1, Number(route.query.min_similarity)))
      : 0.25,
    searchTopK(route.query.top_k),
    searchDocuments(route.query.documents),
    searchFormats(route.query.formats),
    actor.value,
  ]),
)
watch(
  requestKey,
  (value) => {
    const [, query, searchMode, searchKind, similarity, limit, scope, types] = JSON.parse(value)
    q.value = query
    mode.value = searchMode
    kind.value = searchKind
    threshold.value = similarity
    topK.value = limit
    documentIds.value = scope
    formats.value = types
  },
  { immediate: true },
)
type SearchData = {
  key: string
  retrieval: Awaited<ReturnType<typeof knowledgeApi.search>>
  answer: Awaited<ReturnType<typeof knowledgeApi.answer>> | null
}
const { data, error, loading, cancelled, cancel, reload } = useKnowledgeRead<SearchData>(
  (signal) => {
    const key = requestKey.value
    const [kbId, query, searchMode, searchKind, similarity, limit, scope, types] = JSON.parse(key)
    if (!query.trim() || query.trim().length > 2000) return Promise.resolve(null)
    const payload: KnowledgeSearchRequest = {
      q: query,
      mode: searchMode,
      min_similarity: similarity,
      top_k: limit,
      document_ids: scope,
      formats: types,
    }
    return searchKind === 'answer'
      ? knowledgeApi
          .answer(kbId, payload, signal)
          .then((answer) => ({ key, retrieval: answer.retrieval, answer }))
      : knowledgeApi
          .search(kbId, payload, signal)
          .then((retrieval) => ({ key, retrieval, answer: null }))
  },
)
const snapshot = shallowRef<{ key: string; value: SearchData } | null>(null)
watch(data, (value) => {
  if (value?.key === requestKey.value) snapshot.value = { key: value.key, value }
})
const current = computed(
  () =>
    (data.value?.key === requestKey.value ? data.value : null) ??
    (snapshot.value?.key === requestKey.value ? snapshot.value.value : null),
)
const retainedStatus = computed(() => {
  if (!current.value || data.value) return ''
  if (loading.value) return 'kb.searchRetainedLoading'
  if (cancelled.value) return 'kb.searchCancelledRetained'
  return error.value ? 'kb.searchFailedRetained' : ''
})
const baseReturn = computed(() =>
  typeof route.query.baseReturn === 'string' &&
  /^\/knowledge-bases(?:\?|$)/.test(route.query.baseReturn)
    ? route.query.baseReturn
    : undefined,
)
const documentReturn = computed(() => {
  const restored = restoreDocumentContext(route.query.documentReturn, id.value)
  return Object.keys(restored).length ? String(route.query.documentReturn) : undefined
})
const documentQuery = computed(() => ({
  ...restoreDocumentContext(documentReturn.value, id.value),
  baseReturn: baseReturn.value,
}))
const modes = computed(() =>
  ['KEYWORD', 'SEMANTIC', 'HYBRID'].map((value) => ({
    value,
    label: t(`kb.mode.${value}`),
    disabled: value !== 'KEYWORD' && !capabilities.data.value?.embedding_configured,
  })),
)
const kinds = computed(() => [
  { value: 'search', label: t('kb.search') },
  { value: 'answer', label: t('kb.answer'), disabled: !capabilities.data.value?.chat_configured },
])
const page = computed(() =>
  Math.min(
    positivePage(route.query.page),
    Math.max(1, Math.ceil((current.value?.retrieval.items.length ?? 0) / pageSize.value)),
  ),
)
const orderedHits = computed(() => {
  const items = current.value?.retrieval.items ?? []
  return groupByDocument.value ? groupHits(items).flatMap((group) => group.hits) : items
})
const hits = computed(() =>
  orderedHits.value.slice((page.value - 1) * pageSize.value, page.value * pageSize.value),
)
const hitGroups = computed(() =>
  groupByDocument.value ? groupHits(hits.value) : [{ id: '', name: '', hits: hits.value }],
)
function changeGrouping(value: string) {
  void router.push({
    query: { ...route.query, group: value === 'document' ? value : undefined, page: 1 },
  })
}
watch([data, pageSize, () => route.query.page], ([value]) => {
  if (!value || loading.value || error.value) return
  if (positivePage(route.query.page) !== page.value)
    void router.replace({ query: { ...route.query, page: page.value } })
})
let changingPageSize = false
function changePage(value: number) {
  if (changingPageSize) return
  void router.push({ query: { ...route.query, page: value } })
}
async function changePageSize(value: number) {
  if (changingPageSize) return
  changingPageSize = true
  try {
    await router.push({ query: { ...route.query, page_size: resolvePageSize(value), page: 1 } })
  } finally {
    changingPageSize = false
  }
}
const canSubmit = computed(
  () =>
    q.value.trim().length > 0 &&
    q.value.trim().length <= 2000 &&
    (threshold.value == null ||
      (Number.isFinite(threshold.value) && threshold.value >= -1 && threshold.value <= 1)) &&
    !!base.data.value &&
    base.data.value.id === id.value &&
    !base.error.value &&
    !base.data.value.archived &&
    !!capabilities.data.value &&
    (mode.value === 'KEYWORD' || capabilities.data.value.embedding_configured) &&
    (kind.value !== 'answer' || capabilities.data.value.chat_configured),
)
function submit() {
  if (!canSubmit.value) return
  const nextKey = JSON.stringify([
    id.value,
    q.value.trim(),
    mode.value,
    kind.value,
    threshold.value ?? 0.25,
    topK.value,
    searchDocuments(documentIds.value),
    searchFormats(formats.value),
    actor.value,
  ])
  if (loading.value && nextKey === requestKey.value) return
  const query = {
    baseReturn: baseReturn.value,
    documentReturn: documentReturn.value,
    q: q.value.trim(),
    mode: mode.value,
    kind: kind.value,
    min_similarity: threshold.value ?? 0.25,
    top_k: topK.value,
    documents: searchDocuments(documentIds.value),
    formats: searchFormats(formats.value),
    group: groupByDocument.value ? 'document' : undefined,
    page: 1,
    page_size: pageSize.value,
  }
  const next = router.resolve({ name: 'knowledge-base-search', params: { id: id.value }, query })
  if (next.fullPath === route.fullPath) reload()
  else {
    const sameRequest = nextKey === requestKey.value
    void router.push(next).then((failure) => {
      // Adding explicit defaults changes the URL without changing request identity.
      if (!failure && sameRequest && requestKey.value === nextKey) reload()
    })
  }
}
function clearSearch(reset = false) {
  cancel()
  snapshot.value = null
  q.value = ''
  if (reset) {
    mode.value = 'KEYWORD'
    kind.value = 'search'
    threshold.value = 0.25
    topK.value = 50
    documentIds.value = []
    formats.value = []
  }
  void router.push({
    query: {
      baseReturn: baseReturn.value,
      documentReturn: documentReturn.value,
      page_size: pageSize.value,
      mode: reset ? undefined : route.query.mode,
      kind: reset ? undefined : route.query.kind,
      min_similarity: reset ? undefined : route.query.min_similarity,
      top_k: reset ? undefined : route.query.top_k,
      documents: reset ? undefined : route.query.documents,
      formats: reset ? undefined : route.query.formats,
      group: reset ? undefined : route.query.group,
    },
  })
}
let evidenceTrigger: HTMLElement | null = null
async function openEvidence(chunk: string, event: MouseEvent) {
  evidenceTrigger = event.currentTarget as HTMLElement
  await router.push({ query: { ...route.query, evidence: chunk } })
  await nextTick()
  evidenceReader.value?.focusReader()
}
function restoreFocus() {
  if (evidenceTrigger?.isConnected) evidenceTrigger.focus()
  else resultRegion.value?.focus()
}
watch(evidenceOpen, async (open, previous) => {
  if (!open && previous) {
    await nextTick()
    restoreFocus()
  }
})
</script>

<template>
  <section class="kb-page kb-search-page">
    <PageHeader
      :title="t('kb.searchTitle')"
      :description="base.data.value?.name"
      :identity="
        base.data.value ? `${base.data.value.id} · r${base.data.value.index_revision}` : undefined
      "
    >
      <template #actions
        ><RouterLink
          :to="{ name: 'knowledge-base-detail', params: { id }, query: documentQuery }"
          >{{ t('kb.backToDocuments') }}</RouterLink
        ></template
      >
    </PageHeader>
    <UiAlert v-if="base.error.value" type="error"
      >{{ base.error.value }} <UiButton @click="base.reload">{{ t('kb.retry') }}</UiButton></UiAlert
    >
    <UiAlert v-if="base.data.value?.archived" type="warning">{{ t('kb.archivedNotice') }}</UiAlert>
    <UiAlert v-if="capabilities.error.value" type="error"
      >{{ capabilities.error.value }}
      <UiButton @click="capabilities.reload">{{ t('kb.retry') }}</UiButton></UiAlert
    >
    <section class="kb-panel kb-stack kb-query-panel">
      <SearchPanel
        v-model:query="q"
        v-model:expanded="expanded"
        :label="t('kb.queryPlaceholder')"
        :placeholder="t('kb.queryPlaceholder')"
        :loading="loading"
        @submit="submit"
        @clear="clearSearch()"
        @reset="clearSearch(true)"
      >
        <template #filters>
          <UiSelect
            v-model:value="mode"
            class="w-full sm:w-40"
            :options="modes"
            :aria-label="t('kb.searchMode')"
          />
          <UiSelect
            v-model:value="kind"
            class="w-full sm:w-36"
            :options="kinds"
            :aria-label="t('kb.resultKind')"
          />
        </template>
        <template #actions="{ clear, reset }">
          <UiButton attr-type="submit" type="primary" :disabled="!canSubmit" :loading="loading">{{
            t('kb.runSearch')
          }}</UiButton>
          <UiButton v-if="loading" @click="cancel">{{ t('kb.cancelSearch') }}</UiButton>
          <UiButton quaternary :disabled="!q" @click="clear">{{ t('ds.search.clear') }}</UiButton>
          <UiButton quaternary @click="reset">{{ t('ds.search.reset') }}</UiButton>
        </template>
        <template #advanced>
          <FormField :label="t('kb.retrieval.documentScope')" :help="t('kb.retrieval.scopeHelp')">
            <UiSelect
              v-model:value="documentIds"
              multiple
              filterable
              clearable
              :options="documentOptions"
              :loading="documents.loading.value"
              :aria-label="t('kb.retrieval.documentScope')"
            />
            <UiAlert v-if="documents.error.value" type="error"
              >{{ documents.error.value }}
              <UiButton @click="documents.reload">{{ t('kb.retry') }}</UiButton></UiAlert
            >
          </FormField>
          <FormField :label="t('kb.retrieval.formats')">
            <UiSelect
              v-model:value="formats"
              multiple
              clearable
              :options="formatOptions"
              :aria-label="t('kb.retrieval.formats')"
            />
          </FormField>
          <FormField :label="t('kb.retrieval.topK')" :help="t('kb.retrieval.topKHelp')">
            <UiSelect
              v-model:value="topK"
              :options="topKOptions"
              :aria-label="t('kb.retrieval.topK')"
            />
          </FormField>
          <FormField :label="t('kb.minSimilarity')" :help="t('kb.scoreExplanation')">
            <UiInputNumber v-model:value="threshold" :min="-1" :max="1" :step="0.05" />
          </FormField>
        </template>
      </SearchPanel>
      <UiAlert v-if="q.trim().length > 2000" type="warning">{{
        t('ds.form.maxLength', { max: 2000 })
      }}</UiAlert>
      <div
        v-if="
          capabilities.data.value &&
          (!capabilities.data.value.embedding_configured ||
            !capabilities.data.value.chat_configured)
        "
        class="kb-capability-notes"
      >
        <p v-if="!capabilities.data.value.embedding_configured" class="kb-muted">
          {{ t('kb.semanticUnavailable') }}
        </p>
        <p v-if="!capabilities.data.value.chat_configured" class="kb-muted">
          {{ t('kb.answerUnavailable') }}
        </p>
      </div>
    </section>
    <UiAlert v-if="error" type="error" role="alert"
      >{{ error }} <UiButton @click="reload">{{ t('kb.retry') }}</UiButton></UiAlert
    >
    <UiAlert v-if="retainedStatus" :type="loading ? 'info' : 'warning'" role="status">{{
      t(retainedStatus)
    }}</UiAlert>
    <UiSpin :show="loading">
      <p v-if="loading" role="status">{{ t('kb.searching') }}</p>
      <div
        v-if="current || evidenceOpen"
        class="kb-search-workspace"
        :class="{ 'has-evidence': evidenceOpen }"
      >
        <section
          v-if="current"
          v-show="!narrow || !evidenceOpen"
          ref="resultRegion"
          tabindex="-1"
          class="kb-stack kb-results"
          :aria-label="t('kb.search')"
        >
          <section
            v-if="current.answer"
            class="kb-panel kb-stack"
            data-testid="kb-extractive-answer"
          >
            <h2>{{ t('kb.answer') }}</h2>
            <p class="kb-muted">{{ t('kb.answerExplanation') }}</p>
            <UiAlert v-if="current.answer.status === 'INSUFFICIENT_EVIDENCE'" type="warning">{{
              t('kb.insufficientEvidence')
            }}</UiAlert>
            <AnswerCitation
              v-for="(citation, index) in current.answer.citations"
              :key="`${citation.source.chunk_id}:${index}`"
              :citation="citation"
              :number="index + 1"
              @evidence="openEvidence(citation.source.chunk_id, $event)"
            />
          </section>
          <div class="kb-results-toolbar">
            <div class="kb-results-summary">
              <div class="kb-meta" role="status">
                <span>{{
                  t('kb.searchSummary', {
                    matches: current.retrieval.total_matches,
                    shown: current.retrieval.items.length,
                    documents: current.retrieval.coverage.searchable_documents,
                    total: current.retrieval.coverage.total_documents,
                  })
                }}</span>
              </div>
              <p class="kb-muted">
                {{ t('kb.retrieval.limitSummary', { k: current.retrieval.top_k, size: pageSize }) }}
              </p>
            </div>
            <UiSelect
              :value="groupByDocument ? 'document' : 'rank'"
              :options="[
                { value: 'rank', label: t('kb.retrieval.rankOrder') },
                { value: 'document', label: t('kb.retrieval.groupDocuments') },
              ]"
              :aria-label="t('kb.retrieval.presentation')"
              @update:value="changeGrouping"
            />
          </div>
          <p v-if="groupByDocument" class="kb-muted">{{ t('kb.retrieval.groupHelp') }}</p>
          <UiAlert
            v-if="
              current.retrieval.coverage.failed_documents ||
              current.retrieval.coverage.processing_documents ||
              current.retrieval.coverage.partial_documents ||
              current.retrieval.coverage.excluded_semantic_chunks
            "
            type="warning"
            >{{
              t('kb.coverageWarning', {
                failed: current.retrieval.coverage.failed_documents,
                processing: current.retrieval.coverage.processing_documents,
                partial: current.retrieval.coverage.partial_documents,
                excluded: current.retrieval.coverage.excluded_semantic_chunks,
              })
            }}</UiAlert
          >

          <div v-if="!current.retrieval.items.length" class="kb-stack">
            <UiEmpty
              class="kb-empty"
              :description="
                t(
                  current.retrieval.coverage.total_documents > 0 &&
                    !current.retrieval.coverage.searchable_documents
                    ? 'kb.retrieval.indexPending'
                    : 'kb.noResults',
                )
              "
            />
            <p class="kb-muted">
              {{
                t(
                  current.retrieval.coverage.searchable_documents
                    ? 'kb.retrieval.noMatchHelp'
                    : 'kb.retrieval.indexHelp',
                )
              }}
            </p>
            <RouterLink
              :to="{ name: 'knowledge-base-detail', params: { id }, query: documentQuery }"
              >{{ t('kb.backToDocuments') }}</RouterLink
            >
          </div>
          <template v-else
            ><section v-for="group in hitGroups" :key="group.id" class="kb-stack">
              <h2 v-if="groupByDocument" class="kb-wrap">{{ group.name }}</h2>
              <SearchHit
                v-for="hit in group.hits"
                :key="hit.chunk_id"
                :hit="hit"
                :query="current.retrieval.query"
                :mode="current.retrieval.mode"
                @evidence="openEvidence(hit.chunk_id, $event)"
              />
            </section>
            <div class="kb-pagination">
              <UiPagination
                :page="page"
                :page-size="pageSize"
                :page-sizes="pageSizes"
                show-size-picker
                :item-count="current.retrieval.items.length"
                :disabled="loading || !!error"
                @update:page="changePage"
                @update:page-size="changePageSize"
              />
            </div>
          </template>
          <details class="kb-panel kb-stack">
            <summary>{{ t('kb.retrieval.advanced') }}</summary>
            <header class="kb-panel-heading">
              <h2>{{ t('kb.coverage') }}</h2>
              <code>{{ current.retrieval.ranking_version }}</code>
            </header>
            <dl class="kb-facts">
              <dt>{{ t('kb.documents') }}</dt>
              <dd>{{ current.retrieval.coverage.total_documents }}</dd>
              <dt>{{ t('kb.searchable') }}</dt>
              <dd>{{ current.retrieval.coverage.searchable_documents }}</dd>
              <dt>{{ t('kb.processing') }}</dt>
              <dd>{{ current.retrieval.coverage.processing_documents }}</dd>
              <dt>{{ t('kb.failedPartial') }}</dt>
              <dd>
                {{ current.retrieval.coverage.failed_documents }} /
                {{ current.retrieval.coverage.partial_documents }}
              </dd>
            </dl>
            <p class="kb-muted">{{ t('kb.resultLimit') }}</p>
            <details class="kb-score-help">
              <summary>{{ t('kb.rankScore', { score: '' }) }}</summary>
              <p class="kb-muted">{{ t('kb.scoreExplanation') }}</p>
            </details>
          </details>
        </section>
        <EvidenceDrawer
          v-if="evidenceOpen"
          ref="evidenceReader"
          :kb-id="id"
          :base-archived="base.data.value?.archived ?? true"
          inline
          @closed="restoreFocus"
        />
      </div>
      <UiEmpty
        v-else-if="!loading && !error"
        class="kb-empty"
        :description="t(cancelled ? 'kb.searchCancelled' : 'kb.searchPrompt')"
      />
    </UiSpin>
  </section>
</template>

<style scoped>
.kb-results-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2) var(--space-4);
  min-width: 0;
}
.kb-results-summary {
  display: grid;
  gap: var(--space-1);
  flex: 1 1 320px;
  min-width: 0;
}
.kb-results-summary p {
  margin: 0;
}
.kb-results-toolbar > .ui-select {
  flex: 0 1 240px;
  min-width: 0;
  max-width: 100%;
}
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
