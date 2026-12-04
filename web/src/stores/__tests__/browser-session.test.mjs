import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises'
import path from 'node:path'
import { test } from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { build } from 'esbuild'

const webRoot = fileURLToPath(new URL('../../../', import.meta.url))
const accessA = { access_token: 'synthetic-access-a', expires_in: 60 }
const accessB = { access_token: 'synthetic-access-b', expires_in: 60 }
const rotated = { access_token: 'synthetic-access-rotated', expires_in: 60 }
const userA = { id: 'a', username: 'first', role: 'ADMIN' }
const userB = { id: 'b', username: 'second', role: 'VIEWER' }
const loginInput = { account: 'second', password: 'synthetic-password' }
const passwordInput = { old_password: 'synthetic-old', new_password: 'synthetic-new' }

function deferred() {
  let resolve
  const promise = new Promise((done) => {
    resolve = done
  })
  return { promise, resolve }
}

function success(config, data) {
  return { config, status: 200, headers: {}, data: { code: 'KG.OK', message: 'OK', data } }
}

function failure(config, status = 401) {
  throw {
    config,
    message: 'Synthetic failure',
    response: status
      ? { status, data: { code: 'AUTH.TOKEN_EXPIRED', message: '', params: {}, data: null } }
      : undefined,
  }
}

async function setup(t, options = {}) {
  const storage = new Map(options.storage ?? [])
  const session = new Map(options.session ?? [])
  const writes = []
  const makeStorage = (values) => ({
    get length() {
      return values.size
    },
    key: (index) => [...values.keys()][index] ?? null,
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => {
      writes.push({ key, value })
      values.set(key, value)
    },
    removeItem: (key) => values.delete(key),
  })
  globalThis.localStorage = makeStorage(storage)
  globalThis.sessionStorage = makeStorage(session)
  const navigatorDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
  const queues = new Map()
  const lockNames = []
  let activeLocks = 0
  let maxLocks = 0
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: {
      locks:
        options.locks === false
          ? undefined
          : {
              request(name, action) {
                lockNames.push(name)
                const next = (queues.get(name) ?? Promise.resolve()).then(async () => {
                  activeLocks++
                  maxLocks = Math.max(maxLocks, activeLocks)
                  try {
                    return await action()
                  } finally {
                    activeLocks--
                  }
                })
                queues.set(
                  name,
                  next.catch(() => {}),
                )
                return next
              },
            },
    },
  })
  const tempRoot = path.join(webRoot, 'node_modules/.tmp')
  await mkdir(tempRoot, { recursive: true })
  const temp = await mkdtemp(path.join(tempRoot, 'browser-session-'))
  t.after(async () => {
    delete globalThis.window
    delete globalThis.localStorage
    delete globalThis.sessionStorage
    if (navigatorDescriptor) Object.defineProperty(globalThis, 'navigator', navigatorDescriptor)
    else delete globalThis.navigator
    await rm(temp, { recursive: true, force: true })
  })
  async function compile(browserMode, filename) {
    const outfile = path.join(temp, filename)
    await build({
      stdin: {
        contents: `export * from '@/api/tokens'
          export { BROWSER_SESSION_LOCK } from '@/api/browser-session'
          export { authApi } from '@/api/auth'
          export { http, registerUnauthorizedHandler } from '@/api/client'
          export { useAuthStore } from '@/stores/auth'
          export { pinia } from '@/stores'
          export { router } from '@/router'
          export * from '@/composables/draftRegistry'`,
        resolveDir: webRoot,
        loader: 'ts',
      },
      outfile,
      bundle: true,
      platform: 'node',
      format: 'esm',
      packages: 'external',
      logLevel: 'silent',
      define: { 'import.meta.env': JSON.stringify({ VITE_BROWSER_SESSION: browserMode }) },
      alias: { '@': path.join(webRoot, 'src') },
      plugins: [
        {
          name: 'memory-router-and-empty-views',
          setup(bundler) {
            bundler.onLoad({ filter: /router\/index\.ts$/ }, async ({ path: filename }) => ({
              contents: (await readFile(filename, 'utf8')).replaceAll(
                'createWebHistory',
                'createMemoryHistory',
              ),
              loader: 'ts',
              resolveDir: path.dirname(filename),
            }))
            bundler.onLoad({ filter: /\.vue$/ }, () => ({
              contents: 'export default { render: () => null }',
            }))
          },
        },
      ],
    })
    return pathToFileURL(outfile).href
  }
  const url = await compile('true', 'browser.mjs')
  const mod = await import(url)
  globalThis.window = new EventTarget()
  Object.assign(window, {
    location: { protocol: options.protocol ?? 'https:' },
    isSecureContext: options.protocol !== 'http:',
  })
  let issued = accessA
  let actor = userA
  const requests = []
  const defaultAdapter = async (config) => {
    if (config.url === '/auth/browser/login' || config.url === '/auth/browser/register') {
      issued = accessB
      actor = userB
      return success(config, issued)
    }
    if (config.url === '/auth/browser/refresh') return success(config, issued)
    if (config.url === '/auth/browser/password') {
      issued = rotated
      return success(config, issued)
    }
    if (config.url === '/auth/browser/logout') return success(config, null)
    if (config.url === '/auth/me') return success(config, actor)
    return success(config, { ok: true })
  }
  let adapter = defaultAdapter
  function configure(module) {
    module.http.defaults.adapter = async (config) => {
      requests.push(config.url)
      if (config.url.startsWith('/auth/browser/')) {
        assert.equal(activeLocks, 1, 'Every cookie request remains inside the shared lock')
        assert.equal(config.headers.get('X-KG-CSRF'), '1')
        assert.equal(config.withCredentials, true)
        assert.equal(config.baseURL, '/api/v1')
        assert.equal(config.method, config.url.endsWith('/password') ? 'put' : 'post')
      }
      return adapter(config)
    }
    const auth = module.useAuthStore(module.pinia)
    t.after(() => auth.$dispose())
    return { ...module, auth }
  }
  const ctx = configure(mod)
  let redirects = 0
  ctx.registerUnauthorizedHandler(() => {
    redirects++
  })
  let tabId = 0
  return {
    ...ctx,
    storage,
    session,
    writes,
    requests,
    lockNames,
    defaultAdapter,
    set adapter(next) {
      adapter = next
    },
    get redirects() {
      return redirects
    },
    get maxLocks() {
      return maxLocks
    },
    otherTab: async () => configure(await import(`${url}?tab=${++tabId}`)),
    legacyTab: async () => configure(await import(await compile('false', `legacy-${++tabId}.mjs`))),
    storageEvent(key = ctx.BROWSER_SESSION_KEY) {
      const event = new Event('storage')
      Object.assign(event, { key, storageArea: globalThis.localStorage })
      window.dispatchEvent(event)
    },
  }
}

function noStoredCredentials(ctx) {
  for (const { key, value } of ctx.writes) {
    assert.doesNotMatch(key, /access|refresh|token/i)
    assert.doesNotMatch(value, /synthetic-access|refresh_token|access_token/)
  }
  for (const key of [...ctx.storage.keys(), ...ctx.session.keys()])
    assert.doesNotMatch(key, /access|refresh|token/i)
}

test('browser me replay 403 after cookie renewal blocks the actual replacement credential', async (t) => {
  const ctx = await setup(t)
  await ctx.auth.login(loginInput)
  ctx.adapter = async (config) => {
    if (config.url === '/auth/browser/refresh') return success(config, rotated)
    if (config.url === '/auth/me')
      return failure(
        config,
        config.headers.Authorization === `Bearer ${rotated.access_token}` ? 403 : 401,
      )
    return ctx.defaultAdapter(config)
  }
  assert.equal(await ctx.auth.loadMe(), 'unauthenticated')
  assert.equal(ctx.getAccessToken(), null)
  assert.equal(ctx.getBrowserSessionState().state, 'blocked')
  assert.equal(ctx.auth.user, null)
  assert.equal(ctx.redirects, 1)
  noStoredCredentials(ctx)
})

for (const status of [401, 403]) {
  test(`late browser me ${status} after same-session password rotation preserves replacement credentials`, async (t) => {
    const ctx = await setup(t)
    await ctx.auth.login(loginInput)
    const pending = deferred()
    const started = deferred()
    const previous = ctx.getAccessToken()
    ctx.adapter = async (config) => {
      if (config.url === '/auth/me' && config.headers.Authorization === `Bearer ${previous}`) {
        started.resolve()
        await pending.promise
        return failure(config, status)
      }
      return ctx.defaultAdapter(config)
    }
    const read = ctx.auth.loadMe()
    await started.promise
    const generation = ctx.getSessionGeneration()
    await ctx.authApi.changePassword(passwordInput)
    assert.equal(ctx.getSessionGeneration(), generation)
    assert.equal(ctx.getAccessToken(), rotated.access_token)
    pending.resolve()
    assert.equal(await read, status === 403 ? 'stale' : 'authenticated')
    assert.equal(ctx.getAccessToken(), rotated.access_token)
    assert.equal(ctx.getBrowserSessionState().state, 'active')
    assert.equal(ctx.auth.user.id, userB.id)
    assert.equal(ctx.redirects, 0)
    noStoredCredentials(ctx)
  })
}

test('browser session me 503 preserves access and target; a successful retry restores permissions', async (t) => {
  const ctx = await setup(t)
  await ctx.auth.login(loginInput)
  ctx.auth.user = null
  const access = ctx.getAccessToken()
  ctx.adapter = async (config) =>
    config.url === '/auth/me' ? failure(config, 503) : ctx.defaultAdapter(config)
  await ctx.router.push('/system/users?tab=roles')
  assert.equal(ctx.router.currentRoute.value.name, 'identity-unavailable')
  assert.equal(ctx.router.currentRoute.value.query.redirect, '/system/users?tab=roles')
  assert.equal(ctx.getAccessToken(), access)
  assert.equal(ctx.auth.identityState, 'unavailable')
  ctx.adapter = async (config) =>
    config.url === '/auth/me' ? success(config, userA) : ctx.defaultAdapter(config)
  assert.equal(await ctx.auth.loadMe(), 'authenticated')
  await ctx.router.replace('/system/users?tab=roles')
  assert.equal(ctx.router.currentRoute.value.name, 'system-users')
  noStoredCredentials(ctx)
})

test('cancelled browser sign-out preserves access, cookie state and every draft; busy sign-out sends nothing', async (t) => {
  const ctx = await setup(t)
  await ctx.auth.login(loginInput)
  const access = ctx.getAccessToken()
  const generation = ctx.getSessionGeneration()
  let busy = false
  let acknowledged = false
  t.after(
    ctx.registerDraft({
      dirty: () => !acknowledged,
      busy: () => busy,
      confirm: () => false,
      acknowledge: () => {
        acknowledged = true
      },
    }),
  )
  const before = ctx.requests.length
  assert.equal(await ctx.auth.logout(() => false), false)
  busy = true
  assert.equal(await ctx.auth.logout(() => true), false)
  assert.equal(ctx.requests.length, before)
  assert.equal(ctx.getSessionGeneration(), generation)
  assert.equal(ctx.getAccessToken(), access)
  assert.equal(acknowledged, false)
  busy = false
  assert.equal(await ctx.auth.logout(() => true), true)
  assert.equal(acknowledged, true)
  assert.equal(ctx.getAccessToken(), null)
  noStoredCredentials(ctx)
})

for (const operation of ['login', 'register']) {
  test(`browser ${operation} captures its identity synchronously, clears legacy storage and uses only the shared cookie lock`, async (t) => {
    const ctx = await setup(t, {
      storage: [
        ['kg-access-token', 'legacy-access'],
        ['kg-refresh-token', 'legacy-refresh'],
        ['kg-session-generation', 'legacy'],
        ['kg-token-pair:legacy', '{}'],
        ['kg-invalid-access:legacy:legacy-access', '1'],
      ],
      session: [['kg-refresh-token', 'legacy-refresh']],
    })
    const before = ctx.getSessionGeneration()
    const request = ctx.auth[operation](
      operation === 'login'
        ? loginInput
        : {
            username: 'second',
            email: 'second@example.org',
            password: 'synthetic-password',
          },
    )
    const captured = ctx.getSessionGeneration()
    assert.notEqual(captured, before)
    await request
    assert.equal(ctx.getSessionGeneration(), captured)
    assert.equal(ctx.getAccessToken(), accessB.access_token)
    assert.equal(ctx.getRefreshToken(), null)
    assert.deepEqual(ctx.auth.user, userB)
    assert.deepEqual(ctx.requests, [
      '/auth/browser/logout',
      `/auth/browser/${operation}`,
      '/auth/me',
    ])
    assert.ok(ctx.lockNames.every((name) => name === ctx.BROWSER_SESSION_LOCK))
    await ctx.router.push('/login')
    assert.equal(ctx.router.currentRoute.value.name, 'dashboard')
    noStoredCredentials(ctx)
  })
}

test('startup restores memory access before the actual protected route guard and a second tab restores through the same lock', async (t) => {
  const ctx = await setup(t)
  await ctx.router.push('/system/users')
  assert.equal(ctx.router.currentRoute.value.path, '/system/users')
  assert.deepEqual(ctx.auth.user, userA)
  assert.equal(ctx.getAccessToken(), accessA.access_token)
  const other = await ctx.otherTab()
  assert.equal(other.getAccessToken(), null)
  await other.auth.initialize()
  assert.equal(other.getAccessToken(), accessA.access_token)
  assert.equal(ctx.requests.filter((url) => url === '/auth/browser/refresh').length, 2)
  assert.equal(ctx.maxLocks, 1)
  noStoredCredentials(ctx)
})

test('two tabs serialize cookie rotation while each retains its own memory access', async (t) => {
  const ctx = await setup(t)
  await ctx.auth.initialize()
  const other = await ctx.otherTab()
  await other.auth.initialize()
  let cookieRevision = 0
  ctx.adapter = async (config) => {
    if (config.url === '/auth/browser/refresh') {
      const previous = cookieRevision
      await new Promise(setImmediate)
      assert.equal(cookieRevision, previous)
      cookieRevision++
      return success(config, rotated)
    }
    return config._retried ? success(config, { ok: true }) : failure(config)
  }
  const results = await Promise.all([ctx.http.get('/first'), other.http.get('/second')])
  assert.ok(results.every((response) => response.data.ok))
  assert.equal(cookieRevision, 2)
  assert.equal(ctx.maxLocks, 1)
  noStoredCredentials(ctx)
})

for (const status of [401, 503, null]) {
  test(`browser refresh ${status ?? 'offline failure'} clears identity and prevents implicit cookie recovery after reload`, async (t) => {
    const ctx = await setup(t)
    await ctx.auth.initialize()
    ctx.adapter = (config) => failure(config, config.url === '/auth/browser/refresh' ? status : 401)
    await assert.rejects(ctx.http.get('/business'))
    assert.equal(ctx.getAccessToken(), null)
    assert.equal(ctx.auth.user, null)
    assert.equal(ctx.auth.isAdmin, false)
    assert.equal(ctx.getBrowserSessionState().state, 'blocked')
    assert.equal(ctx.redirects, 1)
    const refreshes = ctx.requests.filter((url) => url === '/auth/browser/refresh').length
    const reloaded = await ctx.otherTab()
    await reloaded.auth.initialize()
    assert.equal(reloaded.auth.isAuthenticated, false)
    assert.equal(ctx.requests.filter((url) => url === '/auth/browser/refresh').length, refreshes)
    noStoredCredentials(ctx)
  })
}

for (const options of [{ locks: false }, { protocol: 'http:' }]) {
  test(`unsupported browser session ${options.locks === false ? 'Web Locks' : 'HTTPS'} blocks cookie writes and reports the requirement`, async (t) => {
    const ctx = await setup(t, options)
    await assert.rejects(
      ctx.auth.login(loginInput),
      (error) => error.code === ctx.auth.sessionUnsupported,
    )
    await ctx.auth.initialize()
    assert.equal(ctx.requests.length, 0)
    assert.equal(ctx.auth.isAuthenticated, false)
    assert.ok(ctx.auth.sessionUnsupported)
    noStoredCredentials(ctx)
  })
}

test('offline logout persists a barrier and explicit online sign-in revokes the old cookie before replacing it', async (t) => {
  const ctx = await setup(t)
  await ctx.auth.initialize()
  ctx.adapter = (config) => failure(config, null)
  await ctx.auth.logout()
  assert.equal(ctx.getBrowserSessionState().state, 'blocked')
  assert.equal(ctx.auth.user, null)
  const reloaded = await ctx.otherTab()
  const before = ctx.requests.length
  await reloaded.auth.initialize()
  assert.equal(ctx.requests.length, before)
  assert.equal(reloaded.auth.sessionError, 'BROWSER_SESSION.RELOGIN_REQUIRED')
  ctx.adapter = ctx.defaultAdapter
  await reloaded.auth.login(loginInput)
  assert.deepEqual(ctx.requests.slice(before), [
    '/auth/browser/logout',
    '/auth/browser/login',
    '/auth/me',
  ])
  assert.deepEqual(reloaded.auth.user, userB)
  noStoredCredentials(ctx)
})

test('logout clears identity before a pending refresh completes and cookie-only revocation remains ordered and idempotent', async (t) => {
  const ctx = await setup(t)
  await ctx.auth.initialize()
  const started = deferred()
  const release = deferred()
  let logouts = 0
  ctx.adapter = async (config) => {
    if (config.url === '/auth/browser/logout') {
      logouts++
      assert.equal(config.headers.get('Authorization'), undefined)
      assert.equal(config.data, undefined)
      return success(config, null)
    }
    if (config.url === '/auth/browser/refresh') {
      started.resolve()
      await release.promise
      return success(config, rotated)
    }
    return failure(config)
  }
  const pending = Promise.allSettled([ctx.http.get('/business')])
  await started.promise
  const logout = ctx.auth.logout()
  assert.equal(ctx.auth.user, null)
  assert.equal(ctx.getAccessToken(), null)
  assert.equal(logouts, 0)
  release.resolve()
  await Promise.all([pending, logout])
  assert.equal(ctx.getBrowserSessionState().state, 'signed-out')
  assert.equal(ctx.auth.isAuthenticated, false)
  await ctx.auth.logout()
  assert.equal(logouts, 2)
  assert.equal(ctx.maxLocks, 1)
  noStoredCredentials(ctx)
})

for (const lateStatus of [200, 401]) {
  test(`account switch captures a new identity before waiting for the lock and rejects late me ${lateStatus}`, async (t) => {
    const ctx = await setup(t)
    await ctx.auth.initialize()
    const refreshStarted = deferred()
    const refreshRelease = deferred()
    const meStarted = deferred()
    const meRelease = deferred()
    let oldMe = true
    ctx.adapter = async (config) => {
      if (config.url === '/business') return failure(config)
      if (config.url === '/auth/browser/refresh') {
        refreshStarted.resolve()
        await refreshRelease.promise
        return success(config, accessA)
      }
      if (config.url === '/auth/me' && oldMe) {
        oldMe = false
        meStarted.resolve()
        await meRelease.promise
        return lateStatus === 200 ? success(config, userA) : failure(config)
      }
      return ctx.defaultAdapter(config)
    }
    const oldRequests = Promise.allSettled([ctx.http.get('/business'), ctx.auth.loadMe()])
    await Promise.all([refreshStarted.promise, meStarted.promise])
    const previous = ctx.getSessionGeneration()
    const login = ctx.auth.login(loginInput)
    const captured = ctx.getSessionGeneration()
    assert.notEqual(captured, previous)
    assert.equal(ctx.auth.user, null)
    refreshRelease.resolve()
    await login
    assert.equal(ctx.getSessionGeneration(), captured)
    assert.deepEqual(ctx.auth.user, userB)
    meRelease.resolve()
    await oldRequests
    assert.deepEqual(ctx.auth.user, userB)
    assert.equal(ctx.getAccessToken(), accessB.access_token)
    assert.equal(ctx.redirects, 0)
    noStoredCredentials(ctx)
  })
}

test('password rotation commits inside the lock even after the initiating consumer is disposed', async (t) => {
  const ctx = await setup(t)
  await ctx.auth.initialize()
  const revision = ctx.getBrowserSessionState().revision
  const started = deferred()
  const release = deferred()
  ctx.adapter = async (config) => {
    if (config.url === '/auth/browser/password') {
      assert.deepEqual(JSON.parse(config.data), passwordInput)
      started.resolve()
      await release.promise
      return success(config, rotated)
    }
    return ctx.defaultAdapter(config)
  }
  const pending = ctx.authApi.changePassword(passwordInput, ctx.getSessionGeneration())
  await started.promise
  ctx.auth.$dispose()
  release.resolve()
  assert.deepEqual(await pending, rotated)
  assert.equal(ctx.getAccessToken(), rotated.access_token)
  assert.notEqual(ctx.getBrowserSessionState().revision, revision)
  assert.equal(ctx.maxLocks, 1)
  noStoredCredentials(ctx)
})

test('a late 401 from before password rotation replays with the current access without another cookie refresh', async (t) => {
  const ctx = await setup(t)
  await ctx.auth.initialize()
  const started = deferred()
  const release = deferred()
  let refreshes = 0
  ctx.adapter = async (config) => {
    if (config.url === '/auth/browser/refresh') refreshes++
    if (config.url === '/business') {
      if (config._retried) {
        assert.equal(config.headers.get('Authorization'), `Bearer ${rotated.access_token}`)
        return success(config, { ok: true })
      }
      started.resolve()
      await release.promise
      return failure(config)
    }
    return ctx.defaultAdapter(config)
  }
  const pending = ctx.http.get('/business')
  await started.promise
  await ctx.authApi.changePassword(passwordInput, ctx.getSessionGeneration())
  release.resolve()
  assert.equal((await pending).data.ok, true)
  assert.equal(refreshes, 1)
  assert.equal(ctx.getAccessToken(), rotated.access_token)
  assert.equal(ctx.redirects, 0)
  noStoredCredentials(ctx)
})

test('a storage write failure blocks browser sign-in before any cookie request', async (t) => {
  const ctx = await setup(t)
  localStorage.setItem = () => {
    throw new Error('Synthetic storage denial')
  }
  await assert.rejects(
    ctx.auth.login(loginInput),
    (error) => error.code === 'BROWSER_SESSION.STORAGE_REQUIRED',
  )
  assert.equal(ctx.requests.length, 0)
  assert.equal(ctx.getAccessToken(), null)
})

test('a queued password write rechecks identity inside the shared lock after another tab starts an account switch', async (t) => {
  const ctx = await setup(t)
  await ctx.auth.initialize()
  const other = await ctx.otherTab()
  const started = deferred()
  const release = deferred()
  ctx.adapter = async (config) => {
    if (config.url === '/auth/browser/refresh') {
      started.resolve()
      await release.promise
      return success(config, accessA)
    }
    if (config.url === '/business') return failure(config)
    return ctx.defaultAdapter(config)
  }
  const refreshing = Promise.allSettled([ctx.http.get('/business')])
  await started.promise
  const oldGeneration = ctx.getSessionGeneration()
  const password = Promise.allSettled([ctx.authApi.changePassword(passwordInput, oldGeneration)])
  const login = other.auth.login(loginInput)
  release.resolve()
  await Promise.all([refreshing, password, login])
  assert.equal(ctx.requests.includes('/auth/browser/password'), false)
  assert.equal(ctx.getAccessToken(), null)
  assert.deepEqual(other.auth.user, userB)
  noStoredCredentials(ctx)
})

test('cross-tab sign-out clears loaded roles and a confirmed online logout allows a fresh legacy login', async (t) => {
  const ctx = await setup(t)
  await ctx.auth.initialize()
  const legacy = await ctx.legacyTab()
  assert.equal(legacy.auth.sessionUnsupported, 'BROWSER_SESSION.ROLLBACK_REQUIRED')
  await assert.rejects(
    legacy.auth.login(loginInput),
    (error) => error.code === 'BROWSER_SESSION.ROLLBACK_REQUIRED',
  )
  const other = await ctx.otherTab()
  await other.auth.initialize()
  await other.auth.logout()
  ctx.storageEvent()
  assert.equal(ctx.auth.user, null)
  assert.equal(ctx.auth.isAdmin, false)
  const freshLegacy = await ctx.legacyTab()
  assert.equal(freshLegacy.auth.sessionUnsupported, '')
  ctx.adapter = async (config) =>
    success(
      config,
      config.url === '/auth/login'
        ? { ...accessB, refresh_token: 'synthetic-legacy-refresh' }
        : userB,
    )
  await freshLegacy.auth.login(loginInput)
  assert.equal(freshLegacy.getRefreshToken(), 'synthetic-legacy-refresh')
  assert.deepEqual(freshLegacy.auth.user, userB)
  assert.ok(ctx.requests.includes('/auth/login'))
})

test('anonymous rollback and offline sign-out recover through only locked cookie logout before legacy login is allowed', async (t) => {
  const ctx = await setup(t)
  ctx.adapter = (config) => failure(config)
  await ctx.auth.initialize()
  assert.equal(ctx.auth.isAuthenticated, false)
  assert.equal(ctx.getBrowserSessionState().state, 'blocked')
  const legacy = await ctx.legacyTab()
  assert.equal(legacy.auth.sessionRecoveryRequired, true)
  const before = ctx.requests.length
  ctx.adapter = (config) => failure(config, null)
  await assert.rejects(legacy.auth.recoverBrowserSession())
  assert.equal(legacy.getBrowserSessionState().state, 'blocked')
  assert.equal(legacy.auth.sessionRecoveryRequired, true)
  await assert.rejects(
    legacy.auth.login(loginInput),
    (error) => error.code === 'BROWSER_SESSION.ROLLBACK_REQUIRED',
  )
  ctx.adapter = (config) => {
    assert.equal(config.url, '/auth/browser/logout')
    assert.equal(config.headers.get('Authorization'), undefined)
    assert.equal(config.data, undefined)
    return success(config, null)
  }
  await legacy.auth.recoverBrowserSession()
  assert.deepEqual(ctx.requests.slice(before), ['/auth/browser/logout', '/auth/browser/logout'])
  assert.equal(legacy.getBrowserSessionState().state, 'signed-out')
  assert.equal(legacy.auth.sessionRecoveryRequired, false)
  assert.equal(legacy.auth.sessionUnsupported, '')
  assert.equal(legacy.auth.isAuthenticated, false)
  assert.equal(ctx.maxLocks, 1)
  noStoredCredentials(ctx)
  ctx.storageEvent()
  ctx.adapter = async (config) =>
    success(
      config,
      config.url === '/auth/login'
        ? { ...accessB, refresh_token: 'synthetic-legacy-refresh' }
        : userB,
    )
  await legacy.auth.login(loginInput)
  ctx.storageEvent(legacy.SESSION_KEY)
  assert.equal(legacy.getRefreshToken(), 'synthetic-legacy-refresh')
  assert.deepEqual(legacy.auth.user, userB)
})

test('anonymous legacy cleanup remains reachable without local browser metadata and unsupported cleanup preserves legacy sign-in', async (t) => {
  const ctx = await setup(t)
  const legacy = await ctx.legacyTab()
  assert.equal(legacy.getBrowserSessionState(), null)
  assert.equal(legacy.auth.sessionRecoveryRequired, true)
  window.location.protocol = 'http:'
  await assert.rejects(
    legacy.auth.recoverBrowserSession(),
    (error) => error.code === 'BROWSER_SESSION.HTTPS_REQUIRED',
  )
  assert.equal(legacy.getBrowserSessionState(), null)
  assert.equal(legacy.auth.sessionUnsupported, '')
  assert.equal(ctx.requests.length, 0)
  window.location.protocol = 'https:'
  await legacy.auth.recoverBrowserSession()
  assert.deepEqual(ctx.requests, ['/auth/browser/logout'])
  assert.equal(legacy.auth.sessionRecoveryRequired, false)
  assert.equal(legacy.auth.isAuthenticated, false)
  noStoredCredentials(ctx)
})
