import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'

import { chromium, expect } from '@playwright/test'

const output = '/tmp/atlas-review'
await mkdir(output, { recursive: true })
const browser = await chromium.launch({ headless: true })
const page = await browser.newPage({
  viewport: { width: 1440, height: 900 },
  reducedMotion: 'reduce',
})
const results = []
const errors = []
page.on('pageerror', (error) => errors.push(error.message))
try {
  await page.goto('http://127.0.0.1:4317/?boundaries=1#/', { waitUntil: 'networkidle' })
  const url = page.url()
  await page.keyboard.press('Tab')
  await expect(page.locator('.skip-link')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('#main-content')).toBeFocused()
  assert.equal(page.url(), url)
  results.push('Skip link focuses main without changing hash route')

  const trigger = page.getByRole('button', { name: '原型演示', exact: true })
  await trigger.click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  for (let index = 0; index < 18; index++) {
    await page.keyboard.press('Tab')
    assert.equal(await dialog.evaluate((element) => element.contains(document.activeElement)), true)
  }
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(trigger).toBeFocused()
  results.push('Modal traps keyboard focus, Escape closes, focus returns to trigger')

  await page.goto('http://127.0.0.1:4317/?boundaries=2#/extraction/ai-assist', {
    waitUntil: 'networkidle',
  })
  const text = page.locator('#ai-source-text')
  const baseline = await text.inputValue()
  await text.fill(`${baseline}\n待撤销的编辑`)
  await trigger.click()
  await page.getByRole('button', { name: '应用场景', exact: true }).click()
  await page.getByRole('button', { name: '放弃修改', exact: true }).click()
  await expect(text).toHaveValue(baseline)
  await page.getByRole('link', { name: '工作台', exact: true }).click()
  await expect(page.locator('h1')).toContainText('上午好')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  results.push('AI discard stays clean after queued watchers and later navigation')
  assert.deepEqual(errors, [])
  await writeFile(
    `${output}/boundaries.json`,
    JSON.stringify({ status: 'PASS', results, errors }, null, 2),
  )
  process.stdout.write(`${JSON.stringify({ status: 'PASS', results })}\n`)
} catch (error) {
  await page.screenshot({ path: `${output}/boundaries-failure.png`, fullPage: true })
  await writeFile(
    `${output}/boundaries.json`,
    JSON.stringify({ status: 'FAIL', results, error: error.message, errors }, null, 2),
  )
  throw error
} finally {
  await browser.close()
}
