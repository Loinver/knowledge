import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readFile, unlink } from 'node:fs/promises'
import path from 'node:path'
import { test } from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { compileScript, parse } from '@vue/compiler-sfc'
import { build } from 'esbuild'
import { createPinia } from 'pinia'
import { createRenderer, nextTick } from 'vue'
import { createI18n } from 'vue-i18n'

const web = fileURLToPath(new URL('../../../..', import.meta.url))
const empty = {
  entity_types: 0,
  relation_types: 0,
  domains: 0,
  ontologies: 0,
  datasources: 0,
  mappings: 0,
  runs: 0,
  current_graph_id: null,
  result_set_count: 0,
  quarantine_count: 0,
  unpublished_count: 0,
}
const populated = {
  entity_types: 57,
  relation_types: 58,
  domains: 59,
  ontologies: 60,
  datasources: 61,
  mappings: 205,
  runs: 64,
  current_graph_id: 18,
  result_set_count: 61,
  quarantine_count: 201,
  unpublished_count: 80,
}

const node = (type, text = '') => ({ type, text, props: {}, children: [], parent: null })
function remove(child) {
  if (child.parent) {
    child.parent.children.splice(child.parent.children.indexOf(child), 1)
    child.parent = null
  }
}
function insert(child, parent, anchor) {
  remove(child)
  child.parent = parent
  const index = anchor ? parent.children.indexOf(anchor) : -1
  if (index < 0) parent.children.push(child)
  else parent.children.splice(index, 0, child)
}

// Render the real template and composable, with lightweight UI-library hosts.
const renderer = createRenderer({
  createElement: (type) => node(type),
  createText: (text) => node('text', text),
  createComment: () => node('comment'),
  setText: (element, text) => (element.text = text),
  setElementText(element, text) {
    element.text = text
    element.children = []
  },
  parentNode: (element) => element.parent,
  nextSibling: (element) => {
    const siblings = element.parent?.children ?? []
    return siblings[siblings.indexOf(element) + 1] ?? null
  },
  insert,
  remove,
  patchProp: (element, key, _previous, value) => (element.props[key] = value),
  insertStaticContent(content, parent, anchor) {
    const element = node('static', content)
    insert(element, parent, anchor)
    return [element, element]
  },
})
const textContent = (element) => element.text + element.children.map(textContent).join('')
const find = (element, predicate) => [
  ...(predicate(element) ? [element] : []),
  ...element.children.flatMap((child) => find(child, predicate)),
]
const byClass = (root, name) =>
  find(root, (element) => element.props.class?.split(' ').includes(name))
const settle = async () => {
  await new Promise((resolve) => setImmediate(resolve))
  await nextTick()
}
function deferred() {
  let resolve
  let reject
  const promise = new Promise((yes, no) => {
    resolve = yes
    reject = no
  })
  return { promise, resolve, reject }
}

const graph = {
  graph_revision_id: 18,
  run_id: 70,
  ontology_id: 12,
  ontology_revision: 3,
  entity_total: 57,
  quarantine_count: 201,
}
const report = {
  run_id: 70,
  mapping_revision_id: 24,
  status: 'SUCCESS',
  counts: { triple_count: 91 },
}
function supplemental(url) {
  if (url === '/extraction/graph-view') return Promise.resolve({ data: graph })
  if (url === '/extraction/runs/70/export') return Promise.resolve({ data: report })
  return Promise.resolve({ data: [] })
}

async function mount(t, http, locale = 'en-US', reads = supplemental) {
  const key = `dashboard_${randomUUID()}`
  globalThis[key] = {
    get: (url, options) =>
      url === '/dashboard/stats' ? http.get(url, options) : reads(url, options),
  }
  const outfile = fileURLToPath(new URL(`.${key}.mjs`, import.meta.url))
  t.after(() => delete globalThis[key])
  let component
  try {
    await build({
      entryPoints: [path.join(web, 'src/views/dashboard/DashboardPage.vue')],
      outfile,
      bundle: true,
      platform: 'node',
      format: 'esm',
      packages: 'external',
      logLevel: 'silent',
      plugins: [
        {
          name: 'dashboard-test',
          setup(bundler) {
            bundler.onResolve({ filter: /^@\/api\/client$/ }, ({ path }) => ({
              path,
              namespace: 'http-stub',
            }))
            bundler.onLoad({ filter: /.*/, namespace: 'http-stub' }, () => ({
              contents: `export const http = globalThis[${JSON.stringify(key)}]`,
            }))
            bundler.onResolve({ filter: /^(vue-router|@\/components\/ui)$/ }, ({ path }) => ({
              path,
              namespace: 'ui-stub',
            }))
            bundler.onLoad({ filter: /.*/, namespace: 'ui-stub' }, () => ({
              resolveDir: web,
              contents: `
                import { h } from 'vue'
                export const NAlert = (props, {slots}) => h('aside', props, [props.title, slots.default?.()])
                export const NButton = (props, {slots}) => h('button', props, slots.default?.())
                export const NSpin = (props, {slots}) => h('div', props, slots.default?.())
                export const UiAlert = NAlert
                export const UiButton = NButton
                export const UiSpin = NSpin
                export const UiTag = (props, {slots}) => h('span', props, slots.default?.())
                export const RouterLink = (props, {slots}) => h('a', {href: props.to.name, to: props.to}, slots.default?.())
              `,
            }))
            bundler.onResolve({ filter: /^@\// }, ({ path: module, kind, resolveDir }) =>
              bundler.resolve(path.join(web, 'src', module.slice(2)), { kind, resolveDir }),
            )
            bundler.onLoad({ filter: /\.vue$/ }, async ({ path: filename }) => {
              const { descriptor } = parse(await readFile(filename, 'utf8'), { filename })
              const script = compileScript(descriptor, { id: key, inlineTemplate: true })
              return { contents: script.content, loader: 'ts', resolveDir: path.dirname(filename) }
            })
          },
        },
      ],
    })
    component = (await import(pathToFileURL(outfile).href)).default
  } finally {
    await unlink(outfile).catch(() => {})
  }
  const messages = JSON.parse(await readFile(path.join(web, `src/locales/${locale}.json`), 'utf8'))
  if (process.env.KG_DASHBOARD_LOCALE_OVERLAY) {
    const overlay = JSON.parse(await readFile(process.env.KG_DASHBOARD_LOCALE_OVERLAY, 'utf8'))
    for (const [key, value] of Object.entries(overlay[locale] ?? {})) {
      const parts = key.split('.')
      let target = messages
      for (const part of parts.slice(0, -1)) target = target[part] ??= {}
      target[parts.at(-1)] = value
    }
  }
  const i18n = createI18n({ legacy: false, locale, messages: { [locale]: messages } })
  const root = node('root')
  const app = renderer.createApp(component).use(createPinia()).use(i18n)
  app.mount(root)
  let mounted = true
  const unmount = () => {
    if (mounted) app.unmount()
    mounted = false
  }
  t.after(unmount)
  return { root, i18n, unmount }
}

test('one cancellable aggregate request renders totals beyond the list page limits', async (t) => {
  const pending = deferred()
  const calls = []
  const { root, i18n } = await mount(t, {
    get: (...args) => {
      calls.push(args)
      return pending.promise
    },
  })
  assert.equal(calls.length, 1)
  assert.equal(calls[0][0], '/dashboard/stats')
  assert.ok(calls[0][1].signal instanceof AbortSignal)
  assert.equal(calls[0][1].signal.aborted, false)
  assert.ok(textContent(root).includes(i18n.global.t('common.loading')))
  assert.equal(byClass(root, 'pipe-count').length, 0)
  assert.equal(byClass(root, 'empty-ok').length, 0)

  pending.resolve({ data: populated })
  await settle()
  await settle()
  assert.equal(calls.length, 1)
  assert.deepEqual(byClass(root, 'pipe-count').map(textContent), ['60', '61', '205', '64', '61'])
  assert.deepEqual(byClass(root, 'asset-value').map(textContent), [
    '57',
    '58',
    '59',
    '60',
    '61',
    '205',
    '64',
  ])
  assert.deepEqual(byClass(root, 'metric').map(textContent), ['61', '201'])
  assert.ok(textContent(root).includes(i18n.global.t('dashboard.resultSet', { id: 18 })))
  assert.ok(textContent(root).includes(i18n.global.t('dashboard.draftResources', { count: 80 })))
  assert.equal(byClass(root, 'loading-state').length, 0)
  assert.equal(byClass(root, 'empty-ok').length, 0)
  assert.deepEqual(
    byClass(root, 'pipe-step').map((element) => element.props.href),
    [
      'designer',
      'datasources',
      'mapping-wizard',
      'extraction-runs',
      'graph-browse',
      'graph-reports',
    ],
  )
  assert.deepEqual(
    byClass(root, 'asset').map((element) => element.props.href),
    [
      'entity-types',
      'relation-types',
      'domains',
      'ontologies',
      'datasources',
      'mapping-wizard',
      'extraction-runs',
    ],
  )
})

for (const locale of ['zh-CN', 'en-US']) {
  test(`${locale}: errors do not display zero totals or healthy status; retry restores real empty state`, async (t) => {
    const requests = []
    const { root, i18n } = await mount(
      t,
      {
        get: (url, { signal }) => {
          assert.equal(url, '/dashboard/stats')
          const request = { signal, ...deferred() }
          requests.push(request)
          return request.promise
        },
      },
      locale,
    )
    requests[0].reject({ code: 'KG.SOURCE_UNREACHABLE' })
    await settle()
    assert.ok(textContent(root).includes(i18n.global.t('errors.KG.SOURCE_UNREACHABLE')))
    assert.doesNotMatch(textContent(root), /KG.SOURCE_UNREACHABLE/)
    assert.equal(byClass(root, 'pipe-count').length, 0)
    assert.equal(byClass(root, 'metric').length, 0)
    assert.equal(byClass(root, 'empty-ok').length, 0)
    assert.equal(byClass(root, 'result-empty').length, 0)
    const retry = find(
      root,
      (element) =>
        element.type === 'button' && textContent(element) === i18n.global.t('dashboard.retry'),
    )[0]
    assert.equal(textContent(retry), i18n.global.t('dashboard.retry'))
    assert.equal(i18n.global.te('dashboard.retry'), true)
    retry.props.onClick()
    await settle()
    assert.equal(requests.length, 2)
    assert.equal(requests[0].signal.aborted, true)
    assert.ok(textContent(root).includes(i18n.global.t('common.loading')))
    assert.ok(!textContent(root).includes(i18n.global.t('errors.KG.SOURCE_UNREACHABLE')))

    requests[1].resolve({ data: empty })
    await settle()
    assert.deepEqual(byClass(root, 'metric').map(textContent), ['0', '0'])
    assert.equal(byClass(root, 'pipe-step').length, 6)
    assert.equal(byClass(root, 'asset').length, 7)
    assert.ok(byClass(root, 'asset').every((element) => element.type === 'a' && element.props.href))
    assert.deepEqual(byClass(root, 'asset-value').map(textContent), [
      '0',
      '0',
      '0',
      '0',
      '0',
      '0',
      '0',
    ])
    assert.equal(byClass(root, 'pipe-action').length, 1)
    for (const link of byClass(root, 'pipe-step')) {
      if (byClass(link, 'pipe-action').length) {
        assert.equal(byClass(link, 'empty').length, 0)
        assert.equal(byClass(link, 'pipe-count').length, 0)
      }
    }
    assert.ok(textContent(root).includes(i18n.global.t('appUi.noPending')))
    assert.ok(textContent(root).includes(i18n.global.t('dashboard.noCurrentGraph')))
    assert.doesNotMatch(textContent(root), /(?:dashboard|common)\.[A-Za-z]+/)
    if (locale === 'en-US') assert.doesNotMatch(textContent(root), /[\u4e00-\u9fff]/)
  })
}

test('leaving the dashboard cancels the request and ignores a late response', async (t) => {
  const pending = deferred()
  let signal
  const { root, unmount } = await mount(t, {
    get: (_url, options) => {
      signal = options.signal
      return pending.promise
    },
  })
  unmount()
  assert.equal(signal.aborted, true)
  pending.resolve({ data: populated })
  await settle()
  assert.equal(root.children.length, 0)
})

test('current result uses its frozen run while bounded previews never replace aggregate totals', async (t) => {
  const calls = []
  const { root, i18n } = await mount(
    t,
    { get: () => Promise.resolve({ data: populated }) },
    'en-US',
    (url, options) => {
      calls.push([url, options])
      if (url === '/entity-types') {
        return Promise.resolve({
          data: [
            {
              id: 8,
              name: 'Published',
              status: 'PUBLISHED',
              current_revision: 3,
              label_i18n: { 'en-US': 'Published' },
            },
            {
              id: 9,
              name: 'WorkingCopy',
              status: 'DRAFT',
              current_revision: 2,
              updated_at: '2026-11-26T08:00:00Z',
              label_i18n: { 'en-US': 'Working copy' },
            },
          ],
        })
      }
      if (url === '/extraction/runs') {
        return Promise.resolve({
          data: [
            {
              id: 71,
              mapping_revision_id: 25,
              status: 'PARTIAL',
              started_at: '2026-11-27T08:00:00Z',
              finished_at: null,
            },
          ],
        })
      }
      return supplemental(url)
    },
  )
  await settle()
  await settle()
  assert.deepEqual(byClass(root, 'result-count').map(textContent), ['57', '91', '201'])
  assert.ok(textContent(root).includes(i18n.global.t('extractionUi.frozenVersion', { version: 3 })))
  const provenance = byClass(root, 'provenance-line')[0]
  assert.ok(textContent(provenance).includes('24'))
  const runLink = find(provenance, (element) => element.type === 'a')[0]
  assert.deepEqual(runLink.props.to, { name: 'extraction-runs', query: { run: 70 } })
  assert.equal(byClass(root, 'work-item').length, 1)
  const content = byClass(root, 'content-panel')[0]
  assert.equal(byClass(content, 'content-name').length, 2)
  assert.ok(textContent(content).includes(i18n.global.t('resourceStatus.PUBLISHED')))
  assert.ok(
    textContent(content).includes(
      i18n.global.t('assetWorkbench.publishedRevision', { revision: 3 }),
    ),
  )
  assert.equal(
    textContent(byClass(content, 'content-date')[0]),
    i18n.global.t('extractionUi.notRecorded'),
  )
  assert.ok(
    textContent(byClass(root, 'work-item')[0]).includes(
      i18n.global.t('assetWorkbench.workingRevision', { revision: 2 }),
    ),
  )
  assert.equal(byClass(byClass(root, 'dashboard-primary')[0], 'recent-runs').length, 0)
  assert.equal(byClass(byClass(root, 'dashboard-secondary')[0], 'recent-runs').length, 1)
  assert.deepEqual(byClass(root, 'work-item')[0].props.to, {
    name: 'entity-detail',
    params: { id: 9 },
  })
  assert.ok(textContent(byClass(root, 'recent-runs')[0]).includes(i18n.global.t('runs.unfinished')))
  assert.deepEqual(byClass(root, 'asset-value').map(textContent), [
    '57',
    '58',
    '59',
    '60',
    '61',
    '205',
    '64',
  ])
  assert.deepEqual(calls.find(([url]) => url === '/extraction/graph-view')[1].params, {
    graph_revision_id: 18,
    node_limit: 1,
    edge_limit: 1,
  })
  for (const [url, options] of calls) {
    assert.ok(options.signal instanceof AbortSignal)
    if (['/entity-types', '/relations', '/ontologies', '/extraction/runs'].includes(url)) {
      assert.equal(options.params.page, 1)
      assert.equal(options.params.page_size, 20)
    }
  }
})

test('a failed current-result read keeps totals and exposes retry without inventing zero output', async (t) => {
  let attempt = 0
  const { root, i18n } = await mount(
    t,
    { get: () => Promise.resolve({ data: populated }) },
    'en-US',
    (url) => {
      if (url === '/extraction/graph-view' && ++attempt === 1)
        return Promise.reject({ code: 'KG.SOURCE_UNREACHABLE' })
      return supplemental(url)
    },
  )
  await settle()
  const panel = byClass(root, 'observation-panel')[0]
  assert.ok(textContent(panel).includes(i18n.global.t('errors.KG.SOURCE_UNREACHABLE')))
  assert.equal(byClass(panel, 'result-count').length, 0)
  assert.equal(byClass(root, 'asset-value').length, 7)
  const retry = find(panel, (element) => element.type === 'button')[0]
  assert.equal(textContent(retry), i18n.global.t('dashboard.retry'))
  retry.props.onClick()
  await settle()
  await settle()
  assert.deepEqual(byClass(root, 'result-count').map(textContent), ['57', '91', '201'])
})

test('leaving after statistics load cancels the current result and all preview reads', async (t) => {
  const pending = deferred()
  const signals = []
  const { root, unmount } = await mount(
    t,
    { get: () => Promise.resolve({ data: populated }) },
    'en-US',
    (_url, { signal }) => {
      signals.push(signal)
      return pending.promise
    },
  )
  await settle()
  assert.equal(signals.length, 5)
  unmount()
  assert.ok(signals.every((signal) => signal.aborted))
  pending.resolve({ data: [] })
  await settle()
  assert.equal(root.children.length, 0)
})

test('published assets remain available when there are no drafts; missing metadata is not invented', async (t) => {
  const { root, i18n } = await mount(
    t,
    { get: () => Promise.resolve({ data: { ...empty, entity_types: 1 } }) },
    'en-US',
    (url) =>
      Promise.resolve({
        data:
          url === '/entity-types'
            ? [
                {
                  id: 12,
                  name: 'PublishedOnly',
                  status: 'PUBLISHED',
                  current_revision: 4,
                  label_i18n: { 'en-US': 'Published only' },
                },
              ]
            : [],
      }),
  )
  await settle()
  await settle()
  assert.equal(byClass(root, 'work-item').length, 0)
  assert.equal(byClass(root, 'content-name').length, 1)
  assert.ok(textContent(root).includes(i18n.global.t('workbenchDashboard.noDrafts')))
  assert.equal(
    textContent(byClass(root, 'content-version')[0]),
    i18n.global.t('assetWorkbench.publishedRevision', { revision: 4 }),
  )
  assert.equal(
    textContent(byClass(root, 'content-date')[0]),
    i18n.global.t('extractionUi.notRecorded'),
  )
  assert.deepEqual(byClass(root, 'content-name')[0].props.to, {
    name: 'entity-detail',
    params: { id: 12 },
  })
})

test('failed asset previews do not turn into empty drafts or replace aggregate totals', async (t) => {
  const { root, i18n } = await mount(
    t,
    { get: () => Promise.resolve({ data: populated }) },
    'en-US',
    (url) =>
      url === '/entity-types'
        ? Promise.reject({ code: 'KG.SOURCE_UNREACHABLE' })
        : supplemental(url),
  )
  await settle()
  await settle()
  assert.ok(
    textContent(byClass(root, 'continue-panel')[0]).includes(
      i18n.global.t('errors.KG.SOURCE_UNREACHABLE'),
    ),
  )
  assert.ok(
    textContent(byClass(root, 'content-panel')[0]).includes(
      i18n.global.t('workbenchDashboard.contentUnavailable'),
    ),
  )
  assert.equal(byClass(root, 'content-name').length, 0)
  assert.equal(byClass(root, 'work-item').length, 0)
  assert.ok(!textContent(root).includes(i18n.global.t('workbenchDashboard.noDrafts')))
  assert.deepEqual(byClass(root, 'asset-value').map(textContent), [
    '57',
    '58',
    '59',
    '60',
    '61',
    '205',
    '64',
  ])
})
