import assert from 'node:assert/strict'
import { test } from 'node:test'

import { click, find, hasClass, mount, text } from './component-renderer.mjs'
import { load } from './designer-render-harness.mjs'

const inspector = load('views/ontology/designer/components/DesignerInspector.vue', '', false)
const resource = {
  key: '7',
  id: 7,
  label: 'Employee',
  name: 'Employee',
  iri: 'https://example.org/Employee',
  status: 'PUBLISHED',
}
const entity = Object.freeze({
  ...resource,
  kind: 'entity',
  x: 100,
  y: 200,
  domainLabels: Object.freeze(['Workforce']),
})
const properties = Object.freeze(
  [
    ['code', false, 0],
    ['name', true, 1],
    ['remark', true, 0],
  ].map(([name, nullable, min_cardinality]) =>
    Object.freeze({
      name,
      datatype: 'string',
      nullable,
      min_cardinality,
      label_i18n: Object.freeze({ 'en-US': `Property ${name}`, 'zh-CN': `属性${name}` }),
    }),
  ),
)
const inputs = (extra = {}) => ({
  selected: entity,
  properties,
  propertiesLoading: false,
  propertiesError: '',
  resourceContext: 'Pinned resource v3',
  canEdit: true,
  validationSummary: null,
  validationOpen: false,
  ...extra,
})
const button = (ctx, key) =>
  find(ctx.tree, (target) => target.type === 'button' && text(target) === ctx.i18n.global.t(key))[0]
const element = (ctx, name) => find(ctx.tree, (target) => hasClass(target, name))[0]

test('test_inspector_renders_entity_relation_and_domain_identity_without_mutating_inputs', async (t) => {
  const { default: Component } = await inspector
  const removed = []
  const ctx = await mount(t, Component, inputs({ onRemove: (id) => removed.push(id) }))
  const root = find(ctx.tree, (target) => target.props.id === 'designer-inspector')[0]
  assert.equal(root.type, 'aside')
  assert.equal(hasClass(root, 'panel'), true)
  assert.equal(hasClass(root, 'inspector'), true)
  assert.ok(text(element(ctx, 'inspect-kv')).includes('Workforce'))
  assert.ok(
    text(element(ctx, 'inspect-kv')).includes(
      ctx.i18n.global.t('designer.positionValue', { x: 100, y: 200 }),
    ),
  )
  assert.equal(text(element(ctx, 'inspect-iri')), entity.iri)
  await click(button(ctx, 'designer.removeFromCanvas'))
  assert.equal(ctx.props.selected, entity, 'removal is owned by the parent')

  const relation = Object.freeze({
    ...resource,
    kind: 'relation',
    key: 'rel-7',
    label: 'WorksFor',
    name: 'WorksFor',
    domainLabel: 'Employee',
    rangeLabel: '',
  })
  await ctx.update({ selected: relation })
  assert.ok(text(element(ctx, 'inspect-kv')).includes('Employee'))
  assert.ok(text(element(ctx, 'inspect-kv')).includes(ctx.i18n.global.t('common.noneValue')))
  assert.equal(element(ctx, 'inspect-props'), undefined, 'relations do not show entity properties')
  await click(button(ctx, 'designer.removeFromCanvas'))
  assert.deepEqual(removed, [7, 7], 'the parent resolves the current resource reference')

  const domain = Object.freeze({ ...resource, kind: 'domain', key: 'domain-7', memberCount: 3 })
  await ctx.update({ selected: domain })
  assert.ok(text(element(ctx, 'inspect-kv')).includes('3'))
  assert.ok(text(ctx.tree).includes(ctx.i18n.global.t('designer.domainMembersHint')))
  assert.equal(button(ctx, 'designer.removeFromCanvas'), undefined)
  await ctx.update({ selected: null })
  assert.equal(element(ctx, 'inspect-body'), undefined)
  assert.ok(text(ctx.tree).includes(ctx.i18n.global.t('designer.selectNode')))
  assert.equal(entity.domainLabels[0], 'Workforce')
})

test('test_inspector_properties_translate_constraints_and_keep_loading_error_and_empty_distinct', async (t) => {
  const { default: Component } = await inspector
  const ctx = await mount(t, Component, inputs())
  for (const locale of ['en-US', 'zh-CN']) {
    ctx.i18n.global.locale.value = locale
    await ctx.update({})
    const list = element(ctx, 'prop-list')
    assert.equal(list.children.filter((target) => target.type === 'li').length, 3)
    for (const prop of properties) assert.ok(text(list).includes(prop.label_i18n[locale]))
    assert.deepEqual(
      find(list, (target) => hasClass(target, 'prop-constraints')).map(text),
      ['required', 'required', 'optional'].map(
        (constraint) =>
          ctx.i18n.global.t('entityProps.datatypes.string') +
          ctx.i18n.global.t(`assetWorkbench.${constraint}`),
      ),
    )
    assert.equal(
      find(ctx.tree, (target) => target.props.id === 'designer-inspector')[0].props['aria-label'],
      ctx.i18n.global.t('designer.inspector'),
    )
  }
  await ctx.update({
    properties: Object.freeze([Object.freeze({ ...properties[0], label_i18n: null })]),
  })
  assert.ok(
    text(element(ctx, 'prop-list')).includes(ctx.i18n.global.t('enumDictionaries.untranslated')),
  )
  await ctx.update({ propertiesLoading: true, propertiesError: 'failed read' })
  assert.equal(element(ctx, 'prop-list'), undefined, 'loading hides stale properties')
  assert.ok(text(ctx.tree).includes(ctx.i18n.global.t('common.loading')))
  assert.equal(
    find(element(ctx, 'inspect-props-head'), (target) => hasClass(target, 'mono')).length,
    0,
  )
  await ctx.update({ propertiesLoading: false })
  assert.equal(
    element(ctx, 'prop-list'),
    undefined,
    'an error cannot become a successful empty list',
  )
  assert.ok(text(ctx.tree).includes('failed read'))
  await ctx.update({ propertiesError: '', properties: [] })
  assert.equal(element(ctx, 'prop-list'), undefined)
  assert.ok(text(element(ctx, 'inspect-props')).includes(ctx.i18n.global.t('common.empty')))
  assert.equal(properties.length, 3)
})

test('test_inspector_validation_preserves_four_states_zero_counts_and_parent_controlled_toggle', async (t) => {
  const { default: Component } = await inspector
  const events = []
  const ctx = await mount(
    t,
    Component,
    inputs({ 'onUpdate:validationOpen': (open) => events.push(open) }),
  )
  const counts = () =>
    find(element(ctx, 'validation-readouts'), (target) => target.type === 'strong').map(text)
  assert.deepEqual(counts(), ['—', '—', '—', '—'])
  assert.ok(text(ctx.tree).includes(ctx.i18n.global.t('studio.validationPending')))
  await click(button(ctx, 'report.results'))
  assert.deepEqual(events, [true])
  assert.equal(button(ctx, 'report.results').props['aria-expanded'], false)
  const summary = Object.freeze({ pass: 0, violation: 2, na: 3, not_run: 4 })
  await ctx.update({ validationSummary: summary, validationOpen: true })
  assert.deepEqual(counts(), ['0', '2', '3', '4'])
  for (const locale of ['en-US', 'zh-CN']) {
    ctx.i18n.global.locale.value = locale
    await ctx.update({})
    const entries = element(ctx, 'validation-readouts').children.filter(
      (target) => target.type === 'div',
    )
    assert.deepEqual(
      entries.map((target) => target.props.style['--state']),
      [
        'var(--status-pass)',
        'var(--status-violation)',
        'var(--status-na)',
        'var(--status-not-run)',
      ],
    )
    for (const state of ['PASS', 'VIOLATION', 'NA', 'NOT_RUN'])
      assert.ok(
        text(element(ctx, 'validation-readouts')).includes(
          ctx.i18n.global.t(`report.states.${state}`),
        ),
      )
  }
  await click(button(ctx, 'report.results'))
  assert.deepEqual(events, [true, false])
  assert.equal(ctx.props.validationOpen, true)
  await ctx.update({ validationSummary: null })
  assert.deepEqual(counts(), ['—', '—', '—', '—'])
  assert.equal(summary.pass, 0)
})

test('test_inspector_close_and_editability_are_parent_events_and_reactive_props', async (t) => {
  const { default: Component } = await inspector
  const events = []
  const ctx = await mount(
    t,
    Component,
    inputs({
      canEdit: false,
      onClose: () => events.push('close'),
      onRemove: (id) => events.push(['remove', id]),
    }),
  )
  assert.equal(button(ctx, 'designer.removeFromCanvas').props.disabled, true)
  await click(button(ctx, 'common.close'))
  assert.deepEqual(events, ['close'])
  assert.ok(element(ctx, 'inspect-body'), 'the parent decides when to hide the inspector')
  await ctx.update({ canEdit: true, resourceContext: 'Frozen resource v2' })
  assert.equal(button(ctx, 'designer.removeFromCanvas').props.disabled, false)
  assert.equal(text(element(ctx, 'resource-context')), 'Frozen resource v2')
  await click(button(ctx, 'designer.removeFromCanvas'))
  assert.deepEqual(events, ['close', ['remove', 7]])
  assert.equal(ctx.props.selected, entity)
})
