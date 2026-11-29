<script setup lang="ts">
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/primitives/dialog'
defineProps<{ open: boolean; title: string; description?: string; wide?: boolean }>()
const emit = defineEmits<{ 'update:open': [value: boolean] }>()
</script>
<template>
  <Dialog :open="open" @update:open="emit('update:open', $event)"
    ><DialogContent class="prototype-modal" :class="{ 'wide-modal': wide }"
      ><DialogHeader
        ><DialogTitle>{{ title }}</DialogTitle
        ><DialogDescription>{{ description || title }}</DialogDescription></DialogHeader
      ><slot />
      <div v-if="$slots.footer" class="modal-footer"><slot name="footer" /></div></DialogContent
  ></Dialog>
</template>
