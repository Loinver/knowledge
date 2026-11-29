<script setup lang="ts">
defineProps<{ title?: string }>()
</script>
<template>
  <fieldset class="ui-form-section">
    <legend v-if="title">{{ title }}</legend>
    <slot />
  </fieldset>
</template>

<style scoped>
.ui-form-section {
  min-width: 0;
  margin: 0 0 var(--space-5);
}

.ui-form-section > legend {
  max-width: 100%;
  margin-bottom: var(--space-3);
  line-height: 1.5;
  overflow-wrap: anywhere;
}

.ui-form-section > :deep(.ui-field:last-child),
.ui-form-section > :deep(.ui-form-section:last-child) {
  margin-bottom: 0;
}
</style>
