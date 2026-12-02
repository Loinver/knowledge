import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'

import { Linter } from 'eslint'

import boundaries from '../eslint-view-boundaries.mjs'

const filename = fileURLToPath(new URL('../../web/src/views/graph/browse/Page.js', import.meta.url))
function lint(source) {
  return new Linter().verify(
    source,
    {
      plugins: { boundaries },
      rules: { 'boundaries/no-cross-area-imports': 'error' },
    },
    { filename },
  )
}

test('rejects alias, relative, re-export and lazy cross-area dependencies', () => {
  for (const source of [
    "import Page from '@/views/ontology/Page.vue'",
    "import Page from '../../ontology/Page.vue'",
    "import { Page } from '@/views/ontology'",
    "import { Page } from '../../ontology'",
    "export { Page } from '@/views/ontology/page.js'",
    "export * from '@/views/ontology/page.js'",
    "const page = import('@/views/ontology/Page.vue')",
  ]) {
    const errors = lint(source)
    assert.equal(errors.length, 1, source)
    assert.equal(errors[0].ruleId, 'boundaries/no-cross-area-imports')
  }
})

test('allows same-area implementation and shared API/UI modules', () => {
  for (const source of [
    "import Page from '@/views/graph/entities/Page.vue'",
    "import Page from '../entities/Page.vue'",
    "import { Page } from '@/views/graph'",
    "import { graphApi } from '@/api/graph'",
    "import { UiButton } from '@/components/ui'",
    "import { ref } from 'vue'",
  ])
    assert.deepEqual(lint(source), [], source)
})
