<script setup lang="ts">
import UiDrawer from '@/components/ui/UiDrawer.vue'
import UiDrawerContent from '@/components/ui/UiDrawerContent.vue'

import FormActions from './FormActions.vue'
defineProps<{ show: boolean; title: string; submitting?: boolean; width?: number | string }>()
const emit = defineEmits<{ 'update:show': [show: boolean] }>()
</script>
<template>
  <UiDrawer
    class="ui-sheet-form"
    :show="show"
    :width="width"
    :mask-closable="!submitting"
    :close-on-esc="!submitting"
    @update:show="emit('update:show', $event)"
  >
    <UiDrawerContent :title="title" :closable="!submitting">
      <slot />
      <template v-if="$slots.actions" #footer>
        <FormActions :submitting="submitting"><slot name="actions" /></FormActions>
      </template>
    </UiDrawerContent>
  </UiDrawer>
</template>

<!-- The overlay is teleported; keep these rules limited to this wrapper's forwarded class. -->
<style>
.ui-sheet-form > .ui-sheet-content {
  flex: 1;
  max-height: 100%;
}

.ui-sheet-form > .ui-sheet-content > .ui-overlay-body {
  min-width: 0;
  scrollbar-gutter: stable;
  scroll-padding-block: var(--space-5);
}

@media (max-width: 767px) {
  .ui-sheet-form > .ui-sheet-content > .ui-overlay-body {
    scroll-padding-block: var(--space-4);
  }
}
</style>
