<script setup lang="ts">
import { useI18n } from 'vue-i18n'

import { FormField } from '@/components/business'
import { UiButton, UiCard, UiEmpty, UiSelect, UiTag } from '@/components/ui'
import type { SelectOption } from '@/components/ui/selectionTypes'

defineProps<{
  datasourceId: number | null
  datasourceOptions: SelectOption[]
  metadataRevision: number | null
  hasCatalog: boolean
  tableCount: number
  columnCount: number
  loading: boolean
  working: boolean
  canWrite: boolean
}>()
const emit = defineEmits<{
  select: [value: number | null]
  capture: []
}>()
const { t } = useI18n()
</script>

<template>
  <UiCard :title="t('dataAccess.mapping.sourceDatasource')" size="small">
    <div class="form-grid datasource-form">
      <FormField
        class="field-group"
        path="selectedDatasourceId"
        :label="t('dataAccess.mapping.datasourceSelector')"
      >
        <UiSelect
          :value="datasourceId"
          :options="datasourceOptions"
          :placeholder="t('dataAccess.mapping.chooseDatasource')"
          :disabled="working"
          filterable
          @update:value="emit('select', $event)"
        />
      </FormField>
      <div class="field-group">
        <span>{{ t('dataAccess.mapping.metadataSnapshot') }}</span>
        <div class="inline-actions">
          <UiTag v-if="metadataRevision !== null" type="success" size="small">{{
            t('dataAccess.mapping.snapshotRevision', { revision: metadataRevision })
          }}</UiTag>
          <span v-else class="muted-copy">{{ t('dataAccess.mapping.metadataMissing') }}</span>
          <UiButton
            size="small"
            :disabled="!canWrite || !datasourceId || working"
            :loading="working"
            @click="emit('capture')"
            >{{ t('dataAccess.mapping.captureMetadata') }}</UiButton
          >
        </div>
      </div>
    </div>
    <div v-if="hasCatalog" class="catalog-summary">
      <span>{{ t('dataAccess.mapping.catalogTables', { count: tableCount }) }}</span>
      <span>{{ t('dataAccess.mapping.catalogColumns', { count: columnCount }) }}</span>
    </div>
    <UiEmpty
      v-else-if="!loading && datasourceId && !working"
      class="inline-empty"
      :description="t('dataAccess.mapping.captureRequired')"
    />
    <UiEmpty
      v-else-if="!loading && datasourceOptions.length === 0"
      class="inline-empty"
      :description="t('dataAccess.mapping.noDatasources')"
    />
  </UiCard>
</template>

<style scoped>
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-4);
  align-items: end;
}
.field-group {
  display: grid;
  min-width: 0;
  gap: var(--space-1);
  color: var(--text-secondary);
  font-size: var(--font-small);
}
.field-group > span {
  color: var(--text-secondary);
}
.inline-actions,
.catalog-summary {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  flex-wrap: wrap;
}
.catalog-summary {
  margin-top: var(--space-4);
  color: var(--text-secondary);
  font-size: var(--font-small);
}
.muted-copy {
  color: var(--text-tertiary);
  font-size: var(--font-small);
}
.inline-empty {
  padding: var(--space-5);
}
@media (max-width: 900px) {
  .form-grid {
    grid-template-columns: 1fr;
  }
}
</style>
