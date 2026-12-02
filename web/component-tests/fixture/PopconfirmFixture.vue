<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'

import UiButton from '../../src/components/ui/UiButton.vue'
import UiPopconfirm from '../../src/components/ui/UiPopconfirm.vue'
import { pendingAction } from './driver'

const props = defineProps<{
  disabled?: boolean
  positiveText?: string
  negativeText?: string
  negativePending?: boolean
}>()
const { t } = useI18n()
const positive = ref(0)
const negative = ref(0)
const trusted = ref(false)
function confirm(event: MouseEvent) {
  positive.value++
  trusted.value = event instanceof MouseEvent && event.isTrusted
  return pendingAction()
}
function cancel() {
  negative.value++
  return props.negativePending ? pendingAction() : true
}
</script>

<template>
  <UiPopconfirm
    :disabled="disabled"
    :positive-text="positiveText"
    :negative-text="negativeText"
    :on-positive-click="confirm"
    :on-negative-click="cancel"
  >
    <template #trigger>
      <UiButton data-testid="trigger">{{ t('common.delete') }}</UiButton>
    </template>
    {{ t('common.confirm') }}
  </UiPopconfirm>
  <output data-testid="positive">{{ positive }}</output>
  <output data-testid="negative">{{ negative }}</output>
  <output data-testid="trusted">{{ trusted }}</output>
</template>
