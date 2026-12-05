import assert from 'node:assert/strict'
import { before, test } from 'node:test'

import { h, KeepAlive, nextTick } from 'vue'

import { component, dispatch, find, mount, text } from '../../business/__tests__/table-harness.mjs'

let Pagination, Table
before(async () => {
  ;[Pagination, Table] = await Promise.all([
    component('components/ui/UiPagination.vue'),
    component('components/ui/UiDataTable.vue'),
  ])
})
const columns = [{ key: 'name', title: 'Name' }]
const rows = Array.from({ length: 95 }, (_, i) => ({ id: i + 1, name: `Example ${i + 1}` }))
const bodyRows = (tree) => find(tree, (n) => n.type === 'tr' && n.props['data-row-key'])
const select = (tree) => find(tree, (n) => n.type === 'select')[0]
const summary = (tree) => find(tree, (n) => n.props['data-testid'] === 'pagination-total')[0]

test('test_pagination_range_position_and_jump_threshold_are_translated', async (t) => {
  for (const locale of ['en-US', 'zh-CN']) {
    const ctx = await mount(
      Pagination,
      { page: 3, total: 95, pageSize: 20, showSizePicker: true },
      {},
      locale,
    )
    t.after(ctx.stop)
    assert.match(text(summary(ctx.tree)), locale === 'en-US' ? /41–60 of 95/ : /41–60 条，共 95 条/)
    assert.match(text(ctx.tree), locale === 'en-US' ? /Page 3 of 5/ : /第\s*3\s*页，共\s*5\s*页/)
    assert.match(text(ctx.tree), locale === 'en-US' ? /Rows per page/ : /每页条数/)
    assert.equal(find(ctx.tree, (n) => n.type === 'input').length, 0)
    await ctx.update({ total: 101 })
    assert.equal(find(ctx.tree, (n) => n.type === 'input' && n.props.type === 'number').length, 1)
    await ctx.update({ page: 6 })
    assert.match(text(summary(ctx.tree)), /101–101/)
    await ctx.update({ page: 1, total: 0 })
    assert.match(text(summary(ctx.tree)), /0–0/)
  }
})

test('test_pagination_preserves_legacy_count_props_and_slot_context_without_inventing_totals', async (t) => {
  const legacy = await mount(Pagination, { itemCount: 25, page: 2, pageSize: 20 })
  t.after(legacy.stop)
  assert.equal(text(summary(legacy.tree)), '21–25 of 25')
  const ctx = await mount(Pagination, { page: 7, pageSize: 37, showSizePicker: true })
  t.after(ctx.stop)
  assert.equal(summary(ctx.tree), undefined)
  assert.match(text(ctx.tree), /Page 7/)
  assert.doesNotMatch(text(ctx.tree), /of|Go to page/)
  assert.equal(
    find(ctx.tree, (n) => n.type === 'button' && text(n) === 'Next')[0].props.disabled,
    true,
  )
  assert.equal(find(ctx.tree, (n) => n.type === 'option' && n.props.value === 37).length, 1)
  await ctx.update({ page: 3, pageCount: 6 })
  assert.match(text(ctx.tree), /Page 3 of 6/)
  assert.equal(summary(ctx.tree), undefined)
  const contexts = []
  const slots = await mount(
    Pagination,
    { page: 2, total: 40, pageSize: 20 },
    {
      summary: (context) => {
        contexts.push(context)
        return h('span', {}, 'Custom summary')
      },
      default: ({ page, pageCount, change }) =>
        h('button', { onClick: () => change(1) }, `${page}/${pageCount}`),
    },
  )
  t.after(slots.stop)
  assert.deepEqual(contexts[0], { total: 40, page: 2, pageSize: 20 })
  assert.match(text(slots.tree), /Custom summary.*2\/2/)
})

test('test_pagination_jump_validates_integer_boundaries_for_enter_and_go', async (t) => {
  const changes = []
  const ctx = await mount(Pagination, {
    page: 2,
    total: 120,
    pageSize: 20,
    'onUpdate:page': (page) => changes.push(page),
  })
  t.after(ctx.stop)
  const input = find(ctx.tree, (n) => n.type === 'input')[0]
  const go = find(ctx.tree, (n) => n.type === 'button' && text(n) === 'Go')[0]
  for (const value of ['', '0', '7', '2.5', '2']) {
    await dispatch(input, 'onInput', { target: { value } })
    await dispatch(go, 'onClick')
  }
  assert.deepEqual(changes, [])
  await dispatch(input, 'onInput', { target: { value: '6' } })
  await dispatch(input, 'onKeydown', { key: 'Enter' })
  assert.deepEqual(changes, [6])
  await ctx.update({ disabled: true })
  await dispatch(go, 'onClick')
  assert.deepEqual(changes, [6])
})

test('test_pagination_size_emits_before_single_reset_and_keeps_controls_owned_by_parent', async (t) => {
  const calls = []
  const ctx = await mount(Pagination, {
    page: 3,
    pageSize: 20,
    total: 95,
    showSizePicker: true,
    'onUpdate:pageSize': (size) => calls.push(['size', size]),
    'onUpdate:page': (page) => calls.push(['page', page]),
    onChange: (page) => calls.push(['change', page]),
  })
  t.after(ctx.stop)
  await dispatch(select(ctx.tree), 'onChange', { target: { value: '50' } })
  assert.deepEqual(calls, [
    ['size', 50],
    ['page', 1],
    ['change', 1],
  ])
  assert.equal(ctx.props.page, 3)
  assert.equal(ctx.props.pageSize, 20)
})

test('test_pagination_parent_reset_or_initial_page_one_has_no_duplicate_reset', async (t) => {
  for (const initialPage of [1, 3]) {
    const calls = []
    const ctx = await mount(Pagination, {
      page: initialPage,
      pageSize: 20,
      total: 95,
      showSizePicker: true,
      'onUpdate:pageSize': (size) => {
        calls.push(['size', size])
        ctx.props.pageSize = size
        ctx.props.page = 1
      },
      'onUpdate:page': (page) => calls.push(['page', page]),
      onChange: (page) => calls.push(['change', page]),
    })
    t.after(ctx.stop)
    await dispatch(select(ctx.tree), 'onChange', { target: { value: '50' } })
    assert.deepEqual(calls, [['size', 50]])
    await dispatch(select(ctx.tree), 'onChange', { target: { value: '50' } })
    assert.deepEqual(calls, [['size', 50]])
  }
})

test('test_disabled_pagination_does_not_correct_or_emit_size_and_navigation', async (t) => {
  const calls = []
  const ctx = await mount(Pagination, {
    page: 9,
    total: 10,
    disabled: true,
    showSizePicker: true,
    'onUpdate:page': (page) => calls.push(page),
    'onUpdate:pageSize': (size) => calls.push(size),
  })
  t.after(ctx.stop)
  await ctx.update({ total: 0 })
  await dispatch(select(ctx.tree), 'onChange', { target: { value: '50' } })
  assert.deepEqual(calls, [])
  assert.equal(ctx.props.page, 9)
})

test('test_local_table_failed_refresh_keeps_requested_page_and_does_not_notify_owner', async (t) => {
  const calls = []
  const ctx = await mount(
    Table,
    {
      rows,
      columns,
      mode: 'local',
      page: 2,
      pageSize: 20,
      pagination: {
        onChange: (page) => calls.push(['change', page]),
        onUpdatePage: (page) => calls.push(['config-page', page]),
      },
      'onUpdate:page': (page) => {
        calls.push(['page', page])
        ctx.props.page = page
      },
    },
    { footer: ({ page }) => h('span', { 'data-testid': 'footer-page' }, String(page)) },
  )
  t.after(ctx.stop)
  await ctx.update({ loading: true })
  await ctx.update({ rows: [], error: 'Refresh failed' })
  assert.match(text(ctx.tree), /Page 2/)
  assert.equal(text(find(ctx.tree, (n) => n.props['data-testid'] === 'footer-page')[0]), '2')
  await ctx.update({ loading: false })
  assert.deepEqual(calls, [])
  assert.equal(ctx.props.page, 2)
  assert.match(text(ctx.tree), /Page 2/)
  assert.equal(summary(ctx.tree), undefined)
})

test('test_local_table_successful_retry_restores_page_two_then_clamps_a_successful_short_result', async (t) => {
  const pages = []
  const ctx = await mount(Table, {
    rows: [],
    columns,
    mode: 'local',
    page: 2,
    pageSize: 20,
    error: 'Refresh failed',
    'onUpdate:page': (page) => pages.push(page),
  })
  t.after(ctx.stop)
  assert.deepEqual(pages, [])
  await ctx.update({ loading: true, error: null })
  await ctx.update({ rows: rows.slice(0, 23) })
  await ctx.update({ loading: false })
  assert.deepEqual(pages, [])
  assert.equal(ctx.props.page, 2)
  assert.equal(bodyRows(ctx.tree)[0].props['data-row-key'], '21')
  assert.equal(bodyRows(ctx.tree).length, 3)
  assert.equal(text(summary(ctx.tree)), '21–23 of 23')
  await ctx.update({ rows: rows.slice(0, 10) })
  assert.deepEqual(pages, [1])
  assert.equal(text(summary(ctx.tree)), '1–10 of 10')
})

test('test_local_table_only_successful_empty_result_corrects_page_to_one', async (t) => {
  const calls = []
  const ctx = await mount(Table, {
    rows: [],
    columns,
    mode: 'local',
    page: 2,
    pageSize: 20,
    initialized: false,
    pagination: {
      onChange: (page) => calls.push(['change', page]),
      onUpdatePage: (page) => calls.push(['config-page', page]),
    },
    'onUpdate:page': (page) => calls.push(['page', page]),
  })
  t.after(ctx.stop)
  assert.deepEqual(calls, [])
  assert.match(text(ctx.tree), /Page 2/)
  await ctx.update({ initialized: true, loading: true })
  await ctx.update({ error: 'Refresh failed', loading: false })
  assert.deepEqual(calls, [])
  await ctx.update({ error: null, loading: true })
  assert.deepEqual(calls, [])
  await ctx.update({ loading: false })
  assert.deepEqual(calls, [
    ['page', 1],
    ['change', 1],
    ['config-page', 1],
  ])
  assert.equal(text(summary(ctx.tree)), '0–0 of 0')
  assert.match(text(ctx.tree), /Page 1 of 1/)
  assert.equal(bodyRows(ctx.tree).length, 0)
})

test('test_local_table_size_reset_suppresses_intermediate_clamp_and_preserves_selection_filters', async (t) => {
  for (const parentResets of [false, true]) {
    for (const newSize of [50, 100]) {
      const calls = []
      const ctx = await mount(Table, {
        rows,
        columns,
        mode: 'local',
        page: 5,
        pageSize: 20,
        selection: [1, 95],
        filters: {},
        pagination: {
          showSizePicker: true,
          onUpdatePageSize: (size) => calls.push(['config-size', size]),
          onChange: (page) => calls.push(['config-change', page]),
          onUpdatePage: (page) => calls.push(['config-page', page]),
        },
        'onUpdate:pageSize': (size) => {
          calls.push(['size', size])
          ctx.props.pageSize = size
          if (parentResets) ctx.props.page = 1
        },
        'onUpdate:page': (page) => {
          calls.push(['page', page])
          ctx.props.page = page
        },
      })
      t.after(ctx.stop)
      const container = find(ctx.tree, (n) => n.props['data-slot'] === 'table-container')[0]
      container.scrollTop = 180
      await dispatch(select(ctx.tree), 'onChange', { target: { value: String(newSize) } })
      assert.deepEqual(
        calls,
        parentResets
          ? [
              ['size', newSize],
              ['config-size', newSize],
            ]
          : [
              ['size', newSize],
              ['config-size', newSize],
              ['page', 1],
              ['config-change', 1],
              ['config-page', 1],
            ],
      )
      assert.equal(bodyRows(ctx.tree)[0].props['data-row-key'], '1')
      assert.equal(bodyRows(ctx.tree).length, Math.min(newSize, rows.length))
      assert.equal(container.scrollTop, 0)
      assert.deepEqual(ctx.props.selection, [1, 95])
      assert.deepEqual(ctx.props.filters, {})
      container.scrollTop = 150
      await ctx.update({ page: 2, pageSize: 20 })
      assert.equal(container.scrollTop, 0)
    }
  }
})

test('test_row_keyboard_requires_real_listener_and_leaves_nested_controls_alone', async (t) => {
  const clicked = []
  const ctx = await mount(Table, { rows: [rows[0]], columns })
  t.after(ctx.stop)
  assert.equal(bodyRows(ctx.tree)[0].props.tabindex, undefined)
  let prevented = 0
  await dispatch(bodyRows(ctx.tree)[0], 'onKeydown', {
    key: ' ',
    preventDefault: () => prevented++,
  })
  assert.equal(prevented, 0)
  await ctx.update({ rows: [rows[0]], onRowClick: (row) => clicked.push(row.id) })
  const row = bodyRows(ctx.tree)[0]
  assert.equal(row.props.tabindex, 0)
  for (const key of ['Enter', ' '])
    await dispatch(row, 'onKeydown', { key, preventDefault: () => prevented++ })
  assert.deepEqual(clicked, [1, 1])
  assert.equal(prevented, 2)
  for (const tagName of ['BUTTON', 'INPUT', 'A', 'SELECT']) {
    await dispatch(row, 'onKeydown', {
      key: ' ',
      target: { closest: () => ({ tagName }) },
      preventDefault: () => prevented++,
    })
  }
  await dispatch(row, 'onKeydown', {
    key: 'Enter',
    currentTarget: row,
    target: {},
    preventDefault: () => prevented++,
  })
  assert.equal(prevented, 2)
  assert.deepEqual(clicked, [1, 1])
  await ctx.update({ rowInteractive: false })
  assert.equal(bodyRows(ctx.tree)[0].props.tabindex, undefined)
  await dispatch(bodyRows(ctx.tree)[0], 'onClick')
  assert.deepEqual(clicked, [1, 1])
})

test('test_scrolling_headers_stay_above_fixed_body_cells_and_fixed_headers', async (t) => {
  const ctx = await mount(Table, {
    rows: [rows[0]],
    columns: [
      { ...columns[0], fixed: 'left', width: 120 },
      { key: 'id', title: 'ID' },
      { key: 'actions', title: 'Actions', fixed: 'right', width: 100 },
    ],
  })
  t.after(ctx.stop)
  const headers = find(ctx.tree, (n) => n.type === 'th')
  const cells = find(ctx.tree, (n) => n.type === 'td')
  assert.ok(
    headers.every((node) => node.props.style.position === 'sticky' && node.props.style.top === 0),
  )
  assert.equal(headers[0].props.style.left, '0px')
  assert.equal(headers[2].props.style.right, '0px')
  assert.ok(headers[1].props.style.zIndex > cells[0].props.style.zIndex)
  assert.ok(headers[0].props.style.zIndex > headers[1].props.style.zIndex)
})

test('test_paginated_height_uses_live_top_footer_spacing_resize_and_cleans_up_observers', async (t) => {
  const previous = {
    window: globalThis.window,
    ResizeObserver: globalThis.ResizeObserver,
    MutationObserver: globalThis.MutationObserver,
  }
  const frames = new Map()
  const events = new Map()
  const observers = []
  let frameID = 0
  globalThis.window = {
    innerHeight: 900,
    requestAnimationFrame: (callback) => {
      frames.set(++frameID, callback)
      return frameID
    },
    cancelAnimationFrame: (id) => frames.delete(id),
    addEventListener: (name, callback) => events.set(name, callback),
    removeEventListener: (name) => events.delete(name),
    getComputedStyle: (element) => element.layoutStyle ?? {},
  }
  class Observer {
    constructor(callback) {
      this.callback = callback
      this.disconnected = false
      observers.push(this)
    }
    observe() {}
    disconnect() {
      this.disconnected = true
    }
  }
  globalThis.ResizeObserver = Observer
  globalThis.MutationObserver = Observer
  t.after(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete globalThis[key]
      else globalThis[key] = value
    }
  })
  const CachedTable = {
    props: ['active', 'mode', 'maxHeight'],
    render() {
      return h(KeepAlive, null, {
        default: () =>
          this.active
            ? h(Table, {
                rows,
                columns,
                mode: this.mode,
                maxHeight: this.maxHeight,
                total: 95,
                page: 1,
              })
            : h('div'),
      })
    },
  }
  const ctx = await mount(CachedTable, { active: true, mode: 'remote' })
  t.after(ctx.stop)
  const container = find(ctx.tree, (n) => n.props['data-slot'] === 'table-container')[0]
  const section = find(ctx.tree, (n) => n.type === 'section')[0]
  const footer = find(ctx.tree, (n) => n.props.class === 'ui-data-table-footer')[0]
  container.rect = { top: 240, bottom: 840, height: 600, width: 1000 }
  footer.rect.height = 80
  section.layoutStyle = { marginBottom: '12px' }
  ctx.tree.layoutStyle = { paddingBottom: '24px', overflowY: 'auto' }
  ctx.tree.rect.bottom = 860
  async function flush() {
    for (let i = 0; frames.size && i < 5; i++) {
      const callbacks = [...frames.values()]
      frames.clear()
      callbacks.forEach((callback) => callback())
      await nextTick()
    }
    assert.equal(frames.size, 0)
  }
  await flush()
  assert.equal(container.props.style.maxHeight, '502px')
  container.rect.top = 320
  footer.rect.height = 100
  observers[1].callback()
  await flush()
  assert.equal(container.props.style.maxHeight, '402px')
  await ctx.update({ active: false })
  assert.ok(observers.every((observer) => observer.disconnected))
  assert.equal(events.size, 0)
  assert.equal(frames.size, 0)
  observers[1].callback()
  assert.equal(frames.size, 0)
  await ctx.update({ active: true })
  await flush()
  assert.equal(observers.length, 4)
  assert.equal(container.props.style.maxHeight, '402px')
  globalThis.window.innerHeight = 620
  events.get('resize')()
  await flush()
  assert.equal(container.props.style.maxHeight, '240px')
  await ctx.update({ maxHeight: '40vh' })
  await flush()
  assert.equal(container.props.style.maxHeight, '40vh')
  await ctx.update({ maxHeight: undefined, mode: 'none' })
  await flush()
  assert.equal(container.props.style.maxHeight, '600px')
  ctx.stop()
  assert.ok(observers.every((observer) => observer.disconnected))
  assert.equal(events.size, 0)
  assert.equal(frames.size, 0)
})
