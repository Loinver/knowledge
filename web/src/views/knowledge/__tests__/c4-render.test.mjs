import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { test } from 'node:test'

import { renderToString } from '@vue/server-renderer'
import { createPinia } from 'pinia'
import { createSSRApp } from 'vue'
import { createI18n } from 'vue-i18n'
import { createMemoryHistory, createRouter } from 'vue-router'

import { load, root } from './c4-render-harness.mjs'

test('knowledge directory renders both views and suppresses stale counts during loading or failure', async (ctx) => {
  const key = `knowledge_ledger_${randomUUID()}`
  ctx.after(() => delete globalThis[key])
  const { default: Page } = await load(
    'views/knowledge/KnowledgeBaseListPage.vue',
    `
    const fixture = globalThis[${JSON.stringify(key)}]
    view.value = fixture.view
    snapshot.value = { query: JSON.stringify(filters.value), value: fixture.result }
    loading.value = fixture.loading
    error.value = fixture.error
    `,
    {
      // Keep all I/O pending without timers; the real page, ListPanel, ViewSwitcher and table render.
      '@/api/knowledge': `export const knowledgeApi = { page: () => new Promise(() => {}) }`,
    },
  )
  const base = {
    id: 1,
    name: 'Example collection',
    description: 'Example description',
    document_count: 3,
    searchable_count: 2,
    processing_count: 0,
    failed_count: 0,
    partial_count: 0,
    archived: false,
    index_revision: 1,
    updated_at: '2026-11-27T00:00:00Z',
  }
  for (const locale of ['en-US', 'zh-CN']) {
    const messages = JSON.parse(
      await readFile(path.join(root, `web/src/locales/${locale}.json`), 'utf8'),
    )
    const i18n = createI18n({ legacy: false, locale, messages: { [locale]: messages } })
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/knowledge-bases', name: 'knowledge-bases', component: Page },
        { path: '/knowledge-bases/:id', name: 'knowledge-base-detail', component: Page },
        { path: '/knowledge-bases/:id/search', name: 'knowledge-base-search', component: Page },
      ],
    })
    await router.push('/knowledge-bases')
    for (const view of ['cards', 'table']) {
      for (const state of ['success', 'loading', 'error', 'empty']) {
        globalThis[key] = {
          view,
          result: { items: state === 'empty' ? [] : [base], total: state === 'empty' ? 0 : 23 },
          loading: state === 'loading',
          error: state === 'error' ? 'Example failure' : '',
        }
        const html = await renderToString(
          createSSRApp(Page).use(i18n).use(createPinia()).use(router),
        )
        const toolbar = html.match(/class="table-summary"[^>]*>([\s\S]*?)<\/div>/)?.[1]
        assert.ok(toolbar !== undefined)
        const expectedCount = i18n.global.t('assetLedger.resultCount', {
          count: state === 'empty' ? '0' : '23',
        })
        if (state === 'success' || state === 'empty') assert.ok(toolbar.includes(expectedCount))
        else assert.ok(!toolbar.includes(expectedCount), `${view}/${state} exposes a stale total`)
        const switcher = html.match(/class="view-switcher"[\s\S]*?<\/div>/)?.[0]
        assert.ok(switcher)
        assert.ok(switcher.includes(i18n.global.t('kb.presentation')))
        const buttons = [...switcher.matchAll(/<button[^>]*>([\s\S]*?)<\/button>/g)]
        assert.equal(buttons.length, 2)
        for (const [index, option] of ['cards', 'table'].entries()) {
          assert.match(buttons[index][0], /type="button"/)
          assert.ok(buttons[index][0].includes(`aria-pressed="${view === option}"`))
          assert.ok(
            buttons[index][1].includes(
              i18n.global.t(option === 'cards' ? 'kb.collectionView' : 'kb.tableView'),
            ),
          )
        }
        if (state === 'success') assert.ok(html.includes(base.name))
        if (state === 'error') assert.ok(html.includes('Example failure'))
        if (state === 'empty') assert.ok(html.includes(i18n.global.t('kb.emptyBases')))
      }
    }
  }
})

test('real knowledge advanced controls expose translated labels, help association and numeric zero', async () => {
  const { default: Page } = await load(
    'views/knowledge/KnowledgeSearchPage.vue',
    `
    base.cancel()
    capabilities.cancel()
    cancel()
    expanded.value = true
    threshold.value = 0
  `,
  )
  for (const locale of ['en-US', 'zh-CN']) {
    const messages = JSON.parse(
      await readFile(path.join(root, `web/src/locales/${locale}.json`), 'utf8'),
    )
    const translation = createI18n({ legacy: false, locale, messages: { [locale]: messages } })
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/knowledge-bases/:id/search', name: 'knowledge-base-search', component: Page },
        {
          path: '/knowledge-bases/:id',
          name: 'knowledge-base-detail',
          component: { render: () => null },
        },
      ],
    })
    await router.push('/knowledge-bases/1/search')
    const html = await renderToString(
      createSSRApp(Page).use(translation).use(createPinia()).use(router),
    )
    const control = html.match(/<input[^>]+type="number"[^>]*>/)?.[0]
    assert.ok(control)
    assert.match(control, /value="0"/)
    const id = control.match(/\bid="([^"]+)"/)[1]
    const help = control.match(/aria-describedby="([^"]+)"/)[1]
    assert.ok(html.includes(`for="${id}"`))
    assert.ok(html.includes(`id="${help}"`))
    assert.ok(html.includes(translation.global.t('kb.minSimilarity')))
    assert.ok(html.includes(translation.global.t('kb.scoreExplanation')))
    assert.match(html, /aria-expanded="true"/)
    assert.doesNotMatch(html, /n-input|n-select/)
  }
})
