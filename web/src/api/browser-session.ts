import type { AxiosInstance, Method } from 'axios'

import type { components } from '@/api/schema'
import type { BrowserAccess } from '@/api/tokens'
import {
  beginBrowserLogout,
  blockBrowserSession,
  BROWSER_SESSION_ENABLED,
  browserSessionCapabilityError,
  browserSessionError,
  confirmBrowserLogout,
  getBrowserAccess,
  getBrowserSessionGeneration,
  getBrowserSessionState,
  getSessionGeneration,
  storeTokens,
} from '@/api/tokens'

export const BROWSER_SESSION_LOCK = 'kg-browser-session'
let lockedGeneration: string | null = null
let lockedBrowserGeneration: string | null = null
let refreshing: { generation: string; promise: Promise<BrowserAccess> } | null = null

export function browserSessionLockHeld(generation: string): boolean {
  return (
    lockedGeneration === generation && lockedBrowserGeneration === getBrowserSessionGeneration()
  )
}

async function withSessionLock<T>(generation: string, action: () => Promise<T>): Promise<T> {
  const unsupported = browserSessionCapabilityError()
  if (unsupported) throw { code: unsupported, message: '', params: {}, data: null }
  const browserGeneration = getBrowserSessionGeneration()
  return navigator.locks.request(BROWSER_SESSION_LOCK, async () => {
    if (
      generation !== getSessionGeneration() ||
      browserGeneration !== getBrowserSessionGeneration()
    )
      throw browserSessionError('SESSION_CHANGED')
    lockedGeneration = generation
    lockedBrowserGeneration = browserGeneration
    try {
      return await action()
    } finally {
      lockedGeneration = null
      lockedBrowserGeneration = null
    }
  })
}

async function cookieRequest<T>(
  http: AxiosInstance,
  generation: string,
  operation: 'login' | 'register' | 'refresh' | 'logout' | 'password',
  method: Method = 'POST',
  data?: unknown,
): Promise<T> {
  const response = await http.request<T>({
    baseURL: '/api/v1',
    url: `/auth/browser/${operation}`,
    method,
    data,
    withCredentials: true,
    headers: { 'X-KG-CSRF': '1' },
    _sessionGeneration: generation,
  })
  return response.data
}

function acceptAccess(
  value: BrowserAccess,
  generation: string,
  passwordChanged = false,
): BrowserAccess {
  if (
    typeof value?.access_token !== 'string' ||
    !value.access_token ||
    !Number.isFinite(value.expires_in) ||
    value.expires_in <= 0
  )
    throw browserSessionError('RELOGIN_REQUIRED')
  const access = { access_token: value.access_token, expires_in: value.expires_in }
  if (!storeTokens(access, generation, passwordChanged))
    throw browserSessionError('SESSION_CHANGED')
  return access
}

export function browserSignIn(
  http: AxiosInstance,
  operation: 'login' | 'register',
  payload: components['schemas']['LoginRequest'] | components['schemas']['RegisterRequest'],
  generation: string,
): Promise<BrowserAccess> {
  return withSessionLock(generation, async () => {
    // Cookie-only revocation must complete before an explicit account switch or a retry.
    await cookieRequest<null>(http, generation, 'logout')
    const value = await cookieRequest<BrowserAccess>(http, generation, operation, 'POST', payload)
    return acceptAccess(value, generation)
  })
}

async function renewAccess(http: AxiosInstance, generation: string): Promise<BrowserAccess> {
  if (
    getBrowserSessionState(generation)?.state === 'blocked' ||
    getBrowserSessionState(generation)?.state === 'signed-out'
  )
    throw browserSessionError('RELOGIN_REQUIRED')
  try {
    return acceptAccess(await cookieRequest<BrowserAccess>(http, generation, 'refresh'), generation)
  } catch (error) {
    blockBrowserSession(generation)
    throw error
  }
}

export function refreshBrowserAccess(
  http: AxiosInstance,
  generation = getSessionGeneration(),
  failedAccess?: string | null,
  onExpired?: () => void,
): Promise<BrowserAccess> {
  if (refreshing?.generation === generation) return refreshing.promise
  const promise = withSessionLock(generation, async () => {
    const current = getBrowserAccess(generation)
    if (current && current.access_token !== failedAccess) return current
    try {
      return await renewAccess(http, generation)
    } catch (error) {
      if (generation === getSessionGeneration()) onExpired?.()
      throw error
    }
  })
    .catch((error) => {
      const state = getBrowserSessionState(generation)
      if (!state || state.state === 'active') blockBrowserSession(generation)
      throw error
    })
    .finally(() => {
      if (refreshing?.promise === promise) refreshing = null
    })
  refreshing = { generation, promise }
  return promise
}

export async function browserLogout(http: AxiosInstance): Promise<void> {
  if (!BROWSER_SESSION_ENABLED) {
    const unsupported = browserSessionCapabilityError()
    if (unsupported) throw { code: unsupported, message: '', params: {}, data: null }
  }
  // Persist the barrier before waiting for an in-flight cookie rotation, including when offline.
  beginBrowserLogout()
  const generation = getSessionGeneration()
  await withSessionLock(generation, async () => {
    await cookieRequest<null>(http, generation, 'logout')
    confirmBrowserLogout(generation)
  })
}

export function browserChangePassword(
  http: AxiosInstance,
  payload: components['schemas']['PasswordChange'],
  generation: string,
): Promise<BrowserAccess> {
  return withSessionLock(generation, async () => {
    // Renew under this same lock so an expired access never starts a nested refresh lock.
    await renewAccess(http, generation)
    try {
      const value = await cookieRequest<BrowserAccess>(http, generation, 'password', 'PUT', payload)
      return acceptAccess(value, generation, true)
    } catch (error) {
      const status = (error as { status?: number })?.status
      if (!status || status >= 500) blockBrowserSession(generation)
      throw error
    }
  })
}
