import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { test } from 'node:test'

import { renderToString } from '@vue/server-renderer'
import { createPinia } from 'pinia'
import { createSSRApp } from 'vue'
import { createI18n } from 'vue-i18n'
import { createMemoryHistory, createRouter } from 'vue-router'

import { load, root } from '../../../knowledge/__tests__/c4-render-harness.mjs'

test('real graph page list and fact exits preserve the complete knowledge return and graph revision', async () => {
  const { default: Page } = await load(
    'views/graph/browse/GraphBrowsePage.vue',
    `
    base.value = {
      graph_revision_id: 7, run_id: 1, ontology_id: null, ontology_revision: null,
      type_counts: [{ type_iri: 'Example', count: 2 }], entity_total: 2,
      quarantine_count: 0, truncated: false,
      nodes: ['A', 'B'].map((iri, i) => ({ id: i+1, iri, type_iri: 'Example', row_key: iri, attrs: {}, distance: 0 })),
      edges: [{ id: 11, subject: 'A', predicate: 'urn:p', object_: 'B', kind: 'DIRECT', graph_revision_id: 7 }],
    }
    showFacts.value = true
  `,
    {
      '@/api/graph': `export const graphApi = {
      view: () => new Promise(() => {}), entities: () => new Promise(() => {}),
      recommendations: () => new Promise(() => {}),
    }; export const viewTemplateApi = { list: () => new Promise(() => {}) }`,
    },
    {
      // Replace only DOM portals; the page, GraphCanvas, fact rows and RouterLinks are production code.
      'UiDrawer.vue': `import {h} from 'vue';export default {props:['show'],setup(p,{slots}){return()=>p.show?h('section',{},slots.default?.()):null}}`,
      'UiDrawerContent.vue': `import {h} from 'vue';export default {setup(p,{slots}){return()=>h('section',{},[slots.default?.(),slots.footer?.()])}}`,
    },
  )
  const messages = JSON.parse(await readFile(path.join(root, 'web/src/locales/en-US.json'), 'utf8'))
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/graph', name: 'graph-browse', component: Page },
      { path: '/graph/entities', name: 'graph-entities', component: Page },
      { path: '/graph/entities/:id', name: 'graph-entity-detail', component: Page },
      { path: '/graph/evidence', name: 'graph-evidence', component: Page },
      { path: '/graph/reports', name: 'graph-reports', component: Page },
      { path: '/:pathMatch(.*)*', component: Page },
    ],
  })
  const returnTo =
    '/knowledge-bases/12/search?q=two%20words&mode=HYBRID&kind=search&min_similarity=0.4&page=2&evidence=c1'
  for (const candidate of [returnTo, undefined, 'https://example.org', '//example.org']) {
    await router.push({
      name: 'graph-browse',
      query: { graph: '7', layout: 'type_grid', kbReturn: candidate },
    })
    const ssr = {}
    const html = await renderToString(
      createSSRApp(Page)
        .use(createPinia())
        .use(createI18n({ legacy: false, locale: 'en-US', messages: { 'en-US': messages } }))
        .use(router),
      ssr,
    )
    const rendered = html + Object.values(ssr.teleports ?? {}).join('')
    const exits = [...rendered.matchAll(/href="([^"]+)"/g)]
      .map((match) => match[1].replaceAll('&amp;', '&'))
      .map((href) => router.resolve(href))
      .filter((route) =>
        ['graph-entities', 'graph-entity-detail', 'graph-evidence'].includes(route.name),
      )
    assert.ok(exits.some((route) => route.name === 'graph-entities'))
    assert.ok(exits.some((route) => route.name === 'graph-entity-detail'))
    const trace = exits.find((route) => route.name === 'graph-evidence')
    assert.ok(trace, 'the actual fact table trace action must render')
    assert.equal(trace.query.subject, 'A')
    assert.equal(trace.query.predicate, 'urn:p')
    assert.equal(trace.query.object, 'B')
    for (const exit of exits) {
      assert.equal(exit.query.graph, '7')
      assert.equal(exit.query.kbReturn, candidate === returnTo ? returnTo : undefined)
    }
  }
})
