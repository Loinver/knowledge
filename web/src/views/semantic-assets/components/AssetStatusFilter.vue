<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

defineProps<{
  value: string
  options: ReadonlyArray<{
    value: string
    label: string
    count: number | null | undefined
    tone?: 'success' | 'warning' | 'danger' | 'muted'
  }>
}>()
const emit = defineEmits<{ select: [value: string] }>()
const { t, locale } = useI18n()
const numbers = computed(() => new Intl.NumberFormat(locale.value))
</script>

<template>
  <div class="asset-status-filter" role="group" :aria-label="t('common.status')">
    <button
      v-for="option in options"
      :key="option.value"
      type="button"
      :aria-pressed="value === option.value"
      @click="emit('select', option.value)"
    >
      <span>{{ option.label }}</span>
      <strong :data-tone="option.tone">{{
        option.count == null ? t('common.noneValue') : numbers.format(option.count)
      }}</strong>
    </button>
  </div>
</template>

<style scoped>
.asset-status-filter {
  display: flex;
  flex-wrap: wrap;
  gap: 0 var(--space-1);
  padding-inline: var(--space-2);
}
button {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  min-height: var(--control-height-large);
  padding: var(--space-2);
  border: 0;
  border-bottom: 2px solid transparent;
  background: transparent;
  color: var(--foreground-secondary);
  font: inherit;
  font-size: var(--font-small);
  cursor: pointer;
}
button:hover {
  background: var(--surface-hover);
}
button[aria-pressed='true'] {
  background: var(--action-soft);
  border-bottom-color: var(--action-primary);
  color: var(--action-primary);
}
button:focus-visible {
  outline: 2px solid var(--focus-ring);
  outline-offset: -2px;
}
strong {
  font-family: var(--font-mono);
  font-size: inherit;
  font-weight: 600;
}
strong[data-tone='success'] {
  color: var(--status-pass);
}
strong[data-tone='warning'] {
  color: var(--status-not-run);
}
strong[data-tone='danger'] {
  color: var(--status-violation);
}
strong[data-tone='muted'] {
  color: var(--foreground-muted);
}
</style>
