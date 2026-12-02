import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import path from 'node:path'

import { createRenderer, h, nextTick, shallowReactive } from 'vue'
import { createI18n } from 'vue-i18n'

import { root } from './designer-render-harness.mjs'

// A Vue host tree, not DOM: no document, CSS layout, focus or native event emulation.
const node = (type, text = '') => ({ type, text, props: {}, children: [], parent: null })
export const find = (tree, predicate) =>
  [tree, ...tree.children.flatMap((child) => find(child, predicate))].filter(predicate)
export const text = (tree) =>
  (tree.type === '#comment' ? '' : tree.text) + tree.children.map(text).join('')
export const hasClass = (target, name) =>
  String(target.props.class ?? '')
    .split(' ')
    .includes(name)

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

export async function mount(t, Component, values, slots = {}) {
  const props = shallowReactive(values)
  const tree = node('root')
  const i18n = createI18n({
    legacy: false,
    locale: 'en-US',
    messages: Object.fromEntries(
      await Promise.all(
        ['en-US', 'zh-CN'].map(async (locale) => [
          locale,
          JSON.parse(await readFile(path.join(root, `web/src/locales/${locale}.json`), 'utf8')),
        ]),
      ),
    ),
  })
  const content = typeof slots === 'function' ? slots(i18n) : slots
  const app = renderer.createApp({ render: () => h(Component, props, content) }).use(i18n)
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

// Dispatch only to Vue's rendered handler. Native disabled suppression is outside this host.
export async function click(target) {
  assert.ok(target, 'the rendered button exists')
  assert.equal(Boolean(target.props.disabled), false, 'only activate enabled host controls')
  const handlers = target.props.onClick
  for (const handler of Array.isArray(handlers) ? handlers : [handlers]) handler?.({ target })
  await nextTick()
}
