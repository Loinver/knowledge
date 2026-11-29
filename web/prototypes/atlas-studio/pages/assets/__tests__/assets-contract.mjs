/* eslint-disable no-console -- Command-line checks report their verification results. */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'

import { compileScript, compileStyle, compileTemplate, parse } from '@vue/compiler-sfc'

const directory = fileURLToPath(new URL('../', import.meta.url))
const messages = Object.fromEntries(
  [
    ['zh', 'zh-CN'],
    ['en', 'en-US'],
  ].map(([key, locale]) => [
    key,
    JSON.parse(
      fs.readFileSync(
        new URL(`../../../../../src/locales/${locale}.json`, import.meta.url),
        'utf8',
      ),
    ).p.assets,
  ]),
)
function flatten(value, prefix = '') {
  return Object.entries(value).flatMap(([key, item]) => {
    const path = prefix ? `${prefix}.${key}` : key
    return typeof item === 'object' ? flatten(item, path) : [path]
  })
}
const zhKeys = flatten(messages.zh).sort()
assert.deepEqual(zhKeys, flatten(messages.en).sort(), 'Chinese and English keys match')
const checkedFiles = []
for (const file of fs.readdirSync(directory).filter((name) => name.endsWith('.vue'))) {
  const filename = directory + file
  const source = fs.readFileSync(filename, 'utf8')
  const parsed = parse(source, { filename })
  assert.deepEqual(parsed.errors, [], `${file}: parse`)
  const script = compileScript(parsed.descriptor, { id: file })
  const template = compileTemplate({
    id: file,
    filename,
    source: parsed.descriptor.template.content,
    compilerOptions: { bindingMetadata: script.bindings },
  })
  assert.deepEqual(template.errors, [], `${file}: template compilation`)
  for (const style of parsed.descriptor.styles)
    assert.deepEqual(
      compileStyle({ filename, id: file, source: style.content, scoped: true }).errors,
      [],
      `${file}: scoped CSS`,
    )
  for (const match of source.matchAll(/(?:t|te)\(['"]p\.assets\.([\w.-]+)['"]/g))
    assert.ok(zhKeys.includes(match[1]), `${file}: missing static message ${match[1]}`)
  assert.ok(!/font-size:\s*(?:[0-9]|1[01])px/.test(source), `${file}: no sub-12px text`)
  checkedFiles.push(file)
}
console.log(
  JSON.stringify(
    {
      result: 'PASS',
      checkedFiles,
      bilingualKeys: zhKeys.length,
      scope: 'SFC parse/script/template/style, static messages, locale parity, font floor',
    },
    null,
    2,
  ),
)
