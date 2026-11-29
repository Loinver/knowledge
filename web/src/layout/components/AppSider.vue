<script setup lang="ts">
import { FocusScope } from 'reka-ui'
import { nextTick, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'

import AppIcon from '@/components/AppIcon.vue'
import StarMark from '@/components/StarMark.vue'
import UiPopover from '@/components/ui/UiPopover.vue'
import { menuLeaves, type MenuNode, menuTrail } from '@/layout/navigation/menuConfig'
import { useNavigation } from '@/layout/navigation/useNavigation'
import { useAuthStore } from '@/stores/auth'
import { useUiStore } from '@/stores/ui'

import ModuleNavigation from './ModuleNavigation.vue'
import NavigationBranch from './NavigationBranch.vue'

defineProps<{ compact: boolean }>()
const emit = defineEmits<{ 'toggle-navigation': [] }>()
const { t } = useI18n()
const auth = useAuthStore()
const openModuleKey = ref<string | null>(null)
const ui = useUiStore()
const { tree, menuOptions, activeKey, expandedKeys, selectMenu, expandMenuPath } = useNavigation()
function openModule(node: MenuNode) {
  if (node.children?.length) {
    toggle(node.key)
    return
  }
  const destination = menuLeaves([node])[0]
  if (destination) selectMenu(node.defaultRoute ?? destination.key)
}
function moduleActive(node: MenuNode) {
  return menuTrail(activeKey.value, [node]).length > 0
}
if (!expandedKeys.value.length) expandedKeys.value = ['group:semantic-assets']
const navigation = ref<HTMLElement | null>(null)
const toggleButton = ref<HTMLButtonElement | null>(null)
function toggle(key: string) {
  expandedKeys.value = expandMenuPath(
    expandedKeys.value.includes(key)
      ? expandedKeys.value.filter((value) => value !== key)
      : [...expandedKeys.value, key],
  )
}
function close() {
  ui.closeMobileSider()
  document.getElementById('nav-toggle')?.focus()
}
watch(
  () => ui.collapsed,
  async (collapsed) => {
    if (!ui.narrow) {
      if (!collapsed && document.activeElement?.id === 'nav-toggle') {
        await nextTick()
        toggleButton.value?.focus()
      }
      return
    }
    await nextTick()
    if (collapsed) document.getElementById('nav-toggle')?.focus()
    else navigation.value?.querySelector<HTMLElement>('button')?.focus()
  },
)
</script>
<template>
  <FocusScope
    :trapped="ui.narrow && !ui.collapsed"
    :loop="ui.narrow && !ui.collapsed"
    as-child
    @mount-auto-focus="$event.preventDefault()"
    @unmount-auto-focus="$event.preventDefault()"
  >
    <aside
      class="app-sider"
      :class="{ 'is-collapsed': compact }"
      :inert="(ui.narrow && ui.collapsed) || undefined"
      @keydown.esc.stop="close"
    >
      <RouterLink
        class="brand"
        :to="{ name: 'dashboard' }"
        :aria-label="t('app.title')"
        :title="t('app.title')"
      >
        <StarMark :size="28" /><span v-if="!compact" class="brand-text"
          ><strong>{{ t('app.title') }}</strong
          ><small>{{ t('navigation.brandSubtitle') }}</small></span
        >
      </RouterLink>
      <div v-if="!compact" class="workspace-context">
        <span class="workspace-avatar" aria-hidden="true">{{
          auth.initial || t('app.shortName')
        }}</span>
        <span class="workspace-identity">
          <strong>{{ t('navigation.workspace') }}</strong>
          <small>{{ auth.displayName || t('account.anonymous') }}</small>
        </span>
      </div>
      <p v-if="!compact" class="navigation-caption">{{ t('navigation.sections') }}</p>
      <nav ref="navigation" class="sider-scroll" :aria-label="t('ds.primaryNavigation')">
        <ul v-if="ui.narrow" class="navigation">
          <NavigationBranch
            v-for="option in menuOptions"
            :key="String(option.key)"
            :node="option"
            :active="activeKey"
            :expanded="expandedKeys"
            :collapsed="ui.collapsed"
            @select="selectMenu"
            @toggle="toggle"
            @expand="ui.toggleSider()"
          />
        </ul>
        <ul v-else class="navigation module-rail">
          <li v-for="node in tree" :key="node.key" class="nav-branch">
            <UiPopover
              v-if="compact && node.children"
              :show="openModuleKey === node.key"
              :width="220"
              @update:show="openModuleKey = $event ? node.key : null"
            >
              <template #trigger>
                <button
                  type="button"
                  class="rail-item"
                  :class="{ 'is-active': moduleActive(node) }"
                  :aria-label="t(node.labelKey)"
                  :aria-current="moduleActive(node) ? 'page' : undefined"
                  :title="t(node.labelKey)"
                >
                  <AppIcon v-if="node.icon" :name="node.icon" :size="21" />
                </button>
              </template>
              <strong class="module-title">{{ t(node.labelKey) }}</strong>
              <ModuleNavigation :nodes="node.children" @navigate="openModuleKey = null" />
            </UiPopover>
            <button
              v-else
              type="button"
              class="rail-item"
              :class="{ 'is-active': !node.children && moduleActive(node) }"
              :aria-label="t(node.labelKey)"
              :aria-current="!node.children && moduleActive(node) ? 'page' : undefined"
              :aria-expanded="node.children ? expandedKeys.includes(node.key) : undefined"
              :title="t(node.labelKey)"
              @click="openModule(node)"
            >
              <AppIcon v-if="node.icon" :name="node.icon" :size="21" />
              <span v-if="!compact">{{ t(node.labelKey) }}</span>
              <AppIcon
                v-if="!compact && node.children"
                name="chevron"
                :size="14"
                class="rail-chevron"
                :class="{ opened: expandedKeys.includes(node.key) }"
              />
            </button>
            <ModuleNavigation
              v-if="!compact && node.children && expandedKeys.includes(node.key)"
              :nodes="node.children"
            />
          </li>
        </ul>
      </nav>
      <div class="sider-foot">
        <p v-if="!compact" class="workspace-note">{{ t('navigation.workspaceHint') }}</p>
        <button
          ref="toggleButton"
          type="button"
          class="sider-toggle"
          :aria-label="compact ? t('layout.expandSider') : t('layout.collapseSider')"
          :title="compact ? t('layout.expandSider') : t('layout.collapseSider')"
          @click="emit('toggle-navigation')"
        >
          <AppIcon name="menu" :size="18" />
          <span v-if="!compact">{{ t('layout.collapseSider') }}</span>
        </button>
      </div>
    </aside>
  </FocusScope>
</template>
<style scoped>
.app-sider {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  height: 100%;
  color: var(--rail-foreground);
  background: var(--rail-background);
  border-right: 1px solid var(--border-muted);
}
.brand {
  display: flex;
  flex: none;
  justify-content: flex-start;
  gap: 16px;
  padding: 24px 28px;
  align-items: center;
  min-height: 100px;
  color: var(--foreground-primary);
  text-decoration: none;
}
.brand :deep(svg) {
  flex: none;
  color: var(--action-primary);
}
.brand-text {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.brand-text strong {
  font-size: 20px;
  font-weight: 650;
}
.brand-text strong,
.brand-text small {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.brand-text small {
  margin-top: 5px;
  font-size: 12px;
  letter-spacing: 0.12em;
  line-height: 1.5;
  white-space: normal;
  color: var(--foreground-muted);
}
.workspace-context {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  margin: 8px 16px 20px;
  padding: 10px;
  border: 1px solid var(--border-default);
  border-radius: var(--radius-control);
}
.workspace-avatar {
  display: grid;
  place-items: center;
  flex: none;
  width: 30px;
  height: 30px;
  color: var(--action-primary);
  background: var(--action-soft);
  border-radius: 6px;
  font-size: 13px;
  font-weight: 600;
}
.workspace-identity {
  display: grid;
  gap: 3px;
  min-width: 0;
}
.workspace-identity strong,
.workspace-identity small {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.workspace-identity strong {
  font-size: 13px;
  font-weight: 500;
  color: var(--foreground-primary);
}
.workspace-identity small,
.navigation-caption {
  font-size: 12px;
  color: var(--foreground-muted);
}
.navigation-caption {
  margin: 0;
  padding: 0 28px 10px;
}
.sider-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 0 16px 12px;
}
.sider-scroll :deep(.module-navigation) {
  max-height: none;
  overflow: visible;
}
.navigation {
  padding: 0;
  margin: 0;
  list-style: none;
}
.module-rail {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-height: 100%;
}
.rail-item {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: flex-start;
  gap: 12px;
  width: 100%;
  min-height: 42px;
  padding: 11px 12px;
  color: var(--rail-foreground);
  background: none;
  border: 0;
  border-radius: 7px;
}
.rail-item span {
  flex: 1;
  font-size: 13px;
  line-height: 1.4;
  text-align: left;
  overflow-wrap: anywhere;
}
.rail-item:hover {
  background: var(--rail-active);
  color: var(--rail-selected);
}
.rail-item.is-active {
  background: var(--rail-active);
  color: var(--rail-selected);
  position: relative;
}
.rail-item.is-active {
  font-weight: 600;
}
.rail-chevron {
  flex: none;
  transition: transform var(--duration-fast);
}
.rail-chevron.opened {
  transform: rotate(90deg);
}
.rail-item:focus-visible {
  outline-color: var(--rail-selected);
  outline-offset: 2px;
}
.is-collapsed .brand,
.is-collapsed .rail-item {
  justify-content: center;
  padding-inline: 0;
}
.is-collapsed .sider-scroll {
  padding-inline: 8px;
}
.is-collapsed .brand {
  min-height: 80px;
}
.module-title {
  display: block;
  padding: 8px 12px;
  color: var(--foreground-primary);
  font-size: var(--font-small);
}
.sider-foot {
  flex: none;
  margin: 0 16px;
  padding: 12px 0;
  border-top: 1px solid var(--border-muted);
  font-size: 12px;
  line-height: 1.6;
}
.workspace-note {
  margin: 0 8px 8px;
  color: var(--foreground-muted);
}
.sider-toggle {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-height: 36px;
  padding: 8px;
  color: var(--foreground-secondary);
  background: transparent;
  border: 0;
  border-radius: var(--radius-control);
  font-size: 13px;
  text-align: left;
}
.sider-toggle:hover {
  background: var(--surface-hover);
}
.is-collapsed .sider-toggle {
  justify-content: center;
}
@media (max-width: 1279px) {
  .brand {
    padding-inline: 20px;
    gap: 12px;
  }
  .sider-scroll {
    padding-inline: 12px;
  }
  .workspace-context {
    margin-inline: 12px;
  }
}
@media (max-width: 767px) {
  .app-sider {
    position: fixed;
    z-index: var(--z-navigation);
    top: 0;
    bottom: 0;
    left: 0;
    width: min(260px, calc(100vw - 48px));
    transition: transform var(--duration-normal);
    box-shadow: var(--shadow-overlay);
  }
  .app-sider.is-collapsed {
    transform: translateX(-105%);
    pointer-events: none;
  }
  .brand {
    justify-content: flex-start;
    gap: 12px;
    padding: 0 20px;
  }
  .sider-scroll {
    padding: 12px;
  }
  .app-sider :deep(.nav-item) {
    color: var(--rail-foreground);
  }
  .app-sider :deep(.nav-item:hover),
  .app-sider :deep(.nav-item.is-active) {
    color: var(--rail-selected);
    background: var(--rail-active);
  }
  .app-sider :deep(.nav-item:focus-visible) {
    outline-color: var(--rail-selected);
  }
}
</style>
