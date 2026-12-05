import assert from 'node:assert/strict'
import { test } from 'node:test'

import { deferred, mount, settle } from '../../../../testing/view-harness.mjs'

const configs = [
  {
    name: 'users',
    entry: 'views/system/users/UsersPage.vue',
    path: '/system/users',
    module: '@/api/auth',
    api: 'authApi',
    method: 'users',
    key: 'system-users',
    draft: 'query',
    committed: 'keyword',
    expose: 'query,keyword,roleFilter,statusFilter',
    filter: { role: 'VIEWER', status: 'DISABLED' },
  },
  {
    name: 'account audit',
    entry: 'views/system/audit-logs/AuditLogsPage.vue',
    path: '/system/audit-logs',
    module: '@/api/auth',
    api: 'authApi',
    method: 'auditLogs',
    key: 'account-audit',
    draft: 'query',
    committed: 'keyword',
    expose: 'query,keyword,actionFilter',
    filter: { action: 'LOGIN' },
  },
  {
    name: 'AI configs',
    entry: 'views/system/ai-models/AiModelsPage.vue',
    path: '/system/ai-models',
    module: '@/api/ai-models',
    api: 'aiModelsApi',
    method: 'page',
    key: 'ai-model-configs',
    draft: 'search',
    committed: 'query',
    expose: 'search,query,capabilityFilter,enabledFilter,sort',
    filter: { capability: 'CHAT', enabled: 'false', sort: '-name' },
  },
]

async function setup(t, config, query, seed = '') {
  const requests = []
  const read = (params, signal) => {
    const request = { ...deferred(), params: { ...params }, signal }
    requests.push(request)
    return request.promise
  }
  const ctx = await mount(
    config.entry,
    {
      '@/api/auth': { authApi: {} },
      [config.module]: { [config.api]: { [config.method]: read, defaults: async () => [] } },
    },
    `page,pageSize,items,total,loading,error,load,${config.expose}`,
    { path: config.path, query },
    (source) =>
      source.replace(
        '<script setup lang="ts">',
        `<script setup lang="ts">\nimport { useUiStore } from '@/stores/ui'\n${seed}`,
      ),
    'ADMIN',
  )
  t.after(ctx.stop)
  return { ...ctx, requests, last: () => requests.at(-1) }
}

for (const config of configs) {
  test(`${config.name}: test_capacity_resets_page_preserves_filters_and_drafts_and_expires_old_request`, async (t) => {
    const ctx = await setup(t, config, {
      page: '3',
      page_size: '50',
      q: 'alpha',
      keep: 'yes',
      ...config.filter,
    })
    assert.equal(ctx.requests.length, 1)
    assert.equal(ctx.last().params.page, 3)
    assert.equal(ctx.last().params.page_size, 50)
    const stale = ctx.last()
    ctx.vm[config.draft] = 'unsubmitted draft'
    ctx.vm.pageSize = 10
    await settle()
    assert.equal(ctx.requests.length, 2)
    assert.equal(ctx.last().params.page, 1)
    assert.equal(ctx.last().params.page_size, 10)
    assert.equal(ctx.last().params.q, 'alpha')
    for (const [key, value] of Object.entries(config.filter))
      assert.equal(String(ctx.last().params[key]), value)
    assert.equal(ctx.router.currentRoute.value.query.keep, 'yes')
    assert.equal(ctx.router.currentRoute.value.query.page, undefined)
    assert.equal(ctx.router.currentRoute.value.query.page_size, '10')
    assert.equal(ctx.vm[config.draft], 'unsubmitted draft')
    stale.resolve({ items: [{ id: 'obsolete' }], total: 0 })
    await settle()
    assert.deepEqual(ctx.vm.items, [])
    assert.equal(ctx.vm.loading, true)
    ctx.last().resolve({ items: [{ id: 'current' }], total: 101 })
    await settle()
    assert.equal(ctx.vm.items[0].id, 'current')
    assert.equal(ctx.vm.loading, false)
    assert.equal(ctx.vm.error, '')
  })

  test(`${config.name}: test_same_instance_url_restore_is_atomic_and_remote_total_clamps_after_success`, async (t) => {
    const ctx = await setup(t, config, { page: '2', page_size: '20', q: 'alpha' })
    const old = ctx.last()
    await ctx.router.push({
      path: config.path,
      query: { page: '8', page_size: '50', q: 'beta', keep: 'yes', ...config.filter },
    })
    await settle()
    assert.equal(ctx.requests.length, 2)
    assert.equal(ctx.last().params.page, 8)
    assert.equal(ctx.last().params.page_size, 50)
    assert.equal(ctx.vm[config.draft], 'beta')
    old.reject({ code: 'KG.INTERNAL_ERROR' })
    await settle()
    assert.equal(ctx.vm.loading, true)
    assert.equal(ctx.vm.error, '')
    ctx.last().resolve({ items: [], total: 51 })
    await settle()
    assert.equal(ctx.vm.page, 2)
    assert.equal(ctx.last().params.page, 2)
    assert.equal(ctx.last().params.page_size, 50)
    assert.equal(ctx.requests.length, 3)
    ctx.last().resolve({ items: [{ id: 'last-page' }], total: 51 })
    await settle()
    assert.equal(ctx.router.currentRoute.value.query.page, '2')
    assert.equal(ctx.router.currentRoute.value.query.keep, 'yes')
    assert.equal(ctx.vm.total, 51)
    assert.equal(ctx.vm.loading, false)
  })

  test(`${config.name}: test_legal_url_beats_list_preference_and_invalid_url_uses_preference`, async (t) => {
    const seed = `useUiStore().defaultPageSize = 100\nuseUiStore().setListPageSize('${config.key}', 10)\n`
    const legal = await setup(t, config, { page_size: '50' }, seed)
    assert.equal(legal.last().params.page_size, 50)
    for (const page_size of ['37', ['20', '50'], 'Infinity', '20.5']) {
      const invalid = await setup(t, config, { page_size }, seed)
      assert.equal(invalid.last().params.page_size, 10)
    }
    const personal = await setup(t, config, {}, 'useUiStore().defaultPageSize = 100\n')
    assert.equal(personal.last().params.page_size, 100)
  })
}
