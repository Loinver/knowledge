import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { readFile, unlink, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { compileScript, compileTemplate, parse, registerTS } from '@vue/compiler-sfc'
import { build } from 'esbuild'
import { createPinia } from 'pinia'
import { createRenderer, h, nextTick, reactive, shallowRef } from 'vue'
import { createI18n } from 'vue-i18n'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'

const web = fileURLToPath(new URL('../../../..', import.meta.url))
const resolvePackage = createRequire(path.join(web, 'package.json'))
registerTS(() => resolvePackage('typescript'))
globalThis.Document ??= class {}
globalThis.ShadowRoot ??= class {}
globalThis.getComputedStyle ??= () => ({
  lineHeight: '20px',
  fontSize: '16px',
  paddingTop: '0px',
  paddingBottom: '0px',
})
export const deferred = () => {
  let resolve, reject
  const promise = new Promise((yes, no) => {
    resolve = yes
    reject = no
  })
  return { promise, resolve, reject }
}
export const settle = async () => {
  await new Promise(setImmediate)
  await nextTick()
  await new Promise(setImmediate)
}
export const find = (tree, predicate) =>
  [tree, ...tree.children.flatMap((child) => find(child, predicate))].filter(predicate)
export const contents = (tree) =>
  (tree.type === '#comment' ? '' : tree.text) + tree.children.map(contents).join('')
export async function input(node, value) {
  node.value = value
  const event = { target: node }
  for (const listener of node.listeners.input ?? []) listener(event)
  const handlers = node.props.onInput
  for (const handler of Array.isArray(handlers) ? handlers : [handlers]) handler?.(event)
  await settle()
}
function node(type, text = '') {
  return {
    __v_skip: true,
    type,
    tagName: type.toUpperCase(),
    text,
    style: {},
    scrollHeight: 0,
    props: {},
    listeners: {},
    children: [],
    parent: null,
    getRootNode() {
      return this.parent?.getRootNode() ?? this
    },
    focus() {
      this.getRootNode().activeElement = this
    },
    scrollIntoView() {},
    getAttribute(name) {
      return this.props[name] ?? null
    },
    querySelector(selector) {
      return find(this, (item) => selector.split(',').includes(item.type))[0] ?? null
    },
    addEventListener(event, listener) {
      ;(this.listeners[event] ??= []).push(listener)
    },
    removeEventListener(event, listener) {
      this.listeners[event] = (this.listeners[event] ?? []).filter((item) => item !== listener)
    },
  }
}
const renderer = createRenderer({
  createElement: node,
  createText: (text) => node('#text', text),
  createComment: (text) => node('#comment', text),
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
    if (index < 0) parent.children.push(item)
    else parent.children.splice(index, 0, item)
  },
  remove(item) {
    item.parent?.children.splice(item.parent.children.indexOf(item), 1)
    item.parent = null
  },
  patchProp(item, key, _old, value) {
    item.props[key] = value
  },
})
async function compile(entryName, api, session) {
  const entry = path.join(web, 'src/views/knowledge/components', entryName)
  const key = `c4_drawer_${randomUUID()}`
  const output = path.join(tmpdir(), `${key}.mjs`)
  globalThis[key] = { api, session }
  const exposes = {
    'DocumentDrawer.vue': 'act,busy,actionError,reload,loading,current',
    'EvidenceDrawer.vue': 'linkForm,reload,loading,error,close',
    'GraphLinkForm.vue':
      'confirmClose,open,query,graph,entity,fact,save,busy,error,canSave,documents,refreshContext,confirmContext,recoveryRequired,latestContext,refreshing,refreshError',
    'BaseEditor.vue':
      'form,target,save,visible,conflict,latest,refreshLatest,confirmLatest,refreshing',
    'KnowledgeSearchPage.vue': 'submit,reload,cancel,current,data,retainedStatus,q,kind,loading',
    'KnowledgeBaseListPage.vue': 'current,view,baseDestination,reload',
    'KnowledgeBaseDetailPage.vue': 'baseReturn,current',
  }
  try {
    const result = await build({
      entryPoints: [entry],
      write: false,
      bundle: true,
      platform: 'node',
      format: 'esm',
      logLevel: 'silent',
      loader: { '.css': 'empty' },
      plugins: [
        {
          name: 'c4-drawer-real-templates',
          setup(builder) {
            builder.onResolve(
              { filter: /^@\/api\/(knowledge|graph|tokens|auth)$/ },
              ({ path: value }) => ({ path: value, namespace: 'fixture' }),
            )
            builder.onLoad({ filter: /.*/, namespace: 'fixture' }, ({ path: value }) => ({
              contents: value.endsWith('/tokens')
                ? `const session=globalThis[${JSON.stringify(key)}].session;
                  export const BROWSER_SESSION_ENABLED = false;
                  export const browserSessionSupportError = () => '';
                  export const getBrowserSessionState = () => null;
                  export const getSessionGeneration = () => session.generation;
                  export const subscribeTokens = listener => {
                    session.listeners.add(listener);
                    return () => session.listeners.delete(listener);
                  };
                  const notify = () => { for (const listener of [...session.listeners]) listener(); };
                  export const getAccessToken = (generation = session.generation) =>
                    generation === session.generation && session.accessToken &&
                    !session.invalid.has(generation + ':' + session.accessToken)
                      ? session.accessToken : null;
                  export const hasSession = () => Boolean(getAccessToken());
                  export const clearTokens = () => {
                    session.generation += '-cleared';
                    session.accessToken = null;
                    notify();
                  };
                  export const invalidateTokens = (generation, accessToken) => {
                    if (!accessToken) return;
                    session.invalid.add(generation + ':' + accessToken);
                    notify();
                  };
                  export const storeTokens = (tokens, generation = session.generation) => {
                    if (generation !== session.generation) return false;
                    session.accessToken = tokens.access_token;
                    notify();
                    return true;
                  };
                  session.invalidateTokens = invalidateTokens;
                  session.getAccessToken = getAccessToken;`
                : `export const ${value.split('/').at(-1)}Api = globalThis[${JSON.stringify(key)}].api[${JSON.stringify(value.split('/').at(-1))}] ?? {}`,
            }))
            builder.onResolve({ filter: /^@\// }, ({ path: value, kind, resolveDir }) =>
              builder.resolve(path.join(web, 'src', value.slice(2)), { kind, resolveDir }),
            )
            builder.onResolve({ filter: /^[^./]/ }, async ({ path: value, pluginData }) => {
              if (pluginData?.externalize) return undefined
              const resolved = await builder.resolve(value, {
                kind: 'import-statement',
                resolveDir: web,
                pluginData: { externalize: true },
              })
              if (resolved.errors.length) return { errors: resolved.errors }
              return { path: resolved.path, external: true }
            })
            builder.onLoad({ filter: /\.vue$/ }, async ({ path: filename }) => {
              // Only DOM-dependent overlays/selects are substitutes. Parent/child v-if/key,
              // form validation, draft guards, SearchPanel and the router use production code.
              if (filename.endsWith('/UiDrawer.vue'))
                return {
                  contents: `import {h} from 'vue';export default {props:['show'],setup(p,{slots}){return()=>p.show?h('section',{},slots.default?.()):null}}`,
                }
              if (filename.endsWith('/UiDrawerContent.vue'))
                return {
                  contents: `import {h} from 'vue';export default {setup(p,{slots}){return()=>h('section',{},[slots.default?.(),slots.footer?.()])}}`,
                }
              if (filename.endsWith('/SheetForm.vue'))
                return {
                  contents: `import {h} from 'vue';export default {props:['show'],setup(p,{slots}){return()=>p.show?h('section',{},[slots.default?.(),slots.actions?.()]):null}}`,
                }
              if (filename.endsWith('/UiPopconfirm.vue'))
                return {
                  contents: `import {h} from 'vue';export default {setup(p,{slots}){return()=>h('div',{},slots.trigger?.())}}`,
                }
              if (filename.endsWith('/UiSelect.vue'))
                return {
                  contents: `import {h,inject} from 'vue';import {fieldContextKey} from '@/components/ui/formTypes';export default {props:['value','options','disabled'],setup(p){const field=inject(fieldContextKey,undefined);return()=>h('select',{value:p.value,disabled:p.disabled||field?.disabled.value},p.options?.map(o=>h('option',{value:o.value},o.label)))}}`,
                  resolveDir: path.dirname(filename),
                }
              let source = await readFile(filename, 'utf8')
              const expose = exposes[path.basename(filename)]
              if (expose)
                source = source
                  .replace(/defineExpose\(\{[^}]*\}\)/g, '')
                  .replace('</script>', `\ndefineExpose({${expose}})\n</script>`)
              const { descriptor } = parse(source, { filename })
              const id = `${key}-${filename}`
              const script =
                descriptor.script || descriptor.scriptSetup
                  ? compileScript(descriptor, {
                      id,
                      inlineTemplate: true,
                      fs: {
                        fileExists: existsSync,
                        readFile: (file) => readFileSync(file, 'utf8'),
                      },
                    }).content
                  : (() => {
                      const template = compileTemplate({
                        source: descriptor.template.content,
                        filename,
                        id,
                      })
                      assert.deepEqual(template.errors, [])
                      return `${template.code}\nexport default {render}`
                    })()
              return {
                contents:
                  script +
                  (filename === entry
                    ? `\nexport {hasBusyDrafts,confirmDraftDiscard} from '@/composables/draftRegistry'; export {useUiStore} from '@/stores/ui'`
                    : ''),
                loader: 'ts',
                resolveDir: path.dirname(filename),
              }
            })
          },
        },
      ],
    })
    await writeFile(output, result.outputFiles[0].text)
    const mod = await import(pathToFileURL(output).href)
    return {
      component: mod.default,
      drafts: { hasBusyDrafts: mod.hasBusyDrafts, confirmDraftDiscard: mod.confirmDraftDiscard },
      useUiStore: mod.useUiStore,
      cleanup: () => delete globalThis[key],
    }
  } catch (error) {
    delete globalThis[key]
    throw error
  } finally {
    await unlink(output).catch(() => {})
  }
}

export async function mountDrawer(t, entry, api, query = '?evidence=c1', options = {}) {
  const session = {
    generation: 'first',
    accessToken: 'fixture',
    invalid: new Set(),
    listeners: new Set(),
  }
  const built = await compile(entry, api, session)
  const messages = JSON.parse(await readFile(path.join(web, 'src/locales/en-US.json'), 'utf8'))
  messages.kb = {
    ...messages.kb,
    ...Object.fromEntries(
      Object.entries(options.messages ?? {}).map(([key, value]) => [
        key.replace(/^kb\./, ''),
        value,
      ]),
    ),
  }
  const i18n = createI18n({
    legacy: false,
    locale: 'en-US',
    messages: {
      'en-US': messages,
    },
  })
  const pinia = createPinia()
  const ui = built.useUiStore(pinia)
  if (options.pagePreferences) ui.$patch(options.pagePreferences)
  pinia.state.value.auth = {
    user: { id: 1, role: options.role ?? 'EDITOR', status: 'ACTIVE', username: 'fixture' },
  }
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/knowledge-bases', name: 'knowledge-bases', component: built.component },
      { path: '/knowledge-bases/:id', name: 'knowledge-base-detail', component: built.component },
      {
        path: '/knowledge-bases/:id/search',
        name: 'knowledge-base-search',
        component: built.component,
      },
      { path: '/away', component: { render: () => h('div', {}, 'away') } },
    ],
  })
  await router.push(options.start ?? `/knowledge-bases/1${query}`)
  const props = reactive({ kbId: 1, baseArchived: false, ...options.props })
  const vm = shallowRef()
  let changed = 0
  const tree = node('root')
  const app = renderer
    .createApp({
      render: () =>
        h(
          RouterView,
          {},
          {
            default: ({ Component }) =>
              h(Component, { ...props, ref: vm, onChanged: () => changed++ }),
          },
        ),
    })
    .use(router)
    .use(i18n)
    .use(pinia)
  let stopped = false
  const stop = () => {
    if (stopped) return
    stopped = true
    app.unmount()
    pinia._s.forEach((store) => store.$dispose())
    built.cleanup()
  }
  t.after(stop)
  app.mount(tree)
  await settle()
  return {
    get vm() {
      return vm.value
    },
    get user() {
      return pinia.state.value.auth.user
    },
    set user(value) {
      pinia.state.value.auth.user = value
    },
    tree,
    ui,
    props,
    router,
    stop,
    changed: () => changed,
    drafts: built.drafts,
    get tokenGeneration() {
      return session.generation
    },
    hasSession: () => Boolean(session.getAccessToken()),
    invalidateCredential: (generation, token) => session.invalidateTokens(generation, token),
    rotateSession() {
      session.generation += '-next'
      for (const listener of session.listeners) listener()
    },
    refreshTokens() {
      for (const listener of session.listeners) listener()
    },
  }
}
