import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import {
  attachJson,
  camera,
  capture,
  clickEdge,
  createEntity,
  createNamespace,
  draft,
  drag,
  edge,
  expect,
  field,
  getData,
  historical,
  input,
  node,
  openDesigner,
  overlay,
  pick,
  position,
  post,
  published,
  responseData,
  restoreDocument,
  row,
  scene,
  select,
  settleApi,
  SNAPSHOT,
  test,
  uniqueName,
  waitForApi,
  writes,
  zh,
} from './ontology-coverage-support'
import type { Entity, Ontology, Positions, S } from './ontology-coverage-support'

// No shared catalog is mutated. APIs prepare independent prerequisites or read
// results; all actions under acceptance use the UI and the real isolated API.
test.afterEach(async ({ signedIn: page, evidence }, info) => {
  if (info.status === 'passed') {
    await settleApi(page, evidence)
    await capture(page, info, 'ontology-final-state')
  }
})

for (const role of ['ADMIN', 'EDITOR', 'VIEWER'] as const) {
  test.describe(`ontology acceptance ${role}`, () => {
    test.use({ role })

    test('test_0110_list_filters_capacity_failure_retry_and_designer_identity', async ({
      signedIn: page,
      identity,
      network,
    }, info) => {
      const prefix = uniqueName('OntoWindow')
      const resources: Ontology[] = []
      for (let index = 0; index < 22; index++)
        resources.push(
          await draft(identity.api, [], { name: prefix + String(index).padStart(2, '0') }),
        )
      const frozen = await published(identity.api, resources[21]!)
      await page.goto('/ontology/ontologies?page_size=10')
      const search = page.locator('.search-panel input[type="search"]')
      await search.fill(prefix)
      await search.press('Enter')
      await expect(page.locator('tbody tr')).toHaveCount(10)
      await expect(page.getByTestId('pagination-total')).toContainText('22')
      await select(page, zh.common.status, zh.resourceStatus.DRAFT)
      await expect(page.getByTestId('pagination-total')).toContainText('21')
      const pager = page.locator('.ui-pagination')
      await pager.locator('select').selectOption('20')
      await expect(page.locator('tbody tr')).toHaveCount(20)
      await pager.getByRole('button', { name: zh.runs.next, exact: true }).click()
      await expect(row(page, resources[20]!.name)).toBeVisible()
      await expect(page.locator('tbody tr')).toHaveCount(1)
      await expect(page).toHaveURL(
        (url) =>
          url.searchParams.get('q') === prefix &&
          url.searchParams.get('status') === 'DRAFT' &&
          url.searchParams.get('page') === '2' &&
          url.searchParams.get('page_size') === '20',
      )
      const acceptedUrl = page.url()
      await page.reload()
      await expect(row(page, resources[20]!.name)).toBeVisible()
      await expect(page).toHaveURL(acceptedUrl)
      await network.failOnce({ path: '/ontologies', query: { q: prefix } })
      await page
        .locator('.search-panel')
        .getByRole('button', { name: zh.graph.refresh, exact: true })
        .click()
      await expect(page.getByRole('alert')).toBeVisible()
      await expect(page).toHaveURL(acceptedUrl)
      await expect(pager.locator('select')).toBeDisabled()
      await expect(pager.getByRole('button', { name: zh.runs.next, exact: true })).toBeDisabled()
      await page.getByRole('alert').getByRole('button', { name: zh.ui.retry, exact: true }).click()
      await expect(row(page, resources[20]!.name)).toBeVisible()
      await expect(page).toHaveURL(acceptedUrl)
      await select(page, zh.common.status, zh.resourceStatus.PUBLISHED)
      await expect(row(page, frozen.name)).toBeVisible()
      await expect(page.locator('tbody tr')).toHaveCount(1)
      await search.fill('')
      await search.press('Enter')
      await expect(page).toHaveURL(
        (url) => !url.searchParams.has('q') && url.searchParams.get('status') === 'PUBLISHED',
      )
      await page
        .locator('.search-panel')
        .getByRole('button', { name: zh.ds.search.reset, exact: true })
        .click()
      await expect(page).toHaveURL(
        (url) =>
          !url.searchParams.has('q') &&
          !url.searchParams.has('status') &&
          !url.searchParams.has('page'),
      )
      await search.fill(resources[20]!.name)
      await search.press('Enter')
      await expect(row(page, resources[20]!.name)).toBeVisible()
      await row(page, resources[20]!.name)
        .getByRole('button', { name: zh.ontology.openDesigner, exact: true })
        .click()
      await expect(page).toHaveURL(
        (url) =>
          url.pathname === '/ontology/designer' &&
          url.searchParams.get('ontology') === String(resources[20]!.id),
      )
      await expect(
        page.getByRole('combobox', { name: zh.designer.selectOntology, exact: true }),
      ).toHaveValue(resources[20]!.name)
      await expect(page.locator('.studio-object h1')).toHaveText(resources[20]!.name)
      await attachJson(info, 'list-identity', {
        role,
        ids: resources.map((item) => item.id),
        acceptedUrl,
      })
    })

    test('test_0115_0117_0118_selection_camera_and_single_layer_escape', async ({
      signedIn: page,
      identity,
    }, info) => {
      const data = await scene(identity.api)
      await openDesigner(page, data.ontology)
      await expect(page.locator('.node')).toHaveCount(2)
      await expect(page.locator('.edge-hit')).toHaveCount(2)
      const observed = writes(page)
      const source = node(page, data.source.id)
      await source.click()
      await expect(source).toHaveAttribute('aria-pressed', 'true')
      await expect(page.locator('.inspect-iri')).toHaveText(data.source.iri)
      await expect(page.locator('.inspect-props code')).toHaveText('Kept')
      await page
        .locator('#designer-inspector')
        .getByRole('button', { name: zh.common.close, exact: true })
        .click()
      await expect(source).toBeFocused()
      await source.press('Space')
      await expect(page.locator('.inspect-iri')).toHaveText(data.source.iri)
      await page
        .locator('#designer-inspector')
        .getByRole('button', { name: zh.common.close, exact: true })
        .click()
      await node(page, data.target.id).focus()
      await node(page, data.target.id).press('Enter')
      await expect(page.locator('.inspect-iri')).toHaveText(data.target.iri)
      await clickEdge(page, data.first.id)
      await expect(page.locator('.inspect-iri')).toHaveText(data.first.iri)
      await expect(page.locator('.edge.selected .edge-hit')).toHaveAttribute(
        'data-selection',
        `rel-${data.first.id}`,
      )
      await edge(page, data.second.id).focus()
      await edge(page, data.second.id).press('Enter')
      await expect(page.locator('.inspect-iri')).toHaveText(data.second.iri)
      await expect(page.locator('.edge.selected .edge-hit')).toHaveAttribute(
        'data-selection',
        `rel-${data.second.id}`,
      )
      await expect(source).toHaveAttribute('aria-pressed', 'false')
      const canvas = page.locator('.canvas')
      const box = await canvas.boundingBox()
      expect(box).not.toBeNull()
      await page.mouse.move(box!.x + box!.width - 30, box!.y + box!.height / 2)
      const before = await camera(page)
      await page.mouse.wheel(35, 60)
      await expect.poll(() => camera(page)).not.toEqual(before)
      expect((await camera(page)).scale).toBe(before.scale)
      const pan = await camera(page)
      await page.keyboard.down('Control')
      try {
        await page.mouse.wheel(0, -80)
      } finally {
        await page.keyboard.up('Control')
      }
      await expect.poll(async () => (await camera(page)).scale).toBeGreaterThan(pan.scale)
      await canvas.focus()
      const keyboard = await camera(page)
      await canvas.press('ArrowRight')
      await expect.poll(async () => (await camera(page)).x).toBeCloseTo(keyboard.x - 48, 4)
      await canvas.press('Home')
      const fitted = await camera(page)
      await page.getByRole('button', { name: zh.designer.zoomOut, exact: true }).click()
      await expect.poll(async () => (await camera(page)).scale).toBeLessThan(fitted.scale)
      await page.getByRole('button', { name: zh.designer.fitView, exact: true }).click()
      await expect.poll(async () => (await camera(page)).scale).toBeCloseTo(fitted.scale, 4)
      await page.getByRole('button', { name: zh.designerUi.legend, exact: true }).click()
      await canvas.focus()
      await canvas.press('Escape')
      await expect(page.locator('.legend')).toBeHidden()
      await expect(page.locator('#designer-inspector')).toBeVisible()
      await expect(
        page.getByRole('button', { name: zh.designerUi.legend, exact: true }),
      ).toBeFocused()
      await page.keyboard.press('Escape')
      await expect(page.locator('#designer-inspector')).toBeHidden()
      await expect(edge(page, data.second.id)).toBeFocused()
      await page.getByRole('button', { name: zh.graphStudio.focus, exact: true }).click()
      await expect(page.locator('.designer')).toHaveClass(/focus-mode/)
      await expect(page.locator('#designer-resources')).toBeHidden()
      await page.keyboard.press('Escape')
      await expect(page.locator('.designer')).not.toHaveClass(/focus-mode/)
      await expect(page.locator('#designer-resources')).toBeVisible()
      if (role === 'VIEWER') {
        await expect(
          page.getByRole('button', { name: zh.designer.createOnCanvas, exact: true }),
        ).toBeDisabled()
        await expect(
          page
            .locator('.studio-actions')
            .getByRole('button', { name: zh.common.publish, exact: true }),
        ).toBeDisabled()
      }
      expect(observed).toEqual([])
      expect(
        (
          await getData<S['CanvasLayoutOut']>(
            identity.api,
            `/ontologies/${data.ontology.id}/canvas`,
          )
        ).positions,
      ).toEqual(data.positions)
      await attachJson(info, 'selection-and-camera', {
        role,
        first: data.first.id,
        second: data.second.id,
        before,
        fitted,
      })
    })

    test('test_0112_frozen_failure_retry_and_old_read_cannot_replace_new_ontology', async ({
      signedIn: page,
      identity,
      network,
    }, info) => {
      const data = await historical(identity.api)
      const otherEntity = await createEntity(identity.api, data.ns.id)
      const other = await draft(identity.api, [otherEntity.id])
      await openDesigner(page, data.ontology)
      await node(page, data.entity.id).press('Enter')
      await expect(page.locator('.inspect-props code')).toHaveText(['Kept', 'CurrentOnly'])
      const path = `/ontologies/${data.ontology.id}/revisions/1/contents`
      await network.failOnce({ path })
      await select(
        page,
        zh.designerUi.versionView,
        zh.designerUi.frozenVersion.replace('{revision}', '1'),
      )
      await expect(page.getByRole('alert')).toContainText(zh.designerUi.snapshotUnavailable)
      await expect(page.locator('.node')).toHaveCount(0)
      await expect(page.locator('.inspect-props')).toHaveCount(0)
      await page
        .getByRole('alert')
        .getByRole('button', { name: zh.graph.refresh, exact: true })
        .click()
      await expect(node(page, data.entity.id)).toBeVisible()
      await node(page, data.entity.id).press('Enter')
      await expect(page.locator('.inspect-iri')).toHaveText(data.entity.iri)
      await expect(page.locator('.inspect-props code')).toHaveText('Kept')
      await expect(page.locator('.resource-context')).toHaveText(
        zh.designerUi.frozenResource.replace('{revision}', '1'),
      )
      await expect(
        page.getByRole('button', { name: zh.designerUi.saveLayout, exact: true }),
      ).toBeDisabled()
      await expect(
        page
          .locator('.studio-actions')
          .getByRole('button', { name: zh.common.publish, exact: true }),
      ).toBeDisabled()
      const frozenPosition = await position(page, data.entity.id)
      const observed = writes(page)
      await drag(page, data.entity.id)
      expect(await position(page, data.entity.id)).toEqual(frozenPosition)
      expect(observed).toEqual([])
      await select(page, zh.designerUi.versionView, zh.designerUi.workingContent)
      await node(page, data.entity.id).press('Enter')
      await expect(page.locator('.inspect-props code')).toHaveText(['Kept', 'CurrentOnly'])
      const held = await network.hold({ path })
      try {
        await select(
          page,
          zh.designerUi.versionView,
          zh.designerUi.frozenVersion.replace('{revision}', '1'),
        )
        await expect.poll(held.hits).toBe(1)
        await select(page, zh.designer.selectOntology, other.name)
        await expect(page).toHaveURL((url) => url.searchParams.get('ontology') === String(other.id))
        await expect(node(page, otherEntity.id)).toBeVisible()
      } finally {
        held.release()
      }
      await expect(page.locator('.studio-object h1')).toHaveText(other.name)
      await expect(page.locator('.node')).toHaveCount(1)
      await expect(node(page, data.entity.id)).toHaveCount(0)
      await node(page, otherEntity.id).press('Enter')
      await expect(page.locator('.inspect-iri')).toHaveText(otherEntity.iri)
      await expect(
        page.getByRole('combobox', { name: zh.designerUi.versionView, exact: true }),
      ).toHaveValue(zh.designerUi.workingContent)
      await attachJson(info, 'history-ownership', {
        role,
        original: data.ontology.id,
        current: other.id,
        frozen: data.frozen,
      })
    })

    test('test_0127_0128_export_two_formats_and_inspect_real_frozen_payload', async ({
      signedIn: page,
      identity,
      network,
    }, info) => {
      const data = await historical(identity.api)
      await page.goto(`/governance/export?ontology=${data.ontology.id}&revision=1`)
      const controls = page.locator('.exchange-controls')
      await expect(field(page, controls, zh.export.ontology).getByRole('combobox')).toContainText(
        '',
      )
      await expect(field(page, controls, zh.export.ontology).getByRole('combobox')).toHaveValue(
        `${data.ontology.name} · ${data.ontology.name}`,
      )
      const resource = page
        .locator('.history-register')
        .getByRole('button', { name: `${data.entity.name} · r1`, exact: true })
      await resource.click()
      const inspector = page.locator('.history-inspector .detail')
      await expect(inspector).toContainText(data.entity.iri)
      await expect(inspector).toContainText(data.frozen.checksum)
      await expect(inspector).toContainText(data.entity.iri + '/Kept')
      await expect(inspector).not.toContainText('CurrentOnly')
      const paths: string[] = []
      for (const [format, label, mime, extension] of [
        ['turtle', zh.export.formats.turtle, 'text/turtle', 'ttl'],
        ['json-ld', zh.export.formats.jsonld, 'application/ld+json', 'jsonld'],
      ] as const) {
        await pick(page, field(page, controls, zh.export.format), label)
        const response = waitForApi(page, {
          path: `/ontologies/${data.ontology.id}/export`,
          query: { format, revision: '1' },
        })
        const download = page.waitForEvent('download')
        await controls.getByRole('button', { name: zh.export.download, exact: true }).click()
        const result = await response
        expect(result.status()).toBe(200)
        expect(result.headers()['content-type']).toContain(mime)
        const file = await download
        expect(file.suggestedFilename()).toBe(`${data.ontology.name}-r1.${extension}`)
        const path = info.outputPath(`frozen-r1.${extension}`)
        await file.saveAs(path)
        expect(readFileSync(path, 'utf8')).not.toContain('CurrentOnly')
        paths.push(path)
        await expect(
          page.getByRole('status').filter({ hasText: zh.export.downloaded }),
        ).toBeVisible()
      }
      // Local RDF comparison only. Both inputs are real UI downloads; no model,
      // destination server, remote JSON-LD context, or successful route mock.
      execFileSync(
        join(SNAPSHOT, 'server/.venv/bin/python'),
        [
          '-c',
          'import sys; from rdflib import Graph, URIRef, RDFS, OWL; from rdflib.compare import isomorphic; a=Graph().parse(sys.argv[1],format="turtle"); b=Graph().parse(sys.argv[2],format="json-ld"); assert isomorphic(a,b); labels=list(a.objects(URIRef(sys.argv[3]),RDFS.label)); assert {x.language.lower() for x in labels} == {"zh-cn","en-us"}; assert str(a.value(URIRef(sys.argv[4]),OWL.versionInfo)) == "1"',
          ...paths,
          data.entity.iri,
          data.ontology.iri,
        ],
        { timeout: 15_000 },
      )
      await network.failOnce({ path: `/ontologies/${data.ontology.id}/export` })
      const failed = waitForApi(page, { path: `/ontologies/${data.ontology.id}/export` })
      await controls.getByRole('button', { name: zh.export.download, exact: true }).click()
      expect((await failed).status()).toBe(503)
      await expect(
        page.locator('.export-page > .ui-alert').filter({ hasText: zh.export.downloaded }),
      ).toHaveCount(0)
      await expect(page.getByRole('alert')).toBeVisible()
      await page
        .getByRole('alert')
        .getByRole('button', { name: zh.governanceUi.retry, exact: true })
        .click()
      await expect(
        controls.getByRole('button', { name: zh.export.download, exact: true }),
      ).toBeEnabled()
      expect(
        await getData<S['OntologyHistoryResourceOut']>(
          identity.api,
          `/ontologies/${data.ontology.id}/revisions/1/resources/${data.entity.id}`,
        ),
      ).toEqual(data.frozen)
      await attachJson(info, 'export-files', { role, paths, frozen: data.frozen })
    })
  })
}

for (const role of ['ADMIN', 'EDITOR'] as const) {
  test.describe(`ontology acceptance ${role}`, () => {
    test.use({ role })

    test('test_0109_metadata_validation_edit_and_delete_reference_protection', async ({
      signedIn: page,
      identity,
      evidence,
    }, info) => {
      const duplicate = await draft(identity.api)
      await page.goto('/ontology/ontologies')
      await page
        .locator('.page-header')
        .getByRole('button', { name: zh.ontology.create, exact: true })
        .click()
      const panel = overlay(page)
      const observed = writes(page)
      await panel.getByRole('button', { name: zh.common.save, exact: true }).click()
      await expect(input(page, panel, zh.common.name)).toHaveAttribute('aria-invalid', 'true')
      await expect(input(page, panel, zh.common.iri)).toHaveAttribute('aria-invalid', 'true')
      expect(observed).toEqual([])
      await input(page, panel, zh.common.name).fill('invalid-name')
      await input(page, panel, zh.common.iri).fill('https://example.org/independent/')
      await input(page, panel, zh.common.labelZh).fill('本体中文标签')
      await panel.getByRole('button', { name: zh.common.save, exact: true }).click()
      await expect(input(page, panel, zh.common.name)).toHaveAttribute('aria-invalid', 'true')
      expect(observed).toEqual([])
      await input(page, panel, zh.common.name).fill(duplicate.name)
      for (const status of [400, 409])
        evidence.allowedFailures.push({ path: '/api/v1/ontologies', method: 'POST', status })
      const rejected = waitForApi(page, { path: '/ontologies', method: 'POST' })
      await panel.getByRole('button', { name: zh.common.save, exact: true }).click()
      expect((await (await rejected).json()).code).toBe('KG.ALREADY_EXISTS')
      await expect(panel.getByRole('alert')).toBeVisible()
      await expect(input(page, panel, zh.common.labelZh)).toHaveValue('本体中文标签')
      const name = uniqueName('UiOntologyMetadata')
      const iri = `https://example.org/${name}/ontology`
      await input(page, panel, zh.common.name).fill(name)
      await input(page, panel, zh.common.iri).fill(iri)
      await input(page, panel, zh.common.labelEn).fill('Ontology metadata')
      await input(page, panel, zh.common.definitionZh).fill('中文定义原文')
      await input(page, panel, zh.common.definitionEn).fill('Original English definition')
      const created = waitForApi(page, { path: '/ontologies', method: 'POST' })
      await panel.getByRole('button', { name: zh.common.save, exact: true }).click()
      const ontology = await responseData<Ontology>(await created)
      expect(ontology).toMatchObject({ name, iri, status: 'DRAFT', current_revision: 0 })
      await expect(page).toHaveURL(
        (url) => url.searchParams.get('ontology') === String(ontology.id),
      )
      await page.goto(`/ontology/ontologies?q=${name}`)
      await row(page, name).getByRole('button', { name: zh.common.edit, exact: true }).click()
      await expect(input(page, overlay(page), zh.common.definitionEn)).toHaveValue(
        'Original English definition',
      )
      await expect(input(page, overlay(page), zh.common.name)).toBeDisabled()
      await expect(input(page, overlay(page), zh.common.iri)).toBeDisabled()
      await input(page, overlay(page), zh.common.labelZh).fill('更新中文标签')
      await input(page, overlay(page), zh.common.labelEn).fill('Updated label')
      await input(page, overlay(page), zh.common.definitionZh).fill('更新中文定义')
      await input(page, overlay(page), zh.common.definitionEn).fill('Updated definition')
      const saved = waitForApi(page, { path: `/ontologies/${ontology.id}`, method: 'PUT' })
      await overlay(page).getByRole('button', { name: zh.common.save, exact: true }).click()
      await responseData(await saved)
      await expect(overlay(page)).toBeHidden()
      expect(await getData<Ontology>(identity.api, `/ontologies/${ontology.id}`)).toMatchObject({
        name,
        iri,
        label_i18n: { 'zh-CN': '更新中文标签', 'en-US': 'Updated label' },
        definition_i18n: { 'zh-CN': '更新中文定义', 'en-US': 'Updated definition' },
      })
      await row(page, name).getByRole('button', { name: zh.common.delete, exact: true }).click()
      const removed = waitForApi(page, { path: `/ontologies/${ontology.id}`, method: 'DELETE' })
      await page
        .getByRole('alertdialog')
        .getByRole('button', { name: zh.common.confirm, exact: true })
        .click()
      await responseData(await removed)
      await expect(row(page, name)).toHaveCount(0)
      expect((await identity.api.get(`/api/v1/ontologies/${ontology.id}`)).status()).toBe(404)
      const protectedOntology = await published(identity.api, duplicate)
      const mapping = await post<S['MappingOut']>(identity.api, '/mappings', {
        name: uniqueName('OntologyGuardMapping'),
        ontology_id: protectedOntology.id,
        draft: { entity_maps: [], rel_maps: [] },
      })
      await page.goto(`/ontology/ontologies?q=${duplicate.name}`)
      await row(page, duplicate.name)
        .getByRole('button', { name: zh.common.delete, exact: true })
        .click()
      for (const status of [400, 409])
        evidence.allowedFailures.push({
          path: `/api/v1/ontologies/${duplicate.id}`,
          method: 'DELETE',
          status,
        })
      const guarded = waitForApi(page, { path: `/ontologies/${duplicate.id}`, method: 'DELETE' })
      await page
        .getByRole('alertdialog')
        .getByRole('button', { name: zh.common.confirm, exact: true })
        .click()
      expect((await (await guarded).json()).code).toBe('KG.RESOURCE_IN_USE')
      await expect(page.getByRole('alert')).toBeVisible()
      await expect(row(page, duplicate.name)).toBeVisible()
      expect(await getData<Ontology>(identity.api, `/ontologies/${duplicate.id}`)).toEqual(
        protectedOntology,
      )
      expect(
        (await getData<S['MappingOut']>(identity.api, `/mappings/${mapping.id}`)).ontology_id,
      ).toBe(duplicate.id)
      await attachJson(info, 'metadata-and-delete', {
        role,
        created: ontology.id,
        protected: duplicate.id,
        mapping: mapping.id,
      })
    })

    test('test_0113_0114_pool_domain_members_create_and_remove_only_assembly_ref', async ({
      signedIn: page,
      identity,
    }, info) => {
      const data = await scene(identity.api)
      const ontology = await draft(identity.api)
      await openDesigner(page, ontology)
      const search = page.getByRole('textbox', { name: zh.designerUi.searchResources, exact: true })
      await search.fill(data.first.name)
      await expect(page.locator('.pool-item.addable')).toHaveCount(1)
      const added = waitForApi(page, { path: `/ontologies/${ontology.id}/refs`, method: 'POST' })
      await page.locator('.pool-item.addable').click()
      expect((await responseData<S['OntologyRefOut']>(await added)).resource_id).toBe(data.first.id)
      await expect(page.locator('.pool-item.on .pool-tag')).toHaveText(
        zh.designer.legendUnconfigured,
      )
      await expect(page.locator('.edge-hit')).toHaveCount(0)
      await expect(page.locator('.canvas-warn')).toContainText(data.first.name)
      await search.fill(data.source.name)
      await page.locator('.pool-item.addable').click()
      await expect(node(page, data.source.id)).toBeVisible()
      await search.fill(data.group.name)
      const members = waitForApi(page, {
        path: `/ontologies/${ontology.id}/domain-members`,
        method: 'POST',
      })
      await page.locator('.pool-item.addable').click()
      await responseData(await members)
      await expect(page.locator('.node')).toHaveCount(2)
      await expect(page.locator('.edge-hit')).toHaveCount(2)
      await expect(page.locator('.canvas-warn')).toHaveCount(0)
      const refs = await getData<S['OntologyRefOut'][]>(
        identity.api,
        `/ontologies/${ontology.id}/refs`,
      )
      expect(new Set(refs.map((item) => item.resource_id)).size).toBe(refs.length)
      for (const id of [data.source.id, data.target.id, data.first.id, data.second.id])
        expect(refs.filter((item) => item.resource_id === id)).toHaveLength(1)
      await search.fill(data.source.name)
      await expect(page.locator('.pool-item.addable')).toHaveCount(0)
      const observed = writes(page)
      await page.locator('.pool-item.on').click()
      await expect(page.locator('.inspect-iri')).toHaveText(data.source.iri)
      expect(observed).toEqual([])
      await search.fill('')
      await page.getByRole('button', { name: zh.designer.createOnCanvas, exact: true }).click()
      const panel = overlay(page)
      await panel.getByRole('button', { name: zh.common.create, exact: true }).click()
      await expect(input(page, panel, zh.common.name)).toHaveAttribute('aria-invalid', 'true')
      await pick(
        page,
        field(page, panel, zh.designer.createNamespace),
        `${data.ns.prefix} → ${data.ns.iri}`,
      )
      await input(page, panel, zh.common.name).fill('bad-name')
      await panel.getByRole('button', { name: zh.common.create, exact: true }).click()
      await expect(input(page, panel, zh.common.name)).toHaveAttribute('aria-invalid', 'true')
      expect(observed).toEqual([])
      const name = uniqueName('CanvasCreated')
      await input(page, panel, zh.common.name).fill(name)
      await input(page, panel, zh.common.labelZh).fill(name)
      const created = waitForApi(page, { path: '/entity-types', method: 'POST' })
      await panel.getByRole('button', { name: zh.common.create, exact: true }).click()
      const entity = await responseData<Entity>(await created)
      expect(entity.status).toBe('DRAFT')
      await expect(panel).toBeHidden()
      await expect(node(page, entity.id)).toBeVisible()
      await node(page, entity.id).press('Enter')
      const ownRef = (
        await getData<S['OntologyRefOut'][]>(identity.api, `/ontologies/${ontology.id}/refs`)
      ).find((item) => item.resource_id === entity.id)!
      const removed = waitForApi(page, {
        path: `/ontologies/${ontology.id}/refs/${ownRef.id}`,
        method: 'DELETE',
      })
      await page
        .locator('#designer-inspector')
        .getByRole('button', { name: zh.designer.removeFromCanvas, exact: true })
        .click()
      await responseData(await removed)
      await expect(node(page, entity.id)).toHaveCount(0)
      expect((await getData<Entity>(identity.api, `/entity-types/${entity.id}`)).iri).toBe(
        entity.iri,
      )
      expect(
        (
          await getData<S['OntologyRefOut'][]>(identity.api, `/ontologies/${ontology.id}/refs`)
        ).some((item) => item.resource_id === entity.id),
      ).toBe(false)
      expect(observed.filter((item) => item.method === 'DELETE')).toEqual([
        {
          path: `/api/v1/ontologies/${ontology.id}/refs/${ownRef.id}`,
          method: 'DELETE',
          body: null,
        },
      ])
      await attachJson(info, 'pool-and-created-resource', {
        role,
        ontologyId: ontology.id,
        entityId: entity.id,
        refs,
        writes: observed,
      })
    })

    test('test_0116_0264_drag_cancel_save_layout_without_business_revision', async ({
      signedIn: page,
      identity,
      network,
    }, info) => {
      const data = await scene(identity.api)
      await openDesigner(page, data.ontology)
      const baseline = await getData<Ontology>(identity.api, `/ontologies/${data.ontology.id}`)
      const observed = writes(page)
      const original = await position(page, data.source.id)
      await drag(page, data.source.id, { x: 42, y: 24 }, true)
      expect(await position(page, data.source.id)).toEqual(original)
      await expect(
        page.getByRole('button', { name: zh.designerUi.saveLayout, exact: true }),
      ).toBeDisabled()
      await drag(page, data.source.id)
      const moved = await position(page, data.source.id)
      expect(moved).not.toEqual(original)
      const save = page.getByRole('button', { name: zh.designerUi.saveLayout, exact: true })
      await expect(save).toBeEnabled()
      await network.failOnce({ path: `/ontologies/${data.ontology.id}/canvas`, method: 'PUT' })
      const failed = waitForApi(page, {
        path: `/ontologies/${data.ontology.id}/canvas`,
        method: 'PUT',
      })
      await save.click()
      expect((await failed).status()).toBe(503)
      await expect(page.getByRole('alert')).toBeVisible()
      expect(await position(page, data.source.id)).toEqual(moved)
      expect(
        (
          await getData<S['CanvasLayoutOut']>(
            identity.api,
            `/ontologies/${data.ontology.id}/canvas`,
          )
        ).positions,
      ).toEqual(data.positions)
      const saved = waitForApi(page, {
        path: `/ontologies/${data.ontology.id}/canvas`,
        method: 'PUT',
      })
      await page
        .getByRole('alert')
        .getByRole('button', { name: zh.common.save, exact: true })
        .click()
      await responseData(await saved)
      await expect(save).toBeDisabled()
      const expected: Positions = { ...data.positions, [data.source.id]: moved }
      expect(observed).toHaveLength(2)
      for (const write of observed)
        expect(write).toEqual({
          path: `/api/v1/ontologies/${data.ontology.id}/canvas`,
          method: 'PUT',
          body: { positions: expected },
        })
      expect(
        (
          await getData<S['CanvasLayoutOut']>(
            identity.api,
            `/ontologies/${data.ontology.id}/canvas`,
          )
        ).positions,
      ).toEqual(expected)
      expect(await getData<Ontology>(identity.api, `/ontologies/${data.ontology.id}`)).toEqual(
        baseline,
      )
      await page.reload()
      await expect(node(page, data.source.id)).toBeVisible()
      expect(await position(page, data.source.id)).toEqual(moved)
      await page.getByRole('button', { name: zh.designer.autoLayout, exact: true }).click()
      await expect(save).toBeEnabled()
      await page.getByRole('button', { name: zh.designerUi.cancelLayout, exact: true }).click()
      expect(await position(page, data.source.id)).toEqual(moved)
      await expect(save).toBeDisabled()
      expect(observed).toHaveLength(2)
      expect(
        (await getData<Ontology>(identity.api, `/ontologies/${data.ontology.id}`)).edit_revision,
      ).toBe(baseline.edit_revision)
      await attachJson(info, 'layout-only-writes', { role, baseline, moved, writes: observed })
    })

    test('test_0119_rules_real_edit_conflict_retains_selection_and_retry', async ({
      signedIn: page,
      identity,
      evidence,
    }, info) => {
      const ontology = await draft(identity.api)
      const other = await draft(identity.api)
      const identifier = uniqueName('OntologyRule')
      const rule = await post<S['RuleOut']>(identity.api, '/governance/rules', {
        identifier,
        name_i18n: { 'zh-CN': identifier },
        category: 'quality',
        source_kind: 'ENTERPRISE',
        source_reference: 'https://example.org/policy',
        severity: 'INFO',
        language: 'OWL',
        execution: 'MANUAL',
        expression: '<https://example.org/Person> a <http://www.w3.org/2002/07/owl#Class> .',
      })
      await openDesigner(page, ontology)
      await page.getByRole('button', { name: zh.designer.configureRules, exact: true }).click()
      await pick(
        page,
        field(page, overlay(page), zh.designer.configureRules),
        `${identifier} · r${rule.revision}`,
      )
      const concurrent = await responseData<Ontology>(
        await identity.api.put(`/api/v1/ontologies/${ontology.id}`, {
          data: {
            if_match: ontology.current_revision,
            if_edit_match: ontology.edit_revision,
            label_i18n: { 'zh-CN': ontology.name + 'Concurrent' },
          },
        }),
      )
      evidence.allowedFailures.push({
        path: `/api/v1/ontologies/${ontology.id}`,
        method: 'PUT',
        status: 409,
      })
      const rejected = waitForApi(page, { path: `/ontologies/${ontology.id}`, method: 'PUT' })
      await overlay(page).getByRole('button', { name: zh.common.save, exact: true }).click()
      expect((await rejected).status()).toBe(409)
      expect((await (await rejected).json()).code).toBe('KG.REVISION_CONFLICT')
      await expect(overlay(page)).toBeVisible()
      await expect(field(page, overlay(page), zh.designer.configureRules)).toContainText(identifier)
      expect(await getData<Ontology>(identity.api, `/ontologies/${ontology.id}`)).toEqual(
        concurrent,
      )
      expect(
        await getData<S['OntologyRuleOut'][]>(identity.api, `/ontologies/${ontology.id}/rules`),
      ).toEqual([])
      await overlay(page).getByRole('button', { name: zh.common.cancel, exact: true }).click()
      await page
        .getByRole('alertdialog')
        .getByRole('button', { name: zh.designerUi.keepEditing, exact: true })
        .click()
      await expect(field(page, overlay(page), zh.designer.configureRules)).toContainText(identifier)
      await overlay(page).getByRole('button', { name: zh.common.cancel, exact: true }).click()
      await page
        .getByRole('alertdialog')
        .getByRole('button', { name: zh.designerUi.discard, exact: true })
        .click()
      await expect(overlay(page)).toBeHidden()
      await page
        .getByRole('alert')
        .getByRole('button', { name: zh.graph.refresh, exact: true })
        .click()
      await expect(page.locator('.studio-object h1')).toHaveText(ontology.name + 'Concurrent')
      await page.getByRole('button', { name: zh.designer.configureRules, exact: true }).click()
      await pick(
        page,
        field(page, overlay(page), zh.designer.configureRules),
        `${identifier} · r${rule.revision}`,
      )
      const saved = waitForApi(page, { path: `/ontologies/${ontology.id}`, method: 'PUT' })
      await overlay(page).getByRole('button', { name: zh.common.save, exact: true }).click()
      await responseData(await saved)
      await expect(overlay(page)).toBeHidden()
      expect(
        await getData<S['OntologyRuleOut'][]>(identity.api, `/ontologies/${ontology.id}/rules`),
      ).toEqual([expect.objectContaining({ rule_id: rule.id, pinned_revision: rule.revision })])
      expect(await getData<Ontology>(identity.api, `/ontologies/${other.id}`)).toEqual(other)
      await attachJson(info, 'rules-conflict', {
        role,
        ontology: ontology.id,
        concurrent,
        rule: rule.id,
      })
    })

    test('test_0111_0120_working_frozen_validation_publish_and_upstream_freeze', async ({
      signedIn: page,
      identity,
      evidence,
    }, info) => {
      const data = await scene(identity.api)
      await openDesigner(page, data.ontology)
      const validate = page
        .locator('.studio-actions')
        .getByRole('button', { name: zh.designer.runValidation, exact: true })
      const working = waitForApi(page, {
        path: `/validation/ontologies/${data.ontology.id}`,
        method: 'POST',
        query: { target: 'WORKING' },
      })
      await validate.click()
      const report = await responseData<S['ValidationReportOut']>(await working)
      expect(report).toMatchObject({
        target_id: data.ontology.id,
        binding: { target: 'WORKING', edit_revision: data.ontology.edit_revision },
      })
      const results = await getData<S['ValidationResultOut'][]>(
        identity.api,
        `/validation/reports/${report.report_id}/results`,
      )
      await expect(page.locator('.validation-list li')).toHaveCount(results.length)
      for (const [index, result] of results.entries())
        await expect(
          page.locator('.validation-list li').nth(index).locator('.check-tag'),
        ).toHaveText(zh.report.states[result.state])
      await page.locator('.validation-close').click()
      const publication = waitForApi(page, {
        path: `/ontologies/${data.ontology.id}/publish`,
        method: 'POST',
      })
      await page
        .locator('.studio-actions')
        .getByRole('button', { name: zh.common.publish, exact: true })
        .click()
      expect(await responseData<S['OntologyPublishOut']>(await publication)).toMatchObject({
        revision: 1,
      })
      await expect(page.locator('.studio-object .status-tag')).toHaveText(
        zh.resourceStatus.PUBLISHED,
      )
      const frozen = await getData<S['OntologyHistoryResourceOut']>(
        identity.api,
        `/ontologies/${data.ontology.id}/revisions/1/resources/${data.source.id}`,
      )
      await select(
        page,
        zh.designerUi.versionView,
        zh.designerUi.frozenVersion.replace('{revision}', '1'),
      )
      await expect(node(page, data.source.id)).toBeVisible()
      const historicalValidation = waitForApi(page, {
        path: `/validation/ontologies/${data.ontology.id}`,
        method: 'POST',
        query: { target: 'PUBLISHED', revision: '1' },
      })
      await validate.click()
      expect(
        await responseData<S['ValidationReportOut']>(await historicalValidation),
      ).toMatchObject({
        target_id: data.ontology.id,
        target_revision: 1,
        binding: { target: 'PUBLISHED', published_revision: 1 },
      })
      await post(identity.api, `/entity-types/${data.source.id}/unpublish`)
      const current = await getData<Entity>(identity.api, `/entity-types/${data.source.id}`)
      await responseData(
        await identity.api.put(`/api/v1/entity-types/${current.id}`, {
          data: {
            if_match: current.current_revision,
            if_edit_match: current.edit_revision,
            label_i18n: { 'zh-CN': current.name + 'Upgraded' },
          },
        }),
      )
      await post(identity.api, `/entity-types/${current.id}/publish`)
      expect(
        await getData<S['OntologyHistoryResourceOut']>(
          identity.api,
          `/ontologies/${data.ontology.id}/revisions/1/resources/${current.id}`,
        ),
      ).toEqual(frozen)
      const ns = await createNamespace(identity.api)
      const invalid = await createEntity(identity.api, ns.id, {
        label_i18n: { 'en-US': 'Missing required Chinese label' },
      })
      const blocked = await draft(identity.api, [invalid.id])
      await openDesigner(page, blocked)
      const invalidReport = waitForApi(page, {
        path: `/validation/ontologies/${blocked.id}`,
        method: 'POST',
        query: { target: 'WORKING' },
      })
      await validate.click()
      const invalidResult = await responseData<S['ValidationReportOut']>(await invalidReport)
      expect(invalidResult.summary.violation).toBeGreaterThan(0)
      const baseline = await getData<Ontology>(identity.api, `/ontologies/${blocked.id}`)
      for (const status of [400, 409, 422])
        evidence.allowedFailures.push({
          path: `/api/v1/ontologies/${blocked.id}/publish`,
          method: 'POST',
          status,
        })
      const refused = waitForApi(page, {
        path: `/ontologies/${blocked.id}/publish`,
        method: 'POST',
      })
      await page
        .locator('.studio-actions')
        .getByRole('button', { name: zh.common.publish, exact: true })
        .click()
      expect((await refused).status()).toBeGreaterThanOrEqual(400)
      expect((await (await refused).json()).code).toBe('KG.VALIDATION_VIOLATION')
      await expect(page.getByRole('alert')).toBeVisible()
      expect(await getData<Ontology>(identity.api, `/ontologies/${blocked.id}`)).toEqual(baseline)
      expect(
        (await identity.api.get(`/api/v1/ontologies/${blocked.id}/revisions/1/contents`)).status(),
      ).toBe(404)
      await attachJson(info, 'publication-and-blockage', { role, report, invalidResult, frozen })
    })

    test('test_0129_0130_restore_file_preview_invalidation_apply_and_duplicate_block', async ({
      signedIn: page,
      identity,
    }, info) => {
      const data = restoreDocument()
      await page.goto('/governance/export')
      await page.getByRole('tab', { name: zh.governanceUi.importTab, exact: true }).click()
      const observed = writes(page)
      const content = page.locator('#ontology-restore-content')
      const previewButton = page.getByRole('button', {
        name: zh.ontologyRestore.preview,
        exact: true,
      })
      const apply = page.getByRole('button', { name: zh.ontologyRestore.apply, exact: true })
      await page.locator('#ontology-restore-file').setInputFiles({
        name: 'independent.ttl',
        mimeType: 'text/turtle',
        buffer: Buffer.from(data.content),
      })
      await expect(content).toHaveValue(data.content)
      const inspect = waitForApi(page, {
        path: '/ontologies/import/restore-preview',
        method: 'POST',
      })
      await previewButton.click()
      const preview = await responseData<S['OntologyRestorePreview']>(await inspect)
      expect(preview).toMatchObject({
        can_apply: true,
        root_iri: data.iri,
        source_revision: 7,
        conflicts: [],
        unsupported_triples: [],
      })
      expect(preview.resources.map((item) => item.iri).sort()).toEqual(
        [data.namespace + data.parent, data.namespace + data.child].sort(),
      )
      expect(preview.resources.find((item) => item.name === data.child)?.dependencies).toContain(
        data.namespace + data.parent,
      )
      await expect(apply).toBeEnabled()
      expect(observed.map((item) => item.path)).toEqual([
        '/api/v1/ontologies/import/restore-preview',
      ])
      expect(await getData<Ontology[]>(identity.api, `/ontologies?q=${data.name}`)).toEqual([])
      await content.fill(data.content + '\n# changed after preview\n')
      await expect(apply).toBeDisabled()
      await expect(page.locator('.restore-preview .preview')).toHaveCount(0)
      const fresh = waitForApi(page, { path: '/ontologies/import/restore-preview', method: 'POST' })
      await previewButton.click()
      const renewed = await responseData<S['OntologyRestorePreview']>(await fresh)
      expect(renewed.preview_digest).not.toBe(preview.preview_digest)
      await expect(apply).toBeEnabled()
      const restoredResponse = waitForApi(page, {
        path: '/ontologies/import/restore',
        method: 'POST',
      })
      await apply.click()
      const restored = await responseData<S['OntologyRestoreResult']>(await restoredResponse)
      expect(restored).toMatchObject({
        current_revision: 1,
        source_revision: 7,
        created_resource_count: 2,
        created_dictionary_count: 0,
      })
      await expect(
        page.getByRole('status').filter({ hasText: `#${restored.ontology_id}` }),
      ).toContainText('r1')
      const ontology = await getData<Ontology>(identity.api, `/ontologies/${restored.ontology_id}`)
      expect(ontology).toMatchObject({
        name: data.name,
        iri: data.iri,
        status: 'PUBLISHED',
        current_revision: 1,
      })
      const contents = await getData<S['OntologyRevisionContents']>(
        identity.api,
        `/ontologies/${ontology.id}/revisions/1/contents`,
      )
      expect(contents.resources.map((item) => item.iri).sort()).toEqual(
        [data.namespace + data.parent, data.namespace + data.child].sort(),
      )
      const child = contents.resources.find((item) => item.name === data.child)!
      const parent = contents.resources.find((item) => item.name === data.parent)!
      const childSnapshot = await getData<S['OntologyHistoryResourceOut']>(
        identity.api,
        `/ontologies/${ontology.id}/revisions/1/resources/${child.resource_id}`,
      )
      expect(childSnapshot.snapshot.parent_ids).toEqual([parent.resource_id])
      expect(child.revision).toBe(1)
      expect(parent.revision).toBe(1)
      const repeated = waitForApi(page, {
        path: '/ontologies/import/restore-preview',
        method: 'POST',
      })
      await previewButton.click()
      const duplicate = await responseData<S['OntologyRestorePreview']>(await repeated)
      expect(duplicate.can_apply).toBe(false)
      expect(duplicate.conflicts).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ code: 'ONTOLOGY_EXISTS', iri: data.iri }),
        ]),
      )
      await expect(apply).toBeDisabled()
      expect(observed.filter((item) => item.path.endsWith('/restore'))).toHaveLength(1)
      await attachJson(info, 'restore-remapped-identities', {
        role,
        preview,
        renewed,
        restored,
        childSnapshot,
      })
    })

    test('test_0130_restore_stale_digest_and_unsupported_triples_leave_no_partial_ontology', async ({
      signedIn: page,
      identity,
      evidence,
    }, info) => {
      const data = restoreDocument()
      await page.goto('/governance/export')
      await page.getByRole('tab', { name: zh.governanceUi.importTab, exact: true }).click()
      const content = page.locator('#ontology-restore-content')
      const previewButton = page.getByRole('button', {
        name: zh.ontologyRestore.preview,
        exact: true,
      })
      const apply = page.getByRole('button', { name: zh.ontologyRestore.apply, exact: true })
      const observed = writes(page)
      await content.fill(
        data.content + `\n<${data.iri}> <https://example.org/unconsumed> "blocked" .`,
      )
      const unsupportedResponse = waitForApi(page, {
        path: '/ontologies/import/restore-preview',
        method: 'POST',
      })
      await previewButton.click()
      const unsupported = await responseData<S['OntologyRestorePreview']>(await unsupportedResponse)
      expect(unsupported.can_apply).toBe(false)
      expect(unsupported.unsupported_triples.length).toBeGreaterThan(0)
      await expect(apply).toBeDisabled()
      await content.fill(data.content)
      const previewResponse = waitForApi(page, {
        path: '/ontologies/import/restore-preview',
        method: 'POST',
      })
      await previewButton.click()
      const preview = await responseData<S['OntologyRestorePreview']>(await previewResponse)
      expect(preview.can_apply).toBe(true)
      await expect(apply).toBeEnabled()
      // Independent concurrent actor claims one resource after UI preflight.
      const ns = await post<S['NamespaceOut']>(identity.api, '/namespaces', {
        prefix: data.token,
        iri: data.namespace,
      })
      const concurrent = await createEntity(identity.api, ns.id, { name: data.parent })
      const baseline = await getData<Entity>(identity.api, `/entity-types/${concurrent.id}`)
      evidence.allowedFailures.push({
        path: '/api/v1/ontologies/import/restore',
        method: 'POST',
        status: 409,
      })
      const rejected = waitForApi(page, { path: '/ontologies/import/restore', method: 'POST' })
      await apply.click()
      expect((await rejected).status()).toBe(409)
      expect((await (await rejected).json()).code).toBe('KG.REVISION_CONFLICT')
      await expect(page.getByRole('alert')).toBeVisible()
      await expect(content).toHaveValue(data.content)
      await expect(apply).toBeDisabled()
      expect(await getData<Ontology[]>(identity.api, `/ontologies?q=${data.name}`)).toEqual([])
      expect(
        await getData<Entity[]>(identity.api, `/entity-types?q=${data.child}&page=1&page_size=20`),
      ).toEqual([])
      expect(await getData<Entity>(identity.api, `/entity-types/${concurrent.id}`)).toEqual(
        baseline,
      )
      const retry = waitForApi(page, { path: '/ontologies/import/restore-preview', method: 'POST' })
      await previewButton.click()
      const conflict = await responseData<S['OntologyRestorePreview']>(await retry)
      expect(conflict.can_apply).toBe(false)
      expect(conflict.conflicts).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ code: 'RESOURCE_EXISTS', iri: concurrent.iri }),
        ]),
      )
      await expect(apply).toBeDisabled()
      expect(observed.filter((item) => item.path.endsWith('/restore'))).toHaveLength(1)
      await attachJson(info, 'restore-stale-digest', {
        role,
        unsupported,
        preview,
        conflict,
        concurrent: concurrent.id,
      })
    })
  })
}

test.describe('ontology acceptance VIEWER', () => {
  test.use({ role: 'VIEWER' })
  test('test_0130_viewer_restore_controls_disabled_without_write_requests', async ({
    signedIn: page,
  }) => {
    await page.goto('/governance/export')
    await page.getByRole('tab', { name: zh.governanceUi.importTab, exact: true }).click()
    const observed = writes(page)
    await expect(page.getByText(zh.governanceUi.importReadOnly, { exact: true })).toBeVisible()
    for (const target of [
      page.locator('#ontology-restore-file'),
      page.locator('#ontology-restore-content'),
      page.getByRole('button', { name: zh.ontologyRestore.preview, exact: true }),
      page.getByRole('button', { name: zh.ontologyRestore.apply, exact: true }),
    ])
      await expect(target).toBeDisabled()
    expect(observed).toEqual([])
  })
})
