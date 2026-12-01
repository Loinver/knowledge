import assert from 'node:assert/strict'
import { test } from 'node:test'

import { AxiosError } from 'axios'

import { compile } from '../../testing/view-harness.mjs'

test('real extraction client unwraps page metadata and retains the legacy array method', async (t) => {
  const built = await compile('api/extraction.ts', {}, '', (source) => `${source}\nexport { http }`)
  t.after(built.cleanup)
  const calls = []
  const controller = new AbortController()
  const items = [{ id: 21 }]
  const page = { items, total: 21, page: 2, page_size: 20 }
  built.mod.http.defaults.adapter = async (config) => {
    calls.push(config.url)
    assert.deepEqual(config.params, { page: 2, page_size: 20 })
    assert.equal(config.signal, controller.signal)
    return {
      config,
      status: 200,
      statusText: 'OK',
      headers: {},
      data: {
        code: 'KG.OK',
        message: 'OK',
        data: config.url === '/extraction/tasks/page' ? page : items,
      },
    }
  }
  assert.deepEqual(await built.mod.extractionApi.tasksPage(2, controller.signal), page)
  assert.deepEqual(await built.mod.extractionApi.tasks(2, controller.signal), items)
  assert.deepEqual(calls, ['/extraction/tasks/page', '/extraction/tasks'])
})

test('paginated client preserves request errors and aborted reads', async (t) => {
  const built = await compile('api/extraction.ts', {}, '', (source) => `${source}\nexport { http }`)
  t.after(built.cleanup)
  let calls = 0
  built.mod.http.defaults.adapter = async (config) => {
    calls++
    throw new AxiosError(
      'Request failed',
      'ERR_BAD_REQUEST',
      config,
      {},
      {
        config,
        status: 422,
        statusText: 'Unprocessable Entity',
        headers: {},
        data: { code: 'KG.INVALID_REQUEST', message: 'Invalid request', data: null, params: {} },
      },
    )
  }
  await assert.rejects(built.mod.extractionApi.tasksPage(0), { code: 'KG.INVALID_REQUEST' })
  const controller = new AbortController()
  controller.abort()
  await assert.rejects(built.mod.extractionApi.tasksPage(1, controller.signal))
  assert.equal(calls, 1)
})
