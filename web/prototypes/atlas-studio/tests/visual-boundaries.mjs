/* eslint-disable no-console -- CLI browser verification results. */
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { chromium } = require('@playwright/test')
const browser = await chromium.launch({ headless: true })
const results = []
function moduleUrl(page, suffix) {
  const value = page.moduleUrls.get(suffix)
  if (!value) throw new Error(`module not loaded: ${suffix}`)
  return value
}
await mkdir('/tmp/atlas-review', { recursive: true })
async function check(name, action, viewport = { width: 1440, height: 900 }) {
  const context = await browser.newContext({ viewport, reducedMotion: 'reduce' })
  const page = await context.newPage()
  page.moduleUrls = new Map()
  page.on('request', (request) => {
    const url = new URL(request.url())
    page.moduleUrls.set(url.pathname, request.url())
  })
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  try {
    await action(page)
    assert.deepEqual(errors, [])
    results.push({ name, result: 'PASS' })
    console.log(name, 'PASS')
  } catch (error) {
    results.push({ name, result: 'FAIL', error: error.message })
    await page.screenshot({ path: `/tmp/atlas-review/visual-qa-failure-${results.length}.png` })
    throw error
  } finally {
    await context.close()
  }
}
try {
  await check('QA1 independent ontology route/save', async (page) => {
    await page.goto('http://127.0.0.1:4317/#/ontology/designer?ontology=onto-project')
    await page.locator('[data-relation-id="1"]').click()
    assert.match(await page.locator('.version-bar').innerText(), /onto-project/)
    await page.locator('#relation-zh').fill('项目独立标签')
    await page.getByRole('button', { name: '保存草稿', exact: true }).click()
    const value = await page.evaluate(
      async (url) => {
        const m = await import(url)
        return {
          project: m.cloneOntology('onto-project').links[0].zh,
          enterprise: m.cloneOntology().links[0].zh,
        }
      },
      moduleUrl(page, '/pages/visual/model.ts'),
    )
    assert.deepEqual(value, { project: '项目独立标签', enterprise: '' })
  })
  await check('QA2 frozen resource validation', async (page) => {
    await page.goto(
      'http://127.0.0.1:4317/#/ontology/designer?ontology=onto-enterprise&version=2.3',
    )
    await page.locator('[data-node-id="1"]').waitFor()
    const result = await page.evaluate(
      async ([modelUrl, stateUrl]) => {
        const m = await import(modelUrl)
        const { demo } = await import(stateUrl)
        m.runChecks()
        demo.assets.find((asset) => asset.name === 'Employee').properties = []
        return [m.checks(m.frozenOntology)[0].status, m.checks(m.visual.ontology)[0].status]
      },
      [moduleUrl(page, '/pages/visual/model.ts'), moduleUrl(page, '/state.ts')],
    )
    assert.deepEqual(result, ['PASS', 'VIOLATION'])
    await page.getByRole('button', { name: '运行校验', exact: true }).click()
    assert.match(await page.locator('.validation-block').innerText(), /A01/)
  })
  await check('QA3 mapped source/output and independent context fixture', async (page) => {
    await page.goto('http://127.0.0.1:4317/#/graph')
    await page.locator('[data-iri="https://example.org/employee/EMP-001"]').waitFor()
    const runId = await page.evaluate(
      async (url) => {
        const m = await import(url)
        const task = m.integrationState.tasks[0]
        task.revision.fields.find((field) => field.source === 'email').target = 'department_id'
        task.revision.fields.find((field) => field.source === 'department_id').target = 'email'
        return m.executeRun(task, 'partial').id
      },
      moduleUrl(page, '/pages/integration/integrationState.ts'),
    )
    await page.evaluate((id) => {
      location.hash = `/graph/evidence?entity=EMP-001&field=department_id&run=${id}`
    }, runId)
    await page.locator('[data-testid="source-field"]').waitFor()
    assert.equal(await page.locator('[data-testid="source-field"]').innerText(), 'email')
    assert.match(await page.locator('[data-testid="output-value"]').innerText(), /@example.org/)
    await page.evaluate((id) => {
      location.hash = `/graph?run=${id}`
    }, runId)
    await page.locator('.graph-workspace').waitFor()
    assert.equal(await page.locator('[data-edge-key="DIRECT:1"]').count(), 0)
    await page.evaluate((id) => {
      location.hash = `/graph/evidence?entity=EMP-001&fact=2&run=${id}`
    }, runId)
    await page.locator('.trace-values').waitFor()
    assert.match(await page.locator('.trace-values').innerText(), /project_participations/)
    assert.match(await page.locator('.trace-values').innerText(), /PART-002/)
    await page.getByRole('button', { name: '打开数据目录', exact: true }).click()
    await page.waitForURL(/table=project_participations/)
  })
  await check('QA4 empty filter recovery and dark type legend', async (page) => {
    await page.goto('http://127.0.0.1:4317/#/graph')
    await page.locator('.legend-dot').first().waitFor()
    for (const type of ['Employee', 'Department', 'Project'])
      await page.locator(`label:has(.legend-dot[data-type="${type}"]) [role="checkbox"]`).click()
    await page.locator('[data-testid="graph-reset-filters"]').click()
    await page.locator('.graph-workspace').waitFor()
    await page.evaluate(
      async (url) => {
        const { demo } = await import(url)
        demo.theme = 'dark'
      },
      moduleUrl(page, '/state.ts'),
    )
    const colors = await page.evaluate(() => {
      return [
        ['Department', 'https://example.org/department/D-001'],
        ['Project', 'https://example.org/project/P-001'],
      ].map(([type, iri]) => {
        const legend = document.querySelector(`.legend-dot[data-type="${type}"]`)
        const node = document.querySelector(`[data-iri="${iri}"]`)
        const probe = document.createElement('span')
        probe.style.background = node.style.getPropertyValue('--node-color')
        node.parentElement.appendChild(probe)
        const actual = getComputedStyle(probe).backgroundColor
        probe.remove()
        return [getComputedStyle(legend).backgroundColor, actual]
      })
    })
    for (const pair of colors) assert.equal(pair[0], pair[1])
    await page.screenshot({ path: '/tmp/atlas-review/visual-legend-dark-fixed.png' })
  })
  await check(
    'V1 narrow default focus, readable fields and visible tools',
    async (page) => {
      await page.goto('http://127.0.0.1:4317/#/ontology/designer')
      await page.locator('[data-node-id="1"]').waitFor()
      const host = page.locator('.canvas-host')
      const scene = host.locator('svg > g')
      const transform = await scene.getAttribute('transform')
      const scale = Number(transform.match(/scale\(([^)]+)/)[1])
      assert.ok(scale >= 0.85, transform)
      const tools = await page.locator('.canvas-controls').boundingBox()
      assert.ok(tools.y >= 0 && tools.y + tools.height < 844, JSON.stringify(tools))
      const font = await page
        .locator('.node-field')
        .first()
        .evaluate((element) => parseFloat(getComputedStyle(element).fontSize))
      assert.ok(font * scale >= 12)
      await page.screenshot({ path: '/tmp/atlas-review/visual-designer-390-fixed.png' })
      const rect = await host.boundingBox()
      await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2)
      await page.mouse.wheel(20, 40)
      await page.waitForTimeout(100)
      assert.notEqual(await scene.getAttribute('transform'), transform)
      await page.getByRole('button', { name: '放大', exact: true }).click()
    },
    { width: 390, height: 844 },
  )
} finally {
  await writeFile('/tmp/atlas-review/visual-qa-results.json', JSON.stringify(results, null, 2))
  await browser.close()
}
