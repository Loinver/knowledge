import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import test from 'node:test'

import { checkI18n } from '../check-i18n-keys.mjs'

const production = 'web/src/locales'
const prototype = 'web/prototypes/atlas-studio/locales'
const locales = ['zh-CN', 'en-US']

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'knowledge-i18n-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const put = (path, content) => {
    mkdirSync(dirname(join(root, path)), { recursive: true })
    writeFileSync(join(root, path), content)
  }
  const locale = (directory, name, messages) =>
    put(`${directory}/${name}.json`, JSON.stringify(messages))
  for (const name of locales) {
    locale(production, name, { common: { save: name } })
    locale(prototype, name, { p: { brand: { name } } })
  }
  put('web/src/main.ts', "import zh from './locales/zh-CN.json'\nt('common.save')\n")
  return { root, put, locale, check: () => checkI18n(root) }
}

test('test_separate_bilingual_pairs_accept_shared_production_keys', (t) => {
  const { check, put } = fixture(t)
  put('web/src/views/detail.vue', "<template>{{ t('common.save') }}</template>")
  put('web/src/model.ts', 'const p = { name: "Employee" }; export const name = p.name')
  assert.deepEqual(check(), { errors: [], productionKeys: 1, prototypeKeys: 1 })
})

for (const [name, directory] of [
  ['production', production],
  ['prototype', prototype],
]) {
  for (const missingLocale of locales) {
    test(`test_${name}_missing_${missingLocale.replace('-', '_')}_key_is_not_masked`, (t) => {
      const { locale, check } = fixture(t)
      const other = locales.find((value) => value !== missingLocale)
      const extra = { save: 'Save', missing: 'Missing' }
      locale(directory, other, name === 'prototype' ? { p: extra } : { common: extra })
      const errors = check().errors.join('\n')
      assert.ok(errors.includes(`${directory}: Missing in ${missingLocale}:`), errors)
      assert.match(errors, /missing/)
    })
  }
}

test('test_production_rejects_nested_and_flat_prototype_keys_in_either_locale', (t) => {
  const { locale, check } = fixture(t)
  for (const name of locales) {
    for (const leaked of [{ p: { title: 'Prototype' } }, { 'p.title': 'Prototype' }]) {
      locale(production, name, { common: { save: 'Save' }, ...leaked })
      assert.ok(
        check().errors.some((error) =>
          error.startsWith(`${production}/${name}.json: production resource must not contain`),
        ),
      )
    }
    locale(production, name, { common: { save: 'Save' } })
  }
})

test('test_prototype_cannot_override_production_namespaces_even_when_bilingual', (t) => {
  const { locale, check } = fixture(t)
  for (const name of locales) {
    locale(prototype, name, { p: { title: 'Prototype' }, common: { save: 'Override' } })
  }
  const errors = check().errors
  assert.equal(
    errors.filter((error) => error.includes('must only contain the p namespace')).length,
    2,
  )
})

test('test_invalid_or_empty_resource_does_not_pass_as_a_complete_locale', (t) => {
  const { locale, put, check } = fixture(t)
  for (const value of [null, [], {}, { p: {} }, { p: 'Wrong shape' }, { p: { title: 1 } }]) {
    for (const name of locales) locale(prototype, name, value)
    assert.ok(check().errors.length > 0, JSON.stringify(value))
  }
  put(`${prototype}/en-US.json`, '{broken')
  assert.ok(check().errors.some((error) => error.startsWith(`${prototype}/en-US.json:`)))
})

test('test_missing_resource_fails_with_its_path', (t) => {
  const { root, check } = fixture(t)
  rmSync(join(root, prototype, 'en-US.json'))
  assert.ok(check().errors.some((error) => error.startsWith(`${prototype}/en-US.json:`)))
})

test('test_production_rejects_static_and_dynamic_prototype_translation_keys', (t) => {
  const { put, check } = fixture(t)
  for (const source of [
    "t('p.brand.name')",
    'i18n.global.te("p.brand.name")',
    "const key = 'p.brand.name'; translate(key)",
    't(`p.route.${name}`)',
    "<template>{{ $t('p.brand.name') }}</template>",
    "tm('p')",
  ]) {
    put('web/src/views/leak.vue', `\n${source}`)
    assert.ok(
      check().errors.includes(
        'web/src/views/leak.vue:2: production source references the p namespace',
      ),
      source,
    )
  }
})

test('test_production_rejects_prototype_imports_and_reexports', (t) => {
  const { put, check } = fixture(t)
  for (const source of [
    "import messages from '../prototypes/atlas-studio/locales/en-US.json'",
    "export { messages } from '../prototypes/atlas-studio/locales'",
    "import('../prototypes/atlas-studio/locales/en-US.json')",
    "require('../prototypes/atlas-studio/locales/en-US.json')",
    "new URL('../prototypes/atlas-studio/locales/en-US.json', import.meta.url)",
    "import messages from '@/../prototypes/atlas-studio/locales/en-US.json'",
    "import messages from '../prototypes/atlas-studio/locales/en-US.json?raw'",
    "import '../prototypes/atlas-studio/main'",
  ]) {
    put('web/src/main.ts', source)
    assert.ok(
      check().errors.some((error) => error.includes('imports prototype resource')),
      source,
    )
  }
})

test('test_cli_uses_script_root_and_exits_nonzero_for_boundary_failure', (t) => {
  const { root, put, locale } = fixture(t)
  put('scripts/check-i18n-keys.mjs', '')
  const script = join(root, 'scripts/check-i18n-keys.mjs')
  copyFileSync(new URL('../check-i18n-keys.mjs', import.meta.url), script)
  const run = () => spawnSync(process.execPath, [script], { cwd: tmpdir(), encoding: 'utf8' })
  const valid = run()
  assert.equal(valid.status, 0, valid.stderr)
  assert.match(valid.stdout, /production 1, prototype 1 keys in both locales/)
  locale(production, 'en-US', { common: { save: 'Save' }, p: { title: 'Leaked' } })
  const invalid = run()
  assert.equal(invalid.status, 1)
  assert.match(invalid.stderr, /production resource must not contain prototype key p/)
  assert.doesNotMatch(invalid.stdout, /OK/)
})
