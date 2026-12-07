import assert from 'node:assert/strict'
import { test } from 'node:test'

import { createPinia, setActivePinia } from 'pinia'
import { effectScope, nextTick } from 'vue'

import { compile } from '../../testing/view-harness.mjs'

test('list size precedence, safe values, persistence and specialized ranges', async (t) => {
  const previous = globalThis.localStorage
  const stored = new Map([
    ['kg-default-page-size', '50'],
    ['kg-list-page-sizes', JSON.stringify({ entities: 20, corrupt: 900, __bad: 10 })],
  ])
  globalThis.localStorage = {
    getItem: (key) => stored.get(key) ?? null,
    setItem: (key, value) => stored.set(key, value),
  }
  const built = await compile(
    'composables/useListPageSize.ts',
    {},
    '',
    (source) => `${source}\nexport { useUiStore }\n`,
  )
  const scope = effectScope()
  setActivePinia(createPinia())
  t.after(() => {
    scope.stop()
    built.cleanup()
    if (previous === undefined) delete globalThis.localStorage
    else globalThis.localStorage = previous
  })
  const { useListPageSize, useUiStore } = built.mod
  const cases = scope.run(() => ({
    url: useListPageSize('entities', () => '100'),
    saved: useListPageSize('entities'),
    personal: useListPageSize('new-list'),
    graph: useListPageSize('graph', () => '20', {
      sizes: [25, 50, 100, 200],
      defaultSize: 50,
      useDefaultPreference: false,
    }),
  }))
  assert.equal(cases.url.pageSize.value, 100)
  assert.equal(cases.saved.pageSize.value, 20)
  assert.equal(cases.personal.pageSize.value, 50)
  assert.equal(cases.graph.pageSize.value, 50)
  for (const value of [0, -1, 1.5, Infinity, 'Infinity', '900', ['100'], {}, null])
    assert.equal(cases.url.resolvePageSize(value), 20)
  cases.url.pageSize.value = 10
  await nextTick()
  assert.equal(JSON.parse(stored.get('kg-list-page-sizes')).entities, 10)
  assert.equal(cases.url.resolvePageSize(undefined), 10)
  const ui = scope.run(() => useUiStore())
  assert.equal(ui.listPageSizes.corrupt, undefined)
  assert.equal(ui.listPageSizes.__bad, undefined)
  ui.defaultPageSize = 100
  await nextTick()
  assert.equal(stored.get('kg-default-page-size'), '100')
})

test('blocked storage leaves display preferences usable in memory', async (t) => {
  const previous = globalThis.localStorage
  globalThis.localStorage = {
    getItem() {
      throw new Error('blocked')
    },
    setItem() {
      throw new Error('blocked')
    },
  }
  const built = await compile('composables/useListPageSize.ts')
  setActivePinia(createPinia())
  const scope = effectScope()
  t.after(() => {
    scope.stop()
    built.cleanup()
    if (previous === undefined) delete globalThis.localStorage
    else globalThis.localStorage = previous
  })
  const preference = scope.run(() => built.mod.useListPageSize('entities'))
  assert.equal(preference.pageSize.value, 20)
  preference.pageSize.value = 50
  await nextTick()
  assert.equal(preference.resolvePageSize(undefined), 50)
})
