import assert from 'node:assert/strict'
import { test } from 'node:test'

import { compile } from '../../testing/view-harness.mjs'

test('test_template_list_accepts_capacity_and_preserves_the_legacy_default_and_signal', async (t) => {
  const calls = []
  const result = { items: [{ id: 1 }], total: 61 }
  const built = await compile('api/templates.ts', {
    '@/api/client': {
      http: {
        get: async (url, options) => {
          calls.push({ url, ...options })
          return { data: result }
        },
      },
    },
  })
  t.after(built.cleanup)
  const signal = new AbortController().signal
  for (const [params, size] of [
    [{ page: 2, q: 'alpha', builtin: false }, 20],
    [{ page: 3, q: 'beta', page_size: 50, builtin: true }, 50],
    [{ page: 1, q: '', page_size: 10 }, 10],
    [{ page: 1, q: '', page_size: undefined }, 20],
  ]) {
    assert.equal(await built.mod.templatesApi.list(params, signal), result)
    assert.equal(calls.at(-1).url, '/governance/templates')
    assert.equal(calls.at(-1).signal, signal)
    assert.deepEqual(calls.at(-1).params, { ...params, page_size: size })
  }
})

test('test_template_list_preserves_request_failure', async (t) => {
  const failure = new Error('fixture request failed')
  const built = await compile('api/templates.ts', {
    '@/api/client': {
      http: {
        get: async () => {
          throw failure
        },
      },
    },
  })
  t.after(built.cleanup)
  await assert.rejects(built.mod.templatesApi.list({ page: 1, q: '', page_size: 50 }), failure)
})
