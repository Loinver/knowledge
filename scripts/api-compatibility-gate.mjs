import { createHash } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

import { compareOpenApi } from './openapi-compatibility.mjs'

const hash = (value) => createHash('sha256').update(value).digest('hex')
const fingerprintKeys = ['baseSha256', 'headSha256', 'reportSha256', 'checkerSha256']
const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)
const nonempty = (value) => typeof value === 'string' && value.trim().length > 0
export const exitCodes = { compatible: 0, reviewed: 0, breaking: 1, 'manual-review': 2, invalid: 3 }

function validateReviews(manifest) {
  if (!isObject(manifest) || manifest.version !== 1 || !Array.isArray(manifest.reviews))
    throw new Error('Reviews must contain version: 1 and a reviews array')
  for (const entry of manifest.reviews) {
    if (
      !isObject(entry) ||
      !isObject(entry.fingerprint) ||
      Object.keys(entry.fingerprint).length !== fingerprintKeys.length ||
      !fingerprintKeys.every((key) => /^[a-f0-9]{64}$/.test(entry.fingerprint[key] ?? '')) ||
      !['reviewer', 'reason', 'evidence'].every((key) => nonempty(entry[key]))
    )
      throw new Error('Each review needs exact fingerprints, reviewer, reason and evidence')
  }
}

/** Review identities/evidence are checked by repository review, not authenticated here. */
export function evaluateGate(baseRaw, headRaw, checkerSha256, reviews) {
  validateReviews(reviews)
  if (!/^[a-f0-9]{64}$/.test(checkerSha256)) throw new Error('Invalid checker fingerprint')
  const report = compareOpenApi(JSON.parse(baseRaw), JSON.parse(headRaw))
  const fingerprint = {
    // Hash original bytes: parsing/reserializing would lose unsafe integer precision.
    baseSha256: hash(baseRaw),
    headSha256: hash(headRaw),
    reportSha256: hash(JSON.stringify(report)),
    checkerSha256,
  }
  const result = { version: 1, status: report.status, fingerprint, report }
  if (report.status === 'manual-review') {
    const review = reviews.reviews.find((entry) =>
      fingerprintKeys.every((key) => entry.fingerprint[key] === fingerprint[key]),
    )
    if (review) return { ...result, status: 'reviewed', review }
  }
  return result
}

export async function main(args = process.argv.slice(2)) {
  const files = {}
  let result
  try {
    for (let index = 0; index < args.length; index += 2) {
      const flag = args[index]
      if (
        !['--base', '--head', '--reviews', '--output'].includes(flag) ||
        Object.hasOwn(files, flag) ||
        !args[index + 1] ||
        args[index + 1].startsWith('--')
      )
        throw new Error('Expected --base FILE --head FILE --reviews FILE --output FILE')
      files[flag] = args[index + 1]
    }
    if (Object.keys(files).length !== 4)
      throw new Error('Expected --base FILE --head FILE --reviews FILE --output FILE')
    const [base, head, reviews, comparator, gate] = await Promise.all([
      readFile(files['--base']),
      readFile(files['--head']),
      readFile(files['--reviews'], 'utf8'),
      readFile(new URL('./openapi-compatibility.mjs', import.meta.url)),
      readFile(new URL('./api-compatibility-gate.mjs', import.meta.url)),
    ])
    const checkerSha256 = hash(JSON.stringify([hash(comparator), hash(gate)]))
    result = evaluateGate(base, head, checkerSha256, JSON.parse(reviews))
  } catch (cause) {
    result = { version: 1, status: 'invalid', error: cause.message }
  }
  const output = `${JSON.stringify(result, null, 2)}\n`
  console.log(output.trimEnd())
  console.error(`OpenAPI gate: ${result.status} (limited structural scope)`)
  if (files['--output']) {
    try {
      await writeFile(files['--output'], output)
    } catch (cause) {
      console.error(`Cannot save compatibility report: ${cause.message}`)
      return exitCodes.invalid
    }
  }
  return exitCodes[result.status]
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  process.exitCode = await main()
}
