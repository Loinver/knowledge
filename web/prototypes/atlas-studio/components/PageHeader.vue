<script setup lang="ts">
import { ArrowLeft } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'

import { Button } from '@/components/ui/primitives/button'
defineProps<{ title: string; description?: string; back?: string; eyebrow?: string }>()
const router = useRouter()
const { t } = useI18n()
</script>
<template>
  <header class="page-header">
    <div class="page-heading">
      <Button
        v-if="back"
        variant="ghost"
        size="icon"
        :aria-label="t('p.common.back')"
        @click="router.push(back)"
        ><ArrowLeft
      /></Button>
      <div>
        <p v-if="eyebrow" class="eyebrow">{{ eyebrow }}</p>
        <h1>{{ title }}</h1>
        <p v-if="description" class="page-description">{{ description }}</p>
      </div>
    </div>
    <div class="page-actions"><slot /></div>
  </header>
</template>
