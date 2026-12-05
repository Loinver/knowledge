import assert from 'node:assert/strict'
import { test } from 'node:test'

import { deferred, mountAsset, settle } from './list-context-harness.mjs'

const relation = (id = 1) => ({
  id,
  name: `Relation${id}`,
  namespace_id: 1,
  label_i18n: { 'zh-CN': `关系${id}`, 'en-US': `Relation ${id}` },
  status: 'DRAFT',
  current_revision: 0,
  edit_revision: 1,
  domain_spec: { type_id: 1, cardinality: { min: 0, max: -1 } },
  range_spec: { type_id: 2, cardinality: { min: 0, max: -1 } },
  enable_attributes: false,
  owl: {},
})
const expose =
  'items,page,searchQuery,view,statusFilter,domainFilter,selected,goToDetail,showCreate,formData,creating,createVisible,handleCreate,createError,pageActive,preview'
const extras =
  ',pageSize,appliedQuery,openEdit,openCreate,handleEdit,showEdit,editing,editVisible,editError,editValidating'
function stubs(area, api = {}) {
  return {
    '@/api/entity-types': {
      entityTypesApi: {
        list: async () => [],
        get: async (id) => ({ ...relation(id), parent_ids: [], data_props: [] }),
        usages: async () => ({}),
        page: async (params) => ({ items: [relation(21)], total: 200, ...params }),
        stats: async () => ({}),
        ...(area === 'entity-types' ? api : {}),
      },
    },
    '@/api/relations': {
      relationsApi: {
        list: async () => Array.from({ length: 120 }, (_, index) => relation(index + 1)),
        get: async (id) => relation(id),
        ...(area === 'relation-types' ? api : {}),
      },
    },
    '@/api/namespaces': { namespacesApi: { list: async () => [{ id: 1, prefix: 'ex' }] } },
    '@/api/enum-dictionaries': {
      enumDictionariesApi: {
        list: async () => ({ items: [] }),
        revisions: async () => [],
      },
    },
    '@/api/domains': {
      domainsApi: {
        list: async () => [],
        members: async () =>
          Array.from({ length: 120 }, (_, index) => ({ resource_id: index + 1 })),
      },
    },
  }
}
function mockWindow(t) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'window')
  const calls = []
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      confirm: () => {
        calls.push('confirm')
        return true
      },
      addEventListener() {},
      removeEventListener() {},
    },
  })
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'window', previous)
    else delete globalThis.window
  })
  return calls
}

test('relation URL navigation restores applied search, filters, page size, view and preview', async (t) => {
  const calls = []
  const ctx = await mountAsset(
    t,
    'relation-types',
    stubs('relation-types', {
      list: async (params) => {
        if (!params) return []
        calls.push(params.q)
        return Array.from({ length: 120 }, (_, index) => ({
          ...relation(index + 1),
          status: params.q === 'Second' ? 'PUBLISHED' : 'DRAFT',
        }))
      },
    }),
    expose + extras,
    '/list?q=First&status=DRAFT&domain=7&page=2&page_size=50&view=card&preview=21',
  )
  assert.equal(ctx.vm.pageSize, 50)
  assert.equal(ctx.vm.selected.id, 21)
  await ctx.router.push('/list?q=Second&status=PUBLISHED&page=3&view=table&preview=22')
  await settle()
  assert.equal(ctx.vm.page, 3)
  assert.equal(ctx.vm.searchQuery, 'Second')
  assert.equal(ctx.vm.statusFilter, 'PUBLISHED')
  assert.equal(ctx.vm.domainFilter, null)
  assert.equal(ctx.vm.view, 'table')
  ctx.router.back()
  await settle()
  assert.equal(ctx.vm.page, 2)
  assert.equal(ctx.vm.pageSize, 50)
  assert.equal(ctx.vm.searchQuery, 'First')
  assert.equal(ctx.vm.statusFilter, 'DRAFT')
  assert.equal(ctx.vm.domainFilter, 7)
  assert.equal(ctx.vm.view, 'card')
  assert.equal(ctx.vm.selected.id, 21)
  assert.deepEqual(calls, ['First', 'Second', 'First'])
})

test('relation URL rejects unsafe pages and bounds pages only after filtered results load', async (t) => {
  const ctx = await mountAsset(t, 'relation-types', stubs('relation-types'), expose + extras)
  for (const page of ['1.5', 'Infinity', '-2', '9007199254740992', 'oops']) {
    await ctx.router.push(`/list?page=${page}&page_size=1.5`)
    await settle()
    assert.equal(ctx.vm.page, 1, page)
    assert.equal(ctx.vm.pageSize, 20)
  }
  await ctx.router.push('/list?page=99&page_size=50')
  await settle()
  assert.equal(ctx.vm.page, 3)
  assert.equal(ctx.router.currentRoute.value.query.page, '3')
})

for (const area of ['entity-types', 'relation-types']) {
  test(`${area} detail tab label follows the locale and uses untranslated semantics without changing machine names`, async (t) => {
    const ctx = await mountAsset(
      t,
      area,
      stubs(area),
      'data,locale,pageLabel',
      '/detail/1',
      false,
      true,
    )
    const machineName = ctx.vm.data.name
    assert.equal(ctx.vm.pageLabel, 'Relation 1')
    ctx.vm.locale = 'zh-CN'
    assert.equal(ctx.vm.pageLabel, '关系1')
    ctx.vm.locale = 'en-US'
    ctx.vm.data = { ...ctx.vm.data, label_i18n: { 'zh-CN': '中文标签' } }
    assert.equal(ctx.vm.pageLabel, 'Not translated')
    assert.equal(ctx.vm.data.name, machineName)
  })

  test(`${area} inactive completion and preview cannot rewrite the active detail URL`, async (t) => {
    const pending = deferred()
    let reads = 0
    const api =
      area === 'entity-types'
        ? {
            page: async (params) => {
              reads++
              if (reads === 2) return pending.promise
              return {
                items: reads === 1 ? [relation(21)] : [],
                total: reads === 1 ? 100 : 0,
                ...params,
              }
            },
          }
        : {
            list: async (params) => {
              if (!params) return []
              reads++
              if (reads === 2) return pending.promise
              return reads === 1
                ? Array.from({ length: 100 }, (_, index) => relation(index + 1))
                : []
            },
          }
    const ctx = await mountAsset(
      t,
      area,
      stubs(area, api),
      expose + (area === 'entity-types' ? ',loadList,showPreview' : ',load'),
      '/list?page=3&preview=21',
      true,
    )
    const oldPage = ctx.vm
    const loading = area === 'entity-types' ? oldPage.loadList() : oldPage.load()
    await oldPage.goToDetail(21)
    await settle()
    assert.equal(oldPage.pageActive, false)
    const detailUrl = ctx.router.currentRoute.value.fullPath
    pending.resolve(area === 'entity-types' ? { items: [], total: 0, page: 3, page_size: 20 } : [])
    await loading
    await settle()
    assert.equal(oldPage.page, 1)
    oldPage.preview(22)
    if (area === 'entity-types') oldPage.showPreview = false
    await settle()
    assert.equal(ctx.router.currentRoute.value.fullPath, detailUrl)
    const query = ctx.router.currentRoute.value.query
    await ctx.router.push({ name: area, query })
    await settle()
    assert.equal(ctx.router.currentRoute.value.name, area)
    assert.equal(ctx.vm.page, 1)
    assert.equal(ctx.router.currentRoute.value.query.page, undefined)
  })

  test(`${area} detail activation refreshes once and waits for a pending mutation`, async (t) => {
    let reads = 0
    const publishing = deferred()
    const ctx = await mountAsset(
      t,
      area,
      stubs(area, {
        get: async (id) => ({
          ...relation(id),
          parent_ids: [],
          data_props: [],
          edit_revision: ++reads,
        }),
        publish: () => publishing.promise,
      }),
      'data,busy,pageActive,handlePublish',
      '/detail/1',
      true,
      true,
    )
    assert.equal(reads, 1)
    await ctx.revisit()
    assert.equal(reads, 2)
    const writing = ctx.vm.handlePublish()
    await settle()
    assert.equal(ctx.vm.busy, true)
    await ctx.router.push('/other')
    assert.equal(
      ctx.router.currentRoute.value.path,
      '/detail/1',
      'publish blocks leave without an editor',
    )
    await ctx.revisit()
    assert.equal(reads, 2)
    publishing.reject({ code: 'KG.REVISION_CONFLICT' })
    await writing
    await ctx.revisit()
    assert.equal(reads, 3)
    let ordinaryReads = 0
    await mountAsset(
      t,
      area,
      stubs(area, {
        get: async (id) => {
          ordinaryReads++
          return { ...relation(id), data_props: [] }
        },
      }),
      'data,pageActive',
      '/detail/1',
      false,
      true,
    )
    assert.equal(ordinaryReads, 1, 'without KeepAlive the existing ID load is unchanged')
  })

  test(`${area} deletion blocks route leave without an open editor and releases after failure`, async (t) => {
    const pending = deferred()
    const ctx = await mountAsset(
      t,
      area,
      stubs(area, { remove: () => pending.promise }),
      `${expose},remove,removingId`,
    )
    const deleting = ctx.vm.remove(ctx.vm.items[0])
    assert.notEqual(ctx.vm.removingId, null)
    assert.equal(ctx.vm.showCreate, false)
    await ctx.router.push('/other')
    assert.equal(ctx.router.currentRoute.value.path, '/list')
    pending.reject({ code: 'KG.REVISION_CONFLICT' })
    await deleting
    assert.equal(ctx.vm.removingId, null)
    await ctx.router.push('/other')
    assert.equal(ctx.router.currentRoute.value.path, '/other')
  })

  test(`${area} detail entry captures current state and selects the opened row on return`, async (t) => {
    const ctx = await mountAsset(
      t,
      area,
      stubs(area),
      expose + (area === 'relation-types' ? extras : ',appliedQuery'),
      '/list?q=Applied&status=DRAFT&page=2&view=card&from=dashboard&preview=1',
    )
    ctx.vm.searchQuery = 'Unsubmitted input'
    ctx.vm.page = 3
    ctx.vm.goToDetail(21)
    await settle()
    const detailQuery = ctx.router.currentRoute.value.query
    assert.equal(detailQuery.q, 'Applied')
    assert.equal(detailQuery.page, '3')
    assert.equal(detailQuery.preview, '21')
    assert.equal(detailQuery.from, 'dashboard')
    await ctx.router.push({ name: area, query: detailQuery })
    await settle()
    assert.equal(ctx.vm.page, 3)
    assert.equal(ctx.vm.view, 'card')
    assert.equal(ctx.vm.selected.id, 21)
  })

  test(`${area} detail return link preserves list context and consumes only the relation edit action`, async (t) => {
    const ctx = await mountAsset(
      t,
      area,
      stubs(area),
      'listReturn,data',
      '/detail/21?q=Applied&status=DRAFT&page=2&page_size=50&view=card&preview=21&from=dashboard&edit=7',
      false,
      true,
    )
    const target = ctx.router.resolve(ctx.vm.listReturn)
    assert.equal(target.name, area)
    for (const [key, value] of Object.entries({
      q: 'Applied',
      status: 'DRAFT',
      page: '2',
      page_size: '50',
      view: 'card',
      preview: '21',
      from: 'dashboard',
    }))
      assert.equal(target.query[key], value)
    if (area === 'relation-types') assert.equal(target.query.edit, undefined)
  })

  test(`${area} caches revisit reads once, skips open drafts and keeps ordinary mount reads unchanged`, async (t) => {
    let reads = 0
    const api =
      area === 'entity-types'
        ? {
            page: async (params) => ({ items: [relation(++reads)], total: 200, ...params }),
          }
        : { list: async (params) => (params ? [relation(++reads)] : []) }
    const ctx = await mountAsset(t, area, stubs(area, api), expose, '/list', true)
    assert.equal(reads, 1, 'first activation does not duplicate mounted read')
    await ctx.revisit()
    assert.equal(reads, 2)
    ctx.vm.showCreate = true
    await settle()
    ctx.vm.formData.labelZh = 'Retained draft'
    await ctx.revisit()
    assert.equal(reads, 2)
    assert.equal(ctx.vm.formData.labelZh, 'Retained draft')
    ctx.vm.showCreate = false
    await ctx.revisit()
    assert.equal(reads, 3)
    await mountAsset(t, area, stubs(area, api), expose)
    assert.equal(reads, 4, 'without KeepAlive only onMounted reads')
  })

  test(`${area} busy create blocks user close and route leave; failure retains inputs`, async (t) => {
    const calls = mockWindow(t)
    const pending = deferred()
    const ctx = await mountAsset(t, area, stubs(area, { create: () => pending.promise }), expose)
    ctx.vm.showCreate = true
    await settle()
    Object.assign(ctx.vm.formData, {
      name: 'NewAsset',
      namespace_id: 1,
      labelZh: 'Draft label',
      domainType: 1,
      rangeType: 2,
    })
    const saving = ctx.vm.handleCreate()
    await settle()
    assert.equal(ctx.vm.creating, true)
    ctx.vm.createVisible = false
    assert.equal(ctx.vm.showCreate, true)
    await ctx.router.push('/other')
    assert.equal(ctx.router.currentRoute.value.path, '/list')
    assert.equal(calls.length, 0, 'busy writes never offer discard')
    pending.reject({ code: 'KG.REVISION_CONFLICT' })
    await saving
    assert.equal(ctx.vm.showCreate, true)
    assert.equal(ctx.vm.formData.name, 'NewAsset')
    assert.ok(ctx.vm.createError)
    assert.equal(ctx.vm.creating, false)
  })
}

test('entity detail activation retains each open editor draft until that editor closes', async (t) => {
  let reads = 0
  const ctx = await mountAsset(
    t,
    'entity-types',
    stubs('entity-types', {
      get: async (id) => ({
        ...relation(id),
        data_props: [],
        parent_ids: [],
        edit_revision: ++reads,
      }),
    }),
    'data,pageActive,openBasicEditor,basicForm,showBasicEditor,openProperty,form,showEditor,openRename,renameValue,showRename',
    '/detail/1',
    true,
    true,
  )
  ctx.vm.openBasicEditor()
  ctx.vm.basicForm.labelZh = 'Retained basic draft'
  await ctx.revisit()
  assert.equal(reads, 1)
  assert.equal(ctx.vm.basicForm.labelZh, 'Retained basic draft')
  ctx.vm.showBasicEditor = false
  ctx.vm.openProperty(null)
  ctx.vm.form.name = 'RetainedProperty'
  await ctx.revisit()
  assert.equal(reads, 1)
  assert.equal(ctx.vm.form.name, 'RetainedProperty')
  ctx.vm.showEditor = false
  ctx.vm.openRename()
  ctx.vm.renameValue = 'RetainedRename'
  await ctx.revisit()
  assert.equal(reads, 1)
  assert.equal(ctx.vm.renameValue, 'RetainedRename')
  ctx.vm.showRename = false
  await ctx.revisit()
  assert.equal(reads, 2)
})

test('busy relation edit blocks editor switches, route leave and cached refresh, then preserves a conflict draft', async (t) => {
  const calls = mockWindow(t)
  const pending = deferred()
  let reads = 0
  const ctx = await mountAsset(
    t,
    'relation-types',
    stubs('relation-types', {
      list: async (params) => (params ? [relation(++reads)] : []),
      update: () => pending.promise,
    }),
    expose + extras,
    '/list',
    true,
  )
  await ctx.vm.openEdit(1)
  await settle()
  ctx.vm.formData.labelZh = 'Conflict draft'
  const saving = ctx.vm.handleEdit()
  await settle()
  ctx.vm.editVisible = false
  ctx.vm.openCreate()
  await ctx.vm.openEdit(2)
  assert.equal(ctx.vm.showEdit, true)
  assert.equal(ctx.vm.showCreate, false)
  await ctx.router.push('/other')
  assert.equal(ctx.router.currentRoute.value.path, '/list')
  await ctx.revisit()
  assert.equal(reads, 1)
  assert.equal(calls.length, 0)
  pending.reject({ code: 'KG.REVISION_CONFLICT' })
  await saving
  assert.equal(ctx.vm.formData.labelZh, 'Conflict draft')
  assert.equal(ctx.vm.showEdit, true)
  assert.ok(ctx.vm.editError)
  assert.equal(ctx.vm.editing, false)
})

test('relation edit action is consumed once without reopening the editor on later URL navigation', async (t) => {
  const ctx = await mountAsset(
    t,
    'relation-types',
    stubs('relation-types'),
    expose + extras,
    '/list?edit=21&page=2&preview=21',
  )
  assert.equal(ctx.vm.showEdit, true)
  assert.equal(ctx.router.currentRoute.value.query.edit, undefined)
  ctx.vm.editVisible = false
  await ctx.router.push('/list?page=3&preview=21')
  await settle()
  assert.equal(ctx.vm.showEdit, false)
})

test('relation list publication blocks route leave without an editor', async (t) => {
  const pending = deferred()
  const ctx = await mountAsset(
    t,
    'relation-types',
    stubs('relation-types', { publish: () => pending.promise }),
    `${expose},publish,publishingId`,
  )
  const publishing = ctx.vm.publish(ctx.vm.items[0])
  assert.notEqual(ctx.vm.publishingId, null)
  assert.equal(ctx.vm.showCreate, false)
  await ctx.router.push('/other')
  assert.equal(ctx.router.currentRoute.value.path, '/list')
  pending.reject({ code: 'KG.REVISION_CONFLICT' })
  await publishing
  assert.equal(ctx.vm.publishingId, null)
  await ctx.router.push('/other')
  assert.equal(ctx.router.currentRoute.value.path, '/other')
})

test('entity detail basic, property and rename writes block close and leave while retaining failed drafts', async (t) => {
  mockWindow(t)
  for (const kind of ['basic', 'property', 'rename']) {
    const pending = deferred()
    const ctx = await mountAsset(
      t,
      'entity-types',
      stubs('entity-types', { update: () => pending.promise, rename: () => pending.promise }),
      'data,busy,openBasicEditor,basicForm,basicVisible,showBasicEditor,saveBasic,basicError,openProperty,form,propertyVisible,showEditor,submitProperty,editorError,openRename,renameValue,renameVisible,showRename,submitRename,error',
      '/detail/1',
      false,
      true,
    )
    const config = {
      basic: {
        open: () => ctx.vm.openBasicEditor(),
        edit: () => (ctx.vm.basicForm.labelZh = 'Retained basic draft'),
        save: () => ctx.vm.saveBasic(),
        visible: 'basicVisible',
        raw: 'showBasicEditor',
        error: 'basicError',
        retained: () => ctx.vm.basicForm.labelZh,
      },
      property: {
        open: () => ctx.vm.openProperty(null),
        edit: () => {
          ctx.vm.form.name = 'Amount'
          ctx.vm.form.label_i18n['zh-CN'] = 'Retained property draft'
        },
        save: () => ctx.vm.submitProperty(),
        visible: 'propertyVisible',
        raw: 'showEditor',
        error: 'editorError',
        retained: () => ctx.vm.form.label_i18n['zh-CN'],
      },
      rename: {
        open: () => ctx.vm.openRename(),
        edit: () => (ctx.vm.renameValue = 'RetainedRenameDraft'),
        save: () => ctx.vm.submitRename(),
        visible: 'renameVisible',
        raw: 'showRename',
        error: 'error',
        retained: () => ctx.vm.renameValue,
      },
    }[kind]
    config.open()
    await settle()
    config.edit()
    const before = config.retained()
    const saving = config.save()
    await settle()
    assert.equal(ctx.vm.busy, true, kind)
    ctx.vm[config.visible] = false
    assert.equal(ctx.vm[config.raw], true, kind)
    await ctx.router.push('/other')
    assert.equal(ctx.router.currentRoute.value.path, '/detail/1', kind)
    pending.reject({ code: 'KG.REVISION_CONFLICT' })
    await saving
    assert.equal(ctx.vm.busy, false, kind)
    assert.equal(ctx.vm[config.raw], true, kind)
    assert.equal(config.retained(), before, kind)
    assert.ok(ctx.vm[config.error], kind)
  }
})

test('entity basic validation blocks duplicate submissions and exits before a write begins', async (t) => {
  const calls = mockWindow(t)
  const validation = deferred()
  let writes = 0
  const ctx = await mountAsset(
    t,
    'entity-types',
    stubs('entity-types', {
      update: async () => {
        writes++
      },
    }),
    'openBasicEditor,basicFormRef,basicVisible,basicValidating,showBasicEditor,saveBasic',
    '/detail/1',
    false,
    true,
  )
  ctx.vm.openBasicEditor()
  await settle()
  ctx.vm.basicFormRef = { validate: () => validation.promise }
  const saving = ctx.vm.saveBasic()
  await ctx.vm.saveBasic()
  assert.equal(ctx.vm.basicValidating, true)
  ctx.vm.basicVisible = false
  assert.equal(ctx.vm.showBasicEditor, true)
  await ctx.router.push('/other')
  assert.equal(ctx.router.currentRoute.value.path, '/detail/1')
  assert.equal(calls.length, 0)
  validation.reject(new Error('FORM_INVALID'))
  await saving
  assert.equal(ctx.vm.basicValidating, false)
  assert.equal(writes, 0)
})
