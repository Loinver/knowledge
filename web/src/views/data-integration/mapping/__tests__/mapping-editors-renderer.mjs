import { readFile } from 'node:fs/promises'
import path from 'node:path'

import { createRenderer, h, nextTick, shallowReactive } from 'vue'
import { createI18n } from 'vue-i18n'

import { find } from '../../../ontology/designer/__tests__/component-renderer.mjs'
import { root } from '../../../ontology/designer/__tests__/designer-render-harness.mjs'

// Same designer host tree, with the input-directive support used by sources-render-harness.
// No browser, layout, or native disabled-event emulation.
globalThis.Document ??= class {}
globalThis.ShadowRoot ??= class {}
const node = (type, text = '') => ({
  __v_skip: true,
  type,
  tagName: type.toUpperCase(),
  text,
  props: {},
  children: [],
  parent: null,
  value: '',
  listeners: new Map(),
  getRootNode() {
    return this.parent?.getRootNode() ?? this
  },
  addEventListener(event, handler) {
    this.listeners.set(event, [...(this.listeners.get(event) ?? []), handler])
  },
  removeEventListener(event, handler) {
    this.listeners.set(
      event,
      (this.listeners.get(event) ?? []).filter((item) => item !== handler),
    )
  },
  querySelector(selector) {
    return find(this, (item) => selector.split(',').includes(item.type))[0] ?? null
  },
})
const renderer = createRenderer({
  createElement: (type) => node(type),
  createText: (value) => node('#text', value),
  createComment: (value) => node('#comment', value),
  setText: (target, value) => (target.text = value),
  setElementText(target, value) {
    target.text = value
    target.children = []
  },
  parentNode: (target) => target.parent,
  nextSibling: (target) =>
    target.parent?.children[target.parent.children.indexOf(target) + 1] ?? null,
  insert(target, parent, anchor) {
    if (target.parent) target.parent.children.splice(target.parent.children.indexOf(target), 1)
    target.parent = parent
    const index = anchor ? parent.children.indexOf(anchor) : -1
    if (index < 0) parent.children.push(target)
    else parent.children.splice(index, 0, target)
  },
  remove(target) {
    if (target.parent) target.parent.children.splice(target.parent.children.indexOf(target), 1)
    target.parent = null
  },
  patchProp: (target, key, _previous, value) => (target.props[key] = value),
})
export async function mount(t, Component, values, plugins = []) {
  const props = shallowReactive(values)
  const tree = node('root')
  const i18n = createI18n({
    legacy: false,
    locale: 'en-US',
    messages: {
      'en-US': JSON.parse(await readFile(path.join(root, 'web/src/locales/en-US.json'), 'utf8')),
    },
  })
  const app = renderer.createApp({ render: () => h(Component, props) }).use(i18n)
  for (const plugin of plugins) app.use(plugin)
  app.mount(tree)
  t.after(() => app.unmount())
  await nextTick()
  return {
    tree,
    props,
    i18n,
    update: async (values) => {
      Object.assign(props, values)
      await nextTick()
    },
  }
}
