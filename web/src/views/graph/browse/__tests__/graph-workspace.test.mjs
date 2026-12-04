import assert from 'node:assert/strict'
import { test } from 'node:test'

import { deferred, mount, settle } from '../../../../testing/view-harness.mjs'

const node = (iri) => ({
  id: iri.charCodeAt(0),
  iri,
  type_iri: 'Type',
  row_key: iri,
  attrs: { name: iri },
  distance: 0,
})
const edge = (id, subject, object_) => ({
  id,
  subject,
  object_,
  predicate: 'knows',
  kind: 'DIRECT',
  graph_revision_id: 1,
})
const graph = (nodes = ['a'], edges = [], revision = 1) => ({
  graph_revision_id: revision,
  run_id: 1,
  ontology_id: null,
  ontology_revision: null,
  entity_total: 4,
  quarantine_count: 0,
  truncated: false,
  type_counts: [],
  nodes: nodes.map(node),
  edges,
})
async function setup(overrides = {}, templateOverrides = {}, start = '/?graph=1') {
  return mount(
    'views/graph/browse/GraphBrowsePage.vue',
    {
      '@/api/graph': {
        graphApi: {
          view: async () => graph(),
          entities: async () => ({ items: [] }),
          recommendations: async () => ({ recommendations: [] }),
          ...overrides,
        },
        viewTemplateApi: { list: async () => ({ items: [] }), ...templateOverrides },
      },
    },
    'data,loading,error,reload,selectedIri,selectedEdge,selectedAggregatedEdge,updateSelectedEdge,relationshipFilter,visibleGraph,replayRange,semanticConfig,selectNode,selectType,explore,selectEdge,expandSelected,collapseSelected,branches,excludedTypes,showEvidence,evidence,pathFrom,pathTo,pathResult,findPath,relationLabels,semanticFields',
    start,
  )
}

for (const layout of ['schema', 'sankey', 'chord', 'force', 'ring']) {
  for (const loaded of [true, false]) {
    test(`${layout} entity search ${loaded ? 'loaded' : 'not loaded'} keeps entity identity and graph pin`, async (t) => {
      const requests = []
      const ctx = await setup(
        {
          entities: async () => ({ items: [node('b')] }),
          view: async (params) => {
            requests.push(params)
            return {
              ...graph(loaded || params.center === 'b' ? ['a', 'b'] : ['a']),
              type_counts: [
                { type_iri: 'Type', count: 2 },
                { type_iri: 'Other', count: 1 },
              ],
            }
          },
        },
        {},
        `/graph?graph=1&layout=${layout}`,
      )
      t.after(ctx.stop)
      ctx.vm.explore('b')
      await settle()
      assert.equal(ctx.vm.selectedIri, 'b')
      assert.deepEqual(ctx.vm.excludedTypes, [])
      assert.equal(ctx.router.currentRoute.value.query.graph, '1')
      assert.ok(requests.every((request) => request.graph_revision_id === 1))
      if (['schema', 'sankey', 'chord'].includes(layout)) {
        assert.equal(ctx.router.currentRoute.value.query.layout, 'ring')
        assert.equal(ctx.router.currentRoute.value.query.center, 'b')
      } else assert.equal(ctx.router.currentRoute.value.query.layout, layout)
      ctx.vm.explore(null)
      await settle()
      assert.equal(ctx.vm.selectedIri, null)
      assert.equal(ctx.router.currentRoute.value.query.center, undefined)
      assert.equal(ctx.router.currentRoute.value.query.graph, '1')
    })
  }
}
for (const layout of ['schema', 'sankey', 'chord']) {
  test(`${layout} explicit type activation drills into only that type`, async (t) => {
    const ctx = await setup(
      {
        view: async () => ({
          ...graph(),
          type_counts: [
            { type_iri: 'Type', count: 2 },
            { type_iri: 'Other', count: 1 },
          ],
        }),
      },
      {},
      `/graph?graph=1&layout=${layout}`,
    )
    t.after(ctx.stop)
    ctx.vm.selectType('Type')
    await settle()
    assert.equal(ctx.router.currentRoute.value.query.layout, 'type_grid')
    assert.equal(ctx.router.currentRoute.value.query.graph, '1')
    assert.equal(ctx.router.currentRoute.value.query.center, undefined)
    assert.deepEqual(ctx.vm.excludedTypes, ['Other'])
    assert.equal(ctx.vm.selectedIri, null)
  })
}

test('aggregate selection retains rendered type endpoints and count and never reads single fact evidence', async () => {
  let evidenceCalls = 0
  const ctx = await setup({
    view: async () => graph(['a', 'b'], [edge(11, 'a', 'b'), edge(12, 'a', 'b')]),
    factEvidence: async () => {
      evidenceCalls++
      return null
    },
  })
  try {
    const aggregate = { ...edge(11, 'TypeA', 'TypeB'), props: { count: 2 } }
    ctx.vm.selectEdge(aggregate, true)
    assert.equal(ctx.vm.selectedEdge.subject, 'TypeA')
    assert.equal(ctx.vm.selectedEdge.object_, 'TypeB')
    assert.equal(ctx.vm.selectedEdge.props.count, 2)
    assert.equal(ctx.vm.selectedAggregatedEdge, true)
    ctx.vm.showEvidence = true
    await settle()
    assert.equal(evidenceCalls, 0)
    ctx.vm.updateSelectedEdge({ ...aggregate, props: { count: 3 } }, true)
    assert.equal(
      ctx.vm.selectedEdge.props.count,
      3,
      'current renderer refresh updates the selected aggregate',
    )
    ctx.vm.updateSelectedEdge(null, true)
    assert.equal(ctx.vm.selectedEdge, null)
  } finally {
    ctx.stop()
  }
})

test('instance selection remains kind:id through relationship filtering and direct/derived copies', async () => {
  let evidenceCalls = 0
  const direct = edge(12, 'a', 'b')
  const derived = { ...direct, kind: 'DERIVED' }
  const ctx = await setup({
    view: async () => graph(['a', 'b'], [edge(11, 'a', 'b'), direct, derived]),
    factEvidence: async () => {
      evidenceCalls++
      return { total_count: 0, evidences: [] }
    },
  })
  try {
    ctx.vm.relationshipFilter = ['knows']
    ctx.vm.selectEdge({ ...direct }, false)
    assert.equal(ctx.vm.selectedAggregatedEdge, false)
    assert.equal(ctx.vm.selectedEdge.id, 12)
    ctx.vm.showEvidence = true
    await settle()
    assert.equal(evidenceCalls, 1)
    ctx.vm.selectEdge({ ...derived }, false)
    assert.equal(ctx.vm.selectedEdge.kind, 'DERIVED')
    assert.equal(ctx.vm.selectedAggregatedEdge, false)
  } finally {
    ctx.stop()
  }
})

test('timeline replay narrows instance facts without disabling their evidence', async () => {
  const direct = edge(12, 'a', 'b')
  let evidenceCalls = 0
  const ctx = await setup(
    {
      view: async () => ({
        ...graph(['a', 'b', 'c'], [direct, edge(13, 'a', 'c')]),
        ontology_id: 1,
        ontology_revision: 1,
        nodes: ['a', 'b', 'c'].map((iri) => ({
          ...node(iri),
          attrs: { moment: iri === 'c' ? '2024-02-01' : '2024-01-01' },
        })),
      }),
      factEvidence: async () => {
        evidenceCalls++
        return { total_count: 0, evidences: [] }
      },
    },
    {
      fields: async () => ({
        ontology_id: 1,
        ontology_revision: 1,
        stale: false,
        fields: [
          {
            iri: 'moment',
            name: 'moment',
            kind: 'PROPERTY',
            type_iri: 'Type',
            datatype: 'date',
          },
        ],
      }),
    },
  )
  try {
    await ctx.router.replace({ query: { graph: '1', layout: 'timeline' } })
    ctx.vm.semanticConfig = { time_property_iri: 'moment' }
    await settle()
    const date = Date.parse('2024-01-01')
    ctx.vm.replayRange = [date, date]
    await settle()
    assert.deepEqual(
      ctx.vm.visibleGraph.nodes.map((item) => item.iri),
      ['a', 'b'],
    )
    assert.deepEqual(
      ctx.vm.visibleGraph.edges.map((item) => item.id),
      [12],
    )
    ctx.vm.selectEdge(ctx.vm.visibleGraph.edges[0], false)
    assert.equal(ctx.vm.selectedAggregatedEdge, false)
    ctx.vm.showEvidence = true
    await settle()
    assert.equal(evidenceCalls, 1)
  } finally {
    ctx.stop()
  }
})

test('relation labels follow the current frozen version through A-B-A switches and failures', async () => {
  const first = deferred(),
    second = deferred()
  const pendingSignals = []
  let calls = 0
  const fields = (revision, label) => ({
    ontology_id: 1,
    ontology_revision: revision,
    stale: true,
    fields: [
      {
        iri: 'https://example.org/model/knows',
        name: 'knows',
        kind: 'RELATION',
        label_i18n: { 'en-US': label },
      },
    ],
  })
  const ctx = await setup(
    {
      view: async ({ graph_revision_id: revision }) => ({
        ...graph(['a', 'b'], [edge(1, 'a', 'b')], revision),
        ontology_id: 1,
        ontology_revision: revision === 2 ? 2 : 1,
        instance_namespace: `https://example.org/result-${revision}/`,
      }),
    },
    {
      fields: (_ontology, revision, signal) => {
        calls++
        if (calls <= 2) {
          pendingSignals.push(signal)
          return calls === 1 ? first.promise : second.promise
        }
        if (calls === 4) return Promise.reject({ code: 'KG.INTERNAL_ERROR' })
        return Promise.resolve(fields(revision, 'Current frozen label'))
      },
    },
  )
  try {
    await ctx.router.push('/?graph=2')
    await settle()
    assert.deepEqual({ ...ctx.vm.relationLabels }, {})
    await ctx.router.push('/?graph=1')
    await settle()
    assert.equal(ctx.vm.relationLabels.knows, 'Current frozen label')
    first.resolve(fields(1, 'Late A label'))
    second.resolve(fields(2, 'Late B label'))
    await settle()
    assert.ok(pendingSignals.every((signal) => signal.aborted))
    assert.equal(ctx.vm.relationLabels.knows, 'Current frozen label')
    ctx.vm.semanticFields.reload()
    await settle()
    assert.deepEqual({ ...ctx.vm.relationLabels }, {})
    assert.notEqual(ctx.vm.semanticFields.error.value, '')
    assert.equal(ctx.vm.data.edges[0].predicate, 'knows')
  } finally {
    ctx.stop()
  }
})

test('selection is local and shared branch nodes survive collapse', async () => {
  let calls = 0
  const ctx = await setup({
    view: async (params) => {
      calls++
      if (params.center === 'a')
        return graph(['a', 'b', 'c'], [edge(1, 'a', 'b'), edge(2, 'a', 'c')])
      if (params.center === 'b')
        return graph(['b', 'c', 'd'], [edge(3, 'b', 'c'), edge(4, 'b', 'd')])
      return graph()
    },
  })
  try {
    ctx.vm.selectNode('a')
    assert.equal(calls, 1)
    assert.equal(ctx.router.currentRoute.value.query.center, undefined)
    await ctx.vm.expandSelected()
    ctx.vm.selectNode('b')
    await ctx.vm.expandSelected()
    ctx.vm.selectNode('a')
    ctx.vm.collapseSelected()
    assert.deepEqual(
      ctx.vm.data.nodes.map((n) => n.iri),
      ['a', 'b', 'c', 'd'],
    )
    assert.deepEqual(
      ctx.vm.data.edges.map((e) => e.id),
      [3, 4],
    )
  } finally {
    ctx.stop()
  }
})

test('filter invalidates pending expansion; refresh failure retains the visible graph', async () => {
  const pending = deferred()
  let branchSignal,
    fail = false
  const ctx = await setup({
    view: async (params, signal) => {
      if (params.center) {
        branchSignal = signal
        return pending.promise
      }
      if (fail) throw { code: 'KG.INTERNAL_ERROR' }
      return graph()
    },
  })
  try {
    ctx.vm.selectNode('a')
    const expansion = ctx.vm.expandSelected()
    ctx.vm.excludedTypes = ['Hidden']
    await settle()
    assert.equal(branchSignal.aborted, true)
    pending.resolve(graph(['a', 'b']))
    await expansion
    assert.equal(ctx.vm.branches.size, 0)
    fail = true
    ctx.vm.reload()
    await settle()
    assert.equal(ctx.vm.data.nodes.length, 1)
    assert.notEqual(ctx.vm.error, '')
  } finally {
    ctx.stop()
  }
})

test('late evidence and path responses cannot replace a newer selection or endpoint', async () => {
  const oldEvidence = deferred(),
    oldPath = deferred()
  let evidenceSignal, pathSignal
  const ctx = await setup({
    view: async () => graph(['a', 'b']),
    entityEvidence: (iri, _revision, signal) => {
      if (iri === 'a') {
        evidenceSignal = signal
        return oldEvidence.promise
      }
      return Promise.resolve({
        graph_revision_id: 1,
        evidences: [],
        total_count: 0,
        quarantined_count: 0,
        entity: { iri: 'b' },
      })
    },
    path: (_id, _params, signal) => {
      pathSignal = signal
      return oldPath.promise
    },
  })
  try {
    ctx.vm.selectNode('a')
    ctx.vm.showEvidence = true
    await settle()
    ctx.vm.selectNode('b')
    ctx.vm.showEvidence = true
    await settle()
    oldEvidence.resolve({ entity: { iri: 'a' }, total_count: 99 })
    await settle()
    assert.equal(evidenceSignal.aborted, true)
    assert.equal(ctx.vm.evidence.data.value.entity.iri, 'b')
    ctx.vm.pathFrom = 'a'
    ctx.vm.pathTo = 'b'
    const request = ctx.vm.findPath()
    ctx.vm.pathTo = 'c'
    await settle()
    oldPath.resolve({ found: true, nodes: ['a', 'b'] })
    await request
    assert.equal(pathSignal.aborted, true)
    assert.equal(ctx.vm.pathResult, null)
  } finally {
    ctx.stop()
  }
})

test('clearing type filters recomputes retained branches and restores hidden selection', async () => {
  const requests = []
  const ctx = await setup({
    view: async (params) => {
      requests.push({ ...params })
      if (params.excluded_types.includes('Type')) return graph([])
      return params.center === 'a' ? graph(['a', 'b'], [edge(1, 'a', 'b')]) : graph()
    },
  })
  try {
    ctx.vm.selectNode('a')
    await ctx.vm.expandSelected()
    ctx.vm.selectNode('b')
    ctx.vm.excludedTypes = ['Type']
    await settle()
    assert.deepEqual(ctx.vm.data.nodes, [])
    assert.equal(
      ctx.vm.selectedIri,
      'b',
      'temporary invisibility does not discard selection intent',
    )
    ctx.vm.excludedTypes = []
    await settle()
    assert.deepEqual(
      ctx.vm.data.nodes.map((item) => item.iri),
      ['a', 'b'],
    )
    assert.equal(ctx.vm.selectedIri, 'b')
    assert.equal(ctx.vm.branches.size, 1)
    assert.ok(
      requests.some((request) => request.center === 'a' && request.excluded_types.includes('Type')),
      'branch traversal uses the same exclusions as the base graph',
    )
  } finally {
    ctx.stop()
  }
})

test('refresh cancels pending expansion before taking ownership of the branch snapshot', async () => {
  const expansionResult = deferred()
  const refreshResult = deferred()
  let reads = 0
  let expansionSignal
  const ctx = await setup({
    view: async (params, signal) => {
      if (params.center) {
        expansionSignal = signal
        return expansionResult.promise
      }
      return reads++ === 0 ? graph() : refreshResult.promise
    },
  })
  try {
    ctx.vm.selectNode('a')
    const expanding = ctx.vm.expandSelected()
    ctx.vm.reload()
    await settle()
    assert.equal(expansionSignal.aborted, true)
    expansionResult.resolve(graph(['a', 'b'], [edge(1, 'a', 'b')]))
    await expanding
    assert.deepEqual(
      ctx.vm.data.nodes.map((item) => item.iri),
      ['a'],
    )
    assert.equal(ctx.vm.selectedIri, 'a')
    refreshResult.resolve(graph())
    await settle()
    assert.equal(ctx.vm.branches.size, 0)
    assert.equal(ctx.vm.selectedIri, 'a')
    await ctx.vm.expandSelected()
    assert.deepEqual(
      ctx.vm.data.nodes.map((item) => item.iri),
      ['a', 'b'],
    )
  } finally {
    ctx.stop()
  }
})

test('collapse is guarded while refresh owns an existing expanded branch', async () => {
  const refreshResult = deferred()
  let reads = 0
  const ctx = await setup({
    view: async (params) => {
      if (params.center) return graph(['a', 'b'], [edge(1, 'a', 'b')])
      return reads++ === 0 ? graph() : refreshResult.promise
    },
  })
  try {
    ctx.vm.selectNode('a')
    await ctx.vm.expandSelected()
    ctx.vm.reload()
    await settle()
    ctx.vm.collapseSelected()
    assert.equal(ctx.vm.branches.size, 1)
    refreshResult.resolve(graph())
    await settle()
    ctx.vm.collapseSelected()
    assert.equal(ctx.vm.branches.size, 0)
    assert.deepEqual(
      ctx.vm.data.nodes.map((item) => item.iri),
      ['a'],
    )
  } finally {
    ctx.stop()
  }
})
