import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { test } from 'node:test'

import { renderToString } from '@vue/server-renderer'
import { createSSRApp, h } from 'vue'
import { createI18n } from 'vue-i18n'

import { compile } from '../../../testing/view-harness.mjs'
import { load, root } from './c4-render-harness.mjs'

const task = (extra = {}) => ({
  id: 'task',
  document_id: 'document',
  generation: 2,
  status: 'FAILED',
  phase: 'FINISHED',
  total_chunks: 10,
  processed_chunks: 10,
  error_code: null,
  error_reason: null,
  ...extra,
})
const document = (extra = {}) => ({
  id: 'document',
  kb_id: 1,
  name: 'Example.txt',
  archived: false,
  searchable: false,
  active_generation: null,
  active_index: null,
  semantic_status: 'NOT_RUN',
  latest_task: null,
  ...extra,
})
async function render(Status, locale, document) {
  const messages = JSON.parse(
    await readFile(path.join(root, `web/src/locales/${locale}.json`), 'utf8'),
  )
  const text =
    locale === 'en-US'
      ? {
          parsingFailure: 'Parsing failed',
          embeddingFailure: 'Embedding failed',
          currentIndexFailure: 'Current index · {stage}',
        }
      : {
          parsingFailure: '解析失败',
          embeddingFailure: '向量化失败',
          currentIndexFailure: '当前索引 · {stage}',
        }
  messages.kb.batch = { ...messages.kb.batch, ...text }
  const i18n = createI18n({ legacy: false, locale, messages: { [locale]: messages } })
  const html = await renderToString(
    createSSRApp({ render: () => h(Status, { document }) }).use(i18n),
  )
  return { html, t: i18n.global.t, text }
}

test('test_explicit_parser_failure_is_distinct_from_embedding_failure_in_both_languages', async () => {
  const { default: Status } = await load('views/knowledge/components/DocumentStatus.vue')
  for (const locale of ['en-US', 'zh-CN']) {
    const { html, text, t } = await render(
      Status,
      locale,
      document({
        latest_task: task({
          error_code: 'KG.INVALID_REQUEST',
          error_reason: 'knowledge_invalid_utf8',
        }),
      }),
    )
    assert.ok(html.includes(text.parsingFailure))
    assert.ok(html.includes(t('kb.reason.knowledge_invalid_utf8')))
    assert.ok(!html.includes(text.embeddingFailure))
    assert.match(html, /data-stage="parsing"/)
  }
})

test('test_latest_embedding_failure_is_visible_beside_retained_ready_searchable_index', async () => {
  const { default: Status } = await load('views/knowledge/components/DocumentStatus.vue')
  for (const evidence of [
    { error_code: 'KG.LLM_UNAVAILABLE', error_reason: 'model_timeout' },
    { error_reason: 'embedding_dimension_mismatch' },
    { error_code: 'KG.LLM_RESPONSE_INVALID' },
  ]) {
    for (const locale of ['en-US', 'zh-CN']) {
      const { html, t, text } = await render(
        Status,
        locale,
        document({
          searchable: true,
          active_generation: 1,
          semantic_status: 'READY',
          active_index: {
            id: 'old-index',
            generation: 1,
            semantic_status: 'READY',
            error_reason: null,
          },
          latest_task: task(evidence),
        }),
      )
      assert.ok(html.includes(text.embeddingFailure))
      assert.ok(html.includes(t('kb.searchable')))
      assert.ok(html.includes(t('kb.semanticStatus.READY')))
      assert.ok(html.includes(t('kb.generation', { n: 2 })))
      assert.match(html, /data-stage="embedding"/)
      assert.doesNotMatch(html, /kb-index-failure-stage/)
    }
  }
})

test('test_active_index_embedding_failure_is_labeled_using_index_error_evidence', async () => {
  const { default: Status } = await load('views/knowledge/components/DocumentStatus.vue')
  const { html, text, t } = await render(
    Status,
    'en-US',
    document({
      searchable: true,
      active_generation: 1,
      semantic_status: 'FAILED',
      active_index: {
        id: 'partial-index',
        generation: 1,
        semantic_status: 'FAILED',
        error_reason: 'invalid_embedding',
      },
    }),
  )
  assert.match(html, /kb-index-failure-stage/)
  assert.ok(html.includes(t('kb.batch.currentIndexFailure', { stage: text.embeddingFailure })))
  assert.ok(html.includes(t('kb.reason.invalid_embedding')))
  assert.ok(html.includes(t('kb.searchable')))
})

test('test_capacity_worker_and_unclassified_semantic_errors_are_not_invented_parser_or_embedding_failures', async () => {
  const { default: Status } = await load('views/knowledge/components/DocumentStatus.vue')
  for (const reason of [
    'knowledge_too_many_active_chunks',
    'knowledge_too_many_chunks',
    'knowledge_worker_expired',
    'model_timeout',
    'unknown_reason',
  ]) {
    const { html, text } = await render(
      Status,
      'en-US',
      document({
        semantic_status: 'FAILED',
        active_index: {
          id: 'index',
          generation: 1,
          semantic_status: 'FAILED',
          error_reason: reason,
        },
        latest_task: task({ error_code: 'KG.INVALID_REQUEST', error_reason: reason }),
      }),
    )
    assert.ok(!html.includes(text.parsingFailure), reason)
    assert.ok(!html.includes(text.embeddingFailure), reason)
    assert.doesNotMatch(html, /kb-task-failure-stage|kb-index-failure-stage/)
  }
})

test('test_failure_classification_does_not_use_phase_or_capacity_to_guess_cause', async (t) => {
  const built = await compile('views/knowledge/composables/useUploadQueue.ts')
  t.after(built.cleanup)
  assert.equal(
    built.mod.knowledgeFailureStage('KG.INVALID_REQUEST', 'knowledge_invalid_utf8'),
    'parsing',
  )
  assert.equal(built.mod.knowledgeFailureStage('KG.LLM_UNAVAILABLE', null), 'embedding')
  assert.equal(built.mod.knowledgeFailureStage(null, 'invalid_embedding'), 'embedding')
  assert.equal(
    built.mod.knowledgeFailureStage('KG.INVALID_REQUEST', 'knowledge_too_many_chunks'),
    null,
  )
  assert.equal(
    built.mod.knowledgeFailureStage('KG.INTERNAL_ERROR', 'knowledge_ingestion_failed'),
    null,
  )
})
