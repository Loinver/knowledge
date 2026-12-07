import { computed, nextTick, onBeforeUnmount, ref, shallowRef, watch } from 'vue'

import {
  knowledgeApi,
  type KnowledgeChunk,
  type KnowledgeChunkPage,
  type KnowledgeContent,
  type KnowledgeDocument,
} from '@/api/knowledge'

import { useKnowledgeActor, useKnowledgeMessage } from '../composables/useKnowledge'
import {
  chunkAtOffset,
  orderedChunks,
  ownsContent,
  sameIndex,
  type SourceRange,
} from './document-content'

/** This opened document owns one pinned index, and each request owns its completion. */
export function useDocumentContent(kbId: () => number, document: () => KnowledgeDocument | null) {
  const actor = useKnowledgeActor()
  const readActor = computed(() => JSON.stringify(JSON.parse(actor.value).slice(0, 2)))
  const { message } = useKnowledgeMessage()
  const pinned = shallowRef<KnowledgeDocument['active_index']>(null)
  const content = shallowRef<KnowledgeContent | null>(null)
  const chunks = shallowRef<KnowledgeChunkPage | null>(null)
  const selected = shallowRef<KnowledgeChunk | null>(null)
  const range = shallowRef<SourceRange | null>(null)
  const loading = ref(false)
  const paging = ref(false)
  const error = ref('')
  const pageError = ref('')
  const conflict = ref(false)
  const switched = ref(false)
  const sourcePage = ref(1)
  const sourceScroll = ref(0)
  const chunkScroll = ref(0)
  const owner = computed(() => JSON.stringify([kbId(), document()?.id, readActor.value]))
  const context = computed(() =>
    JSON.stringify([owner.value, pinned.value?.id, pinned.value?.generation]),
  )
  const available = computed(() => document()?.active_index ?? null)
  const changed = computed(() => !sameIndex(pinned.value ?? null, available.value))
  const items = computed(() => orderedChunks(chunks.value?.items ?? []))
  const position = computed(() => items.value.findIndex((chunk) => chunk.id === selected.value?.id))
  const lastPage = computed(() =>
    chunks.value ? Math.max(1, Math.ceil(chunks.value.total / chunks.value.page_size)) : 1,
  )
  let initial: AbortController | undefined
  let pageRequest: AbortController | undefined
  let retryPage: (() => Promise<void>) | undefined
  function cancel() {
    initial?.abort()
    pageRequest?.abort()
    loading.value = false
    paging.value = false
  }
  function clear() {
    cancel()
    content.value = null
    chunks.value = null
    selected.value = null
    range.value = null
    error.value = ''
    pageError.value = ''
    conflict.value = false
    sourcePage.value = 1
    sourceScroll.value = 0
    chunkScroll.value = 0
    retryPage = undefined
  }
  let disposed = false
  onBeforeUnmount(() => {
    disposed = true
    cancel()
  })
  const active = (controller: AbortController, key: string) =>
    !controller.signal.aborted && key === context.value
  function fail(err: unknown, page = false) {
    const reason = (err as { params?: { reason?: string } })?.params?.reason
    if (reason === 'knowledge_index_changed') conflict.value = true
    if (page) pageError.value = message(err)
    else error.value = message(err)
  }
  function applySelection(chunk: KnowledgeChunk) {
    selected.value = chunk
    range.value = chunk.location
  }
  function select(chunk: KnowledgeChunk) {
    pageRequest?.abort()
    paging.value = false
    pageError.value = ''
    applySelection(chunk)
  }
  async function load() {
    const index = pinned.value
    const doc = document()?.id
    if (!index || !doc) return
    cancel()
    const controller = new AbortController()
    initial = controller
    const key = context.value
    const kb = kbId()
    loading.value = true
    error.value = ''
    pageError.value = ''
    try {
      const [source, page] = await Promise.all([
        knowledgeApi.content(kb, doc, index.id, index.generation, controller.signal),
        knowledgeApi.chunks(
          kb,
          doc,
          index.id,
          index.generation,
          { page: 1, page_size: 20 },
          controller.signal,
        ),
      ])
      if (!active(controller, key)) return
      if (
        !ownsContent(source, doc, index) ||
        !ownsContent(page, doc, index) ||
        page.items.some((chunk) => !ownsContent(chunk, doc, index))
      ) {
        fail({ code: 'KG.REVISION_CONFLICT', params: { reason: 'knowledge_index_changed' } })
        return
      }
      content.value = source
      chunks.value = page
      selected.value = null
      range.value = null
      sourcePage.value = 1
      sourceScroll.value = 0
      chunkScroll.value = 0
      conflict.value = false
    } catch (err) {
      if (active(controller, key)) fail(err)
    } finally {
      if (active(controller, key)) loading.value = false
    }
  }
  async function requestPage(
    params: { page?: number; offset?: number },
    edge?: 'first' | 'last',
    highlight?: SourceRange,
  ) {
    const index = pinned.value
    const doc = document()?.id
    if (!index || !doc || loading.value || conflict.value) return
    pageRequest?.abort()
    const controller = new AbortController()
    pageRequest = controller
    const key = context.value
    const kb = kbId()
    retryPage = () => requestPage(params, edge, highlight)
    paging.value = true
    pageError.value = ''
    try {
      const page = await knowledgeApi.chunks(
        kb,
        doc,
        index.id,
        index.generation,
        { ...params, page_size: chunks.value?.page_size ?? 20 },
        controller.signal,
      )
      if (!active(controller, key)) return
      if (
        !ownsContent(page, doc, index) ||
        page.items.some((chunk) => !ownsContent(chunk, doc, index))
      ) {
        fail({ code: 'KG.REVISION_CONFLICT', params: { reason: 'knowledge_index_changed' } }, true)
        return
      }
      chunks.value = page
      const ordered = orderedChunks(page.items)
      const chunk =
        params.offset === undefined
          ? edge === 'last'
            ? ordered.at(-1)
            : edge === 'first'
              ? ordered[0]
              : undefined
          : chunkAtOffset(ordered, params.offset, !highlight)
      if (chunk) applySelection(chunk)
      else {
        selected.value = null
        if (params.offset === undefined) range.value = null
      }
      if (highlight) range.value = highlight
    } catch (err) {
      if (active(controller, key)) fail(err, true)
    } finally {
      if (active(controller, key)) paging.value = false
    }
  }
  function jump(offset: number, highlight?: SourceRange) {
    if (loading.value || conflict.value) return
    // Warning ranges may lie outside all retained chunks (e.g. a rejected CSV row).
    range.value = highlight ?? null
    selected.value = null
    void requestPage({ offset }, undefined, highlight)
  }
  function step(direction: -1 | 1) {
    if (paging.value || loading.value || conflict.value || !chunks.value) return
    const index = position.value
    const next =
      index < 0
        ? direction === 1
          ? items.value[0]
          : items.value.at(-1)
        : items.value[index + direction]
    if (next) select(next)
    else {
      const page = chunks.value.page + direction
      if (page >= 1 && page <= lastPage.value)
        void requestPage({ page }, direction === 1 ? 'first' : 'last')
    }
  }
  function switchIndex() {
    if (!available.value || sameIndex(pinned.value ?? null, available.value)) return
    clear()
    pinned.value = { ...available.value }
    switched.value = true
    void load()
  }
  watch(
    owner,
    (key) => {
      clear()
      switched.value = false
      pinned.value = available.value ? { ...available.value } : null
      // Parent session/document changes may unmount this inspector in the same tick.
      // Clear immediately, then start only the surviving owner's request.
      void nextTick(() => {
        if (!disposed && owner.value === key) void load()
      })
    },
    { immediate: true, flush: 'sync' },
  )
  watch(available, (index) => {
    if (!pinned.value && index) {
      pinned.value = { ...index }
      void load()
    }
  })
  return {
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
    retry: () => retryPage?.(),
  }
}
