import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { realpathSync } from 'node:fs'
import { performance } from 'node:perf_hooks'
import { fileURLToPath } from 'node:url'

import { graphPaths } from '../web/src/views/graph/browse/components/graphLayout.ts'
import { resolveLayout } from '../web/src/views/graph/browse/components/layouts/index.ts'

export const BENCHMARK_LAYOUTS = ['type_grid', 'force', 'org_tree', 'nary']
export const WARMUP = 3
export const REPEATS = 20
export const FIXTURE_SEED = 0x20261201

export function graphFixture(edgeCount) {
  if (![199, 1000].includes(edgeCount)) throw new Error('Fixture requires 199 or 1000 edges')
  let state = FIXTURE_SEED
  const random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 2 ** 32
  }
  const nodes = Array.from({ length: 200 }, (_, index) => ({
    id: index + 1,
    graph_revision_id: 1,
    iri: `urn:example:node:${index}`,
    type_iri: `urn:example:type:${index % 4}`,
    row_key: `node-${index}`,
    attrs: { name: `示例节点 ${index}` },
    distance: 0,
  }))
  const edges = Array.from({ length: edgeCount }, (_, index) => {
    // First 199 edges form a rooted chain; seeded extra links include parallel facts.
    const source = index < 199 ? index + 1 : Math.floor(random() * 200)
    const target = index < 199 ? index : (source + 1 + Math.floor(random() * 199)) % 200
    return {
      id: index + 1,
      graph_revision_id: 1,
      subject: nodes[source].iri,
      object_: nodes[target].iri,
      predicate: 'urn:example:rel',
      kind: index < 199 || index % 5 ? 'DIRECT' : 'DERIVED',
      props: null,
    }
  })
  return { fixture: { seed: FIXTURE_SEED, generator: 'lcg32-v1' }, nodes, edges }
}

export function validateGraph(graph) {
  if (!Array.isArray(graph?.nodes) || !graph.nodes.length || !Array.isArray(graph?.edges)) {
    throw new Error('Missing graph nodes or edges')
  }
  const iris = new Set(graph.nodes.map((node) => node.iri))
  if (
    iris.size !== graph.nodes.length ||
    [...iris].some((iri) => typeof iri !== 'string' || !iri)
  ) {
    throw new Error('Invalid or duplicate node identity')
  }
  const keys = new Set()
  for (const edge of graph.edges) {
    const key = `${edge.kind}:${edge.id}`
    if (
      !Number.isSafeInteger(edge.id) ||
      !['DIRECT', 'DERIVED'].includes(edge.kind) ||
      keys.has(key) ||
      !iris.has(edge.subject) ||
      !iris.has(edge.object_)
    ) {
      throw new Error(`Invalid edge identity or missing endpoint: ${key}`)
    }
    keys.add(key)
  }
}

function finiteGeometry(value) {
  if (typeof value === 'number') assert.ok(Number.isFinite(value), 'Non-finite geometry')
  else if (typeof value === 'string') assert.doesNotMatch(value, /NaN|Infinity/, 'Invalid geometry')
  else if (value && typeof value === 'object') {
    for (const item of Object.values(value)) finiteGeometry(item)
  }
}

export function percentiles(samples) {
  if (!samples.length || samples.some((value) => !Number.isFinite(value) || value < 0)) {
    throw new Error('Missing or invalid timing samples')
  }
  const sorted = [...samples].sort((a, b) => a - b)
  const at = (fraction) => sorted[Math.ceil(sorted.length * fraction) - 1]
  return { p50Ms: at(0.5), p95Ms: at(0.95), samplesMs: samples }
}

export function benchmarkCase(graph, layoutId, { warmup = WARMUP, repeats = REPEATS } = {}) {
  validateGraph(graph)
  if (!BENCHMARK_LAYOUTS.includes(layoutId))
    throw new Error(`Unsupported benchmark layout: ${layoutId}`)
  if (
    !Number.isSafeInteger(warmup) ||
    warmup < 1 ||
    !Number.isSafeInteger(repeats) ||
    repeats < 2
  ) {
    throw new Error('Benchmark requires positive warmup and at least two repeats')
  }
  const before = structuredClone(graph)
  const plugin = resolveLayout(layoutId, false)
  assert.equal(plugin.id, layoutId, 'Requested layout is missing')
  let reference
  const timings = { layout: [], graphPaths: [], total: [] }
  const run = (measured) => {
    const start = performance.now()
    const layout = plugin.compute(graph)
    const placed = performance.now()
    const paths = graphPaths(layout.nodes, layout.edges ?? graph.edges, layout.edgePaths, {
      radius: 42,
      originalNodes: layout.nodes,
      avoidNodes: layoutId === 'org_tree',
      scale: 1,
    })
    const end = performance.now()
    // Validation, cloning, serialization and hashing are outside the timed region.
    const output = { layout, paths }
    finiteGeometry(output)
    assert.ok(layout.width > 0 && layout.height > 0, 'Missing layout bounds')
    assert.deepEqual(
      layout.nodes.map((node) => node.iri).sort(),
      graph.nodes.map((node) => node.iri).sort(),
      'Layout lost or duplicated nodes',
    )
    assert.deepEqual(
      paths.map((path) => path.key).sort(),
      graph.edges.map((edge) => `${edge.kind}-${edge.id}`).sort(),
      'Path calculation lost or duplicated facts',
    )
    assert.ok(
      paths.every((path) => path.path && path.label),
      'Missing path or label geometry',
    )
    assert.deepEqual(graph, before, 'Layout/path calculation mutated input')
    if (reference) assert.deepEqual(output, reference, 'Non-deterministic layout/path result')
    else reference = structuredClone(output)
    if (measured) {
      timings.layout.push(placed - start)
      timings.graphPaths.push(end - placed)
      timings.total.push(end - start)
    }
  }
  for (let index = 0; index < warmup; index++) run(false)
  for (let index = 0; index < repeats; index++) run(true)
  return {
    layoutId,
    input: {
      fixture: graph.fixture ?? null,
      nodes: graph.nodes.length,
      edges: graph.edges.length,
      potentialLabels: {
        nodes: graph.nodes.length,
        edges: graph.edges.length,
        total: graph.nodes.length + graph.edges.length,
      },
      sha256: createHash('sha256').update(JSON.stringify(before)).digest('hex'),
    },
    output: {
      nodes: reference.layout.nodes.length,
      paths: reference.paths.length,
      potentialLabels:
        reference.layout.nodes.length + reference.paths.filter((path) => path.label).length,
      sha256: createHash('sha256').update(JSON.stringify(reference)).digest('hex'),
    },
    warmup,
    repeats,
    timing: Object.fromEntries(
      Object.entries(timings).map(([key, samples]) => [key, percentiles(samples)]),
    ),
    checks: { deterministic: true, finite: true, inputUnchanged: true },
  }
}

export function runBenchmark() {
  return {
    schemaVersion: 1,
    node: process.version,
    platform: process.platform,
    arch: process.arch,
    scope: 'Pure layout.compute + graphPaths; scale=1, radius=42, org_tree avoids nodes',
    percentile: 'nearest rank; validation outside timing; no timing pass/fail threshold',
    cases: [199, 1000].flatMap((edges) =>
      BENCHMARK_LAYOUTS.map((layout) => benchmarkCase(graphFixture(edges), layout)),
    ),
    status: 'PASS',
  }
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    if (process.argv.length !== 2) throw new Error('Usage: node scripts/benchmark-graph.mjs')
    process.stdout.write(`${JSON.stringify(runBenchmark(), null, 2)}\n`)
  } catch (error) {
    process.stderr.write(`graph-benchmark: ${error.message}\n`)
    process.stdout.write(`${JSON.stringify({ status: 'FAIL', error: error.message })}\n`)
    process.exitCode = 1
  }
}
