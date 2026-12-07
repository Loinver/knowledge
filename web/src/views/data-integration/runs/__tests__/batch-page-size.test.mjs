import assert from 'node:assert/strict'
import { test } from 'node:test'

import { deferred, mount, settle } from '../../../../testing/view-harness.mjs'

async function setup(t, read, start = '/extraction/runs') {
  const ctx = await mount(
    'views/data-integration/runs/ExtractionRunsPage.vue',
    {
      '@/api/extraction': {
        extractionApi: {
          list: read,
          exportRun: async () => {
            throw { code: 'KG.RESOURCE_NOT_FOUND', params: { id: 7 } }
          },
        },
      },
    },
    'page,pageSize,data,loading,error,hasNext,emptyTail,reload,statusFilter,filteredRuns,download,downloadError',
    start,
  )
  t.after(ctx.stop)
  return ctx
}

for (const count of [20, 40]) {
  test(`test_exact_${count}_runs_restore_the_last_batch_without_request_loop`, async (t) => {
    const rows = Array.from({ length: count }, (_, id) => ({
      id: id + 1,
      status: 'SUCCESS',
      finished_at: '2026-12-05T00:00:00Z',
    }))
    const calls = []
    const ctx = await setup(t, async (page, _signal, size) => {
      calls.push({ page, size })
      return rows.slice((page - 1) * size, page * size)
    })
    for (let page = 2; page <= count / 20 + 1; page++) {
      assert.equal(ctx.vm.hasNext, true)
      ctx.vm.page = page
      await settle()
    }
    assert.equal(ctx.vm.page, count / 20)
    assert.equal(ctx.vm.data.length, 20)
    assert.equal(ctx.vm.data.at(-1).id, count)
    assert.equal(ctx.vm.emptyTail, true)
    assert.equal(ctx.vm.hasNext, false)
    assert.equal(ctx.vm.loading, false)
    await settle()
    assert.equal(calls.length, count / 20 + 1)
    assert.equal(ctx.router.currentRoute.value.query.page, count === 20 ? undefined : '2')
    ctx.vm.statusFilter = 'FAILED'
    await settle()
    assert.deepEqual(ctx.vm.filteredRuns, [])
    assert.equal(calls.length, count / 20 + 1, 'filters only operate on the loaded batch')
    ctx.vm.reload()
    await settle()
    assert.equal(ctx.vm.emptyTail, false)
    assert.equal(ctx.vm.hasNext, true, 'an explicit refresh may probe again')
  })
}

test('test_failed_tail_is_retryable_and_late_capacity_results_cannot_replace_the_current_batch', async (t) => {
  const calls = []
  const ctx = await setup(
    t,
    (page, signal, size) => {
      const request = { ...deferred(), page, signal, size }
      calls.push(request)
      return request.promise
    },
    '/extraction/runs?page=2&page_size=50&status=FAILED&run=7&keep=yes',
  )
  assert.equal(calls[0].size, 50)
  calls[0].resolve(Array.from({ length: 50 }, (_, id) => ({ id })))
  await settle()
  ctx.vm.page = 3
  await settle()
  calls[1].reject({ code: 'KG.SOURCE_UNREACHABLE' })
  await settle()
  assert.equal(ctx.vm.page, 3)
  assert.ok(ctx.vm.error)
  assert.equal(ctx.vm.loading, false)
  ctx.vm.reload()
  await settle()
  calls[2].resolve([])
  await settle()
  assert.equal(ctx.vm.page, 2)
  assert.equal(ctx.vm.emptyTail, true)
  ctx.vm.page = 3
  await settle()
  const stale = calls.at(-1)
  ctx.vm.pageSize = 10
  await settle()
  assert.equal(stale.signal.aborted, true)
  assert.equal(ctx.vm.page, 1)
  assert.equal(calls.at(-1).size, 10)
  assert.equal(ctx.router.currentRoute.value.query.status, 'FAILED')
  assert.equal(ctx.router.currentRoute.value.query.keep, 'yes')
  stale.resolve([{ id: 999 }])
  await settle()
  assert.equal(ctx.vm.data, null)
  assert.equal(ctx.vm.loading, true)
  calls.at(-1).resolve([{ id: 1, status: 'FAILED', finished_at: '2026-12-05T00:00:00Z' }])
  await settle()
  assert.equal(ctx.vm.data[0].id, 1)
  await ctx.vm.download(7)
  assert.match(ctx.vm.downloadError, /7/)
  assert.doesNotMatch(ctx.vm.downloadError, /^KG\./)
})

test('test_url_restores_size_and_page_atomically_and_an_empty_direct_page_has_manual_backtrack', async (t) => {
  const calls = []
  const ctx = await setup(t, async (page, _signal, size) => {
    calls.push({ page, size })
    return []
  })
  await ctx.router.push('/extraction/runs?page=8&page_size=100&status=PARTIAL')
  await settle()
  assert.deepEqual(calls, [
    { page: 1, size: 20 },
    { page: 8, size: 100 },
  ])
  assert.equal(ctx.vm.page, 8)
  assert.equal(ctx.vm.hasNext, false)
  ctx.vm.page--
  await settle()
  assert.equal(ctx.vm.page, 7)
  assert.equal(calls.length, 3)
})
