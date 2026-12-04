import assert from 'node:assert/strict'
import { test } from 'node:test'

import { buildTypeNodes, executionState, layoutTypes, typeCount } from '../mappingTypeGraph.ts'

const context = {
  ontology_id: 1,
  ontology_revision: 1,
  frozen: true,
  types: [
    {
      id: 1,
      kind: 'ENTITY',
      name: 'Person',
      iri: 'urn:Person',
      label_i18n: { 'zh-CN': '人员' },
      properties: ['name'],
    },
    {
      id: 2,
      kind: 'ENTITY',
      name: 'Company',
      iri: 'urn:Company',
      label_i18n: null,
      properties: [],
    },
    {
      id: 3,
      kind: 'RELATION',
      name: 'WorksFor',
      iri: 'urn:WorksFor',
      label_i18n: null,
      source_iri: 'urn:Person',
      target_iri: 'urn:Company',
      properties: [],
    },
  ],
}
const entity = {
  entity_type: 'Person',
  schema: 'main',
  table: 'people',
  field_maps: [{ target_attr: 'name', source_field: 'name', null_policy: 'REQUIRED' }],
}
const relation = {
  relation_type: 'WorksFor',
  schema: 'main',
  table: 'people',
  mode: 'FK',
  fk_field: 'company_id',
}
test('partial mapping exposes unmapped types and multiple sources converge on one target', () => {
  const nodes = buildTypeNodes(context, [entity, { ...entity, table: 'contractors' }], [], 'zh-CN')
  assert.equal(nodes.length, 3)
  assert.deepEqual(
    nodes.map((n) => n.state),
    ['CONFIGURED', 'UNMAPPED', 'UNMAPPED'],
  )
  const layout = layoutTypes(nodes)
  assert.equal(
    layout.nodes.filter((n) => n.type.name === 'Person' && n.mapIndex === undefined).length,
    1,
  )
  assert.equal(
    layout.nodes.filter((n) => n.type.name === 'Person' && n.mapIndex !== undefined).length,
    2,
  )
  assert.equal(layout.edges.filter((e) => e.kind === 'mapping').length, 2)
})
test('relation endpoints preserve frozen identity, direction, and separate paths', () => {
  const nodes = buildTypeNodes(context, [entity], [relation], 'en-US')
  assert.equal(nodes[2].sourceIri, 'urn:Person')
  assert.equal(nodes[2].targetIri, 'urn:Company')
  const layout = layoutTypes(nodes)
  assert.equal(layout.edges.filter((e) => e.kind === 'source').length, 1)
  assert.equal(layout.edges.filter((e) => e.kind === 'target').length, 1)
  for (const a of layout.nodes)
    for (const b of layout.nodes) {
      if (a.id === b.id) continue
      assert.ok(
        a.x + a.width <= b.x ||
          b.x + b.width <= a.x ||
          a.y + a.height <= b.y ||
          b.y + b.height <= a.y,
      )
    }
})
test('incomplete fields, missing endpoint paths, preview problems and missing frozen types stay explicit', () => {
  const incomplete = { ...entity, field_maps: [{ target_attr: 'name', source_field: '' }] }
  const nodes = buildTypeNodes(
    context,
    [incomplete],
    [{ ...relation, mode: 'JUNCTION', source: { field: 'a', ref_table: 'people' }, target: {} }],
    'en-US',
  )
  assert.equal(nodes[0].state, 'INCOMPLETE')
  assert.equal(nodes[2].state, 'INCOMPLETE')
  assert.equal(
    buildTypeNodes(context, [entity], [], 'en-US', [
      { kind: 'ENTITY', name: 'Person', message: 'error' },
    ])[0].state,
    'ISSUE',
  )
  assert.equal(
    buildTypeNodes(context, [{ ...entity, entity_type: 'Removed' }], [], 'en-US').at(-1).state,
    'ISSUE',
  )
})
test('runtime status never infers per-type progress from stages or global failure', () => {
  const [node, unmapped] = buildTypeNodes(context, [entity], [], 'en-US')
  assert.equal(executionState(node, 'CREATE'), 'NOT_RUN')
  assert.equal(executionState(node, 'PENDING'), 'NOT_RUN')
  assert.equal(executionState(node, 'RUNNING'), 'UNKNOWN')
  assert.equal(executionState(node, 'FAILED'), 'UNKNOWN')
  assert.equal(executionState(node, 'CANCELLED'), 'UNKNOWN')
  assert.equal(executionState(unmapped, 'SUCCESS'), 'OUT_OF_SCOPE')
  assert.equal(typeCount(node, { state: 'UNAVAILABLE', types: [] }), null)
})
test('counts use complete aggregate, distinguish no data, and keep entity/relation identity', () => {
  const [node] = buildTypeNodes(context, [entity], [], 'en-US')
  const result = {
    state: 'AVAILABLE',
    types: [
      { kind: 'ENTITY', type_iri: 'urn:Person', count: 251 },
      { kind: 'RELATION', type_iri: 'urn:Person', count: 7 },
    ],
  }
  assert.equal(typeCount(node, result), 251)
  assert.equal(executionState(node, 'SUCCESS', result), 'HAS_DATA')
  assert.equal(executionState(node, 'SUCCESS', { state: 'AVAILABLE', types: [] }), 'NO_DATA')
  assert.equal(executionState(node, 'FAILED', { state: 'AVAILABLE', types: [] }), 'UNKNOWN')
})

test('a valid mapping may use a subset of ontology attributes', () => {
  const partialContext = {
    ...context,
    types: [{ ...context.types[0], properties: ['name', 'optional'] }],
  }
  assert.equal(buildTypeNodes(partialContext, [entity], [], 'en-US')[0].state, 'CONFIGURED')
})

test('old relation mappings absent from the frozen ontology retain their actual result count', () => {
  const nodes = buildTypeNodes(context, [], [{ ...relation, relation_type: 'Legacy' }], 'en-US')
  const legacy = nodes.at(-1)
  assert.equal(legacy.state, 'ISSUE')
  assert.equal(
    typeCount(legacy, {
      state: 'AVAILABLE',
      types: [{ kind: 'RELATION', type_iri: 'Legacy', type_name: 'Legacy', count: 4 }],
    }),
    4,
  )
})

test('each source retains its own configuration and indexed validation issues', () => {
  const maps = [entity, { ...entity, field_maps: [] }]
  const issue = {
    kind: 'ENTITY',
    name: 'Person',
    table: 'people',
    mapIndex: 1,
    field: 'name',
    message: 'invalid field',
  }
  const [node] = buildTypeNodes(context, maps, [], 'en-US', [issue])
  assert.equal(node.state, 'ISSUE')
  assert.deepEqual(
    node.maps.map((map) => map.state),
    ['CONFIGURED', 'ISSUE'],
  )
  assert.deepEqual(node.maps[0].issues, [])
  assert.deepEqual(node.maps[1].issues, [issue])
  const [incomplete] = buildTypeNodes(context, maps, [], 'en-US')
  assert.equal(incomplete.state, 'INCOMPLETE')
  assert.deepEqual(
    incomplete.maps.map((map) => map.state),
    ['CONFIGURED', 'INCOMPLETE'],
  )
})

test('relation context keeps both endpoint arrows without displaying filtered source maps', () => {
  const nodes = buildTypeNodes(context, [entity], [relation], 'en-US')
  const graph = layoutTypes(nodes, new Set(['ENTITY:urn:Person', 'ENTITY:urn:Company']))
  assert.equal(graph.nodes.length, 4)
  assert.equal(graph.nodes.filter((node) => node.contextOnly).length, 2)
  assert.deepEqual(
    graph.nodes.filter((node) => node.mapIndex !== undefined).map((node) => node.type.kind),
    ['RELATION'],
  )
  assert.deepEqual(
    graph.edges.map((edge) => edge.kind),
    ['mapping', 'source', 'target'],
  )
})
