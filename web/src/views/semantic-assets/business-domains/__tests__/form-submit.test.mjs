import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { readFile, unlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { pathToFileURL } from 'node:url'

import { compileScript, compileTemplate, parse } from '@vue/compiler-sfc'
import { build } from 'esbuild'
import { createPinia } from 'pinia'
import { createRenderer } from 'vue'
import { createI18n } from 'vue-i18n'
import { createMemoryHistory, createRouter } from 'vue-router'

import { root } from '../../relation-types/__tests__/c1-render-harness.mjs'
import { deferred, settle } from '../../relation-types/__tests__/c1-view-harness.mjs'

globalThis.Document ??= class {}
globalThis.ShadowRoot ??= class {}

const nodes = (node) => [node, ...(node.children ?? []).flatMap(nodes)]
const elements = (node) => nodes(node).filter((child) => child.type === 1)
const attribute = (node, name) => node.props.find((prop) => prop.name === name)?.value?.content
function element(tag, text = '') {
  return {
    __v_skip: true,
    tag,
    tagName: tag.toUpperCase(),
    text,
    children: [],
    props: {},
    listeners: {},
    style: {},
    getRootNode() {
      return this.parent?.getRootNode() ?? this
    },
    focus() {
      this.getRootNode().activeElement = this
    },
    querySelector() {
      return nodes(this)
        .slice(1)
        .find((item) => ['input', 'textarea', 'select', 'button'].includes(item.tag))
    },
    addEventListener(name, listener) {
      ;(this.listeners[name] ??= []).push(listener)
    },
    removeEventListener(name, listener) {
      this.listeners[name] = (this.listeners[name] ?? []).filter((item) => item !== listener)
    },
  }
}
const renderer = createRenderer({
  createElement: element,
  createText: (text) => element('#text', text),
  createComment: (text) => element('#comment', text),
  setText: (item, text) => {
    item.text = text
  },
  setElementText: (item, text) => {
    item.text = text
    item.children = []
  },
  parentNode: (item) => item.parent,
  nextSibling: (item) => item.parent?.children[item.parent.children.indexOf(item) + 1] ?? null,
  insert(item, parent, anchor) {
    if (item.parent) item.parent.children.splice(item.parent.children.indexOf(item), 1)
    item.parent = parent
    const index = anchor ? parent.children.indexOf(anchor) : -1
    parent.children.splice(index < 0 ? parent.children.length : index, 0, item)
  },
  remove(item) {
    item.parent?.children.splice(item.parent.children.indexOf(item), 1)
  },
  patchProp(item, key, _old, value) {
    item.props[key] = value
  },
})
const resource = {
  id: 1,
  name: 'Example',
  iri: 'urn:example:resource',
  status: 'DRAFT',
  current_revision: 2,
  edit_revision: 3,
  label_i18n: { 'zh-CN': '示例' },
  definition_i18n: {},
  parent_ids: [],
  parent_id: null,
  data_props: [],
}

async function mountForm(t, kind) {
  const entity = kind === 'entity-basic'
  const formId = `${kind}-form`
  const entry = path.join(
    root,
    'web/src/views/semantic-assets',
    entity ? 'entity-types/EntityTypeDetailPage.vue' : 'business-domains/BusinessDomainsPage.vue',
  )
  const key = `form_submit_${randomUUID().replaceAll('-', '')}`
  const output = path.join(tmpdir(), `${key}.mjs`)
  const writes = []
  const pending = deferred()
  let failWrite = true
  const write = async (...args) => {
    writes.push(args)
    if (failWrite) return pending.promise
    return resource
  }
  globalThis[key] = {
    '@/api/domains': {
      domainsApi: {
        list: async () => [resource],
        get: async () => resource,
        members: async () => [],
        create: write,
        update: write,
      },
    },
    '@/api/entity-types': {
      entityTypesApi: {
        list: async () => [],
        get: async () => resource,
        usages: async () => ({}),
        update: write,
      },
    },
    '@/api/relations': { relationsApi: { list: async () => [] } },
    '@/api/enum-dictionaries': { enumDictionariesApi: { list: async () => [] } },
  }
  const result = await build({
    entryPoints: [entry],
    bundle: true,
    write: false,
    platform: 'node',
    format: 'esm',
    loader: { '.css': 'empty' },
    logLevel: 'silent',
    plugins: [
      {
        name: 'actual-form-feedback',
        setup(builder) {
          builder.onResolve({ filter: /^@\/api\// }, ({ path: value }) =>
            globalThis[key][value] ? { path: value, namespace: 'fixture' } : undefined,
          )
          builder.onLoad({ filter: /.*/, namespace: 'fixture' }, ({ path: value }) => ({
            contents: Object.keys(globalThis[key][value])
              .map(
                (name) =>
                  `export const ${name}=globalThis[${JSON.stringify(key)}][${JSON.stringify(value)}][${JSON.stringify(name)}]`,
              )
              .join('\n'),
          }))
          builder.onResolve({ filter: /^@\// }, ({ path: value, kind, resolveDir }) =>
            builder.resolve(path.join(root, 'web/src', value.slice(2)), { kind, resolveDir }),
          )
          builder.onResolve({ filter: /^[^./]/ }, async ({ path: value, pluginData }) => {
            if (pluginData?.externalize) return undefined
            const resolved = await builder.resolve(value, {
              kind: 'import-statement',
              resolveDir: path.join(root, 'web'),
              pluginData: { externalize: true },
            })
            return resolved.errors.length
              ? { errors: resolved.errors }
              : { path: resolved.path, external: true }
          })
          builder.onLoad({ filter: /\.vue$/ }, async ({ path: file }) => {
            // The unrelated select popup is replaced; form, fields, inputs and buttons use actual SFCs.
            if (file.endsWith('/UiSelect.vue'))
              return {
                contents:
                  "import {h} from 'vue';export default {props:['value','disabled','options'],setup(p){return()=>h('select',{disabled:p.disabled,value:p.value})}}",
              }
            let source = await readFile(file, 'utf8')
            if (file === entry) {
              const parsed = parse(source, { filename: file }).descriptor
              const all = elements(parsed.template.ast)
              const form = all.find(
                (node) => node.tag === 'FormContainer' && attribute(node, 'id') === formId,
              )
              const button = all.find(
                (node) => node.tag === 'UiButton' && attribute(node, 'form') === formId,
              )
              assert.ok(
                form && button,
                'the page supplies its actual form and associated footer button',
              )
              // Isolate the authorized form from overlays and unrelated tables; keep the parent logic.
              source = source.replace(
                `<template>${parsed.template.content}</template>`,
                `<template><div>${form.loc.source}${button.loc.source}</div></template>`,
              )
              const expose = entity
                ? 'openBasicEditor,basicForm,basicError,showBasicEditor,busy,notice'
                : 'select,openBasicEditor,basicForm,basicError,showBasicEditor,showCreate,formData,createError,creating,basicSaving,notice'
              source = source.replace('</script>', `\ndefineExpose({${expose}})\n</script>`)
            }
            const { descriptor } = parse(source, { filename: file })
            if (!descriptor.script && !descriptor.scriptSetup) {
              const template = compileTemplate({
                source: descriptor.template.content,
                filename: file,
                id: key,
              })
              assert.deepEqual(template.errors, [])
              return {
                contents: `${template.code}\nexport default {render}`,
                loader: 'ts',
                resolveDir: path.dirname(file),
              }
            }
            return {
              contents: compileScript(descriptor, {
                id: key,
                inlineTemplate: true,
                fs: { fileExists: existsSync, readFile: (file) => readFileSync(file, 'utf8') },
              }).content,
              loader: 'ts',
              resolveDir: path.dirname(file),
            }
          })
        },
      },
    ],
  })
  await writeFile(output, result.outputFiles[0].text)
  let Page
  try {
    Page = (await import(pathToFileURL(output).href)).default
  } finally {
    await unlink(output)
  }
  const pinia = createPinia()
  pinia.state.value.auth = { user: { id: 1, role: 'EDITOR' } }
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/entities/:id', component: { render: () => null } }],
  })
  await router.push('/entities/1')
  const messages = JSON.parse(await readFile(path.join(root, 'web/src/locales/en-US.json'), 'utf8'))
  const app = renderer
    .createApp(Page)
    .use(pinia)
    .use(router)
    .use(createI18n({ legacy: false, locale: 'en-US', messages: { 'en-US': messages } }))
  const tree = element('root')
  const vm = app.mount(tree)
  t.after(() => {
    app.unmount()
    delete globalThis[key]
  })
  await settle()
  if (kind === 'domain-create') vm.showCreate = true
  else {
    if (!entity) await vm.select(resource)
    vm.openBasicEditor()
  }
  await settle()
  return {
    vm,
    tree,
    writes,
    pending,
    formId,
    retry: () => {
      failWrite = false
    },
  }
}

for (const kind of ['domain-create', 'domain-basic', 'entity-basic']) {
  test(`${kind}: actual form validates, guards IME Enter and submits once through its associated footer`, async (t) => {
    const originalStyle = globalThis.getComputedStyle
    globalThis.getComputedStyle = () => ({
      lineHeight: '20px',
      fontSize: '16px',
      paddingTop: '0',
      paddingBottom: '0',
    })
    t.after(() => {
      globalThis.getComputedStyle = originalStyle
    })
    const ctx = await mountForm(t, kind)
    const form = nodes(ctx.tree).find((node) => node.tag === 'form')
    const button = nodes(ctx.tree).find(
      (node) => node.tag === 'button' && node.props.form === ctx.formId,
    )
    assert.equal(form.props.id, ctx.formId)
    assert.equal(button.props.type, 'submit')
    assert.equal(button.props.onClick, undefined, 'the footer has a single native submit path')
    const model = kind === 'domain-create' ? ctx.vm.formData : ctx.vm.basicForm
    model.labelZh = ''
    await form.props.onSubmit({ preventDefault() {} })
    assert.equal(ctx.writes.length, 0)
    assert.equal(ctx.tree.activeElement?.tag, 'input')
    assert.equal(ctx.tree.activeElement?.props['aria-invalid'], true)
    Object.assign(model, {
      labelZh: '提交值',
      ...(kind === 'domain-create' ? { name: 'Example', iri: 'urn:example:domain' } : {}),
    })
    await settle()
    for (const [composing, keyCode, expected] of [
      [true, 13, true],
      [false, 229, true],
      [false, 13, false],
    ]) {
      let prevented = false
      form.props.onKeydown({
        key: 'Enter',
        isComposing: composing,
        keyCode,
        preventDefault() {
          prevented = true
        },
      })
      assert.equal(prevented, expected)
    }
    const textarea = nodes(form).find((node) => node.tag === 'textarea')
    if (textarea) {
      textarea.value = '第一行\n第二行'
      textarea.props.onInput({ target: textarea })
      await settle()
      assert.equal(model.definitionZh, '第一行\n第二行')
      assert.equal(ctx.writes.length, 0, 'textarea input keeps its newline without a save')
    }
    if (kind === 'domain-basic') {
      const groups = nodes(form).filter((node) => node.tag === 'fieldset')
      assert.equal(groups.length, 3)
      assert.ok(
        groups.every(
          (group) =>
            !nodes(group)
              .slice(1)
              .some((node) => node.tag === 'fieldset'),
        ),
      )
    }
    await Promise.all([
      form.props.onSubmit({ preventDefault() {} }),
      form.props.onSubmit({ preventDefault() {} }),
    ])
    await settle()
    assert.equal(ctx.writes.length, 1)
    assert.equal(button.props.disabled, true)
    await form.props.onSubmit({ preventDefault() {} })
    assert.equal(ctx.writes.length, 1)
    ctx.pending.reject({ code: 'KG.INVALID_NAME', params: { name: 'Example' } })
    await settle()
    assert.equal(
      kind === 'domain-create' ? ctx.vm.createError : ctx.vm.basicError,
      'Invalid machine name: Example',
    )
    assert.equal(model.labelZh, '提交值')
    assert.equal(kind === 'domain-create' ? ctx.vm.showCreate : ctx.vm.showBasicEditor, true)
    ctx.retry()
    await form.props.onSubmit({ preventDefault() {} })
    await settle()
    assert.equal(ctx.writes.length, 2)
    assert.equal(kind === 'domain-create' ? ctx.vm.showCreate : ctx.vm.showBasicEditor, false)
  })
}
