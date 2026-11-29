import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

import { expect, test as plainTest } from '@playwright/test'
import type { Page } from '@playwright/test'

import { ADMIN, loginAsAdmin } from './admin'
import { expectNoPageOverflow, responseData, test } from './ui-redesign-fixtures'

const phase = process.env.KG_DESIGN_PHASE ?? 'before'
const root = process.env.KG_DESIGN_EVIDENCE_DIR!
const scenarioFile = join(process.env.KG_E2E_TEMP_DIR!, 'interaction-unification.json')
type Family = {
  name: string
  path: string
  width: number
  theme: 'light' | 'dark'
  locale?: string
  create?: boolean
}
type Scenario = { families: Family[]; dataset: Record<string, unknown>; sha256: string }

async function capture(page: Page, scenario: Scenario) {
  const output = join(root, phase)
  await mkdir(output, { recursive: true })
  const observations = []
  for (const family of scenario.families) {
    await page.setViewportSize({ width: family.width, height: 960 })
    await page.evaluate(({ theme, locale }) => {
      localStorage.setItem('kg-theme-mode', theme)
      localStorage.setItem('kg-locale', locale ?? 'zh-CN')
    }, family)
    await page.goto(family.path)
    await expect(page.locator('h1').first()).toBeVisible()
    await page.waitForLoadState('networkidle')
    if (family.create) {
      await page.getByRole('button', { name: '创建', exact: true }).click()
      await expect(page.getByRole('dialog')).toBeVisible()
    }
    await page.evaluate(() => document.fonts.ready)
    await expectNoPageOverflow(page)
    expect(await page.evaluate(() => document.documentElement.dataset.theme ?? 'light')).toBe(
      family.theme,
    )
    await page.screenshot({ path: join(output, family.name + '.png'), animations: 'disabled' })
    observations.push({
      ...family,
      ...(await page.evaluate(() => ({
        width: innerWidth,
        documentWidth: document.documentElement.scrollWidth,
        locale: document.documentElement.lang,
        theme: document.documentElement.dataset.theme ?? 'light',
      }))),
    })
  }
  await writeFile(
    join(output, 'manifest.json'),
    JSON.stringify(
      {
        phase,
        evidenceMode: 'real-api-isolated-database',
        datasetSha256: scenario.sha256,
        observations,
      },
      null,
      2,
    ) + '\n',
  )
}

if (phase === 'before') {
  test('capture interaction baseline with a reusable isolated dataset', async ({
    signedIn: page,
    routeCatalog,
    identity,
  }) => {
    const { api } = identity
    const labels = ['员工', '部门', '项目', '组织', '岗位', '供应商', '采购订单', '劳动合同']
    for (const [index, label] of labels.entries()) {
      await responseData(
        await api.post('/api/v1/entity-types', {
          data: {
            namespace_id: routeCatalog.namespace.id,
            name: `InteractionExample${index}`,
            label_i18n: { 'zh-CN': label, 'en-US': `Example object ${index + 1}` },
            data_props: [],
          },
        }),
      )
    }
    const long = await responseData<{ id: number }>(
      await api.post('/api/v1/entity-types', {
        data: {
          namespace_id: routeCatalog.namespace.id,
          name: 'CrossDepartmentProjectParticipation',
          label_i18n: {
            'zh-CN': '跨部门联合研发项目参与及角色分工记录',
            'en-US': 'Cross-department research project participation and responsibilities',
          },
          data_props: [
            {
              name: 'identifier',
              datatype: 'string',
              nullable: false,
              label_i18n: { 'zh-CN': '业务编号', 'en-US': 'Business identifier' },
            },
          ],
        },
      }),
    )
    const preview = `/ontology/entity-types?preview=${long.id}`
    const families: Family[] = []
    for (const theme of ['light', 'dark'] as const) {
      for (const [name, path] of [
        ['entity-list', '/ontology/entity-types'],
        ['entity-selected', preview],
        ['relations', '/ontology/relation-types'],
        ['sources', '/datasources'],
        ['profile', '/account/profile'],
        ['dashboard', '/'],
      ])
        families.push({ name: `${name}-${theme}-1440`, path: path!, theme, width: 1440 })
    }
    for (const width of [1280, 768, 390])
      families.push({
        name: `entity-selected-light-${width}`,
        path: preview,
        theme: 'light',
        width,
      })
    families.push({
      name: 'entity-create-light-1440',
      path: '/ontology/entity-types',
      theme: 'light',
      width: 1440,
      create: true,
    })
    families.push({
      name: 'entity-selected-en-dark-1440',
      path: preview,
      theme: 'dark',
      width: 1440,
      locale: 'en-US',
    })
    const dataset: Record<string, unknown> = {}
    for (const path of [
      '/entity-types?page=1&page_size=100',
      '/relations?page=1&page_size=100',
      '/datasources',
    ]) {
      dataset[path] = await responseData(await api.get('/api/v1' + path))
    }
    const sha256 = createHash('sha256').update(JSON.stringify(dataset)).digest('hex')
    const scenario = { families, dataset, sha256 }
    await writeFile(scenarioFile, JSON.stringify(scenario, null, 2) + '\n')
    await mkdir(root, { recursive: true })
    await writeFile(join(root, 'scenario.json'), JSON.stringify(scenario, null, 2) + '\n')
    await capture(page, scenario)
  })
} else {
  plainTest('capture unified interactions with the same isolated dataset', async ({ page }) => {
    const scenario = JSON.parse(await readFile(scenarioFile, 'utf8')) as Scenario
    await loginAsAdmin(page)
    const tokens = await responseData<{ access_token: string }>(
      await page.request.post('/api/v1/auth/login', { data: ADMIN }),
    )
    for (const [path, expected] of Object.entries(scenario.dataset)) {
      const actual = await responseData(
        await page.request.get('/api/v1' + path, {
          headers: { Authorization: 'Bearer ' + tokens.access_token },
        }),
      )
      expect(actual, 'Same API dataset: ' + path).toEqual(expected)
    }
    await capture(page, scenario)
  })
}
