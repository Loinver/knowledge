<script setup lang="ts">
import { useI18n } from 'vue-i18n'

withDefaults(defineProps<{ code: string; dot?: boolean }>(), { dot: true })
const { t } = useI18n()
</script>
<template>
  <span class="status-badge" :class="`status-${code.toLowerCase()}`">
    <span v-if="dot" class="status-dot" aria-hidden="true"></span>
    {{ t(`status.${code}`) }}
  </span>
</template>
