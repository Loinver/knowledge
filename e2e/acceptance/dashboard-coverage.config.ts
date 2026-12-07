import { existsSync, readdirSync, readFileSync, realpathSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join, resolve, sep } from 'node:path'

import { defineConfig } from '@playwright/test'

import defaults from '../../playwright.config'

// The tests live in the shared checkout; both products always run from the approved snapshot.
const productRoot = resolve(import.meta.dirname, '../..')
const revision = '1f91d90e46a7d36f892184d8bce4d8c1a8241ee5'
const manifest = JSON.parse(readFileSync(join(productRoot, '.knowledge-acceptance-owned'), 'utf8'))
if (manifest.revision !== revision)
  throw new Error('Dashboard acceptance snapshot revision mismatch')

// Never reuse or empty an existing development/acceptance metadata database.
const directory = realpathSync(process.env.KG_E2E_TEMP_DIR!)
const isWorker = process.env.TEST_WORKER_INDEX !== undefined
if (
  !directory.startsWith(realpathSync(tmpdir()) + sep) ||
  !/^knowledge-e2e-/.test(basename(directory)) ||
  (isWorker
    ? process.env.KG_DASHBOARD_COVERAGE_DIRECTORY !== directory
    : existsSync(join(directory, 'metadata.sqlite')) || readdirSync(directory).length !== 0)
)
  throw new Error('Dashboard coverage requires a NEW knowledge-e2e- directory with no metadata DB')
// Playwright workers reload this config after the coordinator has started its own API.
// This process-scoped marker is inherited by workers, never written to global configuration.
if (!isWorker) process.env.KG_DASHBOARD_COVERAGE_DIRECTORY = directory

const servers = Array.isArray(defaults.webServer) ? defaults.webServer : [defaults.webServer!]

export default defineConfig({
  ...defaults,
  testDir: '.',
  testMatch: 'dashboard-coverage.browser.ts',
  workers: 1,
  retries: 0,
  timeout: 480_000,
  globalTeardown: resolve(import.meta.dirname, '../global-teardown.ts'),
  outputDir: resolve(import.meta.dirname, '../../test-results/dashboard-coverage'),
  webServer: servers.map((server) => ({
    ...server,
    cwd: join(productRoot, basename(server.cwd!)),
    reuseExistingServer: false,
  })),
})
