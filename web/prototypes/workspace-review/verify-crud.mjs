import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'

import { chromium } from '@playwright/test'

const output = path.join(process.cwd(), 'docs/design/2026-12-05-workspace/evidence/crud')
await fs.mkdir(output, { recursive: true })
const base = 'http://localhost:4010/prototypes/workspace-review/crud.html'
const browser = await chromium.launch({ headless: true })
const report = {
  date: '2026-12-05',
  browser: browser.version(),
  scope: 'isolated synthetic CRUD prototype; no API',
  layouts: [],
  interactions: [],
  errors: [],
}
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 })
page.on('pageerror', (e) => report.errors.push(e.message))
const load = async (view, query = '') => {
  await page.goto('about:blank')
  await page.goto(`${base}${query}#${view}`, { waitUntil: 'load' })
  await page.waitForSelector('h1')
}
const check = async (name, fn) => {
  await fn()
  report.interactions.push({ name, status: 'PASS' })
}
async function snapshot(view, width, height, query = '') {
  await page.setViewportSize({ width, height })
  await load(view === 'inspector' || view === 'create' ? 'table' : view, query)
  if (view === 'inspector') await page.locator('[data-preview="department"]').click()
  if (view === 'create') await page.locator('[data-action="create"]').click()
  const metrics = await page.evaluate(() => {
    const main = document.querySelector('main')
    const dialog = document.querySelector('dialog')
    const controls = [
      ...document.querySelectorAll(
        '.crud-head .actions button,.crud-form-footer button,.crud-bar button,.crud-bar select,.crud-pagination button',
      ),
    ]
    const clipped = controls
      .filter((el) => {
        const r = el.getBoundingClientRect()
        return r.width && (r.left < 0 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1)
      })
      .map((el) => el.textContent || el.getAttribute('aria-label'))
    return {
      mainOverflow: main.scrollWidth > main.clientWidth + 1,
      dialogOverflow: dialog ? dialog.scrollWidth > dialog.clientWidth + 1 : false,
      clipped,
      dialogWidth: dialog?.clientWidth || null,
    }
  })
  report.layouts.push({ view, width, height, query, ...metrics })
  await page.screenshot({
    path: path.join(output, `${view}-${width}${query ? '‑en-dark' : ''}.png`),
  })
}
try {
  for (const [w, h] of [
    [1366, 768],
    [1440, 900],
    [1920, 1080],
  ])
    for (const view of ['table', 'inspector', 'detail', 'form', 'create'])
      await snapshot(view, w, h)
  for (const theme of ['light', 'dark'])
    for (const view of ['table', 'detail', 'form'])
      await snapshot(view, 1366, 768, `?lang=en&theme=${theme}`)
  await page.setViewportSize({ width: 1440, height: 900 })
  await load('table')
  await check('Clear query preserves domain; reset clears all filters', async () => {
    await page.locator('#domain').selectOption('procurement')
    await page.locator('#asset-query').fill('Contract')
    assert.equal(await page.locator('tbody tr').count(), 1)
    await page.locator('.crud-search [data-action="clear-query"]').click()
    assert.equal(await page.locator('#domain').inputValue(), 'procurement')
    assert.equal(await page.locator('tbody tr').count(), 2)
    await page.locator('[data-action="reset"]').first().click()
    assert.equal(await page.locator('#domain').inputValue(), '')
  })
  await check(
    'Page -> inspect -> detail -> browser Back retains page and inspected record',
    async () => {
      await page.locator('[data-action="next"]').click()
      await page.locator('[data-preview="supplier"]').click()
      await page.locator('.crud-inspector [data-detail="supplier"]').click()
      assert.match(await page.locator('h1').innerText(), /供应商/)
      await page.goBack()
      assert.equal(await page.locator('[data-record="supplier"]').count(), 1)
      assert.match(await page.locator('.crud-pagination').innerText(), /2 \/ 2/)
      assert.match(await page.locator('.crud-inspector h2').innerText(), /供应商/)
    },
  )
  await check('Current-page selection clears on pagination and filters', async () => {
    await page.locator('#select-page').check()
    assert.match(await page.locator('.crud-table-tools').innerText(), /本页已选 3/)
    await page.locator('[data-action="prev"]').click()
    assert.equal(await page.locator('[data-check]:checked').count(), 0)
    await page.locator('[data-check="department"]').check()
    await page.locator('#domain').selectOption('business')
    assert.equal(await page.locator('[data-check]:checked').count(), 0)
  })
  await check('Optional columns and row density change table only', async () => {
    await page.locator('#density').selectOption('compact')
    assert.equal(await page.locator('.crud-table.compact').count(), 1)
    await page.locator('.crud-columns summary').click()
    await page.locator('[data-column="updated"]').uncheck()
    assert.equal(await page.locator('th.date-col').count(), 0)
  })
  await load('detail')
  await check('Property constraints expand in place without leaving detail', async () => {
    await page.locator('[data-expand="0"]').click()
    assert.equal(await page.locator('.expand-row').count(), 1)
    assert.match(await page.locator('.expand-row').innerText(), /最少值数/)
    await page.locator('[data-expand="0"]').click()
    assert.equal(await page.locator('.expand-row').count(), 0)
  })
  await check('Required error summary links to field; successful save returns to row', async () => {
    await page.locator('[data-edit-property="0"]').click()
    assert.equal(await page.locator('#field-name').getAttribute('readonly'), '')
    await page.locator('#field-zh').fill('')
    await page.locator('dialog button[type="submit"]').click()
    assert.equal(
      await page.locator('.crud-error-summary').evaluate((el) => el === document.activeElement),
      true,
    )
    await page.locator('[data-error-field="zh"]').click()
    assert.equal(
      await page.locator('#field-zh').evaluate((el) => el === document.activeElement),
      true,
    )
    await page.locator('#field-zh').fill('部门唯一编码')
    await page.locator('dialog button[type="submit"]').click()
    await page.waitForSelector('dialog', { state: 'detached' })
    assert.match(await page.locator('.saved-row').innerText(), /部门唯一编码/)
  })
  await check('Enum type reveals pinned dictionary; cardinality error retains input', async () => {
    await page.locator('[data-edit-property="0"]').click()
    await page.locator('#field-datatype').selectOption('enum')
    assert.equal(await page.locator('#field-dictionaryVersion').count(), 1)
    await page.locator('#field-dictionary').selectOption('status')
    await page.locator('#field-dictionaryVersion').selectOption('1')
    await page.locator('#field-minCount').fill('4')
    await page.locator('#field-maxCount').fill('2')
    await page.locator('dialog button[type="submit"]').click()
    assert.equal(await page.locator('[data-error-field="maxCount"]').count(), 1)
    assert.equal(await page.locator('#field-minCount').inputValue(), '4')
    await page.keyboard.press('Escape')
    assert.equal(await page.locator('.crud-close-check').count(), 1)
    await page.locator('[data-action="stay"]').click()
    assert.equal(await page.locator('#field-minCount').inputValue(), '4')
    await page.locator('.crud-form-footer [data-action="close-modal"]').click()
    await page.locator('[data-action="discard"]').click()
  })
  await check('Failure retains fields and retry saves the same draft', async () => {
    await page.locator('#feedback-mode').selectOption('failure')
    await page.locator('[data-edit-property="0"]').click()
    await page.locator('#field-zh').fill('失败后重试样例')
    await page.locator('dialog button[type="submit"]').click()
    await page.waitForSelector('.crud-error-summary')
    assert.equal(await page.locator('#field-zh').inputValue(), '失败后重试样例')
    await page.locator('dialog button[type="submit"]').click()
    await page.waitForSelector('dialog', { state: 'detached' })
    assert.match(await page.locator('.saved-row').innerText(), /失败后重试样例/)
  })
  await load('table')
  await check('New entity validates required fields and opens created detail', async () => {
    await page.locator('[data-action="create"]').click()
    await page.locator('dialog button[type="submit"]').click()
    assert.equal(await page.locator('[data-error-field]').count(), 2)
    await page.locator('#field-name').fill('ReviewAsset')
    await page.locator('#field-zh').fill('交互评审对象')
    await page.locator('dialog button[type="submit"]').click()
    await page.waitForSelector('dialog', { state: 'detached' })
    assert.match(await page.locator('h1').innerText(), /交互评审对象/)
  })
  await load('table')
  await check('Published revision stays frozen; new draft enables editing', async () => {
    await page.locator('[data-detail="people"]').click()
    assert.equal(await page.locator('[data-action="add-property"]').isDisabled(), true)
    await page.locator('[data-action="revision"]').click()
    assert.equal(await page.locator('[data-action="add-property"]').isDisabled(), false)
    await page.locator('[data-action="back"]').click()
    assert.match(await page.locator('[data-record="people"]').innerText(), /已发布/)
  })
  await load('table')
  await check('Browser Back during editing asks to keep or discard changes', async () => {
    await page.locator('[data-detail="department"]').click()
    await page.locator('[data-edit-property="0"]').click()
    await page.locator('#field-zh').fill('未保存的输入')
    await page.evaluate(() => history.back())
    await page.waitForSelector('.crud-close-check')
    await page.locator('[data-action="stay"]').click()
    assert.equal(await page.locator('#field-zh').inputValue(), '未保存的输入')
    await page.evaluate(() => history.back())
    await page.waitForSelector('.crud-close-check')
    await page.locator('[data-action="discard"]').click()
    await page.waitForSelector('#asset-query')
    assert.equal(await page.locator('dialog').count(), 0)
  })
  await load('detail')
  await check('Readonly disables both page and row writes', async () => {
    await page.locator('#feedback-mode').selectOption('readonly')
    assert.equal(await page.locator('[data-action="edit-basic"]').isDisabled(), true)
    assert.equal(await page.locator('[data-edit-property="0"]').isDisabled(), true)
  })
  await load('form')
  await check('Dialog traps focus, Escape restores edit trigger', async () => {
    const last = page.locator('.crud-form-footer button[type="submit"]')
    await last.focus()
    await page.keyboard.press('Tab')
    assert.equal(
      await page
        .locator('.crud-drawer-head [data-action="close-modal"]')
        .evaluate((el) => el === document.activeElement),
      true,
    )
    await page.keyboard.press('Escape')
    assert.equal(await page.locator('dialog').count(), 0)
  })
  await page.goto(
    `file://${path.join(process.cwd(), 'web/prototypes/workspace-review/crud.html')}#table`,
  )
  await check('Offline file loads without backend', async () => {
    assert.equal(await page.locator('[data-record]').count(), 5)
  })
  report.pass =
    report.errors.length === 0 &&
    report.layouts.every((x) => !x.mainOverflow && !x.dialogOverflow && !x.clipped.length)
} catch (e) {
  report.errors.push(e.stack)
  report.pass = false
  await page.screenshot({ path: path.join(output, 'failure.png') })
} finally {
  await browser.close()
  await fs.writeFile(path.join(output, 'verification.json'), `${JSON.stringify(report, null, 2)}\n`)
}
console.log(
  JSON.stringify(
    {
      pass: report.pass,
      layouts: report.layouts.length,
      interactions: report.interactions.length,
      layoutIssues: report.layouts.filter(
        (x) => x.mainOverflow || x.dialogOverflow || x.clipped.length,
      ),
      errors: report.errors,
    },
    null,
    2,
  ),
)
if (!report.pass) process.exitCode = 1
