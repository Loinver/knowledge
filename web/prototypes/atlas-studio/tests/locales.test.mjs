import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

import { createI18n } from 'vue-i18n'

const require = createRequire(import.meta.url)
const { build } = createRequire(require.resolve('vite'))('esbuild')

async function fixture() {
  const result = await build({
    entryPoints: [fileURLToPath(new URL('../locales/index.ts', import.meta.url))],
    tsconfig: fileURLToPath(new URL('../tsconfig.json', import.meta.url)),
    bundle: true,
    platform: 'node',
    format: 'esm',
    write: false,
  })
  return import(
    `data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}`
  )
}

function resource(path) {
  return JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'))
}

test('test_prototype_merge_preserves_all_public_messages_and_isolated_p_resources', async () => {
  const { messages } = await fixture()
  for (const locale of ['zh-CN', 'en-US']) {
    const production = resource(`../../../src/locales/${locale}.json`)
    const prototype = resource(`../locales/${locale}.json`)
    const { p, ...publicMessages } = messages[locale]
    assert.equal(Object.hasOwn(production, 'p'), false)
    assert.deepEqual(Object.keys(prototype), ['p'])
    assert.deepEqual(publicMessages, production)
    assert.deepEqual(p, prototype.p)
  }
})

test('test_both_locales_resolve_public_and_prototype_keys_without_fallback', async () => {
  const { messages } = await fixture()
  const i18n = createI18n({ legacy: false, locale: 'zh-CN', fallbackLocale: false, messages })
  for (const locale of ['zh-CN', 'en-US']) {
    i18n.global.locale.value = locale
    assert.equal(i18n.global.t('common.save'), messages[locale].common.save)
    assert.equal(i18n.global.t('p.brand.name'), messages[locale].p.brand.name)
    assert.ok(i18n.global.te('p.assets.search'))
  }
  i18n.dispose()
})
