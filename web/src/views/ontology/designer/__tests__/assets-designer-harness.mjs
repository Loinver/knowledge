import { createPinia } from 'pinia'
import { createRenderer, h } from 'vue'
import { createI18n } from 'vue-i18n'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'

import { compile, settle } from '../../../../testing/view-harness.mjs'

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
export const ontology = (id) => ({
  id,
  name: `Ontology${id}`,
  iri: `https://example.org/Ontology${id}`,
  label_i18n: { 'en-US': `Ontology ${id}` },
  status: 'DRAFT',
  current_revision: 0,
  edit_revision: 2,
  working_draft_id: `ontology:${id}:working`,
})

// Mount below RouterView so real onBeforeRouteUpdate/Leave hooks run.
// Native DOM/overlay/focus behavior is deliberately outside this host fixture.
export async function mountDesigner(t, start = '/ontology/designer?ontology=1', extra = {}) {
  const listeners = new Map()
  const originalWindow = globalThis.window
  const asks = []
  let allow = false
  globalThis.window = {
    innerWidth: 1920,
    innerHeight: 1080,
    confirm: (message) => {
      asks.push(message)
      return allow
    },
    addEventListener: (event, fn) => listeners.set(event, fn),
    removeEventListener: (event) => listeners.delete(event),
  }
  const built = await compile(
    'views/ontology/designer/DesignerPage.vue',
    {
      '@/api/ontology': {
        ontologyApi: {
          list: async () => [ontology(1), ontology(2)],
          get: async (id) => ontology(id),
          refs: async () => [],
          getCanvas: async () => ({ positions: {} }),
          rules: async () => [],
          ...extra.ontology,
        },
      },
      '@/api/entity-types': { entityTypesApi: { list: async () => [] } },
      '@/api/relations': { relationsApi: { list: async () => [] } },
      '@/api/domains': { domainsApi: { list: async () => [] } },
    },
    'detail,ontologyId,selectOntology,loadError,canEdit,positions,layoutDirty,showModeling,modelingEditor,modelingDirty,closeModeling,showDiscard,answerDiscard,showCreate,createName,createLabelZh,showRules,selectedRules,savedRules,saving,working,persist,registryConfirm:confirmDraftDiscard,registryDirty:hasDirtyDrafts,registryBusy:hasBusyDrafts',
    (source) =>
      source.replace(
        '<script setup lang="ts">',
        `<script setup lang="ts">\nimport { confirmDraftDiscard, hasDirtyDrafts, hasBusyDrafts } from '@/composables/draftRegistry'`,
      ),
  )
  built.mod.default.render = () => null
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/ontology/designer', component: built.mod.default },
      { path: '/other', component: { render: () => null } },
    ],
  })
  await router.push(start)
  const pinia = createPinia()
  pinia.state.value.auth = { user: { id: 1, role: 'EDITOR', status: 'ACTIVE' } }
  const i18n = createI18n({
    legacy: false,
    locale: 'en-US',
    messages: { 'en-US': {} },
    missingWarn: false,
    fallbackWarn: false,
  })
  let vm
  const app = renderer
    .createApp({
      render: () =>
        h(
          RouterView,
          {},
          {
            default: ({ Component }) =>
              h(Component, {
                ref: (value) => {
                  if (value) vm = value
                },
              }),
          },
        ),
    })
    .use(router)
    .use(pinia)
    .use(i18n)
  app.mount({})
  let stopped = false
  const stop = () => {
    if (stopped) return
    stopped = true
    app.unmount()
    built.cleanup()
    globalThis.window = originalWindow
  }
  t.after(stop)
  await settle()
  return {
    vm,
    router,
    listeners,
    asks,
    allow: (value) => {
      allow = value
    },
    stop,
  }
}
