import { randomUUID } from 'node:crypto'
import { copyFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

import { expect, test, type Page } from '@playwright/test'

import { ensureAdmin, loginAsAdmin } from './admin'
import { responseData } from './ui-redesign-fixtures'

const browserPath = '/api/v1/auth/browser/'
const cookieName = '__Host-kg-refresh'

test('legacy rollback clears an outstanding browser cookie and enables JSON sign-in', async ({
  page,
  context,
  baseURL,
}) => {
  const username = 'rollback_' + randomUUID().slice(0, 8)
  const password = randomUUID()
  const active = await page.request.post(browserPath + 'register', {
    headers: { Origin: baseURL!, 'X-KG-CSRF': '1' },
    data: { username, email: username + '@example.org', password },
  })
  expect(active.status()).toBe(201)
  expect((await context.cookies()).some((c) => c.name === cookieName)).toBe(true)
  // This fixture represents the marker left in a tab before the frontend was rolled back.
  await page.goto('/login')
  await page.evaluate(() => {
    localStorage.setItem('kg-browser-session-generation', 'previous')
    localStorage.setItem(
      'kg-browser-session-state:previous',
      JSON.stringify({
        state: 'blocked',
        revision: 'previous',
      }),
    )
  })
  await page.reload()
  const cleanup = page.getByRole('button', { name: '清理浏览器会话' })
  const signIn = page.getByRole('button', { name: '登录', exact: true })
  await expect(signIn).toBeDisabled()
  await context.setOffline(true)
  await cleanup.click()
  await expect(cleanup).toBeEnabled()
  await expect(signIn).toBeDisabled()
  await context.setOffline(false)
  await cleanup.click()
  await expect(signIn).toBeEnabled()
  expect((await context.cookies()).some((c) => c.name === cookieName)).toBe(false)
  await page.getByPlaceholder('用户名或邮箱', { exact: true }).fill(username)
  await page.getByPlaceholder('请输入密码', { exact: true }).fill(password)
  const login = page.waitForResponse((r) => r.url().endsWith('/api/v1/auth/login'))
  await signIn.click()
  expect((await login).ok()).toBe(true)
  await expect(page).toHaveURL(/\/$/)
})

async function assertPrivateStorage(page: Page, secrets: string[]) {
  const clean = await page.evaluate(
    ({ secrets, cookieName }) => {
      const stored = JSON.stringify([Object.entries(localStorage), Object.entries(sessionStorage)])
      return (
        !document.cookie.includes(cookieName) &&
        !/kg-token-pair:|kg-invalid-access:|kg-access-token|kg-refresh-token/.test(stored) &&
        secrets.every((secret) => !stored.includes(secret))
      )
    },
    { secrets, cookieName },
  )
  expect(clean).toBe(true)
}

test('test_mapping_save_does_not_block_cross_tab_session_invalidation', async ({
  page,
  context,
}) => {
  await ensureAdmin(page)
  const login = page.waitForResponse((response) => response.url().endsWith(browserPath + 'login'))
  await loginAsAdmin(page)
  const { access_token } = await responseData<{ access_token: string }>(await login)
  const headers = { Authorization: `Bearer ${access_token}` }
  async function post<T>(path: string, data?: unknown): Promise<T> {
    return responseData<T>(await page.request.post('/api/v1' + path, { headers, data }))
  }
  const suffix = randomUUID().replaceAll('-', '').slice(0, 12)
  const namespace = await post<{ id: number }>('/namespaces', {
    prefix: 'session' + suffix,
    iri: `https://example.org/session-${suffix}/`,
    protected: false,
  })
  const entity = await post<{ id: number; name: string }>('/entity-types', {
    namespace_id: namespace.id,
    name: 'SessionEntity' + suffix,
    label_i18n: { 'zh-CN': '会话回归实体', 'en-US': 'Session regression entity' },
    data_props: [{ name: 'name', datatype: 'string', nullable: false }],
  })
  await post(`/entity-types/${entity.id}/publish`)
  const ontology = await post<{ id: number }>('/ontologies', {
    name: 'SessionOntology' + suffix,
    iri: `https://example.org/session-ontology-${suffix}/`,
    label_i18n: { 'zh-CN': '会话回归本体', 'en-US': 'Session regression ontology' },
    ref_resource_ids: [entity.id],
  })
  await post(`/ontologies/${ontology.id}/publish`)
  const sourcePath = join(process.env.KG_E2E_TEMP_DIR!, `session-source-${suffix}.sqlite`)
  copyFileSync(resolve('samples/enterprise_demo.sqlite'), sourcePath)
  const source = await post<{ id: number }>('/datasources', {
    name: 'SessionSource' + suffix,
    kind: 'sqlite',
    params: { database: sourcePath },
  })
  await post(`/datasources/${source.id}/metadata/capture`)
  const mapping = await post<{ id: number; name: string }>('/mappings', {
    name: 'SessionMapping' + suffix,
    ontology_id: ontology.id,
    draft: {
      entity_maps: [
        {
          entity_type: entity.name,
          schema: 'main',
          table: 'enterprise',
          key_fields: ['id'],
          field_maps: [{ target_attr: 'name', source_field: 'name', null_policy: 'REQUIRED' }],
        },
      ],
      rel_maps: [],
    },
  })
  const other = await context.newPage()
  await other.goto('/account/profile')
  await expect(other.locator('#account-menu-trigger')).toBeVisible()
  const target = `/extraction?mapping=${mapping.id}&datasource=${source.id}&step=3`
  await page.goto(target)
  await expect(page.getByRole('heading', { level: 1, name: mapping.name })).toBeVisible()
  const save = page.getByRole('button', { name: '保存草稿', exact: true }).first()
  await expect(save).toBeEnabled()
  let received = false
  let release!: () => void
  const held = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route(`**/api/v1/mappings/${mapping.id}/draft`, async (route) => {
    if (route.request().method() !== 'PUT') return route.continue()
    const response = await route.fetch()
    expect(response.ok()).toBe(true)
    received = true
    await held
    await route.fulfill({ response })
  })
  try {
    await save.click()
    await expect.poll(() => received).toBe(true)
    await expect(save).toBeDisabled()
    await page.evaluate(async () => {
      const { router } = await import('/src/router/index.ts')
      await router.push('/account/profile')
    })
    await expect(page).toHaveURL((url) => url.pathname === '/extraction')
    await other.evaluate(async () => {
      const { blockBrowserSession } = await import('/src/api/tokens.ts')
      blockBrowserSession()
    })
    await expect(page).toHaveURL(
      (url) => url.pathname === '/login' && url.searchParams.get('redirect') === target,
    )
    await expect(page.getByRole('button', { name: '登录', exact: true })).toBeEnabled()
    const completed = page.waitForResponse(
      (response) =>
        response.url().endsWith(`/mappings/${mapping.id}/draft`) &&
        response.request().method() === 'PUT',
    )
    release()
    expect((await completed).ok()).toBe(true)
    await expect(page).toHaveURL((url) => url.pathname === '/login')
    await expect(page.locator('.mapping-page')).toHaveCount(0)
    await assertPrivateStorage(page, [access_token])
  } finally {
    release()
    await other.close()
  }
})

test('a browser without Web Locks explains the unavailable login and sends no credentials', async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'locks', { value: undefined })
  })
  const attempts: string[] = []
  page.on('request', (request) => {
    if (/\/auth\/(browser\/)?login$/.test(request.url())) attempts.push(request.url())
  })
  await page.goto('/login')
  await expect(page.getByRole('button', { name: '登录', exact: true })).toBeDisabled()
  await expect(page.locator('.auth-flow [role="alert"]')).toBeVisible()
  expect(attempts).toHaveLength(0)
  await assertPrivateStorage(page, [])
})

test('HTTPS login, cookie rotation, two-tab recovery, password change and logout', async ({
  page,
  context,
  baseURL,
}) => {
  const account = 'tls_' + randomUUID().slice(0, 8)
  const password = randomUUID()
  const registered = await page.request.post('/api/v1/auth/register', {
    data: { username: account, email: account + '@example.org', password },
  })
  expect(registered.status()).toBe(201)
  expect((await context.cookies()).some((cookie) => cookie.name === cookieName)).toBe(false)
  await page.goto('/login')
  await page.getByPlaceholder('用户名或邮箱', { exact: true }).fill(account)
  await page.getByPlaceholder('请输入密码', { exact: true }).fill(password)
  const pendingLogin = page.waitForResponse((r) => r.url().endsWith(browserPath + 'login'))
  await page.getByRole('button', { name: '登录', exact: true }).click()
  const response = await pendingLogin
  expect(response.status()).toBe(200)
  const { data } = await response.json()
  expect(Object.keys(data).sort()).toEqual(['access_token', 'expires_in'])
  await expect(page).toHaveURL(/\/$/)
  const refresh = (await context.cookies()).find((cookie) => cookie.name === cookieName)!
  expect(Boolean(refresh?.value)).toBe(true)
  expect([refresh.httpOnly, refresh.secure, refresh.sameSite, refresh.path]).toEqual([
    true,
    true,
    'Strict',
    '/',
  ])
  await assertPrivateStorage(page, [data.access_token, refresh.value])
  // Rejected requests must leave this browser's renewable session usable.
  for (const [headers, status] of [
    [{ Origin: baseURL! }, 422],
    [{ Origin: baseURL!, 'X-KG-CSRF': 'wrong' }, 403],
    [{ Origin: 'https://other.invalid', 'X-KG-CSRF': '1' }, 403],
  ] as const) {
    expect((await page.request.post(browserPath + 'refresh', { headers })).status()).toBe(status)
  }
  const other = await context.newPage()
  const refreshStatuses: number[] = []
  context.on('response', (r) => {
    if (r.url().endsWith(browserPath + 'refresh')) refreshStatuses.push(r.status())
  })
  await Promise.all([page.goto('/account/security'), other.goto('/account/profile')])
  await expect(page.getByLabel(/^当前密码/)).toBeEnabled()
  await expect(other.locator('#account-menu-trigger')).toHaveAttribute('title', account)
  expect(refreshStatuses.length).toBeGreaterThanOrEqual(2)
  expect(refreshStatuses.every((status) => status === 200)).toBe(true)
  const beforeReads = refreshStatuses.length
  const readers = await Promise.all(
    [page, other].map((tab) =>
      tab.evaluate(async () => {
        const { authApi } = await import('/src/api/auth.ts')
        return (await authApi.me()).username
      }),
    ),
  )
  expect(readers).toEqual([account, account])
  expect(refreshStatuses).toHaveLength(beforeReads)
  expect(
    (await context.cookies()).find((c) => c.name === cookieName)?.value !== refresh.value,
  ).toBe(true)
  const changedPassword = randomUUID()
  await page.getByLabel(/^当前密码/).fill(password)
  await page.getByLabel(/^新密码/).fill(changedPassword)
  await page.getByLabel(/^确认密码/).fill(changedPassword)
  const pendingChange = page.waitForResponse((r) => r.url().endsWith(browserPath + 'password'))
  await page.getByRole('button', { name: '修改密码', exact: true }).click()
  const changed = await pendingChange
  expect(changed.status()).toBe(200)
  const next = (await changed.json()).data
  expect(Object.keys(next).sort()).toEqual(['access_token', 'expires_in'])
  await expect(page.getByLabel(/^当前密码/)).toHaveValue('')
  const nextCookie = (await context.cookies()).find((c) => c.name === cookieName)!
  await assertPrivateStorage(page, [next.access_token, nextCookie.value])
  await page.locator('#account-menu-trigger').click()
  await page.getByText('退出登录', { exact: true }).click()
  const pendingLogout = page.waitForResponse((r) => r.url().endsWith(browserPath + 'logout'))
  await page.getByRole('dialog').getByRole('button', { name: '确认', exact: true }).click()
  expect((await pendingLogout).ok()).toBe(true)
  expect((await context.cookies()).some((cookie) => cookie.name === cookieName)).toBe(false)
  await Promise.all([page.goto('/account/security'), other.goto('/account/profile')])
  for (const tab of [page, other]) await expect(tab).toHaveURL(/\/login(?:\?|$)/)
})
