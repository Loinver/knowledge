import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'

import { evaluateGate } from '../api-compatibility-gate.mjs'
import { selectBaseline } from '../ci-api-baseline.mjs'

const checker = 'a'.repeat(64)
const empty = { version: 1, reviews: [] }
const contract = (schema = { type: 'string', format: 'uuid' }) =>
  JSON.stringify({
    openapi: '3.1.0',
    info: { title: 'Test', version: '1' },
    paths: {
      '/items': {
        get: {
          responses: {
            200: { description: 'OK', content: { 'application/json': { schema } } },
          },
        },
      },
    },
  })
const reviewed = (fingerprint) => ({
  version: 1,
  reviews: [
    {
      fingerprint,
      reviewer: 'test-reviewer',
      reason: 'Reviewed UUID wire format',
      evidence: 'test fixture review',
    },
  ],
})

test('test_manual_findings_block_even_identical_contracts_until_exact_review', () => {
  const raw = contract()
  const blocked = evaluateGate(raw, raw, checker, empty)
  assert.equal(blocked.status, 'manual-review')
  assert.ok(blocked.report.manualReview.length > 0)
  const accepted = evaluateGate(raw, raw, checker, reviewed(blocked.fingerprint))
  assert.equal(accepted.status, 'reviewed')
  assert.deepEqual(accepted.report, blocked.report)
})

for (const field of ['baseSha256', 'headSha256', 'reportSha256', 'checkerSha256']) {
  test(`test_stale_${field}_cannot_approve_manual_findings`, () => {
    const raw = contract()
    const record = reviewed(evaluateGate(raw, raw, checker, empty).fingerprint)
    record.reviews[0].fingerprint[field] = '0'.repeat(64)
    assert.equal(evaluateGate(raw, raw, checker, record).status, 'manual-review')
  })
}

test('test_raw_integer_change_cannot_reuse_review_when_json_parse_loses_precision', () => {
  const first = contract({ type: 'integer', maximum: 9007199254740992 })
  const second = first.replace('9007199254740992', '9007199254740993')
  assert.deepEqual(JSON.parse(first), JSON.parse(second))
  const initial = evaluateGate(first, first, checker, empty)
  assert.equal(initial.status, 'manual-review')
  const changed = evaluateGate(first, second, checker, reviewed(initial.fingerprint))
  assert.equal(changed.status, 'manual-review')
  assert.notEqual(changed.fingerprint.headSha256, initial.fingerprint.headSha256)
})

test('test_base_or_checker_change_invalidates_existing_review', () => {
  const raw = contract()
  const record = reviewed(evaluateGate(raw, raw, checker, empty).fingerprint)
  assert.equal(evaluateGate(`${raw}\n`, raw, checker, record).status, 'manual-review')
  assert.equal(evaluateGate(raw, raw, 'b'.repeat(64), record).status, 'manual-review')
})

test('test_breaking_and_invalid_contracts_cannot_be_reviewed_away', () => {
  const base = contract()
  const head = JSON.parse(base)
  delete head.paths['/items']
  for (const [raw, expected] of [
    [JSON.stringify(head), 'breaking'],
    ['{}', 'invalid'],
  ]) {
    const report = evaluateGate(base, raw, checker, empty)
    assert.equal(report.status, expected)
    assert.equal(evaluateGate(base, raw, checker, reviewed(report.fingerprint)).status, expected)
  }
})

test('test_supported_compatible_contract_needs_no_manual_record', () => {
  const raw = contract({ type: 'string' })
  assert.equal(evaluateGate(raw, raw, checker, empty).status, 'compatible')
})

test('test_malformed_or_incomplete_review_manifest_fails_closed', () => {
  const raw = contract()
  const good = reviewed(evaluateGate(raw, raw, checker, empty).fingerprint)
  for (const manifest of [
    null,
    [],
    {},
    { version: 2, reviews: [] },
    { version: 1, reviews: [null] },
  ])
    assert.throws(() => evaluateGate(raw, raw, checker, manifest))
  for (const field of ['reviewer', 'reason', 'evidence']) {
    const manifest = structuredClone(good)
    manifest.reviews[0][field] = ' '
    assert.throws(() => evaluateGate(raw, raw, checker, manifest))
  }
  good.reviews[0].fingerprint.wildcard = true
  assert.throws(() => evaluateGate(raw, raw, checker, good))
})

test('test_cli_reports_real_exit_status_and_persists_evidence', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'knowledge-api-gate-'))
  const paths = Object.fromEntries(
    ['base', 'head', 'reviews', 'output'].map((name) => [name, join(dir, `${name}.json`)]),
  )
  const run = () =>
    spawnSync(
      process.execPath,
      [
        'scripts/api-compatibility-gate.mjs',
        ...Object.entries(paths).flatMap(([flag, file]) => [`--${flag}`, file]),
      ],
      { encoding: 'utf8' },
    )
  try {
    await Promise.all([
      writeFile(paths.base, contract()),
      writeFile(paths.head, contract()),
      writeFile(paths.reviews, JSON.stringify(empty)),
    ])
    assert.equal(run().status, 2)
    const report = JSON.parse(await readFile(paths.output, 'utf8'))
    await writeFile(paths.reviews, JSON.stringify(reviewed(report.fingerprint)))
    assert.equal(run().status, 0)
    await writeFile(paths.head, '{invalid')
    assert.equal(run().status, 3)
    assert.equal(JSON.parse(await readFile(paths.output, 'utf8')).status, 'invalid')
    await rm(paths.reviews)
    assert.equal(run().status, 3)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('test_event_baseline_uses_exact_base_sha_or_push_before_without_fallback', () => {
  const base = 'a'.repeat(40),
    before = 'b'.repeat(40)
  assert.equal(
    selectBaseline('pull_request', { pull_request: { base: { sha: base } }, before }),
    base,
  )
  assert.equal(selectBaseline('push', { before }), before)
  for (const [name, event] of [
    ['pull_request', {}],
    ['push', { before: '0'.repeat(40) }],
    ['push', { before: 'main' }],
    ['push', { before: `${base}\nhead=other` }],
    ['workflow_dispatch', { before }],
  ])
    assert.throws(() => selectBaseline(name, event))
})
