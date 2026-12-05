<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'

import AppIcon from '@/components/AppIcon.vue'
import { UiButton, UiDropdown } from '@/components/ui'
import { hasBusyDrafts, hasDirtyDrafts } from '@/composables/draftRegistry'
import { identityFor } from '@/layout/navigation/routeIdentity'

import type { WorkspaceTab } from './useWorkspace'
import { useWorkspace } from './useWorkspace'

const { t } = useI18n()
const router = useRouter()
const workspace = useWorkspace()!
const { tabs, active, pending } = workspace
const bar = ref<HTMLElement>()
function label(tab: WorkspaceTab) {
  return (
    (tab.label ? `${tab.label}${tab.route.params.id ? ` · #${tab.route.params.id}` : ''}` : '') ||
    `${t(identityFor(tab.route.name)?.title ?? 'app.title')}${tab.route.params.id ? ` · ${tab.route.params.id}` : ''}`
  )
}
const options = computed(() => [
  { key: 'refresh', label: t('workspace.refresh') },
  { key: 'others', label: t('workspace.closeOthers') },
  { key: 'saved', label: t('workspace.closeSaved') },
  { key: 'preferences', label: t('account.preferences') },
  { type: 'divider' as const, key: 'divider' },
  ...tabs.value.map((tab) => ({
    key: `page:${tab.id}`,
    label: `${label(tab)}${hasDirtyDrafts(tab.id) ? ` · ${t('workspace.unsaved')}` : ''}`,
  })),
])
function select(key: string | number) {
  if (pending.value) return
  if (typeof key === 'string' && key.startsWith('page:')) {
    const tab = tabs.value.find((item) => item.id === key.slice(5))
    if (tab) void router.push(tab.route.fullPath)
  }
  if (key === 'refresh') workspace.refresh()
  if (key === 'others')
    void workspace.close(tabs.value.filter((tab) => tab.id !== active.value).map((tab) => tab.id))
  if (key === 'saved')
    void workspace.close(
      tabs.value
        .filter((tab) => !hasDirtyDrafts(tab.id) && !hasBusyDrafts(tab.id))
        .map((tab) => tab.id),
    )
  if (key === 'preferences') workspace.visit('account-preferences')
}
watch(active, async () => {
  await nextTick()
  bar.value
    ?.querySelector('[aria-current="page"]')
    ?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
})
function move(event: KeyboardEvent, index: number) {
  const buttons = bar.value?.querySelectorAll<HTMLButtonElement>('.workspace-tab-link')
  if (!buttons?.length) return
  const next =
    event.key === 'ArrowRight'
      ? (index + 1) % buttons.length
      : event.key === 'ArrowLeft'
        ? (index + buttons.length - 1) % buttons.length
        : event.key === 'Home'
          ? 0
          : event.key === 'End'
            ? buttons.length - 1
            : -1
  if (next >= 0) {
    event.preventDefault()
    buttons[next]?.focus()
  }
}
</script>

<template>
  <nav class="workspace-tabs" :aria-label="t('workspace.tabs')">
    <div ref="bar" class="workspace-tabs-scroll">
      <div
        v-for="(tab, index) in tabs"
        :key="tab.id"
        class="workspace-tab"
        :class="{ 'is-active': active === tab.id }"
      >
        <button
          class="workspace-tab-link"
          type="button"
          :aria-current="active === tab.id ? 'page' : undefined"
          :title="label(tab)"
          :disabled="pending"
          @click="router.push(tab.route.fullPath)"
          @keydown="move($event, index)"
        >
          <span>{{ label(tab) }}</span
          ><span
            v-if="hasDirtyDrafts(tab.id)"
            class="dirty-mark"
            :aria-label="t('workspace.unsaved')"
            :title="t('workspace.unsaved')"
            >{{ t('workspace.dirtyMark') }}</span
          >
        </button>
        <button
          v-if="tab.route.name !== 'dashboard'"
          class="workspace-tab-close"
          type="button"
          :disabled="pending || hasBusyDrafts(tab.id)"
          :aria-label="t('workspace.close', { name: label(tab) })"
          @click="workspace.close([tab.id])"
        >
          <AppIcon name="close" :size="12" />
        </button>
      </div>
    </div>
    <UiDropdown :options="options" @select="select"
      ><UiButton quaternary size="small" :aria-label="t('workspace.actions')"
        ><AppIcon name="menu" :size="16" /></UiButton
    ></UiDropdown>
  </nav>
</template>

<style scoped>
.workspace-tabs {
  display: flex;
  align-items: center;
  flex: none;
  gap: 8px;
  height: 36px;
  padding: 0 16px;
  background: var(--surface-panel);
  border-bottom: 1px solid var(--border-default);
  min-width: 0;
}
.workspace-tabs-scroll {
  display: flex;
  flex: 1;
  min-width: 0;
  height: 100%;
  overflow-x: auto;
  scrollbar-width: thin;
}
.workspace-tab {
  display: flex;
  flex: none;
  align-items: center;
  max-width: 240px;
  border-right: 1px solid var(--border-muted);
  border-bottom: 2px solid transparent;
}
.workspace-tab.is-active {
  border-bottom-color: var(--action-primary);
  background: var(--surface-inset);
}
.workspace-tab-link {
  display: flex;
  gap: 6px;
  align-items: center;
  min-width: 0;
  height: 32px;
  padding: 0 10px;
  color: var(--foreground-secondary);
  font-size: var(--font-small);
  border: 0;
  background: transparent;
  cursor: pointer;
}
.workspace-tab-link > span:first-child {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.is-active .workspace-tab-link {
  color: var(--action-primary);
  font-weight: 600;
}
.workspace-tab-close {
  display: grid;
  place-items: center;
  flex: none;
  width: 26px;
  height: 28px;
  padding: 0;
  border: 0;
  border-radius: var(--radius-control);
  background: transparent;
  color: var(--foreground-muted);
  cursor: pointer;
}
.workspace-tab-close:hover {
  background: var(--bg-hover);
  color: var(--foreground-primary);
}
.workspace-tab-close:disabled {
  opacity: 0.4;
  cursor: default;
}
.workspace-tab-link:focus-visible,
.workspace-tab-close:focus-visible {
  outline: 2px solid var(--action-primary);
  outline-offset: -2px;
}
.dirty-mark {
  flex: none;
  color: var(--warning);
}
</style>
