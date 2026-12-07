import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { test } from 'node:test'

import { createPinia } from 'pinia'
import { createRenderer, h, provide, reactive, ref } from 'vue'
import { createI18n } from 'vue-i18n'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'

import { compile, deferred, mount, settle } from '../../../testing/view-harness.mjs'

const capabilities = { supported_formats: ['txt', 'md', 'csv'], max_file_bytes: 20 }
const file = (name = 'example.txt', bytes = 'example') => new File([bytes], name)
const document = (id = 'accepted', extra = {}) => ({
  id,
  kb_id: 1,
  name: 'original.txt',
  archived: false,
  duplicate: false,
  searchable: false,
  active_generation: null,
  semantic_status: 'NOT_CONFIGURED',
  latest_task: null,
  ...extra,
})
const task = (status = 'RUNNING') => ({
  id: 'task',
  document_id: 'accepted',
  generation: 1,
  status,
  phase: 'INDEXING',
  total_chunks: 10,
  processed_chunks: 2,
})
const renderer = createRenderer({
  createElement: () => ({}),
  createText: () => ({}),
  createComment: () => ({}),
  setText() {},
  setElementText() {},
  parentNode: () => null,
  nextSibling: () => null,
  insert() {},
  remove() {},
  patchProp() {},
})

async function fixture(t, api = {}) {
  const session = { generation: 'first', present: true, listeners: new Set() }
  const tokens = {
    BROWSER_SESSION_ENABLED: false,
    browserSessionSupportError: () => '',
    getBrowserSessionState: () => null,
    getSessionGeneration: () => session.generation,
    hasSession: () => session.present,
    getAccessToken: () => (session.present ? 'fixture' : null),
    clearTokens: () => {},
    invalidateTokens: () => {},
    storeTokens: () => true,
    subscribeTokens: (listener) => {
      session.listeners.add(listener)
      return () => session.listeners.delete(listener)
    },
  }
  const built = await compile(
    'views/knowledge/composables/useUploadQueue.ts',
    {
      '@/api/knowledge': { knowledgeApi: api },
      '@/api/tokens': tokens,
      '@/api/auth': { authApi: {} },
    },
    '',
    (source) => `${source}
    export {pageLifetimeKey} from '@/composables/pageLifetime'
    export {hasDirtyDrafts,hasBusyDrafts,prepareDraftDisposal} from '@/composables/draftRegistry'
    export {useAuthStore} from '@/stores/auth'
  `,
  )
  const pinia = createPinia()
  const auth = built.mod.useAuthStore(pinia)
  auth.user = { id: 1, role: 'EDITOR', status: 'ACTIVE' }
  const active = ref(true)
  const context = reactive({ kbId: 1, writable: true, cap: capabilities })
  const accepted = [],
    updates = []
  let queue
  const Page = {
    setup() {
      queue = built.mod.useUploadQueue({
        kbId: () => context.kbId,
        writable: () =>
          context.writable &&
          ['ADMIN', 'EDITOR'].includes(auth.user?.role) &&
          auth.user?.status === 'ACTIVE',
        capabilities: () => context.cap,
        accepted: (value) => accepted.push(value),
        updated: () => updates.push(true),
      })
      return () => null
    },
  }
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/', component: Page }],
  })
  await router.push('/')
  const app = renderer
    .createApp({
      setup() {
        provide(built.mod.pageLifetimeKey, {
          owner: 'queue',
          active,
          approved: () => false,
          retains: () => false,
        })
        return () => h(RouterView)
      },
    })
    .use(pinia)
    .use(router)
    .use(createI18n({ legacy: false, locale: 'en-US', messages: {} }))
  app.mount({})
  await settle()
  let stopped = false
  function stop() {
    if (stopped) return
    stopped = true
    app.unmount()
    auth.$dispose()
    built.cleanup()
  }
  t.after(stop)
  return {
    queue,
    context,
    auth,
    active,
    accepted,
    updates,
    stop,
    drafts: built.mod,
    session: (present = true) => {
      session.present = present
      session.generation += '-next'
      for (const listener of [...session.listeners]) listener()
    },
    refresh: () => {
      for (const listener of [...session.listeners]) listener()
    },
  }
}

test('test_validates_each_file_and_sends_only_valid_files_serially', async (t) => {
  const calls = []
  const { queue } = await fixture(t, {
    upload: (kbId, file, signal) => {
      const request = { ...deferred(), kbId, file, signal }
      calls.push(request)
      return request.promise
    },
  })
  queue.add([
    file('empty.txt', ''),
    file('large.txt', 'x'.repeat(21)),
    file('bad.pdf'),
    file('ok.TXT'),
    file('other.md'),
  ])
  assert.deepEqual(
    queue.rows.value.map((r) => r.state),
    ['INVALID', 'INVALID', 'INVALID', 'READY', 'READY'],
  )
  assert.deepEqual(
    queue.rows.value.slice(0, 3).map((r) => r.invalid),
    ['empty', 'size', 'format'],
  )
  assert.equal(queue.readyCount.value, 2)
  assert.equal(queue.invalidCount.value, 3)
  assert.equal(queue.totalBytes.value, 42)
  const sending = queue.start()
  assert.equal(calls.length, 1)
  await queue.start()
  assert.equal(calls.length, 1)
  calls[0].resolve(document())
  await settle()
  assert.equal(calls.length, 2)
  assert.equal(queue.rows.value[3].state, 'UPLOADED')
  assert.equal(queue.rows.value[3].file, null)
  calls[1].resolve(document('other'))
  await sending
  assert.equal(queue.busy.value, false)
  assert.equal(queue.running.value, false)
})

test('test_lost_response_is_unknown_and_explicit_retry_deduplicates_original_bytes', async (t) => {
  const stored = new Map(),
    files = []
  let commits = 0
  const { queue } = await fixture(t, {
    upload: async (_kb, selected) => {
      files.push(selected)
      const hash = createHash('sha256')
        .update(Buffer.from(await selected.arrayBuffer()))
        .digest('hex')
      if (stored.has(hash)) return { ...stored.get(hash), duplicate: true }
      const accepted = document('existing', { name: 'retained-name.txt', archived: true })
      stored.set(hash, accepted)
      commits++
      throw { code: '', status: undefined, params: {} }
    },
    documentAction: () => {
      throw new Error('MUST_NOT_REPROCESS_OR_RESTORE')
    },
  })
  const original = file('renamed.txt')
  queue.add([original])
  await queue.start()
  assert.equal(queue.rows.value[0].state, 'UNKNOWN')
  assert.equal(queue.rows.value[0].document, null)
  await queue.start()
  assert.equal(files.length, 1, 'unknown uploads cannot be resent by Start')
  await queue.retry(queue.rows.value[0].id)
  assert.equal(commits, 1)
  assert.equal(files[1], original)
  assert.equal(queue.rows.value[0].state, 'DUPLICATE')
  assert.equal(queue.rows.value[0].document.name, 'retained-name.txt')
  assert.equal(queue.rows.value[0].document.archived, true)
  assert.equal(queue.rows.value[0].file, null)
})

test('test_stop_allows_current_upload_to_finish_but_stopped_rows_require_individual_retry', async (t) => {
  const calls = []
  const { queue } = await fixture(t, {
    upload: (_kb, file, signal) => {
      const request = { ...deferred(), file, signal }
      calls.push(request)
      return request.promise
    },
  })
  queue.add([file('first.txt'), file('second.txt'), file('third.txt')])
  const sending = queue.start()
  queue.stop()
  assert.equal(calls[0].signal.aborted, false)
  assert.deepEqual(
    queue.rows.value.map((r) => r.state),
    ['UPLOADING', 'STOPPED', 'STOPPED'],
  )
  calls[0].resolve(document())
  await sending
  await queue.start()
  assert.equal(calls.length, 1)
  const retry = queue.retry(queue.rows.value[1].id)
  calls[1].resolve(document('second'))
  await retry
  assert.deepEqual(
    queue.rows.value.map((r) => r.state),
    ['UPLOADED', 'UPLOADED', 'STOPPED'],
  )
  assert.equal(calls.length, 2)
})

test('test_rejection_is_failed_while_gateway_and_internal_failures_remain_unknown', async (t) => {
  const failures = [
    { code: 'KG.INVALID_REQUEST', status: 400 },
    { code: 'KG.INTERNAL_ERROR', status: 500 },
    { code: '', status: 502 },
  ]
  const { queue } = await fixture(t, {
    upload: async () => {
      throw failures.shift()
    },
  })
  queue.add([file('one.txt'), file('two.txt'), file('three.txt')])
  await queue.start()
  assert.deepEqual(
    queue.rows.value.map((r) => r.state),
    ['FAILED', 'UNKNOWN', 'UNKNOWN'],
  )
})

for (const change of ['kb', 'same-role-user', 'role', 'status', 'session', 'logout']) {
  test(`test_${change}_invalidates_synchronously_and_old_completion_cannot_release_new_request`, async (t) => {
    const calls = []
    const ctx = await fixture(t, {
      upload: (kb, file, signal) => {
        const request = { ...deferred(), kb, file, signal }
        calls.push(request)
        return request.promise
      },
    })
    const { queue } = ctx
    queue.add([file('old.txt'), file('must-not-send.txt')])
    const old = queue.start()
    if (change === 'kb') ctx.context.kbId = 2
    if (change === 'same-role-user') ctx.auth.user = { ...ctx.auth.user, id: 2 }
    if (change === 'role') ctx.auth.user.role = 'ADMIN'
    if (change === 'status') ctx.auth.user.status = 'SUSPENDED'
    if (change === 'session') ctx.session()
    if (change === 'logout') ctx.session(false)
    assert.equal(calls[0].signal.aborted, true)
    assert.equal(queue.rows.value.length, 0)
    assert.equal(queue.busy.value, false)
    if (change === 'status') ctx.auth.user.status = 'ACTIVE'
    if (change === 'session' || change === 'logout')
      ctx.auth.user = { id: 2, role: 'EDITOR', status: 'ACTIVE' }
    queue.add([file('new.txt')])
    const current = queue.start()
    assert.equal(calls.length, 2)
    calls[0].resolve(document())
    await old
    assert.equal(queue.rows.value[0].name, 'new.txt')
    assert.equal(queue.rows.value[0].state, 'UPLOADING')
    assert.equal(queue.busy.value, true)
    assert.equal(ctx.accepted.length, 0)
    calls[1].resolve(document('new', { kb_id: ctx.context.kbId }))
    await current
    assert.equal(queue.rows.value[0].state, 'UPLOADED')
    assert.equal(ctx.accepted.length, 1)
  })
}

test('test_base_archive_aborts_current_request_retains_unknown_bytes_and_stops_following_sends', async (t) => {
  const pending = deferred()
  let signal
  const ctx = await fixture(t, {
    upload: (_kb, _file, value) => {
      signal = value
      return pending.promise
    },
  })
  ctx.queue.add([file(), file('next.txt')])
  const sending = ctx.queue.start()
  ctx.context.writable = false
  assert.equal(signal.aborted, true)
  assert.deepEqual(
    ctx.queue.rows.value.map((r) => r.state),
    ['UNKNOWN', 'STOPPED'],
  )
  pending.resolve(document())
  await sending
  assert.equal(ctx.accepted.length, 0)
  ctx.context.writable = true
  await ctx.queue.start()
  assert.deepEqual(
    ctx.queue.rows.value.map((r) => r.state),
    ['UNKNOWN', 'STOPPED'],
  )
})

test('test_server_permission_or_archive_rejection_stops_queue_even_before_actor_refresh', async (t) => {
  for (const error of [
    { code: 'AUTH.FORBIDDEN', status: 403 },
    { code: 'KG.INVALID_REQUEST', status: 400, params: { reason: 'knowledge_archived' } },
  ]) {
    let calls = 0
    const { queue } = await fixture(t, {
      upload: async () => {
        calls++
        throw error
      },
    })
    queue.add([file(), file('next.txt')])
    await queue.start()
    assert.deepEqual(
      queue.rows.value.map((r) => r.state),
      ['FAILED', 'STOPPED'],
    )
    assert.equal(queue.blocked.value, true)
    await queue.retry(queue.rows.value[0].id)
    assert.equal(calls, 1)
  }
})

test('test_accepted_processing_failure_preserves_upload_result_and_searchable_current_index', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  let reads = 0
  const ctx = await fixture(t, {
    upload: async () =>
      document('accepted', { searchable: true, active_generation: 1, latest_task: task() }),
    document: async () => {
      reads++
      return document('accepted', {
        searchable: true,
        active_generation: 1,
        latest_task: task('FAILED'),
      })
    },
  })
  ctx.queue.add([file()])
  await ctx.queue.start()
  ctx.queue.stop()
  t.mock.timers.tick(2000)
  await settle()
  const row = ctx.queue.rows.value[0]
  assert.equal(row.state, 'UPLOADED')
  assert.equal(row.document.latest_task.status, 'FAILED')
  assert.equal(row.document.searchable, true)
  assert.equal(row.polling, 'IDLE')
  assert.equal(ctx.updates.length, 1)
  t.mock.timers.tick(10000)
  await settle()
  assert.equal(reads, 1)
})

test('test_polls_only_accepted_live_tasks_with_bounded_timer_and_drops_late_poll_on_reset', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const reads = []
  const late = deferred()
  let pending = false
  const { queue, context } = await fixture(t, {
    upload: async (_kb, file) => {
      if (file.name === 'unknown.txt') throw { code: '' }
      return document(file.name, {
        latest_task: file.name === 'live.txt' ? task() : task('FAILED'),
      })
    },
    document: async (_kb, id, signal) => {
      reads.push({ id, signal })
      return pending ? late.promise : document(id, { latest_task: task() })
    },
  })
  queue.add([file('live.txt'), file('finished.txt'), file('unknown.txt')])
  await queue.start()
  for (let index = 0; index < 151; index++) {
    t.mock.timers.tick(2000)
    await settle()
  }
  assert.equal(reads.length, 150)
  assert.ok(reads.every((r) => r.id === 'live.txt'))
  assert.equal(queue.rows.value[0].polling, 'PAUSED')
  pending = true
  const oldRow = queue.rows.value[0]
  queue.pollDocument(oldRow)
  t.mock.timers.tick(2000)
  await settle()
  context.kbId = 2
  assert.equal(reads.at(-1).signal.aborted, true)
  late.resolve(document('live.txt', { searchable: true, latest_task: task('SUCCESS') }))
  await settle()
  assert.equal(oldRow.document.searchable, false)
  assert.equal(queue.rows.value.length, 0)
  t.mock.timers.tick(10000)
  await settle()
  assert.equal(reads.length, 151)
})

test('test_draft_guard_tracks_unsent_bytes_busy_requests_and_active_page_disposal', async (t) => {
  const pending = deferred()
  const { queue, active, drafts } = await fixture(t, { upload: () => pending.promise })
  assert.equal(drafts.hasDirtyDrafts('queue'), false)
  queue.add([file(), file('next.txt')])
  assert.equal(drafts.hasDirtyDrafts('queue'), true)
  const sending = queue.start()
  assert.equal(drafts.hasBusyDrafts('queue'), true)
  assert.equal(drafts.prepareDraftDisposal(['queue']), null)
  queue.stop()
  assert.equal(drafts.hasBusyDrafts('queue'), true)
  pending.resolve(document())
  await sending
  assert.equal(drafts.hasBusyDrafts('queue'), false)
  assert.equal(drafts.hasDirtyDrafts('queue'), true)
  queue.remove(queue.rows.value[1].id)
  assert.equal(drafts.hasDirtyDrafts('queue'), false)
  active.value = false
  assert.equal(queue.rows.value.length, 0)
  active.value = true
  assert.equal(queue.rows.value.length, 0)
})

test('test_token_refresh_retains_queue_and_late_failure_after_actor_change_cannot_write_error_or_busy_state', async (t) => {
  const calls = []
  const ctx = await fixture(t, {
    upload: (_kb, file, signal) => {
      const request = { ...deferred(), file, signal }
      calls.push(request)
      return request.promise
    },
  })
  ctx.queue.add([file('old.txt')])
  const old = ctx.queue.start()
  ctx.refresh()
  assert.equal(calls[0].signal.aborted, false)
  assert.equal(ctx.queue.rows.value[0].state, 'UPLOADING')
  ctx.auth.user.id = 2
  ctx.queue.add([file('new.txt')])
  const current = ctx.queue.start()
  calls[0].reject({ code: 'KG.INVALID_REQUEST', status: 400 })
  await old
  assert.equal(ctx.queue.rows.value[0].state, 'UPLOADING')
  assert.equal(ctx.queue.rows.value[0].cause, null)
  assert.equal(ctx.queue.busy.value, true)
  calls[1].resolve(document())
  await current
  assert.equal(ctx.queue.rows.value[0].state, 'UPLOADED')
})

test('test_unmount_aborts_upload_and_poll_clears_timers_and_rejects_late_results', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const upload = deferred(),
    poll = deferred()
  const signals = []
  let writes = 0,
    reads = 0
  const ctx = await fixture(t, {
    upload: (_kb, _file, signal) => {
      signals.push(signal)
      return ++writes === 1
        ? Promise.resolve(document('accepted', { latest_task: task() }))
        : upload.promise
    },
    document: (_kb, _id, signal) => {
      reads++
      signals.push(signal)
      return poll.promise
    },
  })
  ctx.queue.add([file('first.txt'), file('pending.txt')])
  const sending = ctx.queue.start()
  await settle()
  t.mock.timers.tick(2000)
  await settle()
  const accepted = ctx.accepted.length
  ctx.stop()
  assert.ok(signals.slice(1).every((signal) => signal.aborted))
  upload.resolve(document('pending'))
  poll.resolve(document('accepted', { latest_task: task('SUCCESS') }))
  await sending
  await settle()
  t.mock.timers.tick(10000)
  await settle()
  assert.equal(ctx.queue.rows.value.length, 0)
  assert.equal(ctx.accepted.length, accepted)
  assert.equal(ctx.updates.length, 0)
  assert.equal(reads, 1)
})

test('test_page_archive_acknowledgement_stops_queue_before_collection_reload_finishes', async (t) => {
  const upload = deferred(),
    reload = deferred()
  let archived = false,
    signal
  const base = { id: 1, revision: 1, name: 'Example base', archived: false, processing_count: 0 }
  const ctx = await mount(
    'views/knowledge/KnowledgeBaseDetailPage.vue',
    {
      '@/api/knowledge': {
        knowledgeApi: {
          capabilities: async () => capabilities,
          get: () => (archived ? reload.promise : Promise.resolve(base)),
          documents: async () => ({ items: [], total: 0 }),
          archive: async () => {
            archived = true
            return { ...base, revision: 2, archived: true }
          },
          upload: (_kb, _file, value) => {
            signal = value
            return upload.promise
          },
        },
      },
    },
    'uploadQueue,archive,loading',
    '/entities/1',
  )
  t.after(ctx.stop)
  ctx.vm.uploadQueue.add([file(), file('next.txt')])
  const sending = ctx.vm.uploadQueue.start()
  await ctx.vm.archive()
  assert.equal(signal.aborted, true)
  assert.deepEqual(
    ctx.vm.uploadQueue.rows.value.map((row) => row.state),
    ['UNKNOWN', 'STOPPED'],
  )
  assert.equal(ctx.vm.uploadQueue.canSend.value, false)
  upload.resolve(document())
  await sending
  reload.resolve({ ...base, revision: 2, archived: true })
  await settle()
  assert.equal(ctx.vm.uploadQueue.canSend.value, false)
})
