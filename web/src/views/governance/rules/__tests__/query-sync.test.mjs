import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { test } from 'node:test'

import { compileScript, compileTemplate, parse } from '@vue/compiler-sfc'
import { transform } from 'esbuild'

import { deferred, mount, root, settle } from '../../../../testing/view-harness.mjs'

const config = {
  sizeKey: 'governance-rules',
  path: '/governance/rules',
  entry: 'views/governance/rules/GovernanceRulesPage.vue',
  apiModule: '@/api/governance',
  apiName: 'rulesApi',
  committed: 'search',
  draft: 'query',
  expose: 'sourceKind,showEditor,createRule',
  error: 'error',
  initialFilters: {
    source: 'STANDARD',
  },
  initialParams: {
    source_kind: 'STANDARD',
  },
  nextFilters: {
    source: 'ENTERPRISE',
  },
  nextParams: {
    source_kind: 'ENTERPRISE',
  },
  invalidFilters: {
    source: ['STANDARD', 'ENTERPRISE'],
  },
  defaultParams: { source_kind: undefined },
  open: 'createRule',
  editor: 'showEditor',
  formField: 'identifier',
}

async function setup(t, start = `${config.path}?page=2&q=alpha`, extra = {}, preferences = {}) {
  const requests = []
  const ctx = await mount(
    config.entry,
    {
      '@/api/auth': { authApi: {} },
      [config.apiModule]: {
        [config.apiName]: {
          list: (params, signal) => {
            const request = { ...deferred(), params: { ...params }, signal }
            requests.push(request)
            return request.promise
          },
          resources: async () => [],
          ontologies: async () => [],
          ...extra,
        },
      },
    },
    `page,pageSize,pageSizes,changePageSize,ui:pageSizeTestUi,query,search,items,total,loading,error,load,doSearch,form,editorVisible,${config.expose}`,
    start,
    (source) =>
      source
        .replace(
          '<script setup lang="ts">',
          '<script setup lang="ts">\nimport { useUiStore as usePageSizeTestUi } from "@/stores/ui"',
        )
        .replace(
          'const listPath = route.path',
          `const pageSizeTestUi = usePageSizeTestUi()
Object.assign(pageSizeTestUi, ${JSON.stringify(preferences)})
const listPath = route.path`,
        ),
  )
  t.after(ctx.stop)
  return { ...ctx, requests, last: () => requests.at(-1) }
}

function snapshot(ctx, page, q, filters = {}) {
  assert.equal(ctx.vm.page, page)
  assert.equal(ctx.vm[config.committed], q)
  assert.equal(ctx.vm[config.draft], q)
  assert.equal(ctx.last().params.page, page)
  assert.equal(ctx.last().params.q, q)
  assert.equal(ctx.last().params.page_size, ctx.vm.pageSize)
  for (const [key, value] of Object.entries(filters)) assert.equal(ctx.last().params[key], value)
}

function accept(ctx, id = 'current', total = 61) {
  ctx.last().resolve({ items: [{ id }], total })
}

test('test_initial_url_rejects_fractional_and_infinite_pages', async (t) => {
  for (const page of ['1.5', 'Infinity']) {
    const ctx = await setup(t, `${config.path}?page=${page}&q=alpha`)
    snapshot(ctx, 1, 'alpha')
    assert.equal(ctx.requests.length, 1)
    accept(ctx)
    await settle()
    assert.equal(ctx.vm.loading, false)
  }
})

test('test_same_instance_rejects_invalid_or_repeated_query_values', async (t) => {
  const ctx = await setup(t)
  for (const [index, page] of [
    '0',
    '-2',
    'NaN',
    '9007199254740992',
    '',
    null,
    ['2', '3'],
    'Infinity',
    '1.5',
  ].entries()) {
    const before = ctx.requests.length
    await ctx.router.push({
      path: config.path,
      query: { page, q: `invalid-${index}`, ...config.invalidFilters },
    })
    await settle()
    snapshot(ctx, 1, `invalid-${index}`, config.defaultParams)
    assert.equal(ctx.requests.length, before + 1)
    assert.ok(Number.isSafeInteger(ctx.last().params.page))
    accept(ctx)
    await settle()
  }
  await ctx.router.push({ path: config.path, query: { page: '2', q: ['alpha', 'beta'] } })
  await settle()
  snapshot(ctx, 2, '', config.defaultParams)
})

test('test_query_navigation_and_history_restore_one_complete_query', async (t) => {
  const initial = { page: '2', q: 'alpha', keep: 'yes', ...config.initialFilters }
  const ctx = await setup(t, { path: config.path, query: initial })
  snapshot(ctx, 2, 'alpha', config.initialParams)
  accept(ctx)
  await settle()
  ctx.vm[config.draft] = 'unsubmitted draft'
  const before = ctx.requests.length
  await ctx.router.push({
    path: config.path,
    query: { page: '3', q: 'beta', keep: 'yes', ...config.nextFilters },
  })
  await settle()
  snapshot(ctx, 3, 'beta', config.nextParams)
  assert.equal(ctx.requests.length, before + 1, 'restoring filters must not load page 1 first')
  assert.equal(ctx.router.currentRoute.value.query.page, '3')
  accept(ctx, 'beta')
  await settle()
  ctx.router.back()
  await settle()
  snapshot(ctx, 2, 'alpha', config.initialParams)
  accept(ctx, 'alpha')
  await settle()
  ctx.router.forward()
  await settle()
  snapshot(ctx, 3, 'beta', config.nextParams)
  accept(ctx, 'beta')
  await settle()
  await ctx.router.push({ path: config.path, query: { page: '2', q: 'gamma' } })
  await settle()
  snapshot(ctx, 2, 'gamma', config.defaultParams)
})

test('test_local_input_drafts_survive_page_changes_and_url_echoes', async (t) => {
  const ctx = await setup(t, `${config.path}?q=alpha&keep=yes`)
  accept(ctx)
  await settle()
  const before = ctx.requests.length
  ctx.vm[config.draft] = 'unsubmitted draft'
  await settle()
  assert.equal(ctx.requests.length, before)
  assert.equal(ctx.router.currentRoute.value.query.q, 'alpha')
  ctx.vm.page = 2
  await settle()
  assert.equal(ctx.vm[config.draft], 'unsubmitted draft')
  assert.equal(ctx.last().params.q, 'alpha')
  assert.equal(ctx.last().params.page, 2)
  accept(ctx)
  await settle()
  ctx.vm[config.draft] = ' beta '
  ctx.vm.doSearch()
  ctx.vm[config.draft] = 'next unsubmitted draft'
  await settle()
  assert.equal(ctx.last().params.q, 'beta')
  assert.equal(ctx.last().params.page, 1)
  assert.equal(ctx.requests.length, before + 2)
  assert.equal(ctx.vm[config.draft], 'next unsubmitted draft')
  assert.equal(ctx.router.currentRoute.value.query.q, 'beta')
  assert.equal(ctx.router.currentRoute.value.query.page, undefined)
  assert.equal(ctx.router.currentRoute.value.query.keep, 'yes')
  const after = ctx.requests.length
  await ctx.router.push({ path: config.path, query: { q: 'beta', keep: 'changed' } })
  await settle()
  assert.equal(ctx.requests.length, after)
  assert.equal(ctx.vm[config.draft], 'next unsubmitted draft')
})

test('test_route_changes_cancel_reads_and_ignore_late_successes_and_errors', async (t) => {
  for (const outcome of ['resolve', 'reject']) {
    const ctx = await setup(t)
    const old = ctx.last()
    await ctx.router.push(`${config.path}?page=3&q=beta`)
    assert.equal(old.signal.aborted, true)
    await settle()
    const current = ctx.last()
    old[outcome](
      outcome === 'resolve'
        ? { items: [{ id: 'stale' }], total: 0 }
        : { code: 'KG.INTERNAL_ERROR' },
    )
    await settle()
    assert.deepEqual(ctx.vm.items, [])
    assert.equal(ctx.vm.total, 0)
    assert.equal(ctx.vm.loading, true)
    assert.equal(ctx.vm[config.error], '')
    current.resolve({ items: [{ id: 'beta' }], total: 61 })
    await settle()
    assert.deepEqual(
      ctx.vm.items.map((item) => item.id),
      ['beta'],
    )
    assert.equal(ctx.vm.total, 61)
    assert.equal(ctx.vm.loading, false)
    assert.equal(ctx.vm[config.error], '')
    assert.deepEqual(
      ctx.requests.map((request) => request.params.page),
      [2, 3],
    )
  }
})

test('test_query_restore_preserves_the_open_editor_and_its_draft_guard', async (t) => {
  const ctx = await setup(t)
  accept(ctx)
  await settle()
  await ctx.vm[config.open](...(config.openArgs ?? []))
  await settle()
  const original = ctx.vm.form
  ctx.vm.form[config.formField] = 'PendingDraft'
  await settle()
  await ctx.router.push(`${config.path}?page=3&q=beta`)
  await settle()
  assert.equal(ctx.vm.form, original)
  assert.equal(ctx.vm.form[config.formField], 'PendingDraft')
  assert.equal(ctx.vm[config.editor], true)
  ctx.vm.editorVisible = false
  assert.equal(ctx.vm[config.editor], true, 'closing a dirty editor must still be guarded')
})

test('test_size_change_on_page_one_writes_url_and_discards_a_late_success', async (t) => {
  const ctx = await setup(t, `${config.path}?q=alpha&keep=yes`)
  const old = ctx.last()
  ctx.vm.changePageSize(10)
  assert.equal(old.signal.aborted, true)
  await settle()
  assert.equal(ctx.requests.length, 2)
  assert.equal(ctx.last().params.page, 1)
  assert.equal(ctx.last().params.page_size, 10)
  assert.equal(ctx.router.currentRoute.value.query.page_size, '10')
  assert.equal(ctx.router.currentRoute.value.query.keep, 'yes')
  old.resolve({ items: [{ id: 'obsolete-size' }], total: 0 })
  await settle()
  assert.deepEqual(ctx.vm.items, [])
  assert.equal(ctx.vm.loading, true)
  assert.equal(ctx.vm[config.error], '')
  accept(ctx, 'current-size')
  await settle()
  assert.equal(ctx.requests.length, 2)
  assert.deepEqual(
    ctx.vm.items.map((item) => item.id),
    ['current-size'],
  )
  assert.equal(ctx.vm.total, 61)
  assert.equal(ctx.vm.loading, false)
})

async function paginationTable(ctx) {
  const filename = path.join(root, 'web/src', config.entry)
  const { descriptor } = parse(await readFile(filename, 'utf8'), { filename })
  const script = compileScript(descriptor, {
    id: 'page_size_test',
    fs: { fileExists: existsSync, readFile: (value) => readFileSync(value, 'utf8') },
  })
  const template = compileTemplate({
    source: descriptor.template.content,
    filename,
    id: 'page_size_test',
    compilerOptions: { bindingMetadata: script.bindings, expressionPlugins: ['typescript'] },
  })
  assert.deepEqual(template.errors, [])
  const compiled = await transform(
    template.code.replaceAll('"vue"', JSON.stringify(import.meta.resolve('vue'))),
    { loader: 'ts', format: 'esm' },
  )
  const { render } = await import(
    `data:text/javascript;base64,${Buffer.from(compiled.code).toString('base64')}`
  )
  const find = (node) => {
    if (!node || typeof node !== 'object') return undefined
    if (node.props?.mode === 'remote') return node
    const children = Array.isArray(node) ? node : node.children
    if (Array.isArray(children)) {
      for (const child of children) {
        const result = find(child)
        if (result) return result
      }
    } else if (children && typeof children === 'object') {
      for (const slot of Object.values(children)) {
        if (typeof slot !== 'function') continue
        const result = find(slot({ errors: {} }))
        if (result) return result
      }
    }
    return undefined
  }
  const table = find(render(ctx.vm, [], {}, ctx.vm.$.setupState))
  assert.ok(table, 'the actual page template must render its remote table')
  return table
}

test('test_capacity_precedence_is_url_then_list_preference_then_personal_default', async (t) => {
  for (const [url, list, defaultSize, expected] of [
    ['100', 10, 50, 100],
    [undefined, 50, 10, 50],
    ['1.5', 10, 100, 10],
    [undefined, undefined, 50, 50],
    [undefined, undefined, 20, 20],
  ]) {
    const ctx = await setup(
      t,
      { path: config.path, query: { page: '1', q: 'alpha', page_size: url } },
      {},
      { defaultPageSize: defaultSize, listPageSizes: list ? { [config.sizeKey]: list } : {} },
    )
    snapshot(ctx, 1, 'alpha')
    assert.equal(ctx.vm.pageSize, expected)
    assert.equal(ctx.last().params.page_size, expected)
    assert.deepEqual(ctx.vm.pageSizes, [10, 20, 50, 100])
  }
})

test('test_actual_table_picker_resets_page_once_and_keeps_the_search_draft', async (t) => {
  const ctx = await setup(t, `${config.path}?page=3&page_size=20&q=alpha&keep=yes`)
  accept(ctx)
  await settle()
  ctx.vm[config.draft] = 'unsubmitted draft'
  const table = await paginationTable(ctx)
  assert.equal(table.props['page-size'], 20)
  assert.equal(table.props.pagination.showSizePicker, true)
  assert.deepEqual(table.props.pagination.pageSizes, [10, 20, 50, 100])
  const oldPending = ctx.vm.load()
  const old = ctx.last()
  const before = ctx.requests.length
  const changeSize = table.props['onUpdate:pageSize'] ?? table.props['onUpdate:page-size']
  assert.equal(typeof changeSize, 'function')
  changeSize(50)
  assert.equal(old.signal.aborted, true)
  await settle()
  assert.equal(ctx.vm.pageSize, 50)
  assert.equal(ctx.vm.page, 1)
  assert.equal(ctx.last().params.page_size, 50)
  assert.equal(ctx.last().params.q, 'alpha')
  assert.equal(ctx.requests.length, before + 1)
  assert.equal(ctx.vm[config.draft], 'unsubmitted draft')
  assert.equal(ctx.router.currentRoute.value.query.page, undefined)
  assert.equal(ctx.router.currentRoute.value.query.page_size, '50')
  assert.equal(ctx.router.currentRoute.value.query.keep, 'yes')
  assert.equal(ctx.vm.ui.listPageSizes[config.sizeKey], 50)
  old.reject({ code: 'KG.INTERNAL_ERROR' })
  await oldPending
  assert.equal(ctx.vm[config.error], '')
  assert.equal(ctx.vm.loading, true)
  accept(ctx, 'larger-page', 201)
  await settle()
  const changed = await paginationTable(ctx)
  assert.equal(changed.props['page-size'], 50)
  const sameSize = changed.props['onUpdate:pageSize'] ?? changed.props['onUpdate:page-size']
  sameSize(50)
  await settle()
  assert.equal(ctx.requests.length, before + 1, 'selecting the same size does not refetch')
  ctx.vm.page = 2
  await settle()
  assert.equal(ctx.last().params.page, 2)
  assert.equal(ctx.last().params.page_size, 50)
  assert.equal(ctx.vm[config.draft], 'unsubmitted draft')
})

test('test_capacity_and_filters_restore_atomically_through_route_history', async (t) => {
  const ctx = await setup(t, {
    path: config.path,
    query: { page: '2', page_size: '20', q: 'alpha', ...config.initialFilters },
  })
  accept(ctx)
  await settle()
  const before = ctx.requests.length
  await ctx.router.push({
    path: config.path,
    query: { page: '3', page_size: '10', q: 'beta', ...config.nextFilters },
  })
  await settle()
  snapshot(ctx, 3, 'beta', config.nextParams)
  assert.equal(ctx.last().params.page_size, 10)
  assert.equal(ctx.requests.length, before + 1)
  accept(ctx)
  await settle()
  ctx.router.back()
  await settle()
  snapshot(ctx, 2, 'alpha', config.initialParams)
  assert.equal(ctx.last().params.page_size, 20)
  assert.equal(ctx.requests.length, before + 2)
  accept(ctx)
  await settle()
  ctx.router.forward()
  await settle()
  snapshot(ctx, 3, 'beta', config.nextParams)
  assert.equal(ctx.last().params.page_size, 10)
  assert.equal(ctx.requests.length, before + 3)
})

test('test_invalid_route_capacity_falls_back_without_losing_the_requested_page', async (t) => {
  const ctx = await setup(
    t,
    `${config.path}?page=1&page_size=50&q=alpha`,
    {},
    {
      listPageSizes: { [config.sizeKey]: 50 },
    },
  )
  accept(ctx, 'alpha', 201)
  await settle()
  for (const [index, value] of ['1.5', 'Infinity', '0', '40', ['10', '20'], null].entries()) {
    const before = ctx.requests.length
    await ctx.router.push({
      path: config.path,
      query: { page: '2', page_size: value, q: `invalid-size-${index}` },
    })
    await settle()
    snapshot(ctx, 2, `invalid-size-${index}`, config.defaultParams)
    assert.equal(ctx.vm.pageSize, 50)
    assert.equal(ctx.last().params.page_size, 50)
    assert.equal(ctx.requests.length, before + 1)
    accept(ctx, 'valid-fallback', 201)
    await settle()
  }
})

test('test_last_page_clamp_uses_the_current_capacity', async (t) => {
  const ctx = await setup(t, `${config.path}?page=999&page_size=50&q=alpha`)
  ctx.last().resolve({ items: [], total: 101 })
  await settle()
  assert.deepEqual(
    ctx.requests.map((request) => request.params.page),
    [999, 3],
  )
  assert.equal(ctx.last().params.page_size, 50)
  accept(ctx, 'last-page', 101)
  await settle()
  assert.equal(ctx.requests.length, 2)
  assert.equal(ctx.vm.total, 101)
  assert.equal(ctx.vm.loading, false)
})
test('test_empty_or_shrunken_rule_lists_clamp_directly_to_the_legal_last_page', async (t) => {
  for (const [start, total, lastPage] of [
    [5, 0, 1],
    [999, 41, 3],
    [5, 60, 3],
  ]) {
    const ctx = await setup(t, `${config.path}?page=${start}&q=alpha&source=STANDARD`)
    ctx.last().resolve({ items: [], total })
    await settle()
    assert.deepEqual(
      ctx.requests.map((request) => request.params.page),
      [start, lastPage],
    )
    snapshot(ctx, lastPage, 'alpha', { source_kind: 'STANDARD' })
    ctx.last().resolve({ items: total ? [{ id: 'last-page' }] : [], total })
    await settle()
    assert.equal(ctx.requests.length, 2)
    assert.equal(ctx.vm.total, total)
    assert.equal(ctx.vm.loading, false)
    assert.equal(
      ctx.router.currentRoute.value.query.page,
      lastPage > 1 ? String(lastPage) : undefined,
    )
  }
})
