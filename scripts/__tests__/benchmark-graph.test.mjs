import assert from 'node:assert/strict'
import { test } from 'node:test'

const environment = { ...process.env }
const { benchmarkCase, BENCHMARK_LAYOUTS, FIXTURE_SEED, graphFixture, percentiles, validateGraph } =
  await import('../benchmark-graph.mjs')

test('test_benchmark_import_does_not_change_global_environment', () => {
  assert.deepEqual({ ...process.env }, environment)
})

test('test_seeded_capacity_fixtures_have_fixed_identity_counts_and_valid_endpoints', () => {
  for (const count of [199, 1000]) {
    const fixture = graphFixture(count)
    assert.equal(fixture.fixture.seed, FIXTURE_SEED)
    assert.equal(fixture.fixture.generator, 'lcg32-v1')
    assert.equal(fixture.nodes.length, 200)
    assert.equal(fixture.edges.length, count)
    assert.equal(new Set(fixture.edges.map((edge) => edge.id)).size, count)
    assert.ok(fixture.nodes.every((node) => node.attrs.name))
    assert.ok(fixture.edges.every((edge) => edge.predicate))
    validateGraph(fixture)
    assert.deepEqual(graphFixture(count), fixture)
  }
  assert.deepEqual(graphFixture(1000).edges.slice(0, 199), graphFixture(199).edges)
  assert.throws(() => graphFixture(200), /199 or 1000/)
})

test('test_missing_graph_or_endpoints_fail_explicitly', () => {
  for (const graph of [undefined, {}, { nodes: [], edges: [] }]) {
    assert.throws(() => validateGraph(graph), /Missing graph/)
  }
  const fixture = graphFixture(199)
  fixture.edges[0].object_ = 'urn:example:absent'
  assert.throws(() => validateGraph(fixture), /missing endpoint/)
  const duplicate = graphFixture(199)
  duplicate.nodes[1].iri = duplicate.nodes[0].iri
  assert.throws(() => validateGraph(duplicate), /duplicate node identity/)
})

test('test_nearest_rank_percentiles_are_sorted_without_mutating_samples', () => {
  const samples = [4, 1, 3, 2]
  assert.deepEqual(percentiles(samples), { p50Ms: 2, p95Ms: 4, samplesMs: samples })
  assert.deepEqual(samples, [4, 1, 3, 2])
  for (const invalid of [[], [NaN], [Infinity], [-1]]) {
    assert.throws(() => percentiles(invalid), /Missing or invalid timing/)
  }
})

test('test_existing_layouts_and_paths_are_deterministic_finite_and_preserve_inputs', () => {
  const fixture = graphFixture(199)
  const graph = { nodes: fixture.nodes.slice(0, 8), edges: fixture.edges.slice(0, 7) }
  const before = structuredClone(graph)
  for (const layout of BENCHMARK_LAYOUTS) {
    const result = benchmarkCase(graph, layout, { warmup: 1, repeats: 2 })
    assert.deepEqual(result.checks, { deterministic: true, finite: true, inputUnchanged: true })
    assert.deepEqual(result.input.potentialLabels, { nodes: 8, edges: 7, total: 15 })
    assert.equal(result.output.nodes, 8)
    assert.equal(result.output.paths, 7)
    assert.equal(result.output.potentialLabels, 15)
    for (const timing of Object.values(result.timing)) {
      assert.equal(timing.samplesMs.length, 2)
      assert.ok(timing.p50Ms >= 0 && timing.p95Ms >= timing.p50Ms)
    }
    assert.match(result.output.sha256, /^[a-f0-9]{64}$/)
    assert.deepEqual(graph, before)
  }
  assert.throws(() => benchmarkCase(graph, 'unknown'), /Unsupported benchmark layout/)
  assert.throws(() => benchmarkCase(graph, 'type_grid', { warmup: 0 }), /positive warmup/)
})
