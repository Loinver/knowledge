import type { Page } from '@playwright/test'

import {
  expect,
  loginThroughUI,
  responseData,
  settleApi,
  test,
  uniqueName,
} from './ui-redesign-fixtures'

test('F05 validation rejects a newer remote draft, then accepts the refreshed and frozen contexts', async ({
  signedIn: page,
  identity,
  routeCatalog: c,
  evidence,
}) => {
  type Ontology = { id: number; current_revision: number; edit_revision: number }
  const name = uniqueName('ValidationOwner')
  const onto = await responseData<Ontology>(
    await identity.api.post('/api/v1/ontologies', {
      data: {
        name,
        iri: `https://example.org/${name}`,
        label_i18n: { 'zh-CN': name },
        ref_resource_ids: [c.published.id],
      },
    }),
  )
  await page.goto(`/ontology/designer?ontology=${onto.id}`)
  await expect(page.locator('h1')).toHaveText(name)
  await settleApi(page, evidence)
  const changed = await responseData<Ontology>(
    await identity.api.put(`/api/v1/ontologies/${onto.id}`, {
      data: {
        if_match: onto.current_revision,
        if_edit_match: onto.edit_revision,
        label_i18n: { 'zh-CN': `${name} Updated` },
      },
    }),
  )
  await page.getByRole('button', { name: '校验', exact: true }).click()
  await expect(
    page.getByRole('alert').filter({ hasText: '校验报告与当前对象或版本不一致' }),
  ).toBeVisible()
  await expect(page.locator('.validation-summary')).toHaveCount(0)
  await page.reload()
  await expect(page.locator('h1')).toHaveText(`${name} Updated`)
  await page.getByRole('button', { name: '校验', exact: true }).click()
  await expect(page.locator('.validation-summary')).toBeVisible()
  await expect(
    page.getByRole('alert').filter({ hasText: '校验报告与当前对象或版本不一致' }),
  ).toHaveCount(0)
  const published = await responseData<{ revision: number }>(
    await identity.api.post(`/api/v1/ontologies/${onto.id}/publish`, {
      data: { if_match: changed.current_revision, if_edit_match: changed.edit_revision },
    }),
  )
  await page.goto(`/ontology/designer?ontology=${onto.id}&revision=${published.revision}`)
  await page.getByRole('button', { name: '校验', exact: true }).click()
  await expect(page.locator('.validation-summary')).toBeVisible()
  await settleApi(page, evidence)
})

async function navigate(page: Page, path: string) {
  await page.evaluate(async (target) => {
    const { router } = await import('/src/router/index.ts')
    await router.push(target)
  }, path)
}

test('F04 an empty domain reports the missing prerequisite and can publish after adding a published member', async ({
  signedIn: page,
  identity,
  entityCatalog,
  evidence,
}) => {
  const name = uniqueName('PublishReady')
  const domain = await responseData<{ id: number }>(
    await identity.api.post('/api/v1/domains', {
      data: { name, iri: `https://example.org/${name}`, label_i18n: { 'zh-CN': name } },
    }),
  )
  await page.goto('/ontology/domains')
  await page.getByRole('treeitem', { name: `${name} 草稿`, exact: true }).click()
  await page.getByRole('button', { name: '发布检查', exact: true }).click()
  await expect(page.locator('.check-verdict.bad')).toBeVisible()
  await expect(page.locator('.issue-list')).toContainText('业务域没有成员')
  await responseData(
    await identity.api.post(`/api/v1/domains/${domain.id}/members`, {
      data: { resource_id: entityCatalog.published.id, as_ref: false },
    }),
  )
  await page.reload()
  await page.getByRole('treeitem', { name: `${name} 草稿`, exact: true }).click()
  await page.getByRole('button', { name: '发布检查', exact: true }).click()
  await expect(page.locator('.check-verdict.ok')).toBeVisible()
  await page.getByRole('button', { name: '发布', exact: true }).click()
  await expect(page.getByRole('treeitem', { name: `${name} 已发布`, exact: true })).toBeVisible()
  await settleApi(page, evidence)
})

for (const editor of ['basic', 'property', 'rename'] as const) {
  test(`F07 ${editor} draft survives declined ID navigation and browser back/forward in single-page mode`, async ({
    signedIn: page,
    identity,
    entityCatalog: c,
    evidence,
  }) => {
    // Retained workspace pages preserve drafts on navigation; this suite tests destructive navigation.
    await page.evaluate(() => localStorage.setItem('kg-workspace-tabs', '0'))
    const entities = []
    for (let index = 0; index < 2; index++) {
      const name = uniqueName('GuardEntity')
      entities.push(
        await responseData<{ id: number; name: string }>(
          await identity.api.post('/api/v1/entity-types', {
            data: { name, namespace_id: c.namespace.id, label_i18n: { 'zh-CN': name } },
          }),
        ),
      )
    }
    const paths = entities.map((entity) => `/ontology/entity-types/${entity.id}`)
    let accept = false
    let dialogs = 0
    page.on('dialog', async (dialog) => {
      dialogs++
      if (accept) await dialog.accept()
      else await dialog.dismiss()
    })
    const open = async () => {
      if (editor === 'basic')
        await page
          .locator('.page-header')
          .getByRole('button', { name: '编辑', exact: true })
          .click()
      if (editor === 'property') {
        await page.getByRole('tab', { name: '数据属性', exact: true }).click()
        await page.getByRole('button', { name: '添加属性', exact: true }).click()
      }
      if (editor === 'rename') await page.getByRole('button', { name: '改名', exact: true }).click()
      const input =
        editor === 'rename'
          ? page.getByPlaceholder('新的 PascalCase 机读名')
          : page.getByRole('dialog').getByLabel(/^中文标签/)
      await input.fill('UnsavedClosureDraft')
      return input
    }
    await page.goto(paths[0])
    await settleApi(page, evidence)
    let input = await open()
    await navigate(page, paths[1])
    await expect(page).toHaveURL(new RegExp(paths[0] + '$'))
    await expect(input).toHaveValue('UnsavedClosureDraft')
    expect(dialogs).toBe(1)
    accept = true
    await navigate(page, paths[1])
    await expect(page).toHaveURL(new RegExp(paths[1] + '$'))
    await settleApi(page, evidence)
    input = await open()
    accept = false
    await page.evaluate(() => history.back())
    await expect.poll(() => dialogs).toBe(3)
    await expect(page).toHaveURL(new RegExp(paths[1] + '$'))
    await expect(input).toHaveValue('UnsavedClosureDraft')
    accept = true
    await page.evaluate(() => history.back())
    await expect(page).toHaveURL(new RegExp(paths[0] + '$'))
    await settleApi(page, evidence)
    input = await open()
    accept = false
    await page.evaluate(() => history.forward())
    await expect.poll(() => dialogs).toBe(5)
    await expect(page).toHaveURL(new RegExp(paths[0] + '$'))
    await expect(input).toHaveValue('UnsavedClosureDraft')
    accept = true
    await page.evaluate(() => history.forward())
    await expect(page).toHaveURL(new RegExp(paths[1] + '$'))
    await settleApi(page, evidence)
    await expect(page.getByRole('dialog')).toHaveCount(0)
  })
}

test('F08 entity attribute evidence opens the exact frozen source chain', async ({
  signedIn: page,
  routeCatalog: c,
  evidence,
}) => {
  await page.goto(`/graph/entities/${encodeURIComponent(c.entityIri)}?graph=${c.graphId}`)
  await settleApi(page, evidence)
  await page.getByRole('tab', { name: '证据追溯', exact: true }).click()
  const row = page.getByRole('row', { name: /_entity_attrs/ }).first()
  await expect(row).toBeVisible()
  await row.getByRole('button', { name: '查看链', exact: true }).click()
  await expect(page).toHaveURL(/\/graph\/evidence\?/)
  await settleApi(page, evidence)
  const query = new URL(page.url()).searchParams
  expect(query.get('iri')).toBe(c.entityIri)
  expect(query.get('graph')).toBe(String(c.graphId))
  expect(query.get('predicate')).toBeNull()
  expect(Number(query.get('evidence'))).toBeGreaterThan(0)
  await expect(page.locator('.chain-list')).toContainText('_entity_attrs')
  await expect(page.locator('.chain-list')).toContainText('enterprise')
  await expect(page.locator('.chain-card a[href*="mapping="]')).toHaveAttribute(
    'href',
    `/extraction?mapping=${c.mappingId}`,
  )
  await expect(page.locator('.chain-card a[href*="revision="]')).toHaveAttribute(
    'href',
    new RegExp(`ontology=${c.ontology.id}&revision=1`),
  )
  await page.reload()
  await expect(page.locator('.chain-list')).toContainText('_entity_attrs')
})

test('F09 password change installs a renewable current pair and revokes another device', async ({
  page,
  identity,
  evidence,
}) => {
  const account = uniqueName('password_')
  const password = 'Closure-Old-Password-1!'
  await responseData(
    await identity.api.post('/api/v1/users', {
      data: {
        username: account,
        email: `${account}@example.org`,
        password,
        role: 'EDITOR',
      },
    }),
  )
  const other = await responseData<{ access_token: string; refresh_token: string }>(
    await page.request.post('/api/v1/auth/login', { data: { account, password } }),
  )
  await loginThroughUI(page, { account, password })
  await settleApi(page, evidence)
  await page.goto('/account/security')
  await page.getByLabel(/^当前密码/).fill(password)
  await page.getByLabel(/^新密码/).fill('Closure-New-Password-2!')
  await page.getByLabel(/^确认密码/).fill('Closure-New-Password-2!')
  await page.getByRole('button', { name: '修改密码', exact: true }).click()
  await expect(page.getByLabel(/^当前密码/)).toHaveValue('')
  const renewed = await page.evaluate(async () => {
    const { authApi } = await import('/src/api/auth.ts')
    const { http } = await import('/src/api/client.ts')
    const { getTokenPair, storeTokens } = await import('/src/api/tokens.ts')
    const before = getTokenPair()
    const response = await http.post('/auth/refresh', { refresh_token: before?.refresh_token })
    storeTokens(response.data)
    return {
      rotated: response.data.refresh_token !== before?.refresh_token,
      user: (await authApi.me()).username,
    }
  })
  expect(renewed).toEqual({ rotated: true, user: account })
  expect(
    (
      await page.request.get('/api/v1/auth/me', {
        headers: { Authorization: `Bearer ${other.access_token}` },
      })
    ).status(),
  ).toBe(401)
  expect(
    (
      await page.request.post('/api/v1/auth/refresh', {
        data: { refresh_token: other.refresh_token },
      })
    ).status(),
  ).toBe(401)
  await settleApi(page, evidence)
})

test('F12 dashboard draft entries filter ontology and domain destinations, including refresh and history', async ({
  signedIn: page,
  identity,
  routeCatalog: c,
  evidence,
}) => {
  const draft = uniqueName('DashboardDraft')
  await responseData(
    await identity.api.post('/api/v1/ontologies', {
      data: { name: draft, iri: `https://example.org/${draft}`, label_i18n: { 'zh-CN': draft } },
    }),
  )
  const domain = uniqueName('DraftDomain')
  await responseData(
    await identity.api.post('/api/v1/domains', {
      data: {
        name: domain,
        iri: `https://example.org/${domain}`,
        parent_id: c.domain.id,
        label_i18n: { 'zh-CN': domain },
      },
    }),
  )
  await page.goto('/')
  await settleApi(page, evidence)
  await page.locator('.draft-links a[href="/ontology/ontologies?status=DRAFT"]').click()
  await expect(page.locator('tr').filter({ hasText: c.ontology.name })).toHaveCount(0)
  await expect(page.locator('tr').filter({ hasText: draft })).toBeVisible()
  await expect(page.locator('.ledger-readouts button[aria-pressed="true"]')).toHaveCount(1)
  await settleApi(page, evidence)
  await page.reload()
  await expect(page.locator('tr').filter({ hasText: draft })).toBeVisible()
  await settleApi(page, evidence)
  await page.goBack()
  await expect(page).toHaveURL(/\/$/)
  await settleApi(page, evidence)
  await page.goForward()
  await expect(page.locator('tr').filter({ hasText: draft })).toBeVisible()
  await expect(page.locator('tr').filter({ hasText: c.ontology.name })).toHaveCount(0)
  await settleApi(page, evidence)
  await page.goto('/')
  await settleApi(page, evidence)
  await page.locator('.draft-links a[href="/ontology/domains?status=DRAFT"]').click()
  await expect(page.getByRole('treeitem', { name: `${domain} 草稿`, exact: true })).toBeVisible()
  await settleApi(page, evidence)
  await page.reload()
  await expect(page.getByRole('treeitem', { name: `${domain} 草稿`, exact: true })).toBeVisible()
  await expect(page.getByRole('combobox', { name: '状态', exact: true })).toHaveValue('草稿')
  await settleApi(page, evidence)
})
