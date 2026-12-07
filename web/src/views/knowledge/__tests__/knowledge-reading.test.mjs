import assert from 'node:assert/strict'
import { test } from 'node:test'

import { compile, mount, settle } from '../../../testing/view-harness.mjs'

test('document return context is scoped and rejects injected URLs or malformed list parameters', async (t) => {
  const built = await compile('views/knowledge/knowledgeNavigation.ts')
  t.after(built.cleanup)
  const {
    documentReturnContext,
    restoreDocumentContext,
    searchDocuments,
    searchFormats,
    searchTopK,
  } = built.mod
  const encoded = documentReturnContext(
    7,
    {
      q: 'list only',
      sort: 'name',
      status: 'all',
      page: '3',
      doc: 'document-1',
      evidence: 'old',
      taskPage: 8,
    },
    50,
  )
  assert.deepEqual(restoreDocumentContext(encoded, 7), {
    q: 'list only',
    sort: 'name',
    status: 'all',
    page: 3,
    page_size: 50,
    doc: 'document-1',
  })
  for (const bad of [
    null,
    ['anything'],
    'https://example.org',
    '//example.org',
    '{',
    JSON.stringify({ ...JSON.parse(encoded), page: -1 }),
    JSON.stringify({ ...JSON.parse(encoded), doc: '../secret' }),
    JSON.stringify({ ...JSON.parse(encoded), page_size: 999 }),
  ])
    assert.deepEqual(restoreDocumentContext(bad, 7), {})
  assert.deepEqual(restoreDocumentContext(encoded, 8), {})
  assert.deepEqual(searchDocuments(['d2', 'd1', 'd1', '../a']), ['d1', 'd2'])
  assert.deepEqual(searchFormats(['md', 'csv', 'pdf', 'md']), ['csv', 'md'])
  assert.equal(searchTopK(undefined), 50)
  assert.equal(searchTopK('5'), 5)
  assert.equal(searchTopK('200'), 50)
})

test('literal highlighting preserves Unicode and markup while semantic results stay unhighlighted', async (t) => {
  const built = await compile('views/knowledge/knowledgeReading.ts')
  t.after(built.cleanup)
  const { querySegments, groupHits, citationText } = built.mod
  const text = '<script>😀 e\u0301 [one] a+b</script>'
  const parts = querySegments(text, '😀 [one] a+b', 'HYBRID')
  assert.equal(parts.map((p) => p.text).join(''), text)
  assert.deepEqual(
    parts.filter((p) => p.matched).map((p) => p.text),
    ['😀', '[one]', 'a+b'],
  )
  assert.deepEqual(querySegments(text, '😀', 'SEMANTIC'), [{ text, matched: false }])
  const hits = [
    { document_id: 'a', document_name: 'A', rank: 1 },
    { document_id: 'b', document_name: 'B', rank: 2 },
    { document_id: 'a', document_name: 'A', rank: 3 },
  ]
  assert.deepEqual(
    groupHits(hits).map((g) => [g.id, g.hits.map((h) => h.rank)]),
    [
      ['a', [1, 3]],
      ['b', [2]],
    ],
  )
  const copied = citationText(
    '😀 quote',
    { document_name: 'Doc.md', index_id: 'old-index', chunk_id: 'old-chunk' },
    'lines 2–3',
    'generation 1',
    'https://example.org/knowledge-bases/1/search?evidence=old-chunk',
    'historical',
  )
  for (const fragment of [
    '😀 quote',
    'Doc.md',
    'lines 2–3',
    'generation 1',
    'old-index',
    'old-chunk',
    'historical',
  ])
    assert.ok(copied.includes(fragment))
})

test('search scope is part of request identity; display grouping and pagination do not rerun retrieval', async (t) => {
  const requests = []
  const ctx = await mount(
    'views/knowledge/KnowledgeSearchPage.vue',
    {
      '@/api/knowledge': {
        knowledgeApi: {
          get: async (id) => ({ id, name: 'Example', archived: false }),
          capabilities: async () => ({ chat_configured: true, embedding_configured: true }),
          documents: async () => ({ items: [], total: 0 }),
          search: async (id, payload) => {
            requests.push({ id, payload })
            return {
              query: payload.q,
              mode: payload.mode,
              items: [
                { document_id: 'd1', document_name: 'One', chunk_id: 'c1' },
                { document_id: 'd2', document_name: 'Two', chunk_id: 'c2' },
              ],
              total_matches: 2,
              coverage: { total_documents: 2 },
            }
          },
        },
      },
    },
    'data,q,topK,documentIds,formats,orderedHits',
    '/entities/1?q=alpha&documents=d2&formats=md&top_k=5',
  )
  t.after(ctx.stop)
  assert.deepEqual(requests[0].payload, {
    q: 'alpha',
    mode: 'KEYWORD',
    min_similarity: 0.25,
    top_k: 5,
    document_ids: ['d2'],
    formats: ['md'],
  })
  ctx.vm.q = 'unsent draft'
  await ctx.router.push(
    '/entities/1?q=alpha&documents=d2&formats=md&top_k=5&group=document&page_size=20',
  )
  await settle()
  assert.equal(requests.length, 1)
  assert.equal(ctx.vm.q, 'unsent draft')
  await ctx.router.push('/entities/1?q=alpha&documents=d1&formats=csv&top_k=20')
  await settle()
  assert.equal(requests.length, 2)
  assert.deepEqual(requests[1].payload.document_ids, ['d1'])
  assert.deepEqual(requests[1].payload.formats, ['csv'])
  assert.equal(requests[1].payload.top_k, 20)
})
