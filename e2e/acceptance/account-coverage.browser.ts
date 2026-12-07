import type { Page } from '@playwright/test'

import {
  browserTest,
  config,
  createType,
  en,
  expect,
  expireFixtureToken,
  input,
  issueReset,
  login,
  logout,
  openLogout,
  responseData,
  test,
  uniqueName,
  waitForApi,
  writes,
  zh,
} from './account-coverage-support'
import type { Role, Tokens, User } from './account-coverage-support'

test.use({ locale: 'zh-CN', viewport: { width: 1440, height: 960 } })

async function fillReset(page: Page, password: string, confirmation = password) {
  await input(page, zh.auth.newPassword).fill(password)
  await input(page, zh.auth.confirmPassword).fill(confirmation)
}

async function fillPassword(page: Page, old: string, password: string, confirmation = password) {
  await input(page, zh.account.oldPassword).fill(old)
  await input(page, zh.auth.newPassword).fill(password)
  await input(page, zh.auth.confirmPassword).fill(confirmation)
}

for (const method of ['username', 'email'] as const) {
  test(`test_login_${method}_wrong_password_query_hash_and_authenticated_return @account @real-api`, async ({
    page,
    account,
    evidence,
    network,
  }) => {
    const target = '/account/profile?acceptance=account&return=1#identity'
    await page.goto('/login?redirect=' + encodeURIComponent(target))
    const attempts = writes(page, '/auth/login', 'POST')
    const accountInput = input(page, zh.auth.account)
    const password = input(page, zh.auth.password)
    const submit = page.getByRole('button', { name: zh.auth.login, exact: true })
    await submit.click()
    await expect(accountInput).toBeFocused()
    await expect(accountInput).toHaveAttribute('aria-invalid', 'true')
    expect(attempts).toHaveLength(0)
    const identifier = method === 'email' ? account.user.email : account.user.username
    await accountInput.fill(identifier)
    await password.fill('Wrong-Account-Password!')
    evidence.allowedFailures.push({ path: '/api/v1/auth/login', method: 'POST', status: 401 })
    const failed = waitForApi(page, { path: '/auth/login', method: 'POST' })
    await password.press('Enter')
    const failure = await failed
    expect(failure.status()).toBe(401)
    expect(await failure.json()).toMatchObject({ code: 'AUTH.INVALID_CREDENTIALS', data: null })
    await expect(page.locator('.auth-flow [role="alert"]')).toHaveCount(1)
    await expect(accountInput).toHaveValue(identifier)
    await expect(password).toHaveValue('Wrong-Account-Password!')
    expect(attempts).toHaveLength(1)
    await password.fill(account.credentials.password)
    const hold = await network.hold({ path: '/auth/login', method: 'POST' })
    const success = waitForApi(page, { path: '/auth/login', method: 'POST' })
    try {
      await password.press('Enter')
      await expect.poll(hold.hits).toBe(1)
      await expect(submit).toBeDisabled()
      await page.keyboard.press('Enter')
      await expect.poll(() => attempts.length).toBe(2)
      expect(hold.hits()).toBe(1)
    } finally {
      hold.release()
    }
    await responseData<Tokens>(await success)
    await expect(page).toHaveURL(new URL(target, new URL(page.url()).origin).href)
    await expect(page.locator('.identity-list')).toContainText(account.user.username)
    for (const route of ['/login', '/register']) {
      await page.goto(route)
      await expect(page).toHaveURL(/\/$/)
      await expect(page.locator('.dashboard .page-header h1')).toBeVisible()
    }
    await logout(page)
    await login(page, account, { email: method === 'username' })
    await page.goto('/account/profile')
    await expect(page.locator('.identity-list')).toContainText(account.user.username)
  })
}

for (const [name, redirect] of [
  ['external', 'https://example.org/untrusted?account=1#unsafe'],
  ['protocol_relative', '//example.org/untrusted'],
] as const) {
  test(`test_login_rejects_${name}_return @account @real-api`, async ({ page, account }) => {
    // If the product attempts an external navigation, record a failed assertion without visiting it.
    const external: string[] = []
    await page.route('https://example.org/**', async (route) => {
      external.push(route.request().url())
      await route.abort()
    })
    await page.goto('/login?redirect=' + encodeURIComponent(redirect))
    await input(page, zh.auth.account).fill(account.user.username)
    await input(page, zh.auth.password).fill(account.credentials.password)
    const signed = waitForApi(page, { path: '/auth/login', method: 'POST' })
    await page.getByRole('button', { name: zh.auth.login, exact: true }).click()
    await responseData(await signed)
    await expect(page).toHaveURL(/\/$/)
    expect(external).toEqual([])
    await expect(page.locator('.dashboard .page-header h1')).toBeVisible()
  })
}

test('test_register_invalid_fields_duplicate_email_and_single_real_submit @account @real-api', async ({
  page,
  account,
  evidence,
  network,
}) => {
  test.skip(
    !(await config(page.request)).registration_enabled,
    'BLOCKED: public registration disabled',
  )
  await page.goto('/register')
  const username = input(page, zh.auth.username)
  const email = input(page, zh.auth.email)
  const password = input(page, zh.auth.password)
  const confirm = input(page, zh.auth.confirmPassword)
  const submit = page.getByRole('button', { name: zh.auth.register, exact: true })
  const attempts = writes(page, '/auth/register', 'POST')
  await expect(username).toBeVisible()
  await submit.click()
  await expect(username).toBeFocused()
  expect(attempts).toHaveLength(0)
  const fresh = uniqueName('ac_reg_')
  await username.fill('invalid-name!')
  await email.fill(fresh + '@example.org')
  await password.fill('Account-Registered-2026!')
  await confirm.fill('Account-Registered-2026!')
  await submit.click()
  await expect(username).toHaveAttribute('aria-invalid', 'true')
  expect(attempts).toHaveLength(0)
  await username.fill(fresh)
  await email.fill('not-an-email')
  await submit.click()
  await expect(email).toHaveAttribute('aria-invalid', 'true')
  expect(attempts).toHaveLength(0)
  await email.fill(fresh + '@example.org')
  await password.fill('short')
  await confirm.fill('short')
  await submit.click()
  await expect(password).toHaveAttribute('aria-invalid', 'true')
  expect(attempts).toHaveLength(0)
  await password.fill('Account-Registered-2026!')
  await confirm.fill('Different-Password-2026!')
  await submit.click()
  await expect(confirm).toHaveAttribute('aria-invalid', 'true')
  expect(attempts).toHaveLength(0)
  await confirm.fill('Account-Registered-2026!')
  await email.fill(account.user.email)
  evidence.allowedFailures.push({ path: '/api/v1/auth/register', method: 'POST', status: 409 })
  const duplicate = waitForApi(page, { path: '/auth/register', method: 'POST' })
  await submit.click()
  const failed = await duplicate
  expect(failed.status()).toBe(409)
  expect(await failed.json()).toMatchObject({ code: 'AUTH.EMAIL_TAKEN', data: null })
  await expect(page.locator('.auth-flow [role="alert"]')).toContainText(zh.errors.AUTH.EMAIL_TAKEN)
  await expect(username).toHaveValue(fresh)
  await expect(email).toHaveValue(account.user.email)
  await expect(password).toHaveValue('Account-Registered-2026!')
  await expect(confirm).toHaveValue('Account-Registered-2026!')
  await email.fill(fresh + '@example.org')
  const hold = await network.hold({ path: '/auth/register', method: 'POST' })
  const success = waitForApi(page, { path: '/auth/register', method: 'POST' })
  try {
    await confirm.press('Enter')
    await expect.poll(hold.hits).toBe(1)
    await expect(submit).toBeDisabled()
    await page.keyboard.press('Enter')
    expect(hold.hits()).toBe(1)
    expect(attempts).toHaveLength(2)
  } finally {
    hold.release()
  }
  const tokens = await responseData<Tokens>(await success)
  await expect(page).toHaveURL(/\/$/)
  const user = await responseData<User>(
    await page.request.get('/api/v1/auth/me', {
      headers: { Authorization: 'Bearer ' + tokens.access_token },
    }),
  )
  expect(user).toMatchObject({ username: fresh, email: fresh + '@example.org', role: 'VIEWER' })
})

for (const route of ['register', 'forgot-password'] as const) {
  test(`test_${route.replaceAll('-', '_')}_config_loading_error_retry_real_state @account @fault-injection`, async ({
    page,
    network,
  }) => {
    const capability = await config(page.request)
    const enabled =
      route === 'register' ? capability.registration_enabled : capability.password_reset_enabled
    const hold = await network.hold({ path: '/auth/config' })
    try {
      await page.goto('/' + route)
      await expect.poll(hold.hits).toBe(1)
      await expect(page.getByText(zh.common.loading, { exact: true })).toBeVisible()
      await expect(
        input(page, route === 'register' ? zh.auth.username : zh.auth.email),
      ).toHaveCount(0)
    } finally {
      hold.release()
    }
    await expect(page.getByText(zh.common.loading, { exact: true })).toHaveCount(0)
    await network.failOnce({ path: '/auth/config' })
    await page.reload()
    await expect(page.getByRole('button', { name: zh.ui.retry, exact: true })).toBeVisible()
    await expect(
      page.getByText(route === 'register' ? zh.auth.registrationClosed : zh.auth.resetUnavailable, {
        exact: true,
      }),
    ).toHaveCount(0)
    await expect(input(page, route === 'register' ? zh.auth.username : zh.auth.email)).toHaveCount(
      0,
    )
    const retried = waitForApi(page, { path: '/auth/config' })
    await page.getByRole('button', { name: zh.ui.retry, exact: true }).click()
    expect(await responseData(await retried)).toEqual(capability)
    if (enabled) {
      await expect(
        input(page, route === 'register' ? zh.auth.username : zh.auth.email),
      ).toBeVisible()
    } else {
      await expect(
        page.getByText(
          route === 'register' ? zh.auth.registrationClosed : zh.auth.resetUnavailable,
          { exact: true },
        ),
      ).toBeVisible()
      await expect(
        input(page, route === 'register' ? zh.auth.username : zh.auth.email),
      ).toHaveCount(0)
    }
    await page.getByRole('link', { name: zh.auth.toLogin, exact: true }).click()
    await expect(page).toHaveURL(/\/login$/)
    await page.goto('/' + route)
    if (enabled)
      await expect(
        input(page, route === 'register' ? zh.auth.username : zh.auth.email),
      ).toBeVisible()
    else
      await expect(
        page.getByText(
          route === 'register' ? zh.auth.registrationClosed : zh.auth.resetUnavailable,
          { exact: true },
        ),
      ).toBeVisible()
  })
}

test('test_register_real_disabled_configuration_has_no_writable_form @account @fault-injection', async ({
  page,
  network,
}) => {
  test.skip(
    (await config(page.request)).registration_enabled,
    'BLOCKED: requires a real registration-disabled service configuration',
  )
  const hold = await network.hold({ path: '/auth/config' })
  try {
    await page.goto('/register')
    await expect.poll(hold.hits).toBe(1)
    await expect(page.getByText(zh.common.loading, { exact: true })).toBeVisible()
    await expect(input(page, zh.auth.username)).toHaveCount(0)
  } finally {
    hold.release()
  }
  await expect(page.getByText(zh.auth.registrationClosed, { exact: true })).toBeVisible()
  await expect(input(page, zh.auth.username)).toHaveCount(0)
  await expect(page.getByRole('button', { name: zh.auth.register, exact: true })).toHaveCount(0)
  await network.failOnce({ path: '/auth/config' })
  await page.reload()
  await expect(page.getByRole('button', { name: zh.ui.retry, exact: true })).toBeVisible()
  await expect(page.getByText(zh.auth.registrationClosed, { exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: zh.ui.retry, exact: true }).click()
  await expect(page.getByText(zh.auth.registrationClosed, { exact: true })).toBeVisible()
})

test('test_forgot_real_disabled_capability_explains_no_mail_and_sends_no_request @account @real-api', async ({
  page,
}) => {
  test.skip(
    (await config(page.request)).password_reset_enabled,
    'BLOCKED: requires the real reset-disabled service variant',
  )
  const attempts = writes(page, '/auth/forgot-password', 'POST')
  await page.goto('/forgot-password')
  await expect(page.getByText(zh.auth.resetUnavailable, { exact: true })).toBeVisible()
  await expect(input(page, zh.auth.email)).toHaveCount(0)
  await expect(page.getByRole('button', { name: zh.auth.sendResetLink, exact: true })).toHaveCount(
    0,
  )
  await page.keyboard.press('Enter')
  expect(attempts).toHaveLength(0)
})

test('test_forgot_real_development_token_after_config_retry @account @fault-injection', async ({
  page,
  account,
  network,
}) => {
  test.skip(
    !(await config(page.request)).password_reset_enabled,
    'BLOCKED: requires isolated KG_EXPOSE_RESET_TOKEN=true; no email service exists',
  )
  await network.failOnce({ path: '/auth/config' })
  await page.goto('/forgot-password')
  await expect(page.locator('.auth-flow [role="alert"]')).toBeVisible()
  await expect(page.getByRole('button', { name: zh.ui.retry, exact: true })).toBeVisible()
  const retried = waitForApi(page, { path: '/auth/config' })
  await page.getByRole('button', { name: zh.ui.retry, exact: true }).click()
  await responseData(await retried)
  const email = input(page, zh.auth.email)
  const submit = page.getByRole('button', { name: zh.auth.sendResetLink, exact: true })
  const attempts = writes(page, '/auth/forgot-password', 'POST')
  await expect(email).toBeVisible()
  await email.fill('invalid')
  await submit.click()
  await expect(email).toHaveAttribute('aria-invalid', 'true')
  expect(attempts).toHaveLength(0)
  await email.fill(account.user.email)
  await network.failOnce({ path: '/auth/forgot-password', method: 'POST' })
  await submit.click()
  await expect(page.locator('.auth-flow [role="alert"]')).toBeVisible()
  await expect(email).toHaveValue(account.user.email)
  const hold = await network.hold({ path: '/auth/forgot-password', method: 'POST' })
  const success = waitForApi(page, { path: '/auth/forgot-password', method: 'POST' })
  try {
    await email.press('Enter')
    await expect.poll(hold.hits).toBe(1)
    await expect(submit).toBeDisabled()
    await page.keyboard.press('Enter')
    expect(attempts).toHaveLength(2)
  } finally {
    hold.release()
  }
  const result = await responseData<{ reset_token: string; expires_in: number }>(await success)
  expect(result.reset_token.length).toBeGreaterThan(20)
  await expect(page).toHaveURL(
    new URL('/reset-password?token=' + result.reset_token, new URL(page.url()).origin).href,
  )
  await expect(input(page, zh.auth.newPassword)).toBeEnabled()
})

test('test_forgot_real_unknown_email_completed_state_cannot_repeat @account @real-api', async ({
  page,
}) => {
  test.skip(
    !(await config(page.request)).password_reset_enabled,
    'BLOCKED: isolated development-reset capability required; this is not proof of email delivery',
  )
  await page.goto('/forgot-password')
  const email = input(page, zh.auth.email)
  await expect(email).toBeVisible()
  await email.fill(uniqueName('absent_') + '@example.org')
  const attempts = writes(page, '/auth/forgot-password', 'POST')
  const sent = waitForApi(page, { path: '/auth/forgot-password', method: 'POST' })
  await page.getByRole('button', { name: zh.auth.sendResetLink, exact: true }).click()
  expect(await responseData(await sent)).toMatchObject({ reset_token: null, expires_in: 0 })
  await expect(page.getByText(zh.auth.forgotSent, { exact: true })).toBeVisible()
  await expect(email).toBeDisabled()
  await expect(
    page.getByRole('button', { name: zh.auth.sendResetLink, exact: true }),
  ).toBeDisabled()
  await page.keyboard.press('Enter')
  expect(attempts).toHaveLength(1)
})

test('test_reset_missing_token_does_not_submit @account @real-api', async ({ page }) => {
  const attempts = writes(page, '/auth/reset-password', 'POST')
  await page.goto('/reset-password')
  await expect(page.getByText(zh.auth.resetTokenMissing, { exact: true })).toBeVisible()
  await expect(input(page, zh.auth.newPassword)).toBeDisabled()
  await expect(page.getByRole('button', { name: zh.auth.resetSubmit, exact: true })).toBeDisabled()
  await page.keyboard.press('Enter')
  expect(attempts).toHaveLength(0)
})

for (const kind of ['invalid', 'expired'] as const) {
  test(`test_reset_${kind}_token_retains_passwords @account @real-api`, async ({
    page,
    account,
    identity,
    evidence,
  }, info) => {
    const token =
      kind === 'expired' ? await issueReset(identity.api, account) : uniqueName('invalid_reset_')
    if (kind === 'expired') expireFixtureToken(account, token, 'RESET', info)
    await page.goto('/reset-password?token=' + token)
    const attempts = writes(page, '/auth/reset-password', 'POST')
    await fillReset(page, 'short')
    await page.getByRole('button', { name: zh.auth.resetSubmit, exact: true }).click()
    await expect(input(page, zh.auth.newPassword)).toHaveAttribute('aria-invalid', 'true')
    expect(attempts).toHaveLength(0)
    await fillReset(page, 'Account-Reset-2026!', 'Account-Mismatch-2026!')
    await page.getByRole('button', { name: zh.auth.resetSubmit, exact: true }).click()
    await expect(input(page, zh.auth.confirmPassword)).toHaveAttribute('aria-invalid', 'true')
    expect(attempts).toHaveLength(0)
    await fillReset(page, 'Account-Reset-2026!')
    evidence.allowedFailures.push({
      path: '/api/v1/auth/reset-password',
      method: 'POST',
      status: 400,
    })
    const failed = waitForApi(page, { path: '/auth/reset-password', method: 'POST' })
    await page.getByRole('button', { name: zh.auth.resetSubmit, exact: true }).click()
    const response = await failed
    expect(response.status()).toBe(400)
    expect(await response.json()).toMatchObject({ code: 'AUTH.RESET_TOKEN_INVALID', data: null })
    await expect(page.locator('.auth-flow [role="alert"]')).toBeVisible()
    await expect(input(page, zh.auth.newPassword)).toHaveValue('Account-Reset-2026!')
    await expect(input(page, zh.auth.confirmPassword)).toHaveValue('Account-Reset-2026!')
    expect(attempts).toHaveLength(1)
  })
}

test('test_reset_once_rejects_reuse_and_revokes_existing_device @account @real-api', async ({
  page,
  account,
  identity,
  browser,
  baseURL,
  evidence,
  network,
}, info) => {
  const device = await browser.newContext({ baseURL, locale: 'zh-CN' })
  try {
    const oldPage = await device.newPage()
    const old = await login(oldPage, account)
    const token = await issueReset(identity.api, account)
    await page.goto('/reset-password?token=' + token)
    await fillReset(page, 'Account-Reset-Once-2026!')
    const attempts = writes(page, '/auth/reset-password', 'POST')
    const hold = await network.hold({ path: '/auth/reset-password', method: 'POST' })
    const reset = waitForApi(page, { path: '/auth/reset-password', method: 'POST' })
    try {
      await input(page, zh.auth.confirmPassword).press('Enter')
      await expect.poll(hold.hits).toBe(1)
      await expect(
        page.getByRole('button', { name: zh.auth.resetSubmit, exact: true }),
      ).toBeDisabled()
      await page.keyboard.press('Enter')
      expect(attempts).toHaveLength(1)
    } finally {
      hold.release()
    }
    await responseData(await reset)
    await expect(page).toHaveURL(/\/login$/)
    await page.goto('/reset-password?token=' + token)
    await fillReset(page, 'Account-Reuse-2026!')
    evidence.allowedFailures.push({
      path: '/api/v1/auth/reset-password',
      method: 'POST',
      status: 400,
    })
    const reused = waitForApi(page, { path: '/auth/reset-password', method: 'POST' })
    await page.getByRole('button', { name: zh.auth.resetSubmit, exact: true }).click()
    const invalid = await reused
    expect(invalid.status()).toBe(400)
    expect(await invalid.json()).toMatchObject({ code: 'AUTH.RESET_TOKEN_INVALID', data: null })
    await expect(input(page, zh.auth.newPassword)).toHaveValue('Account-Reuse-2026!')
    const oldMe = await oldPage.request.get('/api/v1/auth/me', {
      headers: { Authorization: 'Bearer ' + old.access_token },
    })
    expect(oldMe.status()).toBe(401)
    const oldRefresh = await oldPage.request.post('/api/v1/auth/refresh', {
      data: { refresh_token: old.refresh_token },
    })
    expect(oldRefresh.status()).toBe(401)
    await oldPage.reload()
    await expect(oldPage).toHaveURL(/\/login\?redirect=/)
    await expect(oldPage.locator('.dashboard')).toHaveCount(0)
    await login(page, account, { password: 'Account-Reset-Once-2026!' })
    await page.goto('/account/profile')
    await expect(page.locator('.identity-list')).toContainText(account.user.username)
    info.annotations.push({
      type: 'real-session-revocation',
      description:
        'Old access and refresh both rejected by the real API; protected device redirected',
    })
  } finally {
    await device.close()
  }
})

for (const role of ['ADMIN', 'EDITOR', 'VIEWER'] as const satisfies readonly Role[]) {
  test.describe(role, () => {
    test.use({ role })

    test('test_real_access_expiry_rotates_and_preserves_identity @account @real-api', async ({
      page,
      account,
      evidence,
    }, info) => {
      const before = await login(page, account)
      expireFixtureToken(account, before.access_token, 'ACCESS', info)
      evidence.allowedFailures.push({ path: '/api/v1/auth/me', method: 'GET', status: 401 })
      const expired = page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname === '/api/v1/auth/me' && response.status() === 401,
      )
      const refreshed = waitForApi(page, { path: '/auth/refresh', method: 'POST' })
      await page.reload()
      expect((await expired).status()).toBe(401)
      const next = await responseData<Tokens>(await refreshed)
      expect(next.access_token === before.access_token).toBe(false)
      expect(next.refresh_token === before.refresh_token).toBe(false)
      await page.goto('/account/profile')
      await expect(page.locator('.identity-list')).toContainText(account.user.username)
      await expect(page.locator('.identity-list')).toContainText(zh.account.roles[role])
      const old = await page.request.post('/api/v1/auth/refresh', {
        data: { refresh_token: before.refresh_token },
      })
      expect(old.status()).toBe(401)
    })

    test('test_two_real_tabs_logout_clears_protected_content @account @real-api', async ({
      page,
      account,
      context,
    }) => {
      await login(page, account)
      const other = await context.newPage()
      await other.goto('/account/profile')
      await expect(other.locator('.identity-list')).toContainText(account.user.username)
      await page.goto('/account/preferences')
      await logout(page)
      await expect(other.locator('.account-page')).toHaveCount(0)
      await expect(other.locator('.workspace-tab')).toHaveCount(0)
      await expect(other.locator('#main-content')).not.toContainText(account.user.username)
      await other.reload()
      await expect(other).toHaveURL(/\/login(?:\?|$)/)
      await expect(other.locator('.account-page')).toHaveCount(0)
    })

    test('test_offline_logout_does_not_restore_identity_after_reconnect @account @fault-injection', async ({
      page,
      account,
      context,
      evidence,
    }) => {
      await login(page, account)
      // Stay in the same document so the login route module loaded during login
      // remains available when we intentionally disconnect the Vite development server.
      await page.locator('#account-menu-trigger').click()
      await page.getByRole('menuitem', { name: zh.account.profile, exact: true }).click()
      await expect(page.locator('.identity-list')).toContainText(account.user.username)
      const failures: string[] = []
      const failed = (request: import('@playwright/test').Request) => {
        if (new URL(request.url()).pathname === '/api/v1/auth/logout')
          failures.push(request.method())
      }
      page.on('requestfailed', failed)
      const dialog = await openLogout(page)
      try {
        const offlineConfig = page.waitForEvent('requestfailed', {
          predicate: (request) => new URL(request.url()).pathname === '/api/v1/auth/config',
        })
        await context.setOffline(true)
        await dialog.getByRole('button', { name: zh.common.confirm, exact: true }).click()
        await expect(page).toHaveURL(/\/login$/)
        await expect(page.locator('.account-page')).toHaveCount(0)
        await expect.poll(() => failures.length).toBe(1)
        expect((await offlineConfig).failure()?.errorText).toContain('ERR_INTERNET_DISCONNECTED')
        // Login treats unavailable public-registration configuration as disabled.
        await expect(page.getByRole('link', { name: zh.auth.register, exact: true })).toHaveCount(0)
      } finally {
        await context.setOffline(false)
        page.off('requestfailed', failed)
        // Logout and the login page's capability read both occur while deliberately offline.
        const allowed = evidence.failedRequests.filter((entry) =>
          /^(POST \/api\/v1\/auth\/logout:|GET \/api\/v1\/auth\/config:).*ERR_INTERNET_DISCONNECTED/.test(
            entry,
          ),
        )
        expect(allowed).toHaveLength(2)
        evidence.failedRequests.splice(
          0,
          evidence.failedRequests.length,
          ...evidence.failedRequests.filter((entry) => !allowed.includes(entry)),
        )
      }
      await page.reload()
      await expect(page).toHaveURL(/\/login$/)
      await page.goto('/account/profile')
      await expect(page).toHaveURL(/\/login\?redirect=/)
      await expect(page.locator('.account-page')).toHaveCount(0)
      await login(page, account)
      await page.goto('/account/profile')
      await expect(page.locator('.identity-list')).toContainText(account.user.username)
    })

    test('test_profile_readonly_identity_valid_avatar_and_explicit_null_clear @account @real-api', async ({
      page,
      account,
    }) => {
      await login(page, account)
      await page.goto('/account/profile')
      await expect(page.locator('.identity-list')).toContainText(account.user.username)
      await expect(page.locator('.identity-list')).toContainText(account.user.email)
      await expect(page.locator('.identity-list')).toContainText(zh.account.roles[role])
      await expect(
        page.locator('.identity-list :is(input,select,[contenteditable="true"])'),
      ).toHaveCount(0)
      const name = input(page, zh.account.displayName)
      const avatar = input(page, zh.account.avatarUrl)
      const submitted = writes(page, '/users/me/profile', 'PATCH')
      await name.fill('X'.repeat(33))
      await avatar.fill('not-a-url')
      await page.getByRole('button', { name: zh.common.save, exact: true }).click()
      await expect(name).toHaveAttribute('aria-invalid', 'true')
      await expect(avatar).toHaveAttribute('aria-invalid', 'true')
      expect(submitted).toHaveLength(0)
      const displayName = uniqueName('Account ')
      const avatarUrl = new URL('/favicon.svg', page.url()).href
      await name.fill(displayName)
      await avatar.fill(avatarUrl)
      const saved = waitForApi(page, { path: '/users/me/profile', method: 'PATCH' })
      await page.getByRole('button', { name: zh.common.save, exact: true }).click()
      expect(await responseData<User>(await saved)).toMatchObject({
        id: account.user.id,
        display_name: displayName,
        avatar_url: avatarUrl,
      })
      await expect(page.locator('#account-menu-trigger')).toHaveAttribute('title', displayName)
      await expect(page.locator('#account-menu-trigger img')).toHaveAttribute('src', avatarUrl)
      await expect(name).toHaveValue(displayName)
      await avatar.fill('')
      const cleared = waitForApi(page, { path: '/users/me/profile', method: 'PATCH' })
      await page.getByRole('button', { name: zh.common.save, exact: true }).click()
      expect(await responseData<User>(await cleared)).toMatchObject({
        avatar_url: null,
        display_name: displayName,
      })
      expect(submitted.at(-1)).toMatchObject({ display_name: displayName, avatar_url: null })
      await expect(page.locator('#account-menu-trigger img')).toHaveCount(0)
      const reread = waitForApi(page, { path: '/auth/me' })
      await page.reload()
      expect(await responseData<User>(await reread)).toMatchObject({
        id: account.user.id,
        display_name: displayName,
        avatar_url: null,
      })
      await expect(name).toHaveValue(displayName)
      await expect(avatar).toHaveValue('')
    })

    test('test_profile_draft_exit_cancel_failed_retry_and_busy_single_write @account @fault-injection', async ({
      page,
      account,
      network,
    }) => {
      await login(page, account)
      await page.goto('/account/profile')
      const name = input(page, zh.account.displayName)
      const draft = uniqueName('Draft ')
      await name.fill(draft)
      const dialog = await openLogout(page)
      await dialog.getByRole('button', { name: zh.common.cancel, exact: true }).click()
      await expect(dialog).toHaveCount(0)
      await expect(page).toHaveURL(/\/account\/profile$/)
      await expect(name).toHaveValue(draft)
      await page.getByRole('button', { name: zh.common.cancel, exact: true }).click()
      await expect(name).toHaveValue('')
      await name.fill(draft)
      const submitted = writes(page, '/users/me/profile', 'PATCH')
      await network.failOnce({ path: '/users/me/profile', method: 'PATCH' })
      await page.getByRole('button', { name: zh.common.save, exact: true }).click()
      await expect(page.locator('.account-page [role="alert"]')).toBeVisible()
      await expect(name).toHaveValue(draft)
      const hold = await network.hold({ path: '/users/me/profile', method: 'PATCH' })
      const saved = waitForApi(page, { path: '/users/me/profile', method: 'PATCH' })
      try {
        await name.press('Enter')
        await expect.poll(hold.hits).toBe(1)
        await expect(page.getByRole('button', { name: zh.common.save, exact: true })).toBeDisabled()
        await page.keyboard.press('Enter')
        expect(submitted).toHaveLength(2)
        expect(hold.hits()).toBe(1)
      } finally {
        hold.release()
      }
      expect(await responseData<User>(await saved)).toMatchObject({ display_name: draft })
      await expect(name).toHaveValue(draft)
      let prompted = false
      page.on('dialog', async (event) => {
        prompted = true
        await event.dismiss()
      })
      await page
        .locator('.account-nav')
        .getByRole('link', { name: zh.account.preferences, exact: true })
        .click()
      await expect(page).toHaveURL(/\/account\/preferences$/)
      expect(
        prompted,
        'Successful save clears the dirty baseline; the profile page does not close a modal',
      ).toBe(false)
    })

    test('test_password_wrong_old_mismatch_retry_rotates_current_revokes_other_device @account @fault-injection', async ({
      page,
      account,
      browser,
      baseURL,
      evidence,
      network,
    }, info) => {
      const current = await login(page, account)
      const device = await browser.newContext({ baseURL, locale: 'zh-CN' })
      try {
        const other = await device.newPage()
        const old = await login(other, account)
        await page.goto('/account/security')
        const submitted = writes(page, '/users/me/password', 'PUT')
        const submit = page.getByRole('button', { name: zh.account.changePassword, exact: true })
        const changed = 'Account-Changed-Password-2026!'
        await fillPassword(page, account.credentials.password, changed, 'Mismatch-Password-2026!')
        await submit.click()
        await expect(input(page, zh.auth.confirmPassword)).toHaveAttribute('aria-invalid', 'true')
        expect(submitted).toHaveLength(0)
        await fillPassword(page, 'Wrong-Old-Password!', changed)
        evidence.allowedFailures.push({
          path: '/api/v1/users/me/password',
          method: 'PUT',
          status: 400,
        })
        const wrong = waitForApi(page, { path: '/users/me/password', method: 'PUT' })
        await submit.click()
        const failure = await wrong
        expect(failure.status()).toBe(400)
        expect(await failure.json()).toMatchObject({
          code: 'AUTH.OLD_PASSWORD_INVALID',
          data: null,
        })
        await expect(page.locator('.account-page [role="alert"]')).toBeVisible()
        await expect(input(page, zh.account.oldPassword)).toHaveValue('Wrong-Old-Password!')
        await expect(input(page, zh.auth.newPassword)).toHaveValue(changed)
        await expect(input(page, zh.auth.confirmPassword)).toHaveValue(changed)
        await input(page, zh.account.oldPassword).fill(account.credentials.password)
        await network.failOnce({ path: '/users/me/password', method: 'PUT' })
        await submit.click()
        await expect(page.locator('.account-page [role="alert"]')).toBeVisible()
        await expect(input(page, zh.account.oldPassword)).toHaveValue(account.credentials.password)
        await expect(input(page, zh.auth.newPassword)).toHaveValue(changed)
        await expect(input(page, zh.auth.confirmPassword)).toHaveValue(changed)
        const hold = await network.hold({ path: '/users/me/password', method: 'PUT' })
        const success = waitForApi(page, { path: '/users/me/password', method: 'PUT' })
        try {
          await input(page, zh.auth.confirmPassword).press('Enter')
          await expect.poll(hold.hits).toBe(1)
          await expect(submit).toBeDisabled()
          await page.keyboard.press('Enter')
          expect(submitted).toHaveLength(3)
          expect(hold.hits()).toBe(1)
        } finally {
          hold.release()
        }
        const pair = await responseData<Tokens>(await success)
        for (const label of [zh.account.oldPassword, zh.auth.newPassword, zh.auth.confirmPassword])
          await expect(input(page, label)).toHaveValue('')
        await expect(page.getByText(zh.account.passwordChanged, { exact: true })).toBeVisible()
        expect(pair.access_token === current.access_token).toBe(false)
        const invalidAccess = await other.request.get('/api/v1/auth/me', {
          headers: { Authorization: 'Bearer ' + old.access_token },
        })
        const invalidRefresh = await other.request.post('/api/v1/auth/refresh', {
          data: { refresh_token: old.refresh_token },
        })
        expect(invalidAccess.status()).toBe(401)
        expect(invalidRefresh.status()).toBe(401)
        await other.reload()
        await expect(other).toHaveURL(/\/login\?redirect=/)
        await expect(other.locator('.dashboard')).toHaveCount(0)
        expireFixtureToken(account, pair.access_token, 'ACCESS', info)
        evidence.allowedFailures.push({ path: '/api/v1/auth/me', method: 'GET', status: 401 })
        const renewal = waitForApi(page, { path: '/auth/refresh', method: 'POST' })
        await page.reload()
        const renewed = await responseData<Tokens>(await renewal)
        expect(renewed.refresh_token === pair.refresh_token).toBe(false)
        await expect(page).toHaveURL(/\/account\/security$/)
        await expect(page.locator('.identity-list')).toContainText(account.user.username)
        await logout(page)
        await login(page, account, { password: changed })
      } finally {
        await device.close()
      }
    })

    test('test_preferences_density_defaults_all_sizes_and_url_list_default_priority @account @real-api', async ({
      page,
      account,
      identity,
    }) => {
      const resource = await createType(identity.api)
      await login(page, account)
      await page.goto('/account/preferences')
      await expect(page.locator('#table-density')).toHaveValue('compact')
      await expect(page.locator('#default-page-size')).toHaveValue('20')
      await page.locator('#table-density').selectOption('comfortable')
      await expect(page.locator('main')).toHaveAttribute('data-table-density', 'comfortable')
      await page.reload()
      await expect(page.locator('#table-density')).toHaveValue('comfortable')
      await expect(page.locator('main')).toHaveAttribute('data-table-density', 'comfortable')
      await page.locator('#table-density').selectOption('compact')
      await expect(page.locator('main')).toHaveAttribute('data-table-density', 'compact')
      await page.reload()
      await expect(page.locator('#table-density')).toHaveValue('compact')
      await expect(page.locator('main')).toHaveAttribute('data-table-density', 'compact')
      for (const size of [10, 20, 50, 100]) {
        await page.goto('/account/preferences')
        await page.locator('#default-page-size').selectOption(String(size))
        await page.reload()
        await expect(page.locator('#default-page-size')).toHaveValue(String(size))
        const read = waitForApi(page, {
          path: '/entity-types/page',
          query: { page_size: String(size) },
        })
        await page.goto('/ontology/entity-types?q=' + resource.name)
        await responseData(await read)
        await expect(page.locator('main .ui-pagination select')).toHaveValue(String(size))
        // No list size has been chosen yet; default changes remain the fallback.
      }
      const picker = page.locator('main .ui-pagination select')
      const listChanged = waitForApi(page, {
        path: '/entity-types/page',
        query: { page_size: '50' },
      })
      await picker.selectOption('50')
      await responseData(await listChanged)
      await page.goto('/account/preferences')
      await page.locator('#default-page-size').selectOption('10')
      const preferred = waitForApi(page, { path: '/entity-types/page', query: { page_size: '50' } })
      await page.goto('/ontology/entity-types?q=' + resource.name)
      await responseData(await preferred)
      await expect(picker).toHaveValue('50')
      const url = waitForApi(page, { path: '/entity-types/page', query: { page_size: '20' } })
      await page.goto('/ontology/entity-types?q=' + resource.name + '&page_size=20')
      await responseData(await url)
      await expect(picker).toHaveValue('20')
      const persistedUrl = waitForApi(page, {
        path: '/entity-types/page',
        query: { page_size: '20' },
      })
      await page.reload()
      await responseData(await persistedUrl)
      await expect(picker).toHaveValue('20')
      await expect(page.locator('main')).toHaveAttribute('data-table-density', 'compact')
      await expect(page.locator('main [data-slot="table-cell"]').first()).toHaveCSS(
        'padding-top',
        '8px',
      )
      await page.goto('/account/preferences')
      await page.locator('#table-density').selectOption('comfortable')
      const comfortable = waitForApi(page, {
        path: '/entity-types/page',
        query: { page_size: '20' },
      })
      await page.goto('/ontology/entity-types?q=' + resource.name + '&page_size=20')
      await responseData(await comfortable)
      await expect(page.locator('main')).toHaveAttribute('data-table-density', 'comfortable')
      await expect(page.locator('main [data-slot="table-cell"]').first()).toHaveCSS(
        'padding-top',
        '12px',
      )
      await page.reload()
      await expect(page.locator('main [data-slot="table-cell"]').first()).toHaveCSS(
        'padding-top',
        '12px',
      )
    })

    test('test_preferences_storage_failure_keeps_density_and_size_in_memory @account @fault-injection', async ({
      page,
      account,
    }) => {
      // Fail only preference storage. Auth/locale storage remains real so this tests the intended boundary.
      await page.addInitScript(() => {
        const blocked = new Set(['kg-table-density', 'kg-default-page-size', 'kg-list-page-sizes'])
        const get = Storage.prototype.getItem
        const set = Storage.prototype.setItem
        Storage.prototype.getItem = function (key) {
          if (blocked.has(key))
            throw new DOMException('Preference storage unavailable', 'SecurityError')
          return get.call(this, key)
        }
        Storage.prototype.setItem = function (key, value) {
          if (blocked.has(key))
            throw new DOMException('Preference storage unavailable', 'SecurityError')
          return set.call(this, key, value)
        }
      })
      await login(page, account)
      await page.goto('/account/preferences')
      await expect(page.locator('#table-density')).toHaveValue('compact')
      await expect(page.locator('#default-page-size')).toHaveValue('20')
      await page.locator('#table-density').selectOption('comfortable')
      await page.locator('#default-page-size').selectOption('100')
      await page
        .locator('.account-nav')
        .getByRole('link', { name: zh.account.profile, exact: true })
        .click()
      await page
        .locator('.account-nav')
        .getByRole('link', { name: zh.account.preferences, exact: true })
        .click()
      await expect(page.locator('#table-density')).toHaveValue('comfortable')
      await expect(page.locator('#default-page-size')).toHaveValue('100')
      await expect(page.locator('main')).toHaveAttribute('data-table-density', 'comfortable')
    })

    test('test_preferences_theme_language_document_form_and_identity_survive_reload @account @real-api', async ({
      page,
      account,
      identity,
    }) => {
      const resource = await createType(identity.api)
      await login(page, account)
      await page.goto('/account/preferences')
      await expect(page.locator('#theme-mode')).toHaveValue('light')
      await expect(page.locator('html')).not.toHaveAttribute('data-theme', 'dark')
      const icon = page.locator('.app-header .root-separator')
      await expect(icon).toBeVisible()
      const lightStroke = await icon.evaluate((node) => getComputedStyle(node).stroke)
      for (const theme of ['dark', 'light']) {
        await page.locator('#theme-mode').selectOption(theme)
        if (theme === 'dark')
          await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
        else await expect(page.locator('html')).not.toHaveAttribute('data-theme', 'dark')
        await page.reload()
        await expect(page.locator('#theme-mode')).toHaveValue(theme)
        await expect(icon).toBeVisible()
        if (theme === 'dark') {
          await expect
            .poll(() => icon.evaluate((node) => getComputedStyle(node).stroke))
            .not.toBe(lightStroke)
        } else {
          await expect
            .poll(() => icon.evaluate((node) => getComputedStyle(node).stroke))
            .toBe(lightStroke)
        }
        for (const [locale, copy] of [
          ['en-US', en],
          ['zh-CN', zh],
        ] as const) {
          await page.locator('#locale-mode').selectOption(locale)
          await expect(page.locator('html')).toHaveAttribute('lang', locale)
          await expect(page.locator('.page-header h1')).toHaveText(copy.account.preferences)
          await expect(page.locator('.app-header .breadcrumbs')).toContainText(
            copy.account.preferences,
          )
          await expect(page.locator('.app-header .workspace-label')).toHaveText(copy.app.title)
          await expect(
            page
              .locator('.app-sider')
              .getByRole('button', { name: copy.page.dashboard, exact: true }),
          ).toBeVisible()
          await expect(icon).toBeVisible()
          await expect(icon).toHaveAttribute('aria-hidden', 'true')
          await expect(page).toHaveTitle(`${copy.account.preferences} · ${copy.app.title}`)
          await page.locator('#account-menu-trigger').click()
          await expect(
            page.getByRole('menuitem', { name: copy.account.profile, exact: true }),
          ).toBeVisible()
          await page.keyboard.press('Escape')
          await page
            .locator('.account-nav')
            .getByRole('link', { name: copy.account.profile, exact: true })
            .click()
          await expect(input(page, copy.account.displayName)).toBeVisible()
          await expect(page.locator('.identity-list')).toContainText(account.user.username)
          await expect(page.locator('.identity-list')).toContainText(account.user.email)
          await page.goto(`/ontology/entity-types/${resource.id}`)
          await expect(page.locator('.page-header')).toContainText(resource.name)
          await expect(page.locator('main')).toContainText(resource.iri)
          expect(new URL(page.url()).pathname).toBe(`/ontology/entity-types/${resource.id}`)
          if (locale === 'en-US')
            await expect(
              page
                .locator('main')
                .getByText(copy.enumDictionaries.untranslated, { exact: true })
                .first(),
            ).toBeVisible()
          await page.goto('/account/preferences')
          await page.reload()
          await expect(page.locator('#locale-mode')).toHaveValue(locale)
          await expect(page.locator('#theme-mode')).toHaveValue(theme)
          await expect(page.locator('html')).toHaveAttribute('lang', locale)
        }
      }
    })

    test('test_preferences_multi_tabs_toggle_keeps_role_permissions @account @real-api', async ({
      page,
      account,
    }) => {
      await login(page, account)
      await page.goto('/account/preferences')
      const toggle = page.getByRole('switch', { name: zh.preferences.multiTabs, exact: true })
      await expect(toggle).toBeChecked()
      await toggle.click()
      await expect(toggle).not.toBeChecked()
      await expect(page.locator('.workspace-tabs')).toHaveCount(0)
      await toggle.click()
      await expect(toggle).toBeChecked()
      await expect(page.locator('.workspace-tabs')).toBeVisible()
      await page.reload()
      await expect(toggle).toBeChecked()
      if (role !== 'ADMIN') {
        await expect(page.locator('.app-sider')).not.toContainText(zh.page.systemUsers)
        await expect(
          page
            .locator('.app-sider')
            .getByRole('button', { name: zh.page.systemUsers, exact: true }),
        ).toHaveCount(0)
        await page.goto('/system/users')
        await expect(page).toHaveURL(/\/forbidden(?:\?|$)/)
        await expect(page.locator('#main-content')).not.toContainText(account.user.email)
      }
    })

    for (const [route, heading] of [
      ['profile', zh.account.profile],
      ['security', zh.account.security],
      ['preferences', zh.account.preferences],
    ] as const) {
      test(`test_account_${route}_deep_link_reload_browser_return @account @real-api`, async ({
        page,
        account,
      }) => {
        await login(page, account)
        await page.goto('/account/' + route)
        await expect(page.locator('.page-header h1')).toHaveText(heading)
        if (route !== 'preferences')
          await expect(page.locator('.identity-list')).toContainText(account.user.username)
        const opposite = route === 'profile' ? 'security' : 'profile'
        await page
          .locator('.account-nav')
          .getByRole('link', {
            name: opposite === 'profile' ? zh.account.profile : zh.account.security,
            exact: true,
          })
          .click()
        await expect(page).toHaveURL(new RegExp('/account/' + opposite + '$'))
        await page.goBack()
        await expect(page).toHaveURL(new RegExp('/account/' + route + '$'))
        await page.reload()
        await expect(page.locator('.page-header h1')).toHaveText(heading)
        await expect(page).toHaveURL(new RegExp('/account/' + route + '$'))
      })
    }
  })
}

for (const [route, heading] of [
  ['login', zh.auth.loginTitle],
  ['register', zh.auth.registerTitle],
  ['forgot-password', zh.auth.forgotTitle],
  ['reset-password', zh.auth.resetTitle],
] as const) {
  test(`test_public_${route.replaceAll('-', '_')}_deep_link_reload_browser_return @account @real-api`, async ({
    page,
  }) => {
    await page.goto('/' + route)
    await expect(page.locator('.auth-flow h1')).toHaveText(heading)
    await page.reload()
    await expect(page.locator('.auth-flow h1')).toHaveText(heading)
    if (route === 'login') {
      await page.getByRole('link', { name: zh.auth.forgot, exact: true }).click()
      await expect(page).toHaveURL(/\/forgot-password$/)
    } else {
      await page.getByRole('link', { name: zh.auth.toLogin, exact: true }).click()
      await expect(page).toHaveURL(/\/login$/)
    }
    await page.goBack()
    await expect(page).toHaveURL(new RegExp('/' + route + '$'))
    await expect(page.locator('.auth-flow h1')).toHaveText(heading)
  })
}

for (const role of ['ADMIN', 'EDITOR'] as const) {
  test.describe(`${role} retained draft`, () => {
    test.use({ role })
    test('test_hidden_entity_draft_cancel_busy_disable_then_reenable @account @fault-injection', async ({
      page,
      account,
      identity,
      network,
    }) => {
      const resource = await createType(identity.api)
      await login(page, account)
      await page.goto('/ontology/entity-types?q=' + resource.name)
      await page
        .getByRole('row')
        .filter({ hasText: resource.name })
        .getByRole('button', { name: zh.common.view, exact: true })
        .click()
      await page
        .locator('.page-header')
        .getByRole('button', { name: zh.common.edit, exact: true })
        .click()
      const dialog = page.getByRole('dialog')
      const draftInput = dialog.getByRole('textbox').nth(1)
      await draftInput.fill('Account hidden draft')
      await page.goBack()
      await page.locator('#account-menu-trigger').click()
      await page.getByRole('menuitem', { name: zh.account.preferences, exact: true }).click()
      const toggle = page.getByRole('switch', { name: zh.preferences.multiTabs, exact: true })
      page.once('dialog', (event) => event.dismiss())
      await toggle.click()
      await expect(toggle).toBeChecked()
      await expect(page.locator('.workspace-tabs')).toContainText('●')
      await page.locator('.workspace-tab-link').filter({ hasText: resource.name }).click()
      await expect(dialog).toBeVisible()
      await expect(draftInput).toHaveValue('Account hidden draft')
      const hold = await network.hold({ path: `/entity-types/${resource.id}`, method: 'PUT' })
      const saved = waitForApi(page, { path: `/entity-types/${resource.id}`, method: 'PUT' })
      try {
        await dialog.getByRole('button', { name: zh.common.save, exact: true }).click()
        await expect.poll(hold.hits).toBe(1)
        // The saving modal correctly blocks pointer interaction with the header.
        // Browser Back remains a real navigation attempt while the request is held.
        await page.goBack()
        await expect(page).toHaveURL(
          (url) => url.pathname === `/ontology/entity-types/${resource.id}`,
        )
        await expect(dialog).toBeVisible()
        await expect(draftInput).toHaveValue('Account hidden draft')
        await expect(page.locator('.workspace-tabs')).toBeVisible()
        await expect(page.locator('.workspace-tab.is-active .workspace-tab-close')).toBeDisabled()
      } finally {
        hold.release()
      }
      await responseData(await saved)
      await expect(dialog).toHaveCount(0)
      await page
        .locator('.page-header')
        .getByRole('button', { name: zh.common.edit, exact: true })
        .click()
      await draftInput.fill('Account draft to discard explicitly')
      await page.goBack()
      await expect(page).toHaveURL(/\/account\/preferences$/)
      page.once('dialog', (event) => event.accept())
      await toggle.click()
      await expect(toggle).not.toBeChecked()
      await expect(page.locator('.workspace-tabs')).toHaveCount(0)
      await toggle.click()
      await expect(toggle).toBeChecked()
      await expect(page.locator('.workspace-tab')).toHaveCount(1)
    })
  })
}

browserTest(
  'test_https_missing_locks_and_unavailable_storage_send_no_credentials @account @https @fault-injection',
  async ({ browser, baseURL }) => {
    browserTest.skip(
      !baseURL?.startsWith('https://'),
      'BLOCKED: needs the existing HTTPS browser-session service with VITE_BROWSER_SESSION=true and testMatch including this file',
    )
    for (const capability of ['locks', 'storage'] as const) {
      const context = await browser.newContext({
        baseURL,
        locale: 'zh-CN',
        ignoreHTTPSErrors: true,
      })
      try {
        const page = await context.newPage()
        await page.addInitScript((failure) => {
          if (failure === 'locks') Object.defineProperty(navigator, 'locks', { value: undefined })
          else {
            const get = Storage.prototype.getItem
            Storage.prototype.getItem = function (key) {
              if (key === 'kg-browser-session-generation')
                throw new DOMException('Session storage unavailable', 'SecurityError')
              return get.call(this, key)
            }
          }
        }, capability)
        const credentials: string[] = []
        const errors: string[] = []
        page.on('pageerror', (error) => errors.push(error.message))
        page.on('request', (request) => {
          if (
            request.method() === 'POST' &&
            /\/auth\/(browser\/)?(?:login|register)$/.test(new URL(request.url()).pathname)
          )
            credentials.push(request.url())
        })
        await page.goto('/login')
        await expect(page.getByRole('button', { name: zh.auth.login, exact: true })).toBeDisabled()
        await expect(page.locator('.auth-flow [role="alert"]')).toContainText(
          capability === 'locks'
            ? zh.errors.BROWSER_SESSION.LOCKS_REQUIRED
            : zh.errors.BROWSER_SESSION.STORAGE_REQUIRED,
        )
        await page.reload()
        await expect(page.getByRole('button', { name: zh.auth.login, exact: true })).toBeDisabled()
        expect(credentials).toEqual([])
        expect(errors).toEqual([])
      } finally {
        await context.close()
      }
    }
  },
)
