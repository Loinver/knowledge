import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { test } from 'node:test'
import { gzipSync } from 'node:zlib'

import { checkBudget, measureBuild, ROUTES, validateBudget } from '../check-web-budget.mjs'

const webRoot = resolve('/tmp/web-budget-fixture/web')
function output(root = webRoot) {
  const chunk = (fileName, source, code, imports = [], dynamicImports = [], isEntry = false) => ({
    type: 'chunk',
    fileName,
    facadeModuleId: source ? resolve(root, source) : null,
    code,
    imports,
    dynamicImports,
    isEntry,
  })
  return {
    output: [
      chunk('entry.js', 'index.html', '入口🌐', ['left.js', 'right.js'], ['lazy.js'], true),
      chunk('left.js', null, 'left', ['shared.js']),
      chunk('right.js', null, 'right', ['shared.js']),
      chunk('shared.js', null, 'shared', ['left.js']),
      chunk('lazy.js', null, 'dynamic only'),
      ...Object.entries(ROUTES).map(([name, source]) =>
        chunk(`${name}.js`, source, name, ['shared.js'], ['lazy.js']),
      ),
      { type: 'asset', fileName: 'style.css', source: 'ignored' },
    ],
  }
}
const budget = () =>
  JSON.parse(readFileSync(new URL('../web-performance-budget.json', import.meta.url), 'utf8'))

test('test_static_closure_deduplicates_diamond_and_cycle_and_excludes_dynamic_imports', () => {
  const report = measureBuild(output(), webRoot)
  assert.deepEqual(report.entryStaticClosure.files, [
    'entry.js',
    'left.js',
    'right.js',
    'shared.js',
  ])
  assert.equal(report.entryStaticClosure.count, 4)
  const bytes = ['入口🌐', 'left', 'right', 'shared']
  assert.equal(
    report.entryStaticClosure.rawBytes,
    bytes.reduce((sum, code) => sum + Buffer.byteLength(code, 'utf8'), 0),
  )
  assert.equal(
    report.entryStaticClosure.gzipBytes,
    bytes.reduce((sum, code) => sum + gzipSync(Buffer.from(code)).length, 0),
  )
  assert.equal(report.allJavaScript.count, 8)
  assert.ok(report.allJavaScript.files.includes('lazy.js'))
  for (const route of report.routeChunks) {
    assert.deepEqual(route.staticClosure.files, [`${route.name}.js`, 'left.js', 'shared.js'].sort())
  }
})

test('test_multibyte_metrics_use_utf8_and_per_file_gzip', () => {
  const report = measureBuild(output(), webRoot)
  assert.equal(report.entry.rawBytes, 10)
  assert.notEqual(report.entry.rawBytes, '入口🌐'.length)
  assert.equal(report.entry.gzipBytes, gzipSync(Buffer.from('入口🌐', 'utf8')).length)
  assert.equal(
    report.allJavaScript.rawBytes,
    report.chunks.reduce((sum, item) => sum + item.rawBytes, 0),
  )
  assert.equal(
    report.allJavaScript.gzipBytes,
    report.chunks.reduce((sum, item) => sum + item.gzipBytes, 0),
  )
  assert.match(report.chunks[0].sha256, /^[a-f0-9]{64}$/)
  assert.deepEqual(measureBuild(output(), webRoot), report)
})

test('test_missing_entry_route_static_dependency_or_build_output_fails', () => {
  assert.throws(() => measureBuild(undefined, webRoot), /Missing Vite build output/)
  for (const [file, pattern] of [
    ['entry.js', /Expected one entry/],
    ['shared.js', /Missing static dependency/],
    ['DesignerPage.js', /Expected one route chunk for DesignerPage/],
  ]) {
    const fixture = output()
    fixture.output = fixture.output.filter((item) => item.fileName !== file)
    assert.throws(() => measureBuild(fixture, webRoot), pattern)
  }
  const fixture = output()
  fixture.output[0].facadeModuleId = resolve(webRoot, 'other.html')
  assert.throws(() => measureBuild(fixture, webRoot), /Missing web\/index.html/)
  const duplicate = output()
  duplicate.output.push(duplicate.output[1])
  assert.throws(() => measureBuild(duplicate, webRoot), /Duplicate chunk/)
})

test('test_budget_excess_fails_and_exact_limit_passes', () => {
  const report = measureBuild(output(), webRoot)
  const config = budget()
  assert.equal(checkBudget(report, config).status, 'PASS')
  config.limits.entry.rawBytes = report.entry.rawBytes
  assert.equal(checkBudget(report, config).status, 'PASS')
  config.limits.entry.rawBytes--
  config.limits.routeChunks.GraphBrowsePage.staticClosure.gzipBytes = 1
  assert.deepEqual(checkBudget(report, config), {
    status: 'FAIL',
    violations: [
      { metric: 'entry.rawBytes', actual: 10, limit: 9 },
      {
        metric: 'GraphBrowsePage.staticClosure.gzipBytes',
        actual: report.routeChunks[2].staticClosure.gzipBytes,
        limit: 1,
      },
    ],
  })
  delete report.entry
  assert.throws(() => checkBudget(report, config), /Missing or invalid measurement/)
  const missingRoute = measureBuild(output(), webRoot)
  missingRoute.routeChunks.pop()
  assert.throws(() => checkBudget(missingRoute, config), /Missing or duplicate route measurement/)
})

test('test_invalid_budget_schema_fails_instead_of_silently_disabling_limits', () => {
  assert.equal(validateBudget(budget()).schemaVersion, 1)
  for (const change of [
    (config) => {
      config.schemaVersion = 2
    },
    (config) => {
      delete config.limits.entry
    },
    (config) => {
      config.limits.extra = {}
    },
    (config) => {
      delete config.limits.routeChunks.DesignerPage
    },
    (config) => {
      config.limits.routeChunks.GraphBrowsePage.chunk = {}
    },
    (config) => {
      config.baseline.date = '2026-02-30'
    },
    (config) => {
      config.baseline.node = '22'
    },
    ...[0, -1, 1.5, '10', null, Infinity].map((value) => (config) => {
      config.limits.entry.gzipBytes = value
    }),
  ]) {
    const config = budget()
    change(config)
    assert.throws(() => validateBudget(config), /Invalid budget/)
  }
})

test('test_cli_uses_web_local_vite_write_false_preserves_dist_and_exits_nonzero_on_failure', (t) => {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'knowledge-web-budget-')))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const put = (path, value) => {
    const target = join(root, path)
    mkdirSync(dirname(target), { recursive: true })
    writeFileSync(target, value)
  }
  put('scripts/check-web-budget.mjs', '')
  copyFileSync(
    new URL('../check-web-budget.mjs', import.meta.url),
    join(root, 'scripts/check-web-budget.mjs'),
  )
  put('scripts/web-performance-budget.json', JSON.stringify(budget()))
  put('web/package.json', '{"type":"module"}')
  put('web/vite.config.ts', '')
  put('web/dist/sentinel', 'existing dist')
  put('web/fixture.json', JSON.stringify(output(join(root, 'web'))))
  put('web/node_modules/vite/package.json', '{"type":"module","exports":"./index.mjs"}')
  put(
    'web/node_modules/vite/index.mjs',
    `
    import assert from 'node:assert/strict'
    import { readFileSync } from 'node:fs'
    export const version = 'fixture'
    export async function build(config) {
      assert.equal(config.mode, 'production')
      assert.equal(config.build.write, false)
      assert.equal(config.build.emptyOutDir, false)
      assert.equal(config.build.watch, null)
      assert.equal(config.configLoader, 'runner')
      return JSON.parse(readFileSync(config.root + '/fixture.json', 'utf8'))
    }
  `,
  )
  const run = (...args) =>
    spawnSync(process.execPath, [join(root, 'scripts/check-web-budget.mjs'), ...args], {
      cwd: tmpdir(),
      encoding: 'utf8',
    })
  const passed = run()
  assert.equal(passed.status, 0, passed.stderr)
  assert.equal(JSON.parse(passed.stdout).status, 'PASS')
  // macOS /tmp aliases and explicit launcher symlinks must execute the CLI too.
  const alias = join(root, 'scripts/cli-alias.mjs')
  symlinkSync('check-web-budget.mjs', alias)
  const viaAlias = spawnSync(process.execPath, [alias], { encoding: 'utf8' })
  assert.equal(viaAlias.status, 0, viaAlias.stderr)
  assert.equal(JSON.parse(viaAlias.stdout).status, 'PASS')
  const config = budget()
  config.limits.entry.rawBytes = 1
  put('scripts/web-performance-budget.json', JSON.stringify(config))
  const failed = run()
  assert.equal(failed.status, 1)
  assert.equal(JSON.parse(failed.stdout).violations[0].metric, 'entry.rawBytes')
  put('scripts/web-performance-budget.json', '{}')
  const invalid = run()
  assert.equal(invalid.status, 1)
  assert.match(invalid.stderr, /Invalid budget schema/)
  assert.equal(JSON.parse(invalid.stdout).status, 'FAIL')
  const absent = run('--budget', join(root, 'absent.json'))
  assert.equal(absent.status, 1)
  assert.match(absent.stderr, /ENOENT/)
  assert.equal(readFileSync(join(root, 'web/dist/sentinel'), 'utf8'), 'existing dist')
})
