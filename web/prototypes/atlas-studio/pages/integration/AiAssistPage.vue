<script setup lang="ts">
import './integration.css'

import { ArrowRight, CheckCheck, FileText, LoaderCircle, Quote, Save, Sparkles } from '@lucide/vue'
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'

import { Button } from '@/components/ui/primitives/button'
import { Checkbox } from '@/components/ui/primitives/checkbox'

import PageHeader from '../../components/PageHeader.vue'
import StateSurface from '../../components/StateSurface.vue'
import { demo, notify, SAMPLE, useDraft } from '../../state'
import { type AiSuggestion, integrationState, useSimulation } from './integrationState'

const { t } = useI18n()
const router = useRouter()
const text = ref(integrationState.aiText || t('p.integration.aiSampleText'))
const baseline = ref(text.value)
const dirty = computed(() => text.value !== baseline.value)
const error = ref('')
const generated = ref(integrationState.suggestions.length > 0)
const highlighted = ref('')
const { busy, simulate } = useSimulation()
const isAdmin = computed(() => demo.role === 'admin' && demo.scenario !== 'forbidden')
const pending = computed(() =>
  integrationState.suggestions.filter((item) => item.status === 'DRAFT'),
)
const selected = computed(() => pending.value.filter((item) => item.selected))
const confirmed = computed(() =>
  integrationState.suggestions.filter((item) => item.status === 'PASS'),
)
watch(text, () => {
  error.value = ''
  highlighted.value = ''
  pending.value.forEach((item) => {
    item.selected = false
  })
})
function save(): boolean {
  if (!isAdmin.value || busy.value) return false
  if (demo.scenario === 'error') {
    error.value = t('p.integration.saveFailed')
    return false
  }
  integrationState.aiText = text.value
  baseline.value = text.value
  notify(t('p.integration.aiDraftSaved'))
  return true
}
function discard() {
  text.value = baseline.value
  pending.value.forEach((item) => {
    item.selected = false
  })
}
useDraft(dirty, save, discard)
async function generate() {
  if (!isAdmin.value || busy.value) return
  if (!text.value.trim()) {
    error.value = t('p.integration.aiTextRequired')
    return
  }
  const snapshot = text.value
  error.value = ''
  await simulate(() => {
    if (!isAdmin.value || text.value !== snapshot) return
    if (demo.scenario === 'error') {
      error.value = t('p.integration.aiGenerateFailed')
      return
    }
    const quote =
      snapshot
        .split(/[。\n]/)
        .find((line) => line.includes('EMP-001'))
        ?.trim() ?? ''
    const suggestions: AiSuggestion[] = []
    if (quote && snapshot.includes('D-001'))
      suggestions.push({
        id: 'AI-EMP-DEPT',
        subject: SAMPLE.employeeId,
        predicate: 'belongsTo',
        object: 'D-001',
        quote,
        confidence: 94,
        status: 'DRAFT',
        selected: false,
      })
    if (quote && snapshot.includes('P-001'))
      suggestions.push({
        id: 'AI-EMP-PROJECT',
        subject: SAMPLE.employeeId,
        predicate: 'participatesIn',
        object: 'P-001',
        quote,
        confidence: 88,
        status: 'DRAFT',
        selected: false,
      })
    if (quote)
      suggestions.push({
        id: 'AI-EMP-TYPE',
        subject: SAMPLE.employeeId,
        predicate: 'entityType',
        object: 'Employee',
        quote,
        confidence: 97,
        status: 'DRAFT',
        selected: false,
      })
    // Human confirmations are never overwritten by a new mock generation.
    integrationState.suggestions = [
      ...confirmed.value,
      ...suggestions.filter((item) => !confirmed.value.some((accepted) => accepted.id === item.id)),
    ]
    integrationState.aiText = snapshot
    generated.value = true
    baseline.value = snapshot
    if (!suggestions.length) error.value = t('p.integration.aiNoRecognizedFacts')
  })
}
function toggle(item: AiSuggestion, value: unknown) {
  if (!isAdmin.value || busy.value || item.status !== 'DRAFT') return
  item.selected = value === true
}
function adopt() {
  if (!isAdmin.value || busy.value || !selected.value.length) return
  if (demo.scenario === 'error') {
    error.value = t('p.integration.aiAdoptFailed')
    return
  }
  if (selected.value.some((item) => !text.value.includes(item.quote))) {
    error.value = t('p.integration.aiEvidenceChanged')
    return
  }
  const count = selected.value.length
  selected.value.forEach((item) => {
    item.status = 'PASS'
    item.selected = false
  })
  integrationState.aiText = text.value
  baseline.value = text.value
  error.value = ''
  notify(t('p.integration.aiAdopted', { count }))
}
function reject(item: AiSuggestion) {
  if (!isAdmin.value || busy.value || item.status !== 'DRAFT') return
  item.status = 'ARCHIVED'
  item.selected = false
}
function evidence(item: AiSuggestion) {
  highlighted.value = item.quote
  document.getElementById('ai-source-text')?.focus()
}
function graph() {
  router.push({
    path: '/graph',
    query: {
      entity: SAMPLE.employeeId,
      run: integrationState.currentRunId,
      suggestions: 'confirmed',
    },
  })
}
</script>

<template>
  <div class="page integration-page ai-page">
    <PageHeader
      :title="t('p.integration.aiTitle')"
      :description="t('p.integration.aiDescription')"
      :eyebrow="t('p.integration.mappingExtraction')"
      ><Button v-if="isAdmin" variant="outline" :disabled="busy" @click="save"
        ><Save />{{ t('p.integration.saveDraft') }}</Button
      ></PageHeader
    >
    <div class="callout warning ai-disclosure">
      <Sparkles :size="17" /><span>{{ t('p.integration.aiMockDisclosure') }}</span>
    </div>
    <StateSurface>
      <div class="ai-layout">
        <section class="panel ai-source">
          <div class="ai-section-head">
            <h2 class="int-title"><FileText :size="18" />{{ t('p.integration.aiSourceTitle') }}</h2>
            <span class="int-muted">{{
              t('p.integration.ontologyVersion', { version: SAMPLE.ontologyVersion })
            }}</span>
          </div>
          <label class="int-label"
            ><span>{{ t('p.integration.aiTextLabel') }}</span
            ><textarea
              id="ai-source-text"
              v-model="text"
              rows="13"
              :disabled="busy || !isAdmin"
              :aria-describedby="highlighted ? 'ai-source-quote' : 'ai-input-hint'"
            />
          </label>
          <p id="ai-input-hint" class="int-muted">{{ t('p.integration.aiInputHint') }}</p>
          <div v-if="highlighted" id="ai-source-quote" class="int-note evidence-quote">
            <Quote :size="16" />
            <p>{{ highlighted }}</p>
          </div>
          <div class="ai-generate-row">
            <span v-if="dirty" class="int-muted">{{ t('p.integration.unsaved') }}</span
            ><Button v-if="isAdmin" :disabled="busy" @click="generate"
              ><LoaderCircle v-if="busy" class="spinning" /><Sparkles v-else />{{
                t(busy ? 'p.integration.aiGenerating' : 'p.integration.aiGenerate')
              }}</Button
            >
          </div>
          <p v-if="error" class="callout danger" role="alert">{{ error }}</p>
        </section>
        <section class="ai-review">
          <div class="ai-review-heading">
            <h2 class="int-title">
              <CheckCheck :size="18" />{{ t('p.integration.aiReviewTitle') }}
            </h2>
            <span class="int-muted">{{
              t('p.integration.aiPendingCount', { count: pending.length })
            }}</span>
          </div>
          <div v-if="busy" class="int-note" role="status">
            {{ t('p.integration.aiGeneratingHint') }}
          </div>
          <div v-else-if="!integrationState.suggestions.length" class="panel empty-surface">
            <Sparkles :size="28" />
            <h2>
              {{
                t(
                  generated
                    ? 'p.integration.aiNoSuggestions'
                    : 'p.integration.aiAwaitingGeneration',
                )
              }}
            </h2>
            <p>{{ t('p.integration.aiAwaitingHint') }}</p>
          </div>
          <article
            v-for="item in integrationState.suggestions"
            :key="item.id"
            class="panel suggestion"
            :class="{ accepted: item.status === 'PASS', rejected: item.status === 'ARCHIVED' }"
          >
            <div class="suggestion-heading">
              <label class="int-action-row"
                ><Checkbox
                  :model-value="item.selected"
                  :disabled="!isAdmin || busy || item.status !== 'DRAFT'"
                  :aria-label="t('p.integration.aiSelectSuggestion', { id: item.id })"
                  @update:model-value="toggle(item, $event)"
                /><strong>{{ t(`p.integration.predicate.${item.predicate}`) }}</strong></label
              ><span class="ai-status" :class="item.status.toLowerCase()">{{
                t(`p.integration.aiState.${item.status}`)
              }}</span>
            </div>
            <div class="fact-expression">
              <span class="int-code">{{ item.subject }}</span
              ><ArrowRight :size="15" /><span class="int-code">{{ item.object }}</span>
            </div>
            <div class="suggestion-meta">
              <span>{{ t('p.integration.aiConfidence', { value: item.confidence }) }}</span
              ><span class="int-code">{{ item.id }}</span>
            </div>
            <blockquote>{{ item.quote }}</blockquote>
            <div class="int-action-row">
              <Button variant="ghost" size="sm" @click="evidence(item)"
                ><Quote />{{ t('p.integration.aiLocateEvidence') }}</Button
              ><Button
                v-if="isAdmin && item.status === 'DRAFT'"
                variant="ghost"
                size="sm"
                :disabled="busy"
                @click="reject(item)"
                >{{ t('p.integration.aiReject') }}</Button
              >
            </div>
          </article>
          <div v-if="pending.length" class="ai-review-actions">
            <span class="int-muted">{{
              t('p.integration.aiSelectedCount', { count: selected.length })
            }}</span
            ><Button v-if="isAdmin" :disabled="!selected.length || busy" @click="adopt"
              ><CheckCheck />{{ t('p.integration.aiAdoptSelected') }}</Button
            >
          </div>
          <div v-if="confirmed.length" class="int-note">
            <p>{{ t('p.integration.aiConfirmedHint', { count: confirmed.length }) }}</p>
            <Button variant="outline" @click="graph"
              >{{ t('p.integration.openGraph') }}<ArrowRight
            /></Button>
          </div>
        </section>
      </div>
    </StateSurface>
  </div>
</template>

<style scoped>
.ai-disclosure {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  margin-bottom: 24px;
}
.ai-disclosure svg {
  flex-shrink: 0;
  margin-top: 2px;
}
.ai-layout {
  display: grid;
  grid-template-columns: minmax(300px, 0.95fr) minmax(0, 1.05fr);
  align-items: start;
  gap: 28px;
}
.ai-source {
  padding: 22px;
}
.ai-section-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 22px;
}
.ai-source textarea {
  resize: vertical;
  min-height: 260px;
  line-height: 1.9;
}
.ai-source .int-muted {
  line-height: 1.7;
}
.ai-generate-row {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  gap: 12px;
  padding-top: 18px;
  border-top: 1px solid var(--border-default);
  margin-top: 18px;
}
.ai-review {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.ai-review-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 4px 0 6px;
}
.suggestion {
  padding: 18px 20px;
}
.suggestion-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  font-size: 14px;
}
.ai-status {
  border: 1px solid var(--border-default);
  border-radius: 5px;
  padding: 3px 8px;
  font-size: 12px;
  color: var(--foreground-muted);
  white-space: nowrap;
}
.ai-status.pass {
  color: var(--status-pass);
}
.ai-status.draft {
  color: var(--action-primary);
  background: var(--action-soft);
}
.fact-expression {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 20px 0 14px;
  background: var(--surface-background);
  padding: 13px;
  border-radius: 7px;
}
.suggestion-meta {
  display: flex;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 12px;
  color: var(--foreground-muted);
}
.suggestion blockquote {
  border-left: 2px solid var(--border-default);
  padding-left: 12px;
  margin: 15px 0;
  font-size: 12px;
  line-height: 1.7;
  color: var(--foreground-muted);
}
.suggestion .int-action-row button:first-child {
  padding-left: 0;
}
.suggestion.accepted {
  border-color: var(--status-pass);
}
.suggestion.rejected {
  opacity: 0.7;
}
.ai-review-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 0;
  border-top: 1px solid var(--border-default);
}
.evidence-quote p {
  margin: 5px 0 0;
}
@media (max-width: 1024px) {
  .ai-layout {
    grid-template-columns: 1fr;
    gap: 20px;
  }
  .ai-source textarea {
    min-height: 180px;
  }
}
</style>
