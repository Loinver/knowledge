<script setup lang="ts">
import { Boxes } from '@lucide/vue'

/** Shared brand mark from the approved knowledge studio design. */
withDefaults(defineProps<{ size?: number }>(), { size: 28 })
</script>

<template>
  <Boxes class="star-mark" :size="size" :stroke-width="1.8" aria-hidden="true" />
</template>

<style scoped>
.star-mark {
  display: block;
  flex: none;
}
</style>
