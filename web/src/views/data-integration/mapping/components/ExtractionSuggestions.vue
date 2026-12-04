<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'

import { aiApi, type AiSuggestion, type SuggestionKind, suggestionPayloadLines } from '@/api/ai'
import { UiAlert, UiButton, UiEmpty, UiSpin, UiTag } from '@/components/ui'
import { useApiError } from '@/composables/useApiError'
import { useAuthStore } from '@/stores/auth'

const props = defineProps<{
  kind: SuggestionKind
  title: string
  targetId: number
  datasourceId?: number
  reviewOnly?: boolean
  text?: string
  validateContext?: () => Promise<boolean>
}>()
const emit = defineEmits<{
  applied: [id: number]
  locateEvidence: [quote: string | null]
}>()
const { t } = useI18n()
const { toMessage } = useApiError()
const auth = useAuthStore()
const canWrite = computed(() => auth.user?.role === 'ADMIN' || auth.user?.role === 'EDITOR')
const items = ref<AiSuggestion[]>([])
const loading = ref(false)
const validating = ref(false)
const busyId = ref<number | null>(null)
const error = ref('')
const failedAction = ref<
  | { kind: 'generate' }
  | { kind: 'apply' | 'discard'; id: number; conflict: boolean; reason?: string }
  | null
>(null)
const notice = ref('')
const noticeType = ref<'success' | 'warning'>('success')
const loaded = ref(false)
const selected = ref<number[]>([])
const outdatedContext = ref(false)
let generation = 0

function reset() {
  generation++
  emit('locateEvidence', null)
  items.value = []
  selected.value = []
  outdatedContext.value = false
  loaded.value = false
  loading.value = false
  validating.value = false
  busyId.value = null
  error.value = ''
  failedAction.value = null
  notice.value = ''
  noticeType.value = 'success'
}
watch(() => [props.kind, props.targetId, props.datasourceId, props.text], reset, { flush: 'sync' })
onBeforeUnmount(() => {
  generation++
})

async function generate() {
  if (
    !canWrite.value ||
    loading.value ||
    validating.value ||
    busyId.value !== null ||
    (props.kind === 'DOCUMENT_FACTS' && !props.validateContext && !props.text?.trim()) ||
    (props.kind === 'MAPPING_SUGGEST' && props.datasourceId == null)
  )
    return
  const current = ++generation
  if (props.validateContext) {
    validating.value = true
    try {
      if (!(await props.validateContext()) || current !== generation || !canWrite.value) return
    } finally {
      if (current === generation) validating.value = false
    }
  }
  emit('locateEvidence', null)
  loading.value = true
  error.value = ''
  failedAction.value = null
  notice.value = ''
  try {
    const result =
      props.kind === 'MAPPING_SUGGEST'
        ? await aiApi.suggestMapping(props.targetId, props.datasourceId!)
        : await aiApi.extractDocument(props.targetId, props.text!.trim())
    if (current !== generation) return
    items.value = result
    outdatedContext.value = false
    selected.value = []
    loaded.value = true
  } catch (cause) {
    if (current === generation) {
      error.value = toMessage(cause)
      failedAction.value = { kind: 'generate' }
    }
  } finally {
    if (current === generation) loading.value = false
  }
}
function toggle(id: number) {
  if (!canWrite.value || loading.value || validating.value || busyId.value !== null) return
  selected.value = selected.value.includes(id)
    ? selected.value.filter((value) => value !== id)
    : [...selected.value, id]
}
function matchedEvidence(item: AiSuggestion): string | null {
  const quote = item.payload?.evidence
  return typeof quote === 'string' && quote.trim() && props.text?.includes(quote) ? quote : null
}
function locateEvidence(item: AiSuggestion) {
  const quote = matchedEvidence(item)
  if (props.kind === 'DOCUMENT_FACTS' && quote) emit('locateEvidence', quote)
}
async function apply(id: number) {
  if (
    !canWrite.value ||
    props.reviewOnly ||
    loading.value ||
    validating.value ||
    busyId.value !== null ||
    outdatedContext.value ||
    !selected.value.includes(id)
  )
    return
  const current = generation
  busyId.value = id
  error.value = ''
  failedAction.value = null
  try {
    await aiApi.apply(id)
    if (current !== generation) return
    items.value = items.value.filter((item) => item.id !== id)
    selected.value = selected.value.filter((value) => value !== id)
    notice.value = t('ai.applied')
    noticeType.value = 'success'
    emit('applied', id)
  } catch (cause) {
    if (current === generation) {
      error.value = toMessage(cause)
      failedAction.value = {
        kind: 'apply',
        id,
        conflict: isConflict(cause),
        reason: failureReason(cause),
      }
      if (needsRegeneration(failedAction.value)) outdatedContext.value = true
    }
  } finally {
    if (current === generation) busyId.value = null
  }
}
async function discard(id: number) {
  if (
    !canWrite.value ||
    props.reviewOnly ||
    loading.value ||
    validating.value ||
    busyId.value !== null
  )
    return
  const current = generation
  busyId.value = id
  error.value = ''
  failedAction.value = null
  try {
    await aiApi.discard(id)
    if (current !== generation) return
    items.value = items.value.filter((item) => item.id !== id)
    selected.value = selected.value.filter((value) => value !== id)
  } catch (cause) {
    if (current === generation) {
      error.value = toMessage(cause)
      failedAction.value = { kind: 'discard', id, conflict: isConflict(cause) }
    }
  } finally {
    if (current === generation) busyId.value = null
  }
}
function isConflict(cause: unknown): boolean {
  const failure = cause as { status?: number; code?: string } | null
  return (
    failure?.status === 409 ||
    ['KG.REVISION_CONFLICT', 'KG.SUGGESTION_NOT_APPLICABLE'].includes(failure?.code ?? '')
  )
}
function failureReason(cause: unknown): string | undefined {
  const reason = (cause as { params?: { reason?: unknown } } | null)?.params?.reason
  return typeof reason === 'string' ? reason : undefined
}
function needsRegeneration(action: typeof failedAction.value): boolean {
  return (
    !!action &&
    action.kind === 'apply' &&
    ['context_changed_regenerate', 'context_missing_regenerate'].includes(action.reason ?? '')
  )
}
const retryLabel = computed(() => {
  const action = failedAction.value
  if (!action || action.kind === 'generate') return t('ai.generate')
  if (needsRegeneration(action)) return t('extractionUi.regenerateSuggestion')
  return t(
    action.conflict
      ? 'extractionUi.refreshSuggestion'
      : action.kind === 'apply'
        ? 'extractionUi.retryApply'
        : 'extractionUi.retryDiscard',
  )
})
async function retry() {
  const action = failedAction.value
  if (!action || !canWrite.value || loading.value || validating.value || busyId.value !== null)
    return
  if (action.kind === 'generate' || needsRegeneration(action)) return generate()
  const current = generation
  busyId.value = action.id
  try {
    // A write response may have been lost: read its outcome before repeating the action.
    const item = await aiApi.get(action.id)
    if (current !== generation || !canWrite.value) return
    if (item.id !== action.id || item.kind !== props.kind || item.target_id !== props.targetId)
      throw { code: 'KG.INVALID_REQUEST' }
    if (item.status !== 'PENDING') {
      items.value = items.value.filter((value) => value.id !== item.id)
      selected.value = selected.value.filter((value) => value !== item.id)
      error.value = ''
      failedAction.value = null
      notice.value = t(
        item.status === 'APPLIED' ? 'ai.applied' : 'extractionUi.suggestionDiscarded',
      )
      noticeType.value = 'success'
      if (item.status === 'APPLIED') emit('applied', item.id)
      return
    }
    items.value = items.value.map((value) => (value.id === item.id ? item : value))
    error.value = ''
    failedAction.value = null
    if (action.conflict) {
      notice.value = t('extractionUi.reviewAfterConflict')
      noticeType.value = 'warning'
      selected.value = selected.value.filter((value) => value !== item.id)
      return
    }
    busyId.value = null
    if (action.kind === 'apply') await apply(item.id)
    else await discard(item.id)
  } catch (cause) {
    if (current === generation) error.value = toMessage(cause)
  } finally {
    if (current === generation) busyId.value = null
  }
}
defineExpose({ generate })
</script>

<template>
  <section class="suggestions">
    <h3>{{ title }}</h3>
    <UiAlert type="info">{{
      t(reviewOnly ? 'extractionUi.documentReview' : 'extractionUi.aiReview')
    }}</UiAlert>
    <UiAlert v-if="!canWrite" type="info">{{ t('extractionUi.viewer') }}</UiAlert>
    <UiButton
      type="primary"
      :loading="loading"
      :disabled="
        !canWrite ||
        loading ||
        validating ||
        busyId !== null ||
        (kind === 'DOCUMENT_FACTS' && !validateContext && !text?.trim())
      "
      @click="generate"
      >{{ t('ai.generate') }}</UiButton
    >
    <UiAlert v-if="error" type="error"
      >{{ error
      }}<UiButton
        :disabled="!canWrite || loading || validating || busyId !== null"
        @click="retry"
        >{{ retryLabel }}</UiButton
      ></UiAlert
    >
    <UiAlert v-if="notice" :type="noticeType">{{ notice }}</UiAlert>
    <UiSpin :show="loading" :aria-busy="loading">
      <UiEmpty
        v-if="!items.length && !loading && !error"
        :description="t(loaded ? 'ai.empty' : 'extractionUi.aiNotGenerated')"
      />
      <article v-for="item in items" :key="item.id" class="suggestion">
        <div class="suggestion-title">
          <strong>{{ item.title }}</strong
          ><UiTag size="small">{{
            t(
              selected.includes(item.id)
                ? 'extractionUi.selectedSuggestion'
                : 'extractionUi.suggestion',
            )
          }}</UiTag>
        </div>
        <p v-if="item.explanation">{{ item.explanation }}</p>
        <ul>
          <li v-for="line in suggestionPayloadLines(item)" :key="line">{{ line }}</li>
        </ul>
        <div v-if="kind === 'DOCUMENT_FACTS'" class="evidence-actions">
          <UiButton v-if="matchedEvidence(item)" @click="locateEvidence(item)">{{
            t('extractionUi.locateEvidence')
          }}</UiButton>
          <span v-else class="evidence-unmatched" role="status">{{
            t('extractionUi.evidenceNotMatched')
          }}</span>
        </div>
        <div class="actions">
          <UiButton :disabled="!canWrite || busyId !== null" @click="toggle(item.id)">{{
            t(
              selected.includes(item.id)
                ? 'extractionUi.undoSelection'
                : 'extractionUi.reviewSuggestion',
            )
          }}</UiButton>
          <UiButton
            v-if="!reviewOnly"
            type="primary"
            :loading="busyId === item.id"
            :disabled="
              !canWrite || busyId !== null || outdatedContext || !selected.includes(item.id)
            "
            :title="outdatedContext ? t('extractionUi.regenerateSuggestion') : undefined"
            @click="apply(item.id)"
            >{{ t('ai.apply') }}</UiButton
          >
          <UiButton
            v-if="!reviewOnly"
            :disabled="!canWrite || busyId !== null"
            @click="discard(item.id)"
            >{{ t('ai.discard') }}</UiButton
          >
        </div>
      </article>
    </UiSpin>
  </section>
</template>

<style scoped>
.suggestions {
  display: grid;
  gap: 16px;
}
h3 {
  margin: 0;
  font-size: 16px;
}
.suggestion {
  padding: 16px;
  margin-bottom: 12px;
  border: 1px solid var(--border);
  border-radius: var(--radius-medium);
  background: var(--bg-surface);
}
.suggestion-title,
.actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
p,
li {
  overflow-wrap: anywhere;
}
ul {
  padding-left: 20px;
}
.evidence-actions {
  margin-bottom: var(--space-3);
}
.evidence-unmatched {
  color: var(--text-secondary);
}
</style>
