<script setup lang="ts">
import { ref } from 'vue'

import type { ValidationReport, ValidationResultItem } from '../../src/api/validation'
import ValidationPanel from '../../src/views/ontology/designer/components/ValidationPanel.vue'

withDefaults(
  defineProps<{
    report?: ValidationReport | null
    results?: ValidationResultItem[]
    loading?: boolean
    error?: string
  }>(),
  { report: null, results: () => [], loading: false, error: '' },
)
const closed = ref(0)
</script>

<template>
  <ValidationPanel
    :report="report"
    :results="results"
    :loading="loading"
    :error="error"
    @close="closed++"
  />
  <output data-testid="closed">{{ closed }}</output>
</template>
