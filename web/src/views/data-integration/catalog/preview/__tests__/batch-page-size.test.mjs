import assert from 'node:assert/strict'
import { test } from 'node:test'

import { deferred, mount, render, settle } from '../../__tests__/catalog-harness.mjs'

const source = { id: 1, name: 'Example source', kind: 'sqlite', status: 'CONNECTED' }
const snapshot = {
  id: 1,
  datasource_id: 1,
  revision: 1,
  captured_at: '2026-12-05T00:00:00Z',
  catalog: {
    schemas: [
      {
        schema: 'main',
        tables: [{ name: 'items', type: 'table', columns: [{ name: 'value', type: 'INTEGER' }] }],
      },
    ],
  },
}
const preview = (rows) => ({
  datasource_id: 1,
  schema: 'main',
  table: 'items',
  columns: [{ name: 'value', type: 'INTEGER' }],
  rows,
  total_returned: rows.length,
  truncated: rows.length === 20,
})
async function setup(t, read, start = '/preview?datasourceId=1&schema=main&table=items') {
  const ctx = await mount(
    'preview/SamplePreviewPage.vue',
    {
      datasourcesApi: { list: async () => [source], preview: read },
      metadataApi: { latest: async () => snapshot },
    },
    'limit,offset,result,emptyTail,previewError,previewErrorMessage,previewLoading,runPreview,resolvePageSize',
    start,
  )
  t.after(ctx.stop)
  return ctx
}

for (const count of [20, 40]) {
  test(`test_exact_${count}_samples_restore_the_previous_window_without_a_false_total`, async (t) => {
    const rows = Array.from({ length: count }, (_, value) => ({ value }))
    const calls = []
    const ctx = await setup(t, async (payload) => {
      calls.push({ ...payload })
      return preview(rows.slice(payload.offset, payload.offset + payload.limit))
    })
    await ctx.vm.runPreview()
    for (let offset = 20; offset <= count; offset += 20) await ctx.vm.runPreview(offset)
    await settle()
    assert.equal(ctx.vm.offset, count - 20)
    assert.equal(ctx.vm.result.rows.length, 20)
    assert.equal(ctx.vm.result.rows.at(-1).value, count - 1)
    assert.equal(ctx.vm.emptyTail, true)
    assert.equal(ctx.vm.previewError, '')
    assert.equal(ctx.vm.previewLoading, false)
    assert.equal(calls.length, count / 20 + 1)
    assert.ok(calls.every((payload) => !('total' in payload)))
    assert.ok(!('total' in ctx.vm.result))
    await settle()
    assert.equal(calls.length, count / 20 + 1)
    assert.equal(ctx.router.currentRoute.value.query.offset, count === 20 ? undefined : '20')
  })
}

test('test_failed_tail_retry_restores_cached_samples_and_errors_keep_interpolation_params', async (t) => {
  const requests = []
  const ctx = await setup(t, (payload, signal) => {
    const request = { ...deferred(), payload, signal }
    requests.push(request)
    return request.promise
  })
  const first = ctx.vm.runPreview()
  requests[0].resolve(preview(Array.from({ length: 20 }, (_, value) => ({ value }))))
  await first
  const tail = ctx.vm.runPreview(20)
  requests[1].reject({ code: 'KG.RESOURCE_NOT_FOUND', params: { id: 7, reason: 'table_missing' } })
  await tail
  assert.equal(ctx.vm.offset, 20)
  assert.equal(ctx.vm.result, null)
  assert.match(ctx.vm.previewError, /7/)
  assert.doesNotMatch(ctx.vm.previewError, /^KG\./)
  const retry = ctx.vm.runPreview(ctx.vm.offset)
  requests[2].resolve(preview([]))
  await retry
  await settle()
  assert.equal(ctx.vm.offset, 0)
  assert.equal(ctx.vm.emptyTail, true)
  assert.equal(ctx.vm.result.rows.length, 20)
  assert.equal(requests.length, 3)
})

test('test_sample_capacity_keeps_its_candidates_and_ignores_the_personal_default', async (t) => {
  const calls = []
  const ctx = await setup(
    t,
    async (payload) => {
      calls.push(payload)
      return preview([])
    },
    '/preview?datasourceId=1&schema=main&table=items&page_size=50&keep=yes',
  )
  assert.equal(ctx.vm.limit, 50)
  await ctx.vm.runPreview()
  assert.equal(calls.at(-1).limit, 50)
  ctx.vm.limit = 100
  await settle()
  assert.equal(ctx.vm.offset, 0)
  assert.equal(ctx.vm.result, null)
  assert.equal(ctx.router.currentRoute.value.query.page_size, '100')
  assert.equal(ctx.router.currentRoute.value.query.keep, 'yes')
  ctx.pinia.state.value.ui.defaultPageSize = 100
  ctx.pinia.state.value.ui.listPageSizes['sample-preview'] = 37
  assert.equal(ctx.vm.resolvePageSize(undefined), 20)
  assert.equal(ctx.vm.resolvePageSize(['20', '50']), 20)
  assert.equal(ctx.vm.resolvePageSize('10'), 20)
})

test('test_offset_10000_is_allowed_but_the_next_window_is_not_requested', async (t) => {
  const calls = []
  const ctx = await setup(t, async (payload) => {
    calls.push(payload)
    return preview(Array.from({ length: 20 }, (_, value) => ({ value })))
  })
  await ctx.vm.runPreview(10000)
  await settle()
  await ctx.vm.runPreview(10020)
  assert.equal(calls.length, 1)
  assert.equal(calls[0].offset, 10000)
  assert.equal(ctx.vm.offset, 10000)
  const { html, t: translate } = await render(
    'preview/SamplePreviewPage.vue',
    `result.value = ${JSON.stringify(preview([{ value: 1 }]))}; result.value.truncated = true; offset.value = 10000;`,
    '/preview',
  )
  const button = [...html.matchAll(/<button\b[^>]*>[\s\S]*?<\/button>/g)].find(([value]) =>
    value.includes(translate('dataAccess.preview.next')),
  )?.[0]
  assert.ok(button)
  assert.match(button, /disabled/)
})
