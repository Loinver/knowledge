<script setup lang="ts">
import { ShieldX } from '@lucide/vue'
import { onBeforeUnmount, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'

import { UiAlert, UiButton } from '@/components/ui'
import { useApiError } from '@/composables/useApiError'
import { useAuthStore } from '@/stores/auth'

import { recoveryTarget } from './recoveryTarget'

const { t } = useI18n()
const router = useRouter()
const route = useRoute()
const auth = useAuthStore()
const statusCode = 403
const refreshing = ref(false)
const feedback = ref('')
const failed = ref(false)
const { toMessage } = useApiError()
let alive = true
onBeforeUnmount(() => {
  alive = false
})
async function refreshPermissions() {
  if (refreshing.value) return
  refreshing.value = true
  feedback.value = ''
  const key = route.fullPath
  try {
    const result = await auth.loadMe()
    if (!alive || key !== route.fullPath) return
    const target = recoveryTarget(router, route.query.redirect)
    if (result === 'stale') return
    if (result === 'unauthenticated') {
      await router.replace({ name: 'login', query: { redirect: target ?? '/' } })
      return
    }
    if (result === 'unavailable') {
      failed.value = true
      feedback.value = toMessage(auth.identityError)
      return
    }
    if (target && (!router.resolve(target).meta.adminOnly || auth.isAdmin)) {
      await router.replace(target)
      return
    }
    failed.value = false
    feedback.value = t('account.permissionsUnchanged')
  } finally {
    refreshing.value = false
  }
}
</script>

<template>
  <main class="error-workspace">
    <section class="error-panel">
      <div class="error-code">
        <strong>{{ statusCode }}</strong
        ><span>{{ t('operationsUi.error403') }}</span>
      </div>
      <ShieldX class="error-symbol" :size="46" aria-hidden="true" />
      <div class="error-content">
        <span class="eyebrow">{{ t('operationsUi.recovery') }}</span>
        <h1>{{ t('page.forbiddenTitle') }}</h1>
        <p>{{ t('page.forbiddenHint') }}</p>
        <UiAlert v-if="feedback" :type="failed ? 'error' : 'info'" role="status">{{
          feedback
        }}</UiAlert>
        <dl class="error-identity">
          <div>
            <dt>{{ t('auth.username') }}</dt>
            <dd>{{ auth.user?.username ?? t('account.anonymous') }}</dd>
          </div>
          <div>
            <dt>{{ t('account.role') }}</dt>
            <dd>{{ auth.user ? t(`account.roles.${auth.user.role}`) : t('common.noneValue') }}</dd>
          </div>
        </dl>
        <div class="error-actions">
          <UiButton :loading="refreshing" @click="refreshPermissions">{{
            t('appUi.refreshPermissions')
          }}</UiButton>
          <UiButton type="primary" @click="router.push({ name: 'dashboard' })">{{
            t('page.backToDashboard')
          }}</UiButton>
        </div>
      </div>
    </section>
  </main>
</template>

<style scoped src="./ErrorWorkspace.css"></style>
