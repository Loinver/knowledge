import { mkdtempSync, mkdirSync, realpathSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve, join, basename, sep } from 'node:path'

import { defineConfig } from '@playwright/test'

const root = resolve(import.meta.dirname, '../..')
const inheritedDirectory = process.env.KG_ACCEPTANCE_TEMP_DIR
const directory = inheritedDirectory ?? mkdtempSync(join(tmpdir(), 'knowledge-acceptance-'))
const marker = join(directory, '.knowledge-acceptance-owned')
if (!inheritedDirectory) writeFileSync(marker, 'knowledge full acceptance\n')
if (
  !realpathSync(directory).startsWith(realpathSync(tmpdir()) + sep) ||
  !basename(directory).startsWith('knowledge-acceptance-') ||
  !existsSync(marker)
)
  throw new Error('Expected an owned temporary acceptance directory')
const evidenceRoot = resolve(root, 'docs/acceptance-runs/2026-12-05/real-ui')
mkdirSync(evidenceRoot, { recursive: true })
const evidence = process.env.KG_ACCEPTANCE_EVIDENCE_DIR ?? mkdtempSync(join(evidenceRoot, 'run-'))
if (!realpathSync(evidence).startsWith(realpathSync(evidenceRoot) + sep))
  throw new Error('Expected a unique acceptance evidence directory')
process.env.KG_ACCEPTANCE_EVIDENCE_DIR = evidence
process.env.KG_E2E_TEMP_DIR = directory
process.env.KG_ACCEPTANCE_TEMP_DIR = directory
process.env.KG_ACCEPTANCE_SOURCE_DIR = resolve(root, 'docs/acceptance-runs/2026-12-05/sources')
const env = {
  KG_ENVIRONMENT: 'development',
  KG_CREATE_TABLES_ON_STARTUP: 'true',
  KG_DATABASE_URL: `sqlite:///${join(directory, 'metadata.sqlite')}`,
  KG_E2E_TEMP_DIR: directory,
  KG_ALLOW_PUBLIC_REGISTRATION: 'true',
  KG_EXPOSE_RESET_TOKEN: 'false',
  KG_BROWSER_SESSION_ORIGIN: '',
  VITE_BROWSER_SESSION: 'false',
  KG_PASSWORD_ITERATIONS: '1000',
  KG_API_PROXY_TARGET: 'http://127.0.0.1:8143',
  KG_LLM_BASE_URL: '',
  KG_LLM_API_KEY: '',
  KG_LLM_MODEL: '',
  KG_EMBEDDING_BASE_URL: '',
  KG_EMBEDDING_API_KEY: '',
  KG_EMBEDDING_MODEL: '',
}

export default defineConfig({
  testDir: '.',
  testMatch: 'real-knowledge.browser.ts',
  workers: 1,
  retries: 0,
  timeout: 240_000,
  expect: { timeout: 10_000 },
  outputDir: join(evidence, 'output'),
  reporter: [['list'], ['json', { outputFile: join(evidence, 'results.json') }]],
  use: {
    baseURL: 'http://127.0.0.1:5219',
    browserName: 'chromium',
    locale: 'zh-CN',
    viewport: { width: 1440, height: 960 },
    actionTimeout: 10_000,
    navigationTimeout: 15_000,
    trace: 'on',
    screenshot: 'only-on-failure',
  },
  // Preserve the uniquely created metadata DB for this acceptance's evidence.
  // No teardown deletes any caller-supplied path or developer database.
  webServer: [
    {
      command: './.venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8143',
      cwd: join(root, 'server'),
      url: 'http://127.0.0.1:8143/api/v1/health',
      env,
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      command: './node_modules/.bin/vite --host 127.0.0.1 --port 5219 --strictPort',
      cwd: join(root, 'web'),
      url: 'http://127.0.0.1:5219/login',
      env,
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
})
