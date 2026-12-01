<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'

import { useOwnedMutation } from '../../src/composables/useOwnedMutation'
import { pendingAction } from './driver'

const props = withDefaults(defineProps<{ owner?: string }>(), { owner: 'session-a' })
const { t } = useI18n()
const { busy, error, run } = useOwnedMutation(
  () => props.owner,
  (cause) => (cause instanceof Error ? cause.message : String(cause)),
)
const calls = ref(0)
const aborted = ref(0)
const result = ref<unknown>('')
async function execute() {
  const value = await run((signal) => {
    calls.value++
    signal.addEventListener('abort', () => aborted.value++, { once: true })
    return pendingAction()
  })
  if (value !== undefined) result.value = value
}
</script>

<template>
  <!-- Keep the host trigger enabled so duplicate guarding is exercised by the composable. -->
  <button type="button" data-testid="run" :aria-busy="busy" @click="execute">
    {{ t('common.save') }}
  </button>
  <output data-testid="busy">{{ busy }}</output>
  <output data-testid="error">{{ error }}</output>
  <output data-testid="calls">{{ calls }}</output>
  <output data-testid="aborted">{{ aborted }}</output>
  <output data-testid="result">{{ result }}</output>
</template>
