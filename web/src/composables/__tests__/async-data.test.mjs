import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'

import { createRenderer, ref } from 'vue'
import { createI18n } from 'vue-i18n'

import { compile, deferred, settle } from '../../testing/view-harness.mjs'

// This fixture exercises composable lifecycle and i18n, not browser rendering.
const renderer = createRenderer({
  createElement: () => ({}),
  createText: () => ({}),
  createComment: () => ({}),
  setText() {},
  setElementText() {},
  parentNode: () => null,
  nextSibling: () => null,
  insert() {},
  remove() {},
  patchProp() {},
})

async function request(t, load) {
  const built = await compile('composables/useAsyncData.ts')
  const messages = Object.fromEntries(
    await Promise.all(
      ['en-US', 'zh-CN'].map(async (locale) => [
        locale,
        JSON.parse(
          await readFile(new URL(`../../locales/${locale}.json`, import.meta.url), 'utf8'),
        ),
      ]),
    ),
  )
  const i18n = createI18n({ legacy: false, locale: 'en-US', messages })
  let state
  const app = renderer
    .createApp({
      setup() {
        state = built.mod.useAsyncData(load)
        return () => null
      },
    })
    .use(i18n)
  app.mount({})
  let stopped = false
  const stop = () => {
    if (stopped) return
    stopped = true
    app.unmount()
    built.cleanup()
  }
  t.after(stop)
  return { state, i18n, stop }
}

test('reads distinguish loading, success, empty and failed responses and reload clears old state', async (t) => {
  const reads = []
  const { state } = await request(t, () => {
    const read = deferred()
    reads.push(read)
    return read.promise
  })
  assert.equal(state.loading.value, true)
  assert.equal(state.data.value, null)
  assert.equal(state.cause.value, null)
  reads[0].resolve({ id: 1 })
  await settle()
  assert.deepEqual(state.data.value, { id: 1 })
  assert.equal(state.loading.value, false)

  state.reload()
  await settle()
  assert.equal(state.data.value, null)
  assert.equal(state.loading.value, true)
  reads[1].resolve(null)
  await settle()
  assert.equal(state.data.value, null)
  assert.equal(state.error.value, '')
  assert.equal(state.loading.value, false)

  state.reload()
  await settle()
  reads[2].reject({ code: 'KG.RESOURCE_NOT_FOUND', params: { id: 42 } })
  await settle()
  assert.equal(state.loading.value, false)
  assert.match(state.error.value, /42/)
  state.reload()
  await settle()
  assert.equal(state.cause.value, null)
  assert.equal(state.error.value, '')
  reads[3].resolve({ id: 2 })
  await settle()
  assert.deepEqual(state.data.value, { id: 2 })
})

test('structured errors retain params and translate through the same code in both languages', async (t) => {
  const failure = {
    code: 'KG.REVISION_CONFLICT',
    params: { resource: 'type:Employee', expected: 7, actual: 9, reason: 'changed' },
    message: 'Never display this backend message',
  }
  const { state, i18n } = await request(t, async () => {
    throw failure
  })
  await settle()
  assert.deepEqual(state.cause.value, { code: failure.code, params: failure.params })
  assert.equal(state.error.value, i18n.global.t('errors.KG.REVISION_CONFLICT', failure.params))
  assert.match(state.error.value, /type:Employee.*7.*9/)
  assert.ok(!state.error.value.includes(failure.message))
  const english = state.error.value
  i18n.global.locale.value = 'zh-CN'
  await settle()
  assert.equal(state.error.value, i18n.global.t('errors.KG.REVISION_CONFLICT', failure.params))
  assert.notEqual(state.error.value, english)
})

test('unknown codes remain visible and failures without a code use the common network fallback', async (t) => {
  let failure = { code: 'KG.FUTURE_CODE', params: null }
  const { state, i18n } = await request(t, async () => {
    throw failure
  })
  await settle()
  assert.deepEqual(state.cause.value, { code: 'KG.FUTURE_CODE', params: {} })
  assert.equal(state.error.value, i18n.global.t('errors.unknown', { code: 'KG.FUTURE_CODE' }))
  for (failure of [null, undefined, new Error('network details'), { code: 500, params: [] }]) {
    state.reload()
    await settle()
    assert.deepEqual(state.cause.value, { code: '', params: {} })
    assert.equal(state.error.value, i18n.global.t('errors.network'))
    assert.equal(state.loading.value, false)
  }
})

test('not-found errors without an id retain their details and use a complete generic message', async (t) => {
  const params = ref({ iri: 'https://example.org/missing' })
  const { state, i18n } = await request(t, async () => {
    throw { code: 'KG.RESOURCE_NOT_FOUND', params: params.value }
  })
  for (const value of [{ iri: 'https://example.org/missing' }, { run_id: 42 }, {}]) {
    params.value = value
    await settle()
    assert.deepEqual(state.cause.value.params, value)
    for (const locale of ['en-US', 'zh-CN']) {
      i18n.global.locale.value = locale
      await settle()
      assert.equal(state.error.value, i18n.global.t('common.resourceNotFound'))
      assert.ok(!state.error.value.includes('{id}'))
    }
  }
  params.value = { id: 0 }
  await settle()
  assert.equal(state.error.value, i18n.global.t('errors.KG.RESOURCE_NOT_FOUND', { id: 0 }))
})

test('sync loader failures are handled without losing reactive query tracking', async (t) => {
  const id = ref(1)
  const { state } = await request(t, () => {
    if (id.value === 1) throw { code: 'KG.RESOURCE_NOT_FOUND', params: { id: 1 } }
    return Promise.resolve({ id: id.value })
  })
  await settle()
  assert.equal(state.cause.value.code, 'KG.RESOURCE_NOT_FOUND')
  assert.equal(state.loading.value, false)
  id.value = 2
  await settle()
  assert.deepEqual(state.data.value, { id: 2 })
  assert.equal(state.cause.value, null)
})

test('late success, failure and finally from old queries cannot alter the active read', async (t) => {
  const id = ref('A')
  const reads = []
  const { state } = await request(t, (signal) => {
    const read = { ...deferred(), id: id.value, signal }
    reads.push(read)
    return read.promise
  })
  id.value = 'B'
  await settle()
  assert.equal(reads[0].signal.aborted, true)
  reads[0].resolve({ id: 'A' })
  await settle()
  assert.equal(state.loading.value, true)
  assert.equal(state.data.value, null)
  assert.equal(state.error.value, '')

  id.value = 'C'
  await settle()
  assert.equal(reads[1].signal.aborted, true)
  reads[1].reject({ code: 'KG.REVISION_CONFLICT', params: { resource: 'B' } })
  await settle()
  assert.equal(state.loading.value, true)
  assert.equal(state.cause.value, null)
  reads[2].resolve({ id: 'C' })
  await settle()
  assert.deepEqual(state.data.value, { id: 'C' })
  assert.equal(state.loading.value, false)
})

test('unmount aborts the pending read and ignores its later failure', async (t) => {
  const response = deferred()
  let signal
  const { state, stop } = await request(t, (value) => {
    signal = value
    return response.promise
  })
  stop()
  assert.equal(signal.aborted, true)
  response.reject({ code: 'KG.RESOURCE_NOT_FOUND', params: { id: 1 } })
  await settle()
  assert.equal(state.cause.value, null)
  assert.equal(state.error.value, '')
  assert.equal(state.data.value, null)
})
