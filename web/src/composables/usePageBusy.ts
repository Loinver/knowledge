import { inject, onMounted, onScopeDispose } from 'vue'
import { onBeforeRouteLeave, onBeforeRouteUpdate } from 'vue-router'

import { getSessionGeneration, hasSession } from '@/api/tokens'

import { registerDraft } from './draftRegistry'
import { pageLifetimeKey } from './pageLifetime'

/** Writes such as publish/delete remain protected even when no editor is open. */
export function usePageBusy(busy: () => boolean) {
  const lifetime = inject(pageLifetimeKey, null)
  const session = hasSession() ? getSessionGeneration() : undefined
  const isBusy = () => (!session || (hasSession() && session === getSessionGeneration())) && busy()
  const unregister = registerDraft({
    owner: lifetime?.owner,
    dirty: () => false,
    busy: isBusy,
    confirm: () => true,
    acknowledge: () => {},
  })
  const canLeave = () => (lifetime && !lifetime.active.value ? true : !isBusy())
  onBeforeRouteLeave(canLeave)
  onBeforeRouteUpdate(
    (to, from) => JSON.stringify(to.params) === JSON.stringify(from.params) || canLeave(),
  )
  const unload = (event: BeforeUnloadEvent) => {
    if (isBusy()) {
      event.preventDefault()
      event.returnValue = ''
    }
  }
  onMounted(() => {
    if (typeof window !== 'undefined') window.addEventListener('beforeunload', unload)
  })
  onScopeDispose(() => {
    unregister()
    if (typeof window !== 'undefined') window.removeEventListener('beforeunload', unload)
  })
}
