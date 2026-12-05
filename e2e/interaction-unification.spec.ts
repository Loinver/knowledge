import type { Page } from '@playwright/test'

import { expect, expectNoPageOverflow, test } from './ui-redesign-fixtures'

async function revealAssetRow(page: Page, id: number) {
  const table = page.locator('.asset-catalog .ui-data-table')
  await expect(table).toHaveAttribute('aria-busy', 'false')
  const row = table.locator(`tr[data-row-key="${id}"]`)
  const pagination = table.getByRole('navigation')
  const next = pagination.getByRole('button', { name: '下一页', exact: true })
  // Other real-API fixtures can push these assets beyond the first local page.
  while ((await row.count()) === 0 && (await next.isEnabled())) {
    const label = await pagination.getAttribute('aria-label')
    await next.click()
    await expect(pagination).not.toHaveAttribute('aria-label', label!)
  }
  await expect(row).toBeVisible()
  return row
}

test('asset list controls have a shared inset, controlled views and responsive tool groups', async ({
  signedIn: page,
  entityCatalog,
}) => {
  await page.goto('/ontology/entity-types')
  const panel = page.locator('.list-panel').first()
  const draft = await revealAssetRow(page, entityCatalog.draft.id)
  await draft.locator('.name-link').click()
  await expect(page.locator('.asset-inspector')).toBeVisible()
  const initialSummary = await panel.locator('.list-panel-summary').innerText()
  const switcher = page.getByRole('group', { name: '视图模式', exact: true })
  for (const width of [1440, 1280, 768, 390]) {
    await page.setViewportSize({ width, height: 960 })
    if (width < 1024) {
      const close = page.getByRole('dialog').getByRole('button', { name: '关闭', exact: true })
      if (await close.isVisible()) await close.click()
    }
    await expectNoPageOverflow(page)
    const bounds = (await panel.boundingBox())!
    const input = (await panel.getByRole('searchbox').boundingBox())!
    const tools = (await switcher.boundingBox())!
    expect(input.x - bounds.x).toBeGreaterThanOrEqual(15)
    expect(bounds.x + bounds.width - tools.x - tools.width).toBeGreaterThanOrEqual(15)
    const firstColumn = await panel
      .locator('th')
      .first()
      .evaluate((cell) => ({
        left: cell.getBoundingClientRect().left,
        padding: parseFloat(getComputedStyle(cell).paddingInlineStart),
      }))
    expect(Math.abs(firstColumn.left + firstColumn.padding - input.x)).toBeLessThanOrEqual(1)
    const summary = (await panel.locator('[data-testid="pagination-total"]').boundingBox())!
    expect(Math.abs(summary.x - input.x)).toBeLessThanOrEqual(1)
    await expect(switcher.getByRole('button', { name: '表格', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  }
  await page.setViewportSize({ width: 1440, height: 960 })
  await panel.getByRole('searchbox').fill(entityCatalog.published.name)
  await panel.getByRole('searchbox').press('Enter')
  await expect(page.locator(`tr[data-row-key="${entityCatalog.published.id}"]`)).toBeVisible()
  await expect(draft).toHaveCount(0)
  const card = switcher.getByRole('button', { name: '卡片', exact: true })
  await card.focus()
  await page.keyboard.press('Space')
  await expect(card).toHaveAttribute('aria-pressed', 'true')
  await expect(panel.getByRole('searchbox')).toHaveValue(entityCatalog.published.name)
  await expect(page.locator('.type-card')).toHaveCount(1)
  await panel.getByRole('button', { name: '清除筛选', exact: true }).click()
  await expect(panel.getByRole('searchbox')).toHaveValue('')
  await expect(panel.locator('.list-panel-summary')).toHaveText(initialSummary)
  const pagination = panel.getByRole('navigation')
  const next = pagination.getByRole('button', { name: '下一页', exact: true })
  // Clearing the filter returns to page one; real fixtures may be on later pages.
  const remaining = new Set([entityCatalog.draft.name, entityCatalog.published.name])
  while (remaining.size) {
    await expect(panel.locator('.ui-spinner-wrap')).toHaveAttribute('aria-busy', 'false')
    for (const name of remaining) {
      const asset = panel.locator('.type-card').filter({ hasText: name })
      if ((await asset.count()) > 0) {
        await expect(asset).toBeVisible()
        remaining.delete(name)
      }
    }
    if (remaining.size === 0 || !(await next.isEnabled())) break
    const label = await pagination.getAttribute('aria-label')
    await next.click()
    await expect(pagination).not.toHaveAttribute('aria-label', label!)
  }
  expect([...remaining], 'Both fixture assets must be visible across the card pages').toEqual([])
})

test('inspector close returns focus to the most recently selected asset', async ({
  signedIn: page,
  entityCatalog,
}) => {
  await page.goto('/ontology/entity-types')
  const draft = (await revealAssetRow(page, entityCatalog.draft.id)).locator('.name-link')
  await draft.focus()
  await draft.press('Enter')
  await expect(page.locator('.asset-inspector')).toBeVisible()
  const published = (await revealAssetRow(page, entityCatalog.published.id)).locator('.name-link')
  await published.focus()
  await published.press('Enter')
  await expect(page.locator('.asset-inspector h2')).toHaveText(
    entityCatalog.published.label_i18n['zh-CN'],
  )
  await page.locator('.asset-inspector').getByRole('button', { name: '关闭', exact: true }).click()
  await expect(page.locator('.asset-inspector')).toHaveCount(0)
  await expect(published).toBeFocused()
})

test('relation cards expose detail failures and retry without fabricating endpoint values', async ({
  signedIn: page,
  routeCatalog,
  network,
}) => {
  await network.failOnce({ path: `/relations/${routeCatalog.relation.id}` })
  await page.goto(`/ontology/relation-types?q=${routeCatalog.relation.name}&view=card`)
  const card = page.locator('.rel-card').filter({ hasText: routeCatalog.relation.name })
  await expect(card.getByRole('alert')).toBeVisible()
  await expect(card.locator('.rel-graph')).toHaveCount(0)
  await card.getByRole('button', { name: '重试', exact: true }).click()
  await expect(card.getByRole('alert')).toHaveCount(0)
  await expect(card.locator('.rel-graph')).toBeVisible()
})

test('catalog column selection paints cells consistently in both themes', async ({
  signedIn: page,
  routeCatalog,
}) => {
  for (const theme of ['light', 'dark']) {
    await page.evaluate((value) => localStorage.setItem('kg-theme-mode', value), theme)
    await page.goto(`/datasources/catalog?datasourceId=${routeCatalog.datasourceId}`)
    await page
      .locator('.catalog-tree .table-row')
      .filter({ has: page.getByText('enterprise', { exact: true }) })
      .click()
    const fields = page.locator('.table-card tbody tr')
    const first = fields.nth(0)
    const second = fields.nth(1)
    await first.locator('.column-link').click()
    await expect(first).toHaveAttribute('data-state', 'selected')
    await second.locator('.column-link').click()
    await page.mouse.move(0, 0)
    await expect(first).not.toHaveAttribute('data-state', 'selected')
    await expect(second).toHaveAttribute('data-state', 'selected')
    const palette = await page.evaluate(() => {
      const probe = document.createElement('span')
      document.body.append(probe)
      const colors = ['--surface-panel', '--surface-selected'].map((token) => {
        probe.style.backgroundColor = `var(${token})`
        return getComputedStyle(probe).backgroundColor
      })
      probe.remove()
      return colors
    })
    for (const [index, row] of [first, second].entries()) {
      await expect
        .poll(() =>
          row
            .locator('td')
            .evaluateAll((cells) => [
              ...new Set(cells.map((cell) => getComputedStyle(cell).backgroundColor)),
            ]),
        )
        .toEqual([palette[index]])
    }
    await expect(second.locator('.column-link')).toHaveAttribute('aria-pressed', 'true')
    await expectNoPageOverflow(page)
  }
})
