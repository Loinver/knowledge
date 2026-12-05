<script setup lang="ts">
import { useId } from 'vue'
import { useI18n } from 'vue-i18n'

import type { TableFilters } from '@/components/ui/tableTypes'
import UiButton from '@/components/ui/UiButton.vue'
import UiInput from '@/components/ui/UiInput.vue'

const props = withDefaults(
  defineProps<{
    query?: string
    loading?: boolean
    disabled?: boolean
    expanded?: boolean
    filters?: TableFilters
    label?: string
    placeholder?: string
  }>(),
  { query: '', expanded: false },
)
const emit = defineEmits<{
  'update:query': [value: string]
  'update:expanded': [value: boolean]
  'update:filters': [value: TableFilters]
  submit: [query: string, filters: TableFilters]
  reset: []
  clear: []
}>()
const { t } = useI18n()
const id = useId()
function submit() {
  if (!props.disabled) emit('submit', props.query.trim(), props.filters ?? {})
}
function input(value: string) {
  if (!props.disabled) emit('update:query', value)
}
function clear() {
  if (props.disabled) return
  emit('update:query', '')
  emit('clear')
}
function reset() {
  if (!props.disabled) emit('reset')
}
function updateFilters(value: TableFilters) {
  if (!props.disabled) emit('update:filters', value)
}
</script>

<template>
  <form class="search-panel" :aria-busy="loading" @submit.prevent="submit" @reset.prevent="reset">
    <div class="search-panel-row">
      <div class="search-fields">
        <div class="search-query" :class="{ 'has-label': label }">
          <label :for="id" :title="label" :class="label ? 'search-query-label' : 'sr-only'">{{
            label ?? t('common.search')
          }}</label>
          <UiInput
            :id="id"
            type="search"
            :value="query"
            :disabled="disabled"
            :placeholder="placeholder ?? label ?? t('common.search')"
            @update:value="input"
          />
        </div>
        <div v-if="$slots.filter || $slots.filters" class="search-filters">
          <slot name="filter" :filters="filters ?? {}" :disabled="disabled" :update="updateFilters">
            <slot
              name="filters"
              :filters="filters ?? {}"
              :disabled="disabled"
              :update="updateFilters"
            />
          </slot>
        </div>
      </div>
      <div class="search-actions">
        <slot name="actions" :submit="submit" :clear="clear" :reset="reset" :disabled="disabled">
          <UiButton attr-type="submit" type="primary" :aria-busy="loading" :disabled="disabled">
            <span v-if="loading" class="ui-spinner" aria-hidden="true" />
            {{ t('common.search') }}
          </UiButton>
          <UiButton quaternary :disabled="disabled || !query" @click="clear">
            {{ t('ds.search.clear') }}
          </UiButton>
          <UiButton attr-type="reset" quaternary :disabled="disabled">
            {{ t('ds.search.reset') }}
          </UiButton>
        </slot>
        <UiButton
          v-if="$slots.advanced"
          quaternary
          :aria-expanded="expanded"
          :aria-controls="`${id}-advanced`"
          :disabled="disabled"
          @click="emit('update:expanded', !expanded)"
        >
          {{ t('kb.advanced') }}
        </UiButton>
      </div>
      <div v-if="$slots.tools" class="search-tools"><slot name="tools" /></div>
    </div>
    <div v-if="$slots.advanced" v-show="expanded" :id="`${id}-advanced`">
      <slot name="advanced" :filters="filters ?? {}" :disabled="disabled" :update="updateFilters" />
    </div>
    <slot :query="query" :filters="filters ?? {}" :submit="submit" />
  </form>
</template>

<style scoped>
.search-panel {
  min-width: 0;
  padding-block: var(--space-3);
}
.search-panel-row,
.search-fields,
.search-filters,
.search-actions,
.search-tools {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: var(--space-2);
  min-width: 0;
}
.search-panel-row {
  gap: var(--space-3);
}
.search-fields {
  flex: 1 1 480px;
}
.search-query {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  flex: 1 1 200px;
  min-width: min(100%, 160px);
}
.search-query-label {
  flex: 0 1 auto;
  max-width: 45%;
  overflow: hidden;
  color: var(--foreground-secondary);
  font-size: var(--font-small);
  font-weight: 500;
  line-height: 1.5;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.search-query.has-label {
  flex-basis: 280px;
  min-width: min(100%, 260px);
}
.search-query > :deep(.ui-input-wrap) {
  flex: 1 1 160px;
  min-width: 0;
}
.search-filters {
  flex: 0 1 auto;
}
.search-filters > :deep(*) {
  flex: 1 1 140px;
  min-width: 0;
  max-width: 100%;
}
.search-actions {
  flex: 0 1 auto;
}
.search-tools {
  margin-inline-start: auto;
  flex: 0 1 auto;
}
.search-panel > :not(:first-child) {
  margin-top: var(--space-3);
}
.search-panel :deep(.ui-field) {
  margin-bottom: 0;
}
.search-panel :deep(.ui-field-layout) {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  column-gap: var(--space-2);
  align-items: center;
}
.search-panel :deep(.ui-field-label) {
  width: auto;
  margin: 0;
  white-space: nowrap;
}
.search-panel :deep(.ui-field-control),
.search-panel :deep(.ui-field-help),
.search-panel :deep(.ui-field-error) {
  grid-column: 2;
}
</style>
