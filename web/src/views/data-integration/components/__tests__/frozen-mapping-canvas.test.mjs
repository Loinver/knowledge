import assert from 'node:assert/strict'
import { test } from 'node:test'

import { deferred, mount, settle } from '../../../../testing/view-harness.mjs'

const entry = 'views/data-integration/components/FrozenMappingCanvas.vue'
const context = (id) => ({ ontology_id: id, ontology_revision: 1, frozen: true, types: [] })
const revision = (id) => ({ id, entity_maps: [], rel_maps: [] })
test('frozen canvas carries only a supported knowledge search return location', async (t) => {
  const kbReturn = '/knowledge-bases/3/search?q=orders&page=2&evidence=8'
  const view = await mount(
    entry,
    {
      '@/api/mappings': {
        mappingsApi: { revision: async () => revision(1), graphContext: async () => context(1) },
      },
      '@/api/extraction': { extractionApi: { typeStatistics: async () => null } },
    },
    'knowledgeReturn',
    `/?kbReturn=${encodeURIComponent(kbReturn)}`,
    undefined,
    'EDITOR',
    { revisionId: 1, executionStatus: 'CREATE' },
  )
  t.after(view.stop)
  assert.equal(view.vm.knowledgeReturn, kbReturn)
  await view.router.push({ query: { kbReturn: 'https://example.org' } })
  await settle()
  assert.equal(view.vm.knowledgeReturn, undefined)
})
test('switching frozen mapping ignores stale reads and clears previous graph', async (t) => {
  const pending = deferred()
  const props = { revisionId: 1, executionStatus: 'CREATE' }
  const view = await mount(
    entry,
    {
      '@/api/mappings': {
        mappingsApi: {
          revision: async (id) => (id === 1 ? pending.promise : revision(id)),
          graphContext: async (id) => context(id),
        },
      },
      '@/api/extraction': { extractionApi: { typeStatistics: async () => null } },
    },
    'context,statistics',
    '/',
    undefined,
    'EDITOR',
    props,
  )
  t.after(view.stop)
  view.vm.$.props.revisionId = 2
  await settle()
  assert.equal(view.vm.context.data.value.revision.id, 2)
  pending.resolve(revision(1))
  await settle()
  assert.equal(view.vm.context.data.value.revision.id, 2)
})

test('running shows stage only and completion loads precise statistics; failure is not zero', async (t) => {
  const calls = []
  const props = { revisionId: 1, runId: 9, executionStatus: 'RUNNING' }
  const view = await mount(
    entry,
    {
      '@/api/mappings': {
        mappingsApi: {
          revision: async (id) => revision(id),
          graphContext: async (id) => context(id),
        },
      },
      '@/api/extraction': {
        extractionApi: {
          typeStatistics: async (id) => {
            calls.push(id)
            return {
              run_id: id,
              state: 'UNAVAILABLE',
              types: [],
              entity_total: null,
              relation_total: null,
            }
          },
        },
      },
    },
    'context,statistics',
    '/',
    undefined,
    'EDITOR',
    props,
  )
  t.after(view.stop)
  await settle()
  assert.deepEqual(calls, [])
  view.vm.$.props.executionStatus = 'FAILED'
  await settle()
  assert.deepEqual(calls, [9])
  assert.equal(view.vm.statistics.data.value.entity_total, null)
})

test('cancelled-before-start has not-run type state while other cancellations remain unknown', async (t) => {
  let calls = 0
  const view = await mount(
    entry,
    {
      '@/api/mappings': {
        mappingsApi: {
          revision: async (id) => revision(id),
          graphContext: async (id) => context(id),
        },
      },
      '@/api/extraction': {
        extractionApi: {
          typeStatistics: async () => {
            calls++
            return null
          },
        },
      },
    },
    'typeExecutionStatus,statistics',
    '/',
    undefined,
    'EDITOR',
    {
      revisionId: 1,
      executionStatus: 'CANCELLED',
      taskError: 'cancelled_before_start',
    },
  )
  t.after(view.stop)
  assert.equal(view.vm.typeExecutionStatus, 'PENDING')
  assert.equal(view.vm.$.props.executionStatus, 'CANCELLED')
  assert.equal(calls, 0)
  view.vm.$.props.taskError = 'cancelled_during_run'
  await settle()
  assert.equal(view.vm.typeExecutionStatus, 'CANCELLED')
})

test('legacy mapped result types are excluded from output outside configured scope', async (t) => {
  const legacy = { kind: 'RELATION', type_iri: 'Legacy', type_name: 'Legacy', count: 4 }
  const stub = { kind: 'ENTITY', type_iri: 'urn:reference', count: 1 }
  const view = await mount(
    entry,
    {
      '@/api/mappings': {
        mappingsApi: {
          revision: async (id) => ({ ...revision(id), rel_maps: [{ relation_type: 'Legacy' }] }),
          graphContext: async (id) => context(id),
        },
      },
      '@/api/extraction': {
        extractionApi: {
          typeStatistics: async () => ({ state: 'AVAILABLE', types: [legacy, stub] }),
        },
      },
    },
    'otherResults',
    '/',
    undefined,
    'EDITOR',
    { revisionId: 1, runId: 9, executionStatus: 'SUCCESS' },
  )
  t.after(view.stop)
  assert.deepEqual(view.vm.otherResults, [stub])
})
