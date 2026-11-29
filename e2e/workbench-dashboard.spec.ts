import copy from '../web/src/locales/en-US.json' with { type: 'json' }
import {
  capture,
  expect,
  expectNoPageOverflow,
  responseData,
  settleApi,
  test,
} from './ui-redesign-fixtures'

test('workbench keeps the current result, frozen run and useful destinations together @workbench @real-api', async ({
  signedIn: page,
  identity,
  routeCatalog: data,
  evidence,
}, info) => {
  await responseData(await identity.api.post(`/api/v1/extraction/graph/${data.graphId}/switch`))
  for (const [width, height] of [
    [1280, 800],
    [1440, 900],
    [1920, 1080],
  ]) {
    await page.setViewportSize({ width, height })
    await page.goto('/')
    const result = page.locator('.observation-panel')
    await expect(result.locator('.result-value')).toContainText(String(data.graphId))
    await expect(result.locator('.result-count')).toHaveCount(3)
    await expect(result.locator('.provenance-line a')).toHaveAttribute(
      'href',
      `/extraction/runs?run=${data.runId}`,
    )
    await expect(result.locator('.result-summary a')).toHaveAttribute(
      'href',
      `/graph?graph=${data.graphId}`,
    )
    await expect(page.locator('.pipeline .pipe-step')).toHaveCount(6)
    await expect(page.locator('.draft-links a')).toHaveCount(4)
    await expect(page.locator('.dashboard-run-row').first()).toBeVisible()
    await settleApi(page, evidence)
    await expectNoPageOverflow(page)
    await capture(
      page,
      info,
      evidence,
      `workbench-dashboard-${width}`,
      'real current graph and immutable run context with bounded previews',
    )
  }
  await page.evaluate(() => localStorage.setItem('kg-locale', 'en-US'))
  await page.reload()
  await expect(page.locator('.recent-runs h2')).toHaveText(copy.workbenchDashboard.activity)
  await expect(page.locator('.dashboard')).not.toContainText('workbenchDashboard.')
  await expectNoPageOverflow(page)
})

test('failed current result metadata has an independent retry and retains global counts @workbench @real-api', async ({
  signedIn: page,
  identity,
  routeCatalog: data,
  network,
  evidence,
}) => {
  await responseData(await identity.api.post(`/api/v1/extraction/graph/${data.graphId}/switch`))
  await network.failOnce({ path: '/extraction/graph-view' })
  await page.goto('/')
  const result = page.locator('.observation-panel')
  await expect(result.getByRole('alert')).toBeVisible()
  await expect(result.locator('.result-count')).toHaveCount(0)
  await expect(page.locator('.asset-value')).toHaveCount(7)
  await result.getByRole('button', { name: '重试', exact: true }).click()
  await expect(result.locator('.result-count')).toHaveCount(3)
  await settleApi(page, evidence)
})
