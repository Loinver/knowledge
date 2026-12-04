<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'

import { UiAlert, UiButton } from '@/components/ui'
import { useApiError } from '@/composables/useApiError'
import { useAuthStore } from '@/stores/auth'

import { recoveryTarget } from './recoveryTarget'

const { t } = useI18n()
const auth = useAuthStore()
const route = useRoute()
const router = useRouter()
const { toMessage } = useApiError()
const refreshing = ref(false)
let alive = true
onBeforeUnmount(() => {
  alive = false
})
async function retry() {
  if (refreshing.value) return
  refreshing.value = true
  const target = recoveryTarget(router, route.query.redirect) ?? '/'
  const key = route.fullPath
  try {
    const result = await auth.loadMe()
    if (!alive || key !== route.fullPath) return
    if (result === 'authenticated') await router.replace(target)
    else if (result === 'unauthenticated')
      await router.replace({ name: 'login', query: { redirect: target } })
  } finally {
    refreshing.value = false
  }
}
async function signInAgain() {
  if (refreshing.value) return
  const target = recoveryTarget(router, route.query.redirect) ?? '/'
  refreshing.value = true
  try {
    if (!(await auth.logout())) return
    if (alive) await router.replace({ name: 'login', query: { redirect: target } })
  } finally {
    refreshing.value = false
  }
}
</script>

<template>
  <main class="error-workspace">
    <section class="error-panel">
      <div class="error-content">
        <h1>{{ t('account.identityUnavailable') }}</h1>
        <p>{{ t('account.identityUnavailableHint') }}</p>
        <UiAlert v-if="auth.identityError" type="error" role="alert">{{
          toMessage(auth.identityError)
        }}</UiAlert>
        <div class="error-actions">
          <UiButton type="primary" :loading="refreshing" @click="retry">{{
            t('ui.retry')
          }}</UiButton>
          <UiButton :disabled="refreshing" @click="signInAgain">{{
            t('account.signInAgain')
          }}</UiButton>
        </div>
      </div>
    </section>
  </main>
</template>

<style scoped src="./ErrorWorkspace.css"></style>
