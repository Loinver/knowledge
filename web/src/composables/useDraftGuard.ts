import type { Ref } from 'vue'
import { computed, inject, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { onBeforeRouteLeave, onBeforeRouteUpdate } from 'vue-router'

import { getSessionGeneration, hasSession } from '@/api/tokens'
import { confirmDraftNavigation, registerDraft } from '@/composables/draftRegistry'
import { pageLifetimeKey } from '@/composables/pageLifetime'

/** Keep the raw open ref for successful saves; bind this model to user close actions. */
export function useDraftGuard(
  open: Ref<boolean>,
  value: () => unknown,
  ready: () => boolean = () => true,
  identity: () => unknown = () => undefined,
  options: { busy?: () => boolean } = {},
) {
  const { t } = useI18n()
  const lifetime = inject(pageLifetimeKey, null)
  const baseline = ref<string>()
  let session: string | undefined
  const serialize = () => JSON.stringify(value())
  watch(
    [open, ready, identity],
    ([visible, isReady]) => {
      baseline.value = visible && isReady ? serialize() : undefined
      session = hasSession() ? getSessionGeneration() : undefined
    },
    { immediate: true, flush: 'post' },
  )
  const ownsSession = () => !session || (hasSession() && session === getSessionGeneration())
  // Session invalidation is authoritative and may never be blocked by a draft.
  const dirty = computed(
    () => open.value && ready() && baseline.value !== undefined && baseline.value !== serialize(),
  )
  const isDirty = () => ownsSession() && dirty.value
  const busy = () => ownsSession() && open.value && ready() && !!options.busy?.()
  const ask = () => typeof window !== 'undefined' && window.confirm(t('ui.unsaved'))
  const unregister = registerDraft({
    owner: lifetime?.owner,
    version: serialize,
    dirty: isDirty,
    busy,
    confirm: ask,
    acknowledge: () => {
      baseline.value = serialize()
    },
  })
  const confirm = () => !busy() && (!isDirty() || ask())
  const visible = computed({
    get: () => open.value,
    set: (next: boolean) => {
      if (next || confirm()) open.value = next
    },
  })
  const leave = (to: object) => {
    if (lifetime && !lifetime.active.value) return true
    if (busy()) return false
    if (lifetime?.approved() || lifetime?.retains(to)) return true
    return confirmDraftNavigation(to, lifetime?.owner)
  }
  onBeforeRouteLeave(leave)
  onBeforeRouteUpdate((to, from) => {
    const keys = new Set([...Object.keys(to.params), ...Object.keys(from.params)])
    const changesObject = [...keys].some(
      (key) => JSON.stringify(to.params[key]) !== JSON.stringify(from.params[key]),
    )
    return !changesObject || leave(to)
  })
  const beforeUnload = (event: BeforeUnloadEvent) => {
    if (!isDirty() && !busy()) return
    event.preventDefault()
    event.returnValue = ''
  }
  onMounted(() => {
    if (typeof window !== 'undefined') window.addEventListener('beforeunload', beforeUnload)
  })
  onBeforeUnmount(() => {
    unregister()
    if (typeof window !== 'undefined') window.removeEventListener('beforeunload', beforeUnload)
  })
  return visible
}
