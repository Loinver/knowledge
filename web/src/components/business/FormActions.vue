<script setup lang="ts">
defineProps<{ submitting?: boolean }>()
</script>
<template>
  <div class="ui-form-actions" :aria-busy="submitting || undefined"><slot /></div>
</template>

<style scoped>
.ui-form-actions {
  min-width: 0;
  gap: var(--space-2);
}

.ui-form-actions > :deep(*) {
  min-width: 0;
  max-width: 100%;
}

.ui-form-actions > :deep(.actions),
.ui-form-actions > :deep(.ui-form-actions) {
  width: 100%;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.ui-form-actions :deep(button) {
  min-width: 0;
  max-width: 100%;
  height: auto;
  min-height: var(--control-height);
  padding-block: var(--space-1);
  white-space: normal;
  overflow-wrap: anywhere;
}

.ui-form-actions :deep(button[data-size='tiny']),
.ui-form-actions :deep(button[data-size='small']) {
  min-height: var(--control-height-small);
}

.ui-form-actions :deep(button[data-size='large']) {
  min-height: var(--control-height-large);
}
</style>
