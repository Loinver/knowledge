import { mkdirSync, mkdtempSync } from 'node:fs'
import { join, resolve } from 'node:path'

import { defineConfig } from '@playwright/test'

import browserSession from '../browser-session.config'

const root = resolve(import.meta.dirname, '../..')
const evidenceRoot = join(root, 'docs/acceptance-runs/2026-12-05/account-variants')
mkdirSync(evidenceRoot, { recursive: true })

export default defineConfig({
  ...browserSession,
  testDir: '.',
  testMatch: 'account-coverage.browser.ts',
  grep: /test_https_missing_locks/,
  grepInvert: undefined,
  retries: 0,
  outputDir: mkdtempSync(join(evidenceRoot, 'https-')),
  globalTeardown: resolve(import.meta.dirname, '../global-teardown.ts'),
  use: { ...browserSession.use, trace: 'retain-on-failure', screenshot: 'only-on-failure' },
})
