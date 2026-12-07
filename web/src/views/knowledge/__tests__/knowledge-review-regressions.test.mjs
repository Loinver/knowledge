import assert from 'node:assert/strict'
import { test } from 'node:test'

import { contents, deferred, find, mountDrawer, settle } from './c4-drawer-harness.mjs'

const evidence = (name, chunk = 'c1', kb = 1) => ({
  hit: {
    kb_id: kb,
    chunk_id: chunk,
    index_id: 'index-1',
    document_id: 'd1',
    document_name: name,
    generation: 1,
    text: 'source',
    location: { start_offset: 0, end_offset: 6, start_line: 1, end_line: 1 },
    graph_links: [],
  },
  normalized_text: 'source',
  archived: false,
  historical: false,
})

for (const transition of ['user', 'session', 'base']) {
  test(`already queued evidence completion cannot become the ${transition} owner's snapshot`, async (t) => {
    const reads = []
    const ctx = await mountDrawer(t, 'EvidenceDrawer.vue', {
      knowledge: {
        evidence: () => {
          const request = deferred()
          reads.push(request)
          return request.promise
        },
      },
    })
    // Completion queues before Vue processes the new owner's dependencies.
    reads[0].resolve(evidence('old-sensitive-evidence'))
    if (transition === 'user') ctx.user.id = 2
    else if (transition === 'session') ctx.rotateSession()
    else ctx.props.kbId = 2
    await settle()
    assert.equal(reads.length, 2)
    assert.equal(ctx.vm.loading, true)
    assert.equal(contents(ctx.tree).includes('old-sensitive-evidence'), false)
    reads[1].reject({ code: 'KG.INTERNAL_ERROR' })
    await settle()
    assert.equal(contents(ctx.tree).includes('old-sensitive-evidence'), false)
    assert.ok(ctx.vm.error)
  })
}

test('evidence with a mismatched KB or chunk is never promoted to the visible snapshot', async (t) => {
  const ctx = await mountDrawer(t, 'EvidenceDrawer.vue', {
    knowledge: { evidence: async () => evidence('mismatched-object', 'other-chunk', 9) },
  })
  assert.equal(contents(ctx.tree).includes('mismatched-object'), false)
})

test('submitting an unchanged query from a minimal URL reloads and keeps the successful result on cancel', async (t) => {
  const pending = deferred()
  let requests = 0
  const ctx = await mountDrawer(
    t,
    '../KnowledgeSearchPage.vue',
    {
      knowledge: {
        get: async () => ({ id: 1, name: 'Base', archived: false }),
        documents: async () => ({ items: [], total: 0 }),
        capabilities: async () => ({ chat_configured: false, embedding_configured: false }),
        search: async () => {
          if (++requests > 1) return pending.promise
          return {
            query: 'source',
            mode: 'KEYWORD',
            items: [],
            total_matches: 0,
            coverage: { total_documents: 1, searchable_documents: 1 },
          }
        },
      },
    },
    '',
    { start: '/knowledge-bases/1/search?q=source' },
  )
  const accepted = ctx.vm.current
  ctx.vm.submit()
  await settle()
  assert.equal(requests, 2, 'URL normalization must still reload the same request')
  assert.equal(ctx.vm.loading, true)
  assert.equal(ctx.vm.current, accepted)
  ctx.vm.cancel()
  await settle()
  assert.equal(ctx.vm.current, accepted)
  assert.equal(ctx.vm.retainedStatus, 'kb.searchCancelledRetained')
  pending.resolve({ query: 'late', items: [], coverage: {} })
  await settle()
  assert.equal(ctx.vm.current, accepted)
})

test('list filtering preserves the selected pinned chunk until an explicit index switch', async (t) => {
  let generation = 1
  const sourceReads = []
  const base = { id: 1, name: 'Base', revision: 1, archived: false, processing_count: 0 }
  const index = () => ({ id: `index-${generation}`, generation, chunk_count: 1 })
  const document = () => ({
    id: 'd1',
    kb_id: 1,
    name: 'doc.txt',
    archived: false,
    revision: generation,
    active_generation: generation,
    active_index: index(),
    latest_task: null,
    semantic_status: 'NOT_CONFIGURED',
    searchable: true,
  })
  const ctx = await mountDrawer(
    t,
    '../KnowledgeBaseDetailPage.vue',
    {
      knowledge: {
        get: async () => base,
        capabilities: async () => ({ supported_formats: ['txt'], max_file_bytes: 1024 }),
        documents: async () => ({ items: [document()], total: 40 }),
        document: async () => document(),
        tasks: async () => ({ items: [], total: 0 }),
        documentAction: async () => {
          generation = 2
          return document()
        },
        content: async (_kb, doc, id, current) => {
          sourceReads.push(current)
          return {
            document_id: doc,
            index_id: id,
            generation: current,
            normalized_text: 'source',
            warnings: [],
          }
        },
        chunks: async (_kb, doc, id, current) => ({
          document_id: doc,
          index_id: id,
          generation: current,
          page: 1,
          page_size: 20,
          total: 1,
          items: [
            {
              document_id: doc,
              index_id: id,
              generation: current,
              id: `chunk-${current}`,
              ordinal: 1,
              text: 'source',
              location: { start_offset: 0, end_offset: 6, start_line: 1, end_line: 1 },
            },
          ],
        }),
      },
    },
    '?doc=d1',
  )
  const chunk = find(ctx.tree, (n) => n.props['data-chunk'] === 'chunk-1')[0]
  assert.ok(chunk)
  chunk.props.onClick()
  await settle()
  const reprocess = find(ctx.tree, (n) => n.type === 'button' && contents(n) === 'Reprocess')[0]
  assert.ok(reprocess)
  reprocess.props.onClick()
  await settle()
  assert.ok(contents(ctx.tree).includes('Switch to new index'))
  for (const query of ['?doc=d1&page=2', '?doc=d1&q=doc&sort=name&page_size=10']) {
    await ctx.router.push(`/knowledge-bases/1${query}`)
    await settle()
    const retained = find(ctx.tree, (n) => n.props['data-chunk'] === 'chunk-1')[0]
    assert.equal(retained, chunk, 'the real reader and selected chunk remain mounted')
    assert.equal(retained.props['aria-pressed'], true)
    assert.deepEqual(sourceReads, [1])
    assert.ok(contents(ctx.tree).includes('Switch to new index'))
  }
  find(
    ctx.tree,
    (n) => n.type === 'button' && contents(n) === 'Switch to new index',
  )[0].props.onClick()
  await settle()
  assert.deepEqual(sourceReads, [1, 2])
  assert.equal(find(ctx.tree, (n) => n.props['data-chunk'] === 'chunk-1').length, 0)
  assert.equal(find(ctx.tree, (n) => n.props['data-chunk'] === 'chunk-2').length, 1)
})
