import assert from 'node:assert/strict'
import { test } from 'node:test'

import { nextTick } from 'vue'

import {
  click,
  find,
  mount,
  text,
} from '../../../ontology/designer/__tests__/component-renderer.mjs'
import { load } from '../../../ontology/designer/__tests__/designer-render-harness.mjs'

test('test_mapping_source_props_and_capture_event_keep_writes_in_the_parent', async (t) => {
  // This existing client harness substitutes UiSelect. It does not test the real combobox.
  const { default: Component } = await load(
    'views/data-integration/mapping/components/MappingSourcePanel.vue',
    '',
    false,
  )
  const events = []
  const ctx = await mount(t, Component, {
    datasourceId: 1,
    datasourceOptions: [{ label: 'Example · SQLITE', value: 1 }],
    metadataRevision: null,
    hasCatalog: false,
    tableCount: 0,
    columnCount: 0,
    loading: false,
    working: false,
    canWrite: true,
    onCapture: () => events.push(['capture']),
    onSelect: (id) => events.push(['select', id]),
  })
  const capture = () => find(ctx.tree, (target) => target.type === 'button')[0]
  assert.ok(text(ctx.tree).includes(ctx.i18n.global.t('dataAccess.mapping.captureRequired')))
  await click(capture())
  find(ctx.tree, (target) => target.type === 'select')[0].props.onChange({ target: { value: 2 } })
  await nextTick()
  assert.deepEqual(events, [['capture'], ['select', 2]])
  assert.equal(ctx.props.datasourceId, 1, 'selection changes are emitted to the parent')
  await ctx.update({ working: true })
  assert.equal(capture().props.disabled, true)
  assert.equal(capture().props['aria-busy'], true)
  assert.equal(find(ctx.tree, (target) => target.type === 'select')[0].props.disabled, true)
  await ctx.update({ working: false, canWrite: false })
  assert.equal(capture().props.disabled, true)
  await ctx.update({
    canWrite: true,
    metadataRevision: 4,
    hasCatalog: true,
    tableCount: 2,
    columnCount: 7,
  })
  for (const locale of ['en-US', 'zh-CN']) {
    ctx.i18n.global.locale.value = locale
    await nextTick()
    for (const [key, params] of [
      ['dataAccess.mapping.snapshotRevision', { revision: 4 }],
      ['dataAccess.mapping.catalogTables', { count: 2 }],
      ['dataAccess.mapping.catalogColumns', { count: 7 }],
    ])
      assert.ok(text(ctx.tree).includes(ctx.i18n.global.t(key, params)))
  }
})
