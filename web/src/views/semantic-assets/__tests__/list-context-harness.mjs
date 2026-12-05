import { readFile } from 'node:fs/promises'
import path from 'node:path'

import { createPinia } from 'pinia'
import { createRenderer, h, KeepAlive, provide, ref, shallowReactive, watch } from 'vue'
import { createI18n } from 'vue-i18n'
import { createMemoryHistory, createRouter, routeLocationKey, RouterView } from 'vue-router'

import { compile, root, settle } from '../../../testing/view-harness.mjs'

export { deferred, settle } from '../../../testing/view-harness.mjs'

const renderer = createRenderer({
  createElement: () => ({}),
  createText: () => ({}),
  createComment: () => ({}),
  setText() {},
  setElementText() {},
  parentNode: (node) => node.parent,
  nextSibling: () => null,
  insert: (node, parent) => (node.parent = parent),
  remove() {},
  patchProp() {},
})

// Actual route records exercise leave guards. A local route snapshot models the
// shell boundary; these fixtures do not validate the real tab container itself.
export async function mountAsset(
  t,
  area,
  stubs,
  expose,
  start = '/list',
  cached = false,
  detail = false,
) {
  const built = await compile(
    `views/semantic-assets/${area}/${area === 'entity-types' ? (detail ? 'EntityTypeDetailPage' : 'EntityTypesPage') : detail ? 'RelationTypeDetailPage' : 'RelationTypesPage'}.vue`,
    stubs,
    expose,
    (source) => source.replaceAll("from '@/components/ui'", "from '@/components/ui/index'"),
  )
  const page = { ...built.mod.default, render: () => null }
  const away = { render: () => null }
  const active = ref(true)
  let vm
  const ownName = detail ? (area === 'entity-types' ? 'entity-detail' : 'relation-detail') : area
  const pageHost = {
    setup() {
      const snapshot = shallowReactive({ ...router.currentRoute.value })
      provide(routeLocationKey, snapshot)
      watch(
        () => router.currentRoute.value,
        (next) => {
          const ownsRoute = next.name === ownName
          if (vm?.pageActive !== undefined) vm.pageActive = ownsRoute && active.value
          if (ownsRoute) Object.assign(snapshot, next)
        },
        { flush: 'sync' },
      )
      return () => h(page, { ref: (value) => value && (vm = value) })
    },
  }
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/list', name: area, component: detail ? away : pageHost },
      {
        path: '/detail/:id',
        name: area === 'entity-types' ? 'entity-detail' : 'relation-detail',
        component: detail ? pageHost : away,
      },
      { path: '/other', component: away },
    ],
  })
  const app = renderer
    .createApp({
      render: () =>
        h(RouterView, null, {
          default: ({ Component }) => {
            const child = () => (active.value ? Component : h(away))
            return cached ? h(KeepAlive, null, child) : child()
          },
        }),
    })
    .use(router)
    .use(
      createI18n({
        legacy: false,
        locale: 'en-US',
        messages: {
          'en-US': JSON.parse(
            await readFile(path.join(root, 'web/src/locales/en-US.json'), 'utf8'),
          ),
        },
      }),
    )
    .use(createPinia())
  app.config.globalProperties.$pinia.state.value.auth = {
    user: { id: 1, role: 'EDITOR', status: 'ACTIVE', username: 'test_actor' },
  }
  await router.push(start)
  app.mount({})
  await settle()
  t.after(() => {
    app.unmount()
    built.cleanup()
  })
  return {
    get vm() {
      return vm
    },
    router,
    revisit: async () => {
      if (vm?.pageActive !== undefined) vm.pageActive = false
      active.value = false
      await settle()
      if (vm?.pageActive !== undefined) vm.pageActive = true
      active.value = true
      await settle()
    },
  }
}
