import { spawn } from 'node:child_process'
import { mkdtemp, rm } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { createServer } from 'vite'

import viteConfig from './vite.config.mjs'

// This entry starts only a component fixture. Never load the application or E2E configs.
const root = fileURLToPath(new URL('../../', import.meta.url))
const require = createRequire(new URL('../../package.json', import.meta.url))
const artifacts = await mkdtemp(join(tmpdir(), 'knowledge-components-'))
let server
let child
let stopped = false
let killTimer
const stop = () => {
  stopped = true
  process.exitCode = 1
  if (!child || child.exitCode !== null || child.signalCode !== null || killTimer) return
  child.kill('SIGTERM')
  // Playwright normally closes its workers and browser on SIGTERM; bound a stuck CLI.
  killTimer = setTimeout(() => child.kill('SIGKILL'), 5_000)
  killTimer.unref()
}
process.once('SIGINT', stop)
process.once('SIGTERM', stop)

try {
  server = await createServer({
    ...viteConfig,
    configFile: false,
    cacheDir: join(artifacts, 'vite-cache'),
  })
  if (stopped) throw new Error('Component run interrupted during startup')
  await server.listen()
  if (stopped) throw new Error('Component run interrupted before tests')
  const address = server.httpServer.address()
  if (!address || typeof address === 'string') throw new Error('No component fixture port')
  const baseURL = `http://127.0.0.1:${address.port}`
  process.stdout.write(`Component fixture: ${baseURL}\nArtifacts: ${artifacts}\n`)
  child = spawn(
    process.execPath,
    [
      require.resolve('@playwright/test/cli'),
      'test',
      '--config=web/component-tests/playwright.config.ts',
      'ui-button.spec.ts',
      'ui-popconfirm.spec.ts',
      'owned-mutation.spec.ts',
      'validation-panel.spec.ts',
      ...process.argv.slice(2),
    ],
    {
      cwd: root,
      stdio: 'inherit',
      env: {
        ...process.env,
        KG_COMPONENT_BASE_URL: baseURL,
        KG_COMPONENT_ARTIFACTS: artifacts,
      },
    },
  )
  const code = await new Promise((resolve, reject) => {
    child.once('error', reject)
    child.once('exit', (code, signal) => resolve(signal ? 1 : (code ?? 1)))
  })
  process.exitCode = stopped ? 1 : code
} catch (error) {
  process.stderr.write(`${error.stack ?? error}\n`)
  process.exitCode = 1
} finally {
  clearTimeout(killTimer)
  await server?.close()
  await rm(join(artifacts, 'vite-cache'), { recursive: true, force: true })
  process.removeListener('SIGINT', stop)
  process.removeListener('SIGTERM', stop)
}
