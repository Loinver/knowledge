import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, realpathSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, join, resolve, sep } from 'node:path'

import type { APIRequestContext, Locator, Page } from '@playwright/test'

import type { EvidenceItem, GraphView } from '../../web/src/api/graph'
import { expect, getData, responseData, test as base, uniqueName } from '../ui-redesign-fixtures'

export const PRODUCT_SNAPSHOT = resolve(import.meta.dirname, '../..')
export const PRODUCT_REVISION = '1f91d90e46a7d36f892184d8bce4d8c1a8241ee5'
export const PERSON_COUNT = 65
// Synthetic source facts, independent of API responses. P64 is reachable from P1
// ONLY through Bridge1. P6..P63/P65 and Fusion1/2 are isolated in the all view.
export const PERSON_LINKS = [
  [11, 1, 2],
  [12, 1, 2],
  [13, 2, 1],
  [14, 1, 1],
  [15, 2, 3],
  [16, 3, 4],
  [17, 2, 4],
  [18, 4, 5],
] as const
export const PARTICIPATIONS = [
  { row: '101', role: 'Synthetic lead' },
  { row: '102', role: 'Synthetic audit' },
] as const

type Resource = { id: number; name: string; iri: string; current_revision: number }
type Run = { run: { id: number; status: string }; graph_revision: { id: number } | null }
export type GraphCase = {
  model: string
  types: Record<'person' | 'bridge' | 'place' | 'fusion', Resource>
  relations: Record<'link' | 'bridgeIn' | 'bridgeOut' | 'participation', Resource>
  ontology: { id: number; iri: string }
  mapping: { id: number; name: string }
  mappingRevision: number
  draft: { entity_maps: unknown[]; rel_maps: unknown[] }
  source: { id: number; name: string }
  sourcePath: string
  first: Run
  graph: GraphView
  expectedIris: string[]
  iri: (kind: keyof GraphCase['types'], key: string | number) => string
}

/** No seeding at module import: collection neither starts services nor writes a database. */
export function isolatedSourceDirectory(): string {
  const value = process.env.KG_E2E_TEMP_DIR
  expect(value, 'Require the serial runner isolated temporary database').toBeTruthy()
  const directory = realpathSync(value!)
  expect(directory.startsWith(realpathSync(tmpdir()) + sep)).toBe(true)
  expect(basename(directory)).toMatch(/^knowledge-e2e-/)
  expect(existsSync(join(directory, 'metadata.sqlite'))).toBe(true)
  expect(realpathSync(process.cwd()), 'Run only against the fixed product checkout').toBe(
    realpathSync(PRODUCT_SNAPSHOT),
  )
  const manifest = JSON.parse(
    readFileSync(join(PRODUCT_SNAPSHOT, '.knowledge-acceptance-owned'), 'utf8'),
  )
  expect(manifest.revision).toBe(PRODUCT_REVISION)
  for (const path of [
    'web/src/views/graph/browse/GraphBrowsePage.vue',
    'web/src/views/graph/browse/components/GraphCanvas.vue',
    'web/src/views/graph/entities/GraphEntitiesPage.vue',
    'web/src/views/graph/entities/GraphEntityDetailPage.vue',
    'web/src/views/graph/evidence/GraphEvidencePage.vue',
    'server/app/domain/extraction/source_stages.py',
    'server/app/domain/graph_view_service.py',
  ])
    expect(
      createHash('sha256')
        .update(readFileSync(join(PRODUCT_SNAPSHOT, path)))
        .digest('hex'),
    ).toBe(manifest.product_file_sha256[path])
  return directory
}

export function mutateSyntheticSource(sourcePath: string, sql: string): void {
  const directory = isolatedSourceDirectory()
  expect(realpathSync(dirname(sourcePath))).toBe(directory)
  expect(basename(sourcePath)).toMatch(/^synthetic-graph-.*\.sqlite$/)
  execFileSync(
    resolve('server/.venv/bin/python'),
    [
      '-c',
      'import sqlite3,sys; c=sqlite3.connect(sys.argv[1]); c.executescript(sys.argv[2]); c.commit(); c.close()',
      sourcePath,
      sql,
    ],
    { timeout: 10_000, stdio: 'pipe' },
  )
}

export async function post<T>(api: APIRequestContext, path: string, data?: unknown): Promise<T> {
  return responseData<T>(await api.post('/api/v1' + path, { data }))
}

export async function startAuxiliaryRun(api: APIRequestContext, fixture: GraphCase): Promise<Run> {
  return post<Run>(api, '/extraction/runs', {
    mapping_revision_id: fixture.mappingRevision,
    datasource_id: fixture.source.id,
    namespace: fixture.model,
  })
}

async function seedGraphCase(api: APIRequestContext): Promise<GraphCase> {
  const directory = isolatedSourceDirectory()
  const token = uniqueName('synthetic').toLowerCase()
  const model = `https://example.org/${token}/`
  const sourcePath = join(directory, uniqueName('synthetic-graph-') + '.sqlite')
  // Reuses the graph-capacity fixture's source-only SQLite strategy. Never write
  // metadata, EntityIdentity, GraphTriple, DerivedEdge or evidence rows directly.
  execFileSync(
    resolve('server/.venv/bin/python'),
    [
      '-c',
      `import json,sqlite3,sys
with sqlite3.connect(sys.argv[1]) as c:
 c.executescript('''
 CREATE TABLE people(id INTEGER PRIMARY KEY,name TEXT,zero INTEGER,"nothing" TEXT,moment TEXT,lat REAL,lon REAL);
 CREATE TABLE bridges(id INTEGER PRIMARY KEY,name TEXT);
 CREATE TABLE places(id INTEGER PRIMARY KEY,name TEXT);
 CREATE TABLE links(id INTEGER PRIMARY KEY,src INTEGER REFERENCES people(id),dst INTEGER REFERENCES people(id));
 CREATE TABLE bridge_in(id INTEGER PRIMARY KEY,src INTEGER REFERENCES people(id),dst INTEGER REFERENCES bridges(id));
 CREATE TABLE bridge_out(id INTEGER PRIMARY KEY,src INTEGER REFERENCES bridges(id),dst INTEGER REFERENCES people(id));
 CREATE TABLE participations(id INTEGER PRIMARY KEY,src INTEGER REFERENCES people(id),dst INTEGER REFERENCES places(id),role TEXT);
 CREATE TABLE fusion_a(id INTEGER PRIMARY KEY,code TEXT,name TEXT);
 CREATE TABLE fusion_b(id INTEGER PRIMARY KEY,code TEXT,name TEXT);
 INSERT INTO bridges VALUES(1,'Synthetic bridge');
 INSERT INTO places VALUES(1,'Synthetic place');
 INSERT INTO bridge_in VALUES(1,1,1);
 INSERT INTO bridge_out VALUES(1,1,64);
 INSERT INTO participations VALUES(101,1,1,'Synthetic lead'),(102,1,1,'Synthetic audit');
 INSERT INTO fusion_a VALUES(1,'F1','  Synthetic First  '),(2,'F2','Synthetic Same');
 INSERT INTO fusion_b VALUES(1,'F1','Synthetic Second'),(2,'F2','Synthetic Same');
 ''')
 c.executemany('INSERT INTO people VALUES(?,?,0,NULL,?,?,?)',[(i,f'Synthetic person {i:03d}','2024-01-01' if i<=32 else '2024-02-01',0 if i==1 else 30,0 if i==1 else 100) for i in range(1,66)])
 c.executemany('INSERT INTO links VALUES(?,?,?)',json.loads(sys.argv[2]))
`,
      sourcePath,
      JSON.stringify(PERSON_LINKS),
    ],
    { timeout: 10_000, stdio: 'pipe' },
  )
  const namespace = await post<{ id: number }>(api, '/namespaces', {
    prefix: token,
    iri: model,
    label_i18n: { 'zh-CN': 'Synthetic 图谱业务验收', 'en-US': 'Synthetic graph acceptance' },
  })
  const types = {} as GraphCase['types']
  const datatype = (name: string) =>
    name === 'moment' ? 'date' : ['zero', 'lat', 'lon'].includes(name) ? 'decimal' : 'string'
  for (const kind of ['person', 'bridge', 'place', 'fusion'] as const) {
    const name = `Synthetic${kind}${token}`
    const fields =
      kind === 'person' ? ['name', 'zero', 'nothing', 'moment', 'lat', 'lon'] : ['name']
    types[kind] = await post<Resource>(api, '/entity-types', {
      namespace_id: namespace.id,
      name,
      label_i18n: { 'zh-CN': `Synthetic ${kind}`, 'en-US': name },
      data_props: fields.map((field) => ({
        name: field,
        datatype: datatype(field),
        nullable: field !== 'name',
      })),
    })
    expect(types[kind].iri).toBe(model + name)
    await post(api, `/entity-types/${types[kind].id}/publish`)
  }
  const relations = {} as GraphCase['relations']
  for (const [key, domain, range] of [
    ['link', 'person', 'person'],
    ['bridgeIn', 'person', 'bridge'],
    ['bridgeOut', 'bridge', 'person'],
    ['participation', 'person', 'place'],
  ] as const) {
    relations[key] = await post<Resource>(api, '/relations', {
      namespace_id: namespace.id,
      name: `Synthetic${key}${token}`,
      label_i18n: { 'zh-CN': `Synthetic ${key}`, 'en-US': key },
      domain_spec: { type_id: types[domain].id },
      range_spec: { type_id: types[range].id },
      enable_attributes: key === 'participation',
      attribute_defs:
        key === 'participation' ? [{ name: 'role', datatype: 'string', nullable: false }] : [],
    })
    await post(api, `/relations/${relations[key].id}/publish`)
  }
  const ontology = await post<GraphCase['ontology']>(api, '/ontologies', {
    name: uniqueName('SyntheticGraphOntology'),
    iri: model + 'ontology/',
    label_i18n: { 'zh-CN': 'Synthetic 图谱本体', 'en-US': 'Synthetic graph ontology' },
    ref_resource_ids: [...Object.values(types), ...Object.values(relations)].map((r) => r.id),
  })
  await post(api, `/ontologies/${ontology.id}/publish`)
  const field = (name: string, transform = 'IDENTITY', required = false) => ({
    target_attr: name,
    source_field: name,
    transform,
    null_policy: required ? 'REQUIRED' : 'NULLABLE',
  })
  const entityMaps = [
    {
      entity_type: types.person.name,
      table: 'people',
      schema: 'main',
      key_fields: ['id'],
      field_maps: [
        field('name', 'IDENTITY', true),
        ...['zero', 'nothing', 'moment', 'lat', 'lon'].map((n) => field(n)),
      ],
    },
    ...(['bridge', 'place'] as const).map((kind) => ({
      entity_type: types[kind].name,
      table: kind === 'bridge' ? 'bridges' : 'places',
      schema: 'main',
      key_fields: ['id'],
      field_maps: [field('name', 'IDENTITY', true)],
    })),
    ...['fusion_a', 'fusion_b'].map((table, index) => ({
      entity_type: types.fusion.name,
      table,
      schema: 'main',
      key_fields: ['id'],
      match_keys: ['code'],
      field_maps: [
        { ...field('name', 'TEMPLATE', true), transform_params: { template: 'Mapped:{value}' } },
      ],
      fusion: { priority: index + 1, null_policy: 'IGNORE', conflict_policy: 'PRIORITY' },
    })),
  ]
  const relMaps = [
    ['link', 'links', 'people', 'people'],
    ['bridgeIn', 'bridge_in', 'people', 'bridges'],
    ['bridgeOut', 'bridge_out', 'bridges', 'people'],
    ['participation', 'participations', 'people', 'places'],
  ].map(([key, table, from, to]) => ({
    relation_type: relations[key as keyof typeof relations].name,
    mode: key === 'participation' ? 'ASSOCIATIVE' : 'JUNCTION',
    table,
    schema: 'main',
    source: { field: 'src', ref_table: from, ref_field: 'id' },
    target: { field: 'dst', ref_table: to, ref_field: 'id' },
    attributes: key === 'participation' ? [{ attr: 'role', field: 'role' }] : [],
  }))
  const source = await post<GraphCase['source']>(api, '/datasources', {
    name: uniqueName('SyntheticGraphSource'),
    kind: 'sqlite',
    params: { database: sourcePath },
  })
  await post(api, `/datasources/${source.id}/metadata/capture`)
  const mapping = await post<GraphCase['mapping'] & { current_revision: number }>(
    api,
    '/mappings',
    {
      name: uniqueName('SyntheticGraphMapping'),
      ontology_id: ontology.id,
      draft: { entity_maps: entityMaps, rel_maps: relMaps },
    },
  )
  const revision = await post<{ id: number }>(api, `/mappings/${mapping.id}/publish`, {
    if_match: mapping.current_revision,
  })
  const iri = (kind: keyof typeof types, key: string | number) =>
    `${model}${types[kind].name}/${key}`
  const expectedIris = [
    ...Array.from({ length: PERSON_COUNT }, (_, index) => iri('person', index + 1)),
    iri('bridge', 1),
    iri('place', 1),
    iri('fusion', 'F1'),
    iri('fusion', 'F2'),
  ].sort()
  const input = {
    model,
    types,
    relations,
    ontology,
    mapping,
    mappingRevision: revision.id,
    draft: { entity_maps: entityMaps, rel_maps: relMaps },
    source,
    sourcePath,
    iri,
    expectedIris,
  }
  const first = await post<Run>(api, '/extraction/runs', {
    mapping_revision_id: revision.id,
    datasource_id: source.id,
    namespace: model,
  })
  expect(first.run.status).toBe('SUCCESS')
  expect(first.graph_revision).not.toBeNull()
  const graph = await getData<GraphView>(
    api,
    `/extraction/graph-view?graph_revision_id=${first.graph_revision!.id}`,
  )
  expect(graph.nodes.map((node) => node.iri).sort()).toEqual(expectedIris)
  expect(graph.quarantine_count).toBe(0)
  expect(graph.truncated).toBe(false)
  const expectedFacts = [
    ...PERSON_LINKS.map(([, from, to]) => ({
      subject: iri('person', from),
      predicate: relations.link.name,
      object_: iri('person', to),
      props: {},
    })),
    {
      subject: iri('person', 1),
      predicate: relations.bridgeIn.name,
      object_: iri('bridge', 1),
      props: {},
    },
    {
      subject: iri('bridge', 1),
      predicate: relations.bridgeOut.name,
      object_: iri('person', 64),
      props: {},
    },
    ...PARTICIPATIONS.map(({ role }) => ({
      subject: iri('person', 1),
      predicate: relations.participation.name,
      object_: iri('place', 1),
      props: { role },
    })),
  ]
  const canonical = (facts: typeof expectedFacts) =>
    facts.map((fact) => JSON.stringify(fact)).sort()
  expect(
    canonical(
      graph.edges.map((edge) => ({
        subject: edge.subject,
        predicate: edge.predicate,
        object_: edge.object_,
        props: edge.props ?? {},
      })),
    ),
  ).toEqual(canonical(expectedFacts))
  expect(graph.nodes.find((node) => node.iri === iri('person', 1))?.attrs).toMatchObject({
    zero: 0,
    nothing: null,
  })
  return { ...input, first, graph }
}

export const test = base.extend<{ graphCase: GraphCase }>({
  graphCase: async ({ identity }, use) => {
    await use(await seedGraphCase(identity.api))
  },
})

export async function seedDerivedGraph(api: APIRequestContext, fixture: GraphCase) {
  const predicate = uniqueName('SyntheticDerived')
  const rule = await post<{ id: number }>(api, '/governance/rules', {
    identifier: uniqueName('SyntheticSymmetric'),
    name_i18n: { 'zh-CN': 'Synthetic 对称推导' },
    category: 'Synthetic',
    source_kind: 'ENTERPRISE',
    source_reference: 'Synthetic graph acceptance only',
    target_iri: fixture.types.person.iri,
    severity: 'INFO',
    language: 'DERIVATION',
    execution: 'AUTO',
    expression: JSON.stringify({
      op: 'symmetric',
      edge: fixture.relations.link.name,
      derive_edge: predicate,
    }),
  })
  const ontology = await post<{ id: number }>(api, '/ontologies', {
    name: uniqueName('SyntheticDerivedOntology'),
    iri: fixture.model + 'derived-ontology/',
    label_i18n: { 'zh-CN': 'Synthetic 派生图' },
    ref_resource_ids: [...Object.values(fixture.types), ...Object.values(fixture.relations)].map(
      (r) => r.id,
    ),
    rule_ids: [rule.id],
  })
  await post(api, `/ontologies/${ontology.id}/publish`)
  const mapping = await post<{ id: number; current_revision: number }>(api, '/mappings', {
    name: uniqueName('SyntheticDerivedMapping'),
    ontology_id: ontology.id,
    draft: fixture.draft,
  })
  const revision = await post<{ id: number }>(api, `/mappings/${mapping.id}/publish`, {
    if_match: mapping.current_revision,
  })
  const run = await post<Run>(api, '/extraction/runs', {
    mapping_revision_id: revision.id,
    datasource_id: fixture.source.id,
    namespace: fixture.model,
  })
  expect(run.run.status).toBe('SUCCESS')
  const graph = await getData<GraphView>(
    api,
    `/extraction/graph-view?graph_revision_id=${run.graph_revision!.id}`,
  )
  const edge = graph.edges.find(
    (item) =>
      item.kind === 'DERIVED' &&
      item.subject === fixture.iri('person', 3) &&
      item.object_ === fixture.iri('person', 2) &&
      item.predicate === predicate,
  )
  expect(edge, 'Independent reverse of direct source row 15 (2 -> 3)').toBeDefined()
  return { predicate, run, graph, edge: edge! }
}

export function sheet(page: Page, title: string): Locator {
  return page
    .getByRole('dialog')
    .and(page.locator('.ui-sheet'))
    .filter({ has: page.getByRole('heading', { name: title, exact: true }) })
}
export async function selectOption(page: Page, name: string, option: string): Promise<void> {
  await page.getByRole('combobox', { name, exact: true }).click()
  await page.getByRole('option').filter({ hasText: option }).last().click()
}
export async function openGraph(
  page: Page,
  fixture: GraphCase,
  query: Record<string, string> = {},
): Promise<void> {
  await page.goto(
    '/graph?' +
      new URLSearchParams({
        graph: String(fixture.first.graph_revision!.id),
        layout: 'force',
        ...query,
      }),
  )
  await expect(page.locator('.node').first()).toBeVisible()
  await expect(page.locator('main .workspace-context')).toContainText(
    `结果集 #${query.graph ?? fixture.first.graph_revision!.id}`,
  )
}
export async function expectNodeIris(page: Page, iris: string[]): Promise<void> {
  await expect
    .poll(() =>
      page
        .locator('.node[data-iri]')
        .evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-iri')).sort()),
    )
    .toEqual([...iris].sort())
}
export async function chooseNode(page: Page, iri: string): Promise<Locator> {
  const node = page.locator(`.node[data-iri="${iri}"]`)
  await node.focus()
  await node.press('Enter')
  await expect(page.locator('.graph-inspector .object-iri')).toHaveText(iri)
  return node
}
export async function clickFact(page: Page, key: string): Promise<void> {
  const edge = page.locator(`.edge-group[data-edge-key="${key}"] .edge-hit`)
  const point = await edge.evaluate((path: SVGPathElement) => {
    const local = path.getPointAtLength(path.getTotalLength() * 0.55)
    const screen = new DOMPoint(local.x, local.y).matrixTransform(path.getScreenCTM()!)
    return { x: screen.x, y: screen.y }
  })
  await page.mouse.click(point.x, point.y)
}
export async function camera(page: Page) {
  return page.locator('.graph-scene').evaluate((node) => {
    const m = (node as SVGGElement).transform.baseVal.consolidate()!.matrix
    return { x: m.e, y: m.f, scale: m.a }
  })
}
export async function currentGraph(api: APIRequestContext): Promise<number[]> {
  const rows = await getData<Array<{ id: number; is_current: boolean }>>(
    api,
    '/extraction/graph/revisions?page=1&page_size=200',
  )
  return rows.filter((row) => row.is_current).map((row) => row.id)
}
export async function assertChain(
  page: Page,
  fixture: GraphCase,
  item: EvidenceItem,
  expected: { table: string; row: string; fields: string[]; run: number },
): Promise<void> {
  const row = page.locator(`.evidence-ledger tr[data-row-key="${item.id}"]`)
  await expect(row).toContainText(fixture.source.name)
  await expect(row).toContainText(`#${fixture.source.id}`)
  await row.getByRole('button', { name: '查看链', exact: true }).click()
  const values = page.locator('.chain-list .chain-value')
  await expect(values.nth(1)).toHaveText(
    `${fixture.source.name} · ${expected.table} · ${expected.row}`,
  )
  await expect(values.nth(2)).toHaveText(expected.fields.join(', '))
  await expect(values.nth(3)).toContainText('IDENTITY')
  await expect(values.nth(4)).toHaveText(`#${expected.run}`)
  await expect(values.nth(5)).toHaveText(`#${fixture.mappingRevision}`)
  await expect(values.nth(6)).toHaveText('#1')
  for (const resource of [...Object.values(fixture.types), ...Object.values(fixture.relations)])
    await expect(values.nth(7)).toContainText(`#${resource.id}r1`)
  await expect(page.locator('.chain-card')).toContainText('冻结映射 r1')
  if (
    !(await page.locator('.chain-card details').evaluate((node: HTMLDetailsElement) => node.open))
  )
    await page.locator('.chain-card summary').click()
  await expect(page.locator('.chain-card pre')).toContainText('ASSOCIATIVE')
  await expect(page.locator('.chain-card pre')).toContainText('IDENTITY')
}

export { expect, getData, responseData } from '../ui-redesign-fixtures'
