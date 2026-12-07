import { expect, test as base } from '@playwright/test'

import type { ComponentDriver } from '../fixture/driver'

type Component = ComponentDriver & {
  mount(kind: 'button' | 'popconfirm' | 'owned-mutation' | 'validation'): Promise<void>
}

export const test = base.extend<{ component: Component }>({
  component: async ({ page, baseURL }, use) => {
    const errors: string[] = []
    const blocked: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    await page.route('**/*', async (route) => {
      const request = route.request()
      const url = new URL(request.url())
      const validationPanel = url.pathname.endsWith(
        '/src/views/ontology/designer/components/ValidationPanel.vue',
      )
      if (
        url.origin !== baseURL ||
        request.method() !== 'GET' ||
        ['fetch', 'xhr'].includes(request.resourceType()) ||
        (/^\/api(?:\/|$)|\/src\/(?:views|api|router|stores)\//.test(url.pathname) &&
          !validationPanel)
      ) {
        blocked.push(request.url())
        await route.abort('blockedbyclient')
      } else await route.continue()
    })
    try {
      await use({
        mount: async (kind) => {
          // The fixture loads the selected component with a dynamic import. Its
          // cold Vite compilation can continue after the page load event. This
          // isolated surface has no API, polling or HMR; wait for those modules
          // to finish before applying the unchanged readiness assertion.
          await page.goto(`/?component=${kind}`, { waitUntil: 'networkidle' })
          await page.waitForFunction(() => Boolean(window.qaComponent))
        },
        update: (props) => page.evaluate((props) => window.qaComponent.update(props), props),
        settle: (index, outcome, value) =>
          page.evaluate(
            ({ index, outcome, value }) => window.qaComponent.settle(index, outcome, value),
            { index, outcome, value },
          ),
        unmount: () => page.evaluate(() => window.qaComponent.unmount()),
      })
    } finally {
      expect(blocked, 'Only isolated components; no API, application or external network').toEqual(
        [],
      )
      expect(errors, 'No uncaught browser errors are allowed').toEqual([])
    }
  },
})

export { expect } from '@playwright/test'
