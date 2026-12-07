import assert from 'node:assert/strict'
import { test } from 'node:test'

import { contents, deferred, find, mountDrawer, settle } from './c4-drawer-harness.mjs'

const base = (name = 'Example base') => ({
  id: 1,
  name,
  description: 'Example description',
  revision: 1,
  archived: false,
  document_count: 1,
  searchable_count: 1,
  index_revision: 1,
  processing_count: 0,
  failed_count: 0,
  partial_count: 0,
  updated_at: '2026-12-05T00:00:00Z',
})
const messages = {
  'kb.emptyBases': 'No knowledge bases',
  'kb.noMatch': 'No matching bases',
  'kb.search': 'Search',
  'kb.backToDocuments': 'Back to documents',
  'kb.backToBases': 'Back to bases',
}
const baseApi = {
  get: async () => base(),
  evidence: async () => {
    throw { code: 'KG.RESOURCE_NOT_FOUND' }
  },
  documents: async () => ({ items: [], total: 0 }),
  capabilities: async () => ({
    supported_formats: [],
    max_file_bytes: 1,
    chat_configured: true,
    embedding_configured: true,
  }),
  search: async (_id, payload) => ({
    query: payload.q,
    items: [],
    total_matches: 0,
    ranking_version: 'example',
    coverage: { total_documents: 1, searchable_documents: 1 },
  }),
}
async function click(ctx, label) {
  const button = find(ctx.tree, (node) => node.type === 'button' && contents(node) === label)[0]
  assert.ok(button, `Missing button: ${label}`)
  await button.props.onClick?.({})
  await settle()
}
const source = '/knowledge-bases?q=Audit&status=all&sort=name&page=2&intent=search'

for (const view of ['cards', 'table']) {
  test(`${view}: direct page 2 with total 1 corrects the URL and renders the existing base`, async (t) => {
    const requests = []
    const ctx = await mountDrawer(
      t,
      '../KnowledgeBaseListPage.vue',
      {
        knowledge: {
          page: (params, signal) => {
            const request = { ...deferred(), params, signal }
            requests.push(request)
            return request.promise
          },
        },
      },
      '',
      { start: '/knowledge-bases?q=Audit&status=all&sort=name&page=2', messages },
    )
    ctx.vm.view = view
    await settle()
    requests[0].resolve({ items: [], total: 1, page: 2, page_size: 20 })
    await settle()
    assert.deepEqual(ctx.router.currentRoute.value.query, {
      q: 'Audit',
      status: 'all',
      sort: 'name',
      page: '1',
    })
    assert.deepEqual(
      requests.map((request) => request.params.page),
      [2, 1],
    )
    requests[1].resolve({ items: [base()], total: 1, page: 1, page_size: 20 })
    await settle()
    assert.equal(ctx.vm.current.items[0].name, 'Example base')
    assert.ok(contents(ctx.tree).includes('Example base'))
    assert.ok(!contents(ctx.tree).includes(messages['kb.noMatch']))
    assert.equal(find(ctx.tree, (node) => node.type === 'nav').length, 1)
    ctx.vm.view = view === 'cards' ? 'table' : 'cards'
    await settle()
    assert.ok(contents(ctx.tree).includes('Example base'))
    assert.equal(requests.length, 2, 'switching view must reuse the corrected page')
  })

  test(`${view}: a reduced total jumps straight to the last page, including zero results`, async (t) => {
    let total = 41
    const pages = []
    const ctx = await mountDrawer(
      t,
      '../KnowledgeBaseListPage.vue',
      {
        knowledge: {
          page: async (params) => {
            pages.push(params.page)
            return {
              items: total && params.page <= Math.ceil(total / 20) ? [base()] : [],
              total,
              page: params.page,
              page_size: 20,
            }
          },
        },
      },
      '',
      { start: '/knowledge-bases?page=3', messages },
    )
    ctx.vm.view = view
    await settle()
    total = 21
    ctx.vm.reload()
    await settle()
    assert.equal(ctx.router.currentRoute.value.query.page, '2')
    assert.deepEqual(pages, [3, 3, 2])
    assert.ok(contents(ctx.tree).includes('Example base'))
    total = 0
    ctx.vm.reload()
    await settle()
    assert.equal(ctx.router.currentRoute.value.query.page, '1')
    assert.deepEqual(pages, [3, 3, 2, 2, 1])
    assert.equal(ctx.vm.current.total, 0)
    assert.ok(contents(ctx.tree).includes(messages['kb.emptyBases']))
  })
}

for (const outcome of ['success', 'failure']) {
  test(`a late ${outcome} for an old filter cannot correct the new query's page`, async (t) => {
    const requests = []
    const ctx = await mountDrawer(
      t,
      '../KnowledgeBaseListPage.vue',
      {
        knowledge: {
          page: (params, signal) => {
            const request = { ...deferred(), params, signal }
            requests.push(request)
            return request.promise
          },
        },
      },
      '',
      { start: '/knowledge-bases?q=old&page=3', messages },
    )
    await ctx.router.push('/knowledge-bases?q=new&page=2')
    await settle()
    assert.equal(requests[0].signal.aborted, true)
    requests[1].resolve({ items: [base('New base')], total: 21 })
    await settle()
    if (outcome === 'success') requests[0].resolve({ items: [], total: 1 })
    else requests[0].reject({ code: 'KG.INTERNAL_ERROR' })
    await settle()
    assert.equal(ctx.router.currentRoute.value.fullPath, '/knowledge-bases?q=new&page=2')
    assert.equal(ctx.vm.current.items[0].name, 'New base')
    assert.ok(contents(ctx.tree).includes('New base'))
    assert.equal(requests.length, 2)
    assert.equal(find(ctx.tree, (node) => node.props.role === 'alert').length, 0)
  })
}

test('failed first read leaves an out-of-range URL unchanged until a successful retry', async (t) => {
  let failed = true
  const pages = []
  const ctx = await mountDrawer(
    t,
    '../KnowledgeBaseListPage.vue',
    {
      knowledge: {
        page: async (params) => {
          pages.push(params.page)
          if (failed) throw { code: 'KG.INTERNAL_ERROR' }
          return { items: params.page === 1 ? [base()] : [], total: 1 }
        },
      },
    },
    '',
    { start: '/knowledge-bases?page=2', messages },
  )
  assert.equal(ctx.router.currentRoute.value.query.page, '2')
  assert.deepEqual(pages, [2])
  assert.equal(ctx.vm.current, null)
  assert.ok(!contents(ctx.tree).includes(messages['kb.emptyBases']))
  failed = false
  ctx.vm.reload()
  await settle()
  assert.equal(ctx.router.currentRoute.value.query.page, '1')
  assert.deepEqual(pages, [2, 2, 1])
  assert.ok(contents(ctx.tree).includes('Example base'))
})

for (const returnPath of [source, undefined, 'https://example.org', '/knowledge-bases/2']) {
  test(`detail search entry passes only the validated list context: ${returnPath ?? 'direct entry'}`, async (t) => {
    const query = { q: 'old document filter', taskPage: '9', evidence: 'old chunk' }
    if (returnPath !== undefined) query.baseReturn = returnPath
    const ctx = await mountDrawer(
      t,
      '../KnowledgeBaseDetailPage.vue',
      { knowledge: baseApi },
      `?${new URLSearchParams(query)}`,
      { role: 'VIEWER', messages },
    )
    await click(ctx, 'Search')
    const route = ctx.router.currentRoute.value
    assert.equal(route.name, 'knowledge-base-search')
    assert.equal(route.params.id, '1')
    assert.equal(route.query.baseReturn, returnPath === source ? source : undefined)
    assert.equal(route.query.q, undefined, 'document filters never become retrieval queries')
    assert.deepEqual(JSON.parse(route.query.documentReturn), {
      kb: 1,
      q: 'old document filter',
      status: 'active',
      sort: '-updated_at',
      page: 1,
      page_size: 20,
    })
    assert.equal(route.query.evidence, undefined)
    assert.equal(route.query.taskPage, undefined)
  })
}

for (const returnPath of [source, undefined, 'https://example.org', '/knowledge-bases/2']) {
  test(`search submit, clear, reset and detail return retain only valid baseReturn: ${returnPath ?? 'direct entry'}`, async (t) => {
    const query = { q: 'accepted', mode: 'KEYWORD', kind: 'search', min_similarity: '0.25' }
    if (returnPath !== undefined) query.baseReturn = returnPath
    const ctx = await mountDrawer(t, '../KnowledgeSearchPage.vue', { knowledge: baseApi }, '', {
      start: `/knowledge-bases/1/search?${new URLSearchParams(query)}`,
      messages,
    })
    const expectedReturn = returnPath === source ? source : undefined
    for (const action of ['submit', 'clear', 'reset']) {
      await ctx.router.push({
        query: { ...query, page: '7', evidence: 'old chunk', taskPage: '9' },
      })
      await settle()
      if (action === 'submit') {
        ctx.vm.q = 'new query'
        ctx.vm.submit()
        await settle()
      } else {
        await click(ctx, action === 'clear' ? 'Clear search' : 'Reset filters')
      }
      const route = ctx.router.currentRoute.value
      assert.equal(route.query.baseReturn, expectedReturn)
      assert.equal(route.query.evidence, undefined)
      assert.equal(route.query.taskPage, undefined)
      assert.equal(route.query.q, action === 'submit' ? 'new query' : undefined)
      assert.equal(route.query.page, action === 'submit' ? '1' : undefined)
      assert.equal(route.query.mode, action === 'reset' ? undefined : 'KEYWORD')
      const back = find(
        ctx.tree,
        (node) => node.type === 'a' && contents(node) === 'Back to documents',
      )[0]
      assert.ok(back)
      const detail = ctx.router.resolve(back.props.href)
      assert.equal(detail.name, 'knowledge-base-detail')
      assert.deepEqual(detail.query, expectedReturn ? { baseReturn: source } : {})
    }
    const detail = await mountDrawer(
      t,
      '../KnowledgeBaseDetailPage.vue',
      { knowledge: baseApi },
      expectedReturn ? `?baseReturn=${encodeURIComponent(expectedReturn)}` : '',
      { role: 'VIEWER', messages },
    )
    const back = find(
      detail.tree,
      (node) => node.type === 'a' && contents(node) === 'Back to bases',
    )[0]
    assert.ok(back)
    assert.equal(back.props.href, expectedReturn ?? '/knowledge-bases')
  })
}
