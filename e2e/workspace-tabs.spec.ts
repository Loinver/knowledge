import {
  capture,
  expect,
  expectNoPageOverflow,
  responseData,
  test,
  uniqueName,
} from './ui-redesign-fixtures'

test('retained object drafts stay isolated, hide overlays and survive tab switching @workspace', async ({
  signedIn: page,
  identity,
  entityCatalog,
  evidence,
}, info) => {
  const prefix = uniqueName('Workspace')
  for (const suffix of ['Alpha', 'Beta'])
    await responseData(
      await identity.api.post('/api/v1/entity-types', {
        data: {
          name: prefix + suffix,
          namespace_id: entityCatalog.namespace.id,
          label_i18n: { 'zh-CN': suffix, 'en-US': suffix },
        },
      }),
    )
  await page.goto('/ontology/entity-types?q=' + prefix)
  const rows = page.getByRole('row')
  await rows
    .filter({ hasText: prefix + 'Alpha' })
    .getByRole('button', { name: '查看', exact: true })
    .click()
  await page.locator('.page-header').getByRole('button', { name: '编辑', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('textbox').nth(1).fill('Alpha unsaved')
  await page.goBack()
  await expect(dialog).toHaveCount(0)
  await expect(page.locator('.workspace-tabs')).toContainText('●')
  await rows
    .filter({ hasText: prefix + 'Beta' })
    .getByRole('button', { name: '查看', exact: true })
    .click()
  await expect(page.locator('.page-header')).toContainText('Beta')
  await page.locator('.workspace-tab-link').filter({ hasText: 'Alpha' }).click()
  await expect(dialog).toBeVisible()
  await expect(dialog.getByRole('textbox').nth(1)).toHaveValue('Alpha unsaved')
  await page.goBack()
  await expect(dialog).toHaveCount(0)
  const alpha = page.locator('.workspace-tab').filter({ hasText: 'Alpha' })
  page.once('dialog', (event) => event.dismiss())
  await alpha.getByRole('button', { name: /关闭/ }).click()
  await expect(alpha).toHaveCount(1)
  page.once('dialog', (event) => event.accept())
  await alpha.getByRole('button', { name: /关闭/ }).click()
  await expect(alpha).toHaveCount(0)
  await expect(page.locator('.page-header')).toContainText('Beta')
  await capture(
    page,
    info,
    evidence,
    'workspace-isolated-details',
    'Independent object tabs after guarded close',
  )
})

test('preferences apply density and theme and remain usable at desktop sizes @workspace', async ({
  signedIn: page,
  evidence,
}, info) => {
  await page.goto('/ontology/entity-types')
  await page.locator('#account-menu-trigger').click()
  await page.getByRole('menuitem', { name: '界面偏好', exact: true }).click()
  await expect(page).toHaveURL(/\/account\/preferences$/)
  for (const [width, height] of [
    [1366, 768],
    [1440, 900],
    [1920, 1080],
  ]) {
    await page.setViewportSize({ width, height })
    await expect(page.getByRole('switch', { name: '启用多标签工作区' })).toBeVisible()
    await expectNoPageOverflow(page)
    await capture(
      page,
      info,
      evidence,
      `workspace-preferences-${width}`,
      'Personal interface preferences',
    )
  }
  await page.getByLabel('表格密度', { exact: true }).selectOption('comfortable')
  await page.getByLabel('界面主题', { exact: true }).selectOption('dark')
  await page.getByLabel('界面语言', { exact: true }).selectOption('en-US')
  await page.setViewportSize({ width: 1366, height: 768 })
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await capture(
    page,
    info,
    evidence,
    'workspace-preferences-en-dark',
    'English labels and dark theme',
  )
  await page.getByRole('switch', { name: 'Enable workspace tabs' }).uncheck()
  await expect(page.locator('.workspace-tabs')).toHaveCount(0)
  await page.reload()
  await expect(page.getByRole('switch', { name: 'Enable workspace tabs' })).not.toBeChecked()
  await expect(page.getByLabel('Table density', { exact: true })).toHaveValue('comfortable')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await page.getByRole('switch', { name: 'Enable workspace tabs' }).check()
  await expect(page.locator('.workspace-tab')).toHaveCount(1)
})

test('disabling tabs confirms a hidden dirty form and cancellation preserves the draft @workspace', async ({
  signedIn: page,
  entityCatalog,
}) => {
  await page.goto('/ontology/entity-types?q=' + entityCatalog.draft.name)
  await page
    .getByRole('row')
    .filter({ hasText: entityCatalog.draft.name })
    .getByRole('button', { name: '查看', exact: true })
    .click()
  await page.locator('.page-header').getByRole('button', { name: '编辑', exact: true }).click()
  await page.getByRole('dialog').getByRole('textbox').nth(1).fill('Retained edit')
  await page.goBack()
  await page.locator('#account-menu-trigger').click()
  await page.getByRole('menuitem', { name: '界面偏好', exact: true }).click()
  page.once('dialog', (event) => event.dismiss())
  await page.getByRole('switch', { name: '启用多标签工作区' }).click()
  await expect(page.getByRole('switch', { name: '启用多标签工作区' })).toBeChecked()
  await expect(page.locator('.workspace-tabs')).toContainText('●')
  page.once('dialog', (event) => event.accept())
  await page.getByRole('switch', { name: '启用多标签工作区' }).click()
  await expect(page.locator('.workspace-tabs')).toHaveCount(0)
  await expect(page.getByRole('switch', { name: '启用多标签工作区' })).not.toBeChecked()
})

test('list position and page survive detail return with tabs enabled or disabled @workspace', async ({
  signedIn: page,
  identity,
  entityCatalog,
  evidence,
}, info) => {
  const prefix = uniqueName('ReturnList')
  for (let index = 0; index < 41; index++)
    await responseData(
      await identity.api.post('/api/v1/entity-types', {
        data: {
          name: prefix + String(index).padStart(2, '0'),
          namespace_id: entityCatalog.namespace.id,
          label_i18n: { 'zh-CN': `返回列表测试 ${index}` },
        },
      }),
    )
  await page.setViewportSize({ width: 1366, height: 768 })
  for (const enabled of [true, false]) {
    await page.evaluate(
      (value) => localStorage.setItem('kg-workspace-tabs', value ? '1' : '0'),
      enabled,
    )
    await page.goto(`/ontology/entity-types?q=${prefix}&page=2`)
    await expect(page.getByRole('row')).toHaveCount(21)
    const open = page.getByRole('row').nth(15).getByRole('button', { name: '查看', exact: true })
    await open.scrollIntoViewIfNeeded()
    const tableScroll = page.locator('.ui-data-table [data-slot="table-container"]').first()
    const top = await tableScroll.evaluate((node) => node.scrollTop)
    expect(top).toBeGreaterThan(50)
    await open.click()
    await page.getByRole('link', { name: '返回列表位置' }).click()
    await expect(page).toHaveURL(new RegExp(`q=${prefix}.*page=2`))
    await expect(page.getByRole('row')).toHaveCount(21)
    await expect.poll(() => tableScroll.evaluate((node) => node.scrollTop)).toBeGreaterThan(top - 5)
    await expectNoPageOverflow(page)
    await capture(
      page,
      info,
      evidence,
      `workspace-list-return-${enabled ? 'tabs' : 'single'}`,
      'Return to the same list filter, page and scroll position',
    )
  }
})

test('an in-flight save blocks tab refresh and failed saves keep the entered fields @workspace', async ({
  signedIn: page,
  entityCatalog,
  network,
}) => {
  await page.goto('/ontology/entity-types?q=' + entityCatalog.draft.name)
  await page
    .getByRole('row')
    .filter({ hasText: entityCatalog.draft.name })
    .getByRole('button', { name: '查看', exact: true })
    .click()
  await page.locator('.page-header').getByRole('button', { name: '编辑', exact: true }).click()
  const input = page.getByRole('dialog').getByRole('textbox').nth(1)
  await input.fill('Must survive failure')
  await network.failOnce({ path: `/entity-types/${entityCatalog.draft.id}`, method: 'PUT' })
  await page.getByRole('dialog').getByRole('button', { name: '保存', exact: true }).click()
  await expect(page.getByRole('dialog').getByRole('alert')).toBeVisible()
  await expect(input).toHaveValue('Must survive failure')
  const hold = await network.hold({
    path: `/entity-types/${entityCatalog.draft.id}`,
    method: 'PUT',
  })
  try {
    await page.getByRole('dialog').getByRole('button', { name: '保存', exact: true }).click()
    await expect.poll(hold.hits).toBe(1)
    await page.goBack()
    await expect(page).toHaveURL(new RegExp(`/entity-types/${entityCatalog.draft.id}`))
    await expect(input).toHaveValue('Must survive failure')
  } finally {
    hold.release()
  }
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.getByRole('link', { name: '返回列表位置' }).click()
  await expect(page.getByRole('row').filter({ hasText: entityCatalog.draft.name })).toContainText(
    'Must survive failure',
  )
})

test.describe('viewer workspace', () => {
  test.use({ role: 'VIEWER' })
  test('personal preferences are available without system administration privileges @workspace', async ({
    signedIn: page,
  }) => {
    await page.goto('/account/preferences')
    await expect(page.getByRole('switch', { name: '启用多标签工作区' })).toBeVisible()
    await expect(page.locator('.app-sider')).not.toContainText('用户管理')
  })
})

test('deleting a row blocks refresh and close until its write completes @workspace', async ({
  signedIn: page,
  identity,
  entityCatalog,
  network,
}) => {
  const name = uniqueName('BusyDelete')
  const entity = await responseData<{ id: number }>(
    await identity.api.post('/api/v1/entity-types', {
      data: { name, namespace_id: entityCatalog.namespace.id, label_i18n: { 'zh-CN': name } },
    }),
  )
  await page.goto('/ontology/entity-types?q=' + name)
  const hold = await network.hold({ path: `/entity-types/${entity.id}`, method: 'DELETE' })
  try {
    await page
      .getByRole('row')
      .filter({ hasText: name })
      .getByRole('button', { name: '删除', exact: true })
      .click()
    await page.getByRole('alertdialog').getByRole('button', { name: '确认', exact: true }).click()
    await expect.poll(hold.hits).toBe(1)
    await expect(page.locator('.workspace-tab-close')).toBeDisabled()
    await page.getByRole('button', { name: '工作页面操作', exact: true }).click()
    await page.getByRole('menuitem', { name: '刷新当前页面', exact: true }).click()
    await expect(page.getByRole('row').filter({ hasText: name })).toBeVisible()
    await expect(page.locator('.workspace-tab-close')).toBeDisabled()
  } finally {
    hold.release()
  }
  await expect(page.getByRole('row').filter({ hasText: name })).toHaveCount(0)
  await expect(page.locator('.workspace-tab-close')).toBeEnabled()
})

test('session invalidation removes active and retained protected pages without remounting @workspace', async ({
  signedIn: page,
  entityCatalog,
}) => {
  await page.goto('/ontology/entity-types?q=' + entityCatalog.draft.name)
  await page
    .getByRole('row')
    .filter({ hasText: entityCatalog.draft.name })
    .getByRole('button', { name: '查看', exact: true })
    .click()
  await page.locator('.page-header').getByRole('button', { name: '编辑', exact: true }).click()
  await page.getByRole('dialog').getByRole('textbox').nth(1).fill('Private unsaved label')
  let detailReads = 0
  page.on('request', (request) => {
    if (new URL(request.url()).pathname === `/api/v1/entity-types/${entityCatalog.draft.id}`)
      detailReads++
  })
  await page.evaluate(async () => {
    const { clearTokens } = await import('/src/api/tokens.ts')
    clearTokens()
  })
  await expect(page.locator('.asset-detail-page')).toHaveCount(0)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.locator('.workspace-tab')).toHaveCount(0)
  expect(detailReads).toBe(0)
})
