import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync, realpathSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join, resolve, sep } from 'node:path'

import type { Browser, Locator, Page, Response } from '@playwright/test'

import type {
  KnowledgeBase,
  KnowledgeCapabilities,
  KnowledgeDocument,
  KnowledgeEvidence,
  KnowledgeHit,
} from '../../web/src/api/knowledge'
import {
  expect,
  getData,
  loginThroughUI,
  responseData,
  settleApi,
  uniqueName,
  waitForApi,
} from '../ui-redesign-fixtures'
import type { Role } from '../ui-redesign-fixtures'
import { test as graphTest } from './graph-coverage-support'

export const PRODUCT_SNAPSHOT = resolve(import.meta.dirname, '../..')
export const PRODUCT_REVISION = '1f91d90e46a7d36f892184d8bce4d8c1a8241ee5'
export type EvidenceLog = Parameters<typeof settleApi>[1]
export type Credentials = { account: string; password: string }
export type Material = { name: string; mimeType: string; buffer: Buffer; marker: string }
export type DocumentCase = { base: KnowledgeBase; doc: KnowledgeDocument; material: Material }

// Synthetic inputs are generated separately from the backend's parsed output.
// BOM, CRLF, decomposed Unicode and HTML make byte/normalization/XSS checks meaningful.
export function material(format: 'txt' | 'md' | 'csv', token = uniqueName('SYNTHETIC')): Material {
  const text =
    format === 'csv'
      ? `code,description\r\n${token},"Synthetic cafe\u0301 😀 <script>window.__syntheticDocumentExecuted=true</script>"\r\n`
      : `${format === 'md' ? '# Synthetic source\r\n\r\n' : ''}${token} Synthetic cafe\u0301 😀 <script>window.__syntheticDocumentExecuted=true</script>\r\n`
  return {
    name: `synthetic-${token}.${format}`,
    mimeType: { txt: 'text/plain', md: 'text/markdown', csv: 'text/csv' }[format],
    buffer: Buffer.from('\ufeff' + text, 'utf8'),
    marker: token,
  }
}

export function panel(page: Page): Locator {
  return page
    .locator('.kb-document-inspector')
    .or(page.getByRole('dialog').and(page.locator('.ui-sheet')))
    .last()
}

export function editor(page: Page): Locator {
  return page.getByRole('dialog').and(page.locator('.ui-sheet')).last()
}

/** Lazy guard: --list never reads a database or launches a service. */
export function assertOwnedSnapshot(): void {
  expect(realpathSync(process.cwd()), 'Only the owned acceptance checkout may execute').toBe(
    realpathSync(PRODUCT_SNAPSHOT),
  )
  const manifest = JSON.parse(
    readFileSync(join(PRODUCT_SNAPSHOT, '.knowledge-acceptance-owned'), 'utf8'),
  ) as {
    revision: string
    product_file_sha256: Record<string, string>
  }
  expect(manifest.revision).toBe(PRODUCT_REVISION)
  for (const path of [
    'web/src/views/knowledge/KnowledgeBaseListPage.vue',
    'web/src/views/knowledge/KnowledgeBaseDetailPage.vue',
    'web/src/views/knowledge/KnowledgeSearchPage.vue',
    'web/src/views/knowledge/components/BaseEditor.vue',
    'web/src/views/knowledge/components/DocumentDrawer.vue',
    'web/src/views/knowledge/components/EvidenceDrawer.vue',
    'web/src/views/knowledge/components/GraphLinkForm.vue',
    'server/app/domain/knowledge_service.py',
    'server/app/api/knowledge_runtime.py',
    'server/app/api/v1/knowledge_retrieval.py',
  ]) {
    expect(manifest.product_file_sha256[path], path).toBeTruthy()
    expect(
      createHash('sha256')
        .update(readFileSync(join(PRODUCT_SNAPSHOT, path)))
        .digest('hex'),
      path,
    ).toBe(manifest.product_file_sha256[path])
  }
}

function isolatedDatabase(): string {
  assertOwnedSnapshot()
  const value = process.env.KG_E2E_TEMP_DIR
  expect(value, 'Only the fixture temporary database is permitted').toBeTruthy()
  const directory = realpathSync(value!)
  expect(directory.startsWith(realpathSync(tmpdir()) + sep)).toBe(true)
  expect(basename(directory)).toMatch(/^knowledge-e2e-/)
  return realpathSync(join(directory, 'metadata.sqlite'))
}

export const test = graphTest.extend<{ documentGuard: void }>({
  documentGuard: [
    async ({ context, identity }, use, info) => {
      assertOwnedSnapshot()
      expect(info.project.use.baseURL).toBe('http://127.0.0.1:5199')
      const capabilities = await getData<KnowledgeCapabilities>(
        identity.api,
        '/knowledge-bases/capabilities',
      )
      expect(
        capabilities,
        'This suite is the real no-model boundary, never a model-quality suite',
      ).toMatchObject({ chat_configured: false, embedding_configured: false })
      const external: string[] = []
      await context.route('**/*', async (route) => {
        const url = new URL(route.request().url())
        if (
          !['http:', 'https:'].includes(url.protocol) ||
          ['http://127.0.0.1:5199', 'http://127.0.0.1:8123'].includes(url.origin)
        )
          return route.continue()
        external.push(url.origin)
        await route.abort('blockedbyclient')
      })
      info.annotations.push({
        type: 'boundary',
        description:
          'Synthetic only; real isolated API; no external model or source transmission; runtime NOT_RUN until executed.',
      })
      await use()
      expect(
        external,
        'No Synthetic text or existing source may leave the isolated services',
      ).toEqual([])
    },
    { auto: true },
  ],
})

/** Actor setup is UI login; API is used only to read the established identity. */
export async function withActor<T>(
  browser: Browser,
  credentials: Credentials,
  role: Role,
  work: (page: Page) => Promise<T>,
): Promise<T> {
  const context = await browser.newContext({
    baseURL: 'http://127.0.0.1:5199',
    viewport: { width: 1440, height: 960 },
  })
  try {
    await context.route('**/*', async (route) => {
      const url = new URL(route.request().url())
      expect(
        ['http://127.0.0.1:5199', 'http://127.0.0.1:8123'].includes(url.origin),
        'Actor context is local only',
      ).toBe(true)
      await route.continue()
    })
    const page = await context.newPage()
    const me = waitForApi(page, { path: '/auth/me' })
    await loginThroughUI(page, credentials)
    expect(await responseData<{ role: Role }>(await me)).toMatchObject({ role })
    return await work(page)
  } finally {
    await context.close()
  }
}

export async function createBase(
  page: Page,
  name = uniqueName('Synthetic document base '),
  description = 'Synthetic local acceptance material',
): Promise<KnowledgeBase> {
  await page.goto('/knowledge-bases')
  await page.getByRole('button', { name: '创建知识库', exact: true }).click()
  await editor(page)
    .getByLabel(/^知识库名称/)
    .fill(name)
  await editor(page).getByLabel('描述', { exact: true }).fill(description)
  const result = waitForApi(page, { path: '/knowledge-bases', method: 'POST' })
  await editor(page).getByRole('button', { name: '保存', exact: true }).click()
  const base = await responseData<KnowledgeBase>(await result)
  expect(base).toMatchObject({ name, description, archived: false })
  await expect(page).toHaveURL(new RegExp(`/knowledge-bases/${base.id}(?:\\?|$)`))
  await expect(page.getByRole('heading', { level: 1 })).toContainText(name)
  await expect(editor(page)).not.toBeVisible()
  return base
}

export async function upload(
  page: Page,
  base: KnowledgeBase,
  input: Material,
  status: 'SUCCESS' | 'PARTIAL' | 'FAILED' = 'SUCCESS',
): Promise<KnowledgeDocument> {
  await page.goto(`/knowledge-bases/${base.id}`)
  await page.getByLabel(/^上传文档/).setInputFiles(input)
  const accepted = waitForApi(page, {
    path: `/knowledge-bases/${base.id}/documents`,
    method: 'POST',
  })
  await page.getByRole('button', { name: '上传文档', exact: true }).click()
  const document = await responseData<KnowledgeDocument>(await accepted)
  expect(document.name).toBe(input.name)
  await expect.poll(() => new URL(page.url()).searchParams.get('doc')).toBe(document.id)
  const labels = { SUCCESS: '成功', PARTIAL: '部分完成', FAILED: '失败' }
  await expect(panel(page).getByTestId('kb-latest-task')).toContainText(labels[status], {
    timeout: 30_000,
  })
  await expect(panel(page).getByTestId('kb-document-status')).toContainText(
    status === 'FAILED' ? '不可检索' : '可关键词检索',
  )
  return document
}

/** Every test prepares its own KB/doc through UI, including VIEWER read scenarios. */
export async function prepareCase(
  page: Page,
  browser: Browser,
  credentials: Record<Role, Credentials>,
  role: Role,
  format: 'txt' | 'md' | 'csv' = 'md',
  supplied?: Material,
): Promise<DocumentCase> {
  const input = supplied ?? material(format)
  const prepare = async (writer: Page) => {
    const base = await createBase(writer)
    const doc = await upload(writer, base, input)
    return { base, doc, material: input }
  }
  const result =
    role === 'VIEWER'
      ? await withActor(browser, credentials.ADMIN, 'ADMIN', prepare)
      : await prepare(page)
  await page.goto(`/knowledge-bases/${result.base.id}?doc=${result.doc.id}`)
  await expect(panel(page).getByTestId('kb-document-status')).toContainText('可关键词检索')
  return result
}

export async function closePanel(page: Page): Promise<void> {
  await panel(page).getByRole('button', { name: '关闭', exact: true }).click()
  await expect(panel(page)).not.toBeVisible()
}

export async function downloadOriginal(page: Page, scope: Locator, input: Material): Promise<void> {
  const downloading = page.waitForEvent('download')
  await scope.getByRole('button', { name: '下载原始文件', exact: true }).click()
  const download = await downloading
  expect(download.suggestedFilename()).toBe(input.name)
  const stream = await download.createReadStream()
  expect(stream).toBeTruthy()
  const chunks: Buffer[] = []
  for await (const chunk of stream!) chunks.push(Buffer.from(chunk))
  expect(
    Buffer.concat(chunks),
    'Downloaded bytes must equal uploaded bytes, not a rebuilt normalized excerpt',
  ).toEqual(input.buffer)
}

export async function choose(
  page: Page,
  label: string,
  option: string,
  scope?: Locator,
): Promise<void> {
  const input = (scope ?? page.locator('body')).getByRole('combobox', { name: label, exact: true })
  await input.click()
  await page.getByRole('option', { name: option, exact: true }).click()
  await expect(input).toHaveValue(option)
}

export async function confirmAction(
  page: Page,
  scope: Locator,
  action: '归档' | '恢复',
  confirm = true,
): Promise<void> {
  await scope.getByRole('button', { name: action, exact: true }).click()
  const popover = page.getByRole('alertdialog').and(page.locator('.ui-confirm'))
  await expect(popover).toBeVisible()
  await popover.getByRole('button', { name: confirm ? '确定' : '取消', exact: true }).click()
  await expect(popover).not.toBeVisible()
}

export async function search(
  page: Page,
  base: KnowledgeBase,
  q: string,
  query: Record<string, string> = {},
): Promise<KnowledgeHit[]> {
  await page.goto(
    `/knowledge-bases/${base.id}/search?` +
      new URLSearchParams({
        mode: 'KEYWORD',
        kind: 'search',
        min_similarity: '0',
        page_size: '10',
        ...query,
      }),
  )
  await page.getByRole('searchbox', { name: '输入关键词或问题' }).fill(q)
  const result = waitForApi(page, { path: `/knowledge-bases/${base.id}/search`, method: 'POST' })
  await page.getByRole('button', { name: '开始检索', exact: true }).click()
  const data = await responseData<{ items: KnowledgeHit[] }>(await result)
  return data.items
}

export async function openEvidence(page: Page, hit: KnowledgeHit): Promise<KnowledgeEvidence> {
  const item = page.getByTestId('kb-search-hit').filter({ hasText: hit.text }).first()
  const result = waitForApi(page, {
    path: `/knowledge-bases/${hit.kb_id}/evidence/${hit.chunk_id}`,
  })
  await item.getByRole('button', { name: '查看证据', exact: true }).click()
  const source = await responseData<KnowledgeEvidence>(await result)
  expect(source.hit).toMatchObject({
    chunk_id: hit.chunk_id,
    document_id: hit.document_id,
    generation: hit.generation,
  })
  expect(await panel(page).getByTestId('kb-evidence-highlight').textContent()).toBe(hit.text)
  return source
}

/** Failure-only DB injection. No source/index/task success rows are manufactured. */
export function injectIndexFailure(doc: string): () => void {
  const database = isolatedDatabase()
  expect(doc).toMatch(/^[a-f0-9]{32}$/)
  const trigger = 'synthetic_document_failure_' + doc
  const run = (remove: boolean) =>
    execFileSync(
      join(PRODUCT_SNAPSHOT, 'server/.venv/bin/python'),
      [
        '-c',
        `import sqlite3,sys
db,doc,trigger,remove=sys.argv[1:]
with sqlite3.connect(db,timeout=10) as c:
 row=c.execute('SELECT name FROM knowledge_document WHERE id=?',(doc,)).fetchone()
 assert row and row[0].startswith('synthetic-'), 'Synthetic-owned document required'
 if remove=='yes': c.execute('DROP TRIGGER IF EXISTS '+trigger)
 else: c.execute("CREATE TRIGGER "+trigger+" BEFORE INSERT ON knowledge_index WHEN NEW.document_id='"+doc+"' BEGIN SELECT RAISE(ABORT,'Synthetic acceptance index failure'); END")
`,
        database,
        doc,
        trigger,
        remove ? 'yes' : 'no',
      ],
      { timeout: 15_000, stdio: 'pipe' },
    )
  run(false)
  return () => run(true)
}

/** Delay the real response after the actual mutation; never invent a successful body. */
export async function holdRealResponse(
  page: Page,
  path: string,
  log: EvidenceLog,
): Promise<{
  release: () => void
  ready: Promise<void>
  done: Promise<void>
  remove: () => Promise<void>
}> {
  let release = () => {}
  let ready = () => {}
  let done = () => {}
  const gate = new Promise<void>((resolveGate) => {
    release = resolveGate
  })
  const fetched = new Promise<void>((resolveReady) => {
    ready = resolveReady
  })
  const completed = new Promise<void>((resolveDone) => {
    done = resolveDone
  })
  const matcher = (url: URL) => url.pathname === '/api/v1' + path
  const injection = { path, method: 'POST', kind: 'delay' as const, hits: 0 }
  log.injections.push(injection)
  await page.route(matcher, async (route) => {
    if (route.request().method() !== 'POST') return route.fallback()
    injection.hits++
    try {
      const response = await route.fetch()
      expect(response.ok()).toBe(true)
      ready()
      await gate
      // The old browser request may be aborted by the context change.
      await route.fulfill({ response }).catch((error: unknown) => {
        expect(String(error)).toMatch(
          /closed|disposed|canceled|cancelled|aborted|Invalid InterceptionId/i,
        )
      })
    } finally {
      done()
    }
  })
  return {
    release,
    ready: fetched,
    done: completed,
    remove: async () => {
      release()
      await completed
      await page.unroute(matcher)
    },
  }
}

export async function assertLocation(page: Page, path: string): Promise<void> {
  const expected = new URL(path, 'http://127.0.0.1:5199')
  await expect.poll(() => new URL(page.url()).pathname).toBe(expected.pathname)
  for (const [key, value] of expected.searchParams)
    await expect.poll(() => new URL(page.url()).searchParams.get(key), { message: key }).toBe(value)
}

export async function expectFailure(
  response: Response,
  code: string,
  log: EvidenceLog,
): Promise<void> {
  expect(response.status()).toBeGreaterThanOrEqual(400)
  expect((await response.json()).code).toBe(code)
  log.allowedFailures.push({
    path: new URL(response.url()).pathname,
    method: response.request().method(),
    status: response.status(),
  })
}
