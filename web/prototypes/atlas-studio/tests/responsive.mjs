/* eslint-disable no-console -- Command-line checks report their verification results. */
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'

import { chromium, expect } from '@playwright/test'

const output = '/tmp/atlas-review'
await mkdir(output, { recursive: true })
const targets = [
  ['dashboard', '/'],
  ['assets', '/ontology/entity-types'],
  ['asset-detail', '/ontology/entity-types/Employee'],
  ['designer', '/ontology/designer'],
  ['sources', '/datasources'],
  ['catalog', '/datasources/catalog'],
  ['mapping', '/extraction'],
  ['runs', '/extraction/runs?run=RUN-1129-01'],
  ['graph', '/graph'],
  ['evidence', '/graph/evidence'],
  ['knowledge', '/knowledge-bases/kb-manufacturing/search?q=林语'],
  ['rules', '/governance/rules'],
  ['system', '/system/users'],
  ['profile', '/account/profile'],
  ['login', '/login'],
]
const browser = await chromium.launch({ headless: true })
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  reducedMotion: 'reduce',
})
const page = await context.newPage()
const results = []
const errors = []
page.on('pageerror', (error) => errors.push(error.message))
try {
  for (const width of [390, 1024, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : width === 1920 ? 1080 : 900 })
    for (const [name, path] of targets) {
      await page.goto(`http://127.0.0.1:4317/?size=${width}-${name}#${path}`, {
        waitUntil: 'networkidle',
      })
      await expect(page.locator('h1:visible, h2:visible').first()).toBeVisible()
      const size = await page.evaluate(() => ({
        body: document.documentElement.scrollWidth,
        viewport: window.innerWidth,
        main: document.querySelector('#main-content').scrollWidth,
        client: document.querySelector('#main-content').clientWidth,
      }))
      const overflow = size.body > size.viewport + 1 || size.main > size.client + 1
      results.push({ name, width, overflow, ...size })
      if (overflow) {
        const elements = await page.evaluate(() =>
          [...document.querySelectorAll('body *')]
            .map((element) => ({
              tag: element.tagName,
              class: element.className?.baseVal ?? element.className,
              right: element.getBoundingClientRect().right,
              width: element.getBoundingClientRect().width,
              position: getComputedStyle(element).position,
            }))
            .filter((element) => element.right > window.innerWidth + 1 && element.width > 0)
            .slice(0, 18),
        )
        console.error(JSON.stringify({ ...results.at(-1), elements }))
      }
      if (
        ['dashboard', 'designer', 'graph', 'mapping'].includes(name) &&
        [390, 1024, 1440, 1920].includes(width)
      )
        await page.screenshot({ path: `${output}/${name}-${width}.png`, fullPage: true })
    }
  }
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('http://127.0.0.1:4317/?dark=1#/', { waitUntil: 'networkidle' })
  await page.getByRole('button', { name: '切换浅色或深色主题', exact: true }).click()
  await page.screenshot({ path: `${output}/dashboard-dark.png`, fullPage: true })
  await page.getByRole('button', { name: '图谱与证据', exact: true }).click()
  await page.getByRole('link', { name: '图谱浏览', exact: true }).click()
  await expect(page.locator('h1')).toHaveText('图谱探索')
  await page.screenshot({ path: `${output}/graph-dark.png`, fullPage: true })
  await page.getByRole('button', { name: '原型演示', exact: true }).click()
  await page.screenshot({ path: `${output}/review-dark.png`, fullPage: true })
  await page.getByRole('button', { name: '取消', exact: true }).click()
  await page.getByRole('button', { name: '切换语言', exact: true }).click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en-US')
  assert.equal(
    await page
      .locator('#main-content')
      .innerText()
      .then((text) => /p\.visual\./.test(text)),
    false,
    'English translations resolve',
  )
  await writeFile(`${output}/responsive.json`, JSON.stringify({ results, errors }, null, 2))
  console.log(
    JSON.stringify({
      checked: results.length,
      overflows: results.filter((r) => r.overflow),
      errors,
    }),
  )
  if (results.some((r) => r.overflow) || errors.length) process.exitCode = 1
} finally {
  await browser.close()
}
