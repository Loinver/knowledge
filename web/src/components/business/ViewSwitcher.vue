<script setup lang="ts" generic="T extends string">
import { useI18n } from 'vue-i18n'

defineProps<{
  modelValue: T
  options: ReadonlyArray<{ value: T; label: string }>
  label?: string
  disabled?: boolean
}>()
const emit = defineEmits<{ 'update:modelValue': [value: T] }>()
const { t } = useI18n()
</script>

<template>
  <div class="view-switcher" role="group" :aria-label="label ?? t('common.viewMode')">
    <button
      v-for="option in options"
      :key="option.value"
      type="button"
      :aria-pressed="modelValue === option.value"
      :disabled="disabled"
      @click="emit('update:modelValue', option.value)"
    >
      {{ option.label }}
    </button>
  </div>
</template>

<style scoped>
.view-switcher {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: stretch;
  flex-wrap: wrap;
  gap: var(--space-1);
  min-height: var(--control-height);
  max-width: 100%;
  padding: 3px;
  border: 1px solid var(--border-muted);
  border-radius: var(--radius-control);
  background: var(--surface-inset);
}
button {
  flex: 1 0 auto;
  padding: var(--space-1) var(--space-3);
  border: 0;
  border-radius: var(--radius-small);
  background: transparent;
  color: var(--foreground-muted);
  font: inherit;
  font-size: var(--font-small);
  line-height: 1.3;
  cursor: pointer;
}
button:hover:not(:disabled) {
  background: var(--surface-hover);
  color: var(--foreground-primary);
}
button[aria-pressed='true'] {
  background: var(--surface-panel);
  color: var(--action-primary);
  box-shadow: var(--shadow-low);
  font-weight: 600;
}
button:focus-visible {
  outline: 2px solid var(--focus-ring);
  outline-offset: -1px;
}
button:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}
</style>
