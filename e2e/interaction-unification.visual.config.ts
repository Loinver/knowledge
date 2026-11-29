import { defineConfig } from '@playwright/test'

import config from './design-system-visual.config'

export default defineConfig({
  ...config,
  testMatch: 'interaction-unification.visual.browser.ts',
})
