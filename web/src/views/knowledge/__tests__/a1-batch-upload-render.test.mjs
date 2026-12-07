import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'

import { contents, deferred, find, mountDrawer, settle } from './c4-drawer-harness.mjs'

const cap = {
  supported_formats: ['txt', 'md', 'csv'],
  max_file_bytes: 32,
  max_documents_per_base: 100,
  max_chunks_per_document: 2000,
  max_chunks_per_base: 10000,
  embedding_configured: false,
}
const base = {
  id: 1,
  name: 'Example base',
  description: '',
  revision: 1,
  archived: false,
  document_count: 100,
  searchable_count: 0,
  processing_count: 0,
  failed_count: 0,
  partial_count: 0,
  index_revision: 1,
  updated_at: '2026-12-05T00:00:00Z',
}
const doc = (id = 'accepted', extra = {}) => ({
  id,
  kb_id: 1,
  name: 'original.txt',
  revision: 1,
  archived: false,
  duplicate: false,
  searchable: false,
  active_index: null,
  active_generation: null,
  generation: 1,
  size_bytes: 7,
  media_type: 'text/plain',
  content_hash: 'example',
  created_at: base.updated_at,
  updated_at: base.updated_at,
  semantic_status: 'NOT_CONFIGURED',
  latest_task: null,
  ...extra,
})
const api = (extra = {}) => ({
  capabilities: async () => cap,
  get: async () => base,
  documents: async () => ({ items: [], total: 0 }),
  document: async (_kb, id) => doc(id),
  tasks: async () => ({ items: [], total: 0 }),
  ...extra,
})
const byTestId = (ctx, id) => find(ctx.tree, (node) => node.props['data-testid'] === id)
const states = (ctx) => byTestId(ctx, 'kb-batch-row').map((node) => node.props['data-state'])
const click = async (node) => {
  assert.ok(node)
  assert.notEqual(node.props.disabled, true)
  node.props.onClick({ stopPropagation() {}, preventDefault() {} })
  await settle()
}
const select = async (ctx, files) => {
  const target = { files, value: 'selected' }
  byTestId(ctx, 'upload-input')[0].props.onChange({ target })
  await settle()
  assert.equal(target.value, '', 'same-file selections must remain possible')
}

test('test_real_multiple_input_and_drop_validate_rows_before_sending_even_at_server_capacity', async (t) => {
  const requests = []
  const ctx = await mountDrawer(
    t,
    '../KnowledgeBaseDetailPage.vue',
    {
      knowledge: api({
        upload: (_kb, file, signal) => {
          const request = { ...deferred(), file, signal }
          requests.push(request)
          return request.promise
        },
      }),
    },
    '',
  )
  const control = byTestId(ctx, 'upload-input')[0]
  assert.equal(control.props.multiple, '')
  assert.equal(
    control.props.disabled,
    false,
    'client capacity must not prevent server deduplication',
  )
  assert.ok(
    find(ctx.tree, (node) => node.type === 'label' && node.props.for === control.props.id).length,
  )
  for (const id of control.props['aria-describedby'].split(' ')) {
    assert.ok(find(ctx.tree, (node) => node.props.id === id).length)
  }
  await select(ctx, [new File(['first'], 'first.txt'), new File(['bad'], 'bad.pdf')])
  const dropZone = find(ctx.tree, (node) => node.props.class === 'kb-batch-drop')[0]
  dropZone.props.onDrop({
    preventDefault() {},
    dataTransfer: { files: [new File(['second'], 'second.md')] },
  })
  await settle()
  assert.deepEqual(states(ctx), ['READY', 'INVALID', 'READY'])
  assert.equal(requests.length, 0)
  await click(byTestId(ctx, 'kb-batch-start')[0])
  assert.equal(requests.length, 1)
  assert.deepEqual(states(ctx), ['UPLOADING', 'INVALID', 'READY'])
  await click(byTestId(ctx, 'kb-batch-stop')[0])
  assert.equal(requests[0].signal.aborted, false)
  requests[0].resolve(
    doc('existing', { name: 'kept-original.txt', duplicate: true, archived: true }),
  )
  await settle()
  assert.deepEqual(states(ctx), ['DUPLICATE', 'INVALID', 'STOPPED'])
  assert.equal(requests.length, 1)
  assert.equal(ctx.router.currentRoute.value.query.doc, undefined)
  assert.ok(contents(byTestId(ctx, 'kb-batch-duplicate')[0]).includes('kept-original.txt'))
  assert.ok(contents(byTestId(ctx, 'kb-batch-duplicate')[0]).includes('Archived'))
})

test('test_accepted_upload_reload_keeps_next_request_and_user_opens_result_without_losing_queue', async (t) => {
  const uploads = [],
    reloads = []
  let reloadPending = false
  const ctx = await mountDrawer(
    t,
    '../KnowledgeBaseDetailPage.vue',
    {
      knowledge: api({
        get: () => {
          if (!reloadPending) return Promise.resolve(base)
          const read = deferred()
          reloads.push(read)
          return read.promise
        },
        upload: (_kb, file, signal) => {
          const upload = { ...deferred(), file, signal }
          uploads.push(upload)
          return upload.promise
        },
      }),
    },
    '',
  )
  await select(ctx, [new File(['one'], 'one.txt'), new File(['two'], 'two.txt')])
  await click(byTestId(ctx, 'kb-batch-start')[0])
  reloadPending = true
  uploads[0].resolve(
    doc('one', {
      latest_task: {
        id: 'task',
        status: 'QUEUED',
        phase: 'QUEUED',
        generation: 1,
        processed_chunks: 0,
        total_chunks: 0,
      },
    }),
  )
  await settle()
  assert.equal(uploads.length, 2)
  assert.equal(uploads[1].signal.aborted, false)
  assert.deepEqual(states(ctx), ['UPLOADED', 'UPLOADING'])
  assert.ok(contents(ctx.tree).includes('Upload success does not mean processing is finished'))
  assert.ok(contents(ctx.tree).includes('Not searchable'))
  assert.equal(ctx.router.currentRoute.value.query.doc, undefined)
  await click(byTestId(ctx, 'kb-batch-open')[0])
  assert.equal(ctx.router.currentRoute.value.query.doc, 'one')
  assert.deepEqual(states(ctx), ['UPLOADED', 'UPLOADING'])
  assert.equal(uploads[1].signal.aborted, false)
  uploads[1].resolve(doc('two'))
  await settle()
  assert.equal(
    ctx.router.currentRoute.value.query.doc,
    'one',
    'success must not replace the user-selected document',
  )
  for (const reload of reloads) reload.resolve(base)
  await settle()
  assert.deepEqual(states(ctx), ['UPLOADED', 'UPLOADED'])
  assert.equal(byTestId(ctx, 'kb-batch-upload').length, 1)
})

test('test_unknown_upload_has_accessible_explicit_retry_and_never_automatically_resends', async (t) => {
  let sends = 0
  const files = []
  const ctx = await mountDrawer(
    t,
    '../KnowledgeBaseDetailPage.vue',
    {
      knowledge: api({
        upload: async (_kb, file) => {
          files.push(file)
          if (++sends === 1) throw { code: '', params: {} }
          return doc('original', { name: 'retained.txt', duplicate: true })
        },
      }),
    },
    '',
  )
  const original = new File(['same bytes'], 'changed-name.txt')
  await select(ctx, [original])
  await click(byTestId(ctx, 'kb-batch-start')[0])
  assert.deepEqual(states(ctx), ['UNKNOWN'])
  assert.equal(sends, 1)
  assert.ok(contents(ctx.tree).includes('server may have accepted it'))
  const retry = byTestId(ctx, 'kb-batch-retry')[0]
  assert.ok(retry.props['aria-label'].includes(original.name))
  await click(retry)
  assert.equal(files[1], original)
  assert.deepEqual(states(ctx), ['DUPLICATE'])
  assert.equal(sends, 2)
})

test('test_guard_blocks_leaving_unsent_queue_and_busy_send_and_unmount_releases_accepted_work', async (t) => {
  const request = deferred()
  let signal
  const ctx = await mountDrawer(
    t,
    '../KnowledgeBaseDetailPage.vue',
    {
      knowledge: api({
        upload: (_kb, _file, value) => {
          signal = value
          return request.promise
        },
      }),
    },
    '',
  )
  await select(ctx, [new File(['one'], 'one.txt')])
  await ctx.router.push('/away')
  assert.equal(ctx.router.currentRoute.value.path, '/knowledge-bases/1')
  await click(byTestId(ctx, 'kb-batch-start')[0])
  await ctx.router.push('/away')
  assert.equal(ctx.router.currentRoute.value.path, '/knowledge-bases/1')
  assert.equal(signal.aborted, false)
  request.resolve(doc())
  await settle()
  await ctx.router.push('/away')
  await settle()
  assert.equal(ctx.router.currentRoute.value.path, '/away')
  assert.equal(byTestId(ctx, 'kb-batch-upload').length, 0)
})

test('test_known_invalid_utf8_upload_rejection_is_labeled_as_parsing_failure', async (t) => {
  const messages = JSON.parse(
    await readFile(new URL('../../../locales/en-US.json', import.meta.url), 'utf8'),
  )
  const ctx = await mountDrawer(
    t,
    '../KnowledgeBaseDetailPage.vue',
    {
      knowledge: api({
        upload: async () => {
          throw {
            code: 'KG.INVALID_REQUEST',
            status: 400,
            params: { reason: 'knowledge_invalid_utf8' },
          }
        },
      }),
    },
    '',
    { messages: { 'kb.batch': { ...messages.kb.batch, parsingFailure: 'Parsing failed' } } },
  )
  await select(ctx, [new File([new Uint8Array([255])], 'invalid.txt')])
  await click(byTestId(ctx, 'kb-batch-start')[0])
  assert.deepEqual(states(ctx), ['FAILED'])
  assert.ok(contents(byTestId(ctx, 'kb-upload-failure-stage')[0]).includes('Parsing failed'))
  assert.ok(contents(ctx.tree).includes('File is not valid UTF-8 text.'))
})
