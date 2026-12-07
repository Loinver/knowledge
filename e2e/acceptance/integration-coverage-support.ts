import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, realpathSync } from 'node:fs'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { basename, dirname, join, resolve, sep } from 'node:path'

import type { APIRequestContext, Download, Locator, Page } from '@playwright/test'

import type { components } from '../../web/src/api/schema'
import {
  expect,
  getData,
  responseData,
  test as base,
  uniqueName,
  waitForApi,
} from '../ui-redesign-fixtures'

type S = components['schemas']
export type Run = S['RunStartResponse']
export type Revision = S['MappingRevisionOut']
export type Preview = S['MappingPreviewResult']
export type Manifest = S['ExtractionRunExport']
export type Task = S['ExtractionTaskOut']
export type Snapshot = S['MetadataSnapshotOut']
export type Draft = S['MappingRevisionCreate']
type Resource = { id: number; name: string; iri: string; current_revision: number }
export type IntegrationCase = {
  token: string
  namespace: string
  sourcePath: string
  secret: string
  source: S['DatasourceOut']
  types: Record<'person' | 'place', Resource>
  relations: Record<'fk' | 'junction' | 'association', Resource>
  ontology: Resource
  mapping: S['MappingBrief']
  draft: Draft
  iri: (kind: 'person' | 'place', key: string | number) => string
}

const root = resolve(import.meta.dirname, '../..')
const revision = '1f91d90e46a7d36f892184d8bce4d8c1a8241ee5'
const ownedSources = new Set<string>()

/** Collection is read-only. Runtime must be in an owned, unmodified 1f91d90 snapshot. */
export function assertOwnedSnapshot(): void {
  expect(realpathSync(process.cwd())).toBe(realpathSync(root))
  const marker = join(root, '.knowledge-acceptance-owned')
  expect(existsSync(marker), 'Never run against the working/developer checkout').toBe(true)
  const manifest = JSON.parse(readFileSync(marker, 'utf8')) as {
    revision: string
    product_file_sha256: Record<string, string>
  }
  expect(manifest.revision).toBe(revision)
  for (const path of [
    'web/src/views/data-integration/sources/DataSourcesPage.vue',
    'web/src/views/data-integration/catalog/DataCatalogPage.vue',
    'web/src/views/data-integration/catalog/preview/SamplePreviewPage.vue',
    'web/src/views/data-integration/mapping/MappingWorkbenchPage.vue',
    'web/src/views/data-integration/tasks/ExtractionTasksPage.vue',
    'web/src/views/data-integration/runs/ExtractionRunsPage.vue',
    'server/app/connectors/sql.py',
    'server/app/domain/extraction/source_stages.py',
    'server/app/domain/extraction/publication.py',
    'server/app/domain/mapping_compiler.py',
  ]) {
    expect(manifest.product_file_sha256[path], `Owned digest for ${path}`).toBeTruthy()
    expect(
      createHash('sha256')
        .update(readFileSync(join(root, path)))
        .digest('hex'),
    ).toBe(manifest.product_file_sha256[path])
  }
}

function isolatedDirectory(): string {
  assertOwnedSnapshot()
  const value = process.env.KG_E2E_TEMP_DIR
  expect(value).toBeTruthy()
  const directory = realpathSync(value!)
  expect(directory.startsWith(realpathSync(tmpdir()) + sep)).toBe(true)
  expect(basename(directory)).toMatch(/^knowledge-e2e-/)
  expect(existsSync(join(directory, 'metadata.sqlite'))).toBe(true)
  return directory
}

export function sourceDigest(fixture: IntegrationCase): string {
  expect(ownedSources.has(realpathSync(fixture.sourcePath))).toBe(true)
  return createHash('sha256').update(readFileSync(fixture.sourcePath)).digest('hex')
}

/** Test arrangement only: never write metadata, product samples, graphs or evidence. */
export function mutateSource(fixture: IntegrationCase, sql: string): void {
  expect(realpathSync(dirname(fixture.sourcePath))).toBe(isolatedDirectory())
  expect(basename(fixture.sourcePath)).toMatch(/^synthetic-integration-.*\.sqlite$/)
  expect(ownedSources.has(realpathSync(fixture.sourcePath))).toBe(true)
  execFileSync(
    join(root, 'server/.venv/bin/python'),
    [
      '-c',
      'import sqlite3,sys; c=sqlite3.connect(sys.argv[1]); c.executescript(sys.argv[2]); c.commit(); c.close()',
      fixture.sourcePath,
      sql,
    ],
    { stdio: 'pipe', timeout: 10_000 },
  )
}

export async function post<T>(api: APIRequestContext, path: string, data?: unknown): Promise<T> {
  return responseData<T>(await api.post('/api/v1' + path, { data }))
}

async function seed(api: APIRequestContext): Promise<IntegrationCase> {
  const directory = isolatedDirectory()
  const token = uniqueName('integration').toLowerCase()
  const namespace = `https://example.org/${token}/`
  const sourcePath = join(directory, uniqueName('synthetic-integration-') + '.sqlite')
  // Exactly one private Synthetic source per case. 40 rows makes the last full
  // 20-row window deterministic. Multiple connections still refer to this file.
  execFileSync(
    join(root, 'server/.venv/bin/python'),
    [
      '-c',
      `import sqlite3,sys
with sqlite3.connect(sys.argv[1]) as c:
 c.executescript('''
 CREATE TABLE places(id INTEGER PRIMARY KEY,name TEXT);
 CREATE TABLE people(id INTEGER PRIMARY KEY,code TEXT,name TEXT,amount TEXT,moment TEXT,missing TEXT,place_id INTEGER REFERENCES places(id),updated INTEGER);
 CREATE TABLE partners(id INTEGER PRIMARY KEY,code TEXT,name TEXT,amount TEXT,moment TEXT,missing TEXT,updated INTEGER);
 CREATE TABLE links(id INTEGER PRIMARY KEY,src INTEGER REFERENCES people(id),dst INTEGER REFERENCES places(id));
 CREATE TABLE participations(id INTEGER PRIMARY KEY,src INTEGER REFERENCES people(id),dst INTEGER REFERENCES places(id),role TEXT);
 CREATE TABLE actors(id INTEGER PRIMARY KEY,person_id INTEGER,kind TEXT);
 CREATE TABLE via_links(id INTEGER PRIMARY KEY,actor_id INTEGER REFERENCES actors(id),dst INTEGER REFERENCES places(id));
 CREATE TABLE retired(id INTEGER PRIMARY KEY,value TEXT);
 CREATE TABLE mutable(id INTEGER PRIMARY KEY,value TEXT);
 INSERT INTO places VALUES(1,'Synthetic place');
 INSERT INTO partners VALUES(101,'C1','Synthetic secondary','0','2024/01/02',NULL,101);
 INSERT INTO links VALUES(201,1,1),(202,2,1);
 INSERT INTO participations VALUES(301,1,1,'Synthetic lead'),(302,1,1,'Synthetic audit');
 INSERT INTO actors VALUES(401,1,'person');
 INSERT INTO via_links VALUES(501,401,1);
 INSERT INTO retired VALUES(1,'Synthetic retired');
 INSERT INTO mutable VALUES(1,'0');
 ''')
 c.executemany('INSERT INTO people VALUES(?,?,?,?,?,NULL,1,?)',[(i,'C'+str(i),'Synthetic person '+str(i).zfill(2),'0' if i==1 else '1.235','2024/01/02',i) for i in range(1,41)])
`,
      sourcePath,
    ],
    { stdio: 'pipe', timeout: 10_000 },
  )
  ownedSources.add(realpathSync(sourcePath))
  const ns = await post<{ id: number }>(api, '/namespaces', { prefix: token, iri: namespace })
  const types = {} as IntegrationCase['types']
  for (const kind of ['person', 'place'] as const) {
    const name = `Synthetic${kind}${token}`
    types[kind] = await post<Resource>(api, '/entity-types', {
      namespace_id: ns.id,
      name,
      label_i18n: { 'zh-CN': name, 'en-US': name },
      data_props: (kind === 'place' ? ['name'] : ['name', 'amount', 'moment', 'missing']).map(
        (field) => ({
          name: field,
          datatype: field === 'amount' ? 'decimal' : field === 'moment' ? 'date' : 'string',
          nullable: field !== 'name',
        }),
      ),
    })
    await post(api, `/entity-types/${types[kind].id}/publish`)
  }
  const relations = {} as IntegrationCase['relations']
  for (const kind of ['fk', 'junction', 'association'] as const) {
    relations[kind] = await post<Resource>(api, '/relations', {
      namespace_id: ns.id,
      name: `Synthetic${kind}${token}`,
      label_i18n: { 'zh-CN': `Synthetic ${kind} ${token}`, 'en-US': kind },
      domain_spec: { type_id: types.person.id },
      range_spec: { type_id: types.place.id },
      enable_attributes: kind === 'association',
      attribute_defs:
        kind === 'association' ? [{ name: 'role', datatype: 'string', nullable: false }] : [],
    })
    await post(api, `/relations/${relations[kind].id}/publish`)
  }
  const ontology = await post<Resource>(api, '/ontologies', {
    name: uniqueName('SyntheticOntology'),
    iri: namespace + 'ontology/',
    ref_resource_ids: [...Object.values(types), ...Object.values(relations)].map((r) => r.id),
  })
  await post(api, `/ontologies/${ontology.id}/publish`)
  const secret = uniqueName('Synthetic-secret-')
  const source = await post<S['DatasourceOut']>(api, '/datasources', {
    name: uniqueName('Synthetic source '),
    kind: 'sqlite',
    params: { database: sourcePath, password: secret },
    credential: secret,
  })
  const fields = (place = false): S['FieldMap'][] =>
    (place ? ['name'] : ['name', 'amount', 'moment', 'missing']).map((field) => ({
      target_attr: field,
      source_field: field,
      transform: field === 'amount' ? 'DECIMAL' : field === 'moment' ? 'DATE' : 'IDENTITY',
      null_policy: field === 'name' ? 'REQUIRED' : 'NULLABLE',
    }))
  const endpoint = (field: string, ref_table: string) => ({
    field,
    ref_table,
    ref_field: 'id',
    candidates: [],
  })
  const draft: Draft = {
    entity_maps: [
      ...['people', 'partners'].map((table, index) => ({
        entity_type: types.person.name,
        table,
        schema: 'main',
        key_fields: ['id'],
        match_keys: ['code'],
        incremental_field: 'updated',
        field_maps: fields(),
        fusion: {
          priority: index + 1,
          null_policy: 'IGNORE' as const,
          conflict_policy: 'PRIORITY' as const,
        },
      })),
      {
        entity_type: types.place.name,
        table: 'places',
        schema: 'main',
        key_fields: ['id'],
        match_keys: [],
        field_maps: fields(true),
      },
    ],
    rel_maps: [
      {
        relation_type: relations.fk.name,
        mode: 'FK',
        schema: 'main',
        table: 'people',
        fk_field: 'place_id',
        attributes: [],
      },
      ...(['junction', 'association'] as const).map((kind) => ({
        relation_type: relations[kind].name,
        mode: kind === 'junction' ? ('JUNCTION' as const) : ('ASSOCIATIVE' as const),
        schema: 'main',
        table: kind === 'junction' ? 'links' : 'participations',
        source: endpoint('src', 'people'),
        target: endpoint('dst', 'places'),
        attributes: kind === 'association' ? [{ attr: 'role', field: 'role' }] : [],
      })),
    ],
  }
  const mapping = await post<S['MappingBrief']>(api, '/mappings', {
    name: uniqueName('SyntheticMapping'),
    ontology_id: ontology.id,
    draft,
  })
  return {
    token,
    namespace,
    sourcePath,
    secret,
    source,
    types,
    relations,
    ontology,
    mapping,
    draft,
    iri: (kind, key) =>
      namespace + types[kind].name + '/' + String(key).replaceAll(' ', '_').replaceAll('|', '-'),
  }
}

export const test = base.extend<
  { integration: IntegrationCase; rejectingConnectorPort: number },
  { owned: void }
>({
  owned: [
    async ({}, use, workerInfo) => {
      assertOwnedSnapshot()
      expect(workerInfo.project.use.baseURL).toBe('http://127.0.0.1:5199')
      await use()
    },
    { scope: 'worker', auto: true },
  ],
  integration: async ({ identity }, use) => {
    await use(await seed(identity.api))
  },
  rejectingConnectorPort: async ({}, use) => {
    // Owned transport failure fixture. Never probe an unknown local database.
    const server = createServer((socket) => socket.destroy())
    await new Promise<void>((resolve, reject) => {
      server.once('error', reject)
      server.listen(0, '127.0.0.1', resolve)
    })
    const address = server.address()
    if (!address || typeof address === 'string') throw new Error('Missing owned TCP port')
    try {
      await use(address.port)
    } finally {
      await new Promise<void>((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      )
    }
  },
})

export async function pick(page: Page, control: Locator, label: string | RegExp): Promise<void> {
  await control.click()
  await page.getByRole('option', { name: label, exact: typeof label === 'string' }).click()
}

export async function captureMetadata(
  api: APIRequestContext,
  fixture: IntegrationCase,
): Promise<Snapshot> {
  const digest = sourceDigest(fixture)
  const snapshot = await post<Snapshot>(api, `/datasources/${fixture.source.id}/metadata/capture`)
  expect(sourceDigest(fixture)).toBe(digest)
  return snapshot
}

export async function openMapping(page: Page, fixture: IntegrationCase, step = 3): Promise<void> {
  await page.goto(
    `/extraction?mapping=${fixture.mapping.id}&datasource=${fixture.source.id}&step=${step}`,
  )
  await expect(page.locator('.page-header h1')).toHaveText(fixture.mapping.name)
  await expect(page.locator('.wizard-step.active')).toContainText(
    ['', '目标本体', '数据来源', '映射设计', '预览校验', '保存运行'][step],
  )
  if (step === 3) await page.getByRole('button', { name: '表格视图', exact: true }).click()
}

export async function saveUI(page: Page, fixture: IntegrationCase): Promise<Revision> {
  const saved = waitForApi(page, { path: `/mappings/${fixture.mapping.id}/draft`, method: 'PUT' })
  await page.locator('.page-header').getByRole('button', { name: '保存草稿', exact: true }).click()
  return responseData<Revision>(await saved)
}

export async function previewUI(page: Page, fixture: IntegrationCase): Promise<Preview> {
  const response = waitForApi(page, {
    path: `/mappings/${fixture.mapping.id}/compile`,
    method: 'POST',
  })
  await page
    .locator('.wizard-footer')
    .getByRole('button', { name: '保存并预览', exact: true })
    .click()
  const result = await responseData<Preview>(await response)
  expect(result.mapping_id).toBe(fixture.mapping.id)
  expect(result.onto_version).toBe(1)
  await expect(page.locator('.wizard-step.active')).toContainText('预览校验')
  return result
}

export async function publishUI(page: Page, fixture: IntegrationCase): Promise<Revision> {
  const result = await previewUI(page, fixture)
  expect(result.summary.error_count).toBe(0)
  await expect(page.getByText('当前样例没有发现字段错误。', { exact: true })).toBeVisible()
  await page.locator('.wizard-footer').getByRole('button', { name: '下一步', exact: true }).click()
  const response = waitForApi(page, {
    path: `/mappings/${fixture.mapping.id}/publish`,
    method: 'POST',
  })
  await page.getByRole('button', { name: '发布映射', exact: true }).click()
  const published = await responseData<Revision>(await response)
  expect(published).toMatchObject({ mapping_id: fixture.mapping.id, revision: 1, onto_version: 1 })
  return published
}

export async function runUI(page: Page, fixture: IntegrationCase): Promise<Run> {
  await page.getByRole('textbox', { name: '运行命名空间', exact: true }).fill(fixture.namespace)
  const response = waitForApi(page, { path: '/extraction/runs', method: 'POST' })
  const digest = sourceDigest(fixture)
  await page.getByRole('button', { name: '启动抽取', exact: true }).click()
  const result = await responseData<Run>(await response)
  expect(sourceDigest(fixture), 'Every extraction leaves the source bytes unchanged').toBe(digest)
  await expect(page.locator('.run-result')).toContainText(`运行编号 #${result.run.id}`)
  return result
}

export async function auxiliaryPublish(
  api: APIRequestContext,
  fixture: IntegrationCase,
): Promise<Revision> {
  await captureMetadata(api, fixture)
  await post(api, `/mappings/${fixture.mapping.id}/compile`, {
    datasource_id: fixture.source.id,
    limit: 20,
    use_draft: true,
  })
  const mapping = await getData<S['MappingBrief']>(api, `/mappings/${fixture.mapping.id}`)
  return post<Revision>(api, `/mappings/${mapping.id}/publish`, {
    if_match: mapping.current_revision,
    if_edit_match: mapping.edit_revision,
  })
}

export async function currentGraphs(api: APIRequestContext): Promise<number[]> {
  return (
    await getData<S['GraphRevisionOut'][]>(api, '/extraction/graph/revisions?page=1&page_size=200')
  )
    .filter((r) => r.is_current)
    .map((r) => r.id)
}

export async function graphOracle(api: APIRequestContext, graph: number) {
  const entities = await getData<S['EntityPage']>(
    api,
    `/extraction/entities?graph_revision_id=${graph}&page=1&page_size=200`,
  )
  expect(entities.total).toBe(entities.items.length)
  const view = await getData<S['GraphViewOut']>(
    api,
    `/extraction/graph-view?graph_revision_id=${graph}&mode=all&node_limit=200&edge_limit=1000`,
  )
  expect(view.truncated).toBe(false)
  return {
    iris: entities.items.map((e) => e.iri).sort(),
    entities: entities.items,
    direct: view.edges.filter((e) => e.kind === 'DIRECT'),
    derived: view.edges.filter((e) => e.kind === 'DERIVED'),
    quarantine: view.quarantine_count,
  }
}

export async function downloadJSON<T>(download: Download): Promise<T> {
  expect(await download.failure()).toBeNull()
  const path = await download.path()
  expect(path).toBeTruthy()
  return JSON.parse(readFileSync(path!, 'utf8')) as T
}

export async function openRun(page: Page, run: number): Promise<Locator> {
  await page.goto(`/extraction/runs?run=${run}`)
  const inspector = page.locator('.run-inspector')
  await expect(inspector).toBeVisible()
  await expect(inspector.locator('h2').first()).toHaveText(`运行 #${run}`)
  return inspector
}

export { expect, getData, responseData, waitForApi }
