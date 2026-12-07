import { createHash } from 'node:crypto'
import { readFileSync, realpathSync } from 'node:fs'
import { join, resolve } from 'node:path'

import type { APIRequestContext, Locator, Page } from '@playwright/test'

import { field, overlay, pick } from './real-knowledge-ui'
import {
  createEntity,
  createNamespace,
  createRelation,
  domain,
  endpoints,
  property,
  publishEntity,
} from './semantic-asset-coverage-support'
import type { Entity, S } from './semantic-asset-coverage-support'
import {
  expect,
  getData,
  responseData,
  test as base,
  uniqueName,
  waitForApi,
} from '../ui-redesign-fixtures'

// The main runner overlays these files into the owned checkout. Never read the
// concurrently edited product from a remembered absolute checkout path.
export const SNAPSHOT = resolve(import.meta.dirname, '../..')
export const REVISION = '1f91d90e46a7d36f892184d8bce4d8c1a8241ee5'
export const zh = JSON.parse(
  readFileSync(join(SNAPSHOT, 'web/src/locales/zh-CN.json'), 'utf8'),
) as typeof import('../../web/src/locales/zh-CN.json')
export type Ontology = S['OntologyOut']
export type Positions = Record<string, { x: number; y: number }>

export const test = base.extend<{ frozenOntologyProduct: void }>({
  frozenOntologyProduct: [
    async ({}, use) => {
      expect(realpathSync(resolve('.')), 'Execute the overlay inside the owned snapshot').toBe(
        realpathSync(SNAPSHOT),
      )
      const manifest = JSON.parse(
        readFileSync(join(SNAPSHOT, '.knowledge-acceptance-owned'), 'utf8'),
      ) as { revision: string; product_file_sha256: Record<string, string> }
      expect(manifest.revision).toBe(REVISION)
      for (const path of [
        'web/src/views/ontology/ontologies/OntologiesPage.vue',
        'web/src/views/ontology/designer/DesignerPage.vue',
        'web/src/views/ontology/designer/components/ResourcePool.vue',
        'web/src/views/ontology/designer/components/DesignerScene.vue',
        'web/src/views/ontology/designer/components/DesignerInspector.vue',
        'web/src/views/ontology/designer/components/ValidationPanel.vue',
        'web/src/views/ontology/designer/composables/useDesignerHistory.ts',
        'web/src/views/governance/exchange/OntologyExchangePage.vue',
        'web/src/views/governance/exchange/components/OntologyHistory.vue',
        'web/src/views/governance/exchange/components/OntologyRestore.vue',
        'web/src/api/ontology.ts',
        'web/src/api/ontology-history.ts',
        'web/src/api/ontology-restore.ts',
        'web/src/locales/zh-CN.json',
        'server/app/domain/ontology_service.py',
        'server/app/domain/ontology_restore_service.py',
        'server/app/domain/ontology_export_service.py',
        'server/app/semantics/ontology_restore.py',
      ]) {
        expect(
          createHash('sha256')
            .update(readFileSync(join(SNAPSHOT, path)))
            .digest('hex'),
          path,
        ).toBe(manifest.product_file_sha256[path])
      }
      await use()
    },
    { auto: true },
  ],
})

export async function post<T>(api: APIRequestContext, path: string, data?: unknown): Promise<T> {
  return responseData<T>(await api.post('/api/v1' + path, { data }))
}

export async function draft(
  api: APIRequestContext,
  ids: number[] = [],
  extra: Partial<S['OntologyCreate']> = {},
): Promise<Ontology> {
  const name = uniqueName('OntoAcceptance')
  return post(api, '/ontologies', {
    name,
    iri: `https://example.org/${name}/ontology`,
    label_i18n: { 'zh-CN': name, 'en-US': name },
    definition_i18n: { 'zh-CN': '独立本体定义', 'en-US': 'Independent ontology definition' },
    ref_resource_ids: ids,
    ...extra,
  })
}

export async function published(api: APIRequestContext, ontology: Ontology): Promise<Ontology> {
  await post(api, `/ontologies/${ontology.id}/publish`)
  return getData(api, `/ontologies/${ontology.id}`)
}

export async function scene(api: APIRequestContext) {
  const catalog = await endpoints(api)
  const first = await createRelation(api, catalog)
  const second = await createRelation(api, catalog)
  for (const relation of [first, second]) await post(api, `/relations/${relation.id}/publish`)
  const group = await domain(api, [catalog.source.id, catalog.target.id, first.id, second.id])
  await responseData(
    await api.post(`/api/v1/domains/${group.id}/publications`, {
      headers: { 'If-Edit-Match': String(group.edit_revision) },
    }),
  )
  const ontology = await draft(api, [catalog.source.id, catalog.target.id, first.id, second.id])
  const positions = {
    [catalog.source.id]: { x: 130, y: 180 },
    [catalog.target.id]: { x: 540, y: 260 },
  }
  await responseData(
    await api.put(`/api/v1/ontologies/${ontology.id}/canvas`, { data: { positions } }),
  )
  return { ...catalog, first, second, group, ontology, positions }
}

export async function historical(api: APIRequestContext) {
  const ns = await createNamespace(api)
  let entity = await publishEntity(api, await createEntity(api, ns.id))
  const ontology = await published(api, await draft(api, [entity.id]))
  const frozen = await getData<S['OntologyHistoryResourceOut']>(
    api,
    `/ontologies/${ontology.id}/revisions/1/resources/${entity.id}`,
  )
  await post(api, `/entity-types/${entity.id}/unpublish`)
  entity = await getData<Entity>(api, `/entity-types/${entity.id}`)
  entity = await responseData<Entity>(
    await api.put(`/api/v1/entity-types/${entity.id}`, {
      data: {
        if_match: entity.current_revision,
        if_edit_match: entity.edit_revision,
        label_i18n: { 'zh-CN': entity.name + 'Current', 'en-US': entity.name + 'Current' },
        data_props: [property(), property('CurrentOnly')],
      },
    }),
  )
  entity = await publishEntity(api, entity)
  return { ns, entity, ontology, frozen }
}

export function row(page: Page, name: string): Locator {
  return page.getByRole('row').filter({ has: page.getByText(name, { exact: true }) })
}

export function input(page: Page, root: Locator, label: string): Locator {
  return field(page, root, label).locator('input, textarea')
}

export async function select(page: Page, name: string, option: string): Promise<void> {
  await pick(page, page.getByRole('combobox', { name, exact: true }), option)
}

export async function openDesigner(page: Page, ontology: Ontology): Promise<void> {
  await page.goto(`/ontology/designer?ontology=${ontology.id}`)
  await expect(page.locator('.studio-object h1')).toHaveText(ontology.label_i18n!['zh-CN']!)
  await expect(
    page.getByRole('combobox', { name: zh.designer.selectOntology, exact: true }),
  ).toHaveValue(ontology.name)
  await expect(page.locator('.canvas')).toBeVisible()
}

export function node(page: Page, id: number): Locator {
  return page.locator(`.node[data-selection="${id}"]`)
}

export function edge(page: Page, id: number): Locator {
  return page.locator(`.edge-hit[data-selection="rel-${id}"]`)
}

export async function camera(page: Page) {
  return page.locator('.world').evaluate((element) => {
    const matrix = new DOMMatrixReadOnly(getComputedStyle(element).transform)
    return { x: matrix.e, y: matrix.f, scale: matrix.a }
  })
}

export async function position(page: Page, id: number) {
  return node(page, id).evaluate((element: HTMLElement) => ({
    x: parseFloat(element.style.left),
    y: parseFloat(element.style.top),
  }))
}

export async function drag(page: Page, id: number, delta = { x: 42, y: 24 }, cancel = false) {
  const target = node(page, id)
  await expect(target).toBeVisible()
  const box = await target.boundingBox()
  expect(box).not.toBeNull()
  const x = box!.x + box!.width / 2
  const y = box!.y + box!.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  try {
    await page.mouse.move(x + delta.x, y + delta.y, { steps: 6 })
    if (cancel) await page.keyboard.press('Escape')
  } finally {
    await page.mouse.up()
  }
}

export async function clickEdge(page: Page, id: number): Promise<void> {
  const point = await edge(page, id).evaluate((path: SVGPathElement) => {
    const local = path.getPointAtLength(path.getTotalLength() * 0.45)
    const point = new DOMPoint(local.x, local.y).matrixTransform(path.getScreenCTM()!)
    return { x: point.x, y: point.y }
  })
  await page.mouse.click(point.x, point.y)
}

export function writes(page: Page) {
  const observed: Array<{ path: string; method: string; body: unknown }> = []
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname
    if (
      path.startsWith('/api/v1/') &&
      ['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method())
    )
      observed.push({
        path,
        method: request.method(),
        body: request.postData() ? request.postDataJSON() : null,
      })
  })
  return observed
}

export function restoreDocument() {
  const token = uniqueName('restore')
  const namespace = `https://example.org/${token}/`
  const name = uniqueName('RestoreOntology')
  const parent = uniqueName('RestoreParent')
  const child = uniqueName('RestoreChild')
  const iri = namespace + 'ontology'
  const resource = (name: string, parent?: string) => `
<${namespace}${name}> a owl:Class ; kg:resourceKind "ENTITY" ; kg:name "${name}" ;
  kg:namespace "${namespace}" ; kg:namespacePrefix "${token}" ;
  rdfs:isDefinedBy <${iri}> ; rdfs:label "${name}"@zh-CN, "${name}"@en-US
  ${parent ? `; rdfs:subClassOf <${namespace}${parent}>` : ''} .`
  const content = `@prefix owl: <http://www.w3.org/2002/07/owl#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix kg: <urn:knowledge:semantics:> .
<${iri}> a owl:Ontology ; owl:versionInfo "7" ; kg:name "${name}" ;
  rdfs:label "${name}"@zh-CN, "${name}"@en-US .
${resource(parent)}
${resource(child, parent)}
`
  return { token, namespace, name, parent, child, iri, content }
}

export { field, overlay, pick }
export { createEntity, createNamespace, createRelation, endpoints, property, publishEntity }
export type { Entity, S }
export {
  attachJson,
  capture,
  expect,
  getData,
  responseData,
  settleApi,
  uniqueName,
  waitForApi,
} from '../ui-redesign-fixtures'
