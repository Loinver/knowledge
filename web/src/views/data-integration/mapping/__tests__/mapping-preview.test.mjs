import assert from 'node:assert/strict'
import { test } from 'node:test'

import { effectScope, ref } from 'vue'

import { compile, deferred } from '../../../../testing/view-harness.mjs'

const clean = () => ({ entities: [], relations: [], summary: { error_count: 0 } })

async function setup(t) {
  const reads = []
  const built = await compile('views/data-integration/mapping/composables/useMappingPreview.ts', {
    '@/api/mappings': {
      mappingsApi: {
        compile: (id, params, signal) => {
          const read = { id, params, signal, ...deferred() }
          reads.push(read)
          return read.promise
        },
      },
    },
  })
  t.after(built.cleanup)
  const scope = effectScope()
  t.after(() => scope.stop())
  const mapping = ref({ id: 1, edit_revision: 7, status: 'DRAFT' })
  const datasource = ref(3)
  const limit = ref(20)
  const generation = ref(1)
  const draft = ref('draft A')
  const signature = () =>
    JSON.stringify([generation.value, mapping.value, datasource.value, limit.value, draft.value])
  const state = scope.run(() =>
    built.mod.useMappingPreview({
      getMapping: () => mapping.value,
      getDatasourceId: () => datasource.value,
      getLimit: () => limit.value,
      getSignature: signature,
      getGeneration: () => generation.value,
    }),
  )
  return { reads, scope, mapping, datasource, limit, generation, draft, signature, state }
}

test('preview sends one bounded cancellable request and accepts only the current clean result', async (t) => {
  const ctx = await setup(t)
  ctx.limit.value = 500
  const run = ctx.state.execute()
  assert.equal(await ctx.state.execute(), false)
  assert.equal(ctx.reads.length, 1)
  assert.deepEqual(ctx.reads[0].params, { datasource_id: 3, limit: 100, use_draft: true })
  assert.equal(ctx.state.loading.value, true)
  ctx.reads[0].resolve(clean())
  assert.equal(await run, true)
  assert.equal(ctx.state.currentPreviewIsClean.value, true)
  assert.equal(ctx.state.previewSignature.value, ctx.signature())
  assert.equal(ctx.state.loading.value, false)
  ctx.draft.value = 'changed draft'
  assert.equal(ctx.state.currentPreviewIsClean.value, false)
  ctx.state.invalidate()
  assert.equal(ctx.state.preview.value, null)
  assert.equal(ctx.state.previewInvalidated.value, true)
})

for (const outcome of ['success', 'failure']) {
  test(`old ${outcome} and finally cannot overwrite the next mapping's active preview`, async (t) => {
    const ctx = await setup(t)
    const old = ctx.state.execute()
    ctx.mapping.value = { id: 2, edit_revision: 9, status: 'DRAFT' }
    ctx.generation.value++
    assert.equal(ctx.reads[0].signal.aborted, true)
    const current = ctx.state.execute()
    if (outcome === 'success') ctx.reads[0].resolve(clean())
    else ctx.reads[0].reject({ code: 'KG.SOURCE_UNREACHABLE' })
    assert.equal(await old, false)
    assert.equal(ctx.state.loading.value, true)
    assert.equal(ctx.state.preview.value, null)
    assert.equal(ctx.state.error.value, null)
    ctx.reads[1].resolve(clean())
    assert.equal(await current, true)
    assert.equal(ctx.state.loading.value, false)
    assert.equal(ctx.state.currentPreviewIsClean.value, true)
  })
}

for (const changed of ['revision', 'status', 'generation', 'draft', 'source', 'limit']) {
  test(`a pending preview is rejected when its ${changed} changes`, async (t) => {
    const ctx = await setup(t)
    const run = ctx.state.execute()
    if (changed === 'revision') ctx.mapping.value.edit_revision++
    else if (changed === 'status') ctx.mapping.value.status = 'PUBLISHED'
    else if (changed === 'generation') ctx.generation.value++
    else if (changed === 'draft') ctx.draft.value = 'draft B'
    else if (changed === 'source') ctx.datasource.value = 4
    else ctx.limit.value = 10
    ctx.reads[0].resolve(clean())
    assert.equal(await run, false)
    assert.equal(ctx.state.preview.value, null)
    assert.equal(ctx.state.currentPreviewIsClean.value, false)
    assert.equal(ctx.state.loading.value, false)
  })
}

test('current failures retain draft inputs and retry replaces the error; unmount rejects late results', async (t) => {
  const ctx = await setup(t)
  const run = ctx.state.execute()
  const error = { code: 'KG.SOURCE_UNREACHABLE', params: { reason: 'timeout' } }
  ctx.reads[0].reject(error)
  assert.equal(await run, false)
  assert.equal(ctx.state.error.value, error)
  assert.equal(ctx.draft.value, 'draft A')
  const retry = ctx.state.execute()
  assert.equal(ctx.state.error.value, null)
  ctx.scope.stop()
  assert.equal(ctx.reads[1].signal.aborted, true)
  ctx.reads[1].resolve(clean())
  assert.equal(await retry, false)
  assert.equal(ctx.state.preview.value, null)
  assert.equal(ctx.state.loading.value, false)
  assert.equal(await ctx.state.execute(), false)
  assert.equal(ctx.reads.length, 2)
})

test('summary and cell-level validation failures both prevent a clean preview', async (t) => {
  const ctx = await setup(t)
  for (const result of [
    { ...clean(), summary: { error_count: 2 } },
    { ...clean(), entities: [{ errors: [], rows: [{ cells: [{ status: 'error' }] }] }] },
    { ...clean(), relations: [{ errors: ['missing endpoint'] }] },
  ]) {
    const run = ctx.state.execute()
    ctx.reads.at(-1).resolve(result)
    assert.equal(await run, true)
    assert.ok(ctx.state.resultErrorCount.value > 0)
    assert.equal(ctx.state.currentPreviewIsClean.value, false)
  }
})

test('only the matching saved preview can be rebound to the parent-approved revision', async (t) => {
  const ctx = await setup(t)
  const run = ctx.state.execute()
  ctx.reads[0].resolve(clean())
  await run
  const before = ctx.signature()
  ctx.mapping.value.edit_revision++
  assert.equal(ctx.state.currentPreviewIsClean.value, false)
  ctx.state.acceptSavedDraft('wrong signature')
  assert.equal(ctx.state.currentPreviewIsClean.value, false)
  ctx.state.acceptSavedDraft(before)
  assert.equal(ctx.state.currentPreviewIsClean.value, true)
  ctx.state.invalidate()
  ctx.state.acceptSavedDraft(ctx.signature())
  assert.equal(ctx.state.currentPreviewIsClean.value, false)
})
