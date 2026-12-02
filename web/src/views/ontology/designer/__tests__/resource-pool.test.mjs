import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { test } from 'node:test'

import { createPinia } from 'pinia'
import { createRenderer, h, shallowReactive } from 'vue'
import { createI18n } from 'vue-i18n'
import { createMemoryHistory, createRouter } from 'vue-router'

import { deferred, settle } from '../../../../testing/view-harness.mjs'
import { load, root } from './designer-render-harness.mjs'

function node(type, text = '') {
  return {
    type,
    text,
    props: {},
    style: {},
    children: [],
    parent: null,
    value: '',
    listeners: {},
    addEventListener(event, handler) {
      ;(this.listeners[event] ??= []).push(handler)
    },
    getRootNode: () => null,
    focus() {
      this.focusCount = (this.focusCount ?? 0) + 1
    },
    get dataset() {
      return { selection: this.props['data-selection'] }
    },
    getBoundingClientRect: () => ({
      left: 0,
      top: 0,
      right: 1200,
      bottom: 700,
      width: 1200,
      height: 700,
    }),
    querySelector(selector) {
      return this.querySelectorAll(selector)[0] ?? null
    },
    querySelectorAll(selector) {
      return find(this, (child) =>
        selector.startsWith('.')
          ? hasClass(child, selector.slice(1))
          : selector === '[data-selection]'
            ? child.props['data-selection'] !== undefined
            : child.type === selector,
      )
    },
    get parentElement() {
      return this.parent
    },
  }
}
// Support Vue's real input v-model directive in a host renderer, without a browser.
globalThis.Document ??= class Document {}
globalThis.ShadowRoot ??= class ShadowRoot {}
const renderer = createRenderer({
  createElement: (type) => node(type),
  createText: (text) => node('#text', text),
  createComment: (text) => node('#comment', text),
  setText: (target, text) => (target.text = text),
  setElementText(target, text) {
    target.text = text
    target.children = []
  },
  parentNode: (target) => target.parent,
  nextSibling: (target) =>
    target.parent?.children[target.parent.children.indexOf(target) + 1] ?? null,
  insert(target, parent, anchor) {
    if (target.parent) target.parent.children.splice(target.parent.children.indexOf(target), 1)
    target.parent = parent
    const index = anchor ? parent.children.indexOf(anchor) : -1
    if (index < 0) parent.children.push(target)
    else parent.children.splice(index, 0, target)
  },
  remove(target) {
    if (target.parent) target.parent.children.splice(target.parent.children.indexOf(target), 1)
    target.parent = null
  },
  patchProp: (target, key, _previous, value) => (target.props[key] = value),
})
function find(tree, predicate) {
  return [tree, ...tree.children.flatMap((child) => find(child, predicate))].filter(predicate)
}
function text(tree) {
  return (tree.type === '#comment' ? '' : tree.text) + tree.children.map(text).join('')
}
function hasClass(target, name) {
  return String(target.props.class ?? '')
    .split(' ')
    .includes(name)
}
function pool(tree) {
  return find(tree, (target) => target.props.id === 'designer-resources')[0]
}
function item(tree, label, name = 'on') {
  return find(
    pool(tree),
    (target) => target.type === 'button' && hasClass(target, name) && text(target).includes(label),
  )[0]
}
async function dispatch(target, event, value) {
  assert.ok(target, `rendered control for ${event} exists`)
  // Match native disabled controls; real UiButton forwards disabled to this element.
  if (target.props.disabled) return
  if (value !== undefined) target.value = value
  const args = { target, preventDefault() {}, stopPropagation() {} }
  for (const listener of target.listeners[event.slice(2).toLowerCase()] ?? []) listener(args)
  const handlers = target.props[event]
  for (const handler of Array.isArray(handlers) ? handlers : [handlers]) handler?.(args)
  await settle()
}
async function mount(t, Component, props = {}, slots = {}, role = 'EDITOR', providers = []) {
  const inputs = shallowReactive(props)
  const tree = node('root')
  const i18n = createI18n({
    legacy: false,
    locale: 'en-US',
    messages: Object.fromEntries(
      await Promise.all(
        ['en-US', 'zh-CN'].map(async (locale) => [
          locale,
          JSON.parse(await readFile(path.join(root, `web/src/locales/${locale}.json`), 'utf8')),
        ]),
      ),
    ),
  })
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/', component: { render: () => null } }],
  })
  await router.push('/')
  const pinia = createPinia()
  pinia.state.value.auth = { user: { id: 1, role, username: 'test_actor', status: 'ACTIVE' } }
  const app = renderer
    .createApp({ render: () => h(Component, inputs, slots) })
    .use(i18n)
    .use(router)
    .use(pinia)
  for (const [key, value] of providers) app.provide(key, value)
  app.mount(tree)
  t.after(() => app.unmount())
  await settle()
  return { tree, props: inputs, i18n }
}
function freeze(value) {
  if (value && typeof value === 'object') {
    Object.values(value).forEach(freeze)
    Object.freeze(value)
  }
  return value
}
const category = (kind, id, label, extra = {}) => ({
  kind,
  label: kind,
  items: [{ id, label, status: 'PUBLISHED', unconfigured: false, canAdd: true, ...extra }],
})
const poolComponent = load('views/ontology/designer/components/ResourcePool.vue', '', false)

test('test_resource_pool_locale_search_and_frozen_props_update_the_real_rendered_controls', async (t) => {
  const { default: Component } = await poolComponent
  const ctx = await mount(t, Component, {
    canvasCategories: freeze([category('type', 7, 'Employee')]),
    availableCategories: freeze([category('type', 8, 'Department')]),
    canvasTotal: 1,
    selectedKey: null,
    search: '',
    busy: false,
    frozen: false,
  })
  for (const locale of ['en-US', 'zh-CN']) {
    ctx.i18n.global.locale.value = locale
    await settle()
    assert.equal(pool(ctx.tree).props['aria-label'], ctx.i18n.global.t('designer.resourcePool'))
    const input = find(pool(ctx.tree), (target) => target.type === 'input')[0]
    assert.equal(input.props['aria-label'], ctx.i18n.global.t('designerUi.searchResources'))
    assert.ok(text(pool(ctx.tree)).includes(ctx.i18n.global.t('designerUi.workingHint')))
  }
  ctx.props.search = 'Employee'
  ctx.props.frozen = true
  await settle()
  assert.equal(find(pool(ctx.tree), (target) => target.type === 'input')[0].value, 'Employee')
  assert.equal(find(pool(ctx.tree), (target) => hasClass(target, 'addable')).length, 0)
  assert.ok(text(pool(ctx.tree)).includes(ctx.i18n.global.t('designerUi.frozenHint')))
})

test('test_resource_pool_emits_typed_identity_and_search_without_mutating_props', async (t) => {
  const { default: Component } = await poolComponent
  const canvasCategories = freeze([
    category('type', 7, 'Employee'),
    category('relation', 7, 'WorksFor', { unconfigured: true }),
    category('domain', 7, 'Company'),
  ])
  const availableCategories = freeze([category('type', 8, 'Department')])
  const before = structuredClone({ canvasCategories, availableCategories })
  const events = []
  const ctx = await mount(t, Component, {
    canvasCategories,
    availableCategories,
    canvasTotal: 3,
    selectedKey: 'rel-7',
    search: '',
    busy: false,
    frozen: false,
    onSelect: (...args) => events.push(['select', ...args]),
    onAdd: (...args) => events.push(['add', ...args]),
    'onUpdate:search': (value) => events.push(['search', value]),
  })
  assert.equal(hasClass(item(ctx.tree, 'WorksFor'), 'active'), true)
  assert.equal(hasClass(item(ctx.tree, 'Employee'), 'active'), false)
  assert.equal(hasClass(item(ctx.tree, 'Company'), 'active'), false)
  assert.ok(
    text(item(ctx.tree, 'WorksFor')).includes(ctx.i18n.global.t('designer.legendUnconfigured')),
  )
  for (const label of ['Employee', 'WorksFor', 'Company'])
    await dispatch(item(ctx.tree, label), 'onClick')
  await dispatch(item(ctx.tree, 'Department', 'addable'), 'onClick')
  await dispatch(
    find(pool(ctx.tree), (target) => target.type === 'input')[0],
    'onInput',
    'employee',
  )
  assert.deepEqual(events, [
    ['select', 'type', 7],
    ['select', 'relation', 7],
    ['select', 'domain', 7],
    ['add', 'type', 8],
    ['search', 'employee'],
  ])
  assert.equal(ctx.props.search, '', 'search is controlled by the parent')
  assert.deepEqual({ canvasCategories, availableCategories }, before)
  ctx.props.selectedKey = 'domain-7'
  await settle()
  assert.equal(hasClass(item(ctx.tree, 'Company'), 'active'), true)
  assert.equal(hasClass(item(ctx.tree, 'WorksFor'), 'active'), false)
})

test('test_resource_pool_busy_and_unpublished_domain_block_add_but_keep_selection', async (t) => {
  const { default: Component } = await poolComponent
  const events = []
  const ctx = await mount(t, Component, {
    canvasCategories: freeze([category('type', 1, 'Employee')]),
    availableCategories: freeze([
      category('type', 2, 'Department'),
      category('relation', 3, 'WorksFor'),
      category('domain', 4, 'DraftDomain', { canAdd: false }),
      category('domain', 5, 'PublishedDomain'),
    ]),
    canvasTotal: 1,
    selectedKey: null,
    search: '',
    busy: true,
    frozen: false,
    onSelect: (...args) => events.push(['select', ...args]),
    onAdd: (...args) => events.push(['add', ...args]),
  })
  for (const target of find(pool(ctx.tree), (target) => hasClass(target, 'addable'))) {
    assert.equal(target.props.disabled, true)
    await dispatch(target, 'onClick')
  }
  await dispatch(item(ctx.tree, 'Employee'), 'onClick')
  assert.deepEqual(events, [['select', 'type', 1]])
  ctx.props.busy = false
  await settle()
  assert.equal(item(ctx.tree, 'DraftDomain', 'addable').props.disabled, true)
  for (const label of ['Department', 'WorksFor', 'PublishedDomain'])
    await dispatch(item(ctx.tree, label, 'addable'), 'onClick')
  assert.deepEqual(events.slice(1), [
    ['add', 'type', 2],
    ['add', 'relation', 3],
    ['add', 'domain', 5],
  ])
  ctx.props.frozen = true
  await settle()
  assert.equal(find(pool(ctx.tree), (target) => hasClass(target, 'addable')).length, 0)
  assert.ok(text(pool(ctx.tree)).includes(ctx.i18n.global.t('designerUi.frozenHint')))
  await dispatch(item(ctx.tree, 'Employee'), 'onClick')
  assert.deepEqual(events.at(-1), ['select', 'type', 1])
})

const resource = (id, name, revision = 1) => ({
  id,
  name,
  iri: `https://example.org/${name}`,
  label_i18n: { 'en-US': name, 'zh-CN': `资源${id}` },
  status: 'PUBLISHED',
  current_revision: revision,
  edit_revision: 7,
  working_draft_id: `ontology:${id}:working`,
})
async function designer(t, role = 'EDITOR', extra = {}) {
  const writes = []
  const detailReads = []
  const joins = deferred()
  const refs = new Map([
    [1, [10, 20]],
    [2, [12]],
  ])
  const types = [resource(10, 'Employee'), resource(11, 'Department'), resource(12, 'Project')]
  types[1].label_i18n = { 'zh-CN': '部门' }
  const domains = [
    resource(30, 'Workforce'),
    resource(31, 'Organization', 2),
    resource(32, 'DraftDomain', 0),
  ]
  const frozen = {
    resource_id: 10,
    revision: 1,
    snapshot: {
      ...resource(10, 'FrozenEmployee'),
      kind: 'ENTITY',
      datatype_props: [],
      resource_refs: [],
      parent_ids: [],
    },
  }
  const {
    default: Component,
    messageKey,
    dialogKey,
  } = await load('views/ontology/designer/DesignerPage.vue', '', false, {
    '@/api/ontology': {
      ontologyApi: {
        list: async () => [resource(1, 'OntologyOne'), resource(2, 'OntologyTwo')],
        get: async (id) => resource(id, id === 1 ? 'OntologyOne' : 'OntologyTwo'),
        refs: async (id) =>
          refs.get(id).map((resource_id) => ({ id: resource_id, resource_id, pinned_revision: 1 })),
        getCanvas: async () => ({ positions: { 10: { x: 100, y: 100 } } }),
        addRef: async (...args) => {
          writes.push(['add', ...args])
          refs.get(args[0]).push(args[1])
        },
        addDomainMembers: async (...args) => {
          writes.push(['domain', ...args])
          await joins.promise
          refs.get(args[0]).push(11)
        },
        saveCanvas: async (...args) => writes.push(['layout', ...args]),
        removeRef: async (ontologyId, refId, revision) => {
          writes.push(['remove', ontologyId, refId, revision])
          refs.set(
            ontologyId,
            refs.get(ontologyId).filter((id) => id !== refId),
          )
        },
      },
    },
    '@/api/entity-types': {
      entityTypesApi: {
        list: async () => types,
        get: async (id, signal) => {
          detailReads.push([id, signal])
          return extra.getType
            ? extra.getType(id, signal)
            : { ...types.find((type) => type.id === id), data_props: [] }
        },
      },
    },
    '@/api/relations': {
      relationsApi: {
        list: async () => [resource(20, 'Unconfigured'), resource(21, 'Related')],
        get: async (id) => ({
          ...resource(id, 'Unconfigured'),
          domain_spec: { type_id: 10 },
          range_spec: { type_id: 11 },
        }),
      },
    },
    '@/api/domains': {
      domainsApi: {
        list: async () => domains,
        members: async (id) => [{ resource_id: id === 30 ? 10 : 11 }],
      },
    },
    '@/api/ontology-history': {
      ontologyHistoryApi: {
        contents: async () => ({ resources: [{ resource_id: 10, revision: 1 }], rules: [] }),
        resource: async () => frozen,
      },
    },
  })
  const providers = [
    [messageKey, { success() {}, error() {}, warning() {}, info() {} }],
    [dialogKey, { warning() {} }],
  ]
  return { ...(await mount(t, Component, {}, {}, role, providers)), writes, joins, detailReads }
}

function inspector(tree) {
  return find(tree, (target) => target.props.id === 'designer-inspector')[0]
}
function inspectorButton(ctx, key) {
  return find(
    inspector(ctx.tree),
    (target) => target.type === 'button' && text(target) === ctx.i18n.global.t(key),
  )[0]
}

test('test_designer_inspector_close_reopen_and_remove_use_parent_selection_focus_and_revision', async (t) => {
  const ctx = await designer(t)
  await dispatch(item(ctx.tree, 'Employee'), 'onClick')
  const body = find(ctx.tree, (target) => hasClass(target, 'body'))[0]
  assert.equal(inspector(ctx.tree).parent, body, 'the aside stays a direct canvas sibling')
  assert.ok(text(inspector(ctx.tree)).includes('Employee'))
  const selectedNode = find(ctx.tree, (target) => target.props['data-selection'] === '10')[0]
  const beforeFocus = selectedNode.focusCount ?? 0
  await dispatch(inspectorButton(ctx, 'common.close'), 'onClick')
  assert.equal(inspector(ctx.tree), undefined)
  assert.equal(
    selectedNode.focusCount,
    beforeFocus + 1,
    'the parent requests focus on the selected node',
  )
  assert.equal(hasClass(item(ctx.tree, 'Employee'), 'active'), true)
  await dispatch(
    find(ctx.tree, (target) => target.props['aria-controls'] === 'designer-inspector')[0],
    'onClick',
  )
  assert.ok(text(inspector(ctx.tree)).includes('Employee'))
  assert.deepEqual(
    ctx.detailReads.map(([id]) => id),
    [10],
    'reopening does not request a new detail',
  )
  const results = () => inspectorButton(ctx, 'report.results')
  assert.equal(results().props['aria-expanded'], false)
  await dispatch(results(), 'onClick')
  assert.equal(results().props['aria-expanded'], true)
  assert.ok(find(ctx.tree, (target) => hasClass(target, 'validation')).length)
  await dispatch(results(), 'onClick')
  assert.equal(results().props['aria-expanded'], false)
  await dispatch(item(ctx.tree, 'Unconfigured'), 'onClick')
  assert.ok(text(inspector(ctx.tree)).includes('Unconfigured'))
  assert.equal(find(inspector(ctx.tree), (target) => hasClass(target, 'inspect-props')).length, 0)
  await dispatch(inspectorButton(ctx, 'designer.removeFromCanvas'), 'onClick')
  assert.deepEqual(ctx.writes, [['remove', 1, 20, 7]])
  assert.equal(item(ctx.tree, 'Unconfigured'), undefined)
})

test('test_designer_inspector_identity_and_frozen_transition_reject_obsolete_live_properties', async (t) => {
  const late = deferred()
  const ctx = await designer(t, 'EDITOR', {
    getType: (id) =>
      id === 10
        ? late.promise
        : {
            ...resource(id, 'Project'),
            data_props: [{ name: 'projectCode', datatype: 'string', nullable: false }],
          },
  })
  await dispatch(item(ctx.tree, 'Employee'), 'onClick')
  assert.ok(text(inspector(ctx.tree)).includes(ctx.i18n.global.t('common.loading')))
  await dispatch(find(pool(ctx.tree), (target) => target.type === 'select')[0], 'onChange', 2)
  await dispatch(item(ctx.tree, 'Project'), 'onClick')
  assert.equal(ctx.detailReads[0][1].aborted, true)
  assert.ok(text(inspector(ctx.tree)).includes('projectCode'))
  late.resolve({
    ...resource(10, 'Employee'),
    data_props: [{ name: 'obsoleteCode', datatype: 'string', nullable: false }],
  })
  await settle()
  assert.ok(text(inspector(ctx.tree)).includes('projectCode'))
  assert.equal(text(inspector(ctx.tree)).includes('obsoleteCode'), false)
  await dispatch(find(pool(ctx.tree), (target) => target.type === 'select')[1], 'onChange', 1)
  await dispatch(item(ctx.tree, 'FrozenEmployee'), 'onClick')
  assert.ok(text(inspector(ctx.tree)).includes('FrozenEmployee'))
  assert.ok(
    text(inspector(ctx.tree)).includes(
      ctx.i18n.global.t('designerUi.frozenResource', { revision: 1 }),
    ),
  )
  assert.equal(text(inspector(ctx.tree)).includes('projectCode'), false)
  assert.equal(inspectorButton(ctx, 'designer.removeFromCanvas').props.disabled, true)
  await dispatch(inspectorButton(ctx, 'designer.removeFromCanvas'), 'onClick')
  assert.deepEqual(ctx.writes, [])
  assert.deepEqual(
    ctx.detailReads.map(([id]) => id),
    [10, 12],
    'frozen inspection never reads live details',
  )
  await dispatch(find(pool(ctx.tree), (target) => target.type === 'select')[1], 'onChange', 0)
  assert.ok(
    text(inspector(ctx.tree)).includes('Project'),
    'working selection is restored by the parent',
  )
  assert.ok(text(inspector(ctx.tree)).includes('projectCode'))
  assert.ok(
    text(inspector(ctx.tree)).includes(
      ctx.i18n.global.t('designerUi.livePinnedResource', { revision: 1 }),
    ),
  )
})

test('test_designer_inspector_viewer_can_inspect_and_close_but_cannot_remove', async (t) => {
  const ctx = await designer(t, 'VIEWER')
  await dispatch(item(ctx.tree, 'Employee'), 'onClick')
  assert.equal(inspectorButton(ctx, 'designer.removeFromCanvas').props.disabled, true)
  await dispatch(inspectorButton(ctx, 'designer.removeFromCanvas'), 'onClick')
  await dispatch(inspectorButton(ctx, 'common.close'), 'onClick')
  assert.equal(inspector(ctx.tree), undefined)
  assert.deepEqual(ctx.writes, [])
})

test('test_designer_resource_pool_selection_filter_and_reopen_use_parent_state', async (t) => {
  const ctx = await designer(t)
  assert.equal(pool(ctx.tree).type, 'aside')
  await dispatch(item(ctx.tree, 'Employee'), 'onClick')
  assert.equal(hasClass(item(ctx.tree, 'Employee'), 'active'), true)
  assert.ok(find(ctx.tree, (target) => target.props.id === 'designer-inspector').length)
  await dispatch(item(ctx.tree, 'Unconfigured'), 'onClick')
  assert.equal(hasClass(item(ctx.tree, 'Unconfigured'), 'active'), true)
  assert.equal(hasClass(item(ctx.tree, 'Employee'), 'active'), false)
  assert.ok(
    text(item(ctx.tree, 'Unconfigured')).includes(ctx.i18n.global.t('designer.legendUnconfigured')),
  )
  await dispatch(item(ctx.tree, 'Workforce'), 'onClick')
  assert.equal(hasClass(item(ctx.tree, 'Workforce'), 'active'), true)
  const input = () => find(pool(ctx.tree), (target) => target.type === 'input')[0]
  await dispatch(input(), 'onInput', '  eMpLoYeE ')
  assert.equal(find(pool(ctx.tree), (target) => hasClass(target, 'pool-item')).length, 1)
  assert.equal(text(find(pool(ctx.tree), (target) => hasClass(target, 'pool-count'))[0]), '3')
  await dispatch(find(pool(ctx.tree), (target) => hasClass(target, 'panel-close'))[0], 'onClick')
  assert.equal(pool(ctx.tree), undefined)
  await dispatch(
    find(ctx.tree, (target) => target.props['aria-controls'] === 'designer-resources')[0],
    'onClick',
  )
  assert.equal(input().value, '  eMpLoYeE ')
  assert.equal(find(pool(ctx.tree), (target) => hasClass(target, 'pool-item')).length, 1)
  await dispatch(input(), 'onInput', '')
  assert.ok(
    text(item(ctx.tree, 'Department', 'addable')).includes(
      ctx.i18n.global.t('enumDictionaries.untranslated'),
    ),
  )
  ctx.i18n.global.locale.value = 'zh-CN'
  await settle()
  assert.ok(text(item(ctx.tree, '部门', 'addable')).includes('部门'))
  assert.deepEqual(ctx.writes, [])
})

test('test_designer_resource_pool_add_keeps_parent_edit_revision_and_domain_freeze_contract', async (t) => {
  const ctx = await designer(t)
  await dispatch(item(ctx.tree, 'Project', 'addable'), 'onClick')
  assert.deepEqual(ctx.writes[0], ['add', 1, 12, undefined, 7])
  assert.equal(ctx.writes[1][0], 'layout')
  assert.ok(item(ctx.tree, 'Project'))
  assert.equal(item(ctx.tree, 'Project', 'addable'), undefined)
  assert.equal(item(ctx.tree, 'DraftDomain', 'addable').props.disabled, true)
  await dispatch(item(ctx.tree, 'Organization', 'addable'), 'onClick')
  assert.deepEqual(ctx.writes[2], [
    'domain',
    1,
    { domain_id: 31, domain_revision: 2, if_edit_match: 7 },
  ])
  assert.equal(item(ctx.tree, 'Department', 'addable').props.disabled, true)
  await dispatch(item(ctx.tree, 'Department', 'addable'), 'onClick')
  assert.equal(ctx.writes.length, 3, 'an in-flight parent write blocks another add')
  ctx.joins.resolve()
  await settle()
  assert.ok(item(ctx.tree, '11'), 'the untranslated canvas name retains its resource ID fallback')
  assert.equal(item(ctx.tree, 'Department', 'addable'), undefined)
  assert.ok(item(ctx.tree, 'Organization'))
  assert.equal(ctx.writes[3][0], 'layout')
})

test('test_designer_resource_pool_identity_and_frozen_revision_stay_parent_controlled', async (t) => {
  const ctx = await designer(t)
  await dispatch(item(ctx.tree, 'Employee'), 'onClick')
  const identity = find(pool(ctx.tree), (target) => target.type === 'select')[0]
  await dispatch(identity, 'onChange', 2)
  assert.ok(item(ctx.tree, 'Project'))
  assert.equal(item(ctx.tree, 'Employee'), undefined)
  assert.equal(find(pool(ctx.tree), (target) => hasClass(target, 'active')).length, 0)
  const version = find(pool(ctx.tree), (target) => target.type === 'select')[1]
  await dispatch(version, 'onChange', 1)
  assert.ok(item(ctx.tree, 'FrozenEmployee'))
  assert.equal(find(pool(ctx.tree), (target) => hasClass(target, 'addable')).length, 0)
  assert.ok(text(pool(ctx.tree)).includes(ctx.i18n.global.t('designerUi.frozenHint')))
  await dispatch(item(ctx.tree, 'FrozenEmployee'), 'onClick')
  assert.equal(hasClass(item(ctx.tree, 'FrozenEmployee'), 'active'), true)
  await dispatch(find(pool(ctx.tree), (target) => target.type === 'select')[1], 'onChange', 0)
  assert.ok(item(ctx.tree, 'Project'))
  assert.ok(item(ctx.tree, 'Employee', 'addable'))
  assert.deepEqual(ctx.writes, [])
})

test('test_designer_resource_pool_viewer_can_inspect_but_cannot_add', async (t) => {
  const ctx = await designer(t, 'VIEWER')
  await dispatch(item(ctx.tree, 'Employee'), 'onClick')
  assert.equal(hasClass(item(ctx.tree, 'Employee'), 'active'), true)
  for (const target of find(pool(ctx.tree), (target) => hasClass(target, 'addable'))) {
    assert.equal(target.props.disabled, true)
    await dispatch(target, 'onClick')
  }
  assert.deepEqual(ctx.writes, [])
})
