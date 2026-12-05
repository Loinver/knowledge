import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  deferred,
  mount,
  settle,
} from '../../../semantic-assets/relation-types/__tests__/c1-view-harness.mjs'

test('permission loss invalidates import authorization and stale apply cannot clear a newer operation', async (t) => {
  const requests = []
  const ctx = await mount(
    'views/governance/exchange/components/OntologyRestore.vue',
    {
      '@/api/ontology-restore': {
        ontologyRestoreApi: {
          apply: (_input, signal) => {
            const request = { ...deferred(), signal }
            requests.push(request)
            return request.promise
          },
        },
      },
    },
    'content,preview,applying,restored,apply,canWrite',
    '/',
    (source) =>
      source.replace('const { canWrite } = useAssetAccess()', 'const canWrite = ref(true)'),
  )
  t.after(ctx.stop)
  ctx.vm.content = 'reviewed draft'
  ctx.vm.preview = { can_apply: true, preview_digest: 'first' }
  const first = ctx.vm.apply()
  ctx.vm.canWrite = false
  assert.equal(requests[0].signal.aborted, true)
  assert.equal(ctx.vm.preview, null)
  assert.equal(ctx.vm.applying, false)
  assert.equal(ctx.vm.content, 'reviewed draft')
  ctx.vm.canWrite = true
  ctx.vm.preview = { can_apply: true, preview_digest: 'second' }
  const second = ctx.vm.apply()
  requests[0].resolve({ ontology_id: 1 })
  await first
  assert.equal(ctx.vm.restored, null)
  assert.equal(ctx.vm.applying, true)
  requests[1].resolve({ ontology_id: 2 })
  await second
  assert.equal(ctx.vm.restored.ontology_id, 2)
  assert.equal(ctx.vm.applying, false)
})

test('import preview cannot authorize content edited while its request is pending', async (t) => {
  const first = deferred()
  const calls = []
  const ctx = await mount(
    'views/governance/exchange/components/OntologyRestore.vue',
    {
      '@/api/ontology-restore': {
        ontologyRestoreApi: {
          preview: (payload, signal) => {
            calls.push({ payload, signal })
            return first.promise
          },
        },
      },
    },
    'content,format,preview,loading,error,inspect',
  )
  t.after(ctx.stop)
  ctx.vm.content = 'original RDF'
  const pending = ctx.vm.inspect()
  assert.equal(ctx.vm.loading, true)
  ctx.vm.content = 'changed RDF'
  assert.equal(calls[0].signal.aborted, true)
  first.resolve({ can_apply: true, preview_digest: 'original' })
  await pending
  assert.equal(ctx.vm.preview, null)
  assert.equal(ctx.vm.loading, false)
})

test('import file read cannot replace newer content and oversized files are refused', async (t) => {
  const fileRead = deferred()
  const ctx = await mount(
    'views/governance/exchange/components/OntologyRestore.vue',
    { '@/api/ontology-restore': { ontologyRestoreApi: {} } },
    'content,format,preview,error,loadFile',
  )
  t.after(ctx.stop)
  const pending = ctx.vm.loadFile({
    target: { files: [{ size: 12, name: 'old.ttl', text: () => fileRead.promise }] },
  })
  ctx.vm.content = 'newer'
  fileRead.resolve('older')
  await pending
  assert.equal(ctx.vm.content, 'newer')
  await ctx.vm.loadFile({
    target: { files: [{ size: 65537, text: () => assert.fail('must not read oversized file') }] },
  })
  assert.match(ctx.vm.error, /64 KiB/)
  assert.equal(ctx.vm.preview, null)
})

test('restore applies only the reviewed payload once and requires a new preview after failure', async (t) => {
  const request = deferred()
  const calls = []
  const ctx = await mount(
    'views/governance/exchange/components/OntologyRestore.vue',
    {
      '@/api/ontology-restore': {
        ontologyRestoreApi: {
          apply: (payload) => {
            calls.push(payload)
            return request.promise
          },
        },
      },
    },
    'content,format,preview,applying,restored,error,apply',
  )
  t.after(ctx.stop)
  ctx.vm.content = 'reviewed RDF'
  await ctx.vm.apply()
  assert.equal(calls.length, 0)
  ctx.vm.preview = { can_apply: true, preview_digest: 'digest' }
  const pending = ctx.vm.apply()
  await ctx.vm.apply()
  assert.deepEqual(calls, [{ format: 'turtle', content: 'reviewed RDF', preview_digest: 'digest' }])
  assert.equal(ctx.vm.applying, true)
  request.reject({
    code: 'KG.REVISION_CONFLICT',
    params: { resource: 'ExampleOntology', expected: 1, actual: 2 },
  })
  await pending
  assert.equal(ctx.vm.preview, null)
  assert.equal(ctx.vm.restored, null)
  assert.match(ctx.vm.error, /ExampleOntology/)
  assert.match(ctx.vm.error, /1/)
  assert.match(ctx.vm.error, /2/)
  assert.doesNotMatch(ctx.vm.error, /KG.REVISION_CONFLICT|\{resource\}/)
  assert.equal(ctx.vm.applying, false)
  await ctx.vm.apply()
  assert.equal(calls.length, 1)
})

test('frozen detail requests stay bound to resource and ontology revision', async (t) => {
  const first = deferred()
  const obsolete = deferred()
  const calls = []
  const ctx = await mount(
    'views/governance/exchange/components/OntologyHistory.vue',
    {
      '@/api/ontology-history': {
        ontologyHistoryApi: {
          contents: async (ontologyId, revision) => ({
            ontology_id: ontologyId,
            revision,
            resources: [],
            rules: [],
          }),
          resource: (ontologyId, revision, id, signal) => {
            calls.push({ ontologyId, revision, id, signal })
            return id === 1
              ? first.promise
              : id === 3
                ? obsolete.promise
                : Promise.resolve({ resource_id: 2 })
          },
        },
      },
    },
    'props,resource,rule,contents,detailLoading,open',
    '/',
    (source) =>
      source.replace(
        'defineProps<{ ontologyId: number; revision: number }>()',
        'ref({ ontologyId: 10, revision: 1 }).value',
      ),
  )
  t.after(ctx.stop)
  const pending = ctx.vm.open('resource', 1)
  await ctx.vm.open('resource', 2)
  assert.equal(calls[0].signal.aborted, true)
  first.resolve({ resource_id: 1 })
  await pending
  assert.equal(ctx.vm.resource.resource_id, 2)
  const late = ctx.vm.open('resource', 3)
  ctx.vm.props.revision = 2
  await settle()
  assert.equal(calls[2].signal.aborted, true)
  obsolete.resolve({ resource_id: 3 })
  await late
  assert.equal(ctx.vm.resource, null)
  assert.equal(ctx.vm.contents.revision, 2)
})

test('exchange list and download failures preserve API interpolation values and unknown/network fallback', async (t) => {
  let failure = {
    code: 'KG.INVALID_NAME',
    params: { name: 'ExampleOntology', reason: 'RAW_REASON' },
  }
  const ctx = await mount(
    'views/governance/exchange/OntologyExchangePage.vue',
    {
      '@/api/ontology': {
        ontologyApi: {
          list: async () => {
            throw failure
          },
          export: async () => {
            throw failure
          },
        },
      },
    },
    'load,download,error,ontologies,selectedId,revision,downloading,success',
  )
  t.after(ctx.stop)
  assert.equal(ctx.vm.error, 'Invalid machine name: ExampleOntology')
  ctx.vm.ontologies = [{ id: 1, name: 'ExampleOntology', current_revision: 2 }]
  ctx.vm.selectedId = 1
  for (const [cause, expected] of [
    [failure, 'Invalid machine name: ExampleOntology'],
    [
      { code: 'KG.UNRECOGNIZED_TEST_CODE', params: { reason: 'RAW_REASON' } },
      'Unknown error: KG.UNRECOGNIZED_TEST_CODE',
    ],
    [new Error('RAW_NETWORK_MESSAGE'), 'Network error, please retry later'],
  ]) {
    failure = cause
    ctx.vm.error = ''
    await ctx.vm.download()
    assert.equal(ctx.vm.error, expected)
    assert.equal(ctx.vm.downloading, false)
    assert.equal(ctx.vm.success, false)
    assert.doesNotMatch(ctx.vm.error, /RAW_REASON|RAW_NETWORK_MESSAGE|\{name\}/)
  }
})

test('restore preview and apply show the same parameterized API explanation in the existing error state', async (t) => {
  const failure = { code: 'KG.INVALID_NAME', params: { name: 'RestoredOntology' } }
  const ctx = await mount(
    'views/governance/exchange/components/OntologyRestore.vue',
    {
      '@/api/ontology-restore': {
        ontologyRestoreApi: {
          preview: async () => {
            throw failure
          },
          apply: async () => {
            throw failure
          },
        },
      },
    },
    'content,preview,loading,error,applying,restored,inspect,apply',
  )
  t.after(ctx.stop)
  ctx.vm.content = 'reviewed RDF'
  await ctx.vm.inspect()
  assert.equal(ctx.vm.error, 'Invalid machine name: RestoredOntology')
  assert.equal(ctx.vm.loading, false)
  ctx.vm.preview = { can_apply: true, preview_digest: 'reviewed-digest' }
  await ctx.vm.apply()
  assert.equal(ctx.vm.error, 'Invalid machine name: RestoredOntology')
  assert.equal(ctx.vm.applying, false)
  assert.equal(ctx.vm.preview, null)
  assert.equal(ctx.vm.restored, null)
  assert.equal(ctx.vm.content, 'reviewed RDF')
})

test('history list, resource and rule failures translate params without raw backend feedback', async (t) => {
  const failure = {
    code: 'KG.INVALID_NAME',
    params: { name: 'FrozenResource' },
    message: 'RAW_BACKEND_MESSAGE',
  }
  const fail = async () => {
    throw failure
  }
  const ctx = await mount(
    'views/governance/exchange/components/OntologyHistory.vue',
    {
      '@/api/ontology-history': {
        ontologyHistoryApi: { contents: fail, resource: fail, rule: fail },
      },
    },
    'error,loading,detailLoading,contents,resource,rule,open',
    '/',
    (source) =>
      source.replace(
        'defineProps<{ ontologyId: number; revision: number }>()',
        'ref({ ontologyId: 1, revision: 2 }).value',
      ),
  )
  t.after(ctx.stop)
  assert.equal(ctx.vm.error, 'Invalid machine name: FrozenResource')
  assert.equal(ctx.vm.loading, false)
  assert.equal(ctx.vm.contents, null)
  for (const kind of ['resource', 'rule']) {
    await ctx.vm.open(kind, 3)
    assert.equal(ctx.vm.error, 'Invalid machine name: FrozenResource')
    assert.equal(ctx.vm.detailLoading, false)
    assert.equal(ctx.vm.resource, null)
    assert.equal(ctx.vm.rule, null)
    assert.doesNotMatch(ctx.vm.error, /RAW_BACKEND_MESSAGE|\{name\}/)
  }
})
