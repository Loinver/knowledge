import { createApp, h, nextTick, shallowReactive } from 'vue'
import { createI18n } from 'vue-i18n'

import english from '../../src/locales/en-US.json'
import { settle } from './driver'

const kind = new URLSearchParams(location.search).get('component')
const component =
  kind === 'button'
    ? (await import('./ButtonFixture.vue')).default
    : kind === 'popconfirm'
      ? (await import('./PopconfirmFixture.vue')).default
      : kind === 'owned-mutation'
        ? (await import('./OwnedMutationFixture.vue')).default
        : kind === 'validation'
          ? (await import('./ValidationFixture.vue')).default
          : undefined
if (!component) throw new Error('Select an explicitly supported component fixture')

const props = shallowReactive<Record<string, unknown>>({})
const app = createApp({ render: () => h(component, props) })
app.use(createI18n({ legacy: false, locale: 'en-US', messages: { 'en-US': english } }))
app.mount('#app')
window.qaComponent = {
  update: async (values) => {
    Object.assign(props, values)
    await nextTick()
  },
  settle,
  unmount: async () => {
    app.unmount()
    await nextTick()
  },
}
