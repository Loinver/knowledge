import assert from 'node:assert/strict'
import { test } from 'node:test'

import { deferred, mount, settle } from '../../../../testing/view-harness.mjs'

const entity = (id) => ({
  id,
  name: `Entity${id}`,
  label_i18n: { 'en-US': `Entity ${id}` },
  data_props: [
    {
      name: `field${id}`,
      label_i18n: { 'en-US': `Field ${id}` },
      datatype: 'string',
      nullable: false,
    },
  ],
})
const usage = () => ({
  relations: [],
  rules: [],
  validations: [],
  ontologies: [],
  domains: [],
  revisions: [],
})
const mountInspector = (api = {}, ontology = {}, history = {}) =>
  mount(
    'views/semantic-assets/components/AssetInspectionContent.vue',
    {
      '@/api/entity-types': {
        entityTypesApi: { get: async (id) => entity(id), usages: async () => usage(), ...api },
      },
      '@/api/ontology': { ontologyApi: { refs: async () => [], ...ontology } },
      '@/api/ontology-history': {
        ontologyHistoryApi: { contents: async () => ({ resources: [] }), ...history },
      },
    },
    'detail,usages,fields,detailLoading,usagesLoading,detailError,usagesError,loadUsages,pins,inspectPin',
    '/',
    (source) => source.replaceAll("from '@/components/ui'", "from '@/components/ui/index'"),
    'EDITOR',
    { id: 1, kind: 'entity' },
  )

test('inspector discards an old entity and usage response after a new selection', async (t) => {
  const oldDetail = deferred()
  const oldUsage = deferred()
  const signals = []
  const ctx = await mountInspector({
    get: (id, signal) => {
      signals.push(signal)
      return id === 1 ? oldDetail.promise : Promise.resolve(entity(id))
    },
    usages: (id) => (id === 1 ? oldUsage.promise : Promise.resolve(usage())),
  })
  t.after(ctx.stop)
  ctx.vm.$.props.id = 2
  await settle()
  assert.equal(signals[0].aborted, true)
  assert.equal(ctx.vm.detail.id, 2)
  oldDetail.resolve(entity(1))
  oldUsage.resolve({ ...usage(), validations: [{ check_code: 'OLD', state: 'PASS' }] })
  await settle()
  assert.equal(ctx.vm.detail.id, 2)
  assert.equal(ctx.vm.fields[0].name, 'field2')
  assert.deepEqual(ctx.vm.usages.validations, [])
  assert.equal(ctx.vm.detailLoading, false)
})

test('usage failure remains distinct from a successful empty result and retry keeps current fields', async (t) => {
  let attempts = 0
  const ctx = await mountInspector({
    usages: async () => {
      if (++attempts === 1) throw { code: 'KG.NOT_FOUND' }
      return usage()
    },
  })
  t.after(ctx.stop)
  assert.equal(ctx.vm.detail.id, 1)
  assert.equal(ctx.vm.usages, null)
  assert.notEqual(ctx.vm.usagesError, '')
  assert.equal(ctx.vm.usagesLoading, false)
  await ctx.vm.loadUsages()
  assert.equal(ctx.vm.usagesError, '')
  assert.deepEqual(ctx.vm.usages.validations, [])
  assert.equal(ctx.vm.fields[0].name, 'field1')
})

test('pin inspection matches the asset identity and rejects references from the previous object', async (t) => {
  const delayed = deferred()
  let calls = 0
  const ctx = await mountInspector(
    {},
    {
      refs: () =>
        ++calls === 1
          ? delayed.promise
          : Promise.resolve([
              { resource_id: 1, pinned_revision: 8 },
              { resource_id: 2, pinned_revision: 3 },
            ]),
    },
  )
  t.after(ctx.stop)
  const old = ctx.vm.inspectPin(10, 0)
  ctx.vm.$.props.id = 2
  await settle()
  delayed.resolve([{ resource_id: 1, pinned_revision: 8 }])
  await old
  assert.deepEqual(ctx.vm.pins, {})
  await ctx.vm.inspectPin(10, 0)
  assert.equal(ctx.vm.pins[10].value, 3)
  assert.equal(ctx.vm.pins[10].found, true)
})

test('published references use the immutable snapshot even when working refs are unpinned', async (t) => {
  const calls = []
  const ctx = await mountInspector(
    {},
    {
      refs: async () => {
        throw new Error('Working refs must not stand in for a published snapshot')
      },
    },
    {
      contents: async (id, revision) => {
        calls.push([id, revision])
        return {
          resources: [
            { resource_id: 1, revision: 3 },
            { resource_id: 2, revision: 8 },
          ],
        }
      },
    },
  )
  t.after(ctx.stop)
  await ctx.vm.inspectPin(10, 7)
  assert.deepEqual(calls, [[10, 7]])
  assert.equal(ctx.vm.pins[10].value, 3)
})

test('a nullable field with a positive minimum cardinality is still required', async (t) => {
  const ctx = await mountInspector({
    get: async (id) => ({
      ...entity(id),
      data_props: [
        { name: 'many', nullable: true, min_cardinality: 1 },
        { name: 'optional', nullable: true, min_cardinality: 0 },
        { name: 'single', nullable: false },
      ],
    }),
  })
  t.after(ctx.stop)
  assert.deepEqual(
    ctx.vm.fields.map((field) => field.required),
    [true, false, true],
  )
})
