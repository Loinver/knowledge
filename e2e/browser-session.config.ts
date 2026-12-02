import { defineConfig } from '@playwright/test'

import base from '../playwright.config'

const origin = 'https://127.0.0.1:5199'
const [api, web] = Array.isArray(base.webServer) ? base.webServer : []
const rollback = process.env.KG_E2E_SESSION_ROLLBACK === '1'

export default defineConfig({
  ...base,
  testDir: '.',
  testMatch: 'browser-session.browser.ts',
  grep: rollback ? /legacy rollback/ : undefined,
  grepInvert: rollback ? undefined : /legacy rollback/,
  globalTeardown: './global-teardown.ts',
  use: { ...base.use, baseURL: origin, ignoreHTTPSErrors: true, trace: 'off', screenshot: 'off' },
  webServer: [
    { ...api, env: { ...api.env, KG_BROWSER_SESSION_ORIGIN: origin } },
    {
      ...web,
      command: web.command + ' --config ../e2e/browser-session-vite.config.mts',
      env: { ...web.env, VITE_BROWSER_SESSION: String(!rollback) },
      url: origin + '/login',
      ignoreHTTPSErrors: true,
    },
  ],
})
