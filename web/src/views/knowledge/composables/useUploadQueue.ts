import { computed, onDeactivated, onScopeDispose, ref, shallowReactive, watch } from 'vue'

import type { KnowledgeCapabilities, KnowledgeDocument } from '@/api/knowledge'
import { knowledgeApi } from '@/api/knowledge'
import { usePageActive } from '@/composables/pageLifetime'
import { apiErrorDetails } from '@/composables/useApiError'
import { useDraftGuard } from '@/composables/useDraftGuard'

import { activeTask, useKnowledgeActor } from './useKnowledge'

export type UploadState =
  'READY' | 'INVALID' | 'UPLOADING' | 'UPLOADED' | 'DUPLICATE' | 'FAILED' | 'UNKNOWN' | 'STOPPED'

export interface UploadQueueRow {
  id: number
  name: string
  size: number
  file: File | null
  state: UploadState
  invalid: 'empty' | 'size' | 'format' | 'capabilities' | null
  cause: unknown
  document: KnowledgeDocument | null
  polling: 'IDLE' | 'POLLING' | 'PAUSED' | 'ERROR'
  pollCause: unknown
}

interface QueueOptions {
  kbId: () => number
  writable: () => boolean
  capabilities: () => KnowledgeCapabilities | null
  accepted?: (document: KnowledgeDocument) => void
  updated?: () => void
}

/** These reasons/codes have explicit parser or embedding provenance in ingestion.
 * Capacity, worker, archive and unclassified failures must keep their own meaning. */
export function knowledgeFailureStage(code?: string | null, reason?: string | null) {
  if (
    [
      'knowledge_invalid_utf8',
      'knowledge_binary_content',
      'knowledge_csv_malformed',
      'knowledge_unsupported_charset',
      'knowledge_empty_file',
    ].includes(reason ?? '')
  )
    return 'parsing'
  if (
    [
      'knowledge_embedding_failed',
      'invalid_embedding',
      'invalid_embedding_input',
      'embedding_count_mismatch',
      'embedding_dimension_mismatch',
    ].includes(reason ?? '') ||
    ['KG.LLM_NOT_CONFIGURED', 'KG.LLM_UNAVAILABLE', 'KG.LLM_RESPONSE_INVALID'].includes(code ?? '')
  )
    return 'embedding'
  return null
}

/** Files belong to this page and actor only. A retry always sends the original bytes;
 * the server's content hash resolves a lost acknowledgement without creating new work. */
export function useUploadQueue(options: QueueOptions) {
  const actor = useKnowledgeActor()
  const active = usePageActive()
  const identity = computed(() => JSON.stringify([options.kbId(), actor.value]))
  const rows = ref<UploadQueueRow[]>([])
  const running = ref(false)
  const busy = ref(false)
  const blocked = ref(false)
  const canSend = computed(
    () => active.value && options.writable() && !!options.capabilities() && !blocked.value,
  )
  const readyCount = computed(() => rows.value.filter((row) => row.state === 'READY').length)
  const totalBytes = computed(() => rows.value.reduce((sum, row) => sum + row.size, 0))
  const invalidCount = computed(() => rows.value.filter((row) => row.state === 'INVALID').length)
  let nextId = 0
  let generation = 0
  let uploadController: AbortController | undefined
  const polls = new Map<
    number,
    { controller: AbortController; timer?: ReturnType<typeof setTimeout>; attempts: number }
  >()

  const open = ref(true)
  useDraftGuard(
    open,
    () => rows.value.filter((row) => row.file).map((row) => [row.id, row.state]),
    () => true,
    () => identity.value,
    { busy: () => busy.value },
  )

  function validation(file: File): UploadQueueRow['invalid'] {
    const cap = options.capabilities()
    if (!cap) return 'capabilities'
    if (!file.size) return 'empty'
    if (file.size > cap.max_file_bytes) return 'size'
    const format = file.name.split('.').pop()?.toLowerCase() ?? ''
    return cap.supported_formats.includes(format) ? null : 'format'
  }

  function add(files: Iterable<File>) {
    if (!canSend.value) return
    for (const file of files) {
      const invalid = validation(file)
      rows.value.push(
        shallowReactive({
          id: ++nextId,
          name: file.name,
          size: file.size,
          file,
          state: invalid ? 'INVALID' : 'READY',
          invalid,
          cause: null,
          document: null,
          polling: 'IDLE',
          pollCause: null,
        }),
      )
    }
  }

  function cancelPoll(row: UploadQueueRow) {
    const poll = polls.get(row.id)
    if (poll) {
      clearTimeout(poll.timer)
      poll.controller.abort()
      polls.delete(row.id)
    }
    if (row.polling === 'POLLING') row.polling = 'PAUSED'
  }

  function stop() {
    running.value = false
    for (const row of rows.value) if (row.state === 'READY') row.state = 'STOPPED'
    // Do not abort the current upload, or any already accepted background task.
  }

  function invalidate(discard = true) {
    generation++
    stop()
    uploadController?.abort()
    uploadController = undefined
    busy.value = false
    for (const row of rows.value) {
      cancelPoll(row)
      if (row.state === 'UPLOADING') row.state = 'UNKNOWN'
    }
    if (discard) rows.value = []
  }

  watch(
    identity,
    () => {
      invalidate()
      blocked.value = false
    },
    { flush: 'sync' },
  )
  watch(
    () => options.writable(),
    (writable) => {
      if (!writable) invalidate(false)
      blocked.value = false
    },
    { flush: 'sync' },
  )
  watch(
    active,
    (value) => {
      if (!value) invalidate()
    },
    { flush: 'sync' },
  )
  onDeactivated(() => invalidate())
  onScopeDispose(() => invalidate())

  function pollDocument(row: UploadQueueRow) {
    if (!canSend.value || !row.document || !activeTask(row.document)) return
    cancelPoll(row)
    const currentGeneration = generation
    const kbId = options.kbId()
    const docId = row.document.id
    const poll = {
      controller: new AbortController(),
      attempts: 0,
      timer: undefined as ReturnType<typeof setTimeout> | undefined,
    }
    polls.set(row.id, poll)
    row.polling = 'POLLING'
    row.pollCause = null
    const owns = () =>
      generation === currentGeneration &&
      polls.get(row.id) === poll &&
      !poll.controller.signal.aborted
    const schedule = () => {
      poll.timer = setTimeout(() => {
        void read()
      }, 2000)
    }
    async function read() {
      if (!owns()) return
      try {
        const document = await knowledgeApi.document(kbId, docId, poll.controller.signal)
        if (!owns()) return
        if (document.kb_id !== kbId || document.id !== docId)
          throw new Error('INVALID_UPLOAD_DOCUMENT')
        row.document = document
        if (!activeTask(document)) {
          row.polling = 'IDLE'
          polls.delete(row.id)
          options.updated?.()
        } else if (++poll.attempts >= 150) {
          row.polling = 'PAUSED'
          polls.delete(row.id)
        } else schedule()
      } catch (error) {
        if (!owns()) return
        row.polling = 'ERROR'
        row.pollCause = error
        polls.delete(row.id)
        if (deniesWrites(error)) {
          blocked.value = true
          invalidate(false)
        }
      }
    }
    schedule()
  }

  function deniesWrites(error: unknown) {
    const { code, params } = apiErrorDetails(error)
    const status = (error as { status?: number } | null)?.status
    return (
      status === 401 ||
      status === 403 ||
      code === 'AUTH.FORBIDDEN' ||
      code === 'AUTH.UNAUTHORIZED' ||
      params.reason === 'knowledge_archived'
    )
  }

  async function send(row: UploadQueueRow, currentGeneration: number) {
    if (!canSend.value || !row.file) return
    row.invalid = validation(row.file)
    if (row.invalid) {
      row.state = 'INVALID'
      return
    }
    const kbId = options.kbId()
    const controller = new AbortController()
    uploadController = controller
    busy.value = true
    row.state = 'UPLOADING'
    row.cause = null
    const owns = () =>
      currentGeneration === generation &&
      uploadController === controller &&
      !controller.signal.aborted
    try {
      const document = await knowledgeApi.upload(kbId, row.file, controller.signal)
      if (!owns()) return
      if (!document?.id || document.kb_id !== kbId) throw new Error('INVALID_UPLOAD_RESULT')
      row.document = document
      row.state = document.duplicate ? 'DUPLICATE' : 'UPLOADED'
      row.file = null
      pollDocument(row)
      options.accepted?.(document)
    } catch (error) {
      if (!owns()) return
      const { code } = apiErrorDetails(error)
      const status = (error as { status?: number } | null)?.status
      // Only a structured rejection can prove that the server did not accept the upload.
      row.state =
        (code.startsWith('KG.') || code.startsWith('AUTH.')) && (!status || status < 500)
          ? 'FAILED'
          : 'UNKNOWN'
      row.cause = error
      if (deniesWrites(error)) {
        blocked.value = true
        stop()
        for (const accepted of rows.value) cancelPoll(accepted)
      }
    } finally {
      if (owns()) {
        busy.value = false
        uploadController = undefined
      }
    }
  }

  async function start() {
    if (!canSend.value || busy.value || running.value) return
    const currentGeneration = generation
    running.value = true
    try {
      while (running.value && currentGeneration === generation && canSend.value) {
        const row = rows.value.find((row) => row.state === 'READY')
        if (!row) break
        await send(row, currentGeneration)
      }
    } finally {
      if (currentGeneration === generation) running.value = false
    }
  }

  async function retry(id: number) {
    if (!canSend.value || busy.value || running.value) return
    const row = rows.value.find((row) => row.id === id)
    if (!row || !['FAILED', 'UNKNOWN', 'STOPPED'].includes(row.state)) return
    // This explicit action retries one row, never the rest of the stopped queue.
    await send(row, generation)
  }

  function remove(id: number) {
    const row = rows.value.find((row) => row.id === id)
    if (!row || row.state === 'UPLOADING') return
    cancelPoll(row)
    rows.value = rows.value.filter((item) => item !== row)
  }

  function clear() {
    if (busy.value || running.value) return
    invalidate()
  }

  return {
    rows,
    running,
    busy,
    blocked,
    canSend,
    readyCount,
    invalidCount,
    totalBytes,
    add,
    start,
    stop,
    retry,
    remove,
    clear,
    pollDocument,
  }
}

export type UploadQueue = ReturnType<typeof useUploadQueue>
