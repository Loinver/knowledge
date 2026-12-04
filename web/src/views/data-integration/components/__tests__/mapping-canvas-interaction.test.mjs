import assert from 'node:assert/strict'
import { test } from 'node:test'

import { mount, settle } from '../../../../testing/view-harness.mjs'

const context = {
  ontology_id: 1,
  ontology_revision: null,
  frozen: false,
  types: [
    {
      id: 1,
      kind: 'ENTITY',
      name: 'Person',
      iri: 'urn:Person',
      label_i18n: null,
      properties: ['name'],
    },
  ],
}
const entity = {
  entity_type: 'Person',
  table: 'people',
  field_maps: [{ target_attr: 'name', source_field: 'name' }],
}

async function setup(t, props = {}) {
  const original = globalThis.ResizeObserver
  let resize
  globalThis.ResizeObserver = class {
    constructor(callback) {
      resize = callback
    }
    observe() {}
    disconnect() {}
  }
  const view = await mount(
    'views/data-integration/components/MappingTypeCanvas.vue',
    {},
    'diagram,detail,detailMaps,detailState,detailIssues,selectNode,isSelected,nodeState,nodeLabel,revealNode,closeDetail,zoom,offset,viewport,wheel,keyboard,query,filter,kind,contextKeys,filtered,reset,short',
    '/',
    undefined,
    'EDITOR',
    {
      context,
      entityMaps: [entity, { ...entity, table: 'contractors' }],
      relationMaps: [],
      ...props,
    },
  )
  t.after(() => {
    view.stop()
    if (original) globalThis.ResizeObserver = original
    else delete globalThis.ResizeObserver
  })
  return { ...view, resize }
}

test('canvas selection follows the exact source map when the form changes focus', async (t) => {
  const { vm } = await setup(t)
  vm.selectNode(vm.diagram.nodes.find((node) => node.mapIndex === 1))
  assert.equal(vm.detailMaps[0].value.table, 'contractors')
  vm.$.props.selectedKey = 'ENTITY:urn:Person'
  vm.$.props.selectedMapIndex = 0
  await settle()
  assert.equal(vm.detailMaps[0].value.table, 'people')
  vm.$.props.selectedMapIndex = undefined
  await settle()
  assert.equal(vm.detailMaps.length, 2)
  vm.closeDetail()
  vm.$.props.selectedKey = undefined
  await settle()
  assert.equal(vm.detail, undefined)
})

test('source selection isolates its status and issues, then restores the triggering focus', async (t) => {
  const issue = { kind: 'ENTITY', name: 'Person', mapIndex: 1, message: 'invalid field' }
  const { vm } = await setup(t, { issues: [issue] })
  const sources = vm.diagram.nodes.filter((node) => node.mapIndex !== undefined)
  vm.selectNode(sources[0])
  assert.equal(vm.detailState, 'CONFIGURED')
  assert.deepEqual(vm.detailIssues, [])
  assert.deepEqual(
    vm.diagram.nodes.filter(vm.isSelected).map((node) => node.id),
    [sources[0].id],
  )
  vm.selectNode(sources[1])
  assert.equal(vm.nodeState(sources[1]), 'ISSUE')
  assert.equal(vm.detailState, 'ISSUE')
  assert.deepEqual(vm.detailIssues, [issue])
  let focused = false
  vm.viewport = {
    querySelectorAll: () => [
      {
        dataset: { nodeId: sources[1].id },
        focus: () => {
          focused = true
        },
      },
    ],
  }
  await vm.closeDetail()
  assert.equal(vm.detail, undefined)
  assert.equal(focused, true)
})

test('relation filters retain endpoint context and form focus reveals a hidden selection', async (t) => {
  const relation = {
    id: 2,
    kind: 'RELATION',
    name: 'Knows',
    iri: 'urn:Knows',
    source_iri: 'urn:Person',
    target_iri: 'urn:Person',
    properties: [],
  }
  const { vm } = await setup(t, { context: { ...context, types: [...context.types, relation] } })
  vm.kind = 'RELATION'
  await settle()
  assert.equal(vm.filtered.length, 1)
  assert.deepEqual([...vm.contextKeys], ['ENTITY:urn:Person'])
  assert.equal(vm.diagram.nodes.filter((node) => node.mapIndex !== undefined).length, 0)
  assert.equal(vm.diagram.edges.length, 2)
  vm.query = 'unmatched'
  await settle()
  vm.$.props.selectedKey = 'ENTITY:urn:Person'
  vm.$.props.selectedMapIndex = 1
  await settle()
  assert.equal(vm.query, '')
  assert.equal(vm.kind, 'ALL')
  assert.equal(vm.detailMaps[0].value.table, 'contractors')
  assert.equal(vm.diagram.nodes.filter(vm.isSelected).length, 1)
  vm.$.props.selectedKey = undefined
  await settle()
  assert.equal(vm.detail, undefined)
})

test('node focus reveals offscreen nodes and same-size observations preserve pan and zoom', async (t) => {
  const { vm, resize } = await setup(t, { executionStatus: 'RUNNING' })
  resize([{ contentRect: { width: 390, height: 440 } }])
  vm.zoom = 1
  vm.offset = { x: -2000, y: -2000 }
  const target = vm.diagram.nodes.find((node) => node.mapIndex === undefined)
  vm.revealNode(target)
  assert.equal(target.x + vm.offset.x, 20)
  assert.equal(target.y + vm.offset.y, 20)
  const offset = { ...vm.offset }
  resize([{ contentRect: { width: 390, height: 440 } }])
  assert.equal(vm.zoom, 1)
  assert.deepEqual(vm.offset, offset)
  assert.match(vm.nodeLabel(target), /Per-type processing state not recorded/)
})

test('ordinary wheel pans, modified wheel zooms, keyboard and reset remain usable', async (t) => {
  const { vm } = await setup(t)
  const initial = vm.zoom
  const previous = { ...vm.offset }
  vm.wheel({ deltaMode: 0, deltaX: 32, deltaY: 48 })
  assert.equal(vm.zoom, initial)
  assert.deepEqual(vm.offset, { x: previous.x - 32, y: previous.y - 48 })
  vm.viewport = { getBoundingClientRect: () => ({ left: 0, top: 0 }) }
  vm.wheel({ deltaMode: 0, deltaX: 0, deltaY: -80, ctrlKey: true, clientX: 100, clientY: 100 })
  assert.ok(vm.zoom > initial)
  let prevented = 0
  const x = vm.offset.x
  vm.keyboard({ key: 'ArrowRight', preventDefault: () => prevented++ })
  assert.equal(vm.offset.x, x - 40)
  assert.equal(prevented, 1)
  vm.query = 'unmatched'
  await settle()
  assert.equal(vm.diagram.nodes.length, 0)
  vm.reset()
  await settle()
  assert.equal(vm.diagram.nodes.length, 3)
  assert.ok(vm.short('这是一个很长的中文实体类型名称以及更多文字').length < 20)
})
