import { defineConfig } from '@playwright/test'

const baseURL = process.env.KG_COMPONENT_BASE_URL
const artifacts = process.env.KG_COMPONENT_ARTIFACTS
if (!baseURL || !artifacts) throw new Error('Use the explicit pnpm test:components entry')

// Deliberately independent of playwright.config.ts and all e2e/ fixtures and services.
export default defineConfig({
  testDir: './specs',
  testMatch: [
    'ui-button.spec.ts',
    'ui-popconfirm.spec.ts',
    'owned-mutation.spec.ts',
    'validation-panel.spec.ts',
  ],
  outputDir: `${artifacts}/results`,
  workers: 1,
  fullyParallel: false,
  retries: 0,
  timeout: 15_000,
  globalTimeout: 120_000,
  expect: { timeout: 3_000 },
  reporter: 'list',
  use: {
    baseURL,
    browserName: 'chromium',
    headless: true,
    serviceWorkers: 'block',
    actionTimeout: 3_000,
    navigationTimeout: 10_000,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
})
