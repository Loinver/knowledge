import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const viteRequire = createRequire(require.resolve('vite'))
const { build } = viteRequire('esbuild')
const { parse, compileScript, compileTemplate } = require('@vue/compiler-sfc')
const directory = fileURLToPath(new URL('..', import.meta.url))

async function fixture() {
  const result = await build({
    stdin: {
      contents:
        "export * from './model.ts'; export { demo } from '../../state.ts'; export { currentResult, integrationState, executeRun } from '../integration/integrationState.ts'",
      resolveDir: directory,
      loader: 'ts',
    },
    bundle: true,
    platform: 'node',
    format: 'esm',
    write: false,
    define: { 'process.env.NODE_ENV': '"production"' },
  })
  // Each test gets an isolated memory scenario, with no server or database.
  return import(
    `data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}#${Math.random()}`
  )
}

test('employees use accepted run records and preserve the PARTIAL outcome', async () => {
  const model = await fixture()
  const run = model.currentResult.value
  assert.equal(run.status, 'PARTIAL')
  assert.deepEqual([run.total, run.accepted, run.failed], [6, 3, 3])
  const employee = model.entityById('EMP-001')
  assert.deepEqual(
    employee.attrs,
    run.records.find((record) => record.employee_id === 'EMP-001'),
  )
  assert.equal(employee.attrs.department_id, 'D-001')
  assert.equal(employee.attrs.hire_date, '2021-03-15')
  assert.equal(model.entityById('EMP-004'), undefined)
  assert.equal(model.entityById('EMP-005'), undefined)
})

test('parallel facts retain independent IDs and canonical relation IRIs', async () => {
  const model = await fixture()
  const graph = model.graphView((key) => key)
  const parallel = graph.edges.filter((edge) => edge.predicate.endsWith('#ParticipatesIn'))
  assert.deepEqual(
    parallel.map((edge) => edge.id),
    [2, 3],
  )
  assert.equal(parallel[0].subject, parallel[1].subject)
  assert.equal(parallel[0].object_, parallel[1].object_)
  assert.ok(graph.edges.some((edge) => edge.predicate.endsWith('#WorksIn')))
  assert.equal(graph.quarantine_count, 3)
  assert.equal(model.canonicalRelations.supplies, 'Supplies')
})

test('four-state validation never promotes unrun reasoning to PASS', async () => {
  const model = await fixture()
  assert.ok(model.checks().every((check) => check.status === 'NOT_RUN'))
  model.runChecks()
  assert.deepEqual(
    model.checks().map((check) => check.status),
    ['PASS', 'VIOLATION', 'NA', 'NOT_RUN'],
  )
  model.visual.ontology.links[0].min = 1
  assert.equal(model.checks()[1].status, 'PASS')
  assert.equal(model.checks()[3].status, 'NOT_RUN')
  model.runChecks(true)
  assert.ok(model.checks().every((check) => check.status === 'NOT_RUN'))
})

test('failed runs retain the current result, while accepted runs update graph identity', async () => {
  const model = await fixture()
  const previous = model.currentResult.value.id
  const before = model.graphView((key) => key).graph_revision_id
  const failed = model.executeRun(model.integrationState.tasks[0], 'error')
  assert.equal(failed.status, 'FAILED')
  assert.equal(model.currentResult.value.id, previous)
  const next = model.executeRun(model.integrationState.tasks[0], 'partial')
  assert.equal(model.currentResult.value.id, next.id)
  assert.equal(model.demo.currentRun, next.id)
  assert.notEqual(model.graphView((key) => key).graph_revision_id, before)
  assert.deepEqual(model.entityById('EMP-001').attrs, next.records[0])
})

test('frozen ontology resources remain independent of source edits', async () => {
  const model = await fixture()
  const frozen = JSON.stringify(model.frozenOntology)
  model.demo.assets[0].properties[0].name = 'modified_id'
  model.visual.ontology.links[0].min = 0
  assert.equal(JSON.stringify(model.frozenOntology), frozen)
  assert.equal(model.frozenOntology.version, '2.3')
})

test('QA1 ontology query IDs select independent models and unknown IDs cannot save', async () => {
  const model = await fixture()
  assert.equal(model.ontologyIdFromQuery({ ontology: 'onto-project' }), 'onto-project')
  const enterprise = JSON.stringify(model.visual.ontology)
  const project = model.cloneOntology('onto-project')
  assert.equal(project.id, 'onto-project')
  assert.equal(project.version, '1.1')
  assert.ok(project.nodes.some((node) => node.type === 'Participation'))
  project.links[0].min = 2
  assert.equal(model.saveOntology(project), true)
  assert.equal(model.cloneOntology('onto-project').links[0].min, 2)
  assert.equal(JSON.stringify(model.visual.ontology), enterprise)
  assert.equal(model.cloneOntology('onto-project', true).version, '1.0')
  assert.equal(model.saveOntology(model.cloneOntology('unknown')), false)
})

test('QA2 published A01 uses frozen resources while draft checks use current resources', async () => {
  const model = await fixture()
  model.runChecks()
  assert.equal(model.checks(model.frozenOntology)[0].status, 'PASS')
  model.demo.assets.find((asset) => asset.name === 'Employee').properties = []
  assert.equal(model.checks(model.frozenOntology)[0].status, 'PASS')
  assert.equal(model.checks(model.visual.ontology)[0].status, 'VIOLATION')
})

test('QA3 swapped target fields resolve actual source and exclude unsupported department facts', async () => {
  const model = await fixture()
  const task = model.integrationState.tasks[0]
  task.revision.fields.find((field) => field.source === 'email').target = 'department_id'
  task.revision.fields.find((field) => field.source === 'department_id').target = 'email'
  const run = model.executeRun(task, 'partial')
  const trace = model.fieldTrace(run, 'EMP-001', 'department_id')
  assert.equal(trace.source, 'email')
  assert.equal(trace.transform, 'NONE')
  assert.equal(trace.outputValue, run.records[0].department_id)
  assert.notEqual(trace.outputValue, 'D-001')
  assert.equal(trace.sourceValue, trace.outputValue)
  assert.ok(model.factsForRun(run).every((fact) => fact.id !== 1))
  assert.ok(model.graphView((key) => key, '', run).edges.every((edge) => edge.id !== 1))
  assert.equal(model.fieldTrace(run, 'EMP-004', 'department_id'), null)
  assert.equal(model.fieldTrace(run, 'EMP-001', 'unknown'), null)
  for (const id of [2, 3]) {
    const context = model.contextTrace(id)
    assert.equal(context.table, 'project_participations')
    assert.equal(context.rowKey, `PART-00${id}`)
    assert.equal(context.origin, 'CONTEXT_FIXTURE')
    assert.equal(context.value, 'P-001')
  }
  assert.equal(model.contextTrace(5), null)
})

test('many fixtures start at EMP-100 and do not reintroduce quarantined IDs', async () => {
  const model = await fixture()
  assert.equal(model.additionalEntities[0].id, 'EMP-100')
  assert.equal(new Set(model.additionalEntities.map((entity) => entity.id)).size, 42)
  assert.ok(
    model.additionalEntities.every(
      (entity) => !['EMP-002', 'EMP-003', 'EMP-004', 'EMP-005'].includes(entity.id),
    ),
  )
})

test('all local Vue scripts and templates compile, including event expressions', async () => {
  for (const filename of (await readdir(directory)).filter((file) => file.endsWith('.vue'))) {
    const source = await readFile(`${directory}/${filename}`, 'utf8')
    const { descriptor, errors } = parse(source, { filename })
    assert.deepEqual(errors, [], filename)
    const script = compileScript(descriptor, { id: filename })
    const template = compileTemplate({
      source: descriptor.template.content,
      filename,
      id: filename,
      compilerOptions: { bindingMetadata: script.bindings },
    })
    assert.deepEqual(template.errors, [], filename)
  }
})
