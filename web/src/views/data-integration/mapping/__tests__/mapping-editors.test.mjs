import assert from 'node:assert/strict'
import { test } from 'node:test'

import { h, nextTick } from 'vue'

import {
  click,
  find,
  hasClass,
  text,
} from '../../../ontology/designer/__tests__/component-renderer.mjs'
import { load } from '../../../ontology/designer/__tests__/designer-render-harness.mjs'
import { mount } from './mapping-editors-renderer.mjs'

// Real editors/FormField/Input/Button; the existing harness substitutes UiSelect.
// This host tree does not emulate native disabled events, focus, or CSS layout.
const entityEditor = load(
  'views/data-integration/mapping/components/EntityMappingEditor.vue',
  '',
  false,
)
const relationEditor = load(
  'views/data-integration/mapping/components/RelationMappingEditor.vue',
  '',
  false,
)
function freeze(value) {
  if (value && typeof value === 'object') {
    Object.values(value).forEach(freeze)
    Object.freeze(value)
  }
  return value
}
const options = (...values) => values.map((value) => ({ label: value, value }))
function entityProps(extra = {}) {
  return {
    map: freeze({
      localId: 41,
      entity_type: 'Employee',
      schema: 'main',
      table: 'employees',
      field_maps: ['code', 'name'].map((target_attr, index) => ({
        target_attr,
        source_field: target_attr,
        transform: 'IDENTITY',
        null_policy: index === 1 ? 'DEFAULT' : 'SKIP',
        default_value: index === 1 ? 'Unknown' : null,
      })),
      key_fields: ['id'],
      incremental_field: null,
      match_keys: [],
      fusion: null,
    }),
    index: 3,
    entityIri: 'https://example.org/Employee',
    entityOptions: options('Employee', 'Company'),
    tableValue: 'main.employees',
    tableOptions: options('main.employees', 'main.companies'),
    hasTable: true,
    columns: [],
    fieldOptions: options('code', 'name', 'display_name'),
    transformOptions: options('IDENTITY', 'UPPER'),
    nullPolicyOptions: options('SKIP', 'DEFAULT'),
    incrementalOptions: options('id'),
    readOnly: false,
    working: false,
    focusedField: '41:name',
    ...extra,
  }
}
function relationProps(extra = {}) {
  return {
    map: freeze({
      localId: 73,
      relation_type: 'WorksFor',
      mode: 'FK',
      table: 'employees',
      schema: 'main',
      fk_field: 'company_id',
      ...Object.fromEntries(
        ['source', 'target'].flatMap((side) => [
          [`${side}_field`, `${side}_id`],
          [`${side}_ref_table`, `${side}_table`],
          [`${side}_ref_field`, 'id'],
          [`${side}_type_field`, `${side}_kind`],
          [`${side}_via_table`, 'lookup'],
          [`${side}_via_field`, `${side}_lookup_id`],
          [`${side}_via_ref_field`, 'id'],
          [
            `${side}_candidates`,
            [0, 1].map((index) => ({
              field: `${side}_${index}`,
              ref_table: `${side}_table_${index}`,
              when: `${side}_kind_${index}`,
              ref_entity_type: 'Employee',
            })),
          ],
        ]),
      ),
      attributes: [],
    }),
    index: 4,
    relationOptions: options('WorksFor'),
    modeOptions: options('FK', 'JOIN'),
    tableValue: 'main.employees',
    tableOptions: options('main.employees'),
    fieldOptions: options('company_id', 'source_id', 'target_id', 'next_id'),
    refTableOptions: options('lookup', 'source_table', 'target_table', 'companies'),
    sourceCandidateOptions: options('source_0', 'source_1', 'source_next'),
    targetCandidateOptions: options('target_0', 'target_1', 'target_next'),
    readOnly: false,
    working: false,
    ...extra,
  }
}
async function editor(t, module, values, rules = {}) {
  const { default: Component, FormContainer } = await module
  const collection = values.map.entity_type ? 'entityMaps' : 'relationMaps'
  const model = { [collection]: Array.from({ length: values.index + 1 }, () => null) }
  model[collection][values.index] = values.map
  const Wrapper = {
    inheritAttrs: false,
    setup:
      (_, { attrs }) =>
      () =>
        h(FormContainer, { model, rules }, () => h(Component, attrs)),
  }
  let cleanup
  const ctx = await mount({ after: (value) => (cleanup = value) }, Wrapper, values)
  let disposed = false
  ctx.unmount = () => {
    if (!disposed) cleanup()
    disposed = true
  }
  t.after(ctx.unmount)
  return ctx
}
const controls = (tree) => find(tree, (node) => ['select', 'input', 'button'].includes(node.type))
const field = (ctx, label) => {
  const target = find(
    ctx.tree,
    (node) =>
      hasClass(node, 'ui-field') &&
      find(node, (child) => hasClass(child, 'ui-field-label-text')).some(
        (child) => text(child) === label,
      ),
  )[0]
  assert.ok(target, `field ${label} exists`)
  return controls(target)[0]
}
async function change(target, value) {
  assert.ok(target)
  assert.equal(Boolean(target.props.disabled), false)
  if (target.type === 'select') {
    assert.equal(typeof target.props.onChange, 'function')
    target.props.onChange({ target: { value } })
  } else {
    target.value = value
    const listeners = target.listeners.get('input') ?? []
    assert.ok(listeners.length, 'the real input v-model directive registered its listener')
    for (const listener of listeners) listener({ target })
  }
  await nextTick()
}
const button = (ctx, key, tree = ctx.tree) =>
  find(tree, (node) => node.type === 'button' && text(node) === ctx.i18n.global.t(key))[0]

test('test_entity_field_patches_preserve_props_and_original_form_indices', async (t) => {
  const events = []
  const validated = []
  const paths = ['source_field', 'transform', 'null_policy', 'default_value'].map(
    (name) => `entityMaps.3.field_maps.1.${name}`,
  )
  const rules = Object.fromEntries(
    paths.map((path) => [path, { required: true, validator: () => validated.push(path) && true }]),
  )
  const values = entityProps({ onUpdateField: (...args) => events.push(args) })
  const before = structuredClone(values.map)
  const ctx = await editor(t, entityEditor, values, rules)
  const row = find(ctx.tree, (node) => node.type === 'tr' && hasClass(node, 'focused-field'))[0]
  assert.ok(text(row).includes('name'))
  const inputs = controls(row)
  assert.ok(inputs.every((input) => input.props['aria-required'] === true))
  const firstRow = find(ctx.tree, (node) => node.type === 'tr' && text(node).includes('code'))[0]
  assert.ok(controls(firstRow).every((input) => !input.props['aria-required']))
  await change(inputs[0], null)
  await change(inputs[1], 'UPPER')
  await change(inputs[2], 'SKIP')
  await change(inputs[3], 'Fallback')
  assert.deepEqual(events, [
    [1, { source_field: null }],
    [1, { transform: 'UPPER' }],
    [1, { null_policy: 'SKIP' }],
    [1, { default_value: 'Fallback' }],
  ])
  // The select substitute forwards field attributes but does not run validation.
  assert.deepEqual(validated, [paths[3]])
  assert.equal(ctx.props.map, values.map)
  assert.deepEqual(values.map, before)
  assert.equal(controls(row).length, 4, 'the parent still owns the DEFAULT policy')
  const updated = freeze({
    ...values.map,
    field_maps: [values.map.field_maps[0], { ...values.map.field_maps[1], null_policy: 'SKIP' }],
  })
  await ctx.update({ map: updated })
  assert.equal(controls(row).length, 3, 'a parent prop update removes the default-value control')
})

test('test_editor_refs_register_remove_hidden_rows_and_clear_on_unmount', async (t) => {
  const rows = new Map()
  const notifications = []
  const ctx = await editor(
    t,
    entityEditor,
    entityProps({
      onFieldRow: (key, element) => {
        notifications.push([key, element])
        if (element) rows.set(key, element)
        else rows.delete(key)
      },
    }),
  )
  assert.deepEqual([...rows.keys()].sort(), ['41:code', '41:name'])
  assert.ok([...rows.values()].every((row) => row.type === 'tr'))
  await ctx.update({ hasTable: false })
  assert.equal(rows.size, 0)
  for (const key of ['41:code', '41:name'])
    assert.ok(notifications.some(([id, element]) => id === key && element === null))
  await ctx.update({ hasTable: true })
  assert.equal(rows.size, 2)
  ctx.unmount()
  assert.equal(rows.size, 0)

  const relationRows = new Map()
  const relation = await editor(
    t,
    relationEditor,
    relationProps({
      onRelationRow: (id, element) => {
        if (element) relationRows.set(id, element)
        else relationRows.delete(id)
      },
    }),
  )
  assert.equal(relationRows.get(73)?.type, 'section')
  relation.unmount()
  assert.equal(relationRows.size, 0)
})

test('test_relation_fk_and_join_emit_patches_and_candidate_actions_without_mutating_props', async (t) => {
  const events = []
  const validated = []
  const endpointChanges = [
    ['field', 'next_id'],
    ['ref_table', 'companies'],
    ['ref_field', 'company_key'],
    ['type_field', 'kind'],
    ['via_table', 'companies'],
    ['via_field', 'lookup_key'],
  ]
  const paths = ['source', 'target'].flatMap((side) => [
    ...endpointChanges.map(([name]) => `relationMaps.4.${side}_${name}`),
    ...['field', 'ref_table', 'when'].map((name) => `relationMaps.4.${side}_candidates.1.${name}`),
  ])
  const rules = Object.fromEntries(
    paths.map((path) => [path, { required: true, validator: () => validated.push(path) && true }]),
  )
  const values = relationProps({
    onUpdateMap: (patch) => events.push(['map', patch]),
    onAddCandidate: (...args) => events.push(['add', ...args]),
    onRemoveCandidate: (...args) => events.push(['remove', ...args]),
    onUpdateCandidate: (...args) => events.push(['candidate', ...args]),
  })
  const before = structuredClone(values.map)
  const ctx = await editor(t, relationEditor, values, rules)
  await change(field(ctx, ctx.i18n.global.t('dataAccess.mapping.foreignKeyField')), 'next_id')
  await change(field(ctx, ctx.i18n.global.t('dataAccess.mapping.relationMode')), 'JOIN')
  assert.deepEqual(events, [
    ['map', { fk_field: 'next_id' }],
    ['map', { mode: 'JOIN' }],
  ])
  assert.equal(find(ctx.tree, (node) => hasClass(node, 'candidate-row')).length, 0)
  assert.deepEqual(values.map, before)
  const joined = freeze({ ...values.map, mode: 'JOIN' })
  await ctx.update({ map: joined })
  events.length = 0
  const endpoints = find(ctx.tree, (node) => hasClass(node, 'endpoint-card'))
  assert.equal(endpoints.length, 2)
  for (const [index, side] of ['source', 'target'].entries()) {
    const endpoint = endpoints[index]
    assert.equal(
      text(find(endpoint, (node) => node.type === 'strong')[0]),
      ctx.i18n.global.t(`dataAccess.mapping.${side}Endpoint`),
    )
    const endpointControls = controls(endpoint).slice(0, 6)
    assert.ok(endpointControls.every((input) => input.props['aria-required'] === true))
    for (const [fieldIndex, [name, value]] of endpointChanges.entries()) {
      const control = endpointControls[fieldIndex]
      assert.equal(
        control.type === 'input' ? control.value : control.props.value,
        joined[`${side}_${name}`],
      )
      await change(endpointControls[fieldIndex], value)
    }
    await change(endpointControls[0], null)
    await change(endpointControls[4], null)
    const candidates = find(endpoint, (node) => hasClass(node, 'candidate-row'))
    assert.equal(candidates.length, 2)
    const inputs = controls(candidates[1])
    assert.ok(inputs.slice(0, 3).every((input) => input.props['aria-required'] === true))
    assert.ok(controls(candidates[0]).every((input) => !input.props['aria-required']))
    assert.deepEqual(
      inputs[0].children.filter((node) => node.type === 'option').map((node) => node.props.value),
      values[`${side}CandidateOptions`].map((option) => option.value),
    )
    await change(inputs[0], `${side}_next`)
    await change(inputs[1], 'companies')
    await change(inputs[2], 'Company')
    await click(button(ctx, 'dataAccess.mapping.removeCandidate', candidates[1]))
    await click(button(ctx, 'dataAccess.mapping.addCandidate', endpoint))
  }
  assert.deepEqual(
    events,
    ['source', 'target'].flatMap((side) => [
      ...endpointChanges.map(([name, value]) => ['map', { [`${side}_${name}`]: value }]),
      ['map', { [`${side}_field`]: null }],
      ['map', { [`${side}_via_table`]: null }],
      ['candidate', side, 1, { field: `${side}_next` }],
      ['candidate', side, 1, { ref_table: 'companies' }],
      ['candidate', side, 1, { when: 'Company' }],
      ['remove', side, 1],
      ['add', side],
    ]),
  )
  assert.deepEqual(
    validated,
    ['source', 'target'].flatMap((side) => [
      ...['ref_field', 'type_field', 'via_field'].map((name) => `relationMaps.4.${side}_${name}`),
      `relationMaps.4.${side}_candidates.1.when`,
    ]),
  )
  assert.equal(ctx.props.map, joined)
  assert.deepEqual(joined, { ...before, mode: 'JOIN' })
  assert.equal(find(ctx.tree, (node) => hasClass(node, 'candidate-row')).length, 4)
})

test('test_relation_parent_updates_preserve_independent_via_gates_and_associative_fields', async (t) => {
  const events = []
  const joined = freeze({ ...relationProps().map, mode: 'JOIN', source_via_table: null })
  const ctx = await editor(
    t,
    relationEditor,
    relationProps({ map: joined, onUpdateAttribute: (...args) => events.push(args) }),
  )
  const endpoints = () => find(ctx.tree, (node) => hasClass(node, 'endpoint-card'))
  const viaDisabled = () =>
    endpoints().map((endpoint) => Boolean(controls(endpoint)[5].props.disabled))
  assert.deepEqual(viaDisabled(), [true, false])
  const associative = freeze({
    ...joined,
    mode: 'ASSOCIATIVE',
    source_via_table: 'lookup',
    target_via_table: null,
    source_candidates: [],
    target_candidates: [joined.target_candidates[1]],
    attributes: [{ attr: 'role', field: 'company_id' }],
  })
  await ctx.update({ map: associative })
  assert.deepEqual(viaDisabled(), [false, true])
  assert.deepEqual(
    endpoints().map((endpoint) => find(endpoint, (node) => hasClass(node, 'candidate-row')).length),
    [0, 1],
  )
  const attribute = field(ctx, 'role')
  assert.equal(attribute.props.value, 'company_id')
  await change(attribute, 'next_id')
  await change(attribute, null)
  assert.deepEqual(events, [
    [0, 'next_id'],
    [0, ''],
  ])
  assert.equal(associative.attributes[0].field, 'company_id')
  await ctx.update({ map: freeze({ ...associative, mode: 'FK' }) })
  assert.equal(endpoints().length, 0)
  assert.equal(find(ctx.tree, (node) => hasClass(node, 'attribute-row')).length, 0)
  await ctx.update({ map: joined })
  assert.deepEqual(viaDisabled(), [true, false])
})

test('test_read_only_and_working_disable_entity_and_fk_join_relation_controls', async (t) => {
  for (const [module, values] of [
    [entityEditor, entityProps()],
    [relationEditor, relationProps()],
    [relationEditor, relationProps({ map: freeze({ ...relationProps().map, mode: 'JOIN' }) })],
  ]) {
    const removals = []
    const ctx = await editor(t, module, { ...values, onRemove: (id) => removals.push(id) })
    assert.ok(controls(ctx.tree).length > 1)
    assert.ok(controls(ctx.tree).every((node) => !node.props.disabled))
    for (const state of [
      { readOnly: true, working: false },
      { readOnly: false, working: true },
    ]) {
      await ctx.update(state)
      assert.ok(
        controls(ctx.tree).every((node) => node.props.disabled),
        JSON.stringify(state),
      )
      if (state.readOnly) assert.equal(button(ctx, 'common.delete'), undefined)
      else assert.equal(button(ctx, 'common.delete').props.disabled, true)
    }
    assert.deepEqual(removals, [])
    await ctx.update({ readOnly: false, working: false })
    assert.ok(controls(ctx.tree).every((node) => !node.props.disabled))
    await click(button(ctx, 'common.delete'))
    assert.deepEqual(removals, [values.map.localId])
    assert.equal(ctx.props.map, values.map)
  }
})
