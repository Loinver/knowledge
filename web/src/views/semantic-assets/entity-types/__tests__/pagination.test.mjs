import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { test } from 'node:test'

import { renderToString } from '@vue/server-renderer'
import { createPinia } from 'pinia'
import { createSSRApp, nextTick } from 'vue'
import { createI18n } from 'vue-i18n'
import { createMemoryHistory, createRouter } from 'vue-router'

import { compile, deferred, mount, root, settle } from '../../../../testing/view-harness.mjs'
import { load as loadReal } from '../../relation-types/__tests__/c1-render-harness.mjs'

const entry = 'views/semantic-assets/entity-types/EntityTypesPage.vue'
const expose =
  'items,total,page,pageSize,searchQuery,appliedQuery,statusFilter,violationOnly,domainFilter,view,loading,loadError,removeError,stats,notice,removingId,submitSearch,clearSearch,clearFilters,selectStatus,toggleViolationOnly,loadList,loadStats,remove,selected'
const entity = (id = 1) => ({
  id,
  name: `Entity${id}`,
  iri: `https://example.org/Entity${id}`,
  label_i18n: { 'en-US': `Entity ${id}` },
  status: 'DRAFT',
  current_revision: 0,
  has_violation: false,
})
const result = (params, items = [entity(params.page)], total = 81) => ({
  items,
  total,
  page: params.page,
  page_size: params.page_size,
})
const libraryStats = { total: 1000, published: 500, draft: 400, archived: 100, violation: 50 }
async function setup(overrides = {}, start = '/list') {
  return mount(
    entry,
    {
      '@/api/entity-types': {
        entityTypesApi: {
          page: async (params) => result(params),
          list: () => {
            throw new Error('Main list must use the page endpoint')
          },
          stats: async () => libraryStats,
          remove: async () => {},
          ...overrides,
        },
      },
      '@/api/domains': { domainsApi: { list: async () => [] } },
      '@/api/namespaces': { namespacesApi: { list: async () => [] } },
    },
    expose,
    start,
  )
}

test('entity page size uses safe URL values, resets once, and restores with browser navigation', async (t) => {
  const calls = []
  const ctx = await setup(
    {
      page: async (params) => {
        calls.push({ ...params })
        return result(params, [entity()], 201)
      },
    },
    '/list?page=3&page_size=50',
  )
  t.after(ctx.stop)
  assert.equal(ctx.vm.pageSize, 50)
  assert.equal(calls.at(-1).page, 3)
  ctx.vm.pageSize = 100
  await settle()
  assert.equal(ctx.vm.page, 1)
  assert.equal(calls.at(-1).page_size, 100)
  assert.equal(ctx.router.currentRoute.value.query.page_size, '100')
  await ctx.router.push('/list?page=2&page_size=20')
  await settle()
  assert.equal(ctx.vm.page, 2)
  assert.equal(calls.at(-1).page_size, 20)
  assert.equal(calls.at(-1).page, 2)
})

test('late deletion failure cannot hide a newer list, including returning to the original query', async (t) => {
  for (const returnToOriginal of [false, true]) {
    const deletion = deferred()
    let reads = 0
    const ctx = await setup({
      remove: () => deletion.promise,
      page: async (params) => result(params, [entity(++reads)], 90 + reads),
    })
    t.after(ctx.stop)
    const deleting = ctx.vm.remove(ctx.vm.items[0])
    ctx.vm.submitSearch('B')
    await settle()
    if (returnToOriginal) {
      ctx.vm.submitSearch('')
      await settle()
    }
    const before = { id: ctx.vm.items[0].id, total: ctx.vm.total, loading: ctx.vm.loading }
    deletion.reject(new Error('old delete failed'))
    await deleting
    assert.deepEqual(
      { id: ctx.vm.items[0].id, total: ctx.vm.total, loading: ctx.vm.loading },
      before,
    )
    assert.equal(ctx.vm.loadError, '')
    assert.equal(ctx.vm.removeError, '')
    assert.equal(ctx.vm.removingId, null)
  }
})

test('current deletion failure remains visible without hiding successfully loaded rows', async (t) => {
  const ctx = await setup({
    remove: async () => {
      throw new Error('delete failed')
    },
  })
  t.after(ctx.stop)
  assert.equal(await ctx.vm.remove(ctx.vm.items[0]), false)
  assert.ok(ctx.vm.removeError)
  assert.equal(ctx.vm.loadError, '')
  assert.equal(ctx.vm.total, 81)
  assert.equal(ctx.vm.items.length, 1)
  ctx.vm.submitSearch('B')
  await settle()
  assert.equal(ctx.vm.removeError, '')
})

test('server total and server rows survive paging; each filter interaction reads once and resets page', async (t) => {
  const calls = []
  const ctx = await setup({
    page: async (params) => {
      calls.push({ ...params })
      return result(params)
    },
  })
  t.after(ctx.stop)
  assert.equal(calls.length, 1)
  assert.equal(ctx.vm.total, 81)
  assert.equal(ctx.vm.stats.total, 1000)
  const change = async (action, expected) => {
    ctx.vm.page = 3
    await settle()
    const before = calls.length
    action()
    await settle()
    assert.equal(calls.length, before + 1)
    assert.equal(ctx.vm.page, 1)
    assert.equal(calls.at(-1).page, 1)
    assert.equal(calls.at(-1).page_size, 20)
    for (const [key, value] of Object.entries(expected)) assert.equal(calls.at(-1)[key], value)
  }
  await change(() => ctx.vm.submitSearch('Match'), { q: 'Match' })
  await change(() => ctx.vm.selectStatus('PUBLISHED'), { status: 'PUBLISHED' })
  // Display exactly the server rows, without running status filtering on a page again.
  assert.equal(ctx.vm.items[0].status, 'DRAFT')
  await change(() => (ctx.vm.domainFilter = 9), { domain_id: 9 })
  await change(() => ctx.vm.toggleViolationOnly(), { status: undefined, violation_only: true })
  assert.equal(ctx.vm.items.length, 1)
  await change(() => ctx.vm.clearSearch(), { q: '' })
  await change(() => ctx.vm.clearFilters(), {
    q: '',
    status: undefined,
    violation_only: false,
    domain_id: undefined,
  })
  const before = calls.length
  ctx.vm.searchQuery = 'Unsubmitted draft'
  ctx.vm.view = 'card'
  await settle()
  assert.equal(calls.length, before)
  assert.equal(ctx.router.currentRoute.value.query.view, 'card')
  assert.equal(ctx.vm.searchQuery, 'Unsubmitted draft')
})

test('route query initializes, changes and restores all remote filters and page without duplicate reads', async (t) => {
  const calls = []
  const ctx = await setup(
    {
      page: async (params) => {
        calls.push({ ...params })
        return result(params)
      },
    },
    '/list?q=First&status=ARCHIVED&domain=7&violation=1&page=3&view=card&from=dashboard&preview=3',
  )
  t.after(ctx.stop)
  assert.equal(calls.length, 1)
  assert.deepEqual(calls[0], {
    q: 'First',
    page: 3,
    page_size: 20,
    domain_id: 7,
    status: 'ARCHIVED',
    violation_only: true,
  })
  assert.equal(ctx.vm.selected.id, 3)
  await ctx.router.push('/list?q=Second&status=PUBLISHED&domain=8&page=2&from=dashboard')
  await settle()
  assert.equal(calls.length, 2)
  assert.deepEqual(calls.at(-1), {
    q: 'Second',
    page: 2,
    page_size: 20,
    domain_id: 8,
    status: 'PUBLISHED',
    violation_only: false,
  })
  ctx.router.back()
  await settle()
  assert.equal(calls.length, 3)
  assert.equal(ctx.vm.page, 3)
  assert.equal(ctx.vm.searchQuery, 'First')
  assert.equal(ctx.vm.view, 'card')
  ctx.vm.submitSearch('Third')
  await settle()
  assert.equal(calls.length, 4)
  assert.equal(ctx.router.currentRoute.value.query.from, 'dashboard')
  assert.equal(ctx.router.currentRoute.value.query.page, undefined)
})

test('older successes and failures cannot overwrite the latest query or release its loading state', async (t) => {
  for (const rejectOld of [false, true]) {
    const old = deferred()
    const latest = deferred()
    const signals = []
    const ctx = await setup({
      page: (params, signal) => {
        signals.push(signal)
        return params.q ? latest.promise : old.promise
      },
    })
    t.after(ctx.stop)
    ctx.vm.submitSearch('new')
    await settle()
    assert.equal(signals[0].aborted, true)
    assert.equal(ctx.vm.total, undefined)
    if (rejectOld) old.reject({ code: 'KG.REVISION_CONFLICT' })
    else old.resolve(result({ page: 1, page_size: 20 }, [entity(10)], 10))
    await settle()
    assert.equal(ctx.vm.loading, true)
    assert.equal(ctx.vm.loadError, '')
    assert.equal(ctx.vm.items.length, 0)
    latest.resolve(result({ page: 1, page_size: 20 }, [entity(20)], 97))
    await settle()
    assert.equal(ctx.vm.loading, false)
    assert.equal(ctx.vm.items[0].id, 20)
    assert.equal(ctx.vm.total, 97)
  }
})

test('failed current reads retain unknown total and a visible error; retry can establish zero total', async (t) => {
  let fail = true
  const ctx = await setup({
    page: async (params) => {
      if (fail) throw { code: 'KG.REVISION_CONFLICT' }
      return result(params, [], 0)
    },
  })
  t.after(ctx.stop)
  assert.ok(ctx.vm.loadError)
  assert.equal(ctx.vm.total, undefined)
  assert.equal(ctx.vm.loading, false)
  fail = false
  await ctx.vm.loadList()
  assert.equal(ctx.vm.total, 0)
  assert.equal(ctx.vm.loadError, '')
})

test('deleting the last row goes back exactly one page and reads it once; filtered count shrink also recovers', async (t) => {
  const calls = []
  const removed = []
  const ctx = await setup(
    {
      page: async (params) => {
        calls.push(params.page)
        return result(params, [entity(params.page)], removed.length ? 20 : 21)
      },
      remove: async (id) => removed.push(id),
    },
    '/list?page=2',
  )
  t.after(ctx.stop)
  await ctx.vm.remove(ctx.vm.items[0])
  await settle()
  assert.deepEqual(calls, [2, 1])
  assert.deepEqual(removed, [2])
  assert.equal(ctx.vm.page, 1)
  assert.equal(ctx.vm.total, 20)
  assert.ok(ctx.vm.notice)
  ctx.vm.page = 5
  await settle()
  await settle()
  assert.deepEqual(calls.slice(-2), [5, 1])
  assert.equal(ctx.vm.page, 1)
})

test('unmount aborts reads and ignores late success, errors, stats and deletion completion', async () => {
  for (const reject of [false, true]) {
    const read = deferred()
    const stats = deferred()
    let readSignal, statsSignal
    const ctx = await setup({
      page: (_params, signal) => {
        readSignal = signal
        return read.promise
      },
      stats: (signal) => {
        statsSignal = signal
        return stats.promise
      },
    })
    ctx.stop()
    assert.equal(readSignal.aborted, true)
    assert.equal(statsSignal.aborted, true)
    if (reject) {
      read.reject({ code: 'KG.REVISION_CONFLICT' })
      stats.reject({ code: 'KG.REVISION_CONFLICT' })
    } else {
      read.resolve(result({ page: 1, page_size: 20 }))
      stats.resolve(libraryStats)
    }
    await settle()
    assert.equal(ctx.vm.total, undefined)
    assert.equal(ctx.vm.items.length, 0)
    assert.equal(ctx.vm.loadError, '')
    assert.equal(ctx.vm.stats, null)
  }
  const mutation = deferred()
  const ctx = await setup({ remove: () => mutation.promise })
  const deleting = ctx.vm.remove(ctx.vm.items[0])
  ctx.stop()
  mutation.resolve()
  await deleting
  assert.equal(ctx.vm.notice, '')
})

test('older stats completion cannot replace the newest independent library stats', async (t) => {
  const old = deferred()
  let calls = 0
  const ctx = await setup({
    stats: () => (++calls === 1 ? old.promise : Promise.resolve(libraryStats)),
  })
  t.after(ctx.stop)
  await ctx.vm.loadStats()
  old.resolve({ ...libraryStats, total: 1 })
  await settle()
  assert.equal(ctx.vm.stats.total, 1000)
})

test('deletion completion after changing query preserves the new page', async (t) => {
  const deletion = deferred()
  const calls = []
  const ctx = await setup(
    {
      page: async (params) => {
        calls.push(params.page)
        return result(params)
      },
      remove: () => deletion.promise,
    },
    '/list?page=2',
  )
  t.after(ctx.stop)
  const removing = ctx.vm.remove(ctx.vm.items[0])
  ctx.vm.page = 3
  await settle()
  deletion.resolve()
  await removing
  await settle()
  assert.deepEqual(calls, [2, 3, 3])
  assert.equal(ctx.vm.page, 3)
})

test('the API page endpoint preserves total and signal; list remains an all-pages selector', async () => {
  const calls = []
  const signal = new AbortController().signal
  const compiled = await compile('api/entity-types.ts', {
    '@/api/client': {
      http: {
        get: async (url, config) => {
          calls.push({ url, config })
          if (url.endsWith('/page')) return { data: result(config.params, [entity(9)], 901) }
          return {
            data: Array.from({ length: config.params.page === 1 ? 200 : 1 }, (_, index) =>
              entity((config.params.page - 1) * 200 + index + 1),
            ),
          }
        },
      },
    },
  })
  try {
    const api = compiled.mod.entityTypesApi
    const params = {
      q: 'Match',
      page: 2,
      page_size: 20,
      domain_id: 3,
      status: 'PUBLISHED',
      violation_only: true,
    }
    const page = await api.page(params, signal)
    assert.equal(page.total, 901)
    assert.equal(page.items.length, 1)
    assert.deepEqual(calls[0], { url: '/entity-types/page', config: { params, signal } })
    const catalog = await api.list(undefined, signal)
    assert.equal(catalog.length, 201)
    assert.deepEqual(
      calls
        .slice(1)
        .map(({ url, config }) => [
          url,
          config.params.page,
          config.params.page_size,
          config.signal === signal,
        ]),
      [
        ['/entity-types', 1, 200, true],
        ['/entity-types', 2, 200, true],
      ],
    )
    await api.list({ page: 2, page_size: 50 }, signal)
    assert.equal(calls.length, 4)
  } finally {
    compiled.cleanup()
  }
})

test('real page table and cards each render twenty server rows on page two and one real pagination', async () => {
  const messages = JSON.parse(await readFile(path.join(root, 'web/src/locales/en-US.json'), 'utf8'))
  const rows = Array.from({ length: 20 }, (_, index) => entity(index + 21))
  for (const view of ['table', 'card']) {
    const { default: Page } = await loadReal(
      entry,
      `page.value = 2; view.value = '${view}'; items.value = ${JSON.stringify(rows)}; total.value = 61`,
    )
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/:pathMatch(.*)*', component: { render: () => null } }],
    })
    await router.push(`/list?page=2&view=${view}`)
    const pinia = createPinia()
    pinia.state.value.auth = { user: { id: 1, role: 'EDITOR' } }
    const html = await renderToString(
      createSSRApp(Page)
        .use(router)
        .use(pinia)
        .use(createI18n({ legacy: false, locale: 'en-US', messages: { 'en-US': messages } })),
    )
    assert.equal((html.match(/class="ui-pagination\b/g) ?? []).length, 1)
    assert.match(html, /data-testid="pagination-total"[^>]*>\s*21–40 of 61/)
    assert.match(html, /Page 2/)
    assert.match(html, /Entity 21/)
    assert.match(html, /Entity 40/)
    if (view === 'table') assert.equal((html.match(/data-row-key=/g) ?? []).length, 20)
    else assert.equal((html.match(/class="type-card/g) ?? []).length, 20)
  }
  await nextTick()
})
