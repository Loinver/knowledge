import type { components } from '@/api/schema'

/**
 * token 的本地存取。
 *
 * 单独成模块是为了打断循环依赖：`client.ts` 需要在请求拦截器里读 token，
 * 而 `auth.ts` 又要用 `client.ts` 的 http 实例。
 */

export const ACCESS_KEY = 'kg-access-token'
export const REFRESH_KEY = 'kg-refresh-token'
export const SESSION_KEY = 'kg-session-generation'
const PAIR_PREFIX = 'kg-token-pair:'
const INVALID_PREFIX = 'kg-invalid-access:'
export const BROWSER_SESSION_ENABLED = import.meta.env?.VITE_BROWSER_SESSION === 'true'
export const BROWSER_SESSION_KEY = 'kg-browser-session-generation'
const BROWSER_STATE_PREFIX = 'kg-browser-session-state:'

export type TokenPair = components['schemas']['TokenPair']
export type BrowserAccess = components['schemas']['BrowserAccess']

type BrowserState = { state: 'active' | 'blocked' | 'signed-out'; revision: string }
let browserAccess: { generation: string; revision: string; value: BrowserAccess } | null = null
let legacyCleaned = false

function store(): Storage | null {
  return typeof localStorage === 'undefined' ? null : localStorage
}

type TokenListener = () => void

const listeners = new Set<TokenListener>()
let fallbackGeneration = 'initial'

export function browserSessionError(code: string) {
  return { code: `BROWSER_SESSION.${code}`, message: '', params: {}, data: null }
}

export function browserSessionSupportError(): string {
  if (!BROWSER_SESSION_ENABLED) {
    const generation = store()?.getItem(BROWSER_SESSION_KEY) ?? 'initial'
    const state = getBrowserSessionState(generation)
    return (store()?.getItem(BROWSER_SESSION_KEY) || state) && state?.state !== 'signed-out'
      ? 'BROWSER_SESSION.ROLLBACK_REQUIRED'
      : ''
  }
  return browserSessionCapabilityError()
}

export function browserSessionCapabilityError(): string {
  if (
    typeof window === 'undefined' ||
    window.location.protocol !== 'https:' ||
    !window.isSecureContext
  )
    return 'BROWSER_SESSION.HTTPS_REQUIRED'
  if (typeof navigator === 'undefined' || !navigator.locks) return 'BROWSER_SESSION.LOCKS_REQUIRED'
  try {
    if (BROWSER_SESSION_ENABLED && !legacyCleaned) cleanLegacyTokens()
    if (!store()) return 'BROWSER_SESSION.STORAGE_REQUIRED'
    store()!.getItem(BROWSER_SESSION_KEY)
  } catch {
    return 'BROWSER_SESSION.STORAGE_REQUIRED'
  }
  return ''
}

export function getBrowserSessionGeneration(): string {
  return store()?.getItem(BROWSER_SESSION_KEY) ?? 'initial'
}

function cleanLegacyTokens(): void {
  for (const target of [store(), typeof sessionStorage === 'undefined' ? null : sessionStorage]) {
    if (!target) continue
    for (let index = target.length - 1; index >= 0; index--) {
      const key = target.key(index)
      if (
        key &&
        ([ACCESS_KEY, REFRESH_KEY, SESSION_KEY].includes(key) ||
          key.startsWith(PAIR_PREFIX) ||
          key.startsWith(INVALID_PREFIX))
      )
        target.removeItem(key)
    }
  }
  legacyCleaned = true
}

export function getBrowserSessionState(
  generation = BROWSER_SESSION_ENABLED
    ? getSessionGeneration()
    : (store()?.getItem(BROWSER_SESSION_KEY) ?? 'initial'),
): BrowserState | null {
  try {
    const raw = store()?.getItem(BROWSER_STATE_PREFIX + generation)
    if (!raw) return null
    const state = JSON.parse(raw) as BrowserState
    return ['active', 'blocked', 'signed-out'].includes(state.state) &&
      typeof state.revision === 'string'
      ? state
      : { state: 'blocked', revision: generation }
  } catch {
    return { state: 'blocked', revision: generation }
  }
}

export function getBrowserAccess(generation = getSessionGeneration()): BrowserAccess | null {
  const state = getBrowserSessionState(generation)
  return generation === getSessionGeneration() &&
    state?.state === 'active' &&
    browserAccess?.generation === generation &&
    browserAccess.revision === state.revision
    ? browserAccess.value
    : null
}

function writeBrowserState(generation: string, state: BrowserState): void {
  try {
    const target = store()
    if (!target) throw browserSessionError('STORAGE_REQUIRED')
    target.setItem(BROWSER_STATE_PREFIX + generation, JSON.stringify(state))
  } catch {
    browserAccess = null
    emitTokensChanged()
    throw browserSessionError('STORAGE_REQUIRED')
  }
}

/** A failed restore stays blocked across reloads until an explicit sign-in succeeds. */
export function blockBrowserSession(generation = getSessionGeneration()): void {
  if (generation !== getSessionGeneration()) return
  browserAccess = null
  writeBrowserState(generation, { state: 'blocked', revision: crypto.randomUUID() })
  emitTokensChanged()
}

export function confirmBrowserLogout(generation: string): void {
  if (generation !== getSessionGeneration() || generation !== getBrowserSessionGeneration())
    throw browserSessionError('SESSION_CHANGED')
  browserAccess = null
  writeBrowserState(generation, { state: 'signed-out', revision: crypto.randomUUID() })
  emitTokensChanged()
}

/** Explicit cookie cleanup remains available on public legacy pages after rollback. */
export function beginBrowserLogout(): void {
  if (BROWSER_SESSION_ENABLED) {
    clearTokens()
    return
  }
  browserAccess = null
  fallbackGeneration = crypto.randomUUID()
  writeBrowserState(fallbackGeneration, { state: 'blocked', revision: crypto.randomUUID() })
  try {
    store()!.setItem(BROWSER_SESSION_KEY, fallbackGeneration)
    cleanLegacyTokens()
    store()!.setItem(SESSION_KEY, fallbackGeneration)
  } catch {
    emitTokensChanged()
    throw browserSessionError('STORAGE_REQUIRED')
  }
  emitTokensChanged()
}

/** 身份边界代次；普通 refresh 轮转仍属于同一会话。 */
export function getSessionGeneration(): string {
  if (BROWSER_SESSION_ENABLED) {
    try {
      if (!legacyCleaned) cleanLegacyTokens()
      return store()?.getItem(BROWSER_SESSION_KEY) ?? fallbackGeneration
    } catch {
      return fallbackGeneration
    }
  }
  return store()?.getItem(SESSION_KEY) ?? fallbackGeneration
}

/**
 * 订阅 token 的写入/清空。
 *
 * localStorage 不是响应式数据源，而登录态又必须跟着它走：
 * 401 拦截器（`client.ts`）会直接 `clearTokens()`，Pinia 那边的
 * `user` 可能本来就是 `null`（赋同样的值不会触发更新），
 * 于是 `isAuthenticated` 这类 computed 会一直返回旧值。
 * 由这里显式通知，让依赖它的 computed 重新求值。
 */
export function subscribeTokens(listener: TokenListener): () => void {
  if (listeners.size === 0 && typeof window !== 'undefined') {
    window.addEventListener('storage', onStorage)
  }
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0 && typeof window !== 'undefined') {
      window.removeEventListener('storage', onStorage)
    }
  }
}

function onStorage(event: StorageEvent): void {
  if (BROWSER_SESSION_ENABLED) {
    if (event.storageArea !== store()) return
    if (
      event.key === null ||
      event.key === BROWSER_SESSION_KEY ||
      event.key.startsWith(BROWSER_STATE_PREFIX)
    ) {
      emitTokensChanged()
    } else if (
      [ACCESS_KEY, REFRESH_KEY, SESSION_KEY].includes(event.key) ||
      event.key.startsWith(PAIR_PREFIX) ||
      event.key.startsWith(INVALID_PREFIX)
    ) {
      // A confirmed sign-out permits the new legacy application to keep its own credentials.
      if (getBrowserSessionState()?.state !== 'signed-out') cleanLegacyTokens()
    }
    return
  }
  if (
    event.storageArea === store() &&
    (event.key === null ||
      event.key.startsWith(PAIR_PREFIX) ||
      event.key.startsWith(INVALID_PREFIX) ||
      event.key === BROWSER_SESSION_KEY ||
      event.key.startsWith(BROWSER_STATE_PREFIX) ||
      [ACCESS_KEY, REFRESH_KEY, SESSION_KEY].includes(event.key))
  ) {
    emitTokensChanged()
  }
}

function emitTokensChanged(): void {
  for (const listener of [...listeners]) listener()
}

export function getTokenPair(generation = getSessionGeneration()): TokenPair | null {
  if (BROWSER_SESSION_ENABLED) return null
  if (browserSessionSupportError()) return null
  if (generation !== getSessionGeneration()) return null
  const target = store()
  const raw = target?.getItem(PAIR_PREFIX + generation)
  let pair: TokenPair | null = null
  try {
    pair = raw ? (JSON.parse(raw) as TokenPair) : null
  } catch {
    return null
  }
  // Existing installations used two keys; never reattach legacy credentials after logout.
  if (!pair && !target?.getItem(SESSION_KEY)) {
    const access = target?.getItem(ACCESS_KEY)
    const refresh = target?.getItem(REFRESH_KEY)
    if (access && refresh) pair = { access_token: access, refresh_token: refresh, expires_in: 0 }
  }
  if (generation !== getSessionGeneration() || !pair?.access_token || !pair.refresh_token)
    return null
  if (target?.getItem(`${INVALID_PREFIX}${generation}:${pair.access_token}`)) return null
  return pair
}

export function getAccessToken(generation = getSessionGeneration()): string | null {
  if (BROWSER_SESSION_ENABLED) return getBrowserAccess(generation)?.access_token ?? null
  return getTokenPair(generation)?.access_token ?? null
}

export function getRefreshToken(): string | null {
  return getTokenPair()?.refresh_token ?? null
}

export function storeTokens(
  tokens: TokenPair | BrowserAccess,
  generation = getSessionGeneration(),
  passwordChanged = false,
): boolean {
  if (BROWSER_SESSION_ENABLED) {
    if (generation !== getSessionGeneration()) return false
    const revision = passwordChanged
      ? crypto.randomUUID()
      : (getBrowserSessionState(generation)?.revision ?? crypto.randomUUID())
    writeBrowserState(generation, { state: 'active', revision })
    if (generation !== getSessionGeneration()) return false
    browserAccess = {
      generation,
      revision,
      value: { access_token: tokens.access_token, expires_in: tokens.expires_in },
    }
    emitTokensChanged()
    return true
  }
  if (browserSessionSupportError()) return false
  if (!('refresh_token' in tokens)) return false
  const target = store()
  if (!target || generation !== getSessionGeneration()) return false
  // A late writer can only touch its own session's key, never a newer identity.
  target.setItem(PAIR_PREFIX + generation, JSON.stringify(tokens))
  if (generation !== getSessionGeneration()) {
    target.removeItem(PAIR_PREFIX + generation)
    return false
  }
  emitTokensChanged()
  return true
}

export function clearTokens(): void {
  if (BROWSER_SESSION_ENABLED) {
    browserAccess = null
    fallbackGeneration = crypto.randomUUID()
    writeBrowserState(fallbackGeneration, { state: 'blocked', revision: crypto.randomUUID() })
    try {
      store()!.setItem(BROWSER_SESSION_KEY, fallbackGeneration)
      cleanLegacyTokens()
    } catch {
      emitTokensChanged()
      throw browserSessionError('STORAGE_REQUIRED')
    }
    emitTokensChanged()
    return
  }
  const previous = getSessionGeneration()
  fallbackGeneration = crypto.randomUUID()
  const target = store()
  target?.setItem(SESSION_KEY, fallbackGeneration)
  target?.removeItem(PAIR_PREFIX + previous)
  if (target) {
    for (let index = target.length - 1; index >= 0; index--) {
      const key = target.key(index)
      if (key?.startsWith(`${INVALID_PREFIX}${previous}:`)) target.removeItem(key)
    }
  }
  target?.removeItem(ACCESS_KEY)
  target?.removeItem(REFRESH_KEY)
  emitTokensChanged()
}

/** Reject only the credential actually refused by the server; never move the identity pointer. */
export function invalidateTokens(generation: string, accessToken: string | null | undefined): void {
  if (BROWSER_SESSION_ENABLED) {
    if (accessToken && accessToken === getAccessToken(generation)) blockBrowserSession(generation)
    return
  }
  if (!accessToken) return
  store()?.setItem(`${INVALID_PREFIX}${generation}:${accessToken}`, '1')
  emitTokensChanged()
}

export function hasSession(): boolean {
  return Boolean(getAccessToken())
}
