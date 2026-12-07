import assert from 'node:assert/strict'
import { test } from 'node:test'

import { createRenderer, ref } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'

import { compile, settle } from '../../../testing/view-harness.mjs'

const renderer = createRenderer({
  createElement: () => ({}),
  createText: () => ({}),
  createComment: () => ({}),
  setText() {},
  setElementText() {},
  parentNode: () => null,
  nextSibling: () => null,
  insert() {},
  remove() {},
  patchProp() {},
})
async function setup(t) {
  let generation = 'one',
    session = true,
    listener
  const built = await compile(
    'layout/workspace/useWorkspace.ts',
    {
      '@/api/tokens': {
        getSessionGeneration: () => generation,
        hasSession: () => session,
        subscribeTokens: (callback) => {
          listener = callback
          return () => {
            listener = undefined
          }
        },
      },
    },
    '',
    (source) =>
      `${source}\nexport * from '@/composables/draftRegistry'; export * from './workspaceModel'`,
  )
  const page = { render: () => null }
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      {
        path: '/',
        component: page,
        children: [
          { path: '', name: 'dashboard', component: page },
          { path: 'entities', name: 'entity-types', component: page },
          { path: 'entities/:id', name: 'entity-detail', component: page },
          { path: 'preferences', name: 'account-preferences', component: page },
          { path: 'mapping', name: 'mapping-wizard', component: page },
        ],
      },
      { path: '/login', name: 'login', meta: { public: true }, component: page },
    ],
  })
  await router.push('/entities?q=old&page=3')
  const enabled = ref(true),
    user = ref('1:EDITOR'),
    notifications = []
  let workspace
  const app = renderer
    .createApp({
      setup() {
        workspace = built.mod.provideWorkspace(
          router,
          enabled,
          () => user.value,
          (key) => notifications.push(key),
        )
        return () => null
      },
    })
    .use(router)
  app.mount({})
  const owners = []
  t.after(() => {
    owners.forEach((stop) => stop())
    app.unmount()
    built.cleanup()
    assert.equal(listener, undefined)
  })
  const draft = (owner) => {
    const value = ref('changed'),
      busy = ref(false),
      accept = ref(false)
    let prompts = 0,
      acknowledged = false
    owners.push(
      built.mod.registerDraft({
        owner,
        dirty: () => value.value !== '',
        busy: () => busy.value,
        version: () => value.value,
        confirm: () => {
          prompts++
          return accept.value
        },
        acknowledge: () => {
          acknowledged = true
        },
      }),
    )
    return { value, busy, accept, prompts: () => prompts, acknowledged: () => acknowledged }
  }
  return {
    router,
    enabled,
    user,
    workspace,
    draft,
    notifications,
    mod: built.mod,
    invalidate: () => {
      session = false
      generation = 'two'
      listener()
    },
  }
}

test('tab identity separates objects but merges filters and page numbers', async (t) => {
  const c = await setup(t)
  const first = c.workspace.active.value
  await c.router.push('/entities?q=new&page=2')
  assert.equal(c.workspace.tabs.value.length, 1)
  assert.equal(c.workspace.active.value, first)
  await c.router.push('/entities/1')
  await c.router.push('/entities/2')
  assert.equal(c.workspace.tabs.value.length, 3)
  assert.equal(
    c.mod.workspaceKey(c.router.resolve('/mapping?mapping=1')),
    c.mod.workspaceKey(c.router.resolve('/mapping?mapping=2')),
  )
  c.workspace.visit('entity-types')
  await settle()
  assert.equal(c.router.currentRoute.value.fullPath, '/entities?q=new&page=2')
})

test('dirty inactive close requires confirmation and never marks the draft saved', async (t) => {
  const c = await setup(t)
  const id = c.workspace.active.value
  const edit = c.draft(id)
  await c.router.push('/entities/1')
  await c.workspace.close([id])
  assert.equal(c.workspace.tabs.value.length, 2)
  edit.accept.value = true
  await c.workspace.close([id])
  assert.equal(c.workspace.tabs.value.length, 1)
  assert.equal(edit.acknowledged(), false)
  assert.equal(edit.prompts(), 2)
})

test('busy work blocks close, refresh and disabling tabs without prompting', async (t) => {
  const c = await setup(t)
  const tab = c.workspace.current.value
  const edit = c.draft(tab.id)
  edit.busy.value = true
  await c.workspace.close([tab.id])
  c.workspace.refresh()
  assert.equal(c.workspace.setEnabled(false), false)
  assert.equal(tab.version, 0)
  assert.equal(c.enabled.value, true)
  assert.equal(edit.prompts(), 0)
})

test('failed navigation preserves current tab and original dirty baseline', async (t) => {
  const c = await setup(t)
  const tab = c.workspace.current.value
  const edit = c.draft(tab.id)
  edit.accept.value = true
  c.router.beforeEach(() => false)
  await c.workspace.close([tab.id])
  assert.equal(c.workspace.current.value.id, tab.id)
  assert.equal(c.mod.hasDirtyDrafts(tab.id), true)
  assert.equal(c.workspace.pending.value, false)
  assert.equal(c.workspace.approved.size, 0)
})

test('a draft changed during asynchronous navigation is not disposed', async (t) => {
  const c = await setup(t)
  const tab = c.workspace.current.value
  const edit = c.draft(tab.id)
  edit.accept.value = true
  c.router.beforeEach(() => {
    edit.value.value = 'newer change'
  })
  await c.workspace.close([tab.id])
  assert.ok(c.workspace.tabs.value.some((item) => item.id === tab.id))
  assert.ok(c.notifications.includes('workspace.changed'))
})

test('disable mode confirms all retained drafts, keeps the URL and drops retained instances', async (t) => {
  const c = await setup(t)
  const edit = c.draft(c.workspace.active.value)
  await c.router.push('/preferences')
  assert.equal(c.workspace.setEnabled(false), false)
  edit.accept.value = true
  assert.equal(c.workspace.setEnabled(false), true)
  assert.equal(c.workspace.tabs.value.length, 1)
  assert.equal(c.workspace.current.value.retained, false)
  assert.equal(c.router.currentRoute.value.path, '/preferences')
  assert.equal(edit.acknowledged(), false)
})

test('session invalidation immediately removes cached routes, labels and scroll state', async (t) => {
  const c = await setup(t)
  c.workspace.current.value.label = 'Private object'
  c.workspace.scroll.set(c.workspace.active.value, { top: 400, left: 20 })
  c.invalidate()
  assert.equal(c.workspace.tabs.value.length, 0)
  assert.equal(c.workspace.active.value, '')
  assert.equal(c.workspace.scroll.size, 0)
})

test('a current-page approval cannot discard a different cached draft on public navigation', async (t) => {
  const c = await setup(t)
  const first = c.draft('first')
  const second = c.draft('second')
  first.accept.value = true
  const target = {}
  assert.equal(c.mod.confirmDraftNavigation(target, 'first'), true)
  assert.equal(c.mod.confirmDraftNavigation(target), false)
  assert.equal(second.prompts(), 1)
  second.accept.value = true
  assert.equal(c.mod.confirmDraftNavigation(target), true)
  assert.equal(first.acknowledged(), false)
  assert.equal(second.acknowledged(), false)
})

test('bounded open tabs never silently evict dirty pages', async (t) => {
  const c = await setup(t)
  const first = c.workspace.active.value
  c.draft(first)
  for (let id = 1; id <= 11; id++) await c.router.push(`/entities/${id}`)
  const failure = await c.router.push('/entities/12')
  assert.ok(failure)
  assert.equal(c.workspace.tabs.value.length, 12)
  assert.ok(c.workspace.tabs.value.some((tab) => tab.id === first))
  assert.ok(c.notifications.includes('workspace.limit'))
})
