import { createHash } from 'node:crypto'
import { realpathSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { dirname, relative, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { gzipSync } from 'node:zlib'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
export const ROUTES = {
  DesignerPage: 'src/views/ontology/designer/DesignerPage.vue',
  MappingWorkbenchPage: 'src/views/data-integration/mapping/MappingWorkbenchPage.vue',
  GraphBrowsePage: 'src/views/graph/browse/GraphBrowsePage.vue',
}

export async function buildWeb(webRoot = resolve(root, 'web')) {
  // Resolve the installed web dependency, never a global or downloaded Vite.
  const require = createRequire(resolve(webRoot, 'package.json'))
  const { build, version } = await import(pathToFileURL(require.resolve('vite')).href)
  const result = await build({
    root: webRoot,
    configFile: resolve(webRoot, 'vite.config.ts'),
    configLoader: 'runner',
    mode: 'production',
    logLevel: 'silent',
    build: { write: false, emptyOutDir: false, watch: null, reportCompressedSize: false },
  })
  return { result, vite: version }
}

export function measureBuild(result, webRoot = resolve(root, 'web')) {
  const outputs = (Array.isArray(result) ? result : [result]).flatMap((bundle) => {
    if (!Array.isArray(bundle?.output)) throw new Error('Missing Vite build output')
    return bundle.output
  })
  const chunks = new Map()
  for (const chunk of outputs.filter((item) => item.type === 'chunk')) {
    if (
      typeof chunk.fileName !== 'string' ||
      typeof chunk.code !== 'string' ||
      !Array.isArray(chunk.imports) ||
      !Array.isArray(chunk.dynamicImports)
    ) {
      throw new Error('Invalid JavaScript chunk')
    }
    if (chunks.has(chunk.fileName)) throw new Error(`Duplicate chunk: ${chunk.fileName}`)
    const bytes = Buffer.from(chunk.code, 'utf8')
    chunks.set(chunk.fileName, {
      ...chunk,
      rawBytes: bytes.length,
      gzipBytes: gzipSync(bytes).length,
      sha256: createHash('sha256').update(bytes).digest('hex'),
    })
  }
  const entries = [...chunks.values()].filter((chunk) => chunk.isEntry)
  if (entries.length !== 1) throw new Error(`Expected one entry chunk; found ${entries.length}`)
  if (entries[0].facadeModuleId !== resolve(webRoot, 'index.html')) {
    throw new Error('Missing web/index.html entry chunk')
  }
  const sum = (files) => {
    const names = [...new Set(files)].sort()
    return {
      rawBytes: names.reduce((sum, name) => sum + chunks.get(name).rawBytes, 0),
      gzipBytes: names.reduce((sum, name) => sum + chunks.get(name).gzipBytes, 0),
      count: names.length,
      files: names,
    }
  }
  const closure = (entry) => {
    const visited = new Set()
    const visit = (name) => {
      if (visited.has(name)) return
      const chunk = chunks.get(name)
      if (!chunk) throw new Error(`Missing static dependency chunk: ${name}`)
      visited.add(name)
      // Dynamic imports belong to later loads and never enter this closure.
      for (const dependency of chunk.imports) visit(dependency)
    }
    visit(entry.fileName)
    return sum(visited)
  }
  const entry = entries[0]
  const routeChunks = Object.entries(ROUTES).map(([name, source]) => {
    const matches = [...chunks.values()].filter(
      (chunk) => chunk.facadeModuleId === resolve(webRoot, source),
    )
    if (matches.length !== 1) {
      throw new Error(`Expected one route chunk for ${name} (${source}); found ${matches.length}`)
    }
    return {
      name,
      source,
      chunk: sum([matches[0].fileName]),
      staticClosure: closure(matches[0]),
    }
  })
  return {
    entry: sum([entry.fileName]),
    entryStaticClosure: closure(entry),
    allJavaScript: sum(chunks.keys()),
    routeChunks,
    chunks: [...chunks.values()]
      .sort((a, b) => a.fileName.localeCompare(b.fileName))
      .map((chunk) => ({
        fileName: chunk.fileName,
        source: chunk.facadeModuleId ? relative(webRoot, chunk.facadeModuleId) : null,
        rawBytes: chunk.rawBytes,
        gzipBytes: chunk.gzipBytes,
        sha256: chunk.sha256,
        imports: [...chunk.imports].sort(),
        dynamicImports: [...chunk.dynamicImports].sort(),
      })),
  }
}

function keys(value, expected, path) {
  if (
    !value ||
    typeof value !== 'object' ||
    Array.isArray(value) ||
    Object.keys(value).sort().join(',') !== [...expected].sort().join(',')
  ) {
    throw new Error(`Invalid budget schema at ${path}: expected ${expected.join(', ')}`)
  }
}

export function validateBudget(budget) {
  keys(budget, ['schemaVersion', 'baseline', 'limits'], 'budget')
  if (budget.schemaVersion !== 1) throw new Error('Invalid budget schemaVersion: expected 1')
  keys(budget.baseline, ['date', 'node'], 'baseline')
  if (
    typeof budget.baseline.date !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(budget.baseline.date) ||
    !Number.isFinite(Date.parse(budget.baseline.date)) ||
    new Date(budget.baseline.date).toISOString().slice(0, 10) !== budget.baseline.date ||
    typeof budget.baseline.node !== 'string' ||
    !/^v\d+\.\d+\.\d+$/.test(budget.baseline.node)
  ) {
    throw new Error('Invalid budget baseline date or Node version')
  }
  keys(budget.limits, ['entry', 'entryStaticClosure', 'allJavaScript', 'routeChunks'], 'limits')
  const size = (value, path) => {
    keys(value, ['rawBytes', 'gzipBytes'], path)
    for (const metric of ['rawBytes', 'gzipBytes']) {
      if (!Number.isSafeInteger(value[metric]) || value[metric] <= 0) {
        throw new Error(`Invalid budget ${path}.${metric}: expected a positive byte integer`)
      }
    }
  }
  for (const metric of ['entry', 'entryStaticClosure', 'allJavaScript']) {
    size(budget.limits[metric], metric)
  }
  keys(budget.limits.routeChunks, Object.keys(ROUTES), 'routeChunks')
  for (const name of Object.keys(ROUTES)) {
    const route = budget.limits.routeChunks[name]
    keys(route, ['chunk', 'staticClosure'], name)
    size(route.chunk, `${name}.chunk`)
    size(route.staticClosure, `${name}.staticClosure`)
  }
  return budget
}

export function checkBudget(report, budget) {
  validateBudget(budget)
  const violations = []
  const check = (actual, limit, path) => {
    for (const metric of ['rawBytes', 'gzipBytes']) {
      if (!Number.isSafeInteger(actual?.[metric]) || actual[metric] < 0) {
        throw new Error(`Missing or invalid measurement: ${path}.${metric}`)
      }
      if (actual[metric] > limit[metric]) {
        violations.push({
          metric: `${path}.${metric}`,
          actual: actual[metric],
          limit: limit[metric],
        })
      }
    }
  }
  for (const metric of ['entry', 'entryStaticClosure', 'allJavaScript']) {
    check(report[metric], budget.limits[metric], metric)
  }
  for (const name of Object.keys(ROUTES)) {
    const matches = report.routeChunks?.filter((route) => route.name === name)
    if (matches?.length !== 1) throw new Error(`Missing or duplicate route measurement: ${name}`)
    for (const metric of ['chunk', 'staticClosure']) {
      check(matches[0][metric], budget.limits.routeChunks[name][metric], `${name}.${metric}`)
    }
  }
  return { status: violations.length ? 'FAIL' : 'PASS', violations }
}

export async function main(args = process.argv.slice(2)) {
  try {
    if (args.length && (args.length !== 2 || args[0] !== '--budget')) {
      throw new Error('Usage: node scripts/check-web-budget.mjs [--budget path.json]')
    }
    const budgetPath = args[1]
      ? resolve(args[1])
      : resolve(root, 'scripts/web-performance-budget.json')
    const budget = validateBudget(JSON.parse(await readFile(budgetPath, 'utf8')))
    const { result, vite } = await buildWeb()
    const report = measureBuild(result)
    const evaluation = checkBudget(report, budget)
    process.stdout.write(
      `${JSON.stringify(
        {
          schemaVersion: 1,
          node: process.version,
          vite,
          gzip: 'node:zlib gzipSync defaults; sum of individual UTF-8 files',
          budgetPath,
          budget,
          ...report,
          ...evaluation,
        },
        null,
        2,
      )}\n`,
    )
    return evaluation.status === 'PASS' ? 0 : 1
  } catch (error) {
    process.stderr.write(`web-budget: ${error.message}\n`)
    process.stdout.write(`${JSON.stringify({ status: 'FAIL', error: error.message })}\n`)
    return 1
  }
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = await main()
}
