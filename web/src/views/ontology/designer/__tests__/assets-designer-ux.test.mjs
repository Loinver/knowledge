import assert from 'node:assert/strict'
import { test } from 'node:test'

import { deferred, settle } from '../../../../testing/view-harness.mjs'
import { mountDesigner, ontology } from './assets-designer-harness.mjs'

test('saved object selection updates URL, copied links and browser history preserve identity', async (t) => {
  const ctx = await mountDesigner(t, '/ontology/designer?ontology=1&source=list')
  assert.equal(ctx.vm.ontologyId, 1)
  await ctx.vm.selectOntology(2)
  assert.equal(ctx.vm.detail.id, 2)
  assert.equal(ctx.router.currentRoute.value.query.ontology, '2')
  assert.equal(ctx.router.currentRoute.value.query.source, 'list')
  ctx.router.back()
  await settle()
  assert.equal(ctx.vm.detail.id, 1)
  ctx.router.forward()
  await settle()
  assert.equal(ctx.vm.detail.id, 2)
  const copied = ctx.router.currentRoute.value.fullPath
  ctx.stop()
  const reopened = await mountDesigner(t, copied)
  assert.equal(reopened.vm.detail.id, 2)
})

test('dirty layout cancels selector and route changes without changing URL, object or draft', async (t) => {
  const ctx = await mountDesigner(t)
  ctx.vm.positions = { 1: { x: 12, y: 34 } }
  ctx.vm.layoutDirty = true
  const before = ctx.router.currentRoute.value.fullPath
  const switching = ctx.vm.selectOntology(2)
  await settle()
  assert.equal(ctx.vm.showDiscard, true)
  ctx.vm.answerDiscard(false)
  assert.equal(await switching, false)
  assert.equal(ctx.router.currentRoute.value.fullPath, before)
  assert.equal(ctx.vm.detail.id, 1)
  assert.deepEqual(ctx.vm.positions, { 1: { x: 12, y: 34 } })
  const navigation = ctx.router.push('/ontology/designer?ontology=2')
  await settle()
  assert.equal(ctx.vm.showDiscard, true)
  ctx.vm.answerDiscard(false)
  assert.ok(await navigation)
  assert.equal(ctx.router.currentRoute.value.fullPath, before)
  assert.equal(ctx.vm.layoutDirty, true)
})

test('AI close, query navigation, route exit and refresh share draft protection', async (t) => {
  const ctx = await mountDesigner(t)
  ctx.vm.showModeling = true
  ctx.vm.modelingEditor = { dirty: true, busy: false, draftSnapshot: 'local text and candidate' }
  const close = ctx.vm.closeModeling()
  await settle()
  assert.equal(ctx.vm.showDiscard, true)
  ctx.vm.answerDiscard(false)
  await close
  assert.equal(ctx.vm.showModeling, true)
  const navigation = ctx.router.push('/ontology/designer?ontology=2')
  await settle()
  ctx.vm.answerDiscard(false)
  assert.ok(await navigation)
  assert.equal(ctx.vm.detail.id, 1)
  const leave = ctx.router.push('/other')
  await settle()
  ctx.vm.answerDiscard(false)
  assert.ok(await leave)
  let prevented = false
  const event = {
    preventDefault: () => {
      prevented = true
    },
  }
  ctx.listeners.get('beforeunload')(event)
  assert.equal(prevented, true)
  assert.equal(event.returnValue, '')
  const acceptedClose = ctx.vm.closeModeling()
  await settle()
  ctx.vm.answerDiscard(true)
  await acceptedClose
  assert.equal(ctx.vm.showModeling, false)
})

test('active exit registry protects layout alone and all editors together, busy blocks decisions', async (t) => {
  const ctx = await mountDesigner(t)
  ctx.vm.layoutDirty = true
  assert.equal(ctx.vm.registryDirty(), true)
  assert.equal(ctx.vm.registryConfirm(), false)
  assert.equal(ctx.vm.layoutDirty, true)
  ctx.vm.showModeling = true
  ctx.vm.modelingEditor = { dirty: true, busy: false, draftSnapshot: 'AI material' }
  ctx.vm.showCreate = true
  ctx.vm.createName = 'DraftType'
  ctx.vm.showRules = true
  ctx.vm.selectedRules = [1]
  const asks = ctx.asks.length
  ctx.allow(true)
  ctx.vm.saving = true
  assert.equal(ctx.vm.registryBusy(), true)
  assert.equal(ctx.vm.registryConfirm(), false)
  assert.equal(ctx.asks.length, asks)
  ctx.vm.saving = false
  assert.equal(ctx.vm.registryConfirm(), true)
  assert.equal(ctx.asks.length, asks + 1, 'one decision covers every current editor')
  assert.equal(ctx.vm.registryDirty(), false)
  assert.equal(ctx.vm.createName, 'DraftType', 'acknowledgement does not clear data itself')
  ctx.vm.createName = 'NewDraftType'
  assert.equal(ctx.vm.registryDirty(), true, 'later changes require a new decision')
  ctx.vm.layoutDirty = false
  ctx.vm.showCreate = false
  ctx.vm.showRules = false
  ctx.vm.showModeling = false
  assert.equal(ctx.vm.registryDirty(), false)
})

test('explicit invalid or missing objects never fall back to another writable ontology', async (t) => {
  for (const query of ['999', 'invalid', '0', '', '1&ontology=2']) {
    const ctx = await mountDesigner(t, `/ontology/designer?ontology=${query}`)
    assert.equal(ctx.vm.ontologyId, null, query)
    assert.equal(ctx.vm.detail, null)
    assert.equal(ctx.vm.canEdit, false)
    assert.ok(ctx.vm.loadError)
    ctx.stop()
  }
  const defaultEntry = await mountDesigner(t, '/ontology/designer')
  assert.equal(defaultEntry.vm.detail.id, 1)
  assert.equal(defaultEntry.router.currentRoute.value.query.ontology, '1')
})

test('slow old ontology reads cannot replace a newer route selection', async (t) => {
  const old = deferred()
  const ctx = await mountDesigner(t, '/ontology/designer?ontology=1', {
    ontology: { get: (id) => (id === 1 ? old.promise : Promise.resolve(ontology(id))) },
  })
  await ctx.router.push('/ontology/designer?ontology=2')
  await settle()
  assert.equal(ctx.vm.detail.id, 2)
  old.resolve(ontology(1))
  await settle()
  assert.equal(ctx.vm.detail.id, 2)
  assert.equal(ctx.router.currentRoute.value.query.ontology, '2')
})

test('real query switches preserve captured writes and wait before returning, while full exit stays blocked', async (t) => {
  const write = deferred()
  const reads = []
  const ctx = await mountDesigner(t, '/ontology/designer?ontology=1', {
    ontology: {
      get: async (id) => {
        reads.push(id)
        return ontology(id)
      },
      saveCanvas: () => write.promise,
    },
  })
  const saving = ctx.vm.persist()
  await ctx.vm.selectOntology(2)
  assert.equal(ctx.vm.detail.id, 2)
  assert.equal(ctx.router.currentRoute.value.query.ontology, '2')
  assert.equal(ctx.vm.registryBusy(), true, 'the detached captured write still blocks active exit')
  assert.ok(await ctx.router.push('/other'))
  assert.equal(ctx.router.currentRoute.value.path, '/ontology/designer')
  const returning = ctx.vm.selectOntology(1)
  await settle()
  assert.deepEqual(reads, [1, 2])
  assert.equal(ctx.vm.canEdit, false)
  write.resolve()
  await Promise.all([saving, returning])
  assert.deepEqual(reads, [1, 2, 1])
  assert.equal(ctx.vm.registryBusy(), false)
  assert.equal(ctx.vm.detail.id, 1)
})
