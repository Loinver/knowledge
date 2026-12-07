import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

import { defineConfig } from '@playwright/test'

import base from '../playwright.config'

const root = resolve(import.meta.dirname, '..')
// Workers load the configuration too. Share this run's generated directory,
// rather than creating a second database or probing our own running servers.
const directory =
  process.env.KG_IMPROVEMENTS_TEMP_DIR ?? mkdtempSync(join(tmpdir(), 'knowledge-e2e-improvements-'))
process.env.KG_IMPROVEMENTS_TEMP_DIR = directory
process.env.KG_E2E_TEMP_DIR = directory

const servers = Array.isArray(base.webServer) ? base.webServer : [base.webServer!]
export default defineConfig({
  ...base,
  testDir: '.',
  testMatch: 'knowledge-improvements.browser.ts',
  globalTeardown: './global-teardown.ts',
  outputDir: '../test-results/knowledge-improvements',
  reporter: [
    ['list'],
    ['html', { outputFolder: 'test-results/knowledge-improvements-report', open: 'never' }],
    ['json', { outputFile: 'test-results/knowledge-improvements.json' }],
  ],
  use: {
    ...base.use,
    baseURL: 'http://127.0.0.1:5213',
    viewport: { width: 1440, height: 900 },
    timezoneId: 'Asia/Shanghai',
    trace: 'on',
  },
  webServer: [
    {
      command: './server/.venv/bin/python e2e/knowledge-model-server.py',
      cwd: root,
      url: 'http://127.0.0.1:8134',
      env: { KG_E2E_TEMP_DIR: directory },
      reuseExistingServer: false,
      name: 'local model protocol fixture (not a real model)',
    },
    ...servers.map((server) => ({
      ...server,
      command: server.command.replaceAll('8123', '8153').replaceAll('5199', '5213'),
      url: server.url?.replaceAll('8123', '8153').replaceAll('5199', '5213'),
      reuseExistingServer: false,
      env: {
        ...server.env,
        KG_E2E_TEMP_DIR: directory,
        KG_DATABASE_URL: 'sqlite:///' + join(directory, 'metadata.sqlite'),
        KG_API_PROXY_TARGET: 'http://127.0.0.1:8153',
        KG_LLM_BASE_URL: '',
        KG_LLM_API_KEY: '',
        KG_LLM_MODEL: '',
        KG_EMBEDDING_BASE_URL: '',
        KG_EMBEDDING_API_KEY: '',
        KG_EMBEDDING_MODEL: '',
      },
    })),
  ],
})
