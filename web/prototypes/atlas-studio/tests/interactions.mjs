/* eslint-disable no-console -- Command-line checks report their verification results. */
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'

import { chromium, expect } from '@playwright/test'

const output = '/tmp/atlas-review'
await mkdir(output, { recursive: true })
const browser = await chromium.launch({ headless: true })
const results = []
async function scenario(page, name) {
  await page.getByRole('button', { name: '原型演示', exact: true }).click()
  await page.getByRole('radio', { name, exact: true }).check()
  await page.getByRole('button', { name: '应用场景', exact: true }).click()
}
async function run(name, path, operation) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await context.newPage()
  page.setDefaultTimeout(10000)
  const errors = []
  const requests = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('request', (request) => {
    if (
      !request.url().startsWith('http://127.0.0.1:4317/') &&
      !request.url().startsWith('data:') &&
      !request.url().startsWith('blob:')
    )
      requests.push(request.url())
  })
  try {
    await page.goto(`http://127.0.0.1:4317/?flow=${encodeURIComponent(name)}#${path}`, {
      waitUntil: 'networkidle',
    })
    await expect(page.locator('h1').first()).toBeVisible()
    await operation(page)
    assert.deepEqual(errors, [], 'No uncaught browser errors')
    assert.deepEqual(requests, [], 'No external service requests')
    results.push({ name, status: 'PASS' })
    console.log(`PASS ${name}`)
  } catch (error) {
    results.push({ name, status: 'FAIL', message: error.message, errors, requests })
    console.error(`FAIL ${name}: ${error.message.slice(0, 800)}`)
    await page.screenshot({ path: `${output}/failure-${results.length}.png`, fullPage: true })
  } finally {
    await context.close()
  }
}

await run('实体属性校验保存、列表状态与离开保护', '/ontology/entity-types', async (page) => {
  await page.getByRole('button', { name: '下一页', exact: true }).click()
  await page.getByRole('button', { name: '上一页', exact: true }).click()
  await page.getByRole('textbox', { name: '搜索名称、标识或业务域', exact: true }).fill('Employee')
  await page.getByRole('button', { name: '员工', exact: true }).click()
  await page.getByRole('button', { name: '编辑属性', exact: true }).first().click()
  const identifier = page.locator('#property-name-employee_id')
  await identifier.fill('')
  await page.getByRole('button', { name: '保存 2.4 草稿', exact: true }).first().click()
  await expect(page.getByRole('alert')).toContainText('尚未保存')
  await expect(identifier).toHaveAttribute('aria-invalid', 'true')
  await identifier.fill('employee_id')
  await page.getByRole('textbox', { name: '显示名', exact: true }).first().fill('员工唯一编号')
  await page.getByRole('button', { name: '保存 2.4 草稿', exact: true }).first().click()
  await expect(page.getByText('员工唯一编号', { exact: true }).first()).toBeVisible()
  await page.getByRole('button', { name: '编辑属性', exact: true }).first().click()
  await page.locator('#property-name-employee_id').fill('employee_code')
  await page.getByRole('link', { name: '工作台', exact: true }).click()
  await expect(page.getByRole('dialog')).toContainText('有尚未保存的修改')
  await page.getByRole('button', { name: '继续编辑', exact: true }).click()
  await expect(page.locator('#property-name-employee_id')).toHaveValue('employee_code')
  await page.getByRole('link', { name: '工作台', exact: true }).click()
  await page.getByRole('button', { name: '放弃修改', exact: true }).click()
  await expect(page.locator('h1')).toContainText('上午好')
  await page.getByRole('link', { name: '实体类型库', exact: true }).click()
  await expect(
    page.getByRole('textbox', { name: '搜索名称、标识或业务域', exact: true }),
  ).toHaveValue('Employee')
  await page.getByRole('button', { name: '员工', exact: true }).click()
  await page.getByRole('tab', { name: /^属性/ }).click()
  await expect(page.getByText('employee_code', { exact: true })).toHaveCount(0)
})

await run('本体关系校验、定位、冻结与保存', '/ontology/designer', async (page) => {
  await page.getByRole('button', { name: '运行校验', exact: true }).click()
  await expect(page.getByText('违反规则', { exact: true }).first()).toBeVisible()
  const edge = page.getByRole('button', { name: /选择关系：.*隶属部门/ }).first()
  await edge.click()
  await page.locator('#relation-min').selectOption('1')
  await page.getByRole('button', { name: '运行校验', exact: true }).click()
  await expect(page.getByText('未运行', { exact: true }).first()).toBeVisible()
  await page.getByRole('button', { name: '保存草稿', exact: true }).click()
  await page.getByRole('button', { name: '查看完整报告', exact: true }).click()
  await expect(page.locator('h1')).toHaveText('校验与质量')
  await expect(page.locator('#main-content')).toContainText('A08')
  await expect(page.locator('#main-content')).toContainText('未运行')
  await page.getByRole('button', { name: '定位画布', exact: true }).first().click()
  await expect(page.locator('h1')).toHaveText('本体设计器')
  await page.getByRole('combobox', { name: '工作版本', exact: true }).selectOption('published')
  await expect(page.getByRole('button', { name: '保存草稿', exact: true })).toBeDisabled()
})

await run('数据目录、映射校验、发布、抽取与运行', '/datasources', async (page) => {
  await page.getByRole('button', { name: '数据目录', exact: true }).first().click()
  await expect(page.locator('h1')).toHaveText('数据目录')
  await page.getByRole('button', { name: '打开样例预览', exact: true }).click()
  await expect(page.locator('h1')).toHaveText('样例预览')
  await expect(page.locator('#main-content')).toContainText('EMP-001')
  await page.getByRole('button', { name: '配置映射', exact: true }).click()
  await expect(page.locator('h1')).toHaveText('映射工作台')
  await page.locator('#mapping-target-employee_id').selectOption('')
  await page.getByRole('button', { name: '运行校验', exact: true }).click()
  await expect(page.locator('#main-content')).toContainText('违反规则')
  await page.locator('#mapping-target-employee_id').selectOption('employee_id')
  await page.getByRole('button', { name: '运行校验', exact: true }).click()
  await expect(page.locator('#main-content')).toContainText('本次映射结构校验通过')
  await page.getByRole('button', { name: '发布映射', exact: true }).click()
  await page.getByRole('button', { name: '确认发布', exact: true }).click()
  await page.getByRole('button', { name: '查看抽取任务', exact: true }).click()
  await expect(page.locator('h1')).toHaveText('抽取任务')
  await expect(page.locator('table')).toContainText('v1.2')
  await page.getByRole('button', { name: '执行一次', exact: true }).first().click()
  await expect(page.locator('h1')).toHaveText('抽取运行')
  await page.getByRole('tab', { name: /^失败记录/ }).click()
  await expect(page.locator('#main-content')).toContainText('EMP-005')
  await expect(page.locator('#main-content')).toContainText('hire_date')
  await page.getByRole('tab', { name: '日志', exact: true }).click()
  await expect(page.locator('#main-content')).toContainText('employees')
  await page.getByRole('tab', { name: '结果', exact: true }).click()
  await expect(page.locator('#main-content')).toContainText('EMP-001')
})

await run('图谱选择、邻居展开、平移缩放与证据', '/graph', async (page) => {
  const node = page
    .locator('[role="button"][aria-label*="研发部"]')
    .filter({ has: page.locator('circle') })
    .first()
  await node.click()
  await page.getByRole('button', { name: '展开邻居', exact: true }).click()
  await expect(page.locator('#main-content')).toContainText('青禾制造')
  const canvas = page.locator('.graph-canvas-pane svg[role=group]').first()
  const target = (await canvas.count()) ? canvas : page.locator('.graph-canvas-pane svg').last()
  const transform = () => target.locator('g[transform]').first().getAttribute('transform')
  const before = await transform()
  await target.hover()
  await page.mouse.wheel(60, 100)
  await expect.poll(transform).not.toBe(before)
  const afterPan = await transform()
  const scale = (value) => value?.match(/scale\(([^)]+)\)/)?.[1]
  assert.equal(scale(afterPan), scale(before), 'Ordinary wheel preserves zoom')
  await page.keyboard.down('Control')
  await page.mouse.wheel(0, -100)
  await page.keyboard.up('Control')
  await expect.poll(async () => scale(await transform())).not.toBe(scale(afterPan))
  await page.getByRole('button', { name: '打开实体详情', exact: true }).click()
  await expect(page.locator('h1')).toContainText('研发部')
  await page.locator('.page-header').getByRole('button', { name: /证据/ }).click()
  await expect(page.locator('h1')).toContainText('证据')
})

await run('知识检索、文档命中与返回上下文', '/knowledge-bases', async (page) => {
  await page.getByRole('button', { name: '企业知识库', exact: true }).click()
  await page.getByRole('button', { name: '检索此知识库', exact: true }).click()
  await page.getByRole('textbox', { name: '你要查找什么？', exact: true }).fill('林语')
  await page.getByRole('button', { name: '检索', exact: true }).click()
  await expect(page.locator('#main-content')).toContainText('命中片段')
  await page.getByRole('button', { name: '打开来源与上下文', exact: true }).first().click()
  await expect(page.getByRole('dialog')).toContainText('EMP-001')
  await expect(page.getByRole('dialog')).toContainText('D-001')
  await page.getByRole('button', { name: '返回检索结果', exact: true }).click()
  await expect(page.getByRole('textbox', { name: '你要查找什么？', exact: true })).toHaveValue(
    '林语',
  )
  await page.getByRole('textbox', { name: '你要查找什么？', exact: true }).fill('ZZZ_NO_MATCH')
  await page.getByRole('button', { name: '检索', exact: true }).click()
  await expect(page.locator('#main-content')).toContainText('没有命中的片段')
})

await run('主题、导航、演示场景、角色和窄屏', '/', async (page) => {
  const primary = page.getByRole('button', { name: '新建本体', exact: true })
  const paint = await primary.evaluate((element) => ({
    background: getComputedStyle(element).backgroundColor,
    radius: getComputedStyle(element).borderRadius,
  }))
  assert.notEqual(paint.background, 'rgba(0, 0, 0, 0)', 'Primary action has theme paint')
  assert.notEqual(paint.radius, '0px', 'Primitive styles have loaded')
  await page.getByRole('button', { name: '切换浅色或深色主题', exact: true }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await page.getByRole('button', { name: '收起侧栏', exact: true }).click()
  await expect(page.locator('.studio')).toHaveClass(/collapsed/)
  await page.getByRole('button', { name: '展开侧栏', exact: true }).click()
  for (const [name, text] of [
    ['加载中', '正在加载工作区'],
    ['空数据', '这里还没有数据'],
    ['搜索无结果', '没有找到匹配结果'],
    ['请求失败', '暂时无法加载数据'],
    ['部分失败', '部分数据未能处理'],
  ]) {
    await scenario(page, name)
    await expect(page.locator('#main-content')).toContainText(text)
  }
  await scenario(page, '正常数据')
  await page.getByRole('button', { name: '原型演示', exact: true }).click()
  await page.getByRole('radio', { name: '普通成员', exact: true }).check()
  await page.getByRole('button', { name: '应用场景', exact: true }).click()
  await expect(page.getByRole('button', { name: '系统管理', exact: true })).toHaveCount(0)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole('button', { name: '主导航', exact: true }).click()
  await expect(page.locator('.sidebar')).toHaveClass(/mobile-open/)
  await page.getByRole('link', { name: '实体类型库', exact: true }).click()
  await expect(page.locator('h1')).toHaveText('实体类型库')
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    true,
  )
})

await browser.close()
await writeFile(`${output}/interactions.json`, JSON.stringify(results, null, 2))
console.log(
  JSON.stringify({
    passed: results.filter((result) => result.status === 'PASS').length,
    total: results.length,
    output,
  }),
)
if (results.some((result) => result.status === 'FAIL')) process.exitCode = 1
