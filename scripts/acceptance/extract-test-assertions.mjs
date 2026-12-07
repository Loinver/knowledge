// Extract source witnesses only. This tool never decides business coverage or PASS.
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'

const require = createRequire(new URL('../../web/package.json', import.meta.url))
const ts = require('typescript')

const result = []
for (const path of process.argv.slice(2)) {
  const text = readFileSync(path, 'utf8')
  const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true)
  const fileTests = []
  const testRanges = []
  const sha = (value) => createHash('sha256').update(value).digest('hex')
  const line = (node) => source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1
  const walk = (node) => {
    if (
      ts.isCallExpression(node) &&
      ['test', 'browserTest'].includes(node.expression.getText(source))
    ) {
      const title = node.arguments[0]
      const body = node.arguments[1]
      if (title && body && (ts.isStringLiteral(title) || ts.isTemplateExpression(title))) {
        const escape = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        const titlePattern = ts.isTemplateExpression(title)
          ? '^' +
            escape(title.head.text) +
            title.templateSpans.map((span) => '.*' + escape(span.literal.text)).join('') +
            '$'
          : null
        const assertions = []
        const inspect = (item) => {
          if (ts.isExpressionStatement(item) && /\bexpect\b/.test(item.getText(source))) {
            assertions.push({
              path,
              line: line(item),
              end_line: source.getLineAndCharacterOfPosition(item.end).line + 1,
              code: item.getText(source),
            })
          } else ts.forEachChild(item, inspect)
        }
        inspect(body)
        testRanges.push([node.getStart(source), node.end])
        fileTests.push({
          path,
          title: ts.isStringLiteral(title) ? title.text : null,
          title_pattern: titlePattern,
          line: line(node),
          end_line: source.getLineAndCharacterOfPosition(node.end).line + 1,
          source_sha256: sha(text),
          test_body_sha256: sha(body.getText(source)),
          assertion_evidence: assertions,
        })
      }
    }
    ts.forEachChild(node, walk)
  }
  walk(source)
  let common = '',
    cursor = 0
  for (const [start, end] of testRanges.sort((a, b) => a[0] - b[0])) {
    common += text.slice(cursor, start) + '/* TEST_BODY */'
    cursor = end
  }
  common += text.slice(cursor)
  for (const item of fileTests) result.push({ ...item, common_source_sha256: sha(common) })
}
process.stdout.write(JSON.stringify(result, null, 2) + '\n')
