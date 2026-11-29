import assert from 'node:assert/strict'
import { test } from 'node:test'

import { mount, settle } from '../../../testing/view-harness.mjs'

const rows = [
  { id: 1, name: 'PublishedParent', status: 'PUBLISHED', parent_id: null },
  { id: 2, name: 'DraftChild', status: 'DRAFT', parent_id: 1 },
  { id: 3, name: 'UnrelatedPublished', status: 'PUBLISHED', parent_id: null },
]

for (const domain of [false, true]) {
  test(`dashboard draft status is consumed, synchronized and restored by ${domain ? 'domains' : 'ontologies'}`, async (t) => {
    const ctx = await mount(
      domain
        ? 'views/semantic-assets/business-domains/BusinessDomainsPage.vue'
        : 'views/ontology/ontologies/OntologiesPage.vue',
      domain
        ? {
            '@/api/domains': { domainsApi: { list: async () => rows } },
            '@/api/entity-types': { entityTypesApi: { list: async () => [] } },
            '@/api/relations': { relationsApi: { list: async () => [] } },
          }
        : { '@/api/ontology': { ontologyApi: { list: async () => rows } } },
      domain ? 'statusFilter,filteredItems,domainTree' : 'statusFilter,visibleItems',
      '/list?status=DRAFT&from=dashboard',
    )
    t.after(ctx.stop)
    const visible = () => (domain ? ctx.vm.filteredItems : ctx.vm.visibleItems)
    assert.equal(ctx.vm.statusFilter, 'DRAFT')
    assert.deepEqual(
      visible().map((row) => row.id),
      [2],
    )
    if (domain) {
      assert.equal(ctx.vm.domainTree.length, 1)
      assert.equal(ctx.vm.domainTree[0].key, 1)
      assert.equal(ctx.vm.domainTree[0].disabled, true)
      assert.equal(ctx.vm.domainTree[0].children[0].key, 2)
      assert.equal(ctx.vm.domainTree[0].children[0].disabled, false)
    }
    await ctx.router.push('/list?status=PUBLISHED&from=dashboard')
    assert.deepEqual(
      visible().map((row) => row.id),
      [1, 3],
    )
    ctx.router.back()
    await settle()
    assert.equal(ctx.vm.statusFilter, 'DRAFT')
    assert.deepEqual(
      visible().map((row) => row.id),
      [2],
    )
    ctx.router.forward()
    await settle()
    assert.equal(ctx.vm.statusFilter, 'PUBLISHED')
    ctx.vm.statusFilter = null
    await settle()
    assert.equal(ctx.router.currentRoute.value.query.status, undefined)
    assert.equal(ctx.router.currentRoute.value.query.from, 'dashboard')
    assert.equal(visible().length, 3)
    await ctx.router.push('/list?status=invalid')
    assert.equal(ctx.vm.statusFilter, null)
    assert.equal(visible().length, 3)
  })
}
