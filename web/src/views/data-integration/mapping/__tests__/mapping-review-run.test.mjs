import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { test } from 'node:test'

import { createPinia } from 'pinia'
import { h, nextTick } from 'vue'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'

import {
  click,
  find,
  hasClass,
  text,
} from '../../../ontology/designer/__tests__/component-renderer.mjs'
import { load, root } from '../../../ontology/designer/__tests__/designer-render-harness.mjs'
import { mount } from './mapping-editors-renderer.mjs'

// Actual SFC/FormField/InputNumber/Input/Button and the existing host renderer.
// This does not cover browser focus, native disabled-event suppression or CSS layout.
const panel = load('views/data-integration/mapping/components/MappingReviewRunPanel.vue', '', false)
function freeze(value) {
  if (value && typeof value === 'object') {
    Object.values(value).forEach(freeze)
    Object.freeze(value)
  }
  return value
}
const preview = freeze({
  onto_version: 6,
  summary: { entity_count: 0, relation_count: 0, error_count: 3 },
  entities: [
    {
      entity_type: 'Employee',
      table: 'employees',
      rows: [
        {
          row_index: 0,
          source_key: 0,
          cells: [
            { target_attr: 'zero', source_field: 'amount', value: 0, status: 'ok' },
            { target_attr: 'flag', source_field: 'enabled', value: false, status: 'empty' },
            { target_attr: 'name', source_field: 'label', value: null, status: 'error' },
            { target_attr: 'custom', source_field: 'custom', value: 'next', status: 'future' },
          ],
        },
      ],
      errors: [{ code: 'KG.FIELD_INVALID', field: 'name' }, { level: 'ENTITY' }],
    },
  ],
  relations: [
    {
      relation_type: 'WorksFor',
      table: 'employment',
      mode: 'FK',
      rows: [{ row_index: 0 }],
      errors: [{ code: 'KG.RELATION_INVALID' }],
    },
  ],
})
const cleanPreview = freeze({ onto_version: 6, summary: {}, entities: [], relations: [] })
const revision = freeze({ revision: 4, onto_version: 6 })
const result = (id, graphId = null, status = 'PARTIAL') =>
  freeze({
    run: { id, status },
    graph_revision: graphId === null ? null : { id: graphId, run_id: id },
  })
function inputs(extra = {}) {
  return {
    mode: 'review',
    sampleLimit: 20,
    namespace: 'https://example.org/kg/',
    canWrite: true,
    isPublished: false,
    readOnly: false,
    canSaveDraft: true,
    hasDatasource: true,
    working: false,
    preview: null,
    resultErrorCount: 0,
    currentPreviewIsClean: false,
    entityCount: 2,
    relationCount: 1,
    ontologyStatus: 'PUBLISHED',
    ontologyRevision: 9,
    ontologyIri: 'https://example.org/ontology/',
    canPublish: false,
    canRun: false,
    publishedRevision: null,
    runResult: null,
    ...extra,
  }
}
const button = (ctx, key) =>
  find(ctx.tree, (node) => node.type === 'button' && text(node) === ctx.i18n.global.t(key))[0]
const control = (ctx, type) =>
  find(ctx.tree, (node) => node.type === 'input' && node.props.type === type)[0]
const settle = async () => {
  await new Promise((resolve) => setImmediate(resolve))
  await nextTick()
}
async function change(target, value) {
  assert.ok(target)
  assert.equal(Boolean(target.props.disabled), false)
  target.value = value
  if (target.props.onInput) target.props.onInput({ target })
  else {
    const listeners = target.listeners.get('input') ?? []
    assert.ok(listeners.length, 'the input v-model directive registered its listener')
    for (const listener of listeners) listener({ target })
  }
  await settle()
}
async function mountedPanel(t, values, rules = {}) {
  const { default: Component, FormContainer } = await panel
  const model = { sampleLimit: values.sampleLimit, namespace: values.namespace }
  const Wrapper = {
    inheritAttrs: false,
    setup:
      (_, { attrs }) =>
      () =>
        h(FormContainer, { model, rules, submitting: attrs.working }, () => h(Component, attrs)),
  }
  return mount(t, Wrapper, values)
}

test('test_review_inputs_emit_without_mutation_and_keep_parent_form_paths', async (t) => {
  const events = []
  const validated = []
  const ctx = await mountedPanel(
    t,
    inputs({
      'onUpdate:sampleLimit': (value) => events.push(['limit', value]),
      onPreview: () => events.push(['preview']),
    }),
    { sampleLimit: { required: true, validator: () => validated.push('sampleLimit') && true } },
  )
  assert.ok(text(ctx.tree).includes(ctx.i18n.global.t('dataAccess.mapping.previewNotRun')))
  assert.equal(find(ctx.tree, (node) => hasClass(node, 'stat-card')).length, 0)
  const input = control(ctx, 'number')
  assert.equal(input.props.min, 1)
  assert.equal(input.props.max, 100)
  assert.equal(input.props['aria-required'], true)
  await change(input, '27')
  await change(input, '')
  await click(button(ctx, 'dataAccess.mapping.runPreview'))
  assert.deepEqual(events, [['limit', 27], ['limit', null], ['preview']])
  assert.deepEqual(validated, ['sampleLimit', 'sampleLimit'])
  assert.equal(ctx.props.sampleLimit, 20)
  await ctx.update({ sampleLimit: 31 })
  assert.equal(control(ctx, 'number').props.value, 31)
})

test('test_review_permission_and_loading_gates_preserve_published_preview_access', async (t) => {
  const events = []
  const ctx = await mountedPanel(t, inputs({ onPreview: () => events.push('preview') }))
  for (const state of [
    { canWrite: false },
    { canWrite: true, hasDatasource: false },
    { hasDatasource: true, canSaveDraft: false },
    { canSaveDraft: true, working: true },
  ]) {
    await ctx.update(state)
    assert.equal(button(ctx, 'dataAccess.mapping.runPreview').props.disabled, true)
  }
  assert.equal(button(ctx, 'dataAccess.mapping.runPreview').props['aria-busy'], true)
  assert.equal(
    control(ctx, 'number').props.disabled,
    true,
    'parent submitting context crosses the panel',
  )
  assert.deepEqual(events, [])
  await ctx.update({ isPublished: true, readOnly: true, canSaveDraft: false, working: false })
  await click(button(ctx, 'dataAccess.mapping.runPreview'))
  assert.deepEqual(events, ['preview'])
})

test('test_review_snapshot_cells_corrections_and_clear_follow_only_parent_props', async (t) => {
  const events = []
  const before = structuredClone(preview)
  const ctx = await mountedPanel(
    t,
    inputs({
      preview,
      resultErrorCount: 3,
      onCorrectField: (...args) => events.push(['field', ...args]),
      onCorrectRelation: (...args) => events.push(['relation', ...args]),
    }),
  )
  const stats = find(ctx.tree, (node) => hasClass(node, 'stat-card'))
  assert.deepEqual(
    stats.map((node) => text(find(node, (child) => child.type === 'strong')[0])),
    ['0', '0', '3', '6'],
  )
  assert.ok(text(ctx.tree).includes('Employee · employees'))
  const cells = find(ctx.tree, (node) => node.type === 'td')
  assert.deepEqual(cells.slice(0, 4).map(text), ['1', '0', '0', 'false'])
  assert.equal(cells[4].props.title, ctx.i18n.global.t('dataAccess.mapping.cellStatus.error'))
  assert.equal(cells[5].props.title, 'future')
  assert.ok(text(cells[4]).includes(ctx.i18n.global.t('dataAccess.mapping.nullValue')))
  const corrections = find(
    ctx.tree,
    (node) =>
      node.type === 'button' &&
      text(node).includes(ctx.i18n.global.t('extractionUi.correctField', { field: 'name' })),
  )
  assert.equal(corrections.length, 2)
  for (const target of corrections) await click(target)
  await click(
    find(
      ctx.tree,
      (node) =>
        node.type === 'button' &&
        text(node) === ctx.i18n.global.t('extractionUi.correctField', { field: 'WorksFor' }),
    )[0],
  )
  assert.deepEqual(events, [
    ['field', 'Employee', 'employees', 'name'],
    ['field', 'Employee', 'employees', 'name'],
    ['relation', 'WorksFor', 'employment'],
  ])
  assert.equal(ctx.props.preview, preview)
  assert.deepEqual(preview, before)
  await ctx.update({ readOnly: true })
  assert.equal(
    find(ctx.tree, (node) => node.type === 'td' && hasClass(node, 'cell-error'))[0].children.some(
      (node) => node.type === 'button',
    ),
    false,
  )
  assert.equal(
    find(ctx.tree, (node) => node.type === 'button').length,
    1,
    'only the preview action remains',
  )
  await ctx.update({ preview: null, resultErrorCount: 0 })
  assert.equal(find(ctx.tree, (node) => node.type === 'td').length, 0)
  assert.equal(find(ctx.tree, (node) => hasClass(node, 'stat-card')).length, 0)
  assert.ok(text(ctx.tree).includes(ctx.i18n.global.t('dataAccess.mapping.previewNotRun')))
})

test('test_publish_alert_precedence_and_permissions_are_supplied_by_parent', async (t) => {
  const events = []
  const ctx = await mountedPanel(
    t,
    inputs({ mode: 'run', onPublish: () => events.push('publish') }),
  )
  for (const [state, message] of [
    [{ ontologyStatus: 'DRAFT', preview }, 'publishOntologyFirst'],
    [{ ontologyStatus: 'PUBLISHED', preview: null }, 'previewBeforePublish'],
    [{ preview, resultErrorCount: 3, currentPreviewIsClean: false }, 'fixErrorsBeforePublish'],
  ]) {
    await ctx.update(state)
    assert.ok(text(ctx.tree).includes(ctx.i18n.global.t(`dataAccess.mapping.${message}`)))
    assert.equal(button(ctx, 'dataAccess.mapping.publishMapping').props.disabled, true)
  }
  await ctx.update({ preview: cleanPreview, resultErrorCount: 0, currentPreviewIsClean: true })
  assert.equal(
    button(ctx, 'dataAccess.mapping.publishMapping').props.disabled,
    true,
    'clean display alone cannot authorize publishing',
  )
  await ctx.update({ canPublish: true, working: true })
  assert.equal(button(ctx, 'dataAccess.mapping.publishMapping').props.disabled, true)
  assert.equal(button(ctx, 'dataAccess.mapping.publishMapping').props['aria-busy'], true)
  await ctx.update({ working: false })
  await click(button(ctx, 'dataAccess.mapping.publishMapping'))
  assert.deepEqual(events, ['publish'])
  assert.equal(ctx.props.isPublished, false)
  assert.equal(ctx.props.publishedRevision, null)
})

test('test_frozen_run_display_inputs_and_navigation_events_keep_parent_ownership', async (t) => {
  const events = []
  const validated = []
  const ctx = await mountedPanel(
    t,
    inputs({
      mode: 'run',
      isPublished: true,
      readOnly: true,
      publishedRevision: revision,
      'onUpdate:namespace': (value) => events.push(['namespace', value]),
      onRun: () => events.push(['run']),
      onViewRunHistory: (id) => events.push(['history', id]),
      onViewGraph: (id) => events.push(['graph', id]),
    }),
    { namespace: { required: true, validator: () => validated.push('namespace') && true } },
  )
  ctx.i18n.global.setLocaleMessage(
    'zh-CN',
    JSON.parse(await readFile(path.join(root, 'web/src/locales/zh-CN.json'), 'utf8')),
  )
  for (const locale of ['en-US', 'zh-CN']) {
    ctx.i18n.global.locale.value = locale
    await nextTick()
    assert.ok(
      text(ctx.tree).includes(
        ctx.i18n.global.t('dataAccess.mapping.mappingPublished', {
          revision: 4,
          ontologyRevision: 6,
        }),
      ),
    )
  }
  ctx.i18n.global.locale.value = 'en-US'
  await nextTick()
  assert.equal(button(ctx, 'dataAccess.mapping.startRun').props.disabled, true)
  assert.equal(button(ctx, 'dataAccess.mapping.viewRunHistory'), undefined)
  const namespace = control(ctx, 'text')
  assert.equal(namespace.props['aria-required'], true)
  assert.equal(namespace.props.placeholder, ctx.props.ontologyIri)
  await change(namespace, 'https://example.org/next/')
  assert.deepEqual(validated, ['namespace'])
  assert.equal(ctx.props.namespace, 'https://example.org/kg/')
  await ctx.update({ canRun: true, namespace: 'https://example.org/next/', working: true })
  assert.equal(button(ctx, 'dataAccess.mapping.startRun').props.disabled, true)
  assert.equal(control(ctx, 'text').props.disabled, true)
  await ctx.update({ working: false })
  await click(button(ctx, 'dataAccess.mapping.startRun'))
  assert.equal(ctx.props.runResult, null)
  await ctx.update({ runResult: result(12) })
  assert.ok(
    text(ctx.tree).includes(
      ctx.i18n.global.t('dataAccess.mapping.runStatus', {
        status: ctx.i18n.global.t('runs.statuses.PARTIAL'),
      }),
    ),
  )
  assert.ok(text(ctx.tree).includes(ctx.i18n.global.t('dataAccess.mapping.noGraphRevision')))
  assert.equal(button(ctx, 'page.graphBrowse'), undefined)
  await click(button(ctx, 'dataAccess.mapping.viewRunHistory'))
  await ctx.update({ runResult: result(13, 77, 'SUCCESS') })
  await click(button(ctx, 'dataAccess.mapping.viewRunHistory'))
  await click(button(ctx, 'page.graphBrowse'))
  assert.deepEqual(events, [
    ['namespace', 'https://example.org/next/'],
    ['run'],
    ['history', 12],
    ['history', 13],
    ['graph', 77],
  ])
  assert.equal(ctx.props.publishedRevision, revision)
  assert.deepEqual(
    revision,
    { revision: 4, onto_version: 6 },
    'live ontology rev.9 cannot replace the frozen rev.6',
  )
  await ctx.update({ runResult: null, publishedRevision: null })
  assert.equal(find(ctx.tree, (node) => node.type === 'input' || node.type === 'button').length, 0)
  assert.equal(find(ctx.tree, (node) => hasClass(node, 'run-result')).length, 0)
})

test('failed run distinguishes a retained graph from this run publication', async (t) => {
  const events = []
  const ctx = await mountedPanel(
    t,
    inputs({
      mode: 'run',
      isPublished: true,
      publishedRevision: revision,
      runResult: { run: { id: 42, status: 'FAILED' }, graph_revision: { id: 76, run_id: 41 } },
      onViewGraph: (id) => events.push(id),
    }),
  )
  assert.equal(button(ctx, 'page.graphBrowse'), undefined)
  assert.ok(text(ctx.tree).includes(ctx.i18n.global.t('dataAccess.mapping.noGraphRevision')))
  assert.ok(
    text(ctx.tree).includes(
      ctx.i18n.global.t('dataAccess.mapping.retainedResult', { run: 41, graph: 76 }),
    ),
  )
  await click(button(ctx, 'dataAccess.mapping.viewRetainedResult'))
  assert.deepEqual(events, [76])
  await ctx.update({ runResult: result(43, 77, 'SUCCESS') })
  assert.equal(button(ctx, 'dataAccess.mapping.viewRetainedResult'), undefined)
  await click(button(ctx, 'page.graphBrowse'))
  assert.deepEqual(events, [76, 77])
})

test('test_parent_run_command_and_routes_use_current_ids_and_preserve_return_context', async (t) => {
  const calls = []
  const mapping = {
    id: 1,
    name: 'Mapping1',
    ontology_id: 1,
    status: 'PUBLISHED',
    current_revision: 4,
    edit_revision: 3,
  }
  const ontology = {
    id: 1,
    name: 'People',
    status: 'PUBLISHED',
    current_revision: 9,
    iri: 'https://example.org/ontology/',
  }
  const { default: Page } = await load(
    'views/data-integration/mapping/MappingWorkbenchPage.vue',
    `
      step.value = 5
      mappings.value = ${JSON.stringify([mapping])}
      selectedMappingId.value = 1
      selectedOntologyId.value = 1
      selectedDatasourceId.value = 2
      namespace.value = '  https://example.org/run/  '
      publishedRevision.value = { id: 91, mapping_id: 1, revision: 4, onto_version: 6, entity_maps: [], rel_maps: [] }
      runResult.value = ${JSON.stringify(result(41, 76))}
    `,
    false,
    {
      '@/api/mappings': { mappingsApi: { list: async () => [mapping] } },
      '@/api/ontology': { ontologyApi: { list: async () => [ontology] } },
      '@/api/datasources': { datasourcesApi: { list: async () => [] }, metadataApi: {} },
      '@/api/entity-types': { entityTypesApi: { list: async () => [] } },
      '@/api/relations': { relationsApi: { list: async () => [] } },
      '@/api/extraction': {
        extractionApi: {
          start: async (payload) => {
            calls.push(payload)
            return result(42, 77, 'SUCCESS')
          },
        },
      },
    },
  )
  const pinia = createPinia()
  pinia.state.value.auth = { user: { id: 1, role: 'EDITOR' } }
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: Page },
      { path: '/runs', name: 'extraction-runs', component: { render: () => null } },
      { path: '/graph', name: 'graph-browse', component: { render: () => null } },
    ],
  })
  const kbReturn = '/data-integration?source=2'
  await router.push({ path: '/', query: { mapping: '1', datasource: '2', step: '5', kbReturn } })
  const ctx = await mount(t, { render: () => h(RouterView) }, {}, [pinia, router])
  await settle()
  await click(button(ctx, 'dataAccess.mapping.startRun'))
  await settle()
  assert.deepEqual(calls, [
    { mapping_revision_id: 91, datasource_id: 2, namespace: 'https://example.org/run/' },
  ])
  await click(button(ctx, 'dataAccess.mapping.viewRunHistory'))
  await settle()
  assert.equal(router.currentRoute.value.name, 'extraction-runs')
  assert.deepEqual(router.currentRoute.value.query, { run: '42', kbReturn })
  await router.push({ path: '/', query: { mapping: '1', datasource: '2', step: '5', kbReturn } })
  await settle()
  await click(button(ctx, 'page.graphBrowse'))
  await settle()
  assert.equal(router.currentRoute.value.name, 'graph-browse')
  assert.deepEqual(router.currentRoute.value.query, { graph: '76', kbReturn })
})
