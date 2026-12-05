import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'

import { deferred, mount, settle } from '../../../../testing/view-harness.mjs'
import { auditObjectTarget } from '../auditObjectTarget.ts'

test('audit opens only supported current-object destinations and preserves deleted history', () => {
  const row = {
    object_id: 12,
    object_type: 'ENTITY_TYPE',
    action: 'PUBLISH',
    result: 'OK',
    version_after: { current_revision: 3 },
  }
  assert.deepEqual(auditObjectTarget(row), { name: 'entity-detail', params: { id: 12 } })
  assert.deepEqual(auditObjectTarget({ ...row, object_type: 'RELATION_TYPE' }), {
    name: 'relation-detail',
    params: { id: 12 },
  })
  assert.deepEqual(auditObjectTarget({ ...row, object_type: 'MAPPING' }), {
    name: 'mapping-wizard',
    query: { mapping: '12' },
  })
  assert.equal(auditObjectTarget({ ...row, action: 'DELETE' }), null)
  assert.ok(auditObjectTarget({ ...row, action: 'DELETE', result: 'FAILED' }))
  assert.equal(auditObjectTarget({ ...row, object_id: null }), null)
  assert.equal(auditObjectTarget({ ...row, object_type: 'NAMESPACE' }), null)
  assert.equal(row.version_after.current_revision, 3)
})

const messages = JSON.parse(
  await readFile(new URL('../../../../locales/en-US.json', import.meta.url), 'utf8'),
)

const entry = 'views/system/audit-logs/components/AssetAuditLogs.vue'
const expose =
  'data,error,loading,page,pageSize,query,action,objectType,result,timeRange,search,reset,reload'

test('audit filters use server pagination, UTC ranges and reset to the first page', async (t) => {
  const calls = []
  const ctx = await mount(
    entry,
    {
      '@/api/asset-audit': {
        assetAuditApi: {
          page: async (query) => {
            calls.push(query)
            return { items: [{ id: query.page }], page: query.page, page_size: 20, total: 45 }
          },
        },
      },
    },
    expose,
  )
  t.after(ctx.stop)
  ctx.vm.page = 2
  await settle()
  assert.equal(calls.at(-1).page, 2)
  assert.equal(calls.at(-1).page_size, 20)
  ctx.vm.query = '  correlation-123  '
  ctx.vm.action = 'PUBLISH'
  ctx.vm.objectType = 'ONTOLOGY'
  ctx.vm.result = 'FAILED'
  ctx.vm.timeRange = [
    Date.parse('2026-11-01T08:00:00+08:00'),
    Date.parse('2026-11-02T08:00:00+08:00'),
  ]
  ctx.vm.search()
  await settle()
  assert.deepEqual(calls.at(-1), {
    q: 'correlation-123',
    action: 'PUBLISH',
    object_type: 'ONTOLOGY',
    result: 'FAILED',
    since: '2026-11-01T00:00:00.000Z',
    until: '2026-11-02T00:00:00.000Z',
    page: 1,
    page_size: 20,
  })
  ctx.vm.reset()
  await settle()
  assert.equal(calls.at(-1).q, undefined)
  assert.equal(calls.at(-1).since, undefined)
  assert.equal(calls.at(-1).object_type, undefined)
})

test('test_asset_capacity_uses_independent_url_parameters_and_clamps_after_remote_success', async (t) => {
  const requests = []
  const ctx = await mount(
    entry,
    {
      '@/api/asset-audit': {
        assetAuditApi: {
          page: (params, signal) => {
            const request = { ...deferred(), params, signal }
            requests.push(request)
            return request.promise
          },
        },
      },
    },
    expose,
    '/system/audit-logs?page=3&page_size=10&q=account&asset_page=2&asset_page_size=50&asset_q=asset&asset_action=PUBLISH&keep=yes',
  )
  t.after(ctx.stop)
  assert.equal(requests[0].params.page, 2)
  assert.equal(requests[0].params.page_size, 50)
  assert.equal(requests[0].params.q, 'asset')
  const old = requests[0]
  ctx.vm.query = 'unsubmitted draft'
  ctx.vm.pageSize = 20
  await settle()
  assert.equal(requests.at(-1).params.page, 1)
  assert.equal(requests.at(-1).params.page_size, 20)
  assert.equal(requests.at(-1).params.action, 'PUBLISH')
  assert.equal(ctx.vm.query, 'unsubmitted draft')
  assert.equal(ctx.router.currentRoute.value.query.page_size, '10')
  assert.equal(ctx.router.currentRoute.value.query.q, 'account')
  assert.equal(old.signal.aborted, true)
  old.resolve({ items: [{ id: 'old' }], total: 0 })
  await settle()
  assert.equal(ctx.vm.data, null)
  await ctx.router.push(
    '/system/audit-logs?asset_page=8&asset_page_size=100&asset_q=current&asset_result=FAILED&keep=yes',
  )
  await settle()
  assert.equal(requests.at(-1).params.page, 8)
  assert.equal(requests.at(-1).params.page_size, 100)
  assert.equal(requests.at(-1).params.result, 'FAILED')
  requests.at(-1).resolve({ items: [], total: 101 })
  await settle()
  assert.equal(ctx.vm.page, 2)
  assert.equal(requests.at(-1).params.page, 2)
  requests.at(-1).resolve({ items: [{ id: 'current' }], total: 101 })
  await settle()
  assert.equal(ctx.vm.data.items[0].id, 'current')
  assert.equal(ctx.vm.loading, false)
  assert.equal(ctx.router.currentRoute.value.query.asset_page, '2')
  assert.equal(ctx.router.currentRoute.value.query.keep, 'yes')
})

test('late audit responses cannot replace current filters or survive unmount', async (t) => {
  const pending = [deferred(), deferred(), deferred()]
  const signals = []
  const ctx = await mount(
    entry,
    {
      '@/api/asset-audit': {
        assetAuditApi: {
          page: (_query, signal) => {
            signals.push(signal)
            return pending[signals.length - 1].promise
          },
        },
      },
    },
    expose,
  )
  t.after(ctx.stop)
  ctx.vm.action = 'DELETE'
  ctx.vm.search()
  await settle()
  assert.equal(signals[0].aborted, true)
  pending[1].resolve({ items: [{ id: 2 }], total: 1, page: 1, page_size: 20 })
  await settle()
  pending[0].resolve({ items: [{ id: 1 }], total: 1, page: 1, page_size: 20 })
  await settle()
  assert.equal(ctx.vm.data.items[0].id, 2)
  ctx.vm.reload()
  await settle()
  ctx.stop()
  assert.equal(signals[2].aborted, true)
  pending[2].resolve({ items: [{ id: 3 }], total: 1, page: 1, page_size: 20 })
  await settle()
  assert.equal(ctx.vm.data, null)
})

test('failed audit reads clear previous records and allow an explicit retry', async (t) => {
  let count = 0
  const ctx = await mount(
    entry,
    {
      '@/api/asset-audit': {
        assetAuditApi: {
          page: async () => {
            count++
            if (count === 2) throw { code: 'AUTH.FORBIDDEN' }
            return { items: [{ id: count }], total: 1, page: 1, page_size: 20 }
          },
        },
      },
    },
    expose,
  )
  t.after(ctx.stop)
  assert.equal(ctx.vm.data.items[0].id, 1)
  ctx.vm.reload()
  await settle()
  assert.equal(ctx.vm.data, null)
  assert.equal(ctx.vm.error, messages.errors.AUTH.FORBIDDEN)
  assert.equal(ctx.vm.loading, false)
  ctx.vm.reload()
  await settle()
  assert.equal(ctx.vm.error, '')
  assert.equal(ctx.vm.data.items[0].id, 3)
})
