import { capture, expect, expectNoPageOverflow, test } from './ui-redesign-fixtures'

test('object workbench navigation stays usable in expanded, canvas and narrow modes @workbench @real-api', async ({
  signedIn: page,
  evidence,
}, info) => {
  for (const width of [1024, 1279, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: width === 1920 ? 1080 : 900 })
    await page.goto('/ontology/entity-types')
    const sider = page.locator('.app-sider')
    await expect(sider.locator('.rail-item')).toHaveCount(9)
    const local = sider.getByRole('navigation', { name: '模块内导航', exact: true })
    await expect(local.getByRole('link', { name: '实体类型库', exact: true })).toHaveAttribute(
      'aria-current',
      'page',
    )
    const [sidebar, main] = await Promise.all([
      sider.boundingBox(),
      page.locator('#main-content').boundingBox(),
    ])
    expect(sidebar!.width).toBe(width < 1280 ? 216 : 240)
    expect(main!.x).toBeGreaterThanOrEqual(sidebar!.width)
    expect(
      await page.locator('.workspace-viewport').evaluate((element) => {
        const style = getComputedStyle(element)
        return [style.paddingBlockStart, style.paddingInlineStart]
      }),
    ).toEqual(['20px', width < 1280 ? '20px' : '24px'])
    await expect(page.locator('.admin-main > .module-navigation')).toHaveCount(0)
    await expectNoPageOverflow(page)
    await capture(
      page,
      info,
      evidence,
      `workbench-shell-${width}`,
      'vertical module and local navigation',
    )
  }
  await page.goto('/ontology/designer')
  await expect(page.locator('.admin-layout')).not.toHaveClass(/is-collapsed/)
  await page.locator('.sider-toggle').click()
  await expect(page.locator('.admin-layout')).toHaveClass(/is-collapsed/)
  expect((await page.locator('.app-sider').boundingBox())!.width).toBe(72)
  await page.locator('.app-sider').getByRole('button', { name: '映射与抽取', exact: true }).click()
  const popover = page.locator('.ui-popup')
  await expect(popover.getByRole('link', { name: '映射工作台', exact: true })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(popover).toHaveCount(0)
  await page.locator('#nav-toggle').focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('.admin-layout')).not.toHaveClass(/is-collapsed/)
  await expect(page.locator('.sider-toggle')).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(page.locator('.app-header .workspace-label')).toBeFocused()
  await page.goto('/ontology/entity-types')
  await page.getByRole('button', { name: '切换语言', exact: true }).click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en-US')
  await page.getByRole('button', { name: 'Switch to dark theme', exact: true }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expectNoPageOverflow(page)
  await capture(page, info, evidence, 'workbench-shell-dark-en', 'English dark theme')
  await page.setViewportSize({ width: 375, height: 812 })
  await page.locator('#nav-toggle').click()
  const sider = page.locator('.app-sider')
  await expect(sider).not.toHaveClass(/is-collapsed/)
  for (let index = 0; index < 15; index++) {
    await page.keyboard.press('Tab')
    expect(await sider.evaluate((node) => node.contains(document.activeElement))).toBe(true)
  }
  await page.keyboard.press('Escape')
  await expect(page.locator('#nav-toggle')).toBeFocused()
  await expectNoPageOverflow(page)
})
