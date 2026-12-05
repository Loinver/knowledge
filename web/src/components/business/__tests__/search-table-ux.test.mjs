import assert from 'node:assert/strict'
import { before, test } from 'node:test'

import { h } from 'vue'

import { component, dispatch, find, mount, text } from './table-harness.mjs'

let SearchTable
before(async () => {
  SearchTable = await component('components/business/SearchTable.vue')
})
const columns = [{ key: 'name', title: 'Name' }]
const rows = [{ id: 1, name: 'Example' }]
const bodyRow = (tree) => find(tree, (node) => node.type === 'tr' && node.props['data-row-key'])[0]
const toolbar = (tree) => find(tree, (node) => node.props.class === 'table-toolbar')

test('test_search_table_internal_forwarder_does_not_create_fake_keyboard_actions', async (t) => {
  const clicked = []
  const ctx = await mount(SearchTable, { rows, columns, searchable: false })
  t.after(ctx.stop)
  let prevented = false
  assert.equal(bodyRow(ctx.tree).props.tabindex, undefined)
  await dispatch(bodyRow(ctx.tree), 'onKeydown', {
    key: ' ',
    preventDefault: () => {
      prevented = true
    },
  })
  assert.equal(prevented, false)
  await ctx.update({ rows: [...rows], onRowClick: (row) => clicked.push(row.id) })
  assert.equal(bodyRow(ctx.tree).props.tabindex, 0)
  await dispatch(bodyRow(ctx.tree), 'onKeydown', { key: 'Enter' })
  assert.deepEqual(clicked, [1])
  await ctx.update({ rows: [...rows], onRowClick: undefined })
  assert.equal(bodyRow(ctx.tree).props.tabindex, undefined)
  await ctx.update({ rowInteractive: true, onRowClick: (row) => clicked.push(row.id) })
  assert.equal(bodyRow(ctx.tree).props.tabindex, 0)
  await ctx.update({ disabled: true })
  assert.equal(bodyRow(ctx.tree).props.tabindex, undefined)
})

test('test_search_table_default_toolbar_omits_paginated_total_and_keeps_actions_labels_selection', async (t) => {
  const ctx = await mount(SearchTable, {
    rows,
    columns,
    searchable: false,
    mode: 'remote',
    total: 95,
  })
  t.after(ctx.stop)
  assert.equal(toolbar(ctx.tree).length, 0)
  assert.match(text(ctx.tree), /1–20 of 95/)
  await ctx.update({ label: 'Results', selection: [1] })
  assert.equal(toolbar(ctx.tree).length, 1)
  assert.match(text(toolbar(ctx.tree)[0]), /Results/)
  assert.match(text(toolbar(ctx.tree)[0]), /1 items/)
  assert.doesNotMatch(text(toolbar(ctx.tree)[0]), /95/)
  await ctx.update({ label: undefined, selection: [], pagination: false })
  assert.match(text(toolbar(ctx.tree)[0]), /95 items/)
  const action = await mount(
    SearchTable,
    { rows, columns, searchable: false, mode: 'remote', total: 95 },
    {
      'toolbar-actions': () => h('button', {}, 'Export'),
      'toolbar-filters': () => h('span', {}, 'Active filter'),
    },
  )
  t.after(action.stop)
  assert.match(text(toolbar(action.tree)[0]), /Export/)
  assert.match(text(toolbar(action.tree)[0]), /Active filter/)
  assert.doesNotMatch(text(toolbar(action.tree)[0]), /95/)
  const custom = await mount(
    SearchTable,
    { rows, columns, searchable: false, mode: 'remote', total: 95 },
    {
      toolbar: ({ total }) => h('span', {}, `Custom ${total}`),
    },
  )
  t.after(custom.stop)
  assert.match(text(custom.tree), /Custom 95/)
})

test('test_search_table_size_then_page_reset_preserves_config_callbacks_once', async (t) => {
  const calls = []
  const ctx = await mount(SearchTable, {
    rows,
    columns,
    searchable: false,
    mode: 'remote',
    total: 95,
    page: 3,
    pageSize: 20,
    pagination: { showSizePicker: true, onUpdatePage: (page) => calls.push(['config-page', page]) },
    'onUpdate:pageSize': (size) => {
      calls.push(['size', size])
      ctx.props.pageSize = size
    },
    'onUpdate:page': (page) => {
      calls.push(['page', page])
      ctx.props.page = page
    },
  })
  t.after(ctx.stop)
  await dispatch(find(ctx.tree, (node) => node.type === 'select')[0], 'onChange', {
    target: { value: '50' },
  })
  assert.deepEqual(calls, [
    ['size', 50],
    ['page', 1],
    ['config-page', 1],
  ])
})
