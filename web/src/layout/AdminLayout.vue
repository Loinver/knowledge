<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { computed, watchEffect } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterView, useRoute, useRouter } from 'vue-router'

import { useMessage } from '@/components/ui'
import AppHeader from '@/layout/components/AppHeader.vue'
import AppSider from '@/layout/components/AppSider.vue'
import { providePageIdentity } from '@/layout/navigation/usePageIdentity'
import { provideWorkspace } from '@/layout/workspace/useWorkspace'
import WorkspacePage from '@/layout/workspace/WorkspacePage.vue'
import WorkspaceTabs from '@/layout/workspace/WorkspaceTabs.vue'
import { useAuthStore } from '@/stores/auth'
import { useUiStore } from '@/stores/ui'

const ui = useUiStore()
const { t } = useI18n()
const router = useRouter()
const route = useRoute()
const auth = useAuthStore()
const message = useMessage()
const identity = providePageIdentity()
const { multiTabs } = storeToRefs(ui)
const workspace = provideWorkspace(
  router,
  multiTabs,
  () => `${auth.user?.id ?? ''}:${auth.user?.role ?? ''}`,
  (key) => message.warning(t(key)),
)
const { tabs, active, current } = workspace
function pageIdentity(id: string, label: string) {
  const tab = tabs.value.find((item) => item.id === id)
  if (tab) tab.label = label
}
// Labels are supplied only by the page that owns the loaded object.
watchEffect(() => {
  identity.value = current.value
    ? {
        path: current.value.route.fullPath,
        label: current.value.label,
        owner: Symbol.for('workspace-identity'),
      }
    : null
})
const compact = computed(() => ui.collapsed)
function toggleNavigation() {
  ui.toggleSider()
}
</script>
<template>
  <a class="skip-link" href="#main-content">{{ t('ds.skipToContent') }}</a>
  <div class="admin-layout" :class="{ 'is-collapsed': compact }">
    <AppSider :compact="compact" @toggle-navigation="toggleNavigation" />
    <button
      v-if="ui.narrow && !ui.collapsed"
      class="mobile-backdrop"
      type="button"
      :aria-label="t('layout.collapseSider')"
      @click="ui.closeMobileSider()"
    />
    <div class="admin-main">
      <AppHeader :compact="compact" @toggle-navigation="toggleNavigation" />
      <WorkspaceTabs v-if="ui.multiTabs && !ui.narrow" />
      <main id="main-content" tabindex="-1" class="content" :data-table-density="ui.tableDensity">
        <template v-if="auth.isAuthenticated">
          <template v-for="tab in tabs" :key="tab.id">
            <KeepAlive v-if="tab.retained" :max="1">
              <WorkspacePage
                v-if="active === tab.id"
                :key="`${tab.id}:${tab.version}`"
                :tab="tab"
                @identity="pageIdentity"
              />
            </KeepAlive>
            <WorkspacePage
              v-else-if="active === tab.id"
              :key="`${tab.id}:${tab.version}`"
              :tab="tab"
              @identity="pageIdentity"
            />
          </template>
        </template>
        <div v-if="route.name === 'forbidden'" class="fallback-page"><RouterView /></div>
      </main>
    </div>
  </div>
</template>
<style scoped>
.admin-layout {
  display: grid;
  grid-template-columns: var(--sider-width) minmax(0, 1fr);
  height: 100dvh;
  overflow: hidden;
}
.admin-layout.is-collapsed {
  grid-template-columns: var(--sider-collapsed-width) minmax(0, 1fr);
}
.admin-main {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
}
.content {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  overscroll-behavior: contain;
  scrollbar-gutter: stable;
  scroll-padding-block: var(--space-4);
  background: var(--surface-background);
}
.content--bleed {
  padding: 0;
  overflow: hidden;
}
.fallback-page {
  overflow: auto;
  padding: var(--page-gutter-block) var(--page-gutter);
}
.mobile-backdrop {
  position: fixed;
  z-index: var(--z-nav-backdrop);
  inset: 0;
  width: 100%;
  height: 100%;
  padding: 0;
  background: var(--overlay-scrim);
  border: 0;
}
.skip-link {
  position: fixed;
  z-index: var(--z-toast);
  top: var(--space-2);
  left: var(--space-2);
  padding: var(--space-2) var(--space-3);
  color: var(--action-foreground);
  background: var(--action-primary);
  border-radius: var(--radius-control);
  transform: translateY(-160%);
}
.skip-link:focus {
  transform: translateY(0);
}
@media (max-width: 767px) {
  .admin-layout,
  .admin-layout.is-collapsed {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
