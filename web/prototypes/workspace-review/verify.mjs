import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'

import { chromium } from '@playwright/test'

const root = process.cwd()
const output = path.join(root, 'docs/design/2026-12-05-workspace/evidence')
await fs.mkdir(output, { recursive: true })
const base =
  process.env.REVIEW_URL || 'http://localhost:4010/prototypes/workspace-review/index.html'
const browser = await chromium.launch({ headless: true })
const report = {
  date: '2026-12-05',
  browser: browser.version(),
  data: 'synthetic; no API calls',
  viewportChecks: [],
  interactions: [],
  errors: [],
}
const pages = [
  'dashboard',
  'assets',
  'asset-detail',
  'designer',
  'mapping',
  'runs',
  'graph',
  'knowledge',
  'sources',
  'governance',
  'settings',
  'states',
  'compare',
]
const sizes = [
  [1366, 768],
  [1440, 900],
  [1920, 1080],
]
let page
try {
  page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 })
  page.on('pageerror', (e) => report.errors.push(e.message))
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height })
    for (const name of pages) {
      await page.goto(`${base}#${name}`, { waitUntil: 'networkidle' })
      await page.waitForSelector('h1')
      const layout = await page.evaluate(() => {
        const main = document.querySelector('main')
        const viewport = { w: innerWidth, h: innerHeight }
        const horizontalOverflow =
          document.documentElement.scrollWidth > innerWidth ||
          main.scrollWidth > main.clientWidth + 1
        const clipped = [
          ...document.querySelectorAll(
            '.page-actions button,.object-toolbar button,.reviewbar select,.mapping-footer button',
          ),
        ]
          .filter((el) => {
            const r = el.getBoundingClientRect()
            return r.width && (r.right > viewport.w + 1 || r.bottom > viewport.h + 1 || r.left < -1)
          })
          .map((el) => el.textContent || el.getAttribute('aria-label'))
        const canvas = document.querySelector('.canvas-center')?.getBoundingClientRect()
        return {
          horizontalOverflow,
          clipped,
          canvas: canvas
            ? { width: Math.round(canvas.width), height: Math.round(canvas.height) }
            : null,
        }
      })
      report.viewportChecks.push({
        page: name,
        width,
        height,
        lang: 'zh',
        theme: 'light',
        ...layout,
      })
      await page.screenshot({ path: path.join(output, `${name}-${width}.png`) })
    }
  }
  for (const theme of ['light', 'dark']) {
    for (const name of ['assets', 'designer', 'mapping', 'runs', 'knowledge', 'dashboard']) {
      await page.setViewportSize({ width: 1366, height: 768 })
      await page.goto(`${base}?lang=en&theme=${theme}#${name}`, { waitUntil: 'networkidle' })
      const overflow = await page.evaluate(
        () =>
          document.querySelector('main').scrollWidth >
          document.querySelector('main').clientWidth + 1,
      )
      report.viewportChecks.push({
        page: name,
        width: 1366,
        height: 768,
        lang: 'en',
        theme,
        horizontalOverflow: overflow,
      })
      if (theme === 'dark')
        await page.screenshot({ path: path.join(output, `${name}-en-dark-1366.png`) })
    }
  }
  async function check(name, fn) {
    await fn()
    report.interactions.push({ name, status: 'PASS' })
  }
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(`${base}#assets`, { waitUntil: 'networkidle' })
  await check('Asset search -> detail -> return retains query', async () => {
    await page.locator('[data-input="asset-search"]').fill('Person')
    assert.equal(await page.locator('tbody tr').count(), 1)
    await page.locator('[data-detail="people"]').click()
    await page.locator('[data-action="back-assets"]').click()
    assert.equal(await page.locator('[data-input="asset-search"]').inputValue(), 'Person')
    await page.locator('[data-action="clear-filters"]').click()
  })
  await check('Domain and status filters match actual sample rows', async () => {
    await page.locator('#asset-domain').selectOption('procurement')
    await page.locator('#asset-status').selectOption('draft')
    assert.equal(await page.locator('tbody tr').count(), 2)
    await page.locator('[data-action="clear-filters"]').click()
  })
  await check('Selection state and inspect panel', async () => {
    await page.locator('[data-check="people"]').check()
    assert.match(await page.locator('.selectionbar').innerText(), /1/)
    await page.locator('[data-asset="department"]').click()
    assert.match(await page.locator('.inspect-head h2').innerText(), /部门/)
  })
  await check('Create isolated sample resource', async () => {
    await page.locator('[data-action="new-asset"]').click()
    await page.locator('#edit-name').fill('设计评审示例')
    await page.locator('#edit-id').fill('ReviewSample')
    await page.locator('#asset-form button[type="submit"]').click()
    assert.equal(await page.locator('tbody tr').count(), 9)
  })
  await check('Dialog traps focus and restores trigger on Escape', async () => {
    await page.locator('[data-action="new-asset"]').click()
    const focusables = page.locator(
      '.dialog button:not([disabled]),.dialog input,.dialog select,.dialog textarea',
    )
    await focusables.last().focus()
    await page.keyboard.press('Tab')
    assert.equal(await focusables.first().evaluate((el) => el === document.activeElement), true)
    await page.keyboard.press('Escape')
    assert.equal(
      await page
        .locator('[data-action="new-asset"]')
        .evaluate((el) => el === document.activeElement),
      true,
    )
  })
  await page.goto(`${base}#mapping`, { waitUntil: 'networkidle' })
  await check('Mapping steps and unavailable publishing', async () => {
    await page.locator('[data-step="4"]').click()
    assert.equal(await page.locator('.table tbody tr').count(), 3)
    await page.locator('[data-action="next-step"]').click()
    assert.equal(await page.locator('[data-action="publish"]').isDisabled(), true)
  })
  await check('Mapping edits survive steps and save; readonly disables fields', async () => {
    await page.locator('[data-step="3"]').click()
    await page.locator('select[aria-label="转换规则 person_id"]').selectOption('TEMPLATE')
    assert.equal(await page.locator('.page-actions .badge').innerText(), '有未保存修改')
    await page.locator('[data-step="4"]').click()
    await page.locator('[data-step="3"]').click()
    assert.equal(
      await page.locator('select[aria-label="转换规则 person_id"]').inputValue(),
      'TEMPLATE',
    )
    await page.locator('[data-action="save"]').click()
    assert.equal(
      await page.locator('select[aria-label="转换规则 person_id"]').inputValue(),
      'TEMPLATE',
    )
    await page.locator('#scenario').selectOption('readonly')
    assert.equal(await page.locator('[data-dirty]:not([disabled])').count(), 0)
    await page.locator('#scenario').selectOption('normal')
  })
  await check('Unsaved changes guard, stay and discard', async () => {
    await page.locator('#scenario').selectOption('unsaved')
    await page.locator('.navlink[data-page="assets"]').click()
    assert.equal(await page.locator('[role="dialog"]').count(), 1)
    await page.locator('[data-action="close-modal"]').last().click()
    assert.match(page.url(), /#mapping$/)
    await page.locator('.navlink[data-page="assets"]').click()
    await page.locator('[data-action="discard"]').click()
    assert.match(page.url(), /#assets$/)
  })
  await page.goto(`${base}#graph`, { waitUntil: 'networkidle' })
  await check('Graph node -> evidence and edge identity', async () => {
    await page.locator('.graph-node[data-node="people"]').click()
    await page.locator('[data-action="view-evidence"]').click()
    assert.match(await page.locator('.canvas-inspector').innerText(), /RUN-20261204-008/)
    await page.locator('.edge[data-edge="1"]').focus()
    await page.keyboard.press('Enter')
    assert.match(await page.locator('.canvas-inspector').innerText(), /R-2/)
    await page.locator('.graph-node[data-node="project"]').click()
    assert.match(await page.locator('.canvas-inspector').innerText(), /project \/ PJ-001/)
  })
  await check('Wheel pans; Ctrl+wheel zooms; fit restores', async () => {
    const svg = page.locator('.canvas-svg')
    const before = await page.locator('.viewport').getAttribute('transform')
    await svg.hover({ position: { x: 20, y: 120 } })
    await page.mouse.wheel(0, 100)
    await page.waitForTimeout(100)
    const after = await page.locator('.viewport').getAttribute('transform')
    assert.notEqual(before, after)
    assert.equal(await page.locator('.zoom-value').innerText(), '100%')
    await page.keyboard.down('Control')
    await page.mouse.wheel(0, -100)
    await page.keyboard.up('Control')
    await page.waitForTimeout(100)
    assert.notEqual(await page.locator('.zoom-value').innerText(), '100%')
    await page.locator('[data-action="fit"]').click()
    assert.equal(await page.locator('.viewport').getAttribute('transform'), before)
  })
  await check('Canvas panels and hierarchy layout', async () => {
    await page.locator('#graph-layout').selectOption('tree')
    assert.match(
      await page.locator('.graph-node[data-node="people"]').getAttribute('transform'),
      /340 70/,
    )
    await page.locator('[data-action="focus"]').click()
    assert.equal(await page.locator('.canvas-inspector').count(), 0)
    assert.equal(await page.locator('.resource-panel').count(), 0)
  })
  await page.goto(`${base}#knowledge`, { waitUntil: 'networkidle' })
  await check('Knowledge query -> result -> document and no matches', async () => {
    await page.locator('#knowledge-query').fill('稳定关系')
    await page.locator('#knowledge-search button').click()
    assert.equal(await page.locator('.search-result').count(), 1)
    await page.locator('.search-result').click()
    assert.match(await page.locator('.document-reader h3').first().innerText(), /组织数据/)
    await page.locator('#knowledge-query').fill('unmatched-query')
    await page.locator('#knowledge-search button').click()
    assert.equal(await page.locator('[data-state="noResults"]').count(), 1)
  })
  await page.goto(`${base}#assets`, { waitUntil: 'networkidle' })
  await check('Seven scene states and read-only control', async () => {
    for (const scene of ['loading', 'empty', 'noResults', 'error', 'forbidden']) {
      await page.locator('#scenario').selectOption(scene)
      assert.equal(await page.locator(`[data-state="${scene}"]`).count(), 1)
    }
    await page.locator('#scenario').selectOption('readonly')
    assert.equal(await page.locator('[data-action="new-asset"]').isDisabled(), true)
    await page.locator('#scenario').selectOption('normal')
  })
  await check('Global search keyboard navigation', async () => {
    await page.keyboard.press('Meta+k')
    await page.locator('[data-input="quick"]').fill('图谱')
    await page.locator('.dialog-list [data-page="graph"]').click()
    assert.match(page.url(), /#graph$/)
  })
  await page.goto(`${base}?direction=B#assets`, { waitUntil: 'networkidle' })
  await check('Direction B has horizontal navigation and contextual filters', async () => {
    assert.equal(await page.locator('.flow-nav').count(), 1)
    assert.equal(await page.locator('.context-filter').count(), 1)
    await page.locator('input[name="domain"][value="procurement"]').check()
    assert.equal(await page.locator('tbody tr').count(), 2)
  })
  await page.goto(`${base}#assets`, { waitUntil: 'networkidle' })
  await check(
    'Frozen object creates a new draft revision without overwriting published sample',
    async () => {
      await page.locator('[data-detail="people"]').click()
      await page.locator('[data-action="new-revision"]').click()
      await page.locator('#asset-form button[type="submit"]').click()
      assert.match(await page.locator('h1').innerText(), /人员/)
      assert.match(await page.locator('.detail-title').innerText(), /草稿/)
      await page.locator('[data-action="back-assets"]').click()
      assert.match(await page.locator('[data-row="people"]').innerText(), /已发布/)
    },
  )
  await page.goto(`${base}#runs`, { waitUntil: 'networkidle' })
  await check('Historical successful run opens graph with same run identity', async () => {
    await page.locator('[data-run="2"]').click()
    await page.locator('[data-action="go-graph"]').click()
    assert.match(await page.locator('.object-toolbar').innerText(), /RUN-20261203-006/)
    await page.locator('[data-action="view-evidence"]').click()
    assert.match(await page.locator('.canvas-inspector').innerText(), /RUN-20261203-006/)
  })
  await check('Graph evidence returns to its own run after another selection', async () => {
    await page.locator('.navlink[data-page="runs"]').click()
    await page.locator('[data-run="0"]').click()
    await page.locator('.navlink[data-page="graph"]').click()
    await page.locator('[data-action="view-evidence"]').click()
    await page.locator('.canvas-inspector [data-action="go-runs"]').click()
    assert.match(await page.locator('.run-detail').innerText(), /RUN-20261203-006/)
  })
  await page.goto(`${base}#designer`, { waitUntil: 'networkidle' })
  await check('Selected schema has its own properties and relation identity', async () => {
    await page.locator('.graph-node[data-node="project"]').click()
    const panel = await page.locator('.canvas-inspector').innerText()
    assert.match(panel, /项目编号/)
    assert.match(panel, /项目运营/)
    assert.doesNotMatch(panel, /入职日期|电子邮箱/)
    await page.locator('.edge[data-edge="1"]').focus()
    await page.keyboard.press('Enter')
    const relation = await page.locator('.canvas-inspector').innerText()
    assert.match(relation, /org:belongs/)
    assert.match(relation, /起点类型[\s\S]*人员[\s\S]*终点类型[\s\S]*部门/)
    assert.doesNotMatch(relation, /DIRECT:|入职日期/)
    await page.locator('[data-action="relation-assets"]').click()
    assert.match(await page.locator('h1').innerText(), /关系/)
  })
  await page.goto(`${base}#assets`, { waitUntil: 'networkidle' })
  await check('Asset detail property counts and version match selected object', async () => {
    await page.locator('[data-action="entity-types"]').click()
    await page.locator('[data-detail="contract"]').click()
    assert.equal(await page.locator('tbody tr').count(), 3)
    assert.match(await page.locator('tbody').innerText(), /合同编号/)
    assert.doesNotMatch(await page.locator('tbody').innerText(), /人员编号/)
    await page.locator('[data-detail-tab="versions"]').click()
    assert.match(await page.locator('.timeline-item').innerText(), /v0.4.0[\s\S]*草稿/)
  })
  await page.goto(`${base}#graph`, { waitUntil: 'networkidle' })
  await check('Documents own their passages and explicit graph links', async () => {
    await page.locator('.graph-node[data-node="supplier"]').click()
    await page.locator('.navlink[data-page="knowledge"]').click()
    for (const [document, node, run] of [
      [0, 'people', 'RUN-20261204-008'],
      [1, 'department', 'RUN-20261203-006'],
    ]) {
      await page.locator(`.base-nav [data-document="${document}"]`).click()
      const text = await page.locator('.document-reader').innerText()
      const fragments = await page.evaluate(() =>
        [1, 2, 3].map((n) => window.reviewMessages[`excerpt${n}`][0]),
      )
      assert.match(text, new RegExp(`DOC-00${document + 1}`))
      assert.ok(text.includes(fragments[document]))
      assert.ok(!text.includes(fragments[(document + 1) % 3]))
      await page.locator('[data-action="knowledge-evidence"]').click()
      assert.equal(await page.locator('.graph-node.selected').getAttribute('data-node'), node)
      assert.ok((await page.locator('.canvas-inspector').innerText()).includes(run))
      await page.locator('.navlink[data-page="knowledge"]').click()
    }
    await page.locator('.base-nav [data-document="2"]').click()
    assert.match(await page.locator('.document-reader').innerText(), /尚未关联图事实/)
    assert.equal(await page.locator('[data-action="knowledge-evidence"]').count(), 0)
  })
  report.contrast = []
  for (const theme of ['light', 'dark']) {
    await page.goto(`${base}?theme=${theme}#states`, { waitUntil: 'networkidle' })
    const pairs = await page.evaluate(() => {
      const style = getComputedStyle(document.documentElement)
      const get = (n) => style.getPropertyValue(n).trim()
      return [
        ['body', get('--text'), get('--panel')],
        ['secondary', get('--secondary'), get('--panel')],
        ['muted', get('--muted'), get('--panel')],
        ['primary-button', get('--on-blue'), get('--blue')],
        ['status-pass', get('--green'), get('--panel')],
        ['status-violation', get('--red'), get('--panel')],
        ['status-not-run', get('--amber'), get('--panel')],
        ['selected-text', get('--text'), get('--selected')],
      ]
    })
    const luminance = (hex) => {
      let h = hex.replace('#', '')
      if (h.length === 3)
        h = h
          .split('')
          .map((x) => x + x)
          .join('')
      const rgb = [0, 2, 4]
        .map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
        .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
      return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722
    }
    for (const [name, fg, bg] of pairs) {
      const a = luminance(fg),
        b = luminance(bg)
      const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
      report.contrast.push({
        theme,
        name,
        fg,
        bg,
        ratio: Number(ratio.toFixed(2)),
        pass: ratio >= 4.5,
      })
    }
  }
  await page.goto(
    `file://${path.join(root, 'web/prototypes/workspace-review/index.html')}#assets`,
    { waitUntil: 'load' },
  )
  await check('Standalone file opens offline with local assets', async () => {
    assert.equal(await page.locator('tbody tr').count(), 8)
    await page.locator('[data-action="theme"]').click()
    assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark')
  })
  report.pass =
    report.errors.length === 0 &&
    report.viewportChecks.every((c) => !c.horizontalOverflow && !c.clipped?.length) &&
    report.contrast.every((c) => c.pass)
} catch (e) {
  report.errors.push(e.stack)
  if (page) await page.screenshot({ path: path.join(output, 'verification-failure.png') })
  report.pass = false
} finally {
  await browser.close()
  await fs.writeFile(path.join(output, 'verification.json'), `${JSON.stringify(report, null, 2)}\n`)
}
console.log(
  JSON.stringify(
    {
      pass: report.pass,
      viewportChecks: report.viewportChecks.length,
      interactions: report.interactions.length,
      layoutIssues: report.viewportChecks.filter((x) => x.horizontalOverflow || x.clipped?.length),
      errors: report.errors,
    },
    null,
    2,
  ),
)
if (!report.pass) process.exitCode = 1
