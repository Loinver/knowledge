import type { Router } from 'vue-router'

/** Accept only a resolved internal business route, never an error-page loop or external URL. */
export function recoveryTarget(router: Router, raw: unknown): string | null {
  if (typeof raw !== 'string' || !raw.startsWith('/') || raw.startsWith('//')) return null
  const path = raw.split(/[?#]/)[0] ?? ''
  const unsafePath = (value: string) =>
    [...value].some(
      (char) => char === '\\' || char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127,
    )
  if (unsafePath(path)) return null
  try {
    const decodedPath = decodeURIComponent(path)
    if (decodedPath.startsWith('//') || unsafePath(decodedPath)) return null
    const target = router.resolve(raw)
    if (
      !target.matched.length ||
      ['login', 'register', 'identity-unavailable', 'forbidden', 'not-found'].includes(
        String(target.name),
      )
    )
      return null
    return target.fullPath
  } catch {
    return null
  }
}
