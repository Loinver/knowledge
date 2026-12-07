import assert from 'node:assert/strict'
import { test } from 'node:test'

import { compile } from '../../../testing/view-harness.mjs'
import { contents, deferred, find, mountDrawer, settle } from './c4-drawer-harness.mjs'

const base = {
  id: 1,
  name: 'Example base',
  description: '',
  revision: 1,
  archived: false,
  document_count: 1,
  searchable_count: 1,
  processing_count: 0,
  failed_count: 0,
  partial_count: 0,
  index_revision: 1,
  updated_at: '2026-12-05T00:00:00Z',
}
const document = {
  id: 'example-document',
  name: 'Example.txt',
  revision: 1,
  archived: false,
  latest_task: null,
  active_index: null,
  semantic_status: 'NOT_CONFIGURED',
}
const commonApi = {
  get: async () => base,
  document: async () => document,
  documents: async () => ({ items: [], total: 0 }),
  capabilities: async () => ({
    supported_formats: [],
    max_file_bytes: 1,
    chat_configured: true,
    embedding_configured: true,
  }),
}
function picker(ctx) {
  const control = find(
    ctx.tree,
    (node) =>
      node.type === 'select' &&
      typeof node.props.onChange === 'function' &&
      find(node, (child) => child.type === 'option' && child.props.value === 10).length > 0,
  )[0]
  assert.ok(control, 'The page size picker must be rendered')
  return control
}
async function chooseSize(ctx, size) {
  picker(ctx).props.onChange({ target: { value: String(size) } })
  await settle()
}
function options(ctx) {
  return find(picker(ctx), (node) => node.type === 'option').map((node) => node.props.value)
}
const source = '/knowledge-bases?q=Audit&page=2&page_size=50'

for (const view of ['cards', 'table', 'documents']) {
  test(`${view}: URL size wins over preferences, size changes reset page once and URL navigation restores it`, async (t) => {
    const reads = []
    const read = async (params) => {
      reads.push({ ...params })
      return { items: [], total: 101 }
    }
    const isDocuments = view === 'documents'
    const path = isDocuments ? '/knowledge-bases/1' : '/knowledge-bases'
    const key = isDocuments ? 'knowledge-documents' : 'knowledge-bases'
    const ctx = await mountDrawer(
      t,
      isDocuments ? '../KnowledgeBaseDetailPage.vue' : '../KnowledgeBaseListPage.vue',
      {
        knowledge: {
          ...commonApi,
          page: read,
          documents: (_id, params) => read(params),
        },
      },
      '',
      {
        start: `${path}?q=Audit&status=all&sort=name&page=3&page_size=10&baseReturn=${encodeURIComponent(source)}`,
        pagePreferences: { defaultPageSize: 100, listPageSizes: { [key]: 50 } },
      },
    )
    if (!isDocuments) ctx.vm.view = view
    await settle()
    assert.deepEqual(options(ctx), [10, 20, 50, 100])
    assert.equal(picker(ctx).props.value, 10)
    assert.deepEqual(
      reads.map(({ page, page_size }) => [page, page_size]),
      [[3, 10]],
    )
    await chooseSize(ctx, 50)
    assert.equal(ctx.router.currentRoute.value.query.page, '1')
    assert.equal(ctx.router.currentRoute.value.query.page_size, '50')
    assert.equal(ctx.router.currentRoute.value.query.baseReturn, source)
    assert.equal(ctx.router.currentRoute.value.query.q, 'Audit')
    assert.equal(ctx.ui.listPageSizes[key], 50)
    assert.deepEqual(
      reads.map(({ page, page_size }) => [page, page_size]),
      [
        [3, 10],
        [1, 50],
      ],
    )
    await ctx.router.push({
      query: { ...ctx.router.currentRoute.value.query, page: '2', page_size: '20' },
    })
    await settle()
    assert.equal(picker(ctx).props.value, 20)
    assert.equal(reads.at(-1).page, 2)
    assert.equal(reads.at(-1).page_size, 20)
    for (const invalid of ['25', '1.5', '200', ['10', '50']]) {
      await ctx.router.push({
        query: { ...ctx.router.currentRoute.value.query, page_size: invalid },
      })
      await settle()
      assert.equal(picker(ctx).props.value, 20)
      assert.equal(reads.at(-1).page_size, 20)
      assert.equal(ctx.router.currentRoute.value.query.page, '2')
    }
  })
}

for (const preferences of [
  { defaultPageSize: 100, listPageSizes: { 'knowledge-bases': 50 }, expected: 50 },
  { defaultPageSize: 100, listPageSizes: {}, expected: 100 },
]) {
  test(`base list without a URL size uses the resolved preference ${preferences.expected}`, async (t) => {
    const reads = []
    const ctx = await mountDrawer(
      t,
      '../KnowledgeBaseListPage.vue',
      {
        knowledge: {
          page: async (params) => {
            reads.push(params)
            return { items: [], total: 0 }
          },
        },
      },
      '',
      { start: '/knowledge-bases', pagePreferences: preferences },
    )
    assert.equal(picker(ctx).props.value, preferences.expected)
    assert.equal(reads[0].page_size, preferences.expected)
  })
}

for (const type of ['documents', 'tasks']) {
  test(`${type}: successful total corrects an empty last page and late old-size responses cannot move the new page`, async (t) => {
    const tasks = type === 'tasks'
    const requests = []
    const read = (page, size, signal) => {
      const request = { ...deferred(), page, size, signal }
      requests.push(request)
      return request.promise
    }
    const ctx = await mountDrawer(
      t,
      tasks ? 'DocumentDrawer.vue' : '../KnowledgeBaseDetailPage.vue',
      {
        knowledge: {
          ...commonApi,
          documents: (_id, params, signal) => read(params.page, params.page_size, signal),
          tasks: (_id, _doc, page, signal, size) => read(page, size, signal),
        },
      },
      '',
      {
        start: tasks
          ? `/knowledge-bases/1?doc=example-document&page=4&page_size=20&taskPage=3&taskPageSize=50&baseReturn=${encodeURIComponent(source)}`
          : `/knowledge-bases/1?page=3&page_size=50&baseReturn=${encodeURIComponent(source)}`,
      },
    )
    requests[0].resolve({ items: [], total: 51 })
    await settle()
    const pageKey = tasks ? 'taskPage' : 'page'
    assert.equal(ctx.router.currentRoute.value.query[pageKey], '2')
    assert.deepEqual(
      requests.map(({ page, size }) => [page, size]),
      [
        [3, 50],
        [2, 50],
      ],
    )
    // Resolve the corrected page so its size control can be used, then leave a reload pending.
    requests[1].resolve({ items: [], total: 51 })
    await settle()
    if (tasks) ctx.vm.reload()
    else {
      const pendingQuery = { ...ctx.router.currentRoute.value.query, q: 'pending' }
      await ctx.router.push({ query: pendingQuery })
    }
    await settle()
    const stale = requests[2]
    await ctx.router.push({
      query: {
        ...ctx.router.currentRoute.value.query,
        [tasks ? 'taskPageSize' : 'page_size']: '10',
        [pageKey]: '2',
      },
    })
    await settle()
    assert.equal(stale.signal.aborted, true)
    requests[3].resolve({ items: [], total: 101 })
    await settle()
    stale.resolve({ items: [], total: 0 })
    await settle()
    assert.equal(ctx.router.currentRoute.value.query[pageKey], '2')
    assert.equal(picker(ctx).props.value, 10)
    assert.equal(tasks ? ctx.vm.current.tasks.total : ctx.vm.current.documents.total, 101)
    assert.equal(ctx.router.currentRoute.value.query.baseReturn, source)
    if (tasks) {
      assert.equal(ctx.router.currentRoute.value.query.page, '4')
      assert.equal(ctx.router.currentRoute.value.query.page_size, '20')
    }
    assert.equal(requests.length, 4)
  })
}

test('task history keeps default 10 and its size picker changes only task pagination', async (t) => {
  const reads = []
  const ctx = await mountDrawer(
    t,
    'DocumentDrawer.vue',
    {
      knowledge: {
        ...commonApi,
        tasks: async (_id, _doc, page, _signal, size) => {
          reads.push([page, size])
          return { items: [], total: 101 }
        },
      },
    },
    `?doc=example-document&page=4&page_size=50&taskPage=3&baseReturn=${encodeURIComponent(source)}`,
    { pagePreferences: { defaultPageSize: 100 } },
  )
  assert.equal(picker(ctx).props.value, 10)
  assert.deepEqual(reads, [[3, 10]])
  await chooseSize(ctx, 20)
  assert.equal(ctx.router.currentRoute.value.query.taskPage, '1')
  assert.equal(ctx.router.currentRoute.value.query.taskPageSize, '20')
  assert.equal(ctx.router.currentRoute.value.query.page, '4')
  assert.equal(ctx.router.currentRoute.value.query.page_size, '50')
  assert.equal(ctx.router.currentRoute.value.query.baseReturn, source)
  assert.deepEqual(reads, [
    [3, 10],
    [1, 20],
  ])
})

test('search sizes paginate only the current hit set, preserve drafts and clamp without another retrieval', async (t) => {
  const reads = []
  const ctx = await mountDrawer(
    t,
    '../KnowledgeSearchPage.vue',
    {
      knowledge: {
        ...commonApi,
        search: async (_id, payload) => {
          reads.push(payload)
          return {
            query: payload.q,
            items: Array.from({ length: 45 }, (_, index) => ({
              chunk_id: `chunk-${index + 1}`,
              kb_name: 'Example base',
              document_name: 'Example.txt',
              generation: 1,
              score: 1,
              text: `Example hit ${index + 1}`,
              location: { start_line: 1, end_line: 1 },
            })),
            total_matches: 9876,
            ranking_version: 'example',
            coverage: { total_documents: 1, searchable_documents: 1 },
          }
        },
      },
    },
    '',
    {
      start: `/knowledge-bases/1/search?q=accepted&page=5&baseReturn=${encodeURIComponent(source)}`,
      pagePreferences: { defaultPageSize: 100 },
    },
  )
  const renderedHits = () => find(ctx.tree, (node) => node.props['data-testid'] === 'kb-search-hit')
  assert.deepEqual(options(ctx), [10, 20, 50])
  assert.equal(picker(ctx).props.value, 10)
  assert.equal(renderedHits().length, 5)
  assert.ok(contents(ctx.tree).includes('Example hit 41'))
  ctx.vm.q = 'unsent draft'
  await chooseSize(ctx, 20)
  assert.equal(ctx.router.currentRoute.value.query.page, '1')
  assert.equal(ctx.router.currentRoute.value.query.baseReturn, source)
  assert.equal(renderedHits().length, 20)
  assert.equal(ctx.vm.q, 'unsent draft')
  await ctx.router.push({ query: { ...ctx.router.currentRoute.value.query, page: '3' } })
  await settle()
  assert.equal(renderedHits().length, 5)
  await ctx.router.push({
    query: { ...ctx.router.currentRoute.value.query, page: '9', page_size: '100' },
  })
  await settle()
  assert.equal(picker(ctx).props.value, 20)
  assert.equal(ctx.router.currentRoute.value.query.page, '3')
  await chooseSize(ctx, 50)
  assert.equal(renderedHits().length, 45)
  assert.equal(ctx.router.currentRoute.value.query.page, '1')
  assert.equal(reads.length, 1)
  assert.equal(reads[0].top_k, 50)
})

test('tasks API keeps old four-argument calls at 10 and sends an optional fifth-argument capacity', async (t) => {
  const reads = []
  const built = await compile('api/knowledge.ts', {
    '@/api/client': {
      http: {
        get: async (url, config) => {
          reads.push({ url, config })
          return { data: { items: [], total: 0 } }
        },
      },
    },
  })
  t.after(built.cleanup)
  const signal = new AbortController().signal
  await built.mod.knowledgeApi.tasks(1, 'example document', 3, signal)
  await built.mod.knowledgeApi.tasks(1, 'example document', 2, signal, 50)
  assert.deepEqual(
    reads.map(({ config }) => config.params),
    [
      { page: 3, page_size: 10 },
      { page: 2, page_size: 50 },
    ],
  )
  assert.equal(reads[0].url, '/knowledge-bases/1/documents/example%20document/tasks')
  assert.ok(reads.every(({ config }) => config.signal === signal))
})
