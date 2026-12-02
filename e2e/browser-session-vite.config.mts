import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import base from '../web/vite.config'

// Disposable certificate for the loopback TLS terminator. Playwright removes
// this directory together with the isolated metadata DB after the suite.
const directory = process.env.KG_E2E_TEMP_DIR!
const key = join(directory, 'loopback.key')
const cert = join(directory, 'loopback.crt')
execFileSync(
  'openssl',
  [
    'req',
    '-x509',
    '-newkey',
    'rsa:2048',
    '-nodes',
    '-days',
    '1',
    '-subj',
    '/CN=127.0.0.1',
    '-keyout',
    key,
    '-out',
    cert,
  ],
  { stdio: 'ignore' },
)

export default {
  ...base,
  server: {
    ...base.server,
    https: { key: readFileSync(key), cert: readFileSync(cert) },
    proxy: {
      '/api': { target: 'http://127.0.0.1:8123', changeOrigin: false, xfwd: true },
    },
  },
}
