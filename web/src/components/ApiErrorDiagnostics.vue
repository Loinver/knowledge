<script setup lang="ts">
import { onBeforeUnmount, onMounted, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'

import { subscribeApiFailures } from '@/api/client'
import type { ErrorDiagnostic } from '@/api/errorDiagnostics'
import { diagnosticText } from '@/api/errorDiagnostics'
import { getSessionGeneration, hasSession, subscribeTokens } from '@/api/tokens'
import { UiButton, useMessage } from '@/components/ui'

defineProps<{ canAudit?: boolean }>()
const emit = defineEmits<{ audit: [correlationId: string] }>()
const { t } = useI18n()
const message = useMessage()
const latest = shallowRef<ErrorDiagnostic | null>(null)
let generation = getSessionGeneration()
let unsubscribe: (() => void) | undefined
let unsubscribeSession: (() => void) | undefined
onMounted(() => {
  unsubscribe = subscribeApiFailures((diagnostic) => {
    latest.value = diagnostic
  })
  unsubscribeSession = subscribeTokens(() => {
    if (!hasSession() || generation !== getSessionGeneration()) latest.value = null
    generation = getSessionGeneration()
  })
})
onBeforeUnmount(() => {
  unsubscribe?.()
  unsubscribeSession?.()
})
async function copy() {
  const diagnostic = latest.value
  if (!diagnostic) return
  try {
    await navigator.clipboard.writeText(diagnosticText(diagnostic))
    message.success(t('diagnostics.copied'))
  } catch {
    message.warning(t('diagnostics.copyFailed'))
  }
}
</script>

<template>
  <aside v-if="latest" class="error-diagnostics" :aria-label="t('diagnostics.title')">
    <code>{{ latest.correlationId }}</code>
    <UiButton size="small" @click="copy">{{ t('diagnostics.copy') }}</UiButton>
    <UiButton v-if="canAudit" size="small" @click="emit('audit', latest.correlationId)">{{
      t('diagnostics.audit')
    }}</UiButton>
    <UiButton size="small" :aria-label="t('common.close')" @click="latest = null">{{
      t('common.close')
    }}</UiButton>
  </aside>
</template>

<style scoped>
.error-diagnostics {
  position: fixed;
  right: var(--space-4);
  bottom: var(--space-4);
  z-index: 50;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
  max-width: calc(100vw - 32px);
  padding: var(--space-3);
  background: var(--surface-panel);
  color: var(--text);
  border: 1px solid var(--border-default);
  border-radius: var(--radius-md);
}
code {
  overflow-wrap: anywhere;
}
</style>
