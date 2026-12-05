import type { RouteLocationNormalizedLoaded } from 'vue-router'

/** Only pages whose route watchers, drafts and refresh lifecycle have been adapted. */
export const retainedPages = new Set([
  'entity-types',
  'entity-detail',
  'relation-types',
  'relation-detail',
])
export function workspaceKey(
  route: Pick<RouteLocationNormalizedLoaded, 'name' | 'params' | 'query'>,
): string {
  const name = String(route.name ?? '')
  // Preserve the original RouterView reuse of non-retained workbenches.
  if (!retainedPages.has(name)) return JSON.stringify([name])
  return JSON.stringify([name, Object.entries(route.params).sort(([a], [b]) => a.localeCompare(b))])
}
export function workspaceRoute(
  route: Pick<RouteLocationNormalizedLoaded, 'name' | 'meta' | 'matched'>,
): boolean {
  return (
    !!route.name && !route.meta.public && route.matched.length > 1 && route.name !== 'forbidden'
  )
}
export function snapshotRoute(route: RouteLocationNormalizedLoaded): RouteLocationNormalizedLoaded {
  return {
    ...route,
    params: { ...route.params },
    query: { ...route.query },
    matched: [...route.matched],
  }
}
