import assert from 'node:assert/strict'
import { test } from 'node:test'

import { createMemoryHistory, createRouter } from 'vue-router'

import { deferred, mount } from '../../../testing/view-harness.mjs'
import { recoveryTarget } from '../recoveryTarget.ts'

const tokenFixture = {
  BROWSER_SESSION_ENABLED: false,
  getSessionGeneration: () => 'fixture',
  getAccessToken: () => 'fixture',
  hasSession: () => true,
  browserSessionSupportError: () => '',
  getBrowserSessionState: () => null,
  subscribeTokens: () => () => {},
  invalidateTokens: () => {},
  clearTokens: () => {},
  storeTokens: () => true,
}

test('recovery rejects external, malformed and error-loop destinations and preserves an internal query', () => {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/system/users', name: 'system-users', component: {} },
      { path: '/knowledge-bases/:id/search', name: 'knowledge-base-search', component: {} },
      { path: '/forbidden', name: 'forbidden', component: {} },
      { path: '/:pathMatch(.*)*', name: 'not-found', component: {} },
    ],
  })
  assert.equal(recoveryTarget(router, '/system/users?page=2#roles'), '/system/users?page=2#roles')
  assert.equal(
    recoveryTarget(router, '/knowledge-bases/1/search?q=hello%20world'),
    '/knowledge-bases/1/search?q=hello%20world',
  )
  assert.equal(
    recoveryTarget(router, '/knowledge-bases/1/search?q=https%3A%2F%2Fexample.org%2Fa%20b#hit'),
    '/knowledge-bases/1/search?q=https%3A%2F%2Fexample.org%2Fa%20b#hit',
  )
  for (const target of [
    'https://example.org',
    '//example.org',
    '/%2fexample.org',
    '/\\example.org',
    '/forbidden',
    '/missing',
    '/%00',
    '/%ZZ',
  ])
    assert.equal(recoveryTarget(router, target), null)
})

test('403 refresh differentiates transient failure from unchanged role', async (t) => {
  let fail = true
  const ctx = await mount(
    'views/errors/ForbiddenPage.vue',
    {
      '@/api/auth': {
        authApi: {
          me: async () => {
            if (fail) throw { code: 'KG.SOURCE_UNREACHABLE', status: 503 }
            return { id: 1, role: 'VIEWER' }
          },
        },
      },
      '@/api/tokens': tokenFixture,
    },
    'refreshPermissions,feedback,failed,auth',
  )
  t.after(ctx.stop)
  await ctx.vm.refreshPermissions()
  assert.equal(ctx.vm.failed, true)
  const failure = ctx.vm.feedback
  assert.ok(failure)
  fail = false
  await ctx.vm.refreshPermissions()
  assert.equal(ctx.vm.failed, false)
  assert.ok(ctx.vm.feedback)
  assert.notEqual(ctx.vm.feedback, failure)
})

test('identity recovery ignores an obsolete page completion', async (t) => {
  const pending = deferred()
  const ctx = await mount(
    'views/errors/IdentityUnavailablePage.vue',
    {
      '@/api/auth': { authApi: { me: async () => pending.promise } },
      '@/api/tokens': tokenFixture,
    },
    'retry',
    '/original',
  )
  t.after(ctx.stop)
  await ctx.router.push('/original')
  assert.equal(ctx.router.currentRoute.value.fullPath, '/original')
  let replacements = 0
  const replace = ctx.router.replace.bind(ctx.router)
  ctx.router.replace = (...args) => {
    replacements++
    return replace(...args)
  }
  const operation = ctx.vm.retry()
  ctx.stop()
  const unmountedPath = ctx.router.currentRoute.value.fullPath
  pending.resolve({ id: 1, role: 'ADMIN' })
  await operation
  assert.equal(replacements, 0)
  assert.equal(ctx.router.currentRoute.value.fullPath, unmountedPath)
})
