import { copyFileSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

import type { APIRequestContext, Locator, Page, Route } from '@playwright/test'

import type { components } from '../../web/src/api/schema'
import type { Role } from '../ui-redesign-fixtures'
import {
  attachJson,
  capture,
  expect,
  getData,
  loginThroughUI,
  responseData,
  settleApi,
  test,
  uniqueName,
  waitForApi,
} from '../ui-redesign-fixtures'
import { field, overlay } from './real-knowledge-ui'

const productRoot = resolve(import.meta.dirname, '../..')
const zh = JSON.parse(readFileSync(join(productRoot, 'web/src/locales/zh-CN.json'), 'utf8'))
type S = components['schemas']
type Evidence = Parameters<typeof settleApi>[1]
type Stats = S['DashboardStatsOut']
type Ontology = S['OntologyOut']
type Fault = { role: Role; path: string; kind: 'missing-field'; field: string; hits: number }
const roles = ['ADMIN', 'EDITOR', 'VIEWER'] as const
const assets = [
  ['entity_types', '/ontology/entity-types', zh.common.create],
  ['relation_types', '/ontology/relation-types', zh.common.create],
  ['domains', '/ontology/domains', zh.common.create],
  ['ontologies', '/ontology/ontologies', zh.ontology.create],
  ['datasources', '/datasources', zh.dataAccess.sources.actions.create],
  ['mappings', '/extraction', zh.dataAccess.mapping.newMapping],
  ['runs', '/extraction/runs', null],
] as const
const pipeline = [
  '/ontology/designer',
  '/datasources',
  '/extraction',
  '/extraction/runs',
  '/graph',
  '/graph/reports',
] as const

function text(template: string, values: Record<string, number>) {
  return Object.entries(values).reduce(
    (result, [key, value]) => result.replaceAll(`{${key}}`, String(value)),
    template,
  )
}

async function post<T>(api: APIRequestContext, path: string, data?: unknown) {
  return responseData<T>(await api.post('/api/v1' + path, { data }))
}

async function seed(api: APIRequestContext) {
  const prefix = uniqueName('dashboard')
  const namespace = await post<S['NamespaceOut']>(api, '/namespaces', {
    prefix,
    iri: `https://example.org/${prefix}/`,
    protected: false,
  })
  const entities: S['EntityTypeOut'][] = []
  for (let index = 0; index < 21; index++) {
    const name = `Dashboard${prefix}Entity${String(index).padStart(2, '0')}`
    const entity = await post<S['EntityTypeOut']>(api, '/entity-types', {
      namespace_id: namespace.id,
      name,
      label_i18n: { 'zh-CN': name, 'en-US': name },
      data_props: [
        { name: 'name', datatype: 'string', nullable: false, label_i18n: { 'zh-CN': '名称' } },
      ],
    } satisfies S['EntityTypeCreate'])
    await post(api, `/entity-types/${entity.id}/publish`)
    entities.push(await getData<S['EntityTypeOut']>(api, `/entity-types/${entity.id}`))
  }
  const entity = entities[0]!
  const relation = await post<S['RelationTypeOut']>(api, '/relations', {
    namespace_id: namespace.id,
    name: 'Dashboard' + prefix + 'Relation',
    label_i18n: { 'zh-CN': prefix + 'Relation' },
    domain_spec: { type_id: entity.id },
    range_spec: { type_id: entity.id },
  })
  await post(api, `/relations/${relation.id}/publish`)
  const members = [entity.id, relation.id]
  async function ontology(suffix: string) {
    const name = prefix + suffix
    return post<Ontology>(api, '/ontologies', {
      name,
      iri: `https://example.org/${name}/`,
      label_i18n: { 'zh-CN': name, 'en-US': name },
      ref_resource_ids: members,
    } satisfies S['OntologyCreate'])
  }
  const published = await ontology('OntologyPublished')
  await post(api, `/ontologies/${published.id}/publish`)
  const working = await ontology('OntologyDraft')
  // Ontologies have no unpublish endpoint. Edit an actual new draft so its
  // edit token and unpublished semantic revision are independently observable.
  await responseData(
    await api.put(`/api/v1/ontologies/${working.id}`, {
      data: {
        if_match: working.current_revision,
        if_edit_match: working.edit_revision,
        definition_i18n: { 'zh-CN': 'Synthetic edited dashboard draft' },
      },
    }),
  )
  const workingDraft = await getData<Ontology>(api, `/ontologies/${working.id}`)
  expect(workingDraft.status).toBe('DRAFT')
  expect(workingDraft.current_revision).toBe(0)
  expect(workingDraft.edit_revision).toBeGreaterThan(working.edit_revision)
  const newDraft = await ontology('OntologyNew')
  const domain = await post<S['DomainOut']>(api, '/domains', {
    name: prefix + 'DomainPublished',
    iri: `https://example.org/${prefix}/domain-published`,
    label_i18n: { 'zh-CN': prefix + 'DomainPublished' },
    member_ids: members,
  })
  await responseData(
    await api.post(`/api/v1/domains/${domain.id}/publications`, {
      headers: { 'If-Edit-Match': String(domain.edit_revision) },
    }),
  )
  const domainDraft = await post<S['DomainOut']>(api, '/domains', {
    name: prefix + 'DomainDraft',
    iri: `https://example.org/${prefix}/domain-draft`,
    label_i18n: { 'zh-CN': prefix + 'DomainDraft' },
    member_ids: members,
  })
  // Same real source-copy and extraction contract as routeCatalog; seeding is deferred
  // until all roles have observed the genuinely empty metadata database.
  const sourcePath = join(process.env.KG_E2E_TEMP_DIR!, prefix + '.sqlite')
  copyFileSync(join(productRoot, 'samples/enterprise_demo.sqlite'), sourcePath)
  const source = await post<S['DatasourceOut']>(api, '/datasources', {
    name: prefix + 'Source',
    kind: 'sqlite',
    params: { database: sourcePath },
  })
  await post(api, `/datasources/${source.id}/metadata/capture`)
  const mapping = await post<S['MappingOut']>(api, '/mappings', {
    name: prefix + 'Mapping',
    ontology_id: published.id,
    draft: {
      entity_maps: [
        {
          entity_type: entity.name,
          table: 'enterprise',
          schema: 'main',
          key_fields: ['id'],
          field_maps: [{ target_attr: 'name', source_field: 'name', null_policy: 'REQUIRED' }],
        },
      ],
      rel_maps: [],
    },
  })
  const revision = await post<S['MappingRevisionOut']>(api, `/mappings/${mapping.id}/publish`, {
    if_match: mapping.current_revision,
  })
  const runs: Array<{ run: S['ExtractionRunOut']; graph_revision: S['GraphRevisionOut'] }> = []
  for (let index = 0; index < 2; index++) {
    const result = await post<(typeof runs)[number]>(api, '/extraction/runs', {
      mapping_revision_id: revision.id,
      datasource_id: source.id,
      namespace: published.iri,
    })
    expect(result.run.status).toBe('SUCCESS')
    expect(result.graph_revision.id).toBeGreaterThan(0)
    runs.push(result)
  }
  const current = runs[0]!
  expect(runs[1]!.run.id).not.toBe(current.run.id)
  expect(runs[1]!.graph_revision.id).not.toBe(current.graph_revision.id)
  const switched = await post<S['GraphRevisionOut']>(
    api,
    `/extraction/graph/${current.graph_revision.id}/switch`,
  )
  expect(switched).toMatchObject({ id: current.graph_revision.id, is_current: true })
  // Advance the live ontology after extraction. The current historical result must stay r1.
  const acceptedOntology = await getData<Ontology>(api, `/ontologies/${published.id}`)
  await responseData(
    await api.put(`/api/v1/ontologies/${published.id}`, {
      data: {
        if_match: acceptedOntology.current_revision,
        if_edit_match: acceptedOntology.edit_revision,
        definition_i18n: { 'zh-CN': 'Synthetic ontology second revision' },
      },
    }),
  )
  await post(api, `/ontologies/${published.id}/publish`)
  const live = await getData<Ontology>(api, `/ontologies/${published.id}`)
  expect(live.current_revision).toBe(2)
  expect(revision.onto_version).toBe(1)
  return {
    prefix,
    entities,
    entity,
    published,
    workingDraft,
    newDraft,
    domain,
    domainDraft,
    source,
    mapping,
    revision,
    current,
    latest: runs[1]!,
  }
}

async function counts(page: Page, stats: Stats) {
  await expect(page.locator('.asset-value')).toHaveCount(7)
  for (const [index, [key]] of assets.entries()) {
    await expect(page.locator('.asset-value').nth(index)).toHaveText(String(stats[key]))
  }
  await expect(page.locator('.aggregate-readouts .metric').nth(0)).toHaveText(
    String(stats.result_set_count),
  )
  await expect(page.locator('.aggregate-readouts .metric').nth(1)).toHaveText(
    String(stats.quarantine_count),
  )
}

async function writeControl(control: Locator, role: Role) {
  await expect(control).toBeVisible()
  if (role === 'VIEWER') await expect(control).toBeDisabled()
  else await expect(control).toBeEnabled()
}

async function destinations(page: Page, role: Role, stats: Stats, evidence: Evidence) {
  for (const [index, path] of pipeline.entries()) {
    const link = page.locator('.pipeline .pipe-step').nth(index)
    await expect(link).toHaveAttribute('href', path)
    const graphRead =
      path === '/graph' ? waitForApi(page, { path: '/extraction/graph-view' }) : null
    const emptyEntities =
      path === '/graph' && stats.current_graph_id === null
        ? waitForApi(page, { path: '/extraction/entities' })
        : null
    if (graphRead && stats.current_graph_id === null) {
      // The fixed backend returns a real 404 when an empty library has no current graph.
      // Assert that exact unavailable contract; do not turn it into mocked success.
      evidence.allowedFailures.push({
        path: '/api/v1/extraction/graph-view',
        method: 'GET',
        status: 404,
      })
      evidence.allowedFailures.push({
        path: '/api/v1/extraction/entities',
        method: 'GET',
        status: 404,
      })
    }
    await link.click()
    await expect(page).toHaveURL((url) => url.pathname === path)
    if (emptyEntities) {
      const response = await emptyEntities
      expect(response.status()).toBe(404)
      expect(await response.json()).toMatchObject({ code: 'KG.RESOURCE_NOT_FOUND' })
    }
    if (graphRead) {
      const response = await graphRead
      if (stats.current_graph_id === null) {
        expect(response.status()).toBe(404)
        expect(await response.json()).toMatchObject({ code: 'KG.RESOURCE_NOT_FOUND' })
        await expect(
          page.locator('.graph-message').getByRole('button', { name: zh.ui.retry, exact: true }),
        ).toBeVisible()
      } else {
        expect(await responseData<S['GraphViewOut']>(response)).toMatchObject({
          graph_revision_id: stats.current_graph_id,
        })
      }
    }
    await settleApi(page, evidence)
    await expect(page.locator('main h1').first()).toBeVisible()
    // An empty designer cannot publish; an existing draft's write gate is checked below.
    if (path === '/datasources')
      await writeControl(
        page
          .getByRole('button', { name: zh.dataAccess.sources.actions.create, exact: true })
          .first(),
        role,
      )
    if (path === '/extraction')
      await writeControl(
        page.getByRole('button', { name: zh.dataAccess.mapping.newMapping, exact: true }).first(),
        role,
      )
    await page.goBack()
    await expect(page).toHaveURL((url) => url.pathname === '/' && url.search === '')
    await settleApi(page, evidence)
    await counts(page, stats)
  }
  for (const [index, [, path, action]] of assets.entries()) {
    const link = page.locator('.asset-grid a').nth(index)
    await expect(link).toHaveAttribute('href', path)
    await link.click()
    await expect(page).toHaveURL((url) => url.pathname === path)
    await settleApi(page, evidence)
    await expect(page.locator('main h1').first()).toBeVisible()
    if (action)
      await writeControl(page.getByRole('button', { name: action, exact: true }).first(), role)
    await page.goBack()
    await expect(page).toHaveURL((url) => url.pathname === '/' && url.search === '')
    await settleApi(page, evidence)
    await counts(page, stats)
  }
}

test('test_dashboard_three_roles_real_empty_pagination_drafts_and_frozen_result', async ({
  page,
  identity,
  playwright,
  network,
  evidence,
}, info) => {
  const faults: Fault[] = []
  async function asRole(role: Role) {
    if (page.url() !== 'about:blank') await page.evaluate(() => localStorage.clear())
    await page.context().clearCookies()
    await loginThroughUI(page, identity.credentials[role])
    await settleApi(page, evidence)
    const token = await post<{ access_token: string }>(
      page.request,
      '/auth/login',
      identity.credentials[role],
    )
    const api = await playwright.request.newContext({
      baseURL: info.project.use.baseURL,
      extraHTTPHeaders: { Authorization: 'Bearer ' + token.access_token },
    })
    expect((await getData<{ role: Role }>(api, '/auth/me')).role).toBe(role)
    return api
  }
  try {
    // One test owns the entire service/database lifecycle; no ordered/spec-shared prerequisites.
    for (const role of roles) {
      const api = await asRole(role)
      try {
        await test.step(`FE-AC-20261205-0014/0015 ${role} real empty database`, async () => {
          const empty = await getData<Stats>(api, '/dashboard/stats')
          expect(empty).toEqual({
            entity_types: 0,
            relation_types: 0,
            domains: 0,
            ontologies: 0,
            datasources: 0,
            mappings: 0,
            runs: 0,
            current_graph_id: null,
            result_set_count: 0,
            quarantine_count: 0,
            unpublished_count: 0,
          })
          await counts(page, empty)
          await expect(page.locator('.result-empty')).toContainText(zh.dashboard.none)
          await expect(page.locator('.continue-work a')).toHaveAttribute(
            'href',
            '/ontology/designer',
          )
          await page.locator('.continue-work a').click()
          await expect(page).toHaveURL((url) => url.pathname === '/ontology/designer')
          await page.goBack()
          await settleApi(page, evidence)
          await destinations(page, role, empty, evidence)
          await capture(page, info, evidence, `${role}-real-empty`, 'Real isolated API zero totals')
        })
      } finally {
        await api.dispose()
      }
    }
    const data = await seed(identity.api)
    await attachJson(info, 'dashboard-real-fixtures', data)
    for (const role of roles) {
      const api = await asRole(role)
      try {
        const stats = await getData<Stats>(api, '/dashboard/stats')
        await test.step(`FE-AC-20261205-0014 ${role} real totals and summary fault injection`, async () => {
          const first = await getData<S['EntityTypeBrief'][]>(
            api,
            '/entity-types?page=1&page_size=20',
          )
          const second = await getData<S['EntityTypeBrief'][]>(
            api,
            '/entity-types?page=2&page_size=20',
          )
          expect(first).toHaveLength(20)
          expect(second).toHaveLength(1)
          expect(stats.entity_types).toBe(21)
          expect(stats.entity_types).toBeGreaterThan(first.length)
          expect(stats.entity_types).toBe(first.length + second.length)
          expect(stats).toMatchObject({
            relation_types: 1,
            domains: 2,
            datasources: 1,
            ontologies: 3 + roles.indexOf(role),
            mappings: 1,
            runs: 2,
            result_set_count: 2,
            current_graph_id: data.current.graph_revision.id,
          })
          await counts(page, stats)
          // Only failure/delay are injected. Successful retry is the real summary request.
          await network.failOnce({ path: '/dashboard/stats' })
          const held = await network.hold({ path: '/dashboard/stats' })
          try {
            await page.reload()
            await expect(page.locator('.loading-state[role="status"]')).toBeVisible()
            await expect(page.locator('.asset-value, .empty-ok, .result-empty')).toHaveCount(0)
          } finally {
            held.release()
          }
          await expect(page.locator('.dashboard > [role="alert"]')).toBeVisible()
          await expect(
            page.locator('.asset-value, .pipe-count, .empty-ok, .result-empty'),
          ).toHaveCount(0)
          const retried = waitForApi(page, { path: '/dashboard/stats' })
          await page
            .locator('.dashboard > [role="alert"]')
            .getByRole('button', { name: zh.dashboard.retry, exact: true })
            .click()
          expect(await responseData<Stats>(await retried)).toEqual(stats)
          await settleApi(page, evidence)
          await counts(page, stats)
        })
        await test.step(`FE-AC-20261205-0015 ${role} populated destinations and browser return`, async () => {
          await destinations(page, role, stats, evidence)
        })
        await test.step(`FE-AC-20261205-0016 ${role} real draft object revisions and history`, async () => {
          const draft = await getData<Ontology>(api, `/ontologies/${data.workingDraft.id}`)
          const work = page.locator('.work-item').filter({ hasText: draft.name })
          await expect(work).toHaveCount(1)
          await expect(work).toHaveAttribute('href', `/ontology/designer?ontology=${draft.id}`)
          await expect(work.locator('.work-version')).toHaveText(zh.assetWorkbench.newDraft)
          await expect(work.locator('.work-footer .scope-note')).toHaveText(
            `${zh.assetAudit.versions.edit_revision} · ${draft.edit_revision}`,
          )
          await work.click()
          await expect(page).toHaveURL(
            (url) =>
              url.pathname === '/ontology/designer' &&
              url.searchParams.get('ontology') === String(draft.id),
          )
          await settleApi(page, evidence)
          await expect(page.locator('.studio-object h1')).toHaveText(draft.label_i18n!['zh-CN']!)
          await expect(page.locator('.object-meta')).toContainText(
            text(zh.designerUi.versions, {
              published: draft.current_revision,
              edit: draft.edit_revision,
            }),
          )
          await writeControl(
            page
              .locator('.studio-actions')
              .getByRole('button', { name: zh.common.publish, exact: true }),
            role,
          )
          await page.reload()
          await settleApi(page, evidence)
          await expect(page.locator('.object-meta')).toContainText(
            text(zh.designerUi.versions, {
              published: draft.current_revision,
              edit: draft.edit_revision,
            }),
          )
          await page.goBack()
          await settleApi(page, evidence)
          await page.goForward()
          await settleApi(page, evidence)
          await expect(page.locator('.studio-object h1')).toHaveText(draft.label_i18n!['zh-CN']!)
          await page.goBack()
          await settleApi(page, evidence)
          for (const kind of ['ontologies', 'domains'] as const) {
            const target = `/ontology/${kind}?status=DRAFT`
            await page.locator(`.draft-links a[href="${target}"]`).click()
            async function filtered() {
              await expect(page).toHaveURL(
                (url) =>
                  url.pathname === `/ontology/${kind}` &&
                  url.searchParams.get('status') === 'DRAFT',
              )
              await settleApi(page, evidence)
              if (kind === 'ontologies') {
                await expect(
                  page.getByRole('row').filter({ hasText: data.workingDraft.name }),
                ).toBeVisible()
                await expect(
                  page.getByRole('row').filter({ hasText: data.published.name }),
                ).toHaveCount(0)
                await expect(
                  page.locator('.ledger-readouts button[aria-pressed="true"]'),
                ).toHaveCount(1)
              } else {
                await expect(
                  page.getByRole('treeitem', {
                    name: `${data.domainDraft.name} ${zh.resourceStatus.DRAFT}`,
                    exact: true,
                  }),
                ).toBeVisible()
                await expect(
                  page.getByRole('treeitem').filter({ hasText: data.domain.name }),
                ).toHaveCount(0)
                await expect(
                  page.getByRole('combobox', { name: zh.common.status, exact: true }),
                ).toHaveValue(zh.resourceStatus.DRAFT)
              }
            }
            await filtered()
            await page.reload()
            await filtered()
            await page.goBack()
            await expect(page).toHaveURL((url) => url.pathname === '/')
            await settleApi(page, evidence)
            await page.goForward()
            await filtered()
            await page.goBack()
            await settleApi(page, evidence)
          }
        })
        await test.step(`FE-AC-20261205-0016 ${role} missing timestamp FIELD FAULT INJECTION`, async () => {
          const fault: Fault = {
            role,
            path: '/entity-types',
            kind: 'missing-field',
            field: 'updated_at',
            hits: 0,
          }
          faults.push(fault)
          const matcher = (url: URL) => url.pathname === '/api/v1/entity-types'
          const handler = async (route: Route) => {
            const response = await route.fetch()
            const rows = await responseData<S['EntityTypeBrief'][]>(response)
            const envelope = await response.json()
            const row = rows.find((item) => item.id === data.entity.id)
            if (row) {
              row.updated_at = null
              fault.hits++
            }
            await route.fulfill({ response, json: { ...envelope, data: rows } })
          }
          await page.route(matcher, handler)
          try {
            await page.reload()
            await settleApi(page, evidence)
            expect(fault.hits).toBeGreaterThan(0)
            const row = page
              .locator('.content-table tbody tr')
              .filter({ hasText: data.entity.name })
            await expect(row).toHaveCount(1)
            await expect(row.locator('.content-date')).toHaveText(zh.extractionUi.notRecorded)
          } finally {
            await page.unroute(matcher, handler)
          }
          await page.reload()
          await settleApi(page, evidence)
        })
        const graphId = data.current.graph_revision.id
        const runId = data.current.run.id
        const result = page.locator('.observation-panel')
        await test.step(`FE-AC-20261205-0017 ${role} real historical pointer and frozen chain`, async () => {
          const graph = await getData<S['GraphViewOut']>(
            api,
            `/extraction/graph-view?graph_revision_id=${graphId}&node_limit=1&edge_limit=1`,
          )
          const exported = await api.get(`/api/v1/extraction/runs/${runId}/export`)
          expect(exported.ok()).toBe(true)
          const report = (await exported.json()) as S['ExtractionRunExport']
          expect(stats.current_graph_id).toBe(graphId)
          expect(graph).toMatchObject({
            graph_revision_id: graphId,
            run_id: runId,
            ontology_revision: 1,
          })
          expect(report).toMatchObject({
            run_id: runId,
            mapping_revision_id: data.revision.id,
            ontology_revision: 1,
            status: 'SUCCESS',
            publication: { graph_revision_id: graphId },
          })
          expect(
            (await getData<Ontology>(api, `/ontologies/${data.published.id}`)).current_revision,
          ).toBe(2)
          expect(graph.entity_total).toBeGreaterThan(0)
          await expect(result.locator('.result-count').nth(0)).toHaveText(
            String(graph.entity_total),
          )
          await expect(result.locator('.result-count').nth(1)).toHaveText(
            String(report.counts.triple_count),
          )
          await expect(result.locator('.result-count').nth(2)).toHaveText(
            String(graph.quarantine_count),
          )
          await expect(result.locator('.provenance-line dd').nth(0)).toHaveText(
            text(zh.extractionUi.frozenVersion, { version: 1 }),
          )
          await expect(result.locator('.provenance-line dd').nth(1)).toHaveText(
            String(data.revision.id),
          )
          const recent = page.locator(`.dashboard-run-row[href="/extraction/runs?run=${runId}"]`)
          await expect(recent).toContainText(`${zh.runs.mappingRevision} · ${data.revision.id}`)
          await recent.click()
          await expect(page).toHaveURL(
            (url) =>
              url.pathname === '/extraction/runs' && url.searchParams.get('run') === String(runId),
          )
          await settleApi(page, evidence)
          await expect(page.locator('.run-inspector h2')).toHaveText(
            text(zh.extractionUi.runTitle, { id: runId }),
          )
          await expect(page.locator('.run-inspector')).toContainText(zh.extractionUi.versionChain)
          await page.goBack()
          await settleApi(page, evidence)
          await result.locator('.result-summary a').click()
          await expect(page).toHaveURL(
            (url) => url.pathname === '/graph' && url.searchParams.get('graph') === String(graphId),
          )
          await settleApi(page, evidence)
          await page.goBack()
          await settleApi(page, evidence)
          await result.locator('.provenance-line a').click()
          await expect(page).toHaveURL(
            (url) =>
              url.pathname === '/extraction/runs' && url.searchParams.get('run') === String(runId),
          )
          await settleApi(page, evidence)
          await expect(page.locator('.run-inspector h2')).toHaveText(
            text(zh.extractionUi.runTitle, { id: runId }),
          )
          await page.goBack()
          await settleApi(page, evidence)
          // The current-result card has no ontology hyperlink in this baseline.
          // Use its existing dashboard ontology entry and the real frozen-version selector.
          expect(
            (await getData<S['MappingOut']>(api, `/mappings/${data.mapping.id}`)).ontology_id,
          ).toBe(data.published.id)
          await page.locator('.dashboard .page-header a').click()
          await expect(page).toHaveURL((url) => url.pathname === '/ontology/ontologies')
          await settleApi(page, evidence)
          await page
            .getByRole('row')
            .filter({ hasText: data.published.name })
            .getByRole('button', { name: zh.ontology.openDesigner, exact: true })
            .click()
          await expect(page).toHaveURL(
            (url) =>
              url.pathname === '/ontology/designer' &&
              url.searchParams.get('ontology') === String(data.published.id),
          )
          await settleApi(page, evidence)
          const version = page.getByRole('combobox', {
            name: zh.designerUi.versionView,
            exact: true,
          })
          await version.click()
          const frozenRead = waitForApi(page, {
            path: `/ontologies/${data.published.id}/revisions/1/contents`,
          })
          const frozenLabel = text(zh.designerUi.frozenVersion, { revision: 1 })
          await page.getByRole('option', { name: frozenLabel, exact: true }).click()
          const frozen = await responseData<S['OntologyRevisionContents']>(await frozenRead)
          expect(frozen).toMatchObject({ ontology_id: data.published.id, revision: 1 })
          expect(frozen.resources).toHaveLength(2)
          await settleApi(page, evidence)
          await expect(version).toHaveValue(frozenLabel)
          await expect(
            page
              .locator('.studio-actions')
              .getByRole('button', { name: zh.common.publish, exact: true }),
          ).toBeDisabled()
          await page.goBack()
          await expect(page).toHaveURL((url) => url.pathname === '/ontology/ontologies')
          await page.goBack()
          await expect(page).toHaveURL((url) => url.pathname === '/')
          await settleApi(page, evidence)
          await capture(
            page,
            info,
            evidence,
            `${role}-real-frozen-chain`,
            'Historical graph/run r1; live ontology r2',
          )
        })
        await test.step(`FE-AC-20261205-0017 ${role} independent detail FAILURE INJECTION and real retry`, async () => {
          await network.failOnce({ path: '/extraction/graph-view' })
          await page.reload()
          await expect(result.getByRole('alert')).toBeVisible()
          await expect(result.locator('.result-count, .provenance-line')).toHaveCount(0)
          await counts(page, stats)
          await expect(page.locator('.recent-runs .dashboard-run-row')).toHaveCount(2)
          const summaryReads = evidence.responses.filter(
            (item) => item.path === '/api/v1/dashboard/stats',
          ).length
          const recovered = waitForApi(page, { path: '/extraction/graph-view' })
          await result.getByRole('button', { name: zh.dashboard.retry, exact: true }).click()
          expect(await responseData<S['GraphViewOut']>(await recovered)).toMatchObject({
            graph_revision_id: graphId,
            run_id: runId,
            ontology_revision: 1,
          })
          await settleApi(page, evidence)
          await expect(result.locator('.result-count')).toHaveCount(3)
          await expect(result.getByRole('alert')).toHaveCount(0)
          await counts(page, stats)
          expect(
            evidence.responses.filter((item) => item.path === '/api/v1/dashboard/stats'),
          ).toHaveLength(summaryReads)
        })
        await test.step(`FE-AC-20261205-0017 ${role} missing chain FIELD FAULT INJECTION`, async () => {
          const fault: Fault = {
            role,
            path: '/extraction/graph-view',
            kind: 'missing-field',
            field: 'ontology_revision',
            hits: 0,
          }
          faults.push(fault)
          const matcher = (url: URL) => url.pathname === '/api/v1/extraction/graph-view'
          const handler = async (route: Route) => {
            const response = await route.fetch()
            const graph = await responseData<S['GraphViewOut']>(response)
            const envelope = await response.json()
            expect(graph).toMatchObject({
              graph_revision_id: graphId,
              run_id: runId,
              ontology_revision: 1,
            })
            graph.ontology_revision = null
            fault.hits++
            await route.fulfill({ response, json: { ...envelope, data: graph } })
          }
          await page.route(matcher, handler)
          try {
            await page.reload()
            await settleApi(page, evidence)
            expect(fault.hits).toBe(1)
            await expect(result.locator('.provenance-line dd').nth(0)).toHaveText(
              zh.extractionUi.notRecorded,
            )
            await expect(result.locator('.provenance-line dd').nth(1)).toHaveText(
              String(data.revision.id),
            )
            await expect(result.locator('.provenance-line a')).toHaveAttribute(
              'href',
              `/extraction/runs?run=${runId}`,
            )
            await counts(page, stats)
          } finally {
            await page.unroute(matcher, handler)
          }
          await page.reload()
          await settleApi(page, evidence)
          await expect(result.locator('.provenance-line dd').nth(0)).toHaveText(
            text(zh.extractionUi.frozenVersion, { version: 1 }),
          )
          // Exercise both other links of the chain against a REAL run export.
          // Omitting required export fields is a specialized malformed/legacy-response fault,
          // never evidence of an ordinary successful backend contract.
          for (const missing of ['mapping_revision_id', 'run_id'] as const) {
            const exportPath = `/api/v1/extraction/runs/${runId}/export`
            const exportFault: Fault = {
              role,
              path: exportPath,
              kind: 'missing-field',
              field: missing,
              hits: 0,
            }
            faults.push(exportFault)
            const exportMatcher = (url: URL) => url.pathname === exportPath
            const exportHandler = async (route: Route) => {
              const response = await route.fetch()
              expect(response.ok()).toBe(true)
              const report = (await response.json()) as Partial<S['ExtractionRunExport']>
              expect(report).toMatchObject({ run_id: runId, mapping_revision_id: data.revision.id })
              delete report[missing]
              exportFault.hits++
              await route.fulfill({ response, json: report })
            }
            await page.route(exportMatcher, exportHandler)
            try {
              await page.reload()
              await settleApi(page, evidence)
              expect(exportFault.hits).toBe(1)
              if (missing === 'mapping_revision_id') {
                await expect(result.locator('.provenance-line dd').nth(1)).toHaveText(
                  zh.extractionUi.notRecorded,
                )
                await expect(result.locator('.provenance-line dd').nth(0)).toHaveText(
                  text(zh.extractionUi.frozenVersion, { version: 1 }),
                )
              } else {
                await expect(result.getByRole('alert')).toBeVisible()
                await expect(result.locator('.result-count, .provenance-line')).toHaveCount(0)
              }
              await counts(page, stats)
            } finally {
              await page.unroute(exportMatcher, exportHandler)
            }
            await page.reload()
            await settleApi(page, evidence)
            await expect(result.locator('.provenance-line dd').nth(1)).toHaveText(
              String(data.revision.id),
            )
          }
        })
        await test.step(`FE-AC-20261205-0015 ${role} write authorization on real services`, async () => {
          if (role === 'VIEWER') {
            const before = await getData<Stats>(api, '/dashboard/stats')
            // No successful writes are mocked; the real authorization dependency rejects these.
            for (const path of [
              '/entity-types',
              '/relations',
              '/domains',
              '/ontologies',
              '/datasources',
              '/mappings',
              '/extraction/runs',
              `/extraction/graph/${graphId}/switch`,
            ]) {
              const denied = await api.post('/api/v1' + path, { data: {} })
              expect(denied.status()).toBe(403)
              expect(await denied.json()).toMatchObject({ code: 'KG.FORBIDDEN' })
            }
            expect(await getData<Stats>(api, '/dashboard/stats')).toEqual(before)
          } else {
            // Both allowed roles perform an actual UI mutation after navigating from the dashboard.
            const before = await getData<Stats>(api, '/dashboard/stats')
            await page.locator('.asset-grid a[href="/ontology/ontologies"]').click()
            await settleApi(page, evidence)
            await page
              .getByRole('button', { name: zh.ontology.create, exact: true })
              .first()
              .click()
            const name = uniqueName('ZDashboard' + role)
            for (const [label, value] of [
              [zh.common.name, name],
              [zh.common.iri, `https://example.org/${name}/`],
              [zh.common.labelZh, name],
            ]) {
              await field(page, overlay(page), label!).locator('input').fill(value!)
            }
            const created = waitForApi(page, { path: '/ontologies', method: 'POST' })
            await overlay(page).getByRole('button', { name: zh.common.save, exact: true }).click()
            const object = await responseData<Ontology>(await created)
            expect(object.name).toBe(name)
            expect(object.status).toBe('DRAFT')
            await expect(page).toHaveURL(
              (url) =>
                url.pathname === '/ontology/designer' &&
                url.searchParams.get('ontology') === String(object.id),
            )
            expect((await getData<Ontology>(api, `/ontologies/${object.id}`)).name).toBe(name)
            expect((await getData<Stats>(api, '/dashboard/stats')).ontologies).toBe(
              before.ontologies + 1,
            )
          }
        })
      } finally {
        await api.dispose()
      }
    }
  } finally {
    await attachJson(info, 'dashboard-field-faults', {
      mode: 'SPECIALIZED_FIELD_FAULT_INJECTION',
      source: 'route.fetch() from real isolated services; only named fields are removed',
      faults,
    })
  }
})
