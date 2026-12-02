<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'

import UiButton from '../../src/components/ui/UiButton.vue'

const props = defineProps<{
  disabled?: boolean
  loading?: boolean
  attrType?: 'button' | 'submit' | 'reset'
  variant?: 'default' | 'outline' | 'secondary' | 'ghost' | 'destructive' | 'link'
  size?: 'tiny' | 'small' | 'medium' | 'large'
  block?: boolean
  type?: 'default' | 'primary' | 'success' | 'info' | 'warning' | 'error'
  text?: boolean
}>()
const { t } = useI18n()
const clicks = ref(0)
const submits = ref(0)
const trusted = ref(false)
function clicked(event: MouseEvent) {
  clicks.value++
  trusted.value = event instanceof MouseEvent && event.isTrusted
}
</script>

<template>
  <form @submit.prevent="submits++">
    <button type="button" data-testid="before">{{ t('common.cancel') }}</button>
    <UiButton v-bind="props" data-testid="subject-button" @click="clicked">
      <template #icon>
        <svg data-testid="icon" aria-hidden="true" width="12" height="12" viewBox="0 0 12 12">
          <path d="M6 1v10M1 6h10" stroke="currentColor" />
        </svg>
      </template>
      {{ t('common.save') }}
    </UiButton>
    <button type="button" data-testid="after">{{ t('common.confirm') }}</button>
  </form>
  <output data-testid="clicks">{{ clicks }}</output>
  <output data-testid="submits">{{ submits }}</output>
  <output data-testid="trusted">{{ trusted }}</output>
</template>
