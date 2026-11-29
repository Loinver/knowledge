<script setup lang="ts">
import { ArrowLeft, Home, MapPinOff, ShieldX } from '@lucide/vue'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'

import { Button } from '@/components/ui/primitives/button'
const route = useRoute()
const router = useRouter()
const { t } = useI18n()
const forbidden = computed(() => route.name === 'forbidden')
const errorCode = computed(() => (forbidden.value ? 403 : 404))
</script>
<template>
  <section class="error-page">
    <span class="error-code">{{ errorCode }}</span
    ><component :is="forbidden ? ShieldX : MapPinOff" :size="46" />
    <h1>{{ t(forbidden ? 'p.state.forbidden' : 'p.error.notFound') }}</h1>
    <p>{{ t(forbidden ? 'p.state.forbiddenHint' : 'p.error.notFoundHint') }}</p>
    <div class="row">
      <Button variant="outline" @click="router.back()"><ArrowLeft />{{ t('p.common.back') }}</Button
      ><Button @click="router.push('/')"><Home />{{ t('p.error.home') }}</Button>
    </div>
  </section>
</template>
