import assert from 'node:assert/strict'
import { test } from 'node:test'

import { nextTick } from 'vue'

import { find, hasClass, mount, text } from './component-renderer.mjs'
import { load } from './designer-render-harness.mjs'

const scene = load('views/ontology/designer/components/DesignerScene.vue', '', false)
const nodes = Object.freeze(
  [7, 9].map((id) =>
    Object.freeze({
      key: String(id),
      label: `Entity ${id}`,
      name: `Entity${id}`,
      iri: `https://example.org/entity/${id}`,
      status: id === 7 ? 'DRAFT' : 'PUBLISHED',
      x: id * 10,
      y: id * 20,
    }),
  ),
)
const edges = Object.freeze(
  [31, 32, 33, 34].map((id) =>
    Object.freeze({
      id,
      key: `rel-${id}`,
      d: `M0 ${id} Q100 ${id * 2} 200 ${id}`,
      lx: id * 2,
      ly: id * 3,
      labelWidth: 120,
      label: `Relation ${id} full label`,
      displayLabel: `Relation ${id}`,
      status: id === 31 ? 'DRAFT' : 'PUBLISHED',
    }),
  ),
)
const bands = Object.freeze([
  Object.freeze({ id: 8, label: 'Empty domain', x: 5, y: 9, w: 220, h: 76, count: 0 }),
  Object.freeze({ id: 10, label: 'Business domain', x: 2, y: 3, w: 700, h: 180, count: 2 }),
])
const inputs = (extra = {}) => ({
  nodes,
  edges,
  domainBands: bands,
  selectedKey: '7',
  draggingKey: undefined,
  worldWidth: 2200,
  worldHeight: 1500,
  nodeWidth: 180,
  nodeHeight: 76,
  statusColors: Object.freeze({
    DRAFT: 'var(--draft)',
    PUBLISHED: 'var(--published)',
    ARCHIVED: 'var(--archived)',
  }),
  ...extra,
})
const elements = (ctx, name) => find(ctx.tree, (node) => hasClass(node, name))

test('scene preserves each node, relation path and empty domain from fixed parent inputs', async (t) => {
  const { default: Component } = await scene
  const ctx = await mount(t, Component, inputs())
  const svg = find(ctx.tree, (node) => node.type === 'svg' && hasClass(node, 'edges'))[0]
  assert.equal(svg.props.width, 2200)
  assert.equal(svg.props.height, 1500)
  assert.deepEqual(
    elements(ctx, 'edge-hit').map((node) => node.props.d),
    edges.map((edge) => edge.d),
  )
  assert.deepEqual(
    elements(ctx, 'edge-hit').map((node) => node.props['data-selection']),
    edges.map((edge) => edge.key),
  )
  for (const [index, node] of elements(ctx, 'node').entries()) {
    assert.equal(node.props.title, `${nodes[index].label}\n${nodes[index].iri}`)
    assert.equal(node.props.role, 'button')
    assert.equal(node.props.tabindex, '0')
    assert.equal(node.props['aria-pressed'], index === 0)
    assert.deepEqual(node.props.style, {
      left: `${nodes[index].x}px`,
      top: `${nodes[index].y}px`,
      width: '180px',
      height: '76px',
    })
  }
  assert.equal(elements(ctx, 'band-rect--empty').length, 1)
  assert.deepEqual(elements(ctx, 'band-label').map(text), [
    'Empty domain · 0',
    'Business domain · 2',
  ])
  assert.equal(
    elements(ctx, 'edge').length,
    4,
    'parallel and loop paths retain distinct relation identities',
  )
  assert.deepEqual(
    elements(ctx, 'edge-label').map(text),
    edges.map((edge) => edge.displayLabel),
  )
  assert.deepEqual(
    find(ctx.tree, (node) => node.type === 'title').map(text),
    edges.map((edge) => edge.label),
  )
  await ctx.update({ nodes: [], edges: [], domainBands: [] })
  assert.equal(elements(ctx, 'node').length, 0)
  assert.equal(elements(ctx, 'edge-hit').length, 0)
  assert.equal(elements(ctx, 'band').length, 0)
})

test('scene emits exact pointer and selection identities without taking ownership', async (t) => {
  const { default: Component } = await scene
  const events = []
  const ctx = await mount(
    t,
    Component,
    inputs({
      onNodePointerDown: (key, event) => events.push(['pointer', key, event]),
      onSelectNode: (key) => events.push(['node', key]),
      onSelectRelation: (id) => events.push(['relation', id]),
    }),
  )
  const original = { pointerId: 4, button: 0, isPrimary: true, clientX: 140, clientY: 220 }
  elements(ctx, 'node')[1].props.onPointerdown(original)
  assert.deepEqual(events.shift(), ['pointer', '9', original])
  let stops = 0
  let prevents = 0
  const keyboard = (key) => ({
    key,
    stopPropagation: () => {
      stops++
    },
    preventDefault: () => {
      prevents++
    },
  })
  for (const key of ['Enter', ' ', 'x']) {
    for (const handler of elements(ctx, 'node')[1].props.onKeydown) handler(keyboard(key))
  }
  assert.deepEqual(events.splice(0), [
    ['node', '9'],
    ['node', '9'],
  ])
  assert.equal(stops, 2)
  assert.equal(prevents, 1)
  for (const [index, target] of elements(ctx, 'edge-hit').entries()) {
    target.props.onClick(keyboard('click'))
    for (const key of ['Enter', ' ']) {
      for (const handler of target.props.onKeydown) handler(keyboard(key))
    }
    elements(ctx, 'edge-label-button')[index].props.onClick(keyboard('click'))
    assert.deepEqual(
      events.splice(0),
      Array.from({ length: 4 }, () => ['relation', edges[index].id]),
    )
  }
  await nextTick()
  assert.equal(ctx.props.selectedKey, '7')
  assert.equal(ctx.props.draggingKey, undefined)
  assert.deepEqual(ctx.props.nodes, nodes)
})

test('scene selected, drag and locale presentation follow parent prop updates', async (t) => {
  const { default: Component } = await scene
  const ctx = await mount(t, Component, inputs())
  await ctx.update({ selectedKey: 'rel-32', draggingKey: '9' })
  assert.equal(
    elements(ctx, 'node').some((node) => node.props['aria-pressed']),
    false,
  )
  assert.equal(
    elements(ctx, 'node').filter((node) => hasClass(node, 'dragging'))[0].props['data-selection'],
    '9',
  )
  assert.equal(elements(ctx, 'edge').filter((node) => hasClass(node, 'selected')).length, 1)
  const relation = elements(ctx, 'edge')[1]
  const renderedPath = relation.children.find(
    (node) => node.type === 'path' && !hasClass(node, 'edge-hit'),
  )
  assert.equal(renderedPath.props.stroke, 'var(--action-primary)')
  assert.equal(renderedPath.props['stroke-width'], 2.6)
  for (const locale of ['en-US', 'zh-CN']) {
    ctx.i18n.global.locale.value = locale
    await nextTick()
    assert.deepEqual(
      elements(ctx, 'node-status').map(text),
      nodes.map((node) => ctx.i18n.global.t(`resourceStatus.${node.status}`)),
    )
    for (const [index, target] of elements(ctx, 'edge-hit').entries()) {
      assert.equal(
        target.props['aria-label'],
        ctx.i18n.global.t('designer.selectRelation', { name: edges[index].label }),
      )
    }
  }
  await ctx.update({ selectedKey: null, draggingKey: undefined })
  assert.equal(
    elements(ctx, 'edge').some((node) => hasClass(node, 'selected')),
    false,
  )
  assert.equal(
    elements(ctx, 'node').some((node) => hasClass(node, 'dragging')),
    false,
  )
})
