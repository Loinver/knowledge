<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

import type { RowKey } from '@/components/ui/tableTypes'

defineProps<{ total?: number; selection?: RowKey[]; loading?: boolean; label?: string }>()
const { t, locale } = useI18n()
const numbers = computed(() => new Intl.NumberFormat(locale.value))
const format = (value: number) => numbers.value.format(value)
</script>

<template>
  <div class="table-toolbar" :aria-busy="loading">
    <div class="table-summary" aria-live="polite">
      <slot name="summary" :total="total">
        <span v-if="label" class="font-medium">{{ label }}</span>
        <span v-if="loading" role="status" class="text-muted-foreground">{{
          t('common.loading')
        }}</span>
        <span v-else-if="total !== undefined" class="text-muted-foreground">{{
          t('assetLedger.resultCount', { count: format(total) })
        }}</span>
      </slot>
      <slot name="selection" :keys="selection ?? []">
        <span v-if="selection?.length"
          >{{ t('ui.selected')
          }}{{ t('assetLedger.resultCount', { count: format(selection.length) }) }}</span
        >
      </slot>
      <slot name="filters" />
    </div>
    <div v-if="$slots.actions || $slots.default" class="table-actions">
      <slot name="actions" /><slot />
    </div>
  </div>
</template>

<style scoped>
.table-toolbar,
.table-summary,
.table-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
  min-width: 0;
}
.table-toolbar {
  min-height: calc(var(--space-3) * 2 + var(--font-small) * 1.5);
  justify-content: space-between;
  gap: var(--space-3);
  padding: var(--space-3) var(--space-4);
  font-size: var(--font-small);
}
.table-summary {
  overflow-wrap: anywhere;
}
.table-actions {
  margin-inline-start: auto;
}
</style>
