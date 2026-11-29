import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

import { build } from 'vite'

const configFile = fileURLToPath(new URL('./vite.config.mjs', import.meta.url))
const reviewDirectory = new URL(
  '../../../docs/design-system/exploration-2026-11-27/',
  import.meta.url,
)
await build({ configFile })

let html = await readFile(new URL('preview/index.html', reviewDirectory), 'utf8')
const script = html.match(/<script\b[^>]*\bsrc="([^"]+)"[^>]*><\/script>/)
const stylesheet = html.match(/<link\b[^>]*\brel="stylesheet"[^>]*\bhref="([^"]+)"[^>]*>/)
if (!script || !stylesheet) throw new Error('Expected one script and stylesheet in preview')

const javascript = await readFile(new URL(script[1], new URL('preview/', reviewDirectory)), 'utf8')
const css = await readFile(new URL(stylesheet[1], new URL('preview/', reviewDirectory)), 'utf8')
html = html.replace(
  script[0],
  () => `<script type="module">${javascript.replaceAll('</script', '<\\/script')}</script>`,
)
html = html.replace(stylesheet[0], () => `<style>${css.replaceAll('</style', '<\\/style')}</style>`)
html = html.replace(
  '<html',
  '<!-- Isolated design prototype. All business records are demonstration fixtures; no API writes. -->\n<html',
)
await writeFile(new URL('prototype.html', reviewDirectory), html)
process.stdout.write(
  `Standalone review prototype: ${fileURLToPath(new URL('prototype.html', reviewDirectory))}\n`,
)
