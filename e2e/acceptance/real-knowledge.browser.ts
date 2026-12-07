import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

import { expect, test, type APIResponse } from '@playwright/test'

import type { components } from '../../web/src/api/schema'
import { ensureAdmin, loginAsAdmin } from '../admin'
import {
  addProperty,
  assembleOntology,
  closeDocument,
  configureMapping,
  confirm,
  createDomain,
  createEntity,
  createNamespace,
  createRelation,
  createSource,
  createTask,
  documentPanel,
  field,
  overlay,
  openEntity,
  pick,
} from './real-knowledge-ui'

type Schemas = components['schemas']
type Expected = {
  oracle_origin: string
  planets: Array<{ id: string; name: string; order_from_sun: number; source_url: string }>
  moons: Array<{ id: string; name: string; planet_id: string; source_url: string }>
  relations: Array<[string, string]>
  counts: { entities: number; relations: number; quarantined: number }
}
type Snapshot = {
  graph: Schemas['GraphRevisionOut']
  run: Schemas['ExtractionRunOut']
  entities: Schemas['EntityIdentityOut'][]
  relations: Schemas['GraphTripleOut'][]
  quarantine: Schemas['QuarantineOut'][]
}
type StepEvidence = {
  name: string
  status: 'NOT_RUN' | 'RUNNING' | 'PASS' | 'FAIL' | 'BLOCKED'
  detail?: string
  screenshot?: string
}

const stepNames = [
  '01 fixture 与隔离环境',
  '02 UI 登录与命名空间登记',
  '03 UI 实体类型、必填属性与发布',
  '04 UI 关系端点与发布',
  '05 UI 业务域成员与发布',
  '06 UI 本体装配、校验、发布与持久化',
  '07 UI 数据源连接测试与保存',
  '08 UI 发现、预览、实体关系映射、业务键、校验与发布',
  '09 UI 创建抽取任务并观察完成状态',
  '10 API 专项核对固定实体、关系、隔离与完整来源证据',
  '11 UI 重复抽取与 API 幂等核对',
  '12 UI 图谱节点、事实与来源追溯',
  '13 UI 创建知识库与原文件上传、持久化核对',
  '14 UI 关键词原文检索与人工直接事实关联',
  '15 UI 重复导入与文档归档恢复',
  '16 UI 知识库归档恢复与证据保留',
  '17 真实语义问答（需真实模型）',
  'B18 UI 上游类型修订发布与旧本体、映射、结果冻结',
  'B19 UI 显式更新本体引用并复制映射升级',
  'B20 UI 重跑升级映射与精确属性差异',
  'B21 synthetic 源副本空数据、坏数据失败与当前指针保护',
  'B22 UI 历史结果集切换与图谱、证据同步',
]

const documents = [
  {
    filename: 'earth.md',
    query: 'only one moon',
    excerpt: 'Earth is the only planet in our solar system with only one moon.',
    subject: 'moon',
    object: 'earth',
  },
  {
    filename: 'mars.md',
    query: 'Phobos',
    excerpt: 'Mars has two small moons, Phobos and Deimos',
    subject: 'phobos',
    object: 'mars',
  },
] as const

async function data<T>(response: Pick<APIResponse, 'ok' | 'status' | 'url' | 'json'>): Promise<T> {
  expect(response.ok(), `HTTP ${response.status()} ${response.url()}`).toBeTruthy()
  const body = (await response.json()) as { code: string; data: T; params?: unknown }
  expect(body.code, JSON.stringify(body.params)).toBe('KG.OK')
  return body.data
}

function checksum(path: string): string {
  return createHash('sha256').update(readFileSync(path)).digest('hex')
}

test('test_real_knowledge_ui_structured_to_document_acceptance', async ({ page }, info) => {
  const ledger: StepEvidence[] = stepNames.map((name) => ({ name, status: 'NOT_RUN' }))
  ledger[16] = {
    name: stepNames[16]!,
    status: 'BLOCKED',
    detail: '未配置真实问答与嵌入模型；本测试不调用语义问答，不将关键词检索视为问答通过。',
  }
  info.annotations.push({ type: 'BLOCKED', description: ledger[16].detail! })
  const stamp = Date.now().toString()
  const prefix = `nasa${stamp}`
  const planet = `Planet${stamp}`
  const moon = `Moon${stamp}`
  const relation = `Orbits${stamp}`
  const domain = `NasaDomain${stamp}`
  const ontology = `NasaOntology${stamp}`
  const mapping = `NasaMapping${stamp}`
  const sourceName = `NASA SQLite ${stamp}`
  const modelNamespace = `https://example.org/nasa/${stamp}#`
  const runNamespace = `https://example.org/nasa/${stamp}/instances#`
  const iri = (type: string, id: string) => `${runNamespace}${type}/${id}`
  const origin = new URL(String(info.project.use.baseURL)).origin
  let headers: Record<string, string> = {}
  page.on('request', (request) => {
    if (request.url().startsWith(`${origin}/api/v1/`) && request.headers().authorization) {
      headers = { Authorization: request.headers().authorization! }
    }
  })
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  const get = async <T>(path: string): Promise<T> => {
    expect(headers.Authorization, '只复用 UI 会话的认证头').toBeTruthy()
    return data<T>(await page.request.get(`/api/v1${path}`, { headers }))
  }
  const evidence: Record<string, unknown> = {
    executor: 'EX-FRONTEND',
    mode: 'single executor; UI mutations; read-only API verification',
    independent_review: 'INCONCLUSIVE',
    sourceBaseline: '1f91d90',
    executionCheckout: process.cwd(),
    modelNamespace,
    runNamespace,
    metadataDirectory: process.env.KG_E2E_TEMP_DIR,
    steps: ledger,
  }
  let sourceDirectory = ''
  let expected: Expected
  let baselineHashes: Record<string, string> = {}
  let mappingId = 0
  let ontologyId = 0
  let firstTask: { taskId: number; runId: number }
  let first: Snapshot
  let repeated: Snapshot
  let kbId = 0
  const uploaded: Record<string, Schemas['KnowledgeDocumentOut']> = {}
  const searchEvidence: Record<string, { url: string; chunk: string }> = {}

  async function step(index: number, action: () => Promise<void>): Promise<void> {
    const entry = ledger[index]!
    await test.step(entry.name, async () => {
      entry.status = 'RUNNING'
      try {
        await action()
        entry.screenshot = info.outputPath(`step-${String(index + 1).padStart(2, '0')}.png`)
        await page.screenshot({ path: entry.screenshot, fullPage: true })
        entry.status = 'PASS'
      } catch (error) {
        entry.status = 'FAIL'
        entry.detail = error instanceof Error ? error.message : String(error)
        entry.screenshot = info.outputPath(`failed-step-${index + 1}.png`)
        await page.screenshot({ path: entry.screenshot, fullPage: true }).catch(() => undefined)
        throw error
      }
    })
  }

  async function snapshot(runId: number, withSourceUrl = false): Promise<Snapshot> {
    const revisions = await get<Schemas['GraphRevisionOut'][]>(
      '/extraction/graph/revisions?page=1&page_size=100',
    )
    const graph = revisions.find((candidate) => candidate.run_id === runId)
    expect(graph, `运行 ${runId} 的持久化结果集`).toBeTruthy()
    const base = `/extraction/graph/${graph!.id}`
    const result = {
      graph: graph!,
      run: await get<Schemas['ExtractionRunOut']>(`/extraction/runs/${runId}`),
      entities: await get<Schemas['EntityIdentityOut'][]>(`${base}/entities?page=1&page_size=100`),
      relations: await get<Schemas['GraphTripleOut'][]>(`${base}/triples?page=1&page_size=100`),
      quarantine: await get<Schemas['QuarantineOut'][]>(`/extraction/runs/${runId}/quarantine`),
    }
    expect(result.run.status).toBe('SUCCESS')
    expect(result.run.finished_at).toBeTruthy()
    expect(result.graph.publishable).toBe(true)
    expect(result.entities).toHaveLength(expected.counts.entities)
    expect(result.relations).toHaveLength(expected.counts.relations)
    expect(result.quarantine).toEqual([])
    expect(result.run.counts).toMatchObject({
      entity_count: 5,
      triple_count: 3,
      quarantine_count: 0,
    })
    const expectedEntities = [
      ...expected.planets.map((row) => ({
        iri: iri(planet, row.id),
        type_iri: `${runNamespace}${planet}`,
        row_key: row.id,
        attrs: {
          Name: row.name,
          Order: row.order_from_sun,
          ...(withSourceUrl ? { SourceUrl: row.source_url } : {}),
        },
      })),
      ...expected.moons.map((row) => ({
        iri: iri(moon, row.id),
        type_iri: `${runNamespace}${moon}`,
        row_key: row.id,
        attrs: { Name: row.name },
      })),
    ]
    const sort = <T>(values: T[]) =>
      [...values].sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)))
    expect(
      sort(
        result.entities.map(({ iri: value, type_iri, row_key, attrs }) => ({
          iri: value,
          type_iri,
          row_key,
          attrs,
        })),
      ),
    ).toEqual(sort(expectedEntities))
    expect(
      sort(
        result.relations.map((fact) => ({
          subject: fact.subject,
          predicate: fact.predicate,
          object: fact.object_,
          props: fact.props ?? {},
        })),
      ),
    ).toEqual(
      sort(
        expected.relations.map(([subject, object]) => ({
          subject: iri(moon, subject),
          predicate: relation,
          object: iri(planet, object),
          props: {},
        })),
      ),
    )
    expect((await get<Schemas['GraphRevisionOut']>('/extraction/graph/current')).id).toBe(graph!.id)
    return result
  }

  async function searchDocument(filename: string, query: string, excerpt: string): Promise<void> {
    await page.goto(`/knowledge-bases/${kbId}`)
    await page.getByRole('button', { name: '检索', exact: true }).click()
    await page.getByRole('searchbox', { name: '输入关键词或问题', exact: true }).fill(query)
    const response = page.waitForResponse(
      (res) =>
        res.request().method() === 'POST' && res.url().endsWith(`/knowledge-bases/${kbId}/search`),
    )
    await page.getByRole('button', { name: '开始检索', exact: true }).click()
    const result = await data<Schemas['KnowledgeSearchOut']>(await response)
    expect(result.items.length).toBeGreaterThan(0)
    const hit = result.items.find(
      (item) => item.document_id === uploaded[filename]!.id && item.text.includes(excerpt),
    )
    expect(hit, '检索应返回固定官方原文片段').toBeTruthy()
    const card = page
      .getByTestId('kb-search-hit')
      .filter({ hasText: filename })
      .filter({ hasText: excerpt })
      .first()
    await expect(card).toBeVisible()
    await card.getByRole('button', { name: '查看证据', exact: true }).click()
    await expect(documentPanel(page).getByTestId('kb-evidence-highlight')).toHaveText(hit!.text)
    const normalized = readFileSync(join(sourceDirectory, filename), 'utf8')
      .replace(/\r\n?/g, '\n')
      .normalize('NFC')
    expect(normalized).toContain(hit!.text)
    searchEvidence[filename] = { url: page.url(), chunk: hit!.chunk_id }
  }

  async function upload(filename: string): Promise<Schemas['KnowledgeDocumentOut']> {
    const response = page.waitForResponse(
      (res) =>
        res.request().method() === 'POST' && /\/knowledge-bases\/\d+\/documents\?/.test(res.url()),
    )
    await page
      .getByLabel(/^上传文档(?:\s*此项必填)?$/)
      .setInputFiles(join(sourceDirectory, filename))
    await page.getByRole('button', { name: '上传文档', exact: true }).click()
    expect((await response).ok(), 'UI 上传 HTTP 请求成功').toBe(true)
    await expect(documentPanel(page).getByTestId('kb-latest-task')).toContainText('成功', {
      timeout: 60_000,
    })
    const documentId = new URL(page.url()).searchParams.get('doc')
    expect(documentId, 'UI 上传完成后应打开持久化文档').toBeTruthy()
    const stored = await get<Schemas['KnowledgeDocumentOut']>(
      `/knowledge-bases/${kbId}/documents/${documentId}`,
    )
    const original = await page.request.get(
      `/api/v1/knowledge-bases/${kbId}/documents/${stored.id}/original`,
      { headers },
    )
    expect(original.ok()).toBe(true)
    expect(await original.body()).toEqual(readFileSync(join(sourceDirectory, filename)))
    return stored
  }

  try {
    await step(0, async () => {
      expect(origin).toBe('http://127.0.0.1:5219')
      expect(process.env.KG_E2E_TEMP_DIR).toBeTruthy()
      expect(process.env.KG_ACCEPTANCE_SOURCE_DIR).toBeTruthy()
      sourceDirectory = resolve(process.env.KG_ACCEPTANCE_SOURCE_DIR!)
      const files = ['source.sqlite', 'expected.json', 'earth.md', 'mars.md']
      baselineHashes = Object.fromEntries(
        files.map((file) => [file, checksum(join(sourceDirectory, file))]),
      )
      expected = JSON.parse(
        readFileSync(join(sourceDirectory, 'expected.json'), 'utf8'),
      ) as Expected
      expect(expected.oracle_origin).toContain('official NASA')
      expect(expected.counts).toEqual({ entities: 5, relations: 3, quarantined: 0 })
      expect(
        expected.planets.map(({ id, name, order_from_sun }) => ({ id, name, order_from_sun })),
      ).toEqual([
        { id: 'earth', name: 'Earth', order_from_sun: 3 },
        { id: 'mars', name: 'Mars', order_from_sun: 4 },
      ])
      expect(expected.moons.map(({ id, name, planet_id }) => ({ id, name, planet_id }))).toEqual([
        { id: 'moon', name: 'Moon', planet_id: 'earth' },
        { id: 'phobos', name: 'Phobos', planet_id: 'mars' },
        { id: 'deimos', name: 'Deimos', planet_id: 'mars' },
      ])
      expect(expected.relations).toEqual([
        ['moon', 'earth'],
        ['phobos', 'mars'],
        ['deimos', 'mars'],
      ])
      for (const row of [...expected.planets, ...expected.moons])
        expect(new URL(row.source_url).hostname).toBe('science.nasa.gov')
      for (const document of documents)
        expect(readFileSync(join(sourceDirectory, document.filename), 'utf8')).toContain(
          document.excerpt,
        )
      evidence.fixture = { sourceDirectory, hashes: baselineHashes, expected }
    })
    await step(1, async () => {
      await ensureAdmin(page)
      await loginAsAdmin(page)
      await createNamespace(page, prefix, modelNamespace)
    })
    await step(2, async () => {
      evidence.entityTypeIds = [
        await createEntity(page, planet, prefix, true),
        await createEntity(page, moon, prefix, false),
      ]
    })
    await step(3, async () => {
      await createRelation(page, relation, prefix, moon, planet)
    })
    await step(4, async () => {
      await createDomain(page, domain, [planet, moon, relation])
    })
    await step(5, async () => {
      ontologyId = await assembleOntology(
        page,
        ontology,
        `https://example.org/nasa/${stamp}/ontology#`,
        domain,
      )
      evidence.ontologyId = ontologyId
    })
    await step(6, async () => {
      await createSource(page, sourceName, join(sourceDirectory, 'source.sqlite'))
    })
    await step(7, async () => {
      mappingId = await configureMapping(
        page,
        mapping,
        ontology,
        sourceName,
        planet,
        moon,
        relation,
      )
      evidence.mappingId = mappingId
    })
    await step(8, async () => {
      firstTask = await createTask(page, mapping, sourceName, runNamespace)
      evidence.firstTask = firstTask
    })
    await step(9, async () => {
      first = await snapshot(firstTask.runId)
      evidence.first = first
      const sources = (await get<Schemas['DatasourceOut'][]>('/datasources')).filter(
        (source) => source.name === sourceName,
      )
      expect(sources).toHaveLength(1)
      const sourceId = sources[0]!.id
      const common = {
        source_id: sourceId,
        source_name: sourceName,
        source_kind: 'sqlite',
        run_id: firstTask.runId,
        mapping_revision_id: first.run.mapping_revision_id,
        ontology_revision: 1,
        quarantined: false,
      }
      // Independent oracle: five source entity rows plus three FK facts = eight
      // evidence records. No record or predicate is inferred from a trace response.
      const expectedEvidence = [
        ...expected.planets.map((row) => ({
          ...common,
          subject: iri(planet, row.id),
          predicate: '_entity_attrs',
          object: iri(planet, row.id),
          table_name: 'planets',
          row_key: row.id,
          columns: ['name', 'order_from_sun'],
          evidence_type: 'ENTITY',
        })),
        ...expected.moons.map((row) => ({
          ...common,
          subject: iri(moon, row.id),
          predicate: '_entity_attrs',
          object: iri(moon, row.id),
          table_name: 'moons',
          row_key: row.id,
          columns: ['name'],
          evidence_type: 'ENTITY',
        })),
        ...expected.relations.map(([subject, object]) => ({
          ...common,
          subject: iri(moon, subject),
          predicate: relation,
          object: iri(planet, object),
          table_name: 'moons',
          row_key: subject,
          columns: ['planet_id'],
          evidence_type: 'RELATION',
        })),
      ]
      const normalize = (item: Schemas['EvidenceTraceItem']) => ({
        source_id: item.source_id,
        source_name: item.source_name,
        source_kind: item.source_kind,
        run_id: item.run_id,
        mapping_revision_id: item.mapping_revision_id,
        ontology_revision: item.ontology_revision,
        quarantined: item.quarantined,
        subject: item.subject,
        predicate: item.predicate,
        object: item.object,
        table_name: item.table_name,
        row_key: item.row_key,
        columns: [...item.columns].sort(),
        evidence_type: item.evidence_type,
      })
      const sortEvidence = <T extends { subject: string; predicate: string; object: string }>(
        items: T[],
      ) =>
        [...items].sort((a, b) =>
          `${a.subject}\0${a.predicate}\0${a.object}`.localeCompare(
            `${b.subject}\0${b.predicate}\0${b.object}`,
          ),
        )
      const traces: Array<Schemas['EntityTraceOut'] | Schemas['FactTraceOut']> = []
      for (const entity of first.entities) {
        const trace = await get<Schemas['EntityTraceOut']>(
          `/extraction/evidence/trace/entity?iri=${encodeURIComponent(entity.iri)}&graph_revision_id=${first.graph.id}`,
        )
        const expectedForEntity = expectedEvidence.filter(
          (item) => item.subject === entity.iri || item.object === entity.iri,
        )
        expect(sortEvidence(trace.evidences.map(normalize))).toEqual(
          sortEvidence(expectedForEntity),
        )
        expect(trace.evidences.filter((item) => item.evidence_type === 'ENTITY')).toHaveLength(1)
        traces.push(trace)
      }
      for (const fact of first.relations) {
        const query = new URLSearchParams({
          subject: fact.subject,
          predicate: fact.predicate,
          object: fact.object_,
          graph_revision_id: String(first.graph.id),
        })
        const trace = await get<Schemas['FactTraceOut']>(`/extraction/evidence/trace?${query}`)
        const expectedForFact = expectedEvidence.filter(
          (item) =>
            item.evidence_type === 'RELATION' &&
            item.subject === fact.subject &&
            item.predicate === relation &&
            item.object === fact.object_,
        )
        expect(expectedForFact).toHaveLength(1)
        expect(sortEvidence(trace.evidences.map(normalize))).toEqual(expectedForFact)
        traces.push(trace)
      }
      const union = new Map(
        traces.flatMap((trace) => trace.evidences).map((item) => [item.id, item]),
      )
      expect(union.size).toBe(8)
      expect(sortEvidence([...union.values()].map(normalize))).toEqual(
        sortEvidence(expectedEvidence),
      )
      for (const item of union.values()) {
        expect(Object.values(item.resource_revisions ?? {})).toEqual([1, 1, 1, 1, 1, 1])
      }
      const reverseTraces = []
      for (const row of expectedEvidence.filter((item) => item.evidence_type === 'ENTITY')) {
        const params = new URLSearchParams({
          source_id: String(sourceId),
          table: row.table_name,
          row_key: row.row_key,
          graph_revision_id: String(first.graph.id),
        })
        const reverse = await get<Schemas['ReverseTraceOut']>(
          `/extraction/evidence/trace/reverse?${params}`,
        )
        const expectedForRow = expectedEvidence
          .filter((item) => item.table_name === row.table_name && item.row_key === row.row_key)
          .map(({ subject, predicate, object, evidence_type, run_id }) => ({
            subject,
            predicate,
            object,
            evidence_type,
            run_id,
          }))
        expect(
          sortEvidence(
            reverse.facts.map(({ subject, predicate, object, evidence_type, run_id }) => ({
              subject,
              predicate,
              object,
              evidence_type,
              run_id,
            })),
          ),
        ).toEqual(sortEvidence(expectedForRow))
        expect(reverse).toMatchObject({
          graph_revision_id: first.graph.id,
          source_id: sourceId,
          source_name: sourceName,
          table_name: row.table_name,
          row_key: row.row_key,
        })
        reverseTraces.push(reverse)
      }
      evidence.expectedEvidence = expectedEvidence
      evidence.reverseTraces = reverseTraces
      evidence.traces = traces
    })
    await step(10, async () => {
      const secondTask = await createTask(page, mapping, sourceName, runNamespace)
      repeated = await snapshot(secondTask.runId)
      expect(secondTask.runId).not.toBe(firstTask.runId)
      expect(repeated.run.fingerprint).toBe(first.run.fingerprint)
      expect(repeated.entities.map((entity) => entity.iri).sort()).toEqual(
        first.entities.map((entity) => entity.iri).sort(),
      )
      const facts = (value: Snapshot) =>
        value.relations
          .map((fact) =>
            JSON.stringify([fact.subject, fact.predicate, fact.object_, fact.props ?? {}]),
          )
          .sort()
      expect(facts(repeated)).toEqual(facts(first))
      expect(repeated.quarantine).toEqual(first.quarantine)
      evidence.secondTask = secondTask
      evidence.repeated = repeated
    })
    await step(11, async () => {
      await page.goto(`/graph?graph=${repeated.graph.id}`)
      await expect(page.locator('svg .node[data-iri]')).toHaveCount(5)
      for (const entity of repeated.entities) {
        // Stable data-iri is the rendered node identity, not a Vue/store mutation.
        const rendered = page.locator('svg .node').and(page.locator(`[data-iri="${entity.iri}"]`))
        await expect(rendered).toHaveCount(1)
        await rendered.focus()
        await rendered.press('Enter')
        await expect(page.locator('.object-iri')).toContainText(entity.iri)
        await expect(page.locator('.graph-inspector')).toContainText(String(entity.attrs.Name))
      }
      await page.getByRole('button', { name: '事实表', exact: true }).click()
      const factsPanel = overlay(page)
      await expect(factsPanel.locator('tbody tr')).toHaveCount(3)
      const moonFact = factsPanel.locator('tbody tr').filter({ hasText: iri(moon, 'moon') })
      await expect(moonFact).toContainText(iri(planet, 'earth'))
      await moonFact.getByRole('link', { name: '追溯证据', exact: true }).click()
      await expect(page).toHaveURL(/\/graph\/evidence\?/)
      const row = page
        .locator('tbody tr')
        .filter({ has: page.getByRole('cell', { name: 'moons', exact: true }) })
        .first()
      await expect(row).toContainText(sourceName)
      await expect(row).toContainText('planet_id')
      await expect(row.getByRole('cell', { name: 'moon', exact: true })).toBeVisible()
      await expect(
        row.getByRole('cell', { name: String(repeated.run.id), exact: true }),
      ).toBeVisible()
      await row.click()
      await expect(page.locator('.chain-card')).toContainText(`#${repeated.run.id}`)
      await expect(page.locator('.chain-card')).toContainText('planet_id')
    })
    await step(12, async () => {
      await page.goto('/knowledge-bases')
      await page.getByRole('button', { name: '创建知识库', exact: true }).click()
      await page
        .getByRole('textbox', { name: /^知识库名称(?:\s*此项必填)?$/ })
        .fill(`NASA 官方资料 ${stamp}`)
      await page
        .getByLabel('描述', { exact: true })
        .fill('NASA Earth/Mars 官方原文摘录与结构化事实人工关联。')
      await documentPanel(page).getByRole('button', { name: '保存', exact: true }).click()
      await expect(page).toHaveURL((url) => /^\/knowledge-bases\/\d+$/.test(url.pathname))
      kbId = Number(new URL(page.url()).pathname.split('/').pop())
      for (const document of documents) {
        uploaded[document.filename] = await upload(document.filename)
        await closeDocument(page)
      }
      const stored = await get<Schemas['KnowledgeDocumentPage']>(
        `/knowledge-bases/${kbId}/documents?page=1&page_size=100`,
      )
      expect(stored.total).toBe(2)
      expect(stored.items.map((document) => document.name).sort()).toEqual(['earth.md', 'mars.md'])
      expect(
        stored.items.every((document) => document.searchable && document.active_generation != null),
      ).toBe(true)
      const capabilities = await get<Schemas['KnowledgeCapabilities']>(
        '/knowledge-bases/capabilities',
      )
      expect(capabilities.chat_configured).toBe(false)
      expect(capabilities.embedding_configured).toBe(false)
      evidence.knowledge = { kbId, uploaded, capabilities }
    })
    await step(13, async () => {
      for (const document of documents) {
        await searchDocument(document.filename, document.query, document.excerpt)
        const panel = documentPanel(page)
        await panel.getByRole('button', { name: '添加人工关联', exact: true }).click()
        await pick(page, field(page, panel, '选择图谱版本'), `图谱版本 ${repeated.graph.id}`)
        await pick(
          page,
          field(page, panel, '选择已有实体'),
          `${document.subject} · ${iri(moon, document.subject)}`,
        )
        await pick(
          page,
          field(page, panel, '关联直接事实'),
          `${relation} → ${iri(planet, document.object)}`,
        )
        await panel.getByRole('button', { name: '保存人工关联', exact: true }).click()
        await expect(panel.getByRole('link', { name: /事实 #/ })).toHaveCount(1)
        await page.reload()
        await expect(documentPanel(page).getByRole('link', { name: /事实 #/ })).toHaveCount(1)
        await expect(documentPanel(page)).toContainText('人工关联文档引用')
        const persisted = await get<Schemas['KnowledgeEvidenceOut']>(
          `/knowledge-bases/${kbId}/evidence/${searchEvidence[document.filename]!.chunk}`,
        )
        expect(persisted.hit.text, '关联段落须直接支持该卫星与行星关系').toContain(document.excerpt)
        expect(persisted.hit.graph_links).toHaveLength(1)
        expect(persisted.hit.graph_links![0]).toMatchObject({
          graph_revision_id: repeated.graph.id,
          entity_iri: iri(moon, document.subject),
          fact_id: repeated.relations.find((fact) => fact.subject === iri(moon, document.subject))!
            .id,
        })
        await closeDocument(page)
      }
      evidence.documentEvidence = searchEvidence
    })
    await step(14, async () => {
      await page.goto(`/knowledge-bases/${kbId}`)
      const duplicate = await upload('earth.md')
      expect(duplicate.id).toBe(uploaded['earth.md']!.id)
      expect(duplicate.generation).toBe(uploaded['earth.md']!.generation)
      await closeDocument(page)
      await expect(
        page.getByText('检测到相同内容，已打开现有文档，未重复创建。', { exact: true }),
      ).toBeVisible()
      expect(
        (
          await get<Schemas['KnowledgeDocumentPage']>(
            `/knowledge-bases/${kbId}/documents?page=1&page_size=100`,
          )
        ).total,
      ).toBe(2)
      await page.goto(`/knowledge-bases/${kbId}?doc=${uploaded['earth.md']!.id}`)
      await documentPanel(page).getByRole('button', { name: '归档', exact: true }).click()
      await confirm(page)
      await expect(
        documentPanel(page).getByRole('button', { name: '恢复', exact: true }),
      ).toBeVisible()
      expect(
        (
          await get<Schemas['KnowledgeDocumentOut']>(
            `/knowledge-bases/${kbId}/documents/${uploaded['earth.md']!.id}`,
          )
        ).archived,
      ).toBe(true)
      await closeDocument(page)
      await page.goto(`/knowledge-bases/${kbId}/search?q=third&mode=KEYWORD`)
      await expect(
        page.getByText('没有符合本次查询与阈值的证据。请调整关键词、检索模式或阈值。'),
      ).toBeVisible()
      await expect(page.getByTestId('kb-search-hit')).toHaveCount(0)
      await page.goto(searchEvidence['earth.md']!.url)
      await expect(documentPanel(page)).toContainText(
        '这是已归档文档或知识库中的保留证据，不参与当前检索。',
      )
      await page.goto(`/knowledge-bases/${kbId}?doc=${uploaded['earth.md']!.id}`)
      await documentPanel(page).getByRole('button', { name: '恢复', exact: true }).click()
      await confirm(page)
      await expect(
        documentPanel(page).getByRole('button', { name: '归档', exact: true }),
      ).toBeVisible()
      await closeDocument(page)
      await searchDocument('earth.md', documents[0].query, documents[0].excerpt)
      await expect(documentPanel(page).getByRole('link', { name: /事实 #/ })).toHaveCount(1)
      await closeDocument(page)
    })
    await step(15, async () => {
      await page.goto(`/knowledge-bases/${kbId}`)
      await page.getByRole('button', { name: '归档', exact: true }).click()
      await confirm(page)
      await expect(page.getByText('已归档，可随时恢复。', { exact: true })).toBeVisible()
      expect((await get<Schemas['KnowledgeBaseOut']>(`/knowledge-bases/${kbId}`)).archived).toBe(
        true,
      )
      await page.goto(searchEvidence['mars.md']!.url)
      await expect(documentPanel(page)).toContainText(
        '这是已归档文档或知识库中的保留证据，不参与当前检索。',
      )
      await expect(documentPanel(page).getByTestId('kb-evidence-highlight')).toContainText(
        documents[1].excerpt,
      )
      await page.goto(`/knowledge-bases/${kbId}`)
      await page.getByRole('button', { name: '恢复', exact: true }).click()
      await confirm(page)
      await expect(page.getByText('已恢复。', { exact: true })).toBeVisible()
      for (const document of documents) {
        await searchDocument(document.filename, document.query, document.excerpt)
        await expect(documentPanel(page).getByRole('link', { name: /事实 #/ })).toHaveCount(1)
        await closeDocument(page)
      }
      const restored = await get<Schemas['KnowledgeBaseOut']>(`/knowledge-bases/${kbId}`)
      expect(restored.archived).toBe(false)
      expect(restored.document_count).toBe(2)
      expect(
        Object.fromEntries(
          Object.keys(baselineHashes).map((file) => [file, checksum(join(sourceDirectory, file))]),
        ),
        '验收必须保留资料与独立预期',
      ).toEqual(baselineHashes)
      expect(errors, 'UI 主线未捕获错误').toEqual([])
    })
    const versionB: Record<string, unknown> = {
      scope: 'Version correction; injected empty/bad rows are synthetic boundary fixtures only',
    }
    evidence.versionB = versionB
    let oldResource: Schemas['OntologyHistoryResourceOut']
    let oldMapping: Schemas['MappingRevisionOut']
    let planetId = 0
    let upgradedMappingId = 0
    let upgraded: Snapshot
    const upgradedMapping = `${mapping}B`
    await step(17, async () => {
      planetId = await openEntity(page, planet)
      const frozenPath = `/ontologies/${ontologyId}/revisions/1/resources/${planetId}`
      oldResource = await get<Schemas['OntologyHistoryResourceOut']>(frozenPath)
      oldMapping = await get<Schemas['MappingRevisionOut']>(`/mappings/${mappingId}/published`)
      expect(oldResource.revision).toBe(1)
      expect(oldMapping.onto_version).toBe(1)
      expect(JSON.stringify(oldResource.snapshot)).not.toContain('SourceUrl')
      await page.getByRole('button', { name: '修订下一版', exact: true }).click()
      await page.getByRole('button', { name: '确认', exact: true }).last().click()
      await addProperty(page, 'SourceUrl', '字符串')
      await page.getByRole('button', { name: '发布', exact: true }).first().click()
      await expect(page.getByRole('button', { name: '修订下一版', exact: true })).toBeVisible()
      expect(await get<Schemas['OntologyHistoryResourceOut']>(frozenPath)).toEqual(oldResource)
      expect(await get<Schemas['MappingRevisionOut']>(`/mappings/${mappingId}/published`)).toEqual(
        oldMapping,
      )
      const historical = await get<Schemas['EntityIdentityOut'][]>(
        `/extraction/graph/${repeated.graph.id}/entities?page=1&page_size=100`,
      )
      expect(historical).toEqual(repeated.entities)
      expect(historical.every((entity) => !('SourceUrl' in entity.attrs))).toBe(true)
      versionB.oldResource = oldResource
      versionB.oldMapping = oldMapping
    })
    await step(18, async () => {
      await page.goto(`/ontology/designer?ontology=${ontologyId}`)
      const node = page
        .getByRole('button', { name: planet, exact: true })
        .and(page.locator('.node'))
      await node.press('Enter')
      await page.getByRole('button', { name: '移出画布', exact: true }).click()
      await expect(page.locator('.node')).toHaveCount(1)
      await page.locator('.pool-item.addable').filter({ hasText: planet }).click()
      await expect(page.locator('.node')).toHaveCount(2)
      const publication = page.waitForResponse(
        (response) =>
          response.request().method() === 'POST' &&
          response.url().endsWith(`/ontologies/${ontologyId}/publish`),
      )
      await page.getByRole('button', { name: '发布', exact: true }).first().click()
      expect((await data<{ revision: number }>(await publication)).revision).toBe(2)
      await expect(page.locator('.designer > .studio-identity .status-tag')).toContainText('已发布')
      expect(
        (await get<Schemas['OntologyOut']>(`/ontologies/${ontologyId}`)).current_revision,
      ).toBe(2)
      expect(
        await get<Schemas['OntologyHistoryResourceOut']>(
          `/ontologies/${ontologyId}/revisions/1/resources/${planetId}`,
        ),
      ).toEqual(oldResource)
      const nextResource = await get<Schemas['OntologyHistoryResourceOut']>(
        `/ontologies/${ontologyId}/revisions/2/resources/${planetId}`,
      )
      expect(nextResource.revision).toBe(2)
      expect(JSON.stringify(nextResource.snapshot)).toContain('SourceUrl')
      await page.goto(`/extraction?mapping=${mappingId}`)
      await page.getByRole('button', { name: '复制为新草稿', exact: true }).click()
      await field(page, page.locator('.step-content'), '映射名称')
        .locator('input')
        .fill(upgradedMapping)
      const next = page
        .locator('.wizard-footer')
        .getByRole('button', { name: '下一步', exact: true })
      await next.click()
      await pick(page, page.locator('.datasource-form'), `${sourceName} · sqlite`)
      await next.click()
      const editor = page.getByTestId('entity-mapping').filter({ hasText: planet })
      const sourceRow = editor
        .locator('tbody tr')
        .filter({ has: page.locator('span.mono').filter({ hasText: /^SourceUrl$/ }) })
      await pick(page, sourceRow.getByTestId('field-source'), 'source_url · TEXT')
      await pick(page, field(page, sourceRow, '空值策略 SourceUrl'), '必填')
      await page
        .locator('.wizard-footer')
        .getByRole('button', { name: '保存并预览', exact: true })
        .click()
      await expect(page.getByText('当前样例没有发现字段错误。', { exact: true })).toBeVisible()
      await next.click()
      await page.getByRole('button', { name: '发布映射', exact: true }).click()
      await expect(page.getByText(/映射 rev\./)).toBeVisible()
      upgradedMappingId = Number(new URL(page.url()).searchParams.get('mapping'))
      expect(upgradedMappingId).not.toBe(mappingId)
      expect(
        (await get<Schemas['MappingRevisionOut']>(`/mappings/${upgradedMappingId}/published`))
          .onto_version,
      ).toBe(2)
      versionB.upgradedMappingId = upgradedMappingId
      versionB.upgradedResource = nextResource
    })
    await step(19, async () => {
      const task = await createTask(page, upgradedMapping, sourceName, runNamespace)
      upgraded = await snapshot(task.runId, true)
      expect(upgraded.entities.map((entity) => entity.iri).sort()).toEqual(
        repeated.entities.map((entity) => entity.iri).sort(),
      )
      const diff = await get<Schemas['GraphDiffOut']>(
        `/extraction/graph/${repeated.graph.id}/diff/${upgraded.graph.id}`,
      )
      expect(diff).toMatchObject({
        entity_added_count: 0,
        entity_removed_count: 0,
        entity_modified_count: 2,
        triple_added_count: 0,
        triple_removed_count: 0,
        truncated: false,
      })
      versionB.upgraded = upgraded
      versionB.diff = diff
    })
    await step(20, async () => {
      const injected = []
      for (const [kind, sql] of [
        ['empty', 'DELETE FROM moons; DELETE FROM planets;'],
        ['bad', 'UPDATE planets SET id=NULL; UPDATE moons SET id=NULL;'],
      ] as const) {
        const path = info.outputPath(`synthetic-${kind}.sqlite`)
        copyFileSync(join(sourceDirectory, 'source.sqlite'), path)
        execFileSync(
          resolve('server/.venv/bin/python'),
          [
            '-c',
            'import sqlite3,sys; c=sqlite3.connect(sys.argv[1]); c.executescript(sys.argv[2]); c.commit(); c.close()',
            path,
            sql,
          ],
          { stdio: 'pipe', timeout: 10_000 },
        )
        const name = `SYNTHETIC ${kind} ${stamp}`
        await createSource(page, name, path)
        const sources = await get<Array<{ id: number; name: string }>>(
          `/datasources?q=${encodeURIComponent(name)}&page_size=100`,
        )
        const source = sources.find((item) => item.name === name)
        expect(source, '新建源必须完成目录采集才能调度运行').toBeTruthy()
        await page.goto(`/datasources/catalog?datasourceId=${source!.id}`)
        await page.getByRole('button', { name: '采集结构', exact: true }).first().click()
        for (const table of ['planets', 'moons'])
          await expect(page.locator('.table-name').filter({ hasText: table }).first()).toBeVisible()
        const task = await createTask(page, upgradedMapping, name, runNamespace, 'FAILED')
        const run = await get<Schemas['ExtractionRunOut']>(`/extraction/runs/${task.runId}`)
        expect(run.status).toBe('FAILED')
        expect(run.counts).toMatchObject({ entity_count: 0, triple_count: 0 })
        expect((await get<Schemas['GraphRevisionOut']>('/extraction/graph/current')).id).toBe(
          upgraded.graph.id,
        )
        injected.push({ label: 'SYNTHETIC', kind, path, task, run })
      }
      versionB.boundaryInjections = injected
    })
    await step(21, async () => {
      const renderedVersions = []
      for (const target of [first, upgraded, repeated]) {
        await page.goto('/graph')
        await page.getByRole('button', { name: '历史图谱版本', exact: true }).click()
        const historyRow = overlay(page)
          .locator('li')
          .filter({ hasText: `图谱 #${target.graph.id} · 运行 #${target.run.id}` })
        await historyRow.getByRole('button', { name: '设为当前', exact: true }).click()
        await page.getByRole('button', { name: '确认', exact: true }).last().click()
        expect((await get<Schemas['GraphRevisionOut']>('/extraction/graph/current')).id).toBe(
          target.graph.id,
        )
        await expect(page.locator('svg .node[data-iri]')).toHaveCount(5)
        const hasSourceUrl = target.graph.id === upgraded.graph.id
        for (const row of expected.planets) {
          const rendered = page
            .locator('svg .node')
            .and(page.locator(`[data-iri="${iri(planet, row.id)}"]`))
          await rendered.focus()
          await rendered.press('Enter')
          const attributes = page.locator('.graph-inspector .attribute-list')
          await expect(page.locator('.object-iri')).toHaveText(iri(planet, row.id))
          await expect(attributes.locator('dt')).toHaveText(
            hasSourceUrl ? ['Name', 'Order', 'SourceUrl'] : ['Name', 'Order'],
          )
          await expect(attributes.locator('dd')).toHaveText(
            hasSourceUrl
              ? [row.name, String(row.order_from_sun), row.source_url]
              : [row.name, String(row.order_from_sun)],
          )
        }
        const attributeScreenshot = info.outputPath(
          `history-graph-${target.graph.id}-attributes.png`,
        )
        await page.screenshot({ path: attributeScreenshot, fullPage: true })
        renderedVersions.push({
          graphId: target.graph.id,
          runId: target.run.id,
          hasSourceUrl,
          attributeScreenshot,
        })
        await page.getByRole('button', { name: '事实表', exact: true }).click()
        const row = overlay(page)
          .locator('tbody tr')
          .filter({ hasText: iri(moon, 'moon') })
        await row.getByRole('link', { name: '追溯证据', exact: true }).click()
        const sourceRow = page
          .locator('tbody tr')
          .filter({ has: page.getByRole('cell', { name: 'moons', exact: true }) })
          .first()
        await expect(
          sourceRow.getByRole('cell', { name: String(target.run.id), exact: true }),
        ).toBeVisible()
        await expect(sourceRow.getByRole('cell', { name: 'moon', exact: true })).toBeVisible()
        await expect(sourceRow).toContainText('planet_id')
        await expect(sourceRow).toContainText(sourceName)
      }
      expect(errors, 'A/C/B UI 主线未捕获错误').toEqual([])
      versionB.renderedVersions = renderedVersions
      versionB.finalCurrentGraphId = repeated.graph.id
    })
  } finally {
    const firstResult = evidence.first as Snapshot | undefined
    const repeatedResult = evidence.repeated as Snapshot | undefined
    evidence.identifiers = {
      ontologyId,
      mappingId,
      firstRunId: firstResult?.run.id ?? null,
      firstGraphId: firstResult?.graph.id ?? null,
      repeatedRunId: repeatedResult?.run.id ?? null,
      graphId: repeatedResult?.graph.id ?? firstResult?.graph.id ?? null,
      kbId: kbId || null,
    }
    evidence.pageErrors = errors
    if (sourceDirectory && Object.keys(baselineHashes).length) {
      evidence.finalFixtureHashes = Object.fromEntries(
        Object.keys(baselineHashes).map((file) => [file, checksum(join(sourceDirectory, file))]),
      )
      evidence.fixtureUnchanged =
        JSON.stringify(evidence.finalFixtureHashes) === JSON.stringify(baselineHashes)
    }
    const path = info.outputPath('acceptance-evidence.json')
    writeFileSync(path, JSON.stringify(evidence, null, 2))
    writeFileSync(
      info.outputPath('environment.json'),
      JSON.stringify(
        {
          project: 'K',
          baseURL: origin,
          apiPort: 8143,
          sourceDirectory,
          metadataDirectory: process.env.KG_E2E_TEMP_DIR,
          metadataDatabase: process.env.KG_E2E_TEMP_DIR
            ? join(process.env.KG_E2E_TEMP_DIR, 'metadata.sqlite')
            : null,
          modelConfiguration: 'NOT_CONFIGURED',
        },
        null,
        2,
      ),
    )
    await info.attach('structured-ui-document-acceptance', {
      path,
      contentType: 'application/json',
    })
  }
})
