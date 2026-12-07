import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

import { defineConfig } from '@playwright/test'

import defaults from '../../playwright.config'

const root = resolve(import.meta.dirname, '../..')
const owned = JSON.parse(readFileSync(join(root, '.knowledge-acceptance-owned'), 'utf8'))
if (owned.revision !== '1f91d90e46a7d36f892184d8bce4d8c1a8241ee5')
  throw new Error('Run supplemental acceptance from the fixed snapshot created by snapshot.py')

export default defineConfig({
  ...defaults,
  testDir: '..',
  testMatch: [
    'workspace-role',
    'entry',
    'account',
    'semantic-asset',
    'graph',
    'integration',
    'document',
    'governance',
    'ontology',
  ].map((name) => `acceptance/${name}-coverage.browser.ts`),
  globalTeardown: resolve(import.meta.dirname, '../global-teardown.ts'),
  retries: 0,
})
