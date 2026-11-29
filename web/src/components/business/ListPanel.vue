<script setup lang="ts">
defineSlots<{
  header?(): unknown
  search?(): unknown
  summary?(): unknown
  default(): unknown
  footer?(): unknown
}>()
</script>

<template>
  <section class="list-panel">
    <div v-if="$slots.header" class="list-panel-header"><slot name="header" /></div>
    <div v-if="$slots.search" class="list-panel-search"><slot name="search" /></div>
    <div v-if="$slots.summary" class="list-panel-summary"><slot name="summary" /></div>
    <div class="list-panel-content"><slot /></div>
    <div v-if="$slots.footer" class="list-panel-footer"><slot name="footer" /></div>
  </section>
</template>

<style scoped>
.list-panel {
  --table-surface-border-width: 0px;
  --table-surface-radius: 0px;
  min-width: 0;
  background: var(--surface-panel);
  border: 1px solid var(--border-muted);
  border-radius: var(--radius-panel);
}
.list-panel-header {
  min-width: 0;
  border-radius: var(--radius-panel) var(--radius-panel) 0 0;
  border-bottom: 1px solid var(--border-muted);
}
.list-panel-search {
  min-width: 0;
  padding-inline: var(--space-4);
  border-bottom: 1px solid var(--border-muted);
}
.list-panel-summary,
.list-panel-content {
  min-width: 0;
}
.list-panel-footer {
  padding: var(--space-3) var(--space-4);
  border-top: 1px solid var(--border-muted);
}
</style>
