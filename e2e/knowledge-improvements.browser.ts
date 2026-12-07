import { randomUUID } from 'node:crypto'
import { existsSync, readFileSync, realpathSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join, sep } from 'node:path'

import {
  expect,
  test as baseTest,
  type APIRequestContext,
  type APIResponse,
  type Locator,
  type Page,
  type Request,
  type Response,
  type Route,
  type TestInfo,
} from '@playwright/test'

import type { components } from '../web/src/api/schema'
import { ADMIN, ensureAdmin } from './admin'

const zh = JSON.parse(
  readFileSync(new URL('../web/src/locales/zh-CN.json', import.meta.url), 'utf8'),
) as typeof import('../web/src/locales/zh-CN.json')
const en = JSON.parse(
  readFileSync(new URL('../web/src/locales/en-US.json', import.meta.url), 'utf8'),
) as typeof import('../web/src/locales/en-US.json')

type Schema = components['schemas']
type Document = Schema['KnowledgeDocumentOut']
type ChunkPage = Schema['KnowledgeChunkPage']
type Search = Schema['KnowledgeSearchOut']
type Evidence = Schema['KnowledgeEvidenceOut']
type Credentials = { account: string; password: string }
type Observation = { method: string; path: string; status: number }
type BrowserEvidence = { responses: Observation[]; errors: string[]; controls: string[] }
type Identity = { api: APIRequestContext; viewer: Credentials }
type Catalog = { kb: number; doc: Document; source: string }
type WorkerFixtures = { identity: Identity; visualCatalog: Catalog }
type Fixtures = {
  role: 'ADMIN' | 'VIEWER'
  signedIn: Page
  browserEvidence: BrowserEvidence
}
const BASE_URL = 'http://127.0.0.1:5213'
const MODEL_URL = 'http://127.0.0.1:8134/v1'
const name = (prefix: string) => `${prefix}-${randomUUID().slice(0, 8)}`
const documentPath = (kb: number, id: string) => `/api/v1/knowledge-bases/${kb}/documents/${id}`
const isApi = (request: Request, path: string, method = 'GET') =>
  new URL(request.url()).pathname === path && request.method() === method

async function data<T>(response: APIResponse | Response): Promise<T> {
  expect(response.ok(), `${response.status()} ${new URL(response.url()).pathname}`).toBe(true)
  const envelope = (await response.json()) as { code: string; data: T }
  expect(envelope.code).toBe('KG.OK')
  return envelope.data
}
async function attach(info: TestInfo, title: string, value: unknown) {
  await info.attach(title, {
    body: Buffer.from(JSON.stringify(value, null, 2)),
    contentType: 'application/json',
  })
}
async function capture(page: Page, info: TestInfo, title: string, state: string) {
  await page.evaluate(() => document.fonts.ready)
  const inspector = page.locator('.kb-document-inspector')
  if (await inspector.count()) {
    const documentBox = await inspector.boundingBox()
    const uploadBox = await page.getByTestId('kb-batch-upload').boundingBox()
    if (documentBox && uploadBox)
      expect(
        uploadBox.y,
        'upload panel must follow the document reader without overlap',
      ).toBeGreaterThanOrEqual(documentBox.y + documentBox.height - 1)
  }
  const dimensions = await page.evaluate(() => ({
    viewport: innerWidth,
    document: document.documentElement.scrollWidth,
    body: document.body.scrollWidth,
    locale: document.documentElement.lang,
    theme: document.documentElement.dataset.theme ?? 'light',
  }))
  await attach(info, title + '-context', {
    url: page.url(),
    viewport: page.viewportSize(),
    dimensions,
    state,
    scope: 'real isolated SQLite/API/Vite; local protocol fixture; no real-model quality claim',
  })
  const path = info.outputPath(title + '.png')
  await page.screenshot({ path, fullPage: false, animations: 'disabled' })
  await info.attach(title, { path, contentType: 'image/png' })
  expect(dimensions.document, 'document horizontal overflow').toBeLessThanOrEqual(
    dimensions.viewport + 1,
  )
  expect(dimensions.body, 'body horizontal overflow').toBeLessThanOrEqual(dimensions.viewport + 1)
}
async function login(page: Page, credentials: Credentials) {
  await page.goto('/login')
  await page.getByPlaceholder(zh.auth.accountPlaceholder, { exact: true }).fill(credentials.account)
  await page
    .getByPlaceholder(zh.auth.passwordPlaceholder, { exact: true })
    .fill(credentials.password)
  await page.getByRole('button', { name: '登录', exact: true }).click()
  await expect(page).toHaveURL(/\/$/)
}
async function chooseFiles(page: Page, files: Parameters<Locator['setInputFiles']>[0]) {
  const input = page.getByTestId('upload-input')
  // Playwright can populate disabled inputs; a real user must wait for ownership
  // and capability reads to enable the control before selecting any files.
  await expect(input).toBeEnabled()
  await input.setInputFiles(files)
}
async function createBase(api: APIRequestContext, prefix: string): Promise<number> {
  const kb = await data<{ id: number }>(
    await api.post('/api/v1/knowledge-bases', {
      data: {
        name: name(prefix),
        description: 'Fictional acceptance data; local model fixture only.',
      },
    }),
  )
  return kb.id
}
async function upload(api: APIRequestContext, kb: number, filename: string, source: string) {
  return data<Document>(
    await api.post(`/api/v1/knowledge-bases/${kb}/documents`, {
      params: { filename, content_type: 'application/octet-stream' },
      headers: { 'Content-Type': 'application/octet-stream' },
      data: Buffer.from(source),
    }),
  )
}
async function ready(api: APIRequestContext, kb: number, id: string, generation = 1) {
  let current!: Document
  await expect
    .poll(
      async () => {
        current = await data<Document>(await api.get(documentPath(kb, id)))
        return {
          generation: current.active_generation,
          task: current.latest_task?.status,
          semantic: current.semantic_status,
        }
      },
      { timeout: 45_000, message: 'real background parser/index worker finishes' },
    )
    .toEqual({ generation, task: 'SUCCESS', semantic: 'READY' })
  return current
}
async function setModel(api: APIRequestContext, capability: 'CHAT' | 'EMBEDDING', model: string) {
  const config = await data<{ id: number }>(
    await api.post('/api/v1/ai/model-configs', {
      data: {
        name: name(`acceptance-local-${capability}`),
        capability,
        base_url: MODEL_URL,
        model,
        model_version: 'test-v1',
        timeout_seconds: 20,
        enabled: true,
        api_key: 'isolated-test-key',
      },
    }),
  )
  const defaults = await data<{ capability: string; revision: number; config_id: number | null }[]>(
    await api.get('/api/v1/ai/model-defaults'),
  )
  const previous = defaults.find((entry) => entry.capability === capability)!
  await data(
    await api.put(`/api/v1/ai/model-defaults/${capability}`, {
      headers: { 'If-Match': String(previous.revision) },
      data: { config_id: config.id },
    }),
  )
  return previous.config_id
}
async function restoreModel(api: APIRequestContext, config: number | null) {
  const defaults = await data<{ capability: string; revision: number }[]>(
    await api.get('/api/v1/ai/model-defaults'),
  )
  await data(
    await api.put('/api/v1/ai/model-defaults/EMBEDDING', {
      headers: {
        'If-Match': String(defaults.find((entry) => entry.capability === 'EMBEDDING')!.revision),
      },
      data: { config_id: config },
    }),
  )
}
async function select(page: Page, label: string, option: string) {
  await page.getByRole('combobox', { name: label, exact: true }).click()
  await page.getByRole('option', { name: option, exact: true }).click()
  await page.keyboard.press('Escape')
}
async function openDocument(page: Page, kb: number, doc: Document) {
  await page.goto(`/knowledge-bases/${kb}`)
  await page.getByRole('link', { name: doc.name, exact: true }).click()
  await expect(page.getByTestId('kb-document-source')).toBeVisible()
  return page.getByTestId('kb-document-content')
}
function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((done) => (resolve = done))
  return { promise, resolve }
}
// Delay the already completed real response, keeping the server's mutation and
// browser acknowledgement separate. Release in finally even when an assertion fails.
async function hold(page: Page, path: string, method = 'POST') {
  const committed = deferred<unknown>()
  const gate = deferred<void>()
  const finished = deferred<void>()
  let count = 0
  const handler = async (route: Route) => {
    if (!isApi(route.request(), path, method)) return route.fallback()
    count++
    const response = await route.fetch()
    const body = await response.body()
    committed.resolve(JSON.parse(body.toString()))
    await gate.promise
    try {
      await route.fulfill({ response, body })
    } catch (error) {
      // A cancelled browser request cannot receive its late response.
      if (!/closed|handled|cancel|abort|Invalid Interception/i.test(String(error))) throw error
    } finally {
      finished.resolve()
    }
  }
  await page.route('**/api/v1/**', handler)
  return {
    committed: committed.promise,
    count: () => count,
    release: async () => {
      gate.resolve()
      if (count) await finished.promise
      await page.unroute('**/api/v1/**', handler)
    },
  }
}

const test = baseTest.extend<Fixtures, WorkerFixtures>({
  role: ['ADMIN', { option: true }],
  identity: [
    async ({ browser, playwright }, use, workerInfo) => {
      const baseURL = workerInfo.project.use.baseURL
      expect(baseURL).toBe(BASE_URL)
      const directory = realpathSync(process.env.KG_E2E_TEMP_DIR!)
      expect(directory.startsWith(realpathSync(tmpdir()) + sep)).toBe(true)
      expect(basename(directory)).toMatch(/^knowledge-e2e-improvements-/)
      expect(existsSync(join(directory, 'metadata.sqlite'))).toBe(true)
      const bootstrap = await browser.newPage({ baseURL })
      await ensureAdmin(bootstrap)
      const tokens = await data<{ access_token: string }>(
        await bootstrap.request.post('/api/v1/auth/login', { data: ADMIN }),
      )
      const api = await playwright.request.newContext({
        baseURL,
        extraHTTPHeaders: { Authorization: 'Bearer ' + tokens.access_token },
      })
      try {
        await data(await api.get('/api/v1/health'))
        await setModel(api, 'CHAT', 'test-extractive-fixture')
        await setModel(api, 'EMBEDDING', 'test-three-dimensional-fixture')
        const viewer = {
          account: 'acceptance_viewer_' + randomUUID().replaceAll('-', '').slice(0, 8),
          password: 'E2E-Viewer-Password-2026!',
        }
        await data(
          await api.post('/api/v1/users', {
            data: {
              username: viewer.account,
              email: viewer.account + '@example.org',
              password: viewer.password,
              role: 'VIEWER',
            },
          }),
        )
        await use({ api, viewer })
      } finally {
        await api.dispose()
        await bootstrap.close()
      }
    },
    { scope: 'worker' },
  ],
  visualCatalog: [
    async ({ identity }, use) => {
      const kb = await createBase(identity.api, 'A1-A4-visual')
      const source =
        '# 维护 / Maintenance 🧭\r\n\r\n设备维护周期为三个月；负责人：虚构运营团队。Cafe\u0301 👩🏽‍💻\r\n\r\n第二段维护指南，保留 **Markdown** 和 <b>原始文本</b>。\r\n'
      const uploaded = await upload(identity.api, kb, 'maintenance-unicode.md', source)
      const doc = await ready(identity.api, kb, uploaded.id)
      await use({ kb, doc, source })
    },
    { scope: 'worker' },
  ],
  signedIn: async ({ page, identity, role }, use) => {
    await page.addInitScript(() => {
      localStorage.setItem('kg-locale', 'zh-CN')
      localStorage.setItem('kg-theme-mode', 'light')
    })
    await login(page, role === 'VIEWER' ? identity.viewer : ADMIN)
    await use(page)
  },
  browserEvidence: [
    async ({ page }, use, info) => {
      const evidence: BrowserEvidence = { responses: [], errors: [], controls: [] }
      page.on('pageerror', (error) => evidence.errors.push(error.message))
      page.on('response', (response) => {
        const path = new URL(response.url()).pathname
        if (path.startsWith('/api/v1/'))
          evidence.responses.push({
            method: response.request().method(),
            path,
            status: response.status(),
          })
      })
      await use(evidence)
      await attach(info, 'browser-network-evidence', {
        ...evidence,
        scope: 'isolated real backend + local model protocol fixture; controlled cases labelled',
      })
      expect(evidence.errors, 'uncaught browser errors').toEqual([])
    },
    { auto: true },
  ],
})

test('test_a1_mixed_files_drag_validation_and_duplicate', async ({
  signedIn: page,
  identity,
}, info) => {
  const api = identity.api
  const kb = await createBase(api, 'A1-mixed')
  const cap = await data<Schema['KnowledgeCapabilities']>(
    await api.get('/api/v1/knowledge-bases/capabilities'),
  )
  await page.goto(`/knowledge-bases/${kb}`)
  const files = [
    {
      name: 'valid-a.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('设备维护 A：每三个月检查一次。'),
    },
    {
      name: 'same-bytes.md',
      mimeType: 'text/markdown',
      buffer: Buffer.from('设备维护 A：每三个月检查一次。'),
    },
    {
      name: 'valid-b.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from('团队,周期\n虚构运营,每周维护\n'),
    },
    { name: 'empty.txt', mimeType: 'text/plain', buffer: Buffer.alloc(0) },
    { name: 'unsupported.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-fictional') },
    {
      name: 'oversize.txt',
      mimeType: 'text/plain',
      buffer: Buffer.alloc(cap.max_file_bytes + 1, 97),
    },
  ]
  const uploads: { filename: string | null; bytes: number }[] = []
  page.on('request', (request) => {
    if (isApi(request, `/api/v1/knowledge-bases/${kb}/documents`, 'POST'))
      uploads.push({
        filename: new URL(request.url()).searchParams.get('filename'),
        bytes: request.postDataBuffer()?.length ?? 0,
      })
  })
  await chooseFiles(page, files)
  const rows = page.getByTestId('kb-batch-row')
  await expect(rows).toHaveCount(6)
  await expect(rows.filter({ hasText: 'empty.txt' })).toHaveAttribute('data-state', 'INVALID')
  await expect(rows.filter({ hasText: 'unsupported.pdf' })).toHaveAttribute('data-state', 'INVALID')
  await expect(rows.filter({ hasText: 'oversize.txt' })).toHaveAttribute('data-state', 'INVALID')
  await expect(rows.filter({ hasText: 'empty.txt' }).getByRole('alert')).toBeVisible()
  await capture(page, info, 'mixed-preflight', '6 real File objects; 3 valid, 3 rejected locally')
  await page.getByTestId('kb-batch-start').click()
  await expect(
    rows.filter({ has: page.getByText('valid-a.txt', { exact: true }) }),
  ).toHaveAttribute('data-state', 'UPLOADED')
  await expect(rows.filter({ hasText: 'same-bytes.md' })).toHaveAttribute('data-state', 'DUPLICATE')
  await expect(rows.filter({ hasText: 'valid-b.csv' })).toHaveAttribute('data-state', 'UPLOADED')
  expect(uploads.map((entry) => entry.filename)).toEqual([
    'valid-a.txt',
    'same-bytes.md',
    'valid-b.csv',
  ])
  const documents = await data<Schema['KnowledgeDocumentPage']>(
    await api.get(`/api/v1/knowledge-bases/${kb}/documents`),
  )
  expect(documents.total).toBe(2)
  for (const doc of documents.items) {
    await ready(api, kb, doc.id)
    const tasks = await data<Schema['KnowledgeTaskPage']>(
      await api.get(`${documentPath(kb, doc.id)}/tasks`),
    )
    expect(tasks.total).toBe(1)
  }
  const dragged = await page.evaluateHandle(() => {
    const transfer = new DataTransfer()
    transfer.items.add(new File(['拖放维护资料 🧭'], 'dragged.md', { type: 'text/markdown' }))
    return transfer
  })
  await page.locator('.kb-batch-drop').dispatchEvent('dragover', { dataTransfer: dragged })
  await page.locator('.kb-batch-drop').dispatchEvent('drop', { dataTransfer: dragged })
  await dragged.dispose()
  await expect(rows).toHaveCount(7)
  await page.getByTestId('kb-batch-start').click()
  await expect(rows.filter({ hasText: 'dragged.md' })).toHaveAttribute('data-state', 'UPLOADED')
  expect(uploads.map((entry) => entry.filename)).toEqual([
    'valid-a.txt',
    'same-bytes.md',
    'valid-b.csv',
    'dragged.md',
  ])
  await attach(info, 'upload-requests-and-documents', { uploads, documents })
  await expect(page.locator('.kb-detail-page .ui-spinner-wrap[aria-busy="true"]')).toHaveCount(0)
  await capture(
    page,
    info,
    'mixed-complete',
    'real acceptance, duplicate identity, validation and drag/drop',
  )
})

test('test_a1_commit_then_lost_response_retry_deduplicates_task', async ({
  signedIn: page,
  identity,
  browserEvidence,
}, info) => {
  const api = identity.api
  const kb = await createBase(api, 'A1-lost-ack')
  const path = `/api/v1/knowledge-bases/${kb}/documents`
  let calls = 0
  let accepted!: Document
  browserEvidence.controls.push(
    'first upload: route.fetch -> assert KG.OK and committed document -> route.abort(failed); exact lost acknowledgement',
  )
  await page.route('**/api/v1/**', async (route) => {
    if (!isApi(route.request(), path, 'POST')) return route.fallback()
    if (++calls !== 1) return route.continue()
    const response = await route.fetch()
    accepted = await data<Document>(response)
    await route.abort('failed')
  })
  await page.goto(`/knowledge-bases/${kb}`)
  await chooseFiles(page, {
    name: 'lost.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('已提交但响应丢失的维护材料 🧭'),
  })
  await page.getByTestId('kb-batch-start').click()
  const row = page.getByTestId('kb-batch-row')
  await expect(row).toHaveAttribute('data-state', 'UNKNOWN')
  await expect(row.getByRole('alert')).toBeVisible()
  await ready(api, kb, accepted.id)
  const before = await data<Schema['KnowledgeTaskPage']>(
    await api.get(`${documentPath(kb, accepted.id)}/tasks`),
  )
  await capture(
    page,
    info,
    'lost-ack-uncertain',
    'server committed; client received no successful response',
  )
  const retryResponse = page.waitForResponse((response) => isApi(response.request(), path, 'POST'))
  await row.getByTestId('kb-batch-retry').click()
  const retry = await data<Document>(await retryResponse)
  await expect(row).toHaveAttribute('data-state', 'DUPLICATE')
  expect(retry).toMatchObject({
    id: accepted.id,
    content_hash: accepted.content_hash,
    duplicate: true,
  })
  const after = await data<Schema['KnowledgeTaskPage']>(
    await api.get(`${documentPath(kb, accepted.id)}/tasks`),
  )
  expect(after.total).toBe(before.total)
  expect(after.items.map((task) => task.id)).toEqual(before.items.map((task) => task.id))
  expect(calls).toBe(2)
  const docs = await data<Schema['KnowledgeDocumentPage']>(await api.get(path))
  expect(docs.total).toBe(1)
  await attach(info, 'lost-response-reconciliation', { accepted, retry, before, after, calls })
})

test('test_a1_stop_queue_preserves_first_commit_and_blocks_busy_navigation_logout', async ({
  signedIn: page,
  identity,
  browserEvidence,
}, info) => {
  const kb = await createBase(identity.api, 'A1-stop')
  await page.goto(`/knowledge-bases/${kb}`)
  const delayed = await hold(page, `/api/v1/knowledge-bases/${kb}/documents`)
  browserEvidence.controls.push(
    'first real upload response delayed after route.fetch; stop affects unsent files only',
  )
  try {
    await chooseFiles(
      page,
      [1, 2, 3].map((n) => ({
        name: `queue-${n}.txt`,
        mimeType: 'text/plain',
        buffer: Buffer.from(`队列维护 ${n}`),
      })),
    )
    await page.getByTestId('kb-batch-start').click()
    await delayed.committed
    await expect(page.getByTestId('kb-batch-row').first()).toHaveAttribute(
      'data-state',
      'UPLOADING',
    )
    const original = page.url()
    await page.getByRole('link', { name: zh.kb.backToBases, exact: true }).click()
    await expect(page).toHaveURL(original)
    await page.locator('#account-menu-trigger').click()
    await page.getByRole('menuitem', { name: zh.account.logout, exact: true }).click()
    const dialog = page.getByRole('dialog', { name: zh.account.logoutConfirmTitle, exact: true })
    await dialog.getByRole('button', { name: zh.common.confirm, exact: true }).click()
    await expect(dialog).toBeVisible()
    expect(
      browserEvidence.responses.filter((item) => item.path === '/api/v1/auth/logout'),
    ).toHaveLength(0)
    await dialog.getByRole('button', { name: zh.common.cancel, exact: true }).click()
    await page.getByTestId('kb-batch-stop').click()
    await expect(page.getByTestId('kb-batch-row').nth(1)).toHaveAttribute('data-state', 'STOPPED')
    await expect(page.getByTestId('kb-batch-row').nth(2)).toHaveAttribute('data-state', 'STOPPED')
  } finally {
    await delayed.release()
  }
  await expect(page.getByTestId('kb-batch-row').first()).toHaveAttribute('data-state', 'UPLOADED')
  expect(delayed.count()).toBe(1)
  const docs = await data<Schema['KnowledgeDocumentPage']>(
    await identity.api.get(`/api/v1/knowledge-bases/${kb}/documents`),
  )
  expect(docs.total).toBe(1)
  expect(docs.items[0].name).toBe('queue-1.txt')
  await ready(identity.api, kb, docs.items[0].id)
  await capture(
    page,
    info,
    'queue-stopped',
    'one accepted request; two files remain stopped; busy navigation/session exit denied',
  )
})

test('test_a1_queued_draft_navigation_and_session_exit_are_guarded', async ({
  signedIn: page,
  identity,
}, info) => {
  const kb = await createBase(identity.api, 'A1-context')
  await page.goto(`/knowledge-bases/${kb}`)
  const queued = {
    name: 'unsent.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('尚未提交的资料'),
  }
  await chooseFiles(page, queued)
  const original = page.url()
  const rejected = page.waitForEvent('dialog')
  const navigation = page.getByRole('link', { name: zh.kb.backToBases, exact: true }).click()
  await (await rejected).dismiss()
  await navigation
  await expect(page).toHaveURL(original)
  await expect(page.getByTestId('kb-batch-row')).toHaveAttribute('data-state', 'READY')
  await page.locator('#account-menu-trigger').click()
  await page.getByRole('menuitem', { name: zh.account.logout, exact: true }).click()
  const dialog = page.getByRole('dialog', { name: zh.account.logoutConfirmTitle, exact: true })
  await dialog.getByRole('button', { name: zh.common.cancel, exact: true }).click()
  await expect(page.getByTestId('kb-batch-row')).toHaveAttribute('data-state', 'READY')
  const accepted = page.waitForEvent('dialog')
  const leaving = page.getByRole('link', { name: zh.kb.backToBases, exact: true }).click()
  await (await accepted).accept()
  await leaving
  await expect(page).toHaveURL(/\/knowledge-bases(?:\?|$)/)
  await page.goto(`/knowledge-bases/${kb}`)
  await expect(page.getByTestId('kb-batch-row')).toHaveCount(0)
  await chooseFiles(page, queued)
  await page.locator('#account-menu-trigger').click()
  await page.getByRole('menuitem', { name: zh.account.logout, exact: true }).click()
  await page
    .getByRole('dialog', { name: zh.account.logoutConfirmTitle, exact: true })
    .getByRole('button', { name: zh.common.confirm, exact: true })
    .click()
  await expect(page).toHaveURL(/\/login/)
  await login(page, ADMIN)
  await page.goto(`/knowledge-bases/${kb}`)
  await expect(page.getByTestId('kb-batch-row')).toHaveCount(0)
  expect(
    (
      await data<Schema['KnowledgeDocumentPage']>(
        await identity.api.get(`/api/v1/knowledge-bases/${kb}/documents`),
      )
    ).total,
  ).toBe(0)
  await capture(
    page,
    info,
    'new-session-empty-queue',
    'guard cancellations preserve files; confirmed navigation/login discards unsent bytes',
  )
})

test('test_a1_cross_tab_logout_and_same_role_new_user_discard_old_queue_response', async ({
  signedIn: page,
  identity,
  browserEvidence,
}, info) => {
  const nextUser = {
    account: 'acceptance_admin_' + randomUUID().replaceAll('-', '').slice(0, 8),
    password: 'E2E-Other-Admin-2026!',
  }
  await data(
    await identity.api.post('/api/v1/users', {
      data: {
        username: nextUser.account,
        email: nextUser.account + '@example.org',
        password: nextUser.password,
        role: 'ADMIN',
      },
    }),
  )
  const kb = await createBase(identity.api, 'A1-same-role-session')
  await page.goto(`/knowledge-bases/${kb}`)
  await expect(page.getByTestId('upload-input')).toBeEnabled()
  const delayed = await hold(page, `/api/v1/knowledge-bases/${kb}/documents`)
  const otherTab = await page.context().newPage()
  browserEvidence.controls.push(
    'real second-tab logout/login as another ADMIN while an accepted upload response is held',
  )
  try {
    await chooseFiles(
      page,
      [1, 2].map((n) => ({
        name: `identity-${n}.txt`,
        mimeType: 'text/plain',
        buffer: Buffer.from(`归属验证 ${n}`),
      })),
    )
    await page.getByTestId('kb-batch-start').click()
    await delayed.committed
    await otherTab.goto('/')
    await otherTab.locator('#account-menu-trigger').click()
    await otherTab.getByRole('menuitem', { name: zh.account.logout, exact: true }).click()
    await otherTab
      .getByRole('dialog', { name: zh.account.logoutConfirmTitle, exact: true })
      .getByRole('button', { name: zh.common.confirm, exact: true })
      .click()
    await expect(otherTab).toHaveURL(/\/login/)
    await expect(page.getByTestId('kb-batch-row')).toHaveCount(0)
    await login(otherTab, nextUser)
    await delayed.release()
    await page.goto(`/knowledge-bases/${kb}`)
    await expect(page.getByTestId('upload-input')).toBeEnabled()
    await expect(page.getByTestId('kb-batch-row')).toHaveCount(0)
    expect(delayed.count()).toBe(1)
    const docs = await data<Schema['KnowledgeDocumentPage']>(
      await identity.api.get(`/api/v1/knowledge-bases/${kb}/documents`),
    )
    expect(docs.total).toBe(1)
    expect(docs.items[0].name).toBe('identity-1.txt')
    await capture(
      page,
      info,
      'same-role-session-empty-queue',
      'new ADMIN session cannot receive the former queue response or send its second file',
    )
  } finally {
    await delayed.release()
    await otherTab.close()
  }
})

for (const format of ['txt', 'md', 'csv'] as const) {
  test(`test_a2_${format}_unicode_source_exact_chunks_paging_neighbors_and_line_jump`, async ({
    signedIn: page,
    identity,
  }, info) => {
    const kb = await createBase(identity.api, `A2-${format}`)
    const paragraphs = Array.from(
      { length: 25 },
      (_, n) => `维护记录 ${n + 1} 🧭 Cafe\u0301 👩🏽‍💻：保留 <b>原始文本</b> 与 **标记**。`,
    )
    const source =
      '\ufeff' +
      (format === 'csv'
        ? '序号,说明\r\n' +
          paragraphs
            .map((text, n) => `${n + 1},"${text}${n === 0 ? '\r\n多行记录尾部' : ''}"`)
            .join('\r\n') +
          '\r\n'
        : (format === 'md' ? '# 维护指南 🧭\r\n\r\n' : '') + paragraphs.join('\r\n\r\n') + '\r\n')
    const uploaded = await upload(identity.api, kb, `source.${format}`, source)
    const doc = await ready(identity.api, kb, uploaded.id)
    const index = doc.active_index!
    const path = `${documentPath(kb, doc.id)}/indexes/${index.id}`
    const normalized = source
      .replace(/^\ufeff/, '')
      .replaceAll('\r\n', '\n')
      .normalize('NFC')
    const content = await data<Schema['KnowledgeContentOut']>(
      await identity.api.get(path + '/content', { params: { generation: index.generation } }),
    )
    expect(content.normalized_text).toBe(normalized)
    const chunks = await data<ChunkPage>(
      await identity.api.get(path + '/chunks', {
        params: { generation: index.generation, page_size: 20 },
      }),
    )
    expect(chunks.total).toBeGreaterThan(20)
    const panel = await openDocument(page, kb, doc)
    expect((await page.locator('.document-line-text').allTextContents()).join('')).toBe(normalized)
    await expect(page.getByTestId('kb-document-source').locator('b')).toHaveCount(0)
    await expect(panel.locator('.document-chunk')).toHaveCount(20)
    const selected = chunks.items.find((chunk) => chunk.text.includes('维护记录 1 '))!
    expect(
      Array.from(normalized)
        .slice(selected.location.start_offset, selected.location.end_offset)
        .join(''),
    ).toBe(selected.text)
    await panel.locator(`[data-chunk="${selected.id}"]`).click()
    expect((await panel.getByTestId('kb-chunk-highlight').allTextContents()).join('')).toBe(
      selected.text,
    )
    await expect(panel.locator(`[data-chunk="${selected.id}"]`)).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await panel.locator(`[data-chunk="${chunks.items.at(-1)!.id}"]`).click()
    await panel.getByRole('button', { name: zh.kb.content.nextChunk, exact: true }).click()
    await expect(panel.locator('.document-chunk.selected strong')).toHaveText('分块 21')
    await panel.getByRole('button', { name: zh.kb.content.previousChunk, exact: true }).click()
    await expect(panel.locator('.document-chunk.selected strong')).toHaveText('分块 20')
    await panel.getByRole('button', { name: zh.kb.content.nextPage, exact: true }).click()
    await expect(panel.locator('.document-chunk').first().locator('strong')).toHaveText('分块 21')
    await panel.getByRole('button', { name: zh.kb.content.previousPage, exact: true }).click()
    await expect(panel.locator('.document-chunk').first().locator('strong')).toHaveText('分块 1')
    const second = await data<ChunkPage>(
      await identity.api.get(path + '/chunks', {
        params: { generation: index.generation, page_size: 20, page: 2 },
      }),
    )
    const target = second.items[0]
    const jumping = page.waitForResponse(
      (response) =>
        isApi(response.request(), path + '/chunks') &&
        new URL(response.url()).searchParams.has('offset'),
    )
    await panel
      .getByRole('button', { name: `定位第 ${target.location.start_line} 行对应分块`, exact: true })
      .click()
    const jumped = await data<ChunkPage>(await jumping)
    expect(jumped.page).toBe(2)
    await expect(panel.locator(`[data-chunk="${target.id}"]`)).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect((await panel.getByTestId('kb-chunk-highlight').allTextContents()).join('')).toBe(
      target.text,
    )
    await attach(info, `unicode-${format}-source-and-ranges`, {
      normalized,
      index,
      chunks,
      target,
      jumped,
    })
    await capture(
      page,
      info,
      `content-${format}-page2`,
      'real normalized Unicode text and codepoint-exact highlight, source-order pages and neighbors',
    )
  })
}

test('test_a2_active_index_conflict_requires_explicit_refresh_switch_and_preserves_failed_retry', async ({
  signedIn: page,
  identity,
  browserEvidence,
}, info) => {
  const api = identity.api
  const kb = await createBase(api, 'A2-generation')
  const uploaded = await upload(
    api,
    kb,
    'generation.txt',
    Array.from({ length: 25 }, (_, n) => `设备维护资料 ${n} 🧭`).join('\n\n'),
  )
  const doc = await ready(api, kb, uploaded.id)
  const old = doc.active_index!
  const chunks = await data<ChunkPage>(
    await api.get(`${documentPath(kb, doc.id)}/indexes/${old.id}/chunks`, {
      params: { generation: old.generation, page_size: 20 },
    }),
  )
  const panel = await openDocument(page, kb, doc)
  await panel.locator(`[data-chunk="${chunks.items[0].id}"]`).click()
  const snapshot = (await panel.locator('.document-line-text').allTextContents()).join('')
  const reprocess = page.waitForResponse((response) =>
    isApi(response.request(), documentPath(kb, doc.id) + '/reprocess', 'POST'),
  )
  await page.getByRole('button', { name: zh.kb.reprocess, exact: true }).click()
  await data(await reprocess)
  const fresh = await ready(api, kb, doc.id, old.generation + 1)
  await expect(panel.getByRole('button', { name: zh.kb.content.switch, exact: true })).toBeVisible({
    timeout: 15_000,
  })
  await expect(panel.locator('.kb-meta').first()).toContainText(`处理代次 ${old.generation}`)
  const sourceReads = () =>
    browserEvidence.responses.filter((item) => item.path.endsWith('/content')).length
  const pinnedReads = sourceReads()
  for (const viewport of [
    { width: 390, height: 844 },
    { width: 1440, height: 900 },
    { width: 1366, height: 768 },
  ]) {
    await page.setViewportSize(viewport)
    await expect(panel.locator('.kb-meta').first()).toContainText(`处理代次 ${old.generation}`)
    await expect(panel.locator(`[data-chunk="${chunks.items[0].id}"]`)).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await expect(
      panel.getByRole('button', { name: zh.kb.content.switch, exact: true }),
    ).toBeVisible()
    expect(sourceReads(), 'changing the responsive shell must not reload another generation').toBe(
      pinnedReads,
    )
  }
  const conflict = page.waitForResponse((response) =>
    isApi(response.request(), `${documentPath(kb, doc.id)}/indexes/${old.id}/chunks`),
  )
  await panel.getByRole('button', { name: zh.kb.content.nextPage, exact: true }).click()
  expect((await conflict).status()).toBe(409)
  await expect(panel.getByRole('alert')).toContainText(zh.kb.content.conflict)
  expect((await panel.locator('.document-line-text').allTextContents()).join('')).toBe(snapshot)
  await expect(
    panel.getByRole('button', { name: zh.kb.content.nextPage, exact: true }),
  ).toBeDisabled()
  await panel.getByRole('button', { name: zh.kb.content.reload, exact: true }).click()
  await panel.getByRole('button', { name: zh.kb.content.switch, exact: true }).click()
  await expect(panel.locator('.kb-meta').first()).toContainText(
    `处理代次 ${fresh.active_generation}`,
  )
  await expect(panel.locator('.document-chunk.selected')).toHaveCount(0)
  await expect(panel.getByTestId('kb-chunk-highlight')).toHaveCount(0)
  await expect(panel.getByRole('alert')).toHaveCount(0)
  const previous = await setModel(api, 'EMBEDDING', 'LIMIT_TEST-three-dimensional-fixture')
  try {
    await page.getByRole('button', { name: zh.kb.reprocess, exact: true }).click()
    let failed!: Document
    await expect
      .poll(
        async () => {
          failed = await data<Document>(await api.get(documentPath(kb, doc.id)))
          return failed.latest_task?.status
        },
        { timeout: 45_000 },
      )
      .toBe('FAILED')
    await expect(page.locator('.kb-inspector-content').getByTestId('kb-latest-task')).toContainText(
      zh.kb.taskStatus.FAILED,
    )
    await expect(
      page.locator('.kb-inspector-content').getByTestId('kb-task-failure-stage'),
    ).toContainText(zh.kb.batch.embeddingFailure)
    expect(failed.active_index!.id).toBe(fresh.active_index!.id)
    expect(failed.active_generation).toBe(fresh.active_generation)
    expect(failed.latest_task!.generation).toBe(fresh.active_generation! + 1)
    await expect(
      page.locator('.kb-inspector-content').getByTestId('kb-document-content'),
    ).toBeVisible()
    await expect(
      panel.getByRole('button', { name: zh.kb.content.switch, exact: true }),
    ).toHaveCount(0)
    await expect(panel.locator('.kb-meta').first()).toContainText(
      `处理代次 ${fresh.active_generation}`,
    )
    expect((await panel.locator('.document-line-text').allTextContents()).join('')).toBe(snapshot)
    await attach(info, 'active-and-failed-generation', { old, fresh, failed })
    await capture(
      page,
      info,
      'failed-reprocess-old-active',
      'real local embedding fixture 429 causes failed retry; successful active index and readable content remain',
    )
  } finally {
    await restoreModel(api, previous)
  }
})

test('test_a3_scope_format_topk_before_ranking_group_and_page_summary', async ({
  signedIn: page,
  identity,
}, info) => {
  const api = identity.api
  const kb = await createBase(api, 'A3-ranked-scope')
  const md = await upload(
    api,
    kb,
    'scoped.md',
    Array.from({ length: 14 }, (_, n) => `维护范围段 ${n + 1}：仅此 Markdown 文档。`).join('\n\n'),
  )
  const txt = await upload(
    api,
    kb,
    'outside.txt',
    Array.from({ length: 30 }, (_, n) => `维护 维护 维护 维护 维护 外部高频段 ${n + 1}`).join(
      '\n\n',
    ),
  )
  await ready(api, kb, md.id)
  await ready(api, kb, txt.id)
  await page.goto(`/knowledge-bases/${kb}/search`)
  await page.getByRole('button', { name: zh.kb.advanced, exact: true }).click()
  await select(page, zh.kb.retrieval.documentScope, md.name)
  await select(page, zh.kb.retrieval.formats, 'MD')
  await select(page, zh.kb.retrieval.topK, '5')
  await page.getByRole('searchbox', { name: zh.kb.queryPlaceholder }).fill('维护')
  const submitted = page.waitForResponse((response) =>
    isApi(response.request(), `/api/v1/knowledge-bases/${kb}/search`, 'POST'),
  )
  await page.getByRole('button', { name: zh.kb.runSearch, exact: true }).click()
  const response = await submitted
  expect(response.request().postDataJSON()).toMatchObject({
    q: '维护',
    document_ids: [md.id],
    formats: ['md'],
    top_k: 5,
  })
  const result = await data<Search>(response)
  expect(result.items).toHaveLength(5)
  expect(result.total_matches).toBe(14)
  expect(result.coverage.total_documents).toBe(1)
  expect(
    result.items.every((hit) => hit.document_id === md.id && hit.text.includes('Markdown')),
  ).toBe(true)
  await expect(page.getByTestId('kb-search-hit')).toHaveCount(5)
  await expect(page.locator('.kb-results')).toContainText('本次最多检索 5 条 · 每页展示 10 条')
  await attach(info, 'before-rank-scoped-request-response', {
    request: response.request().postDataJSON(),
    result,
  })
  // A document/format intersection with no documents must not fall back to all.
  const docControl = page.locator('.ui-select').filter({
    has: page.getByRole('combobox', { name: zh.kb.retrieval.documentScope, exact: true }),
  })
  await docControl.getByRole('button', { name: zh.ds.clear + ': ' + md.name, exact: true }).click()
  await select(page, zh.kb.retrieval.documentScope, txt.name)
  const emptyResponse = page.waitForResponse((item) =>
    isApi(item.request(), `/api/v1/knowledge-bases/${kb}/search`, 'POST'),
  )
  await page.getByRole('button', { name: zh.kb.runSearch, exact: true }).click()
  const empty = await data<Search>(await emptyResponse)
  expect(empty.items).toEqual([])
  expect(empty.coverage.total_documents).toBe(0)
  await expect(page.locator('.kb-empty')).toBeVisible()
  // Return to the real UI with a larger limit; grouping/paging is presentation
  // of the returned 20, distinct from the backend limit and match total.
  await page.goto(`/knowledge-bases/${kb}/search?q=维护&top_k=20&page_size=10`)
  await expect(page.getByTestId('kb-search-hit')).toHaveCount(10)
  await select(page, zh.kb.retrieval.presentation, zh.kb.retrieval.groupDocuments)
  await expect(page).toHaveURL(/group=document/)
  await expect(page.locator('.kb-results')).toContainText(zh.kb.retrieval.groupHelp)
  await expect(page.locator('.kb-results')).toContainText('本次最多检索 20 条 · 每页展示 10 条')
  await page.locator('.kb-results .ui-pagination select').selectOption('20')
  await expect(page.getByTestId('kb-search-hit')).toHaveCount(20)
  await page.locator('.kb-results .ui-pagination select').selectOption('10')
  await page
    .locator('.kb-results .ui-pagination')
    .getByRole('button', { name: zh.runs.next, exact: true })
    .click()
  await expect(page).toHaveURL(/page=2/)
  await expect(page.getByTestId('kb-search-hit')).toHaveCount(10)
  await capture(
    page,
    info,
    'grouped-results-page2',
    'real server pre-rank scope/format; Top K distinct from UI grouping and page size',
  )
})

test('test_a4_extractive_copy_pinned_source_and_historical_generation', async ({
  signedIn: page,
  identity,
  visualCatalog,
}, info) => {
  const { kb, doc } = visualCatalog
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  const answerResponse = page.waitForResponse((response) =>
    isApi(response.request(), `/api/v1/knowledge-bases/${kb}/answer`, 'POST'),
  )
  await page.goto(`/knowledge-bases/${kb}/search?q=维护&kind=answer&mode=HYBRID`)
  const answer = await data<Schema['KnowledgeAnswerOut']>(await answerResponse)
  expect(answer.answer_mode).toBe('EXTRACTIVE')
  expect(answer.citations.length).toBeGreaterThan(0)
  const citation = answer.citations[0]
  const quote = page.locator('.kb-quote').first()
  await expect(quote.locator('p').first()).toHaveText(citation.quote)
  const evidence = await data<Evidence>(
    await identity.api.get(`/api/v1/knowledge-bases/${kb}/evidence/${citation.source.chunk_id}`),
  )
  expect(evidence.hit.text).toContain(citation.quote)
  await quote.getByRole('button', { name: zh.kb.reading.copy, exact: true }).click()
  await expect(quote.getByRole('status')).toContainText(zh.kb.reading.copied)
  const copied = await page.evaluate(() => navigator.clipboard.readText())
  expect(copied).toContain(citation.quote)
  expect(copied).toContain(doc.name)
  expect(copied).toContain(`处理代次 ${citation.source.generation}`)
  expect(copied).toContain(citation.source.index_id + ' / ' + citation.source.chunk_id)
  const pinnedUrl = new URL(copied.split('\n').at(-1)!)
  expect(pinnedUrl.searchParams.get('evidence')).toBe(citation.source.chunk_id)
  await quote.getByRole('button', { name: new RegExp('^引用 1 ·') }).click()
  const reader = page.locator('.kb-evidence-reader')
  await expect(reader).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  expect(await reader.getByTestId('kb-evidence-highlight').textContent()).toBe(citation.source.text)
  await expect(
    reader.getByRole('button', { name: zh.kb.addManualReference, exact: true }),
  ).toBeEnabled()
  await reader.getByRole('button', { name: zh.kb.addManualReference, exact: true }).click()
  await expect(
    reader.getByRole('button', { name: zh.kb.saveReference, exact: true }),
  ).toBeDisabled()
  await reader.getByRole('button', { name: zh.common.cancel, exact: true }).click()
  await capture(
    page,
    info,
    'inline-answer-source',
    'local extractive fixture; exact raw quote, fixed source identity, inline manual-link controls',
  )
  const current = await data<Document>(await identity.api.get(documentPath(kb, doc.id)))
  await data(
    await identity.api.post(documentPath(kb, doc.id) + '/reprocess', {
      headers: { 'If-Match': String(current.revision) },
    }),
  )
  await ready(identity.api, kb, doc.id, current.active_generation! + 1)
  await page.goto(pinnedUrl.href)
  const historical = await data<Evidence>(
    await identity.api.get(`/api/v1/knowledge-bases/${kb}/evidence/${citation.source.chunk_id}`),
  )
  expect(historical.historical).toBe(true)
  expect(historical.hit.index_id).toBe(citation.source.index_id)
  await expect(reader).toContainText(zh.kb.historicalEvidence)
  expect(await reader.getByTestId('kb-evidence-highlight').textContent()).toBe(citation.source.text)
  await expect(
    reader.getByRole('button', { name: zh.kb.addManualReference, exact: true }),
  ).toBeDisabled()
  await reader.getByRole('button', { name: zh.kb.reading.copy, exact: true }).click()
  const historicalCopy = await page.evaluate(() => navigator.clipboard.readText())
  expect(historicalCopy).toContain(citation.source.chunk_id)
  expect(historicalCopy).toContain(zh.kb.historicalEvidence)
  await attach(info, 'pinned-citation-before-after-reprocess', {
    answer,
    copied,
    historical,
    historicalCopy,
  })
  await capture(
    page,
    info,
    'historical-source',
    'old chunk/index/generation remains readable and copied after reprocess; adding links denied',
  )
})

test('test_a3_a4_document_list_search_return_preserves_selected_filters_page_size', async ({
  signedIn: page,
  identity,
}, info) => {
  const api = identity.api
  const kb = await createBase(api, 'A3-list-return')
  const docs: Document[] = []
  for (let n = 1; n <= 12; n++)
    docs.push(
      await upload(api, kb, `ledger-${String(n).padStart(2, '0')}.txt`, `维护清单编号 ${n}`),
    )
  const selected = await ready(api, kb, docs[10].id)
  await page.goto(`/knowledge-bases/${kb}?q=ledger-&status=all&sort=name&page=2&page_size=10`)
  await page.getByRole('link', { name: selected.name, exact: true }).click()
  await expect(page.getByTestId('kb-document-source')).toBeVisible()
  const before = new URL(page.url()).searchParams
  await page
    .locator('.kb-detail-page .page-header')
    .getByRole('button', { name: zh.kb.search, exact: true })
    .click()
  await expect(page).toHaveURL(/\/search/)
  const context = JSON.parse(new URL(page.url()).searchParams.get('documentReturn')!)
  expect(context).toMatchObject({
    kb,
    q: 'ledger-',
    status: 'all',
    sort: 'name',
    page: 2,
    page_size: 10,
    doc: selected.id,
  })
  expect(new URL(page.url()).searchParams.getAll('documents')).toEqual([selected.id])
  await page.getByRole('searchbox', { name: zh.kb.queryPlaceholder }).fill('维护')
  await page.getByRole('button', { name: zh.kb.runSearch, exact: true }).click()
  await expect(page.getByTestId('kb-search-hit')).toHaveCount(1)
  await page
    .locator('.page-header')
    .getByRole('link', { name: zh.kb.backToDocuments, exact: true })
    .click()
  const after = new URL(page.url()).searchParams
  for (const key of ['q', 'status', 'sort', 'page', 'page_size', 'doc'])
    expect(after.get(key), key).toBe(before.get(key))
  await expect(page.getByRole('searchbox', { name: zh.kb.documentFilter })).toHaveValue('ledger-')
  await expect(page.locator('.kb-document-ledger .ui-pagination select')).toHaveValue('10')
  await expect(
    page.locator('.kb-document-ledger .ui-pagination [aria-current="page"]'),
  ).toContainText('2')
  await expect(page.getByTestId('kb-document-source')).toBeVisible()
  await attach(info, 'list-return-state', {
    before: Object.fromEntries(before),
    context,
    after: Object.fromEntries(after),
  })
  await capture(
    page,
    info,
    'list-return-selection',
    'same selected document, name/status/sort, list page and page size restored',
  )
})

test('test_a3_empty_loading_cancel_error_retry_and_recovery', async ({
  signedIn: page,
  identity,
  browserEvidence,
}, info) => {
  const api = identity.api
  const kb = await createBase(api, 'A3-states')
  await page.goto(`/knowledge-bases/${kb}/search`)
  await expect(page.getByRole('button', { name: zh.kb.runSearch, exact: true })).toBeDisabled()
  await page.getByRole('searchbox', { name: zh.kb.queryPlaceholder }).fill('维护')
  await page.getByRole('button', { name: zh.kb.runSearch, exact: true }).click()
  await expect(page.locator('.kb-empty')).toBeVisible()
  await expect(page.locator('.kb-empty')).toContainText(zh.kb.noResults)
  await capture(page, info, 'empty-real-base', 'normal successful empty result; no fabricated hits')
  const uploaded = await upload(api, kb, 'state.txt', '维护状态测试资料 🧭')
  await ready(api, kb, uploaded.id)
  await page.goto(`/knowledge-bases/${kb}/search?q=维护`)
  await expect(page.getByTestId('kb-search-hit')).toHaveCount(1)
  const delayed = await hold(page, `/api/v1/knowledge-bases/${kb}/search`)
  browserEvidence.controls.push(
    'real retrieval response held after route.fetch; browser cancellation then late release',
  )
  try {
    await page.getByRole('button', { name: zh.kb.runSearch, exact: true }).click()
    await delayed.committed
    await expect(page.getByRole('button', { name: zh.kb.cancelSearch, exact: true })).toBeVisible()
    await capture(
      page,
      info,
      'loading-retained-results',
      'same-query reload retains previous success with explicit loading status',
    )
    await page.getByRole('button', { name: zh.kb.cancelSearch, exact: true }).click()
    await expect(page.getByRole('searchbox', { name: zh.kb.queryPlaceholder })).toHaveValue('维护')
    await expect(page.locator('.kb-search-page')).toContainText(zh.kb.searchCancelledRetained)
  } finally {
    await delayed.release()
  }
  await expect(page.getByTestId('kb-search-hit')).toHaveCount(1)
  await page.goto(`/knowledge-bases/${kb}/search?q=LIMIT_TEST维护&mode=SEMANTIC`)
  await expect(page.locator('.kb-search-page').getByRole('alert')).toContainText('限流')
  await expect(page.getByRole('searchbox', { name: zh.kb.queryPlaceholder })).toHaveValue(
    'LIMIT_TEST维护',
  )
  const retried = page.waitForResponse((response) =>
    isApi(response.request(), `/api/v1/knowledge-bases/${kb}/search`, 'POST'),
  )
  await page
    .locator('.kb-search-page')
    .getByRole('alert')
    .getByRole('button', { name: zh.kb.retry, exact: true })
    .click()
  expect((await retried).status()).toBe(502)
  await capture(
    page,
    info,
    'real-fixture-rate-error',
    'local protocol 429 surfaced as backend error; input and retry preserved',
  )
  await page.getByRole('searchbox', { name: zh.kb.queryPlaceholder }).fill('维护')
  await select(page, zh.kb.searchMode, zh.kb.mode.KEYWORD)
  await page.getByRole('button', { name: zh.kb.runSearch, exact: true }).click()
  await expect(page.getByTestId('kb-search-hit')).toHaveCount(1)
  await expect(page.locator('.kb-search-page').getByRole('alert')).toHaveCount(0)
})

test.describe('viewer', () => {
  test.use({ role: 'VIEWER' })
  test('test_a1_a2_a4_viewer_reads_source_and_evidence_but_cannot_mutate', async ({
    signedIn: page,
    visualCatalog,
  }, info) => {
    const { kb, doc } = visualCatalog
    await openDocument(page, kb, doc)
    await expect(page.getByTestId('upload-input')).toBeDisabled()
    await expect(page.getByRole('button', { name: zh.kb.reprocess, exact: true })).toBeDisabled()
    await expect(page.getByTestId('kb-document-source')).toContainText('维护')
    await page.goto(`/knowledge-bases/${kb}/search?q=维护`)
    await page
      .getByTestId('kb-search-hit')
      .first()
      .getByRole('button', { name: zh.kb.viewEvidence, exact: true })
      .click()
    const reader = page.locator('.kb-evidence-reader')
    await expect(reader.getByTestId('kb-evidence-highlight')).toContainText('维护')
    await expect(
      reader.getByRole('button', { name: zh.kb.addManualReference, exact: true }),
    ).toBeDisabled()
    await expect(
      reader.getByRole('button', { name: zh.kb.reading.copy, exact: true }),
    ).toBeEnabled()
    await expect(reader).toContainText(zh.kb.linkReadonly)
    const download = page.waitForEvent('download')
    await reader.getByRole('button', { name: zh.kb.original, exact: true }).click()
    expect((await download).suggestedFilename()).toBe(doc.name)
    await capture(
      page,
      info,
      'viewer-source-permissions',
      'viewer reads/downloads retained source; upload, reprocess and manual-link writes denied in UI',
    )
  })
})

for (const viewport of [
  { width: 1440, height: 900 },
  { width: 1366, height: 768 },
  { width: 390, height: 844 },
]) {
  for (const theme of ['light', 'dark'] as const) {
    for (const locale of ['zh-CN', 'en-US'] as const) {
      test(`test_a1_a4_visual_keyboard_${viewport.width}_${theme}_${locale.replace('-', '_')}`, async ({
        signedIn: page,
        visualCatalog,
      }, info) => {
        const strings = locale === 'zh-CN' ? zh : en
        const { kb, doc } = visualCatalog
        await page.setViewportSize(viewport)
        // Override the login defaults for subsequent loads without changing product stores.
        await page.addInitScript(
          ({ locale, theme }) => {
            localStorage.setItem('kg-locale', locale)
            localStorage.setItem('kg-theme-mode', theme)
          },
          { locale, theme },
        )
        await page.goto(`/knowledge-bases/${kb}`)
        await expect(page.locator('html')).toHaveAttribute('lang', locale)
        expect(await page.locator('html').getAttribute('data-theme')).toBe(
          theme === 'dark' ? 'dark' : null,
        )
        await chooseFiles(page, [
          {
            name: 'keyboard-draft.txt',
            mimeType: 'text/plain',
            buffer: Buffer.from('键盘排队文件'),
          },
          { name: 'empty.txt', mimeType: 'text/plain', buffer: Buffer.alloc(0) },
        ])
        await page.getByTestId('upload-input').focus()
        await expect(page.getByTestId('upload-input')).toBeFocused()
        await capture(
          page,
          info,
          'upload-' + viewport.width + '-' + theme + '-' + locale,
          'mixed queue, visible keyboard focus and local invalid state',
        )
        await page
          .getByTestId('kb-batch-upload')
          .getByRole('button', { name: strings.kb.batch.clear, exact: true })
          .click()
        const trigger = page.getByRole('link', { name: doc.name, exact: true })
        await trigger.click()
        await expect(page.getByTestId('kb-document-source')).toBeVisible()
        const contentTab = page.getByRole('tab', {
          name: strings.kb.content.tab.content,
          exact: true,
        })
        await contentTab.focus()
        await page.keyboard.press('ArrowRight')
        await expect(
          page.getByRole('tab', { name: strings.kb.content.tab.tasks, exact: true }),
        ).toBeFocused()
        await page.keyboard.press('End')
        await expect(
          page.getByRole('tab', { name: strings.kb.content.tab.info, exact: true }),
        ).toBeFocused()
        await page.keyboard.press('Home')
        await expect(contentTab).toBeFocused()
        await expect(contentTab).toHaveAttribute('aria-selected', 'true')
        await page
          .getByTestId('kb-document-content')
          .locator('.document-chunk')
          .filter({ hasText: '设备维护' })
          .first()
          .click()
        await expect(page.getByTestId('kb-chunk-highlight')).toContainText('设备维护')
        await capture(
          page,
          info,
          'content-' + viewport.width + '-' + theme + '-' + locale,
          'tabs keyboard navigation, Unicode source and exact highlight',
        )
        await contentTab.focus()
        await page.keyboard.press('Escape')
        await expect(page.getByTestId('kb-document-content')).not.toBeVisible()
        await expect(trigger).toBeFocused()
        await page.goto(`/knowledge-bases/${kb}/search?q=维护&kind=answer&mode=HYBRID`)
        await expect(page.locator('.kb-quote').first()).toBeVisible()
        await page.getByRole('button', { name: strings.kb.advanced, exact: true }).click()
        await expect(
          page.getByRole('combobox', { name: strings.kb.retrieval.documentScope, exact: true }),
        ).toBeVisible()
        if (viewport.width === 390) {
          const field = page.locator('.kb-query-panel .ui-field').last()
          const label = await field.locator('.ui-field-label').boundingBox()
          const control = await field.locator('.ui-field-control').boundingBox()
          expect(control!.width).toBeGreaterThanOrEqual(250)
          expect(control!.y).toBeGreaterThanOrEqual(label!.y + label!.height)
        }
        const citationTrigger = page.locator('.kb-quote').first().getByRole('button').first()
        await citationTrigger.focus()
        await page.keyboard.press('Enter')
        const reader = page.locator('.kb-evidence-reader')
        await expect(reader).toBeVisible()
        await expect(page.getByRole('dialog')).toHaveCount(0)
        await expect(reader.locator('.kb-inspector-content')).toBeFocused()
        await expect(reader.getByTestId('kb-evidence-highlight')).toBeVisible()
        if (viewport.width === 390) await expect(page.locator('.kb-results')).not.toBeVisible()
        await capture(
          page,
          info,
          'evidence-' + viewport.width + '-' + theme + '-' + locale,
          'inline evidence, translated advanced controls; narrow reader replaces results, no modal or overflow',
        )
        await page.keyboard.press('Escape')
        await expect(reader).not.toBeVisible()
        await expect(citationTrigger).toBeFocused()
        await expect(page.locator('.kb-results')).toBeVisible()
      })
    }
  }
}
