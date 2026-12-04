import assert from 'node:assert/strict'
import { test } from 'node:test'

import { deferred, mount, settle } from '../../../../testing/view-harness.mjs'

const entry = 'views/data-integration/mapping/components/ExtractionSuggestions.vue'
const expose =
  'generate,apply,discard,retry,retryLabel,failedAction,toggle,items,selected,loading,validating,busyId,error,notice,auth,matchedEvidence'
async function suggestions(t, api, props, role = 'EDITOR') {
  const view = await mount(
    entry,
    { '@/api/ai': { aiApi: api, suggestionPayloadLines: () => [] } },
    expose,
    '/',
    undefined,
    role,
    {
      kind: 'DOCUMENT_FACTS',
      title: 'Suggestions',
      targetId: 1,
      text: 'original evidence',
      ...props,
    },
  )
  t.after(view.stop)
  return view
}

test('invalid AI source context makes zero generation or fact writes', async (t) => {
  const writes = []
  const { vm } = await suggestions(
    t,
    {
      extractDocument: async () => writes.push('generate'),
      apply: async () => writes.push('apply'),
    },
    { text: '', reviewOnly: true, validateContext: async () => false },
  )
  await vm.generate()
  vm.selected = [1]
  await vm.apply(1)
  assert.deepEqual(writes, [])
  assert.equal(vm.validating, false)
  assert.equal(vm.loading, false)
})

test('AI context validation prevents duplicate generation and role downgrade prevents writing', async (t) => {
  const validation = deferred()
  const writes = []
  const { vm } = await suggestions(
    t,
    { extractDocument: async () => writes.push('generate') },
    { validateContext: () => validation.promise },
  )
  const pending = vm.generate()
  await settle()
  assert.equal(vm.validating, true)
  await vm.generate()
  vm.auth.user.role = 'VIEWER'
  validation.resolve(true)
  await pending
  assert.deepEqual(writes, [])
})

test('AI generation blocks applying stale suggestions and review-only never persists facts', async (t) => {
  const generating = deferred()
  const writes = []
  const { vm } = await suggestions(
    t,
    {
      extractDocument: () => generating.promise,
      apply: async (id) => writes.push(['apply', id]),
      discard: async (id) => writes.push(['discard', id]),
    },
    { reviewOnly: true },
  )
  vm.items = [{ id: 1, title: 'Old suggestion' }]
  vm.selected = [1]
  const pending = vm.generate()
  await vm.apply(1)
  await vm.discard(1)
  vm.toggle(1)
  assert.deepEqual(vm.selected, [1])
  assert.deepEqual(writes, [])
  generating.resolve([
    { id: 2, title: 'New suggestion', payload: { evidence: 'original evidence' } },
  ])
  await pending
  assert.equal(vm.matchedEvidence(vm.items[0]), 'original evidence')
  vm.toggle(2)
  await vm.apply(2)
  assert.deepEqual(writes, [])
})

test('fusion editor keeps numeric zero for validation and clears stale display on external null', async (t) => {
  const updates = []
  const { vm, stop } = await mount(
    'views/data-integration/mapping/components/FusionPolicyEditor.vue',
    {},
    'priority,nullPolicy,conflictPolicy,update',
    '/',
    undefined,
    'EDITOR',
    {
      modelValue: { priority: 1, null_policy: 'KEEP', conflict_policy: 'PRIORITY' },
      'onUpdate:modelValue': (value) => updates.push(value),
    },
  )
  t.after(stop)
  vm.priority = 0
  vm.update()
  const internal = updates.at(-1)
  assert.equal(internal.priority, 0)
  assert.equal(internal.null_policy, 'KEEP')
  vm.$.props.modelValue = null
  await settle()
  assert.equal(vm.priority, null)
  assert.equal(vm.nullPolicy, null)
  assert.equal(vm.conflictPolicy, null)
})

for (const action of ['apply', 'discard']) {
  test(`${action} retry reads the original suggestion and never regenerates`, async (t) => {
    const item = { id: 7, target_id: 1, kind: 'MAPPING_SUGGEST', status: 'PENDING', payload: {} }
    const calls = []
    let failures = 1
    const { vm } = await suggestions(
      t,
      {
        suggestMapping: async () => {
          calls.push('generate')
          return [item]
        },
        get: async (id) => {
          calls.push(['get', id])
          return item
        },
        [action]: async (id) => {
          calls.push([action, id])
          if (failures--) throw { code: 'NETWORK_ERROR' }
        },
      },
      { kind: 'MAPPING_SUGGEST', datasourceId: 2 },
    )
    await vm.generate()
    vm.toggle(7)
    await vm[action](7)
    assert.deepEqual(vm.selected, [7])
    await vm.retry()
    assert.deepEqual(calls, ['generate', [action, 7], ['get', 7], [action, 7]])
    assert.deepEqual(vm.items, [])
  })
}

test('lost applied response is reconciled without a second write', async (t) => {
  const item = { id: 7, target_id: 1, kind: 'MAPPING_SUGGEST', status: 'APPLIED', payload: {} }
  let writes = 0
  const { vm } = await suggestions(
    t,
    {
      get: async () => item,
      apply: async () => {
        writes++
        throw { code: 'NETWORK_ERROR' }
      },
    },
    { kind: 'MAPPING_SUGGEST', datasourceId: 2 },
  )
  vm.items = [{ ...item, status: 'PENDING' }]
  vm.selected = [7]
  await vm.apply(7)
  await vm.retry()
  assert.equal(writes, 1)
  assert.deepEqual(vm.items, [])
  assert.equal(vm.error, '')
})

test('conflict recovery requires reviewing again and obsolete recovery cannot mutate a new context', async (t) => {
  const item = { id: 7, target_id: 1, kind: 'MAPPING_SUGGEST', status: 'PENDING', payload: {} }
  let writes = 0
  const api = {
    get: async () => item,
    apply: async () => {
      writes++
      throw { code: 'KG.REVISION_CONFLICT', status: 409 }
    },
  }
  const { vm } = await suggestions(t, api, { kind: 'MAPPING_SUGGEST', datasourceId: 2 })
  vm.items = [item]
  vm.selected = [7]
  await vm.apply(7)
  await vm.retry()
  assert.equal(writes, 1)
  assert.deepEqual(vm.selected, [])
  assert.equal(vm.items[0].id, 7)
  vm.selected = [7]
  await vm.apply(7)
  const request = deferred()
  api.get = () => request.promise
  const pending = vm.retry()
  vm.$.props.targetId = 2
  await settle()
  request.resolve(item)
  await pending
  assert.deepEqual(vm.items, [])
  assert.equal(vm.error, '')
  assert.equal(vm.busyId, null)
})

for (const reason of ['context_changed_regenerate', 'context_missing_regenerate']) {
  test(`${reason} offers explicit regeneration and requires reviewing new suggestions`, async (t) => {
    const old = { id: 7, target_id: 1, kind: 'MAPPING_SUGGEST', status: 'PENDING', payload: {} }
    const fresh = { ...old, id: 8 }
    let writes = 0,
      generations = 0,
      reads = 0
    const { vm } = await suggestions(
      t,
      {
        get: async () => {
          reads++
          return old
        },
        apply: async () => {
          writes++
          throw { code: 'KG.SUGGESTION_NOT_APPLICABLE', params: { reason } }
        },
        suggestMapping: async () => {
          generations++
          return [fresh]
        },
      },
      { kind: 'MAPPING_SUGGEST', datasourceId: 2 },
    )
    vm.items = [old]
    vm.selected = [7]
    await vm.apply(7)
    assert.equal(generations, 0, 'conflict itself must never trigger generation')
    await vm.apply(7)
    assert.equal(writes, 1, 'known obsolete context cannot be applied again')
    await vm.retry()
    assert.equal(generations, 1)
    assert.equal(reads, 0, 'reading immutable old context cannot repair it')
    assert.deepEqual(vm.items, [fresh])
    assert.deepEqual(vm.selected, [])
    await vm.apply(8)
    assert.equal(writes, 1, 'new suggestions require explicit review and selection')
  })
}
