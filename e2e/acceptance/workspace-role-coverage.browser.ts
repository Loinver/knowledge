import { execFileSync } from 'node:child_process'
import { readFileSync, realpathSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join, resolve, sep } from 'node:path'

import type { Page } from '@playwright/test'

import {
  attachJson,
  capture,
  expect,
  getData,
  responseData,
  settleApi,
  test,
  uniqueName,
} from '../ui-redesign-fixtures'

const copy = JSON.parse(readFileSync(resolve('web/src/locales/zh-CN.json'), 'utf8'))

async function preferences(page: Page) {
  await page.locator('#account-menu-trigger').click()
  await page.getByRole('menuitem', { name: copy.account.preferences, exact: true }).click()
  await expect(page).toHaveURL(/\/account\/preferences$/)
}

for (const role of ['ADMIN', 'EDITOR', 'VIEWER'] as const) {
  test.describe(`workspace acceptance ${role}`, () => {
    test.use({ role })
    test('test_workspace_keyboard_overflow_and_narrow_preference_contract', async ({
      signedIn: page,
      identity,
      entityCatalog,
      evidence,
    }, info) => {
      const prefix = uniqueName('TabAcceptance')
      const created: Array<{ id: number; name: string; label: string }> = []
      for (let index = 0; index < 11; index++) {
        const name = `${prefix}${index}`
        const label = `${index}验收长标题_${'多标签对象名称'.repeat(8)}`
        const resource = await responseData<{ id: number }>(
          await identity.api.post('/api/v1/entity-types', {
            data: {
              namespace_id: entityCatalog.namespace.id,
              name,
              label_i18n: { 'zh-CN': label, 'en-US': name },
            },
          }),
        )
        created.push({ ...resource, name, label })
      }
      // Fixture creation is auxiliary; all navigation and preferences use the UI.
      await page.goto('/ontology/entity-types?q=' + prefix)
      for (const resource of created) {
        await page
          .getByRole('row')
          .filter({ has: page.getByText(resource.name, { exact: true }) })
          .getByRole('button', { name: '查看', exact: true })
          .click()
        await expect(page.locator('.page-header')).toContainText(resource.label)
        await page.goBack()
      }
      const tabs = page.locator('.workspace-tab-link')
      await expect(tabs).toHaveCount(12)
      await tabs.first().focus()
      await tabs.first().press('ArrowRight')
      await expect(tabs.nth(1)).toBeFocused()
      await tabs.nth(1).press('Enter')
      await expect(page).toHaveURL(
        (url) =>
          url.pathname === `/ontology/entity-types/${created[0]!.id}` &&
          url.searchParams.get('q') === prefix,
      )
      await tabs.nth(1).press('End')
      await expect(tabs.last()).toBeFocused()
      await tabs.last().press('ArrowLeft')
      await expect(tabs.nth(10)).toBeFocused()
      await tabs.nth(10).press('Home')
      await expect(tabs.first()).toBeFocused()
      await tabs.first().press('Enter')
      await expect(page).toHaveURL(
        (url) => url.pathname === '/ontology/entity-types' && url.searchParams.get('q') === prefix,
      )
      const dimensions = await tabs.evaluateAll((nodes) =>
        nodes.map((node) => ({
          top: node.getBoundingClientRect().top,
          text: node.textContent?.trim(),
          title: node.getAttribute('title'),
        })),
      )
      expect(new Set(dimensions.map((item) => item.top)).size).toBe(1)
      for (const item of dimensions) expect(item.title).toBe(item.text)
      const overflow = await page
        .locator('.workspace-tabs-scroll')
        .evaluate((node) => node.scrollWidth > node.clientWidth)
      expect(overflow).toBe(true)
      await page.getByRole('button', { name: copy.workspace.actions, exact: true }).click()
      await expect(page.getByRole('menuitem').filter({ hasText: created[10]!.label })).toBeVisible()
      await page.getByRole('menuitem').filter({ hasText: created[10]!.label }).click()
      await expect(page).toHaveURL(
        (url) =>
          url.pathname === `/ontology/entity-types/${created[10]!.id}` &&
          url.searchParams.get('q') === prefix,
      )
      await capture(
        page,
        info,
        evidence,
        'workspace-overflow',
        '12 pages; keyboard and complete long labels',
      )
      await page.getByRole('button', { name: copy.workspace.actions, exact: true }).click()
      await page.getByRole('menuitem', { name: copy.workspace.closeOthers, exact: true }).click()
      await expect(tabs).toHaveCount(1)
      await page.setViewportSize({ width: 768, height: 960 })
      await expect(page.locator('.workspace-tabs')).toBeVisible()
      await page.setViewportSize({ width: 767, height: 960 })
      await expect(page.locator('.workspace-tabs')).toHaveCount(0)
      await page.locator('#nav-toggle').click()
      await page.locator('.app-sider').getByRole('button', { name: '工作台', exact: true }).click()
      await expect(page).toHaveURL(/\/$/)
      await expect(page.locator('.dashboard .page-header h1')).toBeVisible()
      await preferences(page)
      const enabled = page.getByRole('switch', { name: copy.preferences.multiTabs, exact: true })
      await expect(enabled).toBeChecked()
      await enabled.uncheck()
      await expect(enabled).not.toBeChecked()
      await page.setViewportSize({ width: 768, height: 960 })
      await expect(page.locator('.workspace-tabs')).toHaveCount(0)
      await page.setViewportSize({ width: 767, height: 960 })
      await enabled.check()
      await expect(page.locator('.workspace-tabs')).toHaveCount(0)
      await page.setViewportSize({ width: 768, height: 960 })
      await expect(tabs).toHaveCount(1)
      await expect(tabs).toContainText(copy.account.preferences)
      await settleApi(page, evidence)
      await attachJson(info, 'workspace-contract', {
        role,
        created,
        dimensions,
        overflow,
        narrowBoundary: [767, 768],
        modeResetTabs: 1,
      })
    })
  })
}

function independentMemberCounts(): Record<string, number> {
  const directory = realpathSync(process.env.KG_E2E_TEMP_DIR!)
  expect(directory.startsWith(realpathSync(tmpdir()) + sep)).toBe(true)
  expect(basename(directory)).toMatch(/^knowledge-e2e-/)
  const result = execFileSync(
    resolve('server/.venv/bin/python'),
    [
      '-c',
      'import collections,json,sqlite3,sys; from pathlib import Path; c=sqlite3.connect(Path(sys.argv[1]).as_uri()+"?mode=ro",uri=True); print(json.dumps(dict(collections.Counter(r[0] for r in c.execute("SELECT role FROM app_user"))))); c.close()',
      join(directory, 'metadata.sqlite'),
    ],
    { encoding: 'utf8', timeout: 10_000 },
  )
  return JSON.parse(result)
}

test('test_fixed_role_capabilities_and_independent_member_totals', async ({
  signedIn: page,
  identity,
  evidence,
}, info) => {
  const expected = independentMemberCounts()
  const roles = ['ADMIN', 'EDITOR', 'VIEWER'] as const
  for (const role of roles) {
    const username = uniqueName('RoleCount')
    await responseData(
      await identity.api.post('/api/v1/users', {
        data: {
          username,
          email: `${username}@example.org`,
          password: 'Role-Matrix-Test-2026!',
          role,
        },
      }),
    )
    expected[role] = (expected[role] ?? 0) + 1
  }
  await page.goto('/system/roles')
  const rows = page.locator('.roles-page tbody tr[data-row-key]')
  await expect(rows).toHaveCount(3)
  for (const role of roles) {
    const row = rows.filter({ has: page.locator('code').getByText(role, { exact: true }) })
    await expect(row).toHaveCount(1)
    const cells = row.getByRole('cell')
    await expect(cells.nth(2)).toHaveText(String(expected[role]))
    await expect(cells.nth(3)).toHaveText(copy.common.yes)
    await expect(cells.nth(4)).toHaveText(copy.common.yes)
    await expect(cells.nth(5)).toHaveText(role === 'VIEWER' ? copy.common.no : copy.common.yes)
    await expect(cells.nth(6)).toHaveText(role === 'ADMIN' ? copy.common.yes : copy.common.no)
  }
  expect(await getData(identity.api, '/roles')).toEqual(
    roles.map((code) => ({ code, member_count: expected[code] })),
  )
  await expect(
    page.locator('.roles-page').getByRole('button', { name: /新增|创建|编辑|删除|权限点/ }),
  ).toHaveCount(0)
  await capture(
    page,
    info,
    evidence,
    'fixed-role-matrix',
    'Independent stored-user totals and three fixed capabilities',
  )
  await attachJson(info, 'role-oracle', {
    source: 'Read-only isolated app_user rows before UI request plus three explicit new users',
    expected,
    roles,
  })
  await page.locator('.roles-page').getByRole('button', { name: '用户管理', exact: true }).click()
  await expect(page).toHaveURL(/\/system\/users$/)
  await expect(page.getByRole('heading', { name: '用户管理', exact: true })).toBeVisible()
})
