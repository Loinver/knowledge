<script setup lang="ts">
import {
  computed,
  nextTick,
  onActivated,
  onBeforeUnmount,
  onDeactivated,
  onMounted,
  provide,
  ref,
  shallowReactive,
  watch,
} from 'vue'
import { routeLocationKey, RouterView } from 'vue-router'

import { pageLifetimeKey } from '@/composables/pageLifetime'
import { providePageIdentity } from '@/layout/navigation/usePageIdentity'

import type { WorkspaceTab } from './useWorkspace'
import { useWorkspace } from './useWorkspace'
import { snapshotRoute, workspaceRoute } from './workspaceModel'

const props = defineProps<{ tab: WorkspaceTab }>()
const emit = defineEmits<{ identity: [id: string, label: string] }>()
const workspace = useWorkspace()!
const route = shallowReactive(snapshotRoute(props.tab.route))
// Inactive cached pages must never observe another object's route/query.
provide(routeLocationKey, route)
const mountedVersion = props.tab.version
const active = computed(
  () =>
    workspace.tabs.value.includes(props.tab) &&
    workspace.active.value === props.tab.id &&
    props.tab.version === mountedVersion,
)
provide(pageLifetimeKey, {
  owner: props.tab.id,
  active,
  retains: (target) =>
    props.tab.retained && workspace.enabled.value && workspaceRoute(target as typeof route),
  approved: () => workspace.approved.has(props.tab.id),
})
const identity = providePageIdentity()
watch(identity, (value) => {
  if (value?.path === route.fullPath) emit('identity', props.tab.id, value.label)
})
watch(
  () => props.tab.route,
  (value) => Object.assign(route, snapshotRoute(value)),
)
const viewport = ref<HTMLElement>()
const body = ref<HTMLElement>()
let observer: ResizeObserver | undefined
let mutations: MutationObserver | undefined
let restoreTimer: ReturnType<typeof setTimeout> | undefined
let restoring = false
const tables = () => [
  ...(body.value?.querySelectorAll<HTMLElement>('[data-slot="table-container"]') ?? []),
]
function capture() {
  if (!viewport.value || !active.value || restoring) return
  workspace.scroll.set(props.tab.id, {
    top: viewport.value.scrollTop,
    left: viewport.value.scrollLeft,
    tables: tables().map((table) => ({ top: table.scrollTop, left: table.scrollLeft })),
  })
}
function stopRestore() {
  restoring = false
  observer?.disconnect()
  observer = undefined
  mutations?.disconnect()
  mutations = undefined
  if (restoreTimer) clearTimeout(restoreTimer)
  restoreTimer = undefined
}
async function restore() {
  stopRestore()
  const saved = workspace.scroll.get(props.tab.id)
  restoring = true
  await nextTick()
  if (!viewport.value || !active.value) {
    stopRestore()
    return
  }
  const apply = () => {
    if (!viewport.value || !active.value) return
    viewport.value.scrollTop = saved?.top ?? 0
    viewport.value.scrollLeft = saved?.left ?? 0
    const current = tables()
    for (const [index, position] of (saved?.tables ?? []).entries()) {
      if (!current[index]) continue
      current[index]!.scrollTop = position.top
      current[index]!.scrollLeft = position.left
    }
    const ready = !body.value?.querySelector('[aria-busy="true"]')
    const restored = (saved?.tables ?? []).every(
      (position, index) =>
        current[index] &&
        Math.abs(current[index]!.scrollTop - position.top) < 1 &&
        Math.abs(current[index]!.scrollLeft - position.left) < 1,
    )
    if (ready && restored && Math.abs(viewport.value.scrollTop - (saved?.top ?? 0)) < 1)
      stopRestore()
  }
  if (typeof ResizeObserver !== 'undefined' && body.value) {
    observer = new ResizeObserver(apply)
    observer.observe(body.value)
  }
  if (typeof MutationObserver !== 'undefined' && body.value) {
    mutations = new MutationObserver(apply)
    mutations.observe(body.value, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['aria-busy'],
    })
  }
  restoreTimer = setTimeout(stopRestore, 5000)
  apply()
}
onMounted(() => {
  if (!props.tab.retained) void restore()
})
onActivated(restore)
onDeactivated(stopRestore)
onBeforeUnmount(stopRestore)
</script>

<template>
  <div
    ref="viewport"
    class="workspace-viewport"
    :class="{ 'is-canvas': route.meta.fullBleed }"
    @scroll.capture="capture"
    @wheel.passive="stopRestore"
    @touchstart.passive="stopRestore"
    @keydown="stopRestore"
  >
    <div ref="body" class="workspace-body">
      <RouterView :route="route" />
    </div>
  </div>
</template>

<style scoped>
.workspace-viewport {
  flex: 1;
  min-width: 0;
  min-height: 0;
  overflow: auto;
  overscroll-behavior: contain;
  scrollbar-gutter: stable;
  padding: var(--page-gutter-block) var(--page-gutter);
}
.workspace-body {
  min-width: 0;
}
.is-canvas {
  padding: 0;
  overflow: hidden;
}
.is-canvas .workspace-body {
  height: 100%;
  min-height: 0;
}
</style>
