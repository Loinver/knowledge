/* eslint-disable no-console -- Command-line checks report their verification results. */
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

import { chromium } from '@playwright/test'

const root = resolve(import.meta.dirname, '..')
const output = process.env.ATLAS_REVIEW_DIR || '/tmp/atlas-review'
const baseUrl = process.env.ATLAS_BASE_URL || 'http://127.0.0.1:4317'
const dark = process.env.ATLAS_THEME === 'dark'
const capture = process.env.ATLAS_CAPTURE !== '0'
await mkdir(output, { recursive: true })
const text = await readFile(resolve(root, 'routes.ts'), 'utf8')
const paths = [...text.matchAll(/record\(\s*'([^']+)'\s*,\s*'([^']+)'/g)].map((match) => ({
  path: match[1],
  name: match[2],
}))
const resolvePath = (path) =>
  path.includes('pathMatch')
    ? '/missing-prototype-page'
    : path.replace(
        ':id',
        path.includes('entity-types')
          ? 'Employee'
          : path.includes('relation-types')
            ? 'WorksIn'
            : path.includes('knowledge-bases')
              ? 'kb-manufacturing'
              : 'EMP-001',
      )
const browser = await chromium.launch({ headless: true })
const page = await browser.newPage({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 1,
  reducedMotion: 'reduce',
})
const errors = []
const requests = []
const consoleErrors = []
page.on('console', (message) => {
  if (message.type() === 'error') {
    consoleErrors.push({ url: page.url(), message: message.text() })
    console.error(message.text())
  }
})
page.on('pageerror', (error) => errors.push({ url: page.url(), message: error.message }))
page.on('request', (request) => {
  if (!request.url().startsWith(`${baseUrl}/`) && !request.url().startsWith('data:'))
    requests.push(request.url())
})
const results = []
try {
  for (const item of paths) {
    const before = errors.length
    await page.goto(`${baseUrl}/?review=${item.name}#${resolvePath(item.path)}`, {
      waitUntil: 'networkidle',
    })
    await page.locator('h1').first().waitFor({ state: 'visible', timeout: 15000 })
    if (dark) await page.getByRole('button', { name: '切换浅色或深色主题', exact: true }).click()
    const state = await page.evaluate(() => ({
      heading: document.querySelector('h1')?.textContent,
      bodyWidth: document.documentElement.scrollWidth,
      viewport: window.innerWidth,
      mainOverflow: (() => {
        const main = document.querySelector('main')
        return main ? main.scrollWidth > main.clientWidth + 2 : false
      })(),
      missing: (document.querySelector('main')?.textContent || '').match(
        /p\.(?:assets|visual|integration|workspaces|dashboard)\.[a-zA-Z.]+/g,
      ),
      overlay: Boolean(document.querySelector('vite-error-overlay')),
      text: document.querySelector('main')?.textContent?.replace(/\s+/g, ' ').slice(0, 500),
    }))
    results.push({ ...item, ...state, errors: errors.slice(before) })
    if (!state.heading || state.overlay || errors.length) {
      console.log(JSON.stringify(results.at(-1)))
      if (!state.heading || state.overlay) break
    }
    if (
      capture &&
      [
        'dashboard',
        'entity-types',
        'designer',
        'mapping-wizard',
        'graph-browse',
        'knowledge-base-search',
      ].includes(item.name)
    )
      await page.screenshot({ path: resolve(output, `${item.name}-1440.png`), fullPage: true })
  }
  if (capture) {
    await page.goto(`${baseUrl}/#/`, { waitUntil: 'networkidle' })
    for (const width of [1920, 1280, 1024, 390]) {
      await page.setViewportSize({
        width,
        height: width === 1920 ? 1080 : width === 390 ? 844 : 900,
      })
      await page.screenshot({ path: resolve(output, `dashboard-${width}.png`), fullPage: true })
    }
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.getByRole('button', { name: '切换浅色或深色主题', exact: true }).click()
    await page.screenshot({ path: resolve(output, 'dashboard-dark.png'), fullPage: true })
    await page.goto(`${baseUrl}/#/graph`, { waitUntil: 'networkidle' })
    await page.screenshot({ path: resolve(output, 'graph-dark.png'), fullPage: true })
  }
  await writeFile(
    resolve(output, 'smoke.json'),
    JSON.stringify({ results, errors, consoleErrors, externalRequests: requests }, null, 2),
  )
  console.log(
    JSON.stringify(
      {
        pages: results.length,
        errors,
        externalRequests: requests,
        issues: results.filter(
          (item) =>
            !item.heading || item.mainOverflow || item.bodyWidth > item.viewport || item.missing,
        ),
        output,
      },
      null,
      2,
    ),
  )
  if (
    errors.length ||
    requests.length ||
    consoleErrors.length ||
    results.some((item) => !item.heading || item.missing || item.overlay)
  )
    process.exitCode = 1
} finally {
  await writeFile(
    resolve(output, 'smoke.json'),
    JSON.stringify({ results, errors, consoleErrors, externalRequests: requests }, null, 2),
  )
  if (errors.length) console.error(JSON.stringify(errors))
  await browser.close()
}
