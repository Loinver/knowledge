import type { components } from '../web/src/api/schema'
import copy from '../web/src/locales/zh-CN.json' with { type: 'json' }
import {
  attachJson,
  capture,
  expect,
  expectNoPageOverflow,
  getData,
  responseData,
  settleApi,
  test,
} from './ui-redesign-fixtures'

const viewports = [
  { width: 1366, height: 768 },
  { width: 1440, height: 900 },
  { width: 1920, height: 1080 },
]

test('UI/UX workspace, search, details and graph at supported desktop sizes @real-api', async ({
  signedIn: page,
  identity,
  routeCatalog,
  evidence,
}, info) => {
  const base = await responseData<components['schemas']['KnowledgeBaseOut']>(
    await identity.api.post('/api/v1/knowledge-bases', {
      data: {
        name: '城市治理知识库',
        description: '汇集城市治理规范、业务资料与关联知识，支持检索和证据追溯。',
      },
    }),
  )
  const document = await responseData<components['schemas']['KnowledgeDocumentOut']>(
    await identity.api.post(`/api/v1/knowledge-bases/${base.id}/documents`, {
      data: Buffer.from(
        '城市治理涵盖公共服务、资源管理和协同工作。知识平台将业务资料组织为可检索的知识，支持通过来源证据确认内容。\n\n资料应保持来源完整，便于在城市治理工作中持续复核。',
      ),
      headers: { 'Content-Type': 'application/octet-stream' },
      params: { filename: '城市治理协同工作指南.txt', content_type: 'text/plain' },
    }),
  )
  await expect
    .poll(
      async () =>
        (
          await getData<components['schemas']['KnowledgeDocumentOut']>(
            identity.api,
            `/knowledge-bases/${base.id}/documents/${document.id}`,
          )
        ).searchable,
    )
    .toBe(true)
  const routes = [
    ['dashboard', '/'],
    ['assets', '/ontology/entity-types'],
    ['knowledge', '/knowledge-bases'],
    ['knowledge-detail', `/knowledge-bases/${base.id}`],
    [
      'search',
      `/knowledge-bases/${base.id}/search?q=${encodeURIComponent('城市治理')}&min_similarity=0`,
    ],
    ['graph', `/graph?graph=${routeCatalog.graphId}`],
    [
      'entity-detail',
      `/graph/entities/${encodeURIComponent(routeCatalog.entityIri)}?graph=${routeCatalog.graphId}`,
    ],
  ] as const
  const metrics = []
  for (const viewport of viewports) {
    await page.setViewportSize(viewport)
    for (const [name, route] of routes) {
      await page.goto(route)
      await settleApi(page, evidence)
      await expect(page.locator('#main-content')).toBeVisible()
      if (name === 'graph') await expect(page.locator('.node').first()).toBeVisible()
      if (name === 'search') {
        const search = page.getByRole('searchbox')
        await search.fill('城市治理')
        await search.press('Enter')
        await settleApi(page, evidence)
        await expect(page.getByTestId('kb-search-hit').first()).toBeVisible()
        const hit = await page.getByTestId('kb-search-hit').first().boundingBox()
        expect(hit!.y).toBeLessThan(430)
        const queryPanel = await page.locator('.kb-query-panel').boundingBox()
        expect(queryPanel!.height).toBeLessThan(210)
      }
      await expectNoPageOverflow(page)
      for (const select of await page.locator('.search-panel .ui-select:visible').all()) {
        const outer = await select.boundingBox()
        const input = await select.locator('input').boundingBox()
        expect(Math.abs(outer!.x - input!.x)).toBeLessThanOrEqual(1)
        expect(Math.abs(outer!.width - input!.width)).toBeLessThanOrEqual(1)
      }
      metrics.push({
        name,
        viewport,
        layout: await page.evaluate(() => {
          const box = (selector: string) => {
            const el = document.querySelector<HTMLElement>(selector)
            if (!el) return null
            const r = el.getBoundingClientRect()
            return {
              x: r.x,
              y: r.y,
              width: r.width,
              height: r.height,
              scrollHeight: el.scrollHeight,
              clientHeight: el.clientHeight,
            }
          }
          return {
            main: box('#main-content'),
            title: box('.page-header'),
            canvas: box('.canvas-scroll'),
            sidebar: box('.app-sider'),
            search: box('.search-panel'),
            firstHit: box('[data-testid="kb-search-hit"]'),
          }
        }),
      })
      await capture(
        page,
        info,
        evidence,
        `${name}-${viewport.width}`,
        'real isolated API; uploaded document and extracted sample entities',
      )
      if (name === 'graph') {
        await page.locator('.resource-row').first().click()
        await expect(page.locator('.graph-inspector')).toBeVisible()
        const canvas = await page.locator('.canvas-scroll').boundingBox()
        const toolbar = await page.locator('.graph-toolbar').boundingBox()
        const resources = (await page.locator('.graph-resources').boundingBox())!
        const inspector = (await page.locator('.graph-inspector').boundingBox())!
        const canvasArea = (await page.locator('.canvas-area').boundingBox())!
        // In the three-column workbench, the canvas fills the space between the panels.
        expect(canvasArea.x).toBeGreaterThanOrEqual(resources.x + resources.width)
        expect(canvasArea.x - resources.x - resources.width).toBeLessThanOrEqual(16)
        expect(canvasArea.x + canvasArea.width).toBeLessThanOrEqual(inspector.x)
        expect(inspector.x - canvasArea.x - canvasArea.width).toBeLessThanOrEqual(16)
        const tabs = await page.locator('.workspace-tabs').boundingBox()
        // The optional workspace row uses part of the same viewport height budget.
        expect(tabs?.height ?? 0).toBeLessThanOrEqual(36)
        expect(canvas!.height).toBeGreaterThanOrEqual(460 - (tabs?.height ?? 0))
        expect(toolbar!.y + toolbar!.height).toBeLessThanOrEqual(canvas!.y + 1)
        metrics.push({ name: 'graph-selected', viewport, canvas, toolbar })
        await capture(
          page,
          info,
          evidence,
          `graph-selected-${viewport.width}`,
          'selected entity keeps an unobstructed canvas beside the inspector',
        )
        const selectedIri = await page.locator('.node.selected').getAttribute('data-iri')
        await page.getByRole('button', { name: copy.graphStudio.focus, exact: true }).click()
        await expect(page.locator('.graph-resources')).toHaveCount(0)
        await expect(page.locator('.graph-inspector')).toHaveCount(0)
        const focusedCanvas = (await page.locator('.canvas-scroll').boundingBox())!
        expect(focusedCanvas.width).toBeGreaterThanOrEqual(800)
        expect(focusedCanvas.height).toBeGreaterThanOrEqual(460)
        await expect(page.locator('.node.selected')).toHaveAttribute('data-iri', selectedIri!)
        await page.getByRole('button', { name: copy.graphStudio.exitFocus, exact: true }).click()
        await expect(page.locator('.graph-inspector')).toBeVisible()
        await expect(page.locator('.node.selected')).toHaveAttribute('data-iri', selectedIri!)
      }
    }
  }
  await page.setViewportSize(viewports[0]!)
  await page.getByRole('button', { name: '切换语言', exact: true }).click()
  await page.getByRole('button', { name: 'Switch to dark theme', exact: true }).click()
  for (const [name, route] of routes.filter(([name]) => ['search', 'graph'].includes(name))) {
    await settleApi(page, evidence)
    await page.goto(route)
    await settleApi(page, evidence)
    if (name === 'search') await expect(page.getByTestId('kb-search-hit').first()).toBeVisible()
    if (name === 'graph') await expect(page.locator('.node').first()).toBeVisible()
    if (name === 'search') {
      const brand = await page.locator('.brand').boundingBox()
      const title = await page.locator('.brand-text strong').boundingBox()
      expect(title!.y).toBeGreaterThanOrEqual(brand!.y)
      expect(title!.y + title!.height).toBeLessThanOrEqual(brand!.y + brand!.height)
    }
    await capture(
      page,
      info,
      evidence,
      `${name}-dark-en-1366`,
      'English dark theme with real API content on a short desktop',
    )
  }
  await attachJson(info, 'layout-metrics', metrics)
})

test('short-screen knowledge dialog keeps title, field focus and actions accessible @real-api', async ({
  signedIn: page,
  evidence,
}, info) => {
  await page.setViewportSize(viewports[0]!)
  await page.goto('/knowledge-bases')
  await settleApi(page, evidence)
  await page.getByRole('button', { name: copy.kb.create, exact: true }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  const bounds = await dialog.boundingBox()
  expect(bounds!.y).toBeGreaterThanOrEqual(0)
  expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(768)
  await expect(dialog.locator('input').first()).toBeFocused()
  await expect(dialog.locator('.ui-overlay-footer')).toBeInViewport()
  await capture(
    page,
    info,
    evidence,
    'knowledge-dialog-1366',
    'short-screen modal keeps focused input and footer in viewport',
  )
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(page.getByRole('button', { name: copy.kb.create, exact: true })).toBeFocused()
})
