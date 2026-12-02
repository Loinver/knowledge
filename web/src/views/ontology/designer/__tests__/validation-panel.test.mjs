import assert from 'node:assert/strict'
import { test } from 'node:test'

import { h, nextTick } from 'vue'

import { click, find, hasClass, mount, text } from './component-renderer.mjs'
import { load } from './designer-render-harness.mjs'

const panel = load('views/ontology/designer/components/ValidationPanel.vue', '', false)
const button = load('components/ui/UiButton.vue', '', false)
const report = Object.freeze({
  report_id: 1,
  scope: 'ontology',
  target_id: 1,
  target_revision: 3,
  summary: Object.freeze({ pass: 1, violation: 1, na: 1, not_run: 1 }),
})
const results = Object.freeze(
  ['PASS', 'VIOLATION', 'NA', 'NOT_RUN'].map((state, index) =>
    Object.freeze({ check_code: `A0${index + 1}`, state, focus_node: null, message: null }),
  ),
)

test('test_validation_panel_renders_four_states_and_reacts_to_locale_and_parent_props', async (t) => {
  const { default: Component } = await panel
  const events = []
  const ctx = await mount(t, Component, {
    report,
    results,
    loading: false,
    error: '',
    onClose: () => events.push('close'),
  })
  const labels = () => find(ctx.tree, (target) => hasClass(target, 'check-tag'))
  const summary = () => find(ctx.tree, (target) => hasClass(target, 'validation-summary'))[0]
  for (const locale of ['en-US', 'zh-CN']) {
    ctx.i18n.global.locale.value = locale
    await nextTick()
    assert.deepEqual(
      labels().map((target) => text(target).trim()),
      results.map((item) => ctx.i18n.global.t(`report.states.${item.state}`)),
    )
    assert.deepEqual(
      labels().map((target) => target.props.style['--dot']),
      [
        'var(--status-pass)',
        'var(--status-violation)',
        'var(--status-na)',
        'var(--status-not-run)',
      ],
    )
    assert.equal(
      text(summary()),
      ctx.i18n.global.t('designer.validationSummary', { pass: 1, violation: 1, na: 1, notRun: 1 }),
    )
    assert.ok(text(ctx.tree).includes(ctx.i18n.global.t('report.checks.A01')))
    assert.ok(text(ctx.tree).includes(ctx.i18n.global.t('common.close')))
  }
  await click(find(ctx.tree, (target) => hasClass(target, 'validation-close'))[0])
  assert.deepEqual(events, ['close'])
  assert.equal(ctx.props.report, report, 'closing is a parent event, not a prop mutation')

  const replacement = Object.freeze({
    ...report,
    report_id: 2,
    summary: Object.freeze({ pass: 0, violation: 0, na: 0, not_run: 2 }),
  })
  await ctx.update({
    report: replacement,
    results: Object.freeze([
      Object.freeze({ check_code: 'A99', state: 'NOT_RUN', message: 'unavailable' }),
      Object.freeze({ check_code: 'A99', state: 'NOT_RUN', message: 'pending' }),
    ]),
  })
  assert.equal(labels().length, 2, 'repeated check codes keep both results')
  assert.ok(text(ctx.tree).includes('A99'))
  assert.ok(text(ctx.tree).includes('unavailable'))
  assert.equal(
    text(summary()),
    ctx.i18n.global.t('designer.validationSummary', { pass: 0, violation: 0, na: 0, notRun: 2 }),
  )
  assert.equal(report.summary.pass, 1, 'the previous report remains unchanged')
})

test('test_validation_panel_loading_error_and_clearing_do_not_render_a_pass', async (t) => {
  const { default: Component } = await panel
  const ctx = await mount(t, Component, { report: null, results: [], loading: true, error: '' })
  const states = () => find(ctx.tree, (target) => hasClass(target, 'check-tag'))
  assert.equal(states().length, 0)
  assert.equal(
    text(find(ctx.tree, (target) => target.props.role === 'status')[0]),
    ctx.i18n.global.t('common.loading'),
  )
  await ctx.update({ report, results, error: 'binding mismatch' })
  assert.equal(states().length, 0, 'the error takes precedence over stale results')
  assert.ok(
    text(find(ctx.tree, (target) => target.props.role === 'alert')[0]).includes('binding mismatch'),
  )
  assert.equal(find(ctx.tree, (target) => target.props.role === 'status').length, 0)
  await ctx.update({ report: null, results: [], loading: false, error: '' })
  assert.equal(states().length, 0)
  assert.equal(find(ctx.tree, (target) => hasClass(target, 'validation-summary')).length, 0)
  assert.equal(find(ctx.tree, (target) => target.props.role === 'alert').length, 0)
})

test('test_ui_button_real_primitive_renders_disabled_loading_slots_and_updated_props', async (t) => {
  const { default: Component } = await button
  let clicks = 0
  const ctx = await mount(
    t,
    Component,
    {
      disabled: false,
      loading: false,
      variant: 'outline',
      attrType: 'submit',
      onClick: () => clicks++,
    },
    (i18n) => ({
      default: () => i18n.global.t('common.save'),
      icon: () => h('i', { 'data-test-icon': true }),
    }),
  )
  const rendered = () => find(ctx.tree, (target) => target.type === 'button')[0]
  for (const locale of ['en-US', 'zh-CN']) {
    ctx.i18n.global.locale.value = locale
    await ctx.update({ size: locale === 'en-US' ? 'small' : 'large' })
    assert.equal(text(rendered()), ctx.i18n.global.t('common.save'))
    assert.equal(rendered().props.type, 'submit')
    assert.equal(rendered().props['data-variant'], 'outline')
    assert.equal(find(ctx.tree, (target) => target.props['data-test-icon']).length, 1)
    await click(rendered())
  }
  assert.equal(clicks, 2)
  await ctx.update({ loading: true })
  assert.equal(rendered().props.disabled, true)
  assert.equal(rendered().props['aria-busy'], true)
  assert.equal(find(ctx.tree, (target) => hasClass(target, 'ui-spinner')).length, 1)
  await ctx.update({ loading: false, disabled: true, variant: 'ghost', attrType: 'button' })
  assert.equal(rendered().props.disabled, true)
  assert.equal(rendered().props['aria-busy'], undefined)
  assert.equal(rendered().props.type, 'button')
  assert.equal(rendered().props['data-variant'], 'ghost')
  assert.equal(find(ctx.tree, (target) => hasClass(target, 'ui-spinner')).length, 0)
  await ctx.update({ disabled: false })
  assert.equal(rendered().props.disabled, false)
  await click(rendered())
  assert.equal(clicks, 3)
})
