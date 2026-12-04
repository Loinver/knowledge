import assert from 'node:assert/strict'
import { test } from 'node:test'

import { compile, deferred, settle } from '../../../../testing/view-harness.mjs'
import { mount } from '../../relation-types/__tests__/c1-view-harness.mjs'

const namespace = { id: 9, prefix: 'example', iri: 'https://example.org/', protected: false }
const resource = (id = 1) => ({
  id,
  name: `Type${id}`,
  iri: `https://example.org/Type${id}`,
  namespace_id: 9,
  status: 'DRAFT',
  current_revision: 0,
  edit_revision: 4,
  label_i18n: { 'en-US': `Type ${id}` },
  data_props: [],
  parent_ids: [],
  domain_spec: { type_id: 1 },
  range_spec: { type_id: 2 },
  owl: {},
})
const stubs = (namespacesApi, extra = {}) => ({
  '@/api/namespaces': { namespacesApi },
  '@/api/entity-types': {
    entityTypesApi: {
      list: async () => [],
      page: async () => ({ items: [], total: 0, page: 1, page_size: 20 }),
      stats: async () => ({}),
      get: async () => resource(),
      usages: async () => ({}),
      ...extra.entity,
    },
  },
  '@/api/relations': {
    relationsApi: {
      list: async () => [],
      get: async () => resource(),
      usages: async () => ({}),
      ...extra.relation,
    },
  },
  '@/api/domains': { domainsApi: { list: async () => [] } },
})

for (const area of ['entity-types', 'relation-types']) {
  const page = area === 'entity-types' ? 'EntityTypesPage' : 'RelationTypesPage'
  const entry = `views/semantic-assets/${area}/${page}.vue`
  const expose =
    'namespaces,namespacesLoading,namespacesLoaded,namespacesError,loadNamespaces,showCreate,formData,onNamespaceCreated'
  test(`${area}: dependency loading, failure, empty and populated responses preserve creation inputs`, async (t) => {
    const requests = []
    const ctx = await mount(
      entry,
      stubs({
        list: () => {
          const request = deferred()
          requests.push(request)
          return request.promise
        },
      }),
      expose,
    )
    t.after(ctx.stop)
    ctx.vm.showCreate = true
    ctx.vm.formData.name = 'DraftType'
    ctx.vm.formData.labelZh = '用户草稿'
    if (area === 'relation-types') {
      ctx.vm.formData.domainType = 1
      ctx.vm.formData.rangeType = 2
    }
    const draft = JSON.stringify(ctx.vm.formData)
    assert.equal(ctx.vm.namespacesLoading, true)
    assert.equal(ctx.vm.namespacesLoaded, false)
    assert.equal(ctx.vm.namespacesError, '')
    requests[0].reject({ code: 'KG.SOURCE_UNREACHABLE' })
    await settle()
    assert.equal(ctx.vm.namespacesLoading, false)
    assert.equal(ctx.vm.namespacesLoaded, false)
    assert.ok(ctx.vm.namespacesError)
    const retry = ctx.vm.loadNamespaces()
    requests[1].resolve([])
    await retry
    assert.equal(ctx.vm.namespacesLoaded, true)
    assert.equal(ctx.vm.namespacesError, '')
    assert.deepEqual(ctx.vm.namespaces, [])
    const populated = ctx.vm.loadNamespaces()
    requests[2].resolve([namespace])
    await populated
    assert.deepEqual(ctx.vm.namespaces, [namespace])
    assert.equal(JSON.stringify(ctx.vm.formData), draft)
    ctx.vm.onNamespaceCreated({ ...namespace, id: 10, prefix: 'created' })
    assert.equal(ctx.vm.formData.namespace_id, 10)
  })

  test(`${area}: superseded and unmounted namespace responses cannot replace current options`, async (t) => {
    const requests = []
    const ctx = await mount(
      entry,
      stubs({
        list: (signal) => {
          const request = deferred()
          requests.push({ ...request, signal })
          return request.promise
        },
      }),
      expose,
    )
    t.after(ctx.stop)
    const retry = ctx.vm.loadNamespaces()
    requests[1].resolve([namespace])
    await retry
    requests[0].resolve([])
    await settle()
    assert.equal(requests[0].signal.aborted, true)
    assert.deepEqual(ctx.vm.namespaces, [namespace])
    const last = ctx.vm.loadNamespaces()
    ctx.stop()
    requests[2].resolve([])
    await last
    assert.equal(requests[2].signal.aborted, true)
    assert.deepEqual(ctx.vm.namespaces, [namespace])
  })
}

test('API clients transmit zero/current edit revisions and keep explicit legacy omission', async (t) => {
  const calls = []
  const http = {
    post: async (...args) => {
      calls.push(args)
      return { data: { revision: 1 } }
    },
  }
  for (const [file, name, area] of [
    ['entity-types', 'entityTypesApi', 'entity-types'],
    ['relations', 'relationsApi', 'relations'],
  ]) {
    const built = await compile(`api/${file}.ts`, { '@/api/client': { http } })
    t.after(built.cleanup)
    const api = built.mod[name]
    await api.publish(1, 0)
    await api.publish(1, 4)
    await api.publish(1)
    const recent = calls.slice(-3)
    assert.equal(recent[0][0], `/${area}/1/publish`)
    assert.equal(recent[0][2].headers['If-Edit-Match'], 0)
    assert.equal(recent[1][2].headers['If-Edit-Match'], 4)
    assert.equal(recent[2][2].headers, undefined)
  }
})

for (const area of ['entity-types', 'relation-types']) {
  const page = area === 'entity-types' ? 'EntityTypeDetailPage' : 'RelationTypeDetailPage'
  test(`${area}: detail publication uses the displayed edit revision and never replays after a conflict`, async (t) => {
    let latest = resource()
    const calls = []
    const api = {
      get: async () => latest,
      publish: async (...args) => {
        calls.push(args)
        throw {
          code: 'KG.REVISION_CONFLICT',
          params: { resource: 'Type1', expected: 4, actual: 5 },
        }
      },
    }
    const ctx = await mount(
      `views/semantic-assets/${area}/${page}.vue`,
      stubs(
        { list: async () => [] },
        {
          [area === 'entity-types' ? 'entity' : 'relation']: api,
        },
      ),
      'data,error,handlePublish,loadDetail',
      '/entities/1',
    )
    t.after(ctx.stop)
    await ctx.vm.handlePublish()
    assert.deepEqual(calls, [[1, 4]])
    assert.ok(ctx.vm.error)
    assert.equal(ctx.vm.data.status, 'DRAFT')
    latest = { ...resource(), edit_revision: 5, label_i18n: { 'en-US': 'Changed draft' } }
    await ctx.vm.loadDetail()
    assert.equal(calls.length, 1)
    await ctx.vm.handlePublish()
    assert.deepEqual(calls[1], [1, 5])
    ctx.vm.data = { ...latest, edit_revision: undefined }
    await ctx.vm.handlePublish()
    assert.equal(calls.length, 2, 'formal pages cannot publish without a revision')
  })
}

test('relation list publication uses displayed details and never fetches then blindly publishes', async (t) => {
  const calls = []
  let latest = resource()
  const ctx = await mount(
    'views/semantic-assets/relation-types/RelationTypesPage.vue',
    stubs(
      { list: async () => [] },
      {
        relation: {
          list: async () => [latest],
          get: async () => latest,
          publish: async (...args) => {
            calls.push(args)
            throw { code: 'KG.REVISION_CONFLICT' }
          },
        },
      },
    ),
    'items,details,publish,actionError,refreshPublications',
  )
  t.after(ctx.stop)
  await settle()
  await ctx.vm.publish(ctx.vm.items[0])
  assert.deepEqual(calls, [[1, 4]])
  latest = { ...resource(), edit_revision: 6 }
  await ctx.vm.refreshPublications()
  assert.equal(calls.length, 1)
  await ctx.vm.publish(ctx.vm.items[0])
  assert.deepEqual(calls[1], [1, 6])
  ctx.vm.details = {}
  await ctx.vm.publish(ctx.vm.items[0])
  assert.equal(calls.length, 2)
  ctx.vm.details = { 1: { ...latest, edit_revision: undefined } }
  await ctx.vm.publish(ctx.vm.items[0])
  assert.equal(calls.length, 2)
})
