<script setup lang="ts">
import { CircleCheck, CircleDashed, CircleMinus, CircleX, Clock3, LoaderCircle } from '@lucide/vue'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
const props = defineProps<{ status: string }>()
const { t } = useI18n()
const kind = computed(() =>
  ['PUBLISHED', 'PASS', 'SUCCESS', 'CONNECTED', 'ENABLED'].includes(props.status)
    ? 'success'
    : ['VIOLATION', 'FAILED', 'DISCONNECTED'].includes(props.status)
      ? 'danger'
      : ['PARTIAL', 'DRAFT'].includes(props.status)
        ? 'warning'
        : 'neutral',
)
const icon = computed(() =>
  props.status === 'RUNNING'
    ? LoaderCircle
    : kind.value === 'success'
      ? CircleCheck
      : kind.value === 'danger'
        ? CircleX
        : props.status === 'NA'
          ? CircleMinus
          : props.status === 'NOT_RUN'
            ? CircleDashed
            : Clock3,
)
</script>
<template>
  <span class="status-badge" :class="kind"
    ><component :is="icon" :size="13" :class="{ spinning: status === 'RUNNING' }" />{{
      t(`p.status.${status}`)
    }}</span
  >
</template>
