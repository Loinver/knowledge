// Parse/transpile owned E2E files. This is a syntax check, not semantic tsc or E2E.
import { readFileSync, readdirSync } from 'node:fs'
import { createRequire } from 'node:module'

const require = createRequire(new URL('../../web/package.json', import.meta.url))
const ts = require('typescript')
const files = readdirSync('e2e/acceptance').filter((name) => name.endsWith('.ts'))
const errors = []
for (const name of files) {
  const path = `e2e/acceptance/${name}`
  const result = ts.transpileModule(readFileSync(path, 'utf8'), {
    fileName: path,
    reportDiagnostics: true,
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
  })
  for (const diagnostic of result.diagnostics ?? []) {
    if (diagnostic.category === ts.DiagnosticCategory.Error)
      errors.push({ path, message: ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n') })
  }
}
process.stdout.write(
  JSON.stringify({ scope: 'SYNTAX_ONLY', files: files.length, errors }, null, 2) + '\n',
)
process.exitCode = errors.length ? 1 : 0
