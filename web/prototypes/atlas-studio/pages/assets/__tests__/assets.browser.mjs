/* eslint-disable no-console -- Command-line checks report their verification results. */
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'

import { chromium, expect } from '@playwright/test'

// Standalone, in-memory prototype verification. It does not use production E2E fixtures.
const output = '/private/tmp/atlas-assets-browser'
await mkdir(output, { recursive: true })
const browser = await chromium.launch({ headless: true })
const page = await browser.newPage({
  viewport: { width: 1440, height: 900 },
  bypassCSP: process.argv.includes('--bypass-csp'),
})
page.setDefaultTimeout(8000)
const errors = []
const businessRequests = []
page.on('pageerror', (error) => errors.push(error.message))
page.on('request', (request) => {
  if (['xhr', 'fetch'].includes(request.resourceType())) businessRequests.push(request.url())
})
const main = page.locator('#main-content')
async function go(path) {
  await page.evaluate((value) => {
    location.hash = value
  }, path)
  await page.waitForTimeout(180)
}
async function scenario(value, role = 'admin') {
  await page.getByRole('button', { name: '原型演示', exact: true }).click()
  const dialog = page
    .getByRole('dialog')
    .filter({ has: page.getByRole('heading', { name: '原型演示', exact: true }) })
  await dialog.locator(`input[name="review-scenario"][value="${value}"]`).check()
  await dialog.locator(`input[name="review-role"][value="${role}"]`).check()
  await dialog.getByRole('button', { name: '应用场景', exact: true }).click()
}
const results = []
try {
  await page.goto('http://127.0.0.1:4317/#/ontology/entity-types')
  await main.getByRole('heading', { name: '实体类型库', exact: true }).waitFor()
  const search = main.getByRole('textbox', { name: '搜索名称、标识或业务域' })
  await search.fill('Employee')
  await expect(main.locator('tbody tr')).toHaveCount(1)
  await main.getByRole('button', { name: '查看员工', exact: true }).click()
  await main.getByRole('button', { name: '编辑属性', exact: true }).click()
  const property = main.locator('#property-name-employee_id')
  await property.fill('')
  await main.getByRole('button', { name: '保存 2.4 草稿', exact: true }).first().click()
  await expect(main.getByRole('alert')).toContainText('机读名不能为空')
  await expect(property).toHaveValue('')
  await property.fill('employee_id')
  await property.locator('xpath=ancestor::tr').locator('input').nth(1).fill('员工唯一标识')
  await main.getByRole('button', { name: '添加属性', exact: true }).click()
  const newRow = main.locator('tbody tr').last()
  await newRow.locator('input').nth(0).fill('prototype_code')
  await newRow.locator('input').nth(1).fill('原型测试编码')
  await main.getByRole('button', { name: '保存 2.4 草稿', exact: true }).first().click()
  await expect(main.locator('.editable-table')).toHaveCount(0)
  await expect(main.locator('tbody')).toContainText('员工唯一标识')
  await expect(main.locator('tbody')).toContainText('prototype_code')
  await main.locator('.version-select select').selectOption('frozen')
  await expect(main.locator('tbody tr')).toHaveCount(6)
  await expect(main.locator('tbody')).not.toContainText('prototype_code')
  await main.locator('.version-select select').selectOption('draft')
  await expect(main.locator('tbody tr')).toHaveCount(7)
  results.push(
    'Employee: empty-name validation retains input; correction saves seven shared properties; frozen 2.3 retains six',
  )

  await main.getByRole('tab', { name: '基本信息', exact: true }).click()
  await main.getByRole('button', { name: '企业知识本体', exact: true }).click()
  await expect(page).toHaveURL(/ontology\/designer/)
  await go('/extraction?mapping=map-employees')
  await expect(
    main
      .locator('select')
      .filter({ has: page.locator('option[value="prototype_code"]') })
      .first(),
  ).toBeVisible()
  results.push(
    'Shared metadata: property saved on Employee appears in mapping target options after navigation',
  )
  await go('/ontology/entity-types/Employee')
  await main.getByRole('button', { name: '编辑属性', exact: true }).click()
  await main.locator('#property-name-email').fill('email_unsaved')
  await page.getByRole('button', { name: '返回列表', exact: true }).click()
  const leave = page
    .getByRole('dialog')
    .filter({ has: page.getByRole('heading', { name: '有尚未保存的修改', exact: true }) })
  await expect(leave).toBeVisible()
  await leave.getByRole('button', { name: '继续编辑', exact: true }).click()
  await expect(main.locator('#property-name-email')).toHaveValue('email_unsaved')
  await page.getByRole('button', { name: '返回列表', exact: true }).click()
  await leave.getByRole('button', { name: '放弃修改', exact: true }).click()
  await expect(search).toHaveValue('Employee')
  await expect(main.locator('tbody tr')).toHaveCount(1)
  results.push(
    'Draft guard: stay retains input; discard returns to list with its search retained without KeepAlive',
  )

  await search.fill('')
  await main.getByRole('button', { name: '新建资源', exact: true }).click()
  let dialog = page
    .getByRole('dialog')
    .filter({ has: page.getByRole('heading', { name: '新建 · 实体类型库', exact: true }) })
  await dialog.getByRole('button', { name: '创建草稿', exact: true }).click()
  await expect(dialog).toContainText('显示名不能为空')
  await dialog.locator('#asset-name').fill('PrototypeSkill')
  await dialog.locator('#asset-label').fill('原型技能')
  await dialog.locator('#asset-en-label').fill('Prototype skill')
  await dialog.getByRole('button', { name: '创建草稿', exact: true }).click()
  const created = main.locator('tbody tr').filter({ hasText: 'PrototypeSkill' })
  await expect(created).toContainText('草稿')
  await created.getByRole('checkbox').check()
  await main.getByRole('button', { name: '归档草稿', exact: true }).click()
  dialog = page
    .getByRole('dialog')
    .filter({ has: page.getByRole('heading', { name: '归档草稿', exact: true }) })
  await dialog.getByRole('button', { name: '确认归档', exact: true }).click()
  await main.getByRole('combobox', { name: '按状态筛选', exact: true }).selectOption('ARCHIVED')
  await expect(main.locator('tbody tr')).toHaveCount(1)
  await expect(main.locator('tbody')).toContainText('PrototypeSkill')
  results.push(
    'Resource creation validates required fields, creates a draft and archives it without deleting published assets',
  )

  const lists = [
    ['/ontology/namespaces', '命名空间', '基础 IRI'],
    ['/ontology/relation-types', '关系类型库', '起点实体'],
    ['/ontology/domains', '业务域', '上级业务域'],
    ['/governance/enum-dictionaries', '枚举词典', '枚举项'],
    ['/governance/templates', '装配模板', '基准版本'],
    ['/ontology/ontologies', '本体库', '引用版本'],
  ]
  for (const [path, title, field] of lists) {
    await go(path)
    await expect(main.getByRole('heading', { name: title, exact: true })).toBeVisible()
    await expect(main.getByRole('columnheader', { name: field, exact: true })).toBeVisible()
  }
  results.push('All seven lists render domain-specific columns')
  for (const path of ['/governance/clauses', '/governance/rules']) {
    await go(path)
    const headings = await main.locator('thead th').allTextContents()
    assert.equal(headings.filter((text) => text === '校验状态').length, 1)
    assert.equal(headings.filter((text) => text === '版本').length, 1)
    assert.ok(!headings.some((text) => text.includes('p.assets.')))
  }
  await go('/ontology/relation-types/WorksIn')
  await main.getByRole('tab', { name: '关系', exact: true }).click()
  await main.getByRole('button', { name: 'Employee', exact: true }).click()
  await expect(page).toHaveURL(/entity-types\/Employee/)
  await main.getByRole('tab', { name: '约束', exact: true }).click()
  await main.getByRole('button', { name: '查看规则', exact: true }).first().click()
  await expect(page).toHaveURL(/governance\/rules/)
  dialog = page
    .getByRole('dialog')
    .filter({ has: page.getByRole('heading', { name: '必填属性完整性', exact: true }) })
  await dialog.getByRole('button', { name: '查看引用来源', exact: true }).click()
  await expect(page.getByRole('dialog')).toContainText('这是模拟条款摘录')
  await page.getByRole('dialog').getByRole('button', { name: '关闭', exact: true }).first().click()
  await main.getByRole('button', { name: '本地配置检查', exact: true }).click()
  await expect(main.locator('tbody tr').filter({ hasText: '标识值唯一性' })).toContainText('未运行')
  await expect(main.locator('tbody tr').filter({ hasText: '必填属性完整性' })).toContainText('通过')
  results.push(
    'Relationship endpoints and constraint links navigate correctly; simulated checks keep uniqueness NOT_RUN',
  )

  await go('/governance/export')
  await main.locator('#export-version').selectOption('2.3')
  await main.getByRole('button', { name: '生成预览', exact: true }).first().click()
  dialog = page
    .getByRole('dialog')
    .filter({ has: page.getByRole('heading', { name: '导出预览', exact: true }) })
  await expect(dialog.locator('pre')).not.toContainText('prototype_code')
  const downloaded = page.waitForEvent('download')
  await dialog.getByRole('button', { name: '下载文件', exact: true }).click()
  assert.equal((await downloaded).suggestedFilename(), 'enterprise-2.3.jsonld')
  await dialog.getByRole('button', { name: '关闭', exact: true }).first().click()
  await main.locator('#export-version').selectOption('draft')
  await main.getByRole('button', { name: '生成预览', exact: true }).first().click()
  await expect(dialog.locator('pre')).toContainText('prototype_code')
  await dialog.getByRole('button', { name: '关闭', exact: true }).first().click()
  await main.getByRole('button', { name: '冻结 2.4 模拟快照', exact: true }).click()
  await page
    .getByRole('dialog')
    .getByRole('button', { name: '确认冻结模拟版本', exact: true })
    .click()
  await expect(main.locator('#export-version')).toHaveValue('2.4')
  await main.locator('#exchange-format').selectOption('turtle')
  await main.getByRole('button', { name: '生成预览', exact: true }).first().click()
  await expect(dialog.locator('pre')).toContainText('sh:path ent:employee_id')
  await expect(dialog.locator('pre')).toContainText('sh:minCount 1')
  await dialog.getByRole('button', { name: '关闭', exact: true }).first().click()
  results.push(
    'Exports contain the chosen frozen/draft content, download a file and freeze a separate 2.4 snapshot',
  )

  await go('/ontology/entity-types')
  await main.getByRole('combobox', { name: '按状态筛选', exact: true }).selectOption('')
  await scenario('many')
  await main.getByRole('button', { name: '下一页', exact: true }).click()
  await expect(main.locator('.list-footer')).toContainText('2 /')
  await main.getByRole('button', { name: '显示列', exact: true }).click()
  await main
    .locator('.column-picker label')
    .filter({ hasText: '维护者' })
    .getByRole('checkbox')
    .check()
  await expect(main.getByRole('columnheader', { name: '维护者', exact: true })).toBeVisible()
  await scenario('partial')
  await main.getByRole('button', { name: '查看员工', exact: true }).click()
  await main.getByRole('button', { name: '编辑属性', exact: true }).click()
  await main.locator('#property-name-email').fill('email_retry')
  await main.getByRole('button', { name: '保存 2.4 草稿', exact: true }).first().click()
  await expect(main.getByRole('alert')).toContainText('模拟保存失败')
  await expect(main.locator('#property-name-email')).toHaveValue('email_retry')
  await main.getByRole('button', { name: '取消', exact: true }).click()
  await leave.getByRole('button', { name: '放弃修改', exact: true }).click()
  await scenario('data', 'viewer')
  await expect(main.getByRole('button', { name: '编辑属性', exact: true })).toHaveCount(0)
  results.push(
    'Many-record pagination and columns work; simulated failure retains input; viewer has no management button',
  )
  await scenario('data', 'admin')
  await main.getByRole('button', { name: '编辑属性', exact: true }).click()
  await page.screenshot({ path: `${output}/editor-1440.png`, fullPage: true })
  await page.getByRole('button', { name: '切换浅色或深色主题', exact: true }).click()
  await page.waitForTimeout(250) // Let the 170–220ms theme transition finish before visual capture.
  await page.screenshot({ path: `${output}/editor-dark-1440.png`, fullPage: true })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.waitForTimeout(250)
  assert.ok(
    await page.locator('.sidebar').evaluate((e) => e.getBoundingClientRect().right <= 0),
    'Mobile sidebar is off-canvas',
  )
  await page.screenshot({ path: `${output}/editor-narrow.png`, fullPage: true })
  assert.ok(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    'No document-wide horizontal overflow',
  )
  await page.setViewportSize({ width: 1440, height: 900 })
  await main.getByRole('button', { name: '取消', exact: true }).click()
  await page.getByRole('button', { name: '切换语言', exact: true }).click()
  assert.ok(
    !(await main.innerText()).includes('p.assets.'),
    'English page has no untranslated asset key',
  )
  assert.deepEqual(errors, [])
  assert.deepEqual(businessRequests, [])
  results.push(
    'Desktop/dark/narrow rendering captured; no global horizontal overflow, asset key leak, page error or business fetch',
  )
  console.log(
    JSON.stringify(
      { result: 'PASS', bypassCSP: process.argv.includes('--bypass-csp'), results, output },
      null,
      2,
    ),
  )
} catch (error) {
  await page.screenshot({ path: `${output}/failure.png`, fullPage: true }).catch(() => {})
  console.error(
    JSON.stringify(
      { result: 'FAILED', completed: results, error: String(error), pageErrors: errors },
      null,
      2,
    ),
  )
  process.exitCode = 1
} finally {
  await browser.close()
}
