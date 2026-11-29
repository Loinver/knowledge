<script setup lang="ts">
import UiModal from '@/components/ui/UiModal.vue'

import FormActions from './FormActions.vue'
defineProps<{ show: boolean; title: string; submitting?: boolean }>()
const emit = defineEmits<{ 'update:show': [show: boolean] }>()
</script>
<template>
  <UiModal
    class="ui-dialog-form"
    :show="show"
    :title="title"
    :mask-closable="!submitting"
    :close-on-esc="!submitting"
    :closable="!submitting"
    @update:show="emit('update:show', $event)"
  >
    <slot />
    <template v-if="$slots.actions" #footer>
      <FormActions :submitting="submitting"><slot name="actions" /></FormActions>
    </template>
  </UiModal>
</template>

<!-- The overlay is teleported; keep these rules limited to this wrapper's forwarded class. -->
<style>
.ui-dialog-form {
  max-width: calc(100vw - var(--space-5));
  max-height: calc(100dvh - var(--space-6));
}

.ui-dialog-form > .ui-overlay-body {
  min-width: 0;
  scrollbar-gutter: stable;
  scroll-padding-block: var(--space-5);
}

@media (max-width: 767px) {
  .ui-dialog-form {
    max-height: calc(100dvh - var(--space-5));
  }

  .ui-dialog-form > .ui-overlay-body {
    scroll-padding-block: var(--space-4);
  }
}
</style>
