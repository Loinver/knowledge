import { mkdirSync } from 'node:fs'

import {
  capture,
  expect,
  expectNoPageOverflow,
  getData,
  settleApi,
  test,
} from './ui-redesign-fixtures'

test('modeling and published mapping keep object identity, fields and frozen context visible @workbench @real-api', async ({
  signedIn: page,
  routeCatalog: data,
  identity,
  evidence,
}, info) => {
  mkdirSync('/tmp/knowledge-workbench-evidence', { recursive: true })
  await page.goto(`/ontology/designer?ontology=${data.ontology.id}`)
  await expect(
    page.getByRole('heading', { level: 1, name: data.ontology.label_i18n['zh-CN'] }),
  ).toBeVisible()
  await page
    .locator('.pool-item')
    .filter({ hasText: data.published.label_i18n['zh-CN'] })
    .first()
    .click()
  await expect(page.locator('.inspect-props')).toContainText('名称')
  await expect(page.locator('.inspect-props')).toContainText('必填')
  for (const width of [1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 })
    await expectNoPageOverflow(page)
    const canvas = await page.locator('.canvas').boundingBox()
    expect(canvas!.width).toBeGreaterThan(600)
    expect(canvas!.height).toBeGreaterThan(580)
    await settleApi(page, evidence)
    await page.screenshot({ path: `/tmp/knowledge-workbench-evidence/designer-${width}.png` })
  }
  const mapping = await getData<{ name: string }>(identity.api, `/mappings/${data.mappingId}`)
  await page.goto(`/extraction?mapping=${data.mappingId}`)
  await expect(page.getByRole('heading', { level: 1, name: mapping.name })).toBeVisible()
  await expect(page.locator('.mapping-context-bar')).toContainText('冻结本体 v1')
  await expect(page.locator('.mapping-object-state')).toContainText('不能在此编辑')
  await page.locator('.wizard-step').nth(2).click()
  await expect(page.locator('.frozen-mapping')).toContainText(data.published.name)
  await expect(page.locator('.frozen-mapping')).toContainText('name')
  for (const width of [1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 })
    await expectNoPageOverflow(page)
    await page.screenshot({ path: `/tmp/knowledge-workbench-evidence/mapping-${width}.png` })
  }
  await capture(
    page,
    info,
    evidence,
    'mapping-frozen-context',
    'published mapping keeps the frozen ontology and field matrix',
  )
})
