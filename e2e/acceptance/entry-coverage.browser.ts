import { expect, settleApi, test } from '../ui-redesign-fixtures'

import {
  ENTRY_CASES,
  entryTitle,
  exerciseEntry,
  localId,
  prepareEntry,
  prepareIdentity,
} from './entry-coverage-support'

test.use({
  locale: 'zh-CN',
  viewport: { width: 1440, height: 900 },
  storageState: { cookies: [], origins: [] },
})

test.describe('entry-coverage', () => {
  test.afterEach(async ({ evidence }, info) => {
    await info.attach('pending-request-diagnostics', {
      body: JSON.stringify(
        [...evidence.pending].map((request) => ({
          method: request.method(),
          path: new URL(request.url()).pathname,
        })),
      ),
      contentType: 'application/json',
    })
  })
  test.beforeEach(async ({}, info) => {
    expect(
      info.outputDir.replaceAll('\\', '/'),
      'Use --output under the durable acceptance evidence directory',
    ).toContain('/docs/acceptance-runs/2026-12-05/')
    info.annotations.push({
      type: 'coverage-scope',
      description: 'PAGE_SMOKE_ONLY: entry does not prove every business action (matrix E2).',
    })
  })

  for (const entry of ENTRY_CASES) {
    for (const role of entry.roles) {
      if (role === 'ANONYMOUS') {
        test(entryTitle(entry, role), async ({ page, evidence }, info) => {
          info.annotations.push({ type: 'scenario', description: localId(entry) })
          // New empty browser context, no storage mutation, fake identity or successful API mock.
          await exerciseEntry(page, entry, role, {}, evidence, info)
        })
      } else {
        test(entryTitle(entry, role), async ({ page, identity, evidence }, info) => {
          info.annotations.push({ type: 'scenario', description: localId(entry) })
          const seed = await test.step('S1: prepare independently owned real objects', () =>
            prepareEntry(identity.api, entry))
          const actor =
            await test.step('S2: log in through the browser and verify the real role', () =>
              prepareIdentity(identity.api, page, role))
          await settleApi(page, evidence)
          await exerciseEntry(page, entry, role, seed, evidence, info, actor)
        })
      }
    }
  }
})
