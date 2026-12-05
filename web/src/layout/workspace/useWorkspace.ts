import type { InjectionKey, Ref } from 'vue'
import { computed, inject, onScopeDispose, provide, ref, shallowReactive, watch } from 'vue'
import type { RouteLocationNormalizedLoaded, RouteLocationRaw, Router } from 'vue-router'

import { getSessionGeneration, hasSession, subscribeTokens } from '@/api/tokens'
import {
  confirmDraftNavigation,
  hasBusyDrafts,
  hasDirtyDrafts,
  prepareDraftDisposal,
} from '@/composables/draftRegistry'

import { retainedPages, snapshotRoute, workspaceKey, workspaceRoute } from './workspaceModel'

export interface WorkspaceTab {
  id: string
  route: RouteLocationNormalizedLoaded
  label: string
  version: number
  retained: boolean
}
export interface WorkspaceScroll {
  top: number
  left: number
  tables?: { top: number; left: number }[]
}
export interface Workspace {
  tabs: Ref<WorkspaceTab[]>
  active: Ref<string>
  enabled: Ref<boolean>
  pending: Ref<boolean>
  approved: Set<string>
  scroll: Map<string, WorkspaceScroll>
  close: (ids: string[]) => Promise<void>
  refresh: () => void
  setEnabled: (value: boolean) => boolean
  visit: (name: string) => void
  destination: (name: string) => RouteLocationRaw
}
const workspaceContext: InjectionKey<Workspace> = Symbol('workspace')
export const useWorkspace = () => inject(workspaceContext, null)

export function provideWorkspace(
  router: Router,
  enabled: Ref<boolean>,
  identity: () => string,
  notify: (key: string) => void,
) {
  const tabs = ref<WorkspaceTab[]>([])
  const active = ref('')
  const pending = ref(false)
  let disposalDecision: (() => boolean) | null = null
  const approved = new Set<string>()
  const scroll = new Map<string, WorkspaceScroll>()
  const canKeep = (route: RouteLocationNormalizedLoaded) =>
    enabled.value && retainedPages.has(String(route.name))
  function sync(route: RouteLocationNormalizedLoaded) {
    if (!workspaceRoute(route)) {
      active.value = ''
      return
    }
    const id = workspaceKey(route)
    if (!enabled.value) tabs.value = tabs.value.filter((tab) => tab.id === id)
    const existing = tabs.value.find((tab) => tab.id === id)
    if (existing) existing.route = snapshotRoute(route)
    else
      tabs.value.push(
        shallowReactive({
          id,
          route: snapshotRoute(route),
          label: '',
          version: 0,
          retained: canKeep(route),
        }),
      )
    active.value = id
  }
  const removeGuard = router.beforeEach((to) => {
    if (!workspaceRoute(to) && hasSession() && !confirmDraftNavigation(to)) return false
    if (
      !enabled.value ||
      !workspaceRoute(to) ||
      tabs.value.some((tab) => tab.id === workspaceKey(to))
    )
      return
    if (tabs.value.filter((tab) => !approved.has(tab.id)).length >= 12) {
      notify('workspace.limit')
      return false
    }
  })
  const removeResolve = router.beforeResolve(() => {
    if (disposalDecision && !disposalDecision()) {
      notify('workspace.changed')
      return false
    }
  })
  const removeAfter = router.afterEach((to, _from, failure) => {
    if (!failure) sync(to)
  })
  sync(router.currentRoute.value)
  let generation = getSessionGeneration()
  const unsubscribe = subscribeTokens(() => {
    if (generation === getSessionGeneration() && hasSession()) return
    generation = getSessionGeneration()
    tabs.value = []
    active.value = ''
    scroll.clear()
    approved.clear()
    disposalDecision = null
  })
  watch(identity, (next, previous) => {
    if (next === previous) return
    tabs.value = []
    active.value = ''
    scroll.clear()
    // The router authorizes the next page; do not remount the old protected page here.
    if (next !== ':') {
      if (router.currentRoute.value.name === 'dashboard') sync(router.currentRoute.value)
      else void router.replace({ name: 'dashboard' })
    }
  })
  async function close(ids: string[]) {
    if (pending.value) return
    const targets = tabs.value.filter(
      (tab) => ids.includes(tab.id) && tab.route.name !== 'dashboard',
    )
    if (!targets.length) return
    const decision = prepareDraftDisposal(targets.map((tab) => tab.id))
    if (!decision) {
      if (targets.some((tab) => hasBusyDrafts(tab.id))) notify('ui.draftBusy')
      return
    }
    const original = active.value
    const closing = targets.some((tab) => tab.id === original)
    pending.value = true
    disposalDecision = decision
    targets.forEach((tab) => approved.add(tab.id))
    try {
      if (closing) {
        const fallback = [...tabs.value].reverse().find((tab) => !targets.includes(tab))
        const failure = await router.push(fallback?.route.fullPath ?? '/')
        if (failure) return
      }
      if (!decision()) {
        notify('workspace.changed')
        return
      }
      tabs.value = tabs.value.filter((tab) => !targets.includes(tab))
      for (const tab of targets) scroll.delete(tab.id)
    } finally {
      approved.clear()
      disposalDecision = null
      pending.value = false
    }
  }
  function refresh() {
    if (pending.value) return
    const tab = tabs.value.find((item) => item.id === active.value)
    if (!tab) return
    const decision = prepareDraftDisposal([tab.id])
    if (!decision || !decision()) {
      if (hasBusyDrafts(tab.id)) notify('ui.draftBusy')
      return
    }
    tab.version++
    tab.label = ''
  }
  function setEnabled(value: boolean): boolean {
    if (value === enabled.value) return true
    if (pending.value) return false
    const decision = prepareDraftDisposal(tabs.value.map((tab) => tab.id))
    if (!decision || !decision()) {
      if (hasBusyDrafts()) notify('ui.draftBusy')
      return false
    }
    // Changing retention destroys the previous instances only after disposal is approved.
    enabled.value = value
    tabs.value = []
    sync(router.currentRoute.value)
    return true
  }
  function destination(name: string): RouteLocationRaw {
    const existing =
      enabled.value &&
      tabs.value.find((tab) => tab.route.name === name && !Object.keys(tab.route.params).length)
    return existing ? existing.route.fullPath : { name }
  }
  function visit(name: string) {
    void router.push(destination(name))
  }
  const api: Workspace = {
    tabs,
    active,
    enabled,
    pending,
    approved,
    scroll,
    close,
    refresh,
    setEnabled,
    visit,
    destination,
  }
  provide(workspaceContext, api)
  onScopeDispose(() => {
    removeGuard()
    removeResolve()
    removeAfter()
    unsubscribe()
    scroll.clear()
    approved.clear()
  })
  return {
    ...api,
    current: computed(() => tabs.value.find((tab) => tab.id === active.value)),
    hasDirtyDrafts,
    hasBusyDrafts,
  }
}
