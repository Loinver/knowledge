import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'

import { expect, type APIRequestContext, test } from '@playwright/test'

import { ADMIN, ensureAdmin, loginAsAdmin } from './admin'

const evidence = resolve('docs/design/2026-12-05-workspace/evidence/frontend-detail-refinements')
let api: APIRequestContext
let base: { id: number; name: string }
let entity: { id: number }
let relation: { id: number }
let namespaceId: number
const suffix = Date.now().toString(36)
const entityName = `UiDetailType${suffix}`
test.describe.configure({ mode: 'serial' })

test('failed proposal page-size changes preserve the previous page until successful recovery', async ({
  page,
}) => {
  const created = await api.post('/api/v1/ontologies', {
    data: {
      name: `UiProposalPaging${suffix}`,
      iri: `urn:ui:proposal-paging:${suffix}`,
      label_i18n: { 'zh-CN': '分页恢复测试本体' },
      ref_resource_ids: [],
      rule_ids: [],
    },
  })
  expect(created.ok(), await created.text()).toBeTruthy()
  const ontology = (await created.json()).data
  let fail = true
  const calls: { page: number; size: number }[] = []
  await page.route('**/api/v1/ai/ontology-modeling/proposals?*', async (route) => {
    const query = new URL(route.request().url()).searchParams
    const current = Number(query.get('page'))
    const size = Number(query.get('page_size'))
    calls.push({ page: current, size })
    if (size === 50 && fail) {
      await route.fulfill({
        status: 503,
        json: { code: 'KG.INTERNAL_ERROR', message: 'Synthetic failure', data: null, params: {} },
      })
      return
    }
    // Synthetic list only: no proposal generation, validation or application is performed.
    await route.fulfill({
      json: {
        code: 'KG.OK',
        message: 'OK',
        data: {
          items: [{ id: `synthetic-page-${current}-size-${size}`, revision: 1, state: 'READY' }],
          total: 61,
        },
      },
    })
  })
  await page.goto(`/ontology/designer?ontology=${ontology.id}`)
  await page.getByRole('button', { name: 'AI 本体建模', exact: true }).click()
  const panel = page.locator('.modeling-panel')
  const pager = panel.locator('.ui-pagination')
  await expect(pager.locator('select')).toBeEnabled()
  await pager.getByRole('button', { name: '下一页', exact: true }).click()
  await expect(panel).toContainText('synthetic-page-2-size-20')
  await pager.locator('select').selectOption('50')
  const listError = panel
    .getByRole('alert')
    .filter({ has: page.getByRole('button', { name: '重试', exact: true }) })
  await expect(listError).toBeVisible()
  await expect(pager.locator('select')).toBeEnabled()
  await expect(pager.locator('select')).toHaveValue('20')
  await expect(pager).toContainText('第 2 页')
  await expect(panel).toContainText('synthetic-page-2-size-20')
  expect(calls).toEqual([
    { page: 1, size: 20 },
    { page: 2, size: 20 },
    { page: 1, size: 50 },
  ])
  fail = false
  await pager.locator('select').selectOption('50')
  await expect(panel).toContainText('synthetic-page-1-size-50')
  await expect(pager.locator('select')).toHaveValue('50')
  await expect(pager).toContainText('第 1 页')
  await expect(listError).toHaveCount(0)
})

test('local table failures preserve the URL page and only a successful empty result resets it', async ({
  page,
}) => {
  let responseMode: 'failure' | 'success' | 'empty' = 'failure'
  await page.route('**/api/v1/relations?*', async (route) => {
    if (responseMode === 'success') return route.continue()
    await route.fulfill(
      responseMode === 'failure'
        ? {
            status: 503,
            json: {
              code: 'KG.INTERNAL_ERROR',
              message: 'Synthetic failure',
              data: null,
              params: {},
            },
          }
        : { json: { code: 'KG.OK', message: 'OK', data: [] } },
    )
  })
  await page.goto('/ontology/relation-types?view=table&page=2&page_size=20')
  const table = page.locator('.ui-data-table')
  await expect(table.getByRole('alert')).toBeVisible()
  expect(new URL(page.url()).searchParams.get('page')).toBe('2')
  responseMode = 'success'
  await table.getByRole('button', { name: '重试', exact: true }).click()
  await expect(table.locator('tr[data-row-key]')).toHaveCount(20)
  expect(new URL(page.url()).searchParams.get('page')).toBe('2')
  responseMode = 'empty'
  await page.getByRole('button', { name: '搜索', exact: true }).click()
  await expect(table.locator('tr[data-row-key]')).toHaveCount(0)
  await expect.poll(() => new URL(page.url()).searchParams.get('page')).not.toBe('2')
  await expect(table.getByRole('alert')).toHaveCount(0)
})

test.beforeAll(async ({ browser, playwright, baseURL }) => {
  const page = await browser.newPage({ baseURL })
  await ensureAdmin(page)
  const login = await page.request.post('/api/v1/auth/login', { data: ADMIN })
  const session = await login.json()
  api = await playwright.request.newContext({
    baseURL,
    extraHTTPHeaders: { Authorization: `Bearer ${session.data.access_token}` },
  })
  async function post(path: string, data: object) {
    const response = await api.post(`/api/v1/${path}`, { data })
    expect(response.ok(), `${path}: ${await response.text()}`).toBeTruthy()
    return (await response.json()).data
  }
  base = await post('knowledge-bases', {
    name: `UiDetailBase${suffix}`,
    description: 'Isolated UI regression fixture',
  })
  const ns = await post('namespaces', {
    prefix: `uidetail${suffix}`,
    iri: `https://example.org/ui-detail/${suffix}/`,
    label_i18n: { 'zh-CN': '交互回归测试', 'en-US': 'UI regression' },
  })
  namespaceId = ns.id
  entity = await post('entity-types', {
    name: entityName,
    namespace_id: ns.id,
    label_i18n: { 'zh-CN': '交互测试实体', 'en-US': 'UI test entity' },
  })
  for (let i = 1; i <= 45; i++) {
    relation = await post('relations', {
      name: `UiDetailRelation${suffix}${String(i).padStart(2, '0')}`,
      namespace_id: ns.id,
      label_i18n: { 'zh-CN': `交互测试关系${i}`, 'en-US': `UI test relation ${i}` },
      domain_spec: { type_id: entity.id },
      range_spec: { type_id: entity.id },
    })
  }
  for (let i = 1; i <= 28; i++)
    await post('users', {
      username: `ui_detail_${suffix}_${i}`,
      email: `ui_detail_${suffix}_${i}@example.org`,
      password: 'UI-Regression-Only-2026!',
      role: 'EDITOR',
    })
  await mkdir(evidence, { recursive: true })
  await page.close()
})

test('long selected labels stay inside an asset editor and retain a reachable remove action', async ({
  page,
}) => {
  const longLabel = 'LongUnbrokenResourceLabel'.repeat(7)
  const response = await api.post('/api/v1/entity-types', {
    data: {
      name: `UiLongLabel${suffix}`,
      namespace_id: namespaceId,
      label_i18n: { 'zh-CN': longLabel, 'en-US': longLabel },
    },
  })
  expect(response.ok()).toBeTruthy()
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto(`/ontology/entity-types/${entity.id}`)
  await page.getByRole('button', { name: '编辑', exact: true }).first().click()
  const parent = page.getByRole('combobox', { name: '父类型', exact: true })
  await parent.fill('LongUnbroken')
  await page
    .getByRole('option', { name: `${`UiLongLabel${suffix}`} · ${longLabel}`, exact: true })
    .click()
  await parent.press('Escape')
  const chip = page.locator('.select-value').filter({ hasText: longLabel })
  const select = chip.locator('xpath=../..')
  const bounds = await select.boundingBox()
  const chipBounds = await chip.boundingBox()
  expect(chipBounds!.x + chipBounds!.width).toBeLessThanOrEqual(bounds!.x + bounds!.width + 1)
  await chip.getByRole('button').scrollIntoViewIfNeeded()
  await expect(chip.getByRole('button')).toBeInViewport()
  await page.screenshot({ path: resolve(evidence, 'long-parent-label.png'), fullPage: true })
  await chip.getByRole('button').click()
  await expect(chip).toHaveCount(0)
})
test.afterAll(async () => {
  await api?.dispose()
})
test.beforeEach(async ({ page }) => {
  await loginAsAdmin(page)
})

test('a bounded 200-field detail keeps every field readable and reachable without list pagination', async ({
  page,
}) => {
  const response = await api.post('/api/v1/entity-types', {
    data: {
      name: `UiLargeDetail${suffix}`,
      namespace_id: namespaceId,
      label_i18n: { 'zh-CN': '规模验证实体', 'en-US': 'Scale fixture entity' },
      data_props: Array.from({ length: 200 }, (_, i) => ({
        name: `Field${String(i + 1).padStart(3, '0')}`,
        datatype: 'string',
        nullable: true,
        label_i18n: { 'zh-CN': `测试属性${i + 1}`, 'en-US': `Fixture field ${i + 1}` },
      })),
    },
  })
  expect(response.ok(), await response.text()).toBeTruthy()
  const created = (await response.json()).data
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto(`/ontology/entity-types/${created.id}`)
  await page.getByRole('tab', { name: '数据属性', exact: true }).click()
  const table = page
    .locator('.ui-data-table')
    .filter({ has: page.locator('tr[data-row-key="Field200"]') })
  await expect(table.locator('tr[data-row-key]')).toHaveCount(200)
  await expect(table.locator('.ui-pagination')).toHaveCount(0)
  const viewport = table.locator('[data-slot="table-container"]')
  await viewport.evaluate((element) => {
    element.scrollTop = element.scrollHeight
  })
  await expect(table.locator('tr[data-row-key="Field200"]')).toContainText('测试属性200')
  await table.locator('tr[data-row-key="Field200"]').scrollIntoViewIfNeeded()
  await expect(table.locator('tr[data-row-key="Field200"]')).toBeInViewport()
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false)
  await page.screenshot({ path: resolve(evidence, 'detail-200-fields.png'), fullPage: true })
})

test('corrects pages, retains return context and loads the current relation card window', async ({
  page,
}) => {
  await page.goto('/knowledge-bases?page=2')
  await expect(page.locator('.kb-collection-card')).toContainText(base.name)
  await expect.poll(() => new URL(page.url()).searchParams.get('page')).not.toBe('2')
  const requests: number[] = []
  page.on('request', (request) => {
    const url = new URL(request.url())
    if (url.pathname === '/api/v1/governance/rules')
      requests.push(Number(url.searchParams.get('page')))
  })
  await page.goto('/governance/rules?page=1.5')
  await expect(page.locator('.ui-pagination')).toBeVisible()
  await expect.poll(() => requests.length).toBeGreaterThan(0)
  expect(requests.every((value) => Number.isSafeInteger(value) && value > 0)).toBeTruthy()
  requests.length = 0
  await page.goto('/governance/rules?page=5')
  await expect.poll(() => requests.at(-1)).toBe(1)
  expect(requests).toEqual([5, 1])

  const origin = `/knowledge-bases?q=UiDetail&status=all&sort=name&page_size=50`
  await page.goto(`/knowledge-bases/${base.id}?baseReturn=${encodeURIComponent(origin)}`)
  await page.getByRole('button', { name: '检索', exact: true }).click()
  await expect(page).toHaveURL(/\/search/)
  expect(new URL(page.url()).searchParams.get('baseReturn')).toBe(origin)
  await page.getByRole('searchbox').fill('UiDetail')
  await page.getByRole('button', { name: '开始检索', exact: true }).click()
  await expect.poll(() => new URL(page.url()).searchParams.get('q')).toBe('UiDetail')
  expect(new URL(page.url()).searchParams.get('baseReturn')).toBe(origin)

  await page.goto(`/ontology/relation-types?q=UiDetailRelation${suffix}&view=card&page_size=20`)
  await expect(page.locator('.rel-card')).toHaveCount(20)
  await page.locator('.ui-pagination').getByRole('button', { name: '下一页', exact: true }).click()
  await expect.poll(() => new URL(page.url()).searchParams.get('page')).toBe('2')
  await page.locator('.ui-pagination').getByRole('button', { name: '下一页', exact: true }).click()
  await expect(page.locator('.rel-card')).toHaveCount(5)
  await expect
    .poll(
      async () =>
        (await page.locator('.rel-card .graph-node').allTextContents()).filter(
          (text) => text.trim() === '?',
        ).length,
    )
    .toBe(0)
  await expect(page.locator('.rel-card .graph-node')).toHaveCount(10)
  await page.screenshot({ path: resolve(evidence, 'relation-card-page-three.png'), fullPage: true })
  await page.locator('.ui-pagination select').selectOption('50')
  await expect(page.locator('.rel-card')).toHaveCount(45)
  await expect.poll(() => new URL(page.url()).searchParams.get('page')).not.toBe('3')
})

test('table viewport, sticky headings, keyboard behavior and display preferences', async ({
  page,
}, testInfo) => {
  await page.goto(`/system/users?q=ui_detail_${suffix}_`)
  await expect(page.locator('tr[data-row-key]')).toHaveCount(20)
  const measurements = []
  for (const viewport of [
    { width: 1366, height: 768 },
    { width: 1440, height: 900 },
    { width: 1920, height: 1080 },
  ]) {
    await page.setViewportSize(viewport)
    const table = page.locator('[data-slot="table-container"]').first()
    const pager = page.locator('.ui-pagination')
    await expect
      .poll(async () => (await pager.boundingBox())!.y + (await pager.boundingBox())!.height)
      .toBeLessThanOrEqual(viewport.height)
    await table.evaluate((element) => {
      element.scrollTop = 160
    })
    const bounds = await table.boundingBox()
    const head = await page.locator('thead th').first().boundingBox()
    expect(head!.y).toBeGreaterThanOrEqual(bounds!.y - 1)
    expect(head!.y).toBeLessThanOrEqual(bounds!.y + 2)
    expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false)
    expect(await page.locator('tr[data-row-key]').first().getAttribute('tabindex')).toBeNull()
    measurements.push({ viewport, table: bounds, head, pagination: await pager.boundingBox() })
    await page.screenshot({
      path: resolve(evidence, `users-${viewport.width}.png`),
      fullPage: true,
    })
  }
  await testInfo.attach('table-layout-measurements', {
    body: JSON.stringify(measurements, null, 2),
    contentType: 'application/json',
  })
  await page.locator('.ui-pagination select').selectOption('10')
  await expect(page.locator('tr[data-row-key]')).toHaveCount(10)
  await page.locator('.ui-pagination').getByRole('button', { name: '下一页', exact: true }).click()
  await expect.poll(() => new URL(page.url()).searchParams.get('page')).toBe('2')
  await page.locator('.ui-pagination select').selectOption('50')
  await expect(page.locator('tr[data-row-key]')).toHaveCount(28)
  await expect.poll(() => new URL(page.url()).searchParams.get('page')).not.toBe('2')
  await page.goto('/account/preferences')
  await page.getByLabel('默认每页条数').selectOption('10')
  await page.goto('/system/users')
  await expect(page.locator('.ui-pagination select')).toHaveValue('50')
  await page.goto('/system/users?page_size=20')
  await expect(page.locator('.ui-pagination select')).toHaveValue('20')
  await page.goto(`/ontology/entity-types?q=${entityName}`)
  await expect(page.locator(`tr[data-row-key="${entity.id}"]`)).toHaveAttribute('tabindex', '0')
  await page.locator(`tr[data-row-key="${entity.id}"]`).focus()
  await page.keyboard.press('Enter')
  await expect.poll(() => new URL(page.url()).searchParams.get('preview')).toBe(String(entity.id))
})

test('delete waits and retains failures; form Enter submits and labels can retry', async ({
  page,
}) => {
  await page.goto(`/ontology/entity-types?q=${entityName}`)
  const row = page.locator(`tr[data-row-key="${entity.id}"]`)
  await expect(row).toBeVisible()
  let release!: () => void
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route(`**/api/v1/entity-types/${entity.id}`, async (route) => {
    if (route.request().method() !== 'DELETE') return route.continue()
    await gate
    await route.fulfill({
      status: 503,
      contentType: 'application/json',
      body: JSON.stringify({ error: { code: 'KG.INTERNAL_ERROR', params: {} } }),
    })
  })
  await row.getByRole('button', { name: '删除', exact: true }).click()
  const dialog = page.getByRole('alertdialog')
  await dialog.getByRole('button', { name: '确认', exact: true }).click()
  await expect(dialog).toBeVisible()
  await expect(dialog.getByRole('button', { name: '确认', exact: true })).toBeDisabled()
  release()
  await expect(dialog.getByRole('button', { name: '确认', exact: true })).toBeEnabled()
  await expect(row).toBeVisible()
  await dialog.getByRole('button', { name: '取消', exact: true }).click()
  await page.unroute(`**/api/v1/entity-types/${entity.id}`)

  await page.goto('/ontology/ontologies')
  await page.getByRole('button', { name: '新建本体', exact: true }).first().click()
  const form = page.locator('#ontology-editor-form')
  await form.getByLabel(/^机读名/).fill(`UiKeyboard${suffix}`)
  await form.getByLabel(/^IRI/).fill(`urn:ui:keyboard:${suffix}`)
  await form.getByLabel(/^中文标签/).fill('键盘创建测试')
  await form.getByLabel(/^中文标签/).press('Enter')
  await expect(form).toBeHidden()
  await expect(page).toHaveURL(/\/ontology\/designer\?ontology=\d+/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('键盘创建测试')

  await page.route('**/api/v1/entity-types?*', (route) =>
    route.fulfill({
      status: 503,
      contentType: 'application/json',
      body: JSON.stringify({ error: { code: 'KG.INTERNAL_ERROR', params: {} } }),
    }),
  )
  await page.goto(`/ontology/relation-types/${relation.id}`)
  await expect(page.getByRole('heading', { level: 1 })).toContainText('交互测试关系')
  await expect(
    page
      .getByRole('alert')
      .filter({ has: page.getByRole('button', { name: '重试', exact: true }) }),
  ).toBeVisible()
  await page.unroute('**/api/v1/entity-types?*')
  await page.getByRole('alert').getByRole('button', { name: '重试', exact: true }).click()
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect(page.locator('main')).toContainText('交互测试实体')
})

test('English dark mode and both table densities keep the pager and search filters readable', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('/account/preferences')
  await page.locator('#theme-mode').selectOption('dark')
  await page.locator('#locale-mode').selectOption('en-US')
  await page.locator('#table-density').selectOption('comfortable')
  await page.goto('/system/users?page_size=20')
  await expect(page.locator('tr[data-row-key]')).toHaveCount(20)
  await expect(page.locator('.ui-pagination')).toContainText('Rows per page')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(page.locator('main')).toHaveAttribute('data-table-density', 'comfortable')
  const pager = page.locator('.ui-pagination')
  await expect
    .poll(async () => (await pager.boundingBox())!.y + (await pager.boundingBox())!.height)
    .toBeLessThanOrEqual(768)
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false)
  await page.screenshot({
    path: resolve(evidence, 'users-english-dark-comfortable.png'),
    fullPage: true,
  })
  await page.goto('/account/preferences')
  await page.locator('#table-density').selectOption('compact')
  await page.goto('/system/users?page_size=20')
  await expect(page.locator('main')).toHaveAttribute('data-table-density', 'compact')
  await expect(page.locator('.ui-pagination select')).toHaveValue('20')
  await page.screenshot({
    path: resolve(evidence, 'users-english-dark-compact.png'),
    fullPage: true,
  })
})
