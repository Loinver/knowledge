import assert from 'node:assert/strict'
import { test } from 'node:test'

import { mount } from '../../testing/view-harness.mjs'

test('a real correlated error enables sanitized copy and releases its subscriptions on unmount', async (t) => {
  let listener
  let removed = 0
  let copied
  const original = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: {
      clipboard: {
        writeText: async (value) => {
          copied = value
        },
      },
    },
  })
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'navigator', original)
    else delete globalThis.navigator
  })
  const ctx = await mount(
    'components/ApiErrorDiagnostics.vue',
    {
      '@/api/client': {
        subscribeApiFailures: (callback) => {
          listener = callback
          return () => {
            removed++
          }
        },
      },
      '@/api/tokens': {
        getSessionGeneration: () => 'fixture',
        hasSession: () => true,
        subscribeTokens: () => () => {
          removed++
        },
      },
    },
    'latest,copy',
  )
  t.after(ctx.stop)
  assert.equal(ctx.vm.latest, null)
  listener({
    correlationId: '0123456789abcdef0123456789abcdef',
    code: 'KG.REVISION_CONFLICT',
    timestamp: '2026-12-03T00:00:00Z',
    method: 'POST',
    objectType: 'ENTITY_TYPE',
    objectId: '12',
    params: { api_key: 'synthetic-secret' },
  })
  await ctx.vm.copy()
  const parsed = JSON.parse(copied)
  assert.equal(parsed.correlationId, ctx.vm.latest.correlationId)
  assert.equal(parsed.objectId, '12')
  assert.doesNotMatch(copied, /synthetic|params|api_key/)
  ctx.stop()
  assert.equal(removed, 2)
})
