import assert from 'node:assert/strict'
import { test } from 'node:test'

import { deferred, mount, settle } from './c1-view-harness.mjs'

async function labelsPage(t) {
  const requests = []
  const listeners = new Set()
  let session = 'first-session'
  const ctx = await mount(
    'views/semantic-assets/relation-types/RelationTypeDetailPage.vue',
    {
      '@/api/entity-types': {
        entityTypesApi: {
          list: (_params, signal) => {
            const request = { ...deferred(), signal }
            requests.push(request)
            return request.promise
          },
        },
      },
      '@/api/relations': {
        relationsApi: {
          get: async (id) => ({ id, label_i18n: {}, status: 'DRAFT' }),
          usages: async () => ({}),
        },
      },
      '@/api/labels-session': {
        getSessionGeneration: () => session,
        subscribeTokens: (listener) => {
          listeners.add(listener)
          return () => listeners.delete(listener)
        },
      },
    },
    'loadTypeLabels,typeLabelsLoading,typeLabelsError,endpointName,data,locale,pageActive',
    '/entities/1',
    (source) => source.replace("from '@/api/tokens'", "from '@/api/labels-session'"),
  )
  t.after(ctx.stop)
  return {
    ...ctx,
    requests,
    listeners,
    changeSession() {
      session = 'next-session'
      for (const listener of [...listeners]) listener()
    },
  }
}

const types = (label) => [{ id: 1, label_i18n: { 'en-US': label, 'zh-CN': '实体一' } }]

test('endpoint label failure leaves the relation usable and exposes translated error until retry', async (t) => {
  const ctx = await labelsPage(t)
  assert.equal(ctx.vm.typeLabelsLoading, true)
  assert.equal(ctx.vm.endpointName(1), '#1')
  ctx.requests[0].reject({ code: 'KG.INVALID_NAME', params: { name: 'EndpointType' } })
  await settle()
  assert.equal(ctx.vm.data.id, 1)
  assert.equal(ctx.vm.typeLabelsLoading, false)
  assert.equal(ctx.vm.typeLabelsError, 'Invalid machine name: EndpointType')
  assert.equal(ctx.vm.endpointName(1), '#1')
  const retry = ctx.vm.loadTypeLabels()
  assert.equal(ctx.vm.typeLabelsLoading, true)
  assert.equal(ctx.vm.typeLabelsError, '')
  ctx.requests[1].resolve(types('Entity one'))
  await retry
  assert.equal(ctx.vm.endpointName(1), 'Entity one')
  assert.equal(ctx.vm.endpointName(999), '#999')
  ctx.vm.locale = 'zh-CN'
  assert.equal(ctx.vm.endpointName(1), '实体一')
  ctx.vm.locale = 'fr-FR'
  assert.equal(ctx.vm.endpointName(1), '#1')
  assert.equal(ctx.requests.length, 2, 'language changes use the loaded bilingual labels')
})

test('a superseded label success or failure cannot overwrite a newer request or its loading state', async (t) => {
  for (const failed of [false, true]) {
    const ctx = await labelsPage(t)
    const retry = ctx.vm.loadTypeLabels()
    assert.equal(ctx.requests[0].signal.aborted, true)
    if (failed) ctx.requests[0].reject({ code: 'KG.INVALID_NAME', params: { name: 'Old' } })
    else ctx.requests[0].resolve(types('Old entity'))
    await settle()
    assert.equal(ctx.vm.typeLabelsLoading, true)
    assert.equal(ctx.vm.typeLabelsError, '')
    assert.equal(ctx.vm.endpointName(1), '#1')
    ctx.requests[1].resolve(types('Current entity'))
    await retry
    assert.equal(ctx.vm.typeLabelsLoading, false)
    assert.equal(ctx.vm.endpointName(1), 'Current entity')
  }
})

test('returning to the same object ignores labels from its earlier visit', async (t) => {
  const ctx = await labelsPage(t)
  await ctx.router.push('/entities/2')
  await ctx.router.push('/entities/1')
  assert.equal(ctx.requests[0].signal.aborted, true)
  assert.equal(ctx.requests[1].signal.aborted, true)
  ctx.requests[2].resolve(types('Current visit'))
  await settle()
  ctx.requests[0].resolve(types('Old visit'))
  ctx.requests[1].reject({ code: 'KG.INVALID_NAME' })
  await settle()
  assert.equal(ctx.vm.endpointName(1), 'Current visit')
  assert.equal(ctx.vm.typeLabelsError, '')
  assert.equal(ctx.vm.data.id, 1)
})

test('session change, page deactivation and unmount cancel label ownership without stale feedback', async (t) => {
  for (const boundary of ['session', 'deactivate', 'unmount']) {
    const ctx = await labelsPage(t)
    if (boundary === 'session') ctx.changeSession()
    else if (boundary === 'deactivate') {
      ctx.vm.pageActive = false
      await settle()
    } else ctx.stop()
    assert.equal(ctx.requests[0].signal.aborted, true)
    assert.equal(ctx.vm.typeLabelsLoading, false)
    ctx.requests[0].reject({ code: 'KG.INVALID_NAME', params: { name: 'Obsolete' } })
    await settle()
    assert.equal(ctx.vm.typeLabelsError, '')
    assert.equal(ctx.vm.endpointName(1), '#1')
    if (boundary === 'session') {
      const retry = ctx.vm.loadTypeLabels()
      ctx.requests[1].resolve(types('New session'))
      await retry
      assert.equal(ctx.vm.endpointName(1), 'New session')
    }
    if (boundary === 'unmount') assert.equal(ctx.listeners.size, 0)
  }
})
