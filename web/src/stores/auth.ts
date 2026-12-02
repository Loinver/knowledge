import { defineStore } from 'pinia'
import { computed, onScopeDispose, ref } from 'vue'

import type { AuthUser, LoginInput, RegisterInput } from '@/api/auth'
import { authApi } from '@/api/auth'
import {
  BROWSER_SESSION_ENABLED,
  browserSessionSupportError,
  clearTokens,
  getAccessToken,
  getBrowserSessionState,
  getSessionGeneration,
  hasSession,
  storeTokens,
  subscribeTokens,
} from '@/api/tokens'

/**
 * 登录态。
 *
 * token 是登录态的唯一凭据：刷新页面后靠 `/auth/me` 补全用户信息与角色，
 * 拿到角色之前按「已登录但角色未知」处理，受限路由会先补拉一次。
 */
export const useAuthStore = defineStore('auth', () => {
  const user = ref<AuthUser | null>(null)
  const loading = ref(false)
  const sessionError = ref('')
  let initialization: Promise<void> | undefined

  // token 存在 localStorage 里、不是响应式数据；用 epoch 承接订阅通知，
  // 使 isAuthenticated 在 token 被写入或清空后重新求值。
  // 否则：401 拦截器 clearTokens() 时 user 本就为 null（赋同值不触发更新），
  // computed 会一直返回清空前的旧值 true，登出后仍被判成"已登录"。
  const tokenEpoch = ref(0)
  let identityGeneration = getSessionGeneration()
  onScopeDispose(
    subscribeTokens(() => {
      const generation = getSessionGeneration()
      if (!hasSession() || identityGeneration !== generation) {
        user.value = null
        loading.value = false
      }
      identityGeneration = generation
      tokenEpoch.value += 1
      if (BROWSER_SESSION_ENABLED && !hasSession() && getBrowserSessionState()?.state === 'active')
        void loadMe()
    }),
  )

  const isAuthenticated = computed(() => {
    void tokenEpoch.value
    return hasSession()
  })
  const sessionUnsupported = computed(() => {
    void tokenEpoch.value
    return browserSessionSupportError()
  })
  const sessionRecoveryRequired = computed(() => {
    void tokenEpoch.value
    const state = getBrowserSessionState()
    return !hasSession() && state?.state !== 'signed-out' && (!BROWSER_SESSION_ENABLED || !!state)
  })
  const isAdmin = computed(() => user.value?.role === 'ADMIN')
  const displayName = computed(
    () => user.value?.display_name || user.value?.username || user.value?.email || '',
  )
  const initial = computed(() => displayName.value.slice(0, 1).toUpperCase())

  async function loadMe(): Promise<void> {
    const generation = getSessionGeneration()
    if (BROWSER_SESSION_ENABLED && getBrowserSessionState()?.state === 'signed-out') {
      user.value = null
      sessionError.value = ''
      return
    }
    if (!BROWSER_SESSION_ENABLED && !getAccessToken()) {
      user.value = null
      return
    }
    try {
      if (BROWSER_SESSION_ENABLED && !getAccessToken()) await authApi.restoreBrowserSession()
      const next = await authApi.me(generation)
      if (generation === getSessionGeneration() && hasSession()) user.value = next
      if (generation === getSessionGeneration()) sessionError.value = ''
    } catch (err) {
      const status = (err as { status?: number } | undefined)?.status
      // 401/403 才认定会话失效；5xx 或网络抖动不能把后端故障当成登出，
      // 保留现有登录态（isAuthenticated 还会看 token）。
      if (generation === getSessionGeneration() && (status === 401 || status === 403)) {
        user.value = null
      }
      if (BROWSER_SESSION_ENABLED && generation === getSessionGeneration() && !hasSession())
        sessionError.value = sessionUnsupported.value || 'BROWSER_SESSION.RELOGIN_REQUIRED'
    }
  }

  function initialize(): Promise<void> {
    if (!BROWSER_SESSION_ENABLED) return Promise.resolve()
    initialization ??= loadMe()
    return initialization
  }

  async function login(payload: LoginInput): Promise<void> {
    if (sessionUnsupported.value) throw { code: sessionUnsupported.value, params: {} }
    clearTokens()
    const generation = getSessionGeneration()
    loading.value = true
    sessionError.value = ''
    try {
      const tokens = await authApi.login(payload, generation)
      if (generation !== getSessionGeneration()) return
      if (!BROWSER_SESSION_ENABLED && !storeTokens(tokens, generation)) return
      await loadMe()
    } finally {
      if (generation === getSessionGeneration()) loading.value = false
    }
  }

  async function register(payload: RegisterInput): Promise<void> {
    if (sessionUnsupported.value) throw { code: sessionUnsupported.value, params: {} }
    clearTokens()
    const generation = getSessionGeneration()
    loading.value = true
    sessionError.value = ''
    try {
      const tokens = await authApi.register(payload, generation)
      if (generation !== getSessionGeneration()) return
      if (!BROWSER_SESSION_ENABLED && !storeTokens(tokens, generation)) return
      await loadMe()
    } finally {
      if (generation === getSessionGeneration()) loading.value = false
    }
  }

  async function logout(): Promise<void> {
    const request = authApi.logout()
    if (!BROWSER_SESSION_ENABLED) clearTokens()
    const generation = getSessionGeneration()
    loading.value = true
    try {
      await request
    } catch {
      if (BROWSER_SESSION_ENABLED && generation === getSessionGeneration())
        sessionError.value = sessionUnsupported.value || 'BROWSER_SESSION.RELOGIN_REQUIRED'
      // 服务端吊销失败也要清掉本地会话，否则用户被困在已登录态
    } finally {
      if (generation === getSessionGeneration()) loading.value = false
    }
  }

  async function recoverBrowserSession(): Promise<void> {
    const request = authApi.recoverBrowserSession()
    const generation = getSessionGeneration()
    loading.value = true
    try {
      await request
      if (generation === getSessionGeneration()) sessionError.value = ''
    } catch (error) {
      if (generation === getSessionGeneration())
        sessionError.value = 'BROWSER_SESSION.RELOGIN_REQUIRED'
      throw error
    } finally {
      if (generation === getSessionGeneration()) loading.value = false
    }
  }

  function setUser(next: AuthUser | null, generation: string): boolean {
    if (generation !== getSessionGeneration() || !hasSession()) return false
    if (next && user.value && next.id !== user.value.id) return false
    user.value = next
    return true
  }

  return {
    user,
    loading,
    sessionError,
    sessionUnsupported,
    sessionRecoveryRequired,
    isAuthenticated,
    isAdmin,
    displayName,
    initial,
    loadMe,
    initialize,
    recoverBrowserSession,
    login,
    register,
    logout,
    setUser,
  }
})
