import copy from '../web/src/locales/zh-CN.json' with { type: 'json' }
import type { components } from '../web/src/api/schema'
import {
  expect,
  expectNoPageOverflow,
  getData,
  responseData,
  test,
  uniqueName,
} from './ui-redesign-fixtures'

test('frozen mapping graph shows partial scope, keyboard selection and viewport controls @real-api', async ({
  signedIn: page,
  routeCatalog: data,
  identity,
}, info) => {
  await page.goto(`/extraction?mapping=${data.mappingId}`)
  await page.locator('.wizard-step').nth(2).click()
  await page.getByRole('button', { name: copy.dataAccess.mapping.graphView, exact: true }).click()
  const canvas = page.getByTestId('mapping-type-canvas')
  await expect(canvas).toContainText('冻结本体 v1')
  await expect(canvas.locator('[data-kind="RELATION"]')).toContainText(
    copy.mappingCanvas.states.UNMAPPED,
  )
  const entity = canvas
    .locator('[data-node-id]')
    .filter({ hasText: data.published.label_i18n['zh-CN'] })
    .first()
  await entity.focus()
  await page.keyboard.press('Enter')
  await expect(canvas.locator('.node-detail')).toContainText('enterprise')
  await canvas
    .locator('.node-detail')
    .getByRole('button', { name: copy.common.close, exact: true })
    .focus()
  await page.keyboard.press('Escape')
  await expect(canvas.locator('.node-detail')).toHaveCount(0)
  await expect(entity).toBeFocused()
  await page.keyboard.press('Enter')
  await canvas.getByRole('button', { name: copy.mappingCanvas.configuration, exact: true }).click()
  await expect(page.locator('.frozen-mapping [data-mapping-kind="ENTITY"]')).toBeFocused()
  const zoom = canvas.locator('output')
  const initial = await zoom.textContent()
  await canvas.getByRole('button', { name: copy.mappingCanvas.zoomIn, exact: true }).click()
  await expect(zoom).not.toHaveText(initial!)
  await canvas.getByRole('button', { name: copy.mappingCanvas.fit, exact: true }).click()
  const viewport = canvas.locator('.type-viewport')
  const before = await viewport.locator(':scope > g').getAttribute('transform')
  await viewport.hover()
  await page.mouse.wheel(80, 90)
  await expect(viewport.locator(':scope > g')).not.toHaveAttribute('transform', before!)
  await expect(zoom).toHaveText(initial!)
  await canvas.getByLabel(copy.mappingCanvas.search, { exact: true }).fill(data.relation.name)
  await expect(canvas.locator('[data-kind="ENTITY"][data-context-only]')).toHaveCount(1)
  await expect(canvas.locator('.source-node')).toHaveCount(0)
  await expect(canvas.locator('.edge-source, .edge-target')).toHaveCount(2)
  await canvas.getByRole('button', { name: copy.mappingCanvas.reset, exact: true }).click()
  await expect(canvas.locator('[data-kind="ENTITY"]')).toHaveCount(2)
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 })
    await expectNoPageOverflow(page)
    await canvas.screenshot({ path: info.outputPath(`frozen-canvas-${width}.png`) })
  }
  const statistics = await getData<{ entity_total: number; relation_total: number }>(
    identity.api,
    `/extraction/runs/${data.runId}/type-statistics`,
  )
  expect(statistics.entity_total).toBeGreaterThan(0)
  expect(statistics.relation_total).toBe(0)
})

test('task creation and pending task use the same frozen mapping scope @real-api', async ({
  signedIn: page,
  routeCatalog: data,
  identity,
}, info) => {
  const revision = await getData<{ id: number }>(
    identity.api,
    `/mappings/${data.mappingId}/published`,
  )
  const pending = await responseData<{ id: number }>(
    await identity.api.post('/api/v1/extraction/tasks', {
      data: {
        mapping_revision_id: revision.id,
        datasource_id: data.datasourceId,
        namespace: 'https://example.org/task-canvas/',
        run_after: '2099-01-01T00:00:00Z',
      },
    }),
  )
  await page.goto('/extraction/tasks')
  await page.getByRole('button', { name: copy.tasks.createTitle, exact: true }).click()
  const drawer = page.getByRole('dialog')
  const mappingInput = drawer.getByRole('combobox', { name: copy.tasks.mapping, exact: false })
  await mappingInput.click()
  await page.getByRole('option', { name: data.mappingName, exact: true }).click()
  await expect(mappingInput).toHaveValue(data.mappingName)
  const canvas = drawer.getByTestId('mapping-type-canvas')
  await expect(canvas).toContainText('冻结本体 v1')
  await expect(canvas).toContainText(copy.mappingCanvas.execution.NOT_RUN)
  await expect(canvas).toContainText(copy.mappingCanvas.scopeHint)
  await page.setViewportSize({ width: 390, height: 844 })
  await expectNoPageOverflow(page)
  // Exercise dismissal with an open select before testing drawer cancellation.
  await mappingInput.press('ArrowDown')
  await expect(mappingInput).toHaveAttribute('aria-expanded', 'true')
  await mappingInput.press('Escape')
  await expect(mappingInput).toHaveAttribute('aria-expanded', 'false')
  await expect(mappingInput).toHaveValue(data.mappingName)
  await expect(drawer).toBeVisible()
  await canvas.scrollIntoViewIfNeeded()
  await drawer.screenshot({ path: info.outputPath('task-create-mobile.png') })
  page.once('dialog', (dialog) => dialog.accept())
  await drawer.getByRole('button', { name: copy.common.cancel, exact: true }).click()
  await expect(drawer).not.toBeVisible()
  const row = page
    .getByRole('row')
    .filter({ has: page.getByRole('cell', { name: String(pending.id), exact: true }) })
    .first()
  await row.getByRole('button', { name: copy.mappingCanvas.view, exact: true }).click()
  await expect(page.getByRole('dialog').getByTestId('mapping-type-canvas')).toContainText(
    copy.mappingCanvas.execution.NOT_RUN,
  )
})

test('run graph presents complete result totals and existing entity browser entry @real-api', async ({
  signedIn: page,
  routeCatalog: data,
  identity,
}, info) => {
  const stats = await getData<{ entity_total: number }>(
    identity.api,
    `/extraction/runs/${data.runId}/type-statistics`,
  )
  await page.goto(`/extraction/runs?run=${data.runId}`)
  const view = page.getByTestId('frozen-type-view')
  await expect(view).toContainText(copy.mappingCanvas.published)
  await expect(view.locator('.type-results strong')).toContainText(String(stats.entity_total))
  await view.getByTestId('mapping-type-canvas').locator('[data-kind="ENTITY"]').first().click()
  await expect(view.locator('.node-detail')).toContainText(copy.mappingCanvas.execution.HAS_DATA)
  await expect(
    view.getByRole('link', { name: copy.page.graphEntities, exact: true }),
  ).toHaveAttribute('href', `/graph/entities?graph=${data.graphId}`)
  await view.screenshot({ path: info.outputPath('run-canvas-results.png') })
})

test('draft graph links configuration and a failed empty result stays explicit @real-api', async ({
  signedIn: page,
  routeCatalog: data,
  identity,
}, info) => {
  const published = await getData<components['schemas']['MappingRevisionOut']>(
    identity.api,
    `/mappings/${data.mappingId}/published`,
  )
  const draft = await responseData<components['schemas']['MappingBrief']>(
    await identity.api.post('/api/v1/mappings', {
      data: {
        name: uniqueName('CanvasDraft'),
        ontology_id: data.ontology.id,
        draft: {
          entity_maps: published.entity_maps.map((map) => ({
            ...map,
            table: 'canvas_missing_source',
          })),
          rel_maps: [],
        },
      },
    }),
  )
  const source = await getData<{ name: string }>(identity.api, `/datasources/${data.datasourceId}`)
  await page.goto(`/extraction?mapping=${draft.id}`)
  await expect(page.getByTestId('entity-mapping')).toHaveCount(1)
  await page.locator('.wizard-step').nth(1).click()
  await page.locator('.datasource-form').getByRole('combobox').first().click()
  await page.getByRole('option', { name: source.name + ' · sqlite', exact: true }).click()
  await expect(page.locator('.catalog-summary')).toBeVisible()
  await page.locator('.wizard-step').nth(2).click()
  await page.getByRole('button', { name: copy.dataAccess.mapping.graphView, exact: true }).click()
  const canvas = page.getByTestId('mapping-type-canvas')
  await expect(canvas).toContainText(copy.mappingCanvas.draftContext)
  await canvas.locator('.source-node').first().press('Enter')
  await canvas.getByRole('button', { name: copy.mappingCanvas.configuration, exact: true }).click()
  await expect(page.locator('[data-testid="entity-mapping"] :focus')).toHaveCount(1)
  await canvas.screenshot({ path: info.outputPath('draft-canvas.png') })

  const revision = await responseData<components['schemas']['MappingRevisionOut']>(
    await identity.api.post(`/api/v1/mappings/${draft.id}/publish`, {
      data: { if_match: draft.current_revision },
    }),
  )
  const result = await responseData<components['schemas']['RunStartResponse']>(
    await identity.api.post('/api/v1/extraction/runs', {
      data: {
        mapping_revision_id: revision.id,
        datasource_id: data.datasourceId,
        namespace: 'https://example.org/canvas-failed/',
      },
    }),
  )
  expect(result.run.status).toBe('FAILED')
  const stats = await getData<components['schemas']['RunTypeStatistics']>(
    identity.api,
    `/extraction/runs/${result.run.id}/type-statistics`,
  )
  expect(stats.entity_total).toBe(0)
  expect(stats.result_kind).toBe('CANDIDATE')
  await page.goto(`/extraction/runs?run=${result.run.id}`)
  const view = page.getByTestId('frozen-type-view')
  await expect(view.locator('.execution-status')).toContainText(copy.tasks.statuses.FAILED)
  await expect(view).toContainText(copy.mappingCanvas.candidate)
  await view.locator('[data-kind="ENTITY"]').first().click()
  await expect(view.locator('.node-detail')).toContainText(copy.mappingCanvas.execution.UNKNOWN)
  await expect(view.getByRole('link', { name: copy.page.graphEntities, exact: true })).toHaveCount(
    0,
  )
})
