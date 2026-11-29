import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const { build } = createRequire(require.resolve('vite'))('esbuild')
async function fixture() {
  const result = await build({
    entryPoints: [fileURLToPath(new URL('../state.ts', import.meta.url))],
    bundle: true,
    platform: 'node',
    format: 'esm',
    write: false,
  })
  return import(
    `data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}#${Math.random()}`
  )
}

test('concurrent leave requests share a decision and failed saves settle every caller', async () => {
  const state = await fixture()
  state.activeDraft.value = { dirty: { value: true }, save: () => false, discard: () => {} }
  const first = state.requestLeave()
  const second = state.requestLeave()
  assert.equal(first, second)
  await state.resolveLeave('stay')
  assert.deepEqual(await Promise.all([first, second]), [false, false])
  const failedSave = state.requestLeave()
  await state.resolveLeave('save')
  assert.equal(await failedSave, false)
  assert.equal(state.leavePrompt.open, false)
  let discarded = 0
  state.activeDraft.value.discard = () => discarded++
  const discard = state.requestLeave()
  await state.resolveLeave('discard')
  assert.equal(await discard, true)
  assert.equal(discarded, 1)
})

test('duplicate save decisions run once and thrown saves still settle navigation', async () => {
  const state = await fixture()
  let finishSave
  let saved = 0
  state.activeDraft.value = {
    dirty: { value: true },
    save: () => {
      saved++
      return new Promise((resolve) => {
        finishSave = resolve
      })
    },
    discard: () => {},
  }
  const leave = state.requestLeave()
  const decision = state.resolveLeave('save')
  await state.resolveLeave('save')
  assert.equal(saved, 1)
  finishSave(true)
  await decision
  assert.equal(await leave, true)
  state.activeDraft.value.save = () => {
    throw new Error('test save failure')
  }
  const failedLeave = state.requestLeave()
  await assert.rejects(state.resolveLeave('save'), /test save failure/)
  assert.equal(await failedLeave, false)
  assert.equal(state.leavePrompt.open, false)
})
