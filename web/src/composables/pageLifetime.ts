import type { InjectionKey, Ref } from 'vue'
import { inject, ref } from 'vue'

/** A page owns its drafts; the shell only controls whether that page survives navigation. */
export interface PageLifetime {
  owner: string
  active: Readonly<Ref<boolean>>
  retains: (target: object) => boolean
  approved: () => boolean
}
export const pageLifetimeKey: InjectionKey<PageLifetime> = Symbol('page-lifetime')
export function usePageActive() {
  return inject(pageLifetimeKey, null)?.active ?? ref(true)
}
