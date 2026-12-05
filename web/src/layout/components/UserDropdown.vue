<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'

import ApiErrorDiagnostics from '@/components/ApiErrorDiagnostics.vue'
import { UiDropdown, useDialog, useMessage } from '@/components/ui'
import { hasBusyDrafts, hasDirtyDrafts } from '@/composables/draftRegistry'
import { useAuthStore } from '@/stores/auth'

const { t } = useI18n()
const router = useRouter()
const auth = useAuthStore()
const dialog = useDialog()
const message = useMessage()

const options = computed(() => [
  { key: 'profile', label: t('account.profile') },
  { key: 'security', label: t('account.security') },
  { key: 'preferences', label: t('account.preferences') },
  { type: 'divider' as const, key: 'd1' },
  { key: 'logout', label: t('account.logout') },
])

function onSelect(key: string | number) {
  if (key === 'profile') void router.push({ name: 'account-profile' })
  else if (key === 'security') void router.push({ name: 'account-security' })
  else if (key === 'preferences') void router.push({ name: 'account-preferences' })
  else if (key === 'logout') confirmLogout()
}

function confirmLogout() {
  dialog.warning({
    restoreFocusTo: document.getElementById('account-menu-trigger'),
    title: () => t('account.logoutConfirmTitle'),
    content: () =>
      [t('account.logoutConfirmBody'), hasDirtyDrafts() ? t('ui.unsaved') : '']
        .filter(Boolean)
        .join('\n'),
    positiveText: () => t('common.confirm'),
    negativeText: () => t('common.cancel'),
    onPositiveClick: async () => {
      if (hasBusyDrafts()) {
        message.warning(() => t('ui.draftBusy'))
        return false
      }
      if (!(await auth.logout(() => true))) return false
      message.success(() => t('account.loggedOut'))
      await router.push({ name: 'login' })
    },
  })
}
</script>

<template>
  <ApiErrorDiagnostics
    :can-audit="auth.isAdmin"
    @audit="(id) => router.push({ name: 'system-audit-logs', query: { correlation: id } })"
  />
  <UiDropdown :options="options" trigger="click" @select="onSelect">
    <button
      id="account-menu-trigger"
      class="user-trigger"
      type="button"
      :aria-label="t('account.menu')"
      :title="auth.displayName || t('account.anonymous')"
    >
      <span class="avatar" aria-hidden="true">
        <img v-if="auth.user?.avatar_url" :src="auth.user.avatar_url" alt="" />
        <template v-else>{{ auth.initial || '?' }}</template>
      </span>
    </button>
  </UiDropdown>
</template>

<style scoped>
.user-trigger {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  height: var(--control-height);
  padding: 0 0 0 14px;
  margin-left: 6px;
  color: var(--text);
  background: transparent;
  border: 0;
  border-left: 1px solid var(--border-default);
  cursor: pointer;
  transition: background-color var(--transition-base);
}
.user-trigger:hover {
  background: var(--bg-hover);
}
.avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  overflow: hidden;
  color: var(--foreground-primary);
  font-size: var(--font-caption);
  font-weight: 500;
  background: var(--surface-inset);
  border: 1px solid var(--border-default);
  border-radius: 50%;
}
.avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

@media (max-width: 767px) {
  .user-trigger {
    padding: 0 var(--space-1);
  }
}
</style>
