import { mkdirSync, mkdtempSync } from 'node:fs'
import { join, resolve } from 'node:path'

import { defineConfig } from '@playwright/test'

import defaults from '../../playwright.config'

const variant = process.env.KG_ACCEPTANCE_ACCOUNT_VARIANT
if (variant !== 'registration-disabled' && variant !== 'development-reset')
  throw new Error('Set KG_ACCEPTANCE_ACCOUNT_VARIANT to registration-disabled or development-reset')
const root = resolve(import.meta.dirname, '../..')
const evidenceRoot = join(root, 'docs/acceptance-runs/2026-12-05/account-variants')
mkdirSync(evidenceRoot, { recursive: true })
const outputDir = mkdtempSync(join(evidenceRoot, variant + '-'))
const services = Array.isArray(defaults.webServer) ? defaults.webServer : []

export default defineConfig({
  ...defaults,
  testDir: '.',
  testMatch: 'account-coverage.browser.ts',
  grep:
    variant === 'registration-disabled'
      ? /test_register_real_disabled_configuration/
      : /test_forgot_real_(development_token|unknown_email)/,
  retries: 0,
  outputDir,
  globalTeardown: resolve(import.meta.dirname, '../global-teardown.ts'),
  webServer: services.map((service) => ({
    ...service,
    env: {
      ...service.env,
      KG_ALLOW_PUBLIC_REGISTRATION: variant === 'registration-disabled' ? 'false' : 'true',
      KG_EXPOSE_RESET_TOKEN: variant === 'development-reset' ? 'true' : 'false',
    },
  })),
})
