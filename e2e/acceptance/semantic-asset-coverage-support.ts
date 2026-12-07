import { createHash } from 'node:crypto'
import { readFileSync, realpathSync } from 'node:fs'
import { join, resolve } from 'node:path'

import type { APIRequestContext, Locator, Page } from '@playwright/test'

import type { components } from '../../web/src/api/schema'
import {
  expect,
  getData,
  responseData,
  test as base,
  uniqueName,
  waitForApi,
} from '../ui-redesign-fixtures'

export type S = components['schemas']
export type Entity = S['EntityTypeOut']
export type Relation = S['RelationTypeOut']
export const SNAPSHOT = resolve(import.meta.dirname, '../..')
export const REVISION = '1f91d90e46a7d36f892184d8bce4d8c1a8241ee5'
export const zh = JSON.parse(
  readFileSync(join(SNAPSHOT, 'web/src/locales/zh-CN.json'), 'utf8'),
) as typeof import('../../web/src/locales/zh-CN.json')
export const en = JSON.parse(
  readFileSync(join(SNAPSHOT, 'web/src/locales/en-US.json'), 'utf8'),
) as typeof import('../../web/src/locales/en-US.json')

export const test = base.extend<{ frozenSemanticProduct: void }>({
  frozenSemanticProduct: [
    async ({}, use) => {
      expect(realpathSync(resolve('.')), 'Run the test overlay from the fixed snapshot').toBe(
        realpathSync(SNAPSHOT),
      )
      const manifest = JSON.parse(
        readFileSync(join(SNAPSHOT, '.knowledge-acceptance-owned'), 'utf8'),
      ) as { revision: string; product_file_sha256: Record<string, string> }
      expect(manifest.revision).toBe(REVISION)
      for (const path of [
        'web/src/views/semantic-assets/namespaces/NamespacesPage.vue',
        'web/src/views/semantic-assets/components/NamespaceCreateModal.vue',
        'web/src/views/semantic-assets/components/AssetInspectionContent.vue',
        'web/src/views/semantic-assets/entity-types/EntityTypesPage.vue',
        'web/src/views/semantic-assets/entity-types/EntityTypeDetailPage.vue',
        'web/src/views/semantic-assets/relation-types/RelationTypesPage.vue',
        'web/src/views/semantic-assets/relation-types/RelationTypeDetailPage.vue',
        'server/app/domain/type_service.py',
        'server/app/domain/relation_service.py',
        'server/app/domain/resource_lifecycle.py',
        'server/app/domain/validation_service.py',
        'server/app/api/v1/validation.py',
        'web/src/stores/locale.ts',
        'web/src/views/account/PreferencesPage.vue',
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

export function overlay(page: Page): Locator {
  return page.getByRole('dialog').and(page.locator('.ui-dialog, .ui-sheet')).last()
}

export function field(root: Locator, label: string): Locator {
  const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return root.locator('.ui-field').filter({
    has: root
      .page()
      .locator('.ui-field-label-text')
      .filter({ hasText: new RegExp(`^${escaped}$`) }),
  })
}

export function input(root: Locator, label: string): Locator {
  return field(root, label).locator('input, textarea')
}

export async function select(page: Page, root: Locator, label: string, option: string) {
  await field(root, label).getByRole('combobox').click()
  await page.getByRole('option', { name: option, exact: true }).click()
}

export function row(page: Page, name: string): Locator {
  return page.getByRole('row').filter({ has: page.getByText(name, { exact: true }) })
}

export async function save(page: Page, path: string, method = 'PUT') {
  const response = waitForApi(page, { path, method })
  await overlay(page).getByRole('button', { name: zh.common.save, exact: true }).click()
  const result = await responseData<unknown>(await response)
  await expect(overlay(page)).toBeHidden()
  return result
}

export async function createNamespace(api: APIRequestContext, protectedValue = false) {
  const prefix = uniqueName('sa')
  return responseData<S['NamespaceOut']>(
    await api.post('/api/v1/namespaces', {
      data: {
        prefix,
        iri: `https://example.org/${prefix}/`,
        protected: protectedValue,
        label_i18n: { 'zh-CN': prefix, 'en-US': prefix },
      },
    }),
  )
}

export function property(name = 'Kept'): S['DataTypePropCreate'] {
  return {
    name,
    datatype: 'string',
    nullable: true,
    default_value: null,
    label_i18n: { 'zh-CN': name, 'en-US': name },
  }
}

export async function createEntity(
  api: APIRequestContext,
  namespaceId: number,
  extra: Partial<S['EntityTypeCreate']> = {},
) {
  const name = uniqueName('SaEntity')
  return responseData<Entity>(
    await api.post('/api/v1/entity-types', {
      data: {
        namespace_id: namespaceId,
        name,
        label_i18n: { 'zh-CN': name, 'en-US': name },
        definition_i18n: {
          'zh-CN': '独立资源中文定义',
          'en-US': 'Independent resource definition',
        },
        data_props: [property()],
        ...extra,
      },
    }),
  )
}

export async function publishEntity(api: APIRequestContext, entity: Entity) {
  await responseData(await api.post(`/api/v1/entity-types/${entity.id}/publish`))
  return getData<Entity>(api, `/entity-types/${entity.id}`)
}

export async function endpoints(api: APIRequestContext) {
  const ns = await createNamespace(api)
  const prefix = uniqueName('SaEndpoint')
  const sourceName = prefix + 'Source'
  const targetName = prefix + 'Target'
  const source = await publishEntity(
    api,
    await createEntity(api, ns.id, {
      name: sourceName,
      label_i18n: { 'zh-CN': sourceName, 'en-US': sourceName },
    }),
  )
  const target = await publishEntity(
    api,
    await createEntity(api, ns.id, {
      name: targetName,
      label_i18n: { 'zh-CN': targetName, 'en-US': targetName },
    }),
  )
  return { ns, source, target }
}

export async function createRule(api: APIRequestContext, iri: string, kind = 'Class') {
  const identifier = uniqueName('SaRule')
  return responseData<S['RuleOut']>(
    await api.post('/api/v1/governance/rules', {
      data: {
        identifier,
        name_i18n: { 'zh-CN': identifier, 'en-US': identifier },
        category: 'quality',
        source_kind: 'ENTERPRISE',
        source_reference: 'example.org/policy#1',
        target_iri: iri,
        severity: 'VIOLATION',
        language: 'OWL',
        execution: 'MANUAL',
        expression: `<${iri}> a <http://www.w3.org/2002/07/owl#${kind}> .`,
      },
    }),
  )
}

export async function createRelation(
  api: APIRequestContext,
  catalog: Awaited<ReturnType<typeof endpoints>>,
  extra: Partial<S['RelationTypeCreate']> = {},
) {
  const name = uniqueName('SaRelation')
  return responseData<Relation>(
    await api.post('/api/v1/relations', {
      data: {
        namespace_id: catalog.ns.id,
        name,
        label_i18n: { 'zh-CN': name, 'en-US': name },
        definition_i18n: { 'zh-CN': '关系中文定义', 'en-US': 'Relation definition' },
        domain_spec: { type_id: catalog.source.id, cardinality: { min: 0, max: -1 } },
        range_spec: { type_id: catalog.target.id, cardinality: { min: 0, max: -1 } },
        ...extra,
      },
    }),
  )
}

export async function openRelationEdit(page: Page, relation: Relation) {
  await page.goto(`/ontology/relation-types?q=${relation.name}&view=table`)
  await row(page, relation.name).getByRole('button', { name: zh.common.edit, exact: true }).click()
  await expect(input(overlay(page), zh.common.name)).toHaveValue(relation.name)
}

export async function domain(api: APIRequestContext, ids: number[]) {
  const name = uniqueName('SaDomain')
  return responseData<S['DomainOut']>(
    await api.post('/api/v1/domains', {
      data: {
        name,
        iri: `https://example.org/${name}/`,
        label_i18n: { 'zh-CN': name },
        member_ids: ids,
      },
    }),
  )
}

export async function frozenOntology(api: APIRequestContext, ids: number[]) {
  const ontology = await draftOntology(api, ids)
  await responseData(await api.post(`/api/v1/ontologies/${ontology.id}/publish`))
  return getData<S['OntologyOut']>(api, `/ontologies/${ontology.id}`)
}

export async function draftOntology(api: APIRequestContext, ids: number[]) {
  const name = uniqueName('SaOntology')
  return responseData<S['OntologyOut']>(
    await api.post('/api/v1/ontologies', {
      data: {
        name,
        iri: `https://example.org/${name}/`,
        label_i18n: { 'zh-CN': name, 'en-US': name },
        ref_resource_ids: ids,
      },
    }),
  )
}

export async function frozenResource(
  api: APIRequestContext,
  ontologyId: number,
  resourceId: number,
) {
  return getData<S['OntologyHistoryResourceOut']>(
    api,
    `/ontologies/${ontologyId}/revisions/1/resources/${resourceId}`,
  )
}

export async function inspectPin(page: Page, name: string, ontologyName: string, revision = 1) {
  await row(page, name).click()
  const inspector = page.locator('.asset-inspector')
  await inspector.getByRole('tab', { name: zh.entityType.references, exact: true }).click()
  const reference = inspector.locator('.ontology-reference').filter({ hasText: ontologyName })
  await reference.getByRole('button', { name: zh.assetWorkbench.checkPin, exact: true }).click()
  await expect(reference.locator('.pin-result')).toHaveText(
    zh.assetWorkbench.pinnedRevision.replace('{revision}', String(revision)),
  )
  return inspector
}

export function observeWrites(page: Page, path?: string) {
  const writes: Array<{
    path: string
    method: string
    body: unknown
    editMatch: string | undefined
  }> = []
  page.on('request', (request) => {
    const pathname = new URL(request.url()).pathname
    if (
      pathname.startsWith('/api/v1/') &&
      (!path || pathname === '/api/v1' + path) &&
      ['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method())
    ) {
      writes.push({
        path: pathname,
        method: request.method(),
        body: request.postData() ? request.postDataJSON() : null,
        editMatch: request.headers()['if-edit-match'],
      })
    }
  })
  return writes
}

export async function beginRevision(page: Page, path: string) {
  await page
    .locator('.page-header')
    .getByRole('button', { name: zh.common.startRevision, exact: true })
    .click()
  const response = waitForApi(page, { path: path + '/unpublish', method: 'POST' })
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: zh.common.confirm, exact: true })
    .click()
  await responseData(await response)
  await expect(
    page.locator('.page-header').getByRole('button', { name: zh.common.publish, exact: true }),
  ).toBeVisible()
}

export async function publishThroughUI(page: Page, path: string) {
  const response = waitForApi(page, { path: path + '/publish', method: 'POST' })
  await page
    .locator('.page-header')
    .getByRole('button', { name: zh.common.publish, exact: true })
    .click()
  await responseData(await response)
  await expect(
    page
      .locator('.page-header')
      .getByRole('button', { name: zh.common.startRevision, exact: true }),
  ).toBeVisible()
}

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
