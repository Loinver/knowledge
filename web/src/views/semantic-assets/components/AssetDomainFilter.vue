<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

import type { DomainBrief } from '@/api/domains'
import { UiButton, UiSelect } from '@/components/ui'

const props = defineProps<{
  domains: DomainBrief[]
  value: number | null
  loading?: boolean
  error?: string
}>()
const emit = defineEmits<{ 'update:value': [value: number | null]; retry: [] }>()
const { t, locale } = useI18n()
const options = computed(() => [
  { value: 0, label: t('entityType.allDomains') },
  ...props.domains.map((domain) => ({
    value: domain.id,
    label: `${domain.label_i18n?.[locale.value]?.trim() || t('enumDictionaries.untranslated')} · ${domain.name}`,
  })),
])
</script>

<template>
  <div class="asset-domain-filter" :aria-busy="loading">
    <UiSelect
      :value="value ?? 0"
      :options="options"
      :loading="loading"
      :aria-label="t('page.domains')"
      filterable
      @update:value="emit('update:value', $event || null)"
    />
    <p v-if="error" role="alert">
      {{ error }} <UiButton size="small" @click="emit('retry')">{{ t('ui.retry') }}</UiButton>
    </p>
  </div>
</template>

<style scoped>
.asset-domain-filter {
  flex: 0 1 190px;
  min-width: 140px;
  max-width: 100%;
}
p {
  margin: 6px 0 0;
  font-size: 12px;
  color: var(--status-violation);
  overflow-wrap: anywhere;
}
</style>
