import { readFileSync, readdirSync, realpathSync } from 'node:fs'
import { dirname, extname, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const locales = ['zh-CN', 'en-US']
const productionDirectory = 'web/src/locales'
const prototypeDirectory = 'web/prototypes/atlas-studio/locales'
const sourceExtensions = new Set(['.vue', '.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs'])

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function collectKeys(value, errors, path, prefix = '') {
  const keys = []
  for (const [key, message] of Object.entries(value)) {
    const full = prefix ? `${prefix}.${key}` : key
    if (isObject(message)) {
      if (Object.keys(message).length === 0) errors.push(`${path}: empty namespace ${full}`)
      keys.push(...collectKeys(message, errors, path, full))
    } else {
      if (typeof message !== 'string') errors.push(`${path}: ${full} must be a string`)
      keys.push(full)
    }
  }
  return keys
}

function checkPair(root, directory, prototype, errors) {
  const keySets = []
  for (const locale of locales) {
    const path = `${directory}/${locale}.json`
    try {
      const messages = JSON.parse(readFileSync(resolve(root, path), 'utf8'))
      if (!isObject(messages) || Object.keys(messages).length === 0) {
        errors.push(`${path}: locale must be a non-empty object`)
        keySets.push(null)
        continue
      }
      for (const key of Object.keys(messages)) {
        if (prototype && key !== 'p') {
          errors.push(`${path}: prototype resource must only contain the p namespace: ${key}`)
        } else if (!prototype && (key === 'p' || key.startsWith('p.'))) {
          errors.push(`${path}: production resource must not contain prototype key ${key}`)
        }
      }
      if (prototype && !isObject(messages.p)) {
        errors.push(`${path}: prototype resource must define the p namespace as an object`)
      }
      keySets.push(new Set(collectKeys(messages, errors, path)))
    } catch (error) {
      errors.push(`${path}: ${error.message}`)
      keySets.push(null)
    }
  }
  const [zhKeys, enKeys] = keySets
  if (zhKeys && enKeys) {
    for (const key of zhKeys) {
      if (!enKeys.has(key)) errors.push(`${directory}: Missing in en-US: ${key}`)
    }
    for (const key of enKeys) {
      if (!zhKeys.has(key)) errors.push(`${directory}: Missing in zh-CN: ${key}`)
    }
  }
  return zhKeys?.size ?? 0
}

function sourceFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = resolve(directory, entry.name)
    if (entry.isDirectory()) return sourceFiles(path)
    return entry.isFile() && sourceExtensions.has(extname(path)) ? [path] : []
  })
}

function checkProductionSources(root, errors) {
  const sourceRoot = resolve(root, 'web/src')
  const prototypeRoot = resolve(root, 'web/prototypes')
  for (const path of sourceFiles(sourceRoot)) {
    const source = readFileSync(path, 'utf8')
    const label = relative(root, path)
    // Include keys stored in variables and template literals, not only direct t() calls.
    const prototypeKey = /['"`]p\.|\b(?:\$?t|te|tm)\s*\(\s*['"`]p['"`]/g
    for (const match of source.matchAll(prototypeKey)) {
      const line = source.slice(0, match.index).split('\n').length
      errors.push(`${label}:${line}: production source references the p namespace`)
    }
    const imports =
      /(?:\b(?:import|export)\s+(?:[^'"`;]*?\bfrom\s*)?|\b(?:import|require)\s*\(\s*|\bnew\s+URL\s*\(\s*)(['"`])([^'"`\r\n]+)\1/g
    for (const match of source.matchAll(imports)) {
      const specifier = match[2].split(/[?#]/)[0]
      const target = specifier.startsWith('@/')
        ? resolve(sourceRoot, specifier.slice(2))
        : resolve(dirname(path), specifier)
      const insidePrototype = target === prototypeRoot || target.startsWith(`${prototypeRoot}/`)
      if (insidePrototype || /(?:^|\/)prototypes(?:\/|$)/.test(specifier)) {
        const line = source.slice(0, match.index).split('\n').length
        errors.push(`${label}:${line}: production source imports prototype resource ${match[2]}`)
      }
    }
  }
}

export function checkI18n(root) {
  const errors = []
  const productionKeys = checkPair(root, productionDirectory, false, errors)
  const prototypeKeys = checkPair(root, prototypeDirectory, true, errors)
  try {
    checkProductionSources(root, errors)
  } catch (error) {
    errors.push(`web/src: ${error.message}`)
  }
  return { errors, productionKeys, prototypeKeys }
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = resolve(import.meta.dirname, '..')
  const { errors, productionKeys, prototypeKeys } = checkI18n(root)
  if (errors.length > 0) {
    for (const error of errors) console.error(error)
    process.exitCode = 1
  } else {
    console.log(
      `i18n keys OK: production ${productionKeys}, prototype ${prototypeKeys} keys in both locales; production/prototype boundaries OK`,
    )
  }
}
