<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

import type { ValidationReport, ValidationResultItem, ValidationState } from '@/api/validation'
import { UiAlert, UiButton } from '@/components/ui'

const props = defineProps<{
  report: ValidationReport | null
  results: readonly ValidationResultItem[]
  loading: boolean
  error: string
}>()
const emit = defineEmits<{ close: [] }>()
const { t, te } = useI18n()
const stateColors: Record<ValidationState, string> = {
  PASS: 'var(--status-pass)',
  VIOLATION: 'var(--status-violation)',
  NA: 'var(--status-na)',
  NOT_RUN: 'var(--status-not-run)',
}
const summaryText = computed(() => {
  if (!props.report) return ''
  const summary = props.report.summary
  return t('designer.validationSummary', {
    pass: summary.pass,
    violation: summary.violation,
    na: summary.na,
    notRun: summary.not_run,
  })
})
function checkLabel(code: string): string {
  const key = `report.checks.${code}`
  return te(key) ? t(key) : code
}
</script>

<template>
  <section class="validation">
    <header class="validation-head">
      <b>{{ t('designer.validationTitle') }}</b>
      <span v-if="report" class="validation-summary mono">{{ summaryText }}</span>
      <span class="spacer" />
      <UiButton
        variant="ghost"
        size="small"
        attr-type="button"
        class="validation-close"
        @click="emit('close')"
      >
        {{ t('common.close') }}
      </UiButton>
    </header>
    <UiAlert v-if="error" type="error" role="alert">{{ error }}</UiAlert>
    <p v-else-if="loading && !results.length" role="status">{{ t('common.loading') }}</p>
    <ul v-else-if="results.length" class="validation-list">
      <li
        v-for="(item, index) in results"
        :key="`${item.check_code}-${item.focus_node ?? 'root'}-${index}`"
      >
        <span class="check-tag" :style="{ '--dot': stateColors[item.state] }">
          <i class="status-dot" />
          {{ t(`report.states.${item.state}`) }}
        </span>
        <span class="check-name">{{ checkLabel(item.check_code) }}</span>
        <span v-if="item.message" class="check-msg">{{ item.message }}</span>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.validation {
  flex: none;
  max-height: 280px;
  padding: 10px var(--space-4) 12px;
  overflow: auto;
  background: var(--surface-panel);
  border-bottom: 1px solid var(--border-muted);
}
.validation-head {
  display: flex;
  gap: var(--space-3);
  align-items: center;
  margin-bottom: var(--space-2);
  font-size: var(--font-small);
}
.validation-summary {
  color: var(--foreground-secondary);
  font-size: var(--font-caption);
}
.spacer {
  flex: 1;
}
.validation-close {
  padding: 2px 8px;
  font: inherit;
  font-size: var(--font-caption);
  color: var(--foreground-secondary);
  cursor: pointer;
  background: transparent;
  border: 1px solid var(--border-default);
  border-radius: var(--radius-small);
}
.validation-list {
  display: grid;
  gap: 5px;
  padding: 0;
  margin: 0;
  list-style: none;
  font-size: var(--font-caption);
}
.validation-list li {
  display: flex;
  gap: 10px;
  align-items: center;
}
.check-tag {
  display: inline-flex;
  flex: none;
  gap: 6px;
  align-items: center;
  width: 78px;
  padding: 1px 8px;
  color: var(--foreground-secondary);
  border: 1px solid var(--border-muted);
  border-radius: var(--radius-pill);
}
.status-dot {
  width: 6px;
  height: 6px;
  background: var(--dot);
  border-radius: 50%;
}
.check-name {
  flex: none;
  min-width: 96px;
  color: var(--foreground-primary);
}
.check-msg {
  color: var(--foreground-muted);
}
@media (max-height: 720px) {
  .validation {
    max-height: 160px;
  }
}
</style>
