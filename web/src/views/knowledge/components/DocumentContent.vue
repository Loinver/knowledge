<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, useRoute } from 'vue-router'

import type { KnowledgeChunk, KnowledgeDocument } from '@/api/knowledge'
import { UiAlert, UiButton, UiEmpty } from '@/components/ui'

import { evidenceSegments, useKnowledgeMessage } from '../composables/useKnowledge'
import { documentReturnContext } from '../knowledgeNavigation'
import {
  SOURCE_PAGE_SIZE,
  sourceLineCount,
  sourceLineNumber,
  sourceLines,
  warningRange,
} from './document-content'
import type { useDocumentContent } from './useDocumentContent'

const props = defineProps<{
  kbId: number
  document: KnowledgeDocument
  documentPageSize?: number
  state: ReturnType<typeof useDocumentContent>
}>()
const emit = defineEmits<{ refresh: [] }>()
const { t } = useI18n()
const route = useRoute()
const evidenceDestination = computed(() => ({
  name: 'knowledge-base-search',
  params: { id: props.kbId },
  query: {
    evidence: selected.value?.id,
    documentReturn: documentReturnContext(
      props.kbId,
      route.query,
      props.documentPageSize ?? (Number(route.query.page_size) || 20),
    ),
    baseReturn:
      typeof route.query.baseReturn === 'string' &&
      /^\/knowledge-bases(?:\?|$)/.test(route.query.baseReturn)
        ? route.query.baseReturn
        : undefined,
    documents: [props.document.id],
  },
}))
const { reason } = useKnowledgeMessage()
const {
  pinned,
  content,
  chunks,
  selected,
  range,
  loading,
  paging,
  error,
  pageError,
  conflict,
  switched,
  sourcePage,
  sourceScroll,
  chunkScroll,
  available,
  changed,
  items,
  position,
  lastPage,
  load,
  select,
  jump,
  step,
  switchIndex,
  requestPage,
  retry,
} = props.state
const source = ref<HTMLElement | null>(null)
const chunkContainer = ref<HTMLElement | null>(null)
onMounted(() => {
  void nextTick(() => {
    if (source.value) source.value.scrollTop = sourceScroll.value
    if (chunkContainer.value) chunkContainer.value.scrollTop = chunkScroll.value
  })
})
const sourcePages = computed(() =>
  Math.max(1, Math.ceil(sourceLineCount(content.value?.normalized_text ?? '') / SOURCE_PAGE_SIZE)),
)
const lines = computed(() =>
  sourceLines(
    content.value?.normalized_text ?? '',
    (sourcePage.value - 1) * SOURCE_PAGE_SIZE + 1,
  ).map((line) => ({
    ...line,
    parts:
      range.value && range.value.start_offset < line.end && range.value.end_offset > line.start
        ? evidenceSegments(
            line.text,
            range.value.start_offset - line.start,
            range.value.end_offset - line.start,
          )
        : [line.text, '', ''],
  })),
)
watch(range, async () => {
  if (range.value && content.value)
    sourcePage.value =
      Math.floor(
        (sourceLineNumber(content.value.normalized_text, range.value.start_offset) - 1) /
          SOURCE_PAGE_SIZE,
      ) + 1
  await nextTick()
  source.value?.querySelector('[data-highlighted="true"]')?.scrollIntoView({ block: 'nearest' })
})
watch(content, () => {
  sourcePage.value = 1
})
watch(sourcePage, () => {
  sourceScroll.value = 0
  if (source.value) source.value.scrollTop = 0
})
function location(chunk: KnowledgeChunk) {
  return [
    chunk.section,
    chunk.location.row_number != null ? t('kb.row', { n: chunk.location.row_number }) : '',
    chunk.location.paragraph_number != null
      ? t('kb.paragraph', { n: chunk.location.paragraph_number })
      : '',
    t('kb.lines', { start: chunk.location.start_line, end: chunk.location.end_line }),
  ]
    .filter(Boolean)
    .join(' · ')
}
function jumpWarning(warning: unknown) {
  const location = warningRange(warning)
  if (location) jump(location.start_offset, location)
}
</script>

<template>
  <div class="document-content kb-stack" data-testid="kb-document-content">
    <UiEmpty v-if="!pinned" :description="t('kb.content.noActive')" />
    <template v-else>
      <div class="kb-meta">
        <strong>{{ t('kb.generation', { n: pinned.generation }) }}</strong>
        <span>{{ pinned.parser_version }} · {{ pinned.chunker_version }}</span>
      </div>
      <UiAlert v-if="changed" type="warning" role="status">
        {{
          t(available ? 'kb.content.newIndex' : 'kb.content.unavailableIndex', {
            n: available?.generation,
          })
        }}
        <UiButton v-if="available" size="small" @click="switchIndex">{{
          t('kb.content.switch')
        }}</UiButton>
      </UiAlert>
      <UiAlert v-if="switched && !changed" type="info" role="status">
        {{ t('kb.content.switched', { n: pinned.generation }) }}
      </UiAlert>
      <UiAlert v-if="conflict" type="warning" role="alert">
        {{ t('kb.content.conflict') }}
        <UiButton size="small" @click="emit('refresh')">{{ t('kb.content.reload') }}</UiButton>
      </UiAlert>
      <UiAlert v-else-if="error" type="error" role="alert">
        {{ error }} <UiButton size="small" @click="load">{{ t('kb.retry') }}</UiButton>
      </UiAlert>
      <p v-if="loading" role="status">{{ t('kb.loading') }}</p>
      <template v-if="content">
        <p class="kb-muted">{{ t('kb.content.readonly') }}</p>
        <div class="document-warnings kb-stack">
          <UiAlert v-for="(warning, index) in content.warnings" :key="index" type="warning">
            {{ reason(String(warning.reason ?? '')) }}
            <UiButton
              v-if="warningRange(warning)"
              size="small"
              :disabled="loading || paging || conflict"
              @click="jumpWarning(warning)"
            >
              {{ t('kb.content.warningLocation') }}
            </UiButton>
          </UiAlert>
        </div>
        <div class="document-columns" :aria-busy="loading || paging">
          <section class="document-column">
            <h3>{{ t('kb.content.sourceTitle') }}</h3>
            <div
              ref="source"
              class="document-source document-scroll"
              tabindex="0"
              :aria-label="t('kb.content.sourceTitle')"
              data-testid="kb-document-source"
              @scroll="sourceScroll = ($event.target as HTMLElement).scrollTop"
            >
              <div v-for="line in lines" :key="line.number" class="document-line">
                <button
                  type="button"
                  class="document-line-number"
                  :data-offset="line.start"
                  :aria-label="t('kb.content.lineLocation', { n: line.number })"
                  :disabled="loading || conflict"
                  @click="jump(line.start)"
                >
                  {{ line.number }}
                </button>
                <span class="document-line-text"
                  ><span>{{ line.parts[0] }}</span
                  ><mark
                    v-if="line.parts[1]"
                    data-highlighted="true"
                    data-testid="kb-chunk-highlight"
                    >{{ line.parts[1] }}</mark
                  ><span>{{ line.parts[2] }}</span></span
                >
              </div>
            </div>
            <nav
              v-if="sourcePages > 1"
              class="kb-actions document-navigation"
              :aria-label="t('kb.content.sourcePagination')"
            >
              <UiButton size="small" :disabled="sourcePage <= 1" @click="sourcePage--">{{
                t('kb.content.sourcePreviousPage')
              }}</UiButton>
              <span>{{ t('kb.content.page', { page: sourcePage, pages: sourcePages }) }}</span>
              <UiButton size="small" :disabled="sourcePage >= sourcePages" @click="sourcePage++">{{
                t('kb.content.sourceNextPage')
              }}</UiButton>
            </nav>
          </section>
          <section class="document-column">
            <h3>{{ t('kb.content.chunksTitle', { n: chunks?.total ?? 0 }) }}</h3>
            <UiAlert v-if="pageError && !conflict" type="error" role="alert"
              >{{ pageError }}
              <UiButton size="small" @click="retry">{{ t('kb.retry') }}</UiButton></UiAlert
            >
            <p v-if="paging" role="status">{{ t('kb.loading') }}</p>
            <div
              ref="chunkContainer"
              class="document-scroll document-chunks"
              tabindex="0"
              :aria-label="t('kb.content.chunksTitle', { n: chunks?.total ?? 0 })"
              @scroll="chunkScroll = ($event.target as HTMLElement).scrollTop"
            >
              <UiEmpty v-if="!items.length" :description="t('kb.content.noChunks')" />
              <ol v-else class="document-chunk-list">
                <li v-for="chunk in items" :key="chunk.id">
                  <button
                    type="button"
                    class="document-chunk"
                    :class="{ selected: selected?.id === chunk.id }"
                    :aria-pressed="selected?.id === chunk.id"
                    :data-chunk="chunk.id"
                    @click="select(chunk)"
                  >
                    <strong>{{ t('kb.content.chunkOrdinal', { n: chunk.ordinal }) }}</strong>
                    <span class="kb-muted">{{ location(chunk) }}</span>
                    <span class="document-chunk-text">{{ chunk.text }}</span>
                  </button>
                </li>
              </ol>
            </div>
            <div
              class="kb-actions document-navigation"
              :aria-label="t('kb.content.chunkNavigation')"
            >
              <UiButton
                size="small"
                :disabled="
                  loading ||
                  paging ||
                  conflict ||
                  !items.length ||
                  (position === 0 && chunks?.page === 1)
                "
                @click="step(-1)"
                >{{ t('kb.content.previousChunk') }}</UiButton
              >
              <UiButton
                size="small"
                :disabled="
                  loading ||
                  paging ||
                  conflict ||
                  !items.length ||
                  (position === items.length - 1 && chunks?.page === lastPage)
                "
                @click="step(1)"
                >{{ t('kb.content.nextChunk') }}</UiButton
              >
              <RouterLink v-if="selected" :to="evidenceDestination">{{
                t('kb.evidence')
              }}</RouterLink>
            </div>
            <nav
              v-if="chunks && lastPage > 1"
              class="kb-actions document-navigation"
              :aria-label="t('kb.content.pageNavigation')"
            >
              <UiButton
                size="small"
                :disabled="loading || paging || conflict || chunks.page <= 1"
                @click="requestPage({ page: chunks.page - 1 })"
                >{{ t('kb.content.previousPage') }}</UiButton
              >
              <span>{{ t('kb.content.page', { page: chunks.page, pages: lastPage }) }}</span>
              <UiButton
                size="small"
                :disabled="loading || paging || conflict || chunks.page >= lastPage"
                @click="requestPage({ page: chunks.page + 1 })"
                >{{ t('kb.content.nextPage') }}</UiButton
              >
            </nav>
          </section>
        </div>
      </template>
    </template>
  </div>
</template>

<style scoped>
.document-content {
  min-width: 0;
  container-type: inline-size;
}
.document-columns {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 0.85fr);
  gap: var(--space-3);
}
.document-column {
  min-width: 0;
}
.document-column h3 {
  margin: 0 0 var(--space-2);
  font-size: var(--font-body);
}
.document-scroll {
  max-height: min(52vh, 560px);
  overflow: auto;
  overscroll-behavior: contain;
  border: 1px solid var(--border-default);
  border-radius: var(--radius-control);
  background: var(--surface-panel);
}
.document-source {
  padding: var(--space-2) 0;
  font-family: var(--font-mono);
  font-size: 13px;
  line-height: 1.65;
}
.document-line {
  display: flex;
  min-width: 0;
}
.document-line-number {
  flex: 0 0 3.5em;
  align-self: flex-start;
  padding: 0 var(--space-2);
  color: var(--foreground-muted);
  background: transparent;
  border: 0;
  text-align: right;
  cursor: pointer;
  font: inherit;
}
.document-line-text {
  min-width: 0;
  padding-right: var(--space-2);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
mark {
  color: var(--foreground-primary);
  background: color-mix(in srgb, var(--status-not-run) 20%, var(--surface-panel));
}
.document-chunk-list {
  margin: 0;
  padding: var(--space-2);
  list-style: none;
}
.document-chunk {
  display: grid;
  width: 100%;
  gap: var(--space-2);
  padding: var(--space-3);
  border: 1px solid transparent;
  border-radius: var(--radius-control);
  color: var(--foreground-primary);
  background: transparent;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.document-chunk:hover,
.document-chunk.selected {
  border-color: var(--border-default);
  background: var(--accent-soft);
}
.document-chunk-text {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.document-navigation {
  margin-top: var(--space-2);
}
button:focus-visible,
.document-scroll:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}
@container (max-width: 600px) {
  .document-columns {
    grid-template-columns: minmax(0, 1fr);
  }
  .document-scroll {
    max-height: 32vh;
  }
}
</style>
