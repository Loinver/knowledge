<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'

import { menuLeaves, type MenuNode } from '@/layout/navigation/menuConfig'
import { useNavigation } from '@/layout/navigation/useNavigation'
import { useWorkspace } from '@/layout/workspace/useWorkspace'

const { t, locale } = useI18n()
const props = defineProps<{ nodes?: MenuNode[] }>()
const emit = defineEmits<{ navigate: [] }>()
const { trail, activeKey } = useNavigation()
const workspace = useWorkspace()
const sections = computed(() => props.nodes ?? trail.value[0]?.children ?? [])
const navigation = ref<HTMLElement | null>(null)
function reveal(target?: HTMLElement | null) {
  const element = navigation.value?.closest<HTMLElement>('.sider-scroll') ?? navigation.value
  const active = target ?? navigation.value?.querySelector<HTMLElement>('[aria-current="page"]')
  if (!element || !active) return
  const bounds = element.getBoundingClientRect()
  const item = active.getBoundingClientRect()
  if (item.top < bounds.top) element.scrollTop += item.top - bounds.top
  else if (item.bottom > bounds.bottom) element.scrollTop += item.bottom - bounds.bottom
}
let resizeObserver: ResizeObserver | undefined
watch(navigation, (element) => {
  resizeObserver?.disconnect()
  if (!element) return
  resizeObserver = new ResizeObserver(() => reveal())
  resizeObserver.observe(element)
})
onBeforeUnmount(() => resizeObserver?.disconnect())
watch(
  [activeKey, locale],
  async () => {
    await nextTick()
    reveal()
  },
  { immediate: true },
)
</script>

<template>
  <nav
    v-if="sections.length"
    ref="navigation"
    class="module-navigation"
    :aria-label="t('studio.moduleNavigation')"
    @focusin="reveal($event.target as HTMLElement)"
  >
    <template v-for="section in sections" :key="section.key">
      <span v-if="section.children" class="section-caption">{{ t(section.labelKey) }}</span>
      <RouterLink
        v-for="leaf in menuLeaves([section])"
        :key="leaf.key"
        :to="workspace?.destination(leaf.key) ?? { name: leaf.key }"
        class="module-link"
        :class="{ 'is-active': activeKey === leaf.key }"
        :aria-current="activeKey === leaf.key ? 'page' : undefined"
        @click="emit('navigate')"
        >{{ t(leaf.labelKey) }}</RouterLink
      >
    </template>
  </nav>
</template>

<style scoped>
.module-navigation {
  display: flex;
  flex-direction: column;
  flex: none;
  gap: 2px;
  max-height: 55dvh;
  padding: 4px 0 10px 24px;
  overflow-y: auto;
}
.module-link {
  display: inline-flex;
  flex: none;
  align-items: center;
  min-height: 36px;
  padding: 8px 12px;
  color: var(--foreground-secondary);
  font-size: var(--font-small);
  text-decoration: none;
  border-radius: var(--radius-control);
  overflow-wrap: anywhere;
}
.module-link:hover {
  color: var(--action-primary);
  background: var(--surface-hover);
}
.module-link::before {
  content: '';
  width: 4px;
  height: 4px;
  flex: none;
  margin-right: 10px;
  border-radius: 50%;
  background: currentColor;
  opacity: 0.5;
}
.module-link.is-active {
  color: var(--action-primary);
  font-weight: 600;
  background: var(--surface-selected);
}
.module-link:focus-visible {
  outline-offset: -3px;
}
.section-caption {
  display: inline-flex;
  flex: none;
  align-items: center;
  padding: 12px 10px 4px;
  color: var(--foreground-muted);
  font-size: 12px;
}
</style>
