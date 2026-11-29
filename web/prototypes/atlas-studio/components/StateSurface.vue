<script setup lang="ts">
import { Inbox, RotateCw, SearchX, ShieldX, Unplug } from '@lucide/vue'
import { useI18n } from 'vue-i18n'

import { Button } from '@/components/ui/primitives/button'

import { demo, resetScenario } from '../state'
defineProps<{ empty?: boolean }>()
const { t } = useI18n()
</script>
<template>
  <div
    v-if="demo.scenario === 'loading'"
    class="loading-surface"
    role="status"
    :aria-label="t('p.state.loading')"
  >
    <div v-for="n in 6" :key="n" class="skeleton-row"><i /><span /><span /></div>
    <p>{{ t('p.state.loading') }}</p>
    <Button variant="outline" @click="resetScenario">{{ t('p.state.finishLoading') }}</Button>
  </div>
  <div
    v-else-if="['empty', 'no-results', 'error', 'forbidden'].includes(demo.scenario) || empty"
    class="empty-surface"
    :role="demo.scenario === 'error' ? 'alert' : 'status'"
  >
    <component
      :is="
        demo.scenario === 'error'
          ? Unplug
          : demo.scenario === 'forbidden'
            ? ShieldX
            : demo.scenario === 'no-results' || empty
              ? SearchX
              : Inbox
      "
      :size="36"
    />
    <h2>{{ t(`p.state.${empty ? 'no-results' : demo.scenario}`) }}</h2>
    <p>{{ t(`p.state.${empty ? 'no-results' : demo.scenario}Hint`) }}</p>
    <Button v-if="!empty" variant="outline" @click="resetScenario"
      ><RotateCw />{{ t('p.state.restore') }}</Button
    ><slot name="empty" />
  </div>
  <template v-else
    ><div v-if="demo.scenario === 'partial'" class="callout warning" role="status">
      {{ t('p.state.partialHint') }}
    </div>
    <slot
  /></template>
</template>
