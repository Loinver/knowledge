import type { Locator, Page } from '@playwright/test'

import { expect, expectNoPageOverflow, test } from './ui-redesign-fixtures'

async function surface(page: Page, token: string) {
  return page.evaluate((name) => {
    const probe = document.createElement('span')
    probe.style.backgroundColor = `var(${name})`
    document.body.append(probe)
    const color = getComputedStyle(probe).backgroundColor
    probe.remove()
    return color
  }, token)
}

async function expectRowSurface(row: Locator, color: string) {
  const colors = await row
    .locator('td')
    .evaluateAll((cells) => cells.map((cell) => getComputedStyle(cell).backgroundColor))
  expect(colors.length).toBeGreaterThan(1)
  expect(new Set(colors)).toEqual(new Set([color]))
}

async function expectInternalScroll(page: Page) {
  await expectNoPageOverflow(page)
  const excess = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)
  expect(excess, 'The empty notification viewport must not add an outer scrollbar').toBe(0)
}

test('fixed table cells follow normal, hovered and selected rows in both themes', async ({
  signedIn: page,
  entityCatalog,
}) => {
  for (const theme of ['light', 'dark']) {
    await page.evaluate((value) => localStorage.setItem('kg-theme-mode', value), theme)
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/ontology/entity-types')
    const row = page.locator(`tr[data-row-key="${entityCatalog.draft.id}"]`)
    await expect(row).toBeVisible()
    await page.mouse.move(0, 0)
    const normal = await surface(page, '--surface-panel')
    const hover = await surface(page, '--surface-hover')
    const selected = await surface(page, '--surface-selected')
    await expectRowSurface(row, normal)
    expect(await page.locator('table').evaluate((el) => getComputedStyle(el).borderSpacing)).toBe(
      '0px',
    )
    await row.locator('td').first().hover()
    await expectRowSurface(row, hover)
    await row.locator('.name-link').click()
    await expect(row).toHaveAttribute('data-state', 'selected')
    await expectRowSurface(row, selected)
    await row.locator('td').last().hover()
    await expectRowSurface(row, selected)
    await page.mouse.move(0, 0)
    await expectRowSurface(row, selected)

    const action = row.getByRole('button', { name: '查看', exact: true })
    const foreground = await surface(page, '--foreground-primary')
    expect(await action.evaluate((el) => getComputedStyle(el).color)).toBe(foreground)
    const remove = row.getByRole('button', { name: '删除', exact: true })
    expect(await remove.evaluate((el) => getComputedStyle(el).color)).toBe(
      await surface(page, '--status-violation'),
    )
    await expectInternalScroll(page)

    await page.setViewportSize({ width: 1280, height: 800 })
    const scroll = page.locator('[data-slot="table-container"]')
    await scroll.evaluate((el) => (el.scrollLeft = el.scrollWidth))
    await expect(action).toBeInViewport()
    await expectRowSurface(row, selected)
    await expectInternalScroll(page)

    await page.setViewportSize({ width: 390, height: 844 })
    const inspector = page.getByRole('dialog', { name: '详情面板' })
    await expect(inspector).toBeVisible()
    await inspector.getByRole('button', { name: '关闭', exact: true }).click()
    await expect(inspector).toHaveCount(0)
    await scroll.evaluate((el) => (el.scrollLeft = el.scrollWidth))
    await expect(action).toBeInViewport()
    await page.mouse.move(0, 0)
    await expectRowSurface(row, normal)
    await expectInternalScroll(page)

    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/ontology/namespaces')
    const namespace = page.locator(`tr[data-row-key="${entityCatalog.namespace.id}"]`)
    await expect(namespace).toBeVisible()
    await expectRowSurface(namespace, normal)
    await namespace.locator('td').first().hover()
    await expectRowSurface(namespace, hover)
  }
})

test('view switches align with search controls and retain their pressed state', async ({
  signedIn: page,
  entityCatalog,
}) => {
  await page.goto('/ontology/entity-types')
  await expect(page.locator(`tr[data-row-key="${entityCatalog.draft.id}"]`)).toBeVisible()
  const group = page.getByRole('group', { name: '视图模式', exact: true })
  const table = group.getByRole('button', { name: '表格', exact: true })
  const cards = group.getByRole('button', { name: '卡片', exact: true })
  await expect(table).toHaveAttribute('aria-pressed', 'true')
  const inputBounds = (await page.getByRole('searchbox').boundingBox())!
  const switchBounds = (await group.boundingBox())!
  expect(Math.abs(inputBounds.height - switchBounds.height)).toBeLessThanOrEqual(1)
  expect(Math.abs(inputBounds.y - switchBounds.y)).toBeLessThanOrEqual(1)
  await cards.focus()
  await page.keyboard.press('Enter')
  await expect(cards).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.type-card').first()).toBeVisible()
  await table.click()
  await expect(table).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('table')).toBeVisible()
  await page.goto('/ontology/relation-types')
  await expect(table).toHaveAttribute('aria-pressed', 'true')
  await cards.click()
  await expect(cards).toHaveAttribute('aria-pressed', 'true')
})

test('notifications overlay the viewport and remain keyboard accessible', async ({
  signedIn: page,
}) => {
  await page.goto('/account/profile')
  await expectInternalScroll(page)
  const viewport = page.locator('.ui-toast-viewport')
  await expect(viewport).toHaveCSS('position', 'fixed')
  await expect(viewport).toHaveCSS('margin', '0px')
  await page.getByLabel('展示名称', { exact: false }).fill('界面细节回归')
  await page.getByRole('button', { name: '保存', exact: true }).click()
  const toast = page.locator('.ui-toast')
  await expect(toast).toBeVisible()
  await expect(toast).toBeInViewport()
  await expectInternalScroll(page)
  await page.keyboard.press('F8')
  expect(await viewport.evaluate((el) => el.contains(document.activeElement))).toBe(true)
  await toast.getByRole('button', { name: '关闭', exact: true }).click()
  await expect(toast).toHaveCount(0)
  await expectInternalScroll(page)
})
