<script setup lang="ts">
import { useI18n } from 'vue-i18n'

import type { ViewState } from '../data'
import Icon from './Icon.vue'

defineProps<{ state: ViewState; object?: string }>()
defineEmits<{ retry: []; clear: [] }>()
const { t } = useI18n()
</script>
<template>
  <div
    v-if="state === 'LOADING'"
    class="state-surface loading-surface"
    role="status"
    aria-live="polite"
    aria-busy="true"
  >
    <div class="state-intro"><Icon name="clock" />{{ t('state.loading') }}</div>
    <div v-for="row in 8" :key="row" class="skeleton-row">
      <span></span><span></span><span></span><span></span>
    </div>
  </div>
  <div v-else-if="state === 'EMPTY'" class="state-surface empty-surface" role="status">
    <div class="state-icon"><Icon name="search" :size="28" /></div>
    <h2>{{ t('state.empty') }}</h2>
    <p>{{ t('state.emptyHint') }}</p>
    <button class="button button-primary" @click="$emit('clear')">
      {{ t('action.clearFilters') }}
    </button>
  </div>
  <div v-else-if="state === 'ERROR'" class="state-surface error-surface" role="alert">
    <div class="state-icon"><Icon name="warning" :size="28" /></div>
    <h2>{{ t('state.error') }}</h2>
    <p>{{ t('state.errorHint') }}</p>
    <code>{{ t('state.errorCode') }}</code>
    <button class="button button-primary" @click="$emit('retry')">
      <Icon name="refresh" />{{ t('action.retry') }}
    </button>
  </div>
</template>
