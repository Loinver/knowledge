import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, realpathSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join, resolve, sep } from 'node:path'

import type { APIRequestContext, Locator, Page, TestInfo } from '@playwright/test'
import { test as browserBase } from '@playwright/test'

import type { components } from '../../web/src/api/schema'
import {
  expect,
  responseData,
  test as accountBase,
  uniqueName,
  waitForApi,
} from '../ui-redesign-fixtures'

export const SNAPSHOT = resolve(import.meta.dirname, '../..')
export const REVISION = '1f91d90e46a7d36f892184d8bce4d8c1a8241ee5'
export const zh = JSON.parse(
  readFileSync(join(SNAPSHOT, 'web/src/locales/zh-CN.json'), 'utf8'),
) as typeof import('../../web/src/locales/zh-CN.json')
export const en = JSON.parse(
  readFileSync(join(SNAPSHOT, 'web/src/locales/en-US.json'), 'utf8'),
) as typeof import('../../web/src/locales/en-US.json')
export type Role = 'ADMIN' | 'EDITOR' | 'VIEWER'
export type User = components['schemas']['UserOut']
export type Tokens = components['schemas']['TokenPair']
export type Account = { user: User; credentials: { account: string; password: string } }
export type AuthConfig = components['schemas']['AuthConfigOut']

// Runtime guard only: collection never creates users, opens SQLite or starts a service.
export function assertFrozenSnapshot(): void {
  expect(realpathSync(resolve('.')), 'Execute the overlay from the fixed acceptance snapshot').toBe(
    realpathSync(SNAPSHOT),
  )
  const manifest = JSON.parse(
    readFileSync(join(SNAPSHOT, '.knowledge-acceptance-owned'), 'utf8'),
  ) as { revision: string; product_file_sha256: Record<string, string> }
  expect(manifest.revision).toBe(REVISION)
  for (const path of [
    'server/app/api/v1/auth.py',
    'server/app/api/v1/accounts.py',
    'server/app/domain/account_service.py',
    'server/app/models/account.py',
    'web/src/views/auth/LoginPage.vue',
    'web/src/views/auth/RegisterPage.vue',
    'web/src/views/auth/ForgotPasswordPage.vue',
    'web/src/views/auth/ResetPasswordPage.vue',
    'web/src/views/account/ProfilePage.vue',
    'web/src/views/account/SecurityPage.vue',
    'web/src/views/account/PreferencesPage.vue',
  ]) {
    const hash = createHash('sha256')
      .update(readFileSync(join(SNAPSHOT, path)))
      .digest('hex')
    expect(hash, `Frozen product: ${path}`).toBe(manifest.product_file_sha256[path])
  }
}

export const test = accountBase.extend<{ frozenSnapshot: void; account: Account }>({
  frozenSnapshot: [
    async ({}, use) => {
      assertFrozenSnapshot()
      await use()
    },
    { auto: true },
  ],
  account: async ({ identity, role }, use) => {
    // Never change the shared bootstrap ADMIN or the worker's shared EDITOR/VIEWER.
    const username = uniqueName('ac_')
    const password = 'Account-Fixture-Password-2026!'
    const user = await responseData<User>(
      await identity.api.post('/api/v1/users', {
        data: { username, email: username + '@example.org', password, role },
      }),
    )
    expect(user).toMatchObject({
      username,
      email: username + '@example.org',
      role,
      status: 'ACTIVE',
    })
    await use({ user, credentials: { account: username, password } })
  },
})

// HTTPS capability cases cannot use the HTTP-only identity fixture.
export const browserTest = browserBase.extend<{ frozenSnapshot: void }>({
  frozenSnapshot: [
    async ({}, use) => {
      assertFrozenSnapshot()
      await use()
    },
    { auto: true },
  ],
})

export function input(page: Page, label: string): Locator {
  const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  // Labels include an accessible "required" suffix. Prefix anchoring excludes confirm/new password.
  return page.locator('input').and(page.getByLabel(new RegExp('^' + escaped)))
}

export function writes(page: Page, path: string, method: string): Array<Record<string, unknown>> {
  const result: Array<Record<string, unknown>> = []
  page.on('request', (request) => {
    if (new URL(request.url()).pathname === '/api/v1' + path && request.method() === method)
      result.push(request.postDataJSON())
  })
  return result
}

export async function login(
  page: Page,
  account: Account,
  options: { email?: boolean; password?: string; redirect?: string } = {},
): Promise<Tokens> {
  await page.goto(
    '/login' + (options.redirect ? '?redirect=' + encodeURIComponent(options.redirect) : ''),
  )
  await input(page, zh.auth.account).fill(
    options.email ? account.user.email : account.user.username,
  )
  await input(page, zh.auth.password).fill(options.password ?? account.credentials.password)
  const response = waitForApi(page, { path: '/auth/login', method: 'POST' })
  await page.getByRole('button', { name: zh.auth.login, exact: true }).click()
  const tokens = await responseData<Tokens>(await response)
  await expect(page).toHaveURL(new URL(options.redirect ?? '/', new URL(page.url()).origin).href)
  return tokens
}

export async function openLogout(page: Page): Promise<Locator> {
  await page.locator('#account-menu-trigger').click()
  await page.getByRole('menuitem', { name: zh.account.logout, exact: true }).click()
  const dialog = page.getByRole('dialog').and(page.locator('.ui-dialog')).last()
  await expect(dialog).toBeVisible()
  return dialog
}

export async function logout(page: Page): Promise<void> {
  const dialog = await openLogout(page)
  await dialog.getByRole('button', { name: zh.common.confirm, exact: true }).click()
  await expect(page).toHaveURL(/\/login$/)
}

export async function issueReset(api: APIRequestContext, account: Account): Promise<string> {
  const result = await responseData<components['schemas']['PasswordResetIssued']>(
    await api.post(`/api/v1/users/${account.user.id}/password-reset`),
  )
  expect(result.reset_token.length).toBeGreaterThan(20)
  return result.reset_token
}

export async function config(api: APIRequestContext): Promise<AuthConfig> {
  return responseData<AuthConfig>(await api.get('/api/v1/auth/config'))
}

/** Real server expiry, not an intercepted HTTP response. Only this test's token row can change. */
export function expireFixtureToken(
  account: Account,
  token: string,
  kind: 'ACCESS' | 'RESET',
  info: TestInfo,
): void {
  assertFrozenSnapshot()
  const directory = realpathSync(process.env.KG_E2E_TEMP_DIR!)
  expect(directory.startsWith(realpathSync(tmpdir()) + sep)).toBe(true)
  expect(basename(directory)).toMatch(/^knowledge-e2e-/)
  const database = join(directory, 'metadata.sqlite')
  expect(existsSync(database)).toBe(true)
  expect(realpathSync(database)).toBe(database)
  expect(account.user.username).toMatch(/^ac_[a-f0-9]{12}$/)
  // Secrets go through stdin, never command arguments or stdout. There is no delete or table-wide update.
  const script = `
import datetime, hashlib, json, sqlite3, sys
data = json.load(sys.stdin)
table = 'auth_token' if data['kind'] == 'ACCESS' else 'password_reset_token'
db = sqlite3.connect('file:' + sys.argv[1] + '?mode=rw', uri=True, timeout=10)
with db:
    user = db.execute('SELECT username FROM app_user WHERE id = ?', (data['user_id'],)).fetchone()
    if user != (data['username'],): raise RuntimeError('Fixture account mismatch')
    clause = ' AND kind = ? AND revoked_at IS NULL' if data['kind'] == 'ACCESS' else ' AND used_at IS NULL'
    args = [datetime.datetime(2000, 1, 1).isoformat(' '), data['user_id'], hashlib.sha256(data['token'].encode()).hexdigest()]
    if data['kind'] == 'ACCESS': args.append('ACCESS')
    changed = db.execute('UPDATE ' + table + ' SET expires_at = ? WHERE user_id = ? AND token_hash = ?' + clause, args)
    if changed.rowcount != 1: raise RuntimeError('Expected exactly one owned fixture token')
db.close()
`
  execFileSync('python3', ['-c', script, database], {
    input: JSON.stringify({
      user_id: account.user.id,
      username: account.user.username,
      token,
      kind,
    }),
    stdio: ['pipe', 'pipe', 'pipe'],
    timeout: 15_000,
  })
  info.annotations.push({
    type: 'fixture-expiry',
    description: `${kind}: only the owned fixture row expired; all HTTP responses are real`,
  })
}

export async function createType(api: APIRequestContext) {
  const prefix = uniqueName('ac')
  const name = uniqueName('AcType')
  const namespace = await responseData<{ id: number }>(
    await api.post('/api/v1/namespaces', {
      data: {
        prefix,
        iri: `https://example.org/${prefix}/`,
        protected: false,
        label_i18n: { 'zh-CN': prefix, 'en-US': prefix },
      },
    }),
  )
  return responseData<components['schemas']['EntityTypeOut']>(
    await api.post('/api/v1/entity-types', {
      data: {
        namespace_id: namespace.id,
        name,
        label_i18n: { 'zh-CN': name },
        data_props: [],
      },
    }),
  )
}

export { expect, responseData, uniqueName, waitForApi } from '../ui-redesign-fixtures'
