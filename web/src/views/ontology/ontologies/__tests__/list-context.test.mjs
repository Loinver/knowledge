import assert from 'node:assert/strict'
import { test } from 'node:test'

import { deferred, mount, settle } from '../../../../testing/view-harness.mjs'

const ontology = {
  id: 1,
  name: 'Ontology1',
  label_i18n: { 'en-US': 'Ontology 1' },
  status: 'DRAFT',
  current_revision: 0,
}
async function setup(t, api = {}, start = '/ontology/ontologies?page=2&page_size=50&q=alpha') {
  const ctx = await mount(
    'views/ontology/ontologies/OntologiesPage.vue',
    {
      '@/api/ontology': {
        ontologyApi: { list: async () => [ontology], remove: async () => {}, ...api },
      },
    },
    'page,pageSize,searchQuery,appliedQuery,loading,remove,error,notice,removingId,statusFilter',
    start,
  )
  t.after(ctx.stop)
  return ctx
}

test('ontology URL restores page and size together without clamping while the first read is pending', async (t) => {
  const pending = deferred()
  const ctx = await setup(t, { list: () => pending.promise })
  assert.equal(ctx.vm.loading, true)
  assert.equal(ctx.vm.page, 2)
  assert.equal(ctx.vm.pageSize, 50)
  await ctx.router.push('/ontology/ontologies?page=3&page_size=20&status=DRAFT&q=beta')
  await settle()
  assert.equal(ctx.vm.page, 3)
  assert.equal(ctx.vm.pageSize, 20)
  assert.equal(ctx.vm.appliedQuery, 'beta')
  ctx.vm.pageSize = 100
  await settle()
  assert.equal(ctx.vm.page, 1)
  assert.equal(ctx.router.currentRoute.value.query.page_size, '100')
  pending.resolve([ontology])
  await settle()
})

test('ontology delete returns an awaited failure and allows a successful retry', async (t) => {
  const pending = deferred()
  let call = 0
  const ctx = await setup(t, { remove: () => (++call === 1 ? pending.promise : Promise.resolve()) })
  const deleting = ctx.vm.remove(ontology)
  assert.equal(ctx.vm.removingId, 1)
  assert.equal(await ctx.vm.remove(ontology), false)
  pending.reject({ code: 'KG.INTERNAL_ERROR', params: {} })
  assert.equal(await deleting, false)
  assert.ok(ctx.vm.error)
  assert.equal(ctx.vm.removingId, null)
  assert.equal(await ctx.vm.remove(ontology), true)
  assert.ok(ctx.vm.notice)
})
