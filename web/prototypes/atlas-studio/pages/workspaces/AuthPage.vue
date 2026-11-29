<script setup lang="ts">
import { ArrowLeft, ArrowRight, Check, Eye, EyeOff, Layers3, LockKeyhole, Mail } from '@lucide/vue'
import { computed, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'

import { Button } from '@/components/ui/primitives/button'
import { Checkbox } from '@/components/ui/primitives/checkbox'
import { Input } from '@/components/ui/primitives/input'

import { demo, notify, useDraft } from '../../state'
import { emailValid, recordAudit, workspace } from './workspace-state'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const key = (name: string) => t(`p.workspaces.${name}`)
const mode = computed(() =>
  route.path === '/register'
    ? 'register'
    : route.path === '/forgot-password'
      ? 'forgot'
      : route.path === '/reset-password'
        ? 'reset'
        : 'login',
)
const model = reactive({ account: '', email: '', password: '', confirm: '' })
const showPassword = ref(false)
const failNext = ref(false)
const errors = reactive<Record<string, string>>({})
const done = ref(false)
const busy = ref(false)
const baseline = ref('')
const dirty = computed(() => !done.value && JSON.stringify(model) !== baseline.value)
const validToken = computed(() => route.query.token === 'demo-reset')
const strength = computed(() =>
  model.password.length < 8
    ? 0
    : model.password.length >= 12 && /[a-z]/i.test(model.password) && /[0-9]/.test(model.password)
      ? 2
      : 1,
)
function reset() {
  Object.assign(model, {
    account: '',
    email: typeof route.query.account === 'string' ? route.query.account : '',
    password: '',
    confirm: '',
  })
  baseline.value = JSON.stringify(model)
  Object.keys(errors).forEach((key) => delete errors[key])
  showPassword.value = false
  failNext.value = false
  done.value = false
}
watch(() => [route.path, route.query.token, route.query.account], reset, { immediate: true })
function clearErrors() {
  Object.keys(errors).forEach((key) => delete errors[key])
}
function validate() {
  clearErrors()
  if (mode.value === 'login' || mode.value === 'register') {
    if (
      !model.account.trim() ||
      (mode.value === 'register' && !/^[a-zA-Z0-9_.-]{3,32}$/.test(model.account))
    )
      errors.account = key(mode.value === 'register' ? 'usernamePattern' : 'accountRequired')
  }
  if ((mode.value === 'register' || mode.value === 'forgot') && !emailValid(model.email.trim()))
    errors.email = key('emailInvalid')
  if (mode.value !== 'forgot' && (model.password.length < 8 || model.password.length > 128))
    errors.password = key('passwordLength')
  if (
    (mode.value === 'register' || mode.value === 'reset') &&
    (!model.confirm || model.confirm !== model.password)
  )
    errors.confirm = key('passwordMismatch')
  if (mode.value === 'reset' && !validToken.value) errors.form = key('resetTokenMissing')
  return !Object.keys(errors).length
}
function save(): boolean {
  if (busy.value || !validate()) return false
  if (demo.scenario === 'forbidden') {
    errors.form = key('authForbidden')
    return false
  }
  if (failNext.value || demo.scenario === 'error') {
    failNext.value = false
    errors.form = key('authFailed')
    return false
  }
  if (mode.value === 'login') {
    const user = workspace.users.find(
      (user) =>
        user.username.toLowerCase() === model.account.trim().toLowerCase() ||
        user.email.toLowerCase() === model.account.trim().toLowerCase(),
    )
    if (!user || !user.enabled) {
      errors.form = key(user ? 'userDisabled' : 'demoAccountMissing')
      return false
    }
    workspace.currentUserId = user.id
    workspace.profile.name = { ...user.name }
    demo.role = user.role === 'ADMIN' ? 'admin' : 'viewer'
    recordAudit('signedIn', user.id)
  } else if (mode.value === 'register') {
    if (
      workspace.users.some(
        (user) =>
          user.username === model.account ||
          user.email.toLowerCase() === model.email.trim().toLowerCase(),
      )
    ) {
      errors.form = key('userDuplicate')
      return false
    }
    const id = `USER-${Date.now()}`
    workspace.users.push({
      id,
      username: model.account.trim(),
      name: { zh: model.account.trim(), en: model.account.trim() },
      email: model.email.trim(),
      role: 'VIEWER',
      enabled: true,
    })
    workspace.currentUserId = id
    workspace.profile.name = { zh: model.account.trim(), en: model.account.trim() }
    demo.role = 'viewer'
    recordAudit('registered', id)
  } else if (mode.value === 'reset') {
    workspace.passwordChanged = true
    recordAudit('passwordReset', model.email || 'demo-account')
  } else recordAudit('resetRequested', model.email)
  model.password = ''
  model.confirm = ''
  baseline.value = JSON.stringify(model)
  done.value = true
  return true
}
useDraft(dirty, save, reset)
async function submit() {
  if (!save()) return
  busy.value = true
  if (mode.value === 'login' || mode.value === 'register') {
    notify(key(mode.value === 'register' ? 'registerDone' : 'loginDone'))
    await router.push({ name: 'dashboard' })
  }
  busy.value = false
}
function demoEnter() {
  clearErrors()
  workspace.currentUserId = 'EMP-001'
  demo.role = 'admin'
  model.password = ''
  model.confirm = ''
  baseline.value = JSON.stringify(model)
  done.value = true
  recordAudit('signedIn', 'EMP-001')
  notify(key('loginDone'))
  void router.push({ name: 'dashboard' })
}
</script>

<template>
  <section class="auth-page" :aria-label="key(`authTitle_${mode}`)">
    <aside class="brand-panel">
      <div class="brand">
        <span class="brand-symbol"><Layers3 :size="25" /></span>
        <div>
          <strong>{{ key('brand') }}</strong
          ><span>{{ key('brandSubtitle') }}</span>
        </div>
      </div>
      <div class="brand-story">
        <p class="brand-eyebrow">{{ key('brandEyebrow') }}</p>
        <h2>{{ key('brandHeadline') }}</h2>
        <p>{{ key('brandStory') }}</p>
        <div class="story-chain">
          <span>{{ key('storyAsset') }}</span
          ><ArrowRight :size="16" /><span>{{ key('storyOntology') }}</span
          ><ArrowRight :size="16" /><span>{{ key('storyEvidence') }}</span>
        </div>
        <div class="source-preview">
          <span class="mono">{{ key('storyEmployeeCode') }}</span
          ><strong>{{ key('storyEmployee') }}</strong>
          <p>{{ key('storyEmployeeDescription') }}</p>
          <div class="source-line">
            <Check :size="15" /><span>{{ key('storySource') }}</span>
          </div>
        </div>
      </div>
      <p class="brand-footer">{{ key('prototypeOnly') }}</p>
    </aside>
    <main class="auth-content">
      <div class="auth-form-area">
        <div class="auth-top">
          <span class="auth-kicker">{{ key('workspaceAccess') }}</span
          ><Button variant="ghost" @click="demoEnter"
            >{{ key('enterPrototype') }}<ArrowRight
          /></Button>
        </div>
        <header class="auth-heading">
          <div v-if="mode === 'forgot' || mode === 'reset'" class="icon-box">
            <Mail v-if="mode === 'forgot'" :size="23" /><LockKeyhole v-else :size="23" />
          </div>
          <h1>{{ key(`authTitle_${mode}`) }}</h1>
          <p>{{ key(`authHint_${mode}`) }}</p>
        </header>
        <div
          v-if="done && (mode === 'forgot' || mode === 'reset')"
          class="auth-success"
          role="status"
        >
          <div class="success-symbol"><Check :size="25" /></div>
          <h3>{{ key(mode === 'forgot' ? 'resetRequestDone' : 'resetDone') }}</h3>
          <p>{{ key(mode === 'forgot' ? 'resetRequestHint' : 'resetDoneHint') }}</p>
          <Button
            v-if="mode === 'forgot'"
            @click="
              router.push({
                path: '/reset-password',
                query: { token: 'demo-reset', account: model.email },
              })
            "
            >{{ key('openSimulatedReset') }}<ArrowRight /></Button
          ><Button v-else @click="router.push('/login')"
            >{{ key('backToLogin') }}<ArrowRight
          /></Button>
        </div>
        <form v-else class="auth-form" novalidate @submit.prevent="submit" @input="clearErrors">
          <div v-if="demo.scenario === 'loading'" class="callout warning" role="status">
            {{ key('authLoading')
            }}<Button type="button" variant="ghost" @click="demo.scenario = 'data'">{{
              key('finishSimulation')
            }}</Button>
          </div>
          <div v-if="errors.form" class="callout danger" role="alert">{{ errors.form }}</div>
          <div v-if="mode === 'reset' && !validToken" class="callout warning">
            {{ key('resetTokenMissing')
            }}<Button
              type="button"
              variant="ghost"
              @click="router.push({ path: '/reset-password', query: { token: 'demo-reset' } })"
              >{{ key('useDemoReset') }}</Button
            >
          </div>
          <div v-if="mode === 'login' || mode === 'register'" class="field">
            <label for="auth-account">{{
              key(mode === 'login' ? 'accountLabel' : 'username')
            }}</label
            ><Input
              id="auth-account"
              v-model="model.account"
              autocomplete="username"
              :placeholder="key(mode === 'login' ? 'accountPlaceholder' : 'usernamePlaceholder')"
              maxlength="100"
              :aria-invalid="Boolean(errors.account)"
              :aria-describedby="errors.account ? 'auth-account-error' : undefined"
            />
            <p v-if="errors.account" id="auth-account-error" class="field-error">
              {{ errors.account }}
            </p>
          </div>
          <div v-if="mode === 'register' || mode === 'forgot'" class="field">
            <label for="auth-email">{{ key('email') }}</label
            ><Input
              id="auth-email"
              v-model="model.email"
              type="email"
              autocomplete="email"
              :placeholder="key('emailPlaceholder')"
              :aria-invalid="Boolean(errors.email)"
              :aria-describedby="errors.email ? 'auth-email-error' : undefined"
            />
            <p v-if="errors.email" id="auth-email-error" class="field-error">{{ errors.email }}</p>
          </div>
          <div v-if="mode !== 'forgot'" class="field">
            <div class="field-label">
              <label for="auth-password">{{
                key(mode === 'reset' ? 'newPassword' : 'password')
              }}</label
              ><button
                v-if="mode === 'login'"
                type="button"
                class="link-button"
                @click="router.push('/forgot-password')"
              >
                {{ key('forgotPassword') }}
              </button>
            </div>
            <div class="password-input">
              <Input
                id="auth-password"
                v-model="model.password"
                :type="showPassword ? 'text' : 'password'"
                :autocomplete="mode === 'login' ? 'current-password' : 'new-password'"
                :placeholder="key('passwordPlaceholder')"
                maxlength="128"
                :aria-invalid="Boolean(errors.password)"
                :aria-describedby="errors.password ? 'auth-password-error' : undefined"
              /><Button
                type="button"
                variant="ghost"
                size="icon"
                :aria-label="key(showPassword ? 'hidePassword' : 'showPassword')"
                :aria-pressed="showPassword"
                @click="showPassword = !showPassword"
                ><EyeOff v-if="showPassword" /><Eye v-else
              /></Button>
            </div>
            <p v-if="errors.password" id="auth-password-error" class="field-error">
              {{ errors.password }}
            </p>
            <div v-if="mode !== 'login' && model.password" class="password-strength" role="status">
              <div class="strength-track">
                <span :style="{ width: `${(strength + 1) * 33.33}%` }" />
              </div>
              <p>{{ key(`passwordStrength_${strength}`) }}</p>
            </div>
          </div>
          <div v-if="mode === 'register' || mode === 'reset'" class="field">
            <label for="auth-confirm">{{ key('confirmPassword') }}</label
            ><Input
              id="auth-confirm"
              v-model="model.confirm"
              :type="showPassword ? 'text' : 'password'"
              autocomplete="new-password"
              maxlength="128"
              :aria-invalid="Boolean(errors.confirm)"
              :aria-describedby="errors.confirm ? 'auth-confirm-error' : undefined"
            />
            <p v-if="errors.confirm" id="auth-confirm-error" class="field-error">
              {{ errors.confirm }}
            </p>
          </div>
          <Button
            class="auth-submit"
            type="submit"
            :disabled="busy || demo.scenario === 'loading' || (mode === 'reset' && !validToken)"
            >{{ key(`authSubmit_${mode}`) }}<ArrowRight
          /></Button>
          <div class="failure-option">
            <Checkbox id="auth-fail" v-model="failNext" /><label for="auth-fail">{{
              key('simulateFailure')
            }}</label>
          </div>
        </form>
        <div class="auth-links">
          <template v-if="mode === 'login'"
            ><span>{{ key('noAccount') }}</span
            ><button class="link-button" @click="router.push('/register')">
              {{ key('createDemoAccount') }}
            </button></template
          ><template v-else
            ><button class="link-button" @click="router.push('/login')">
              <ArrowLeft :size="14" />{{ key('backToLogin') }}
            </button></template
          >
        </div>
        <div class="demo-note">
          <LockKeyhole :size="16" />
          <p>{{ key(mode === 'login' ? 'loginSimulationHint' : 'authSimulationHint') }}</p>
        </div>
      </div>
    </main>
  </section>
</template>

<style scoped>
.auth-page {
  min-height: min(900px, calc(100vh - 48px));
  display: grid;
  grid-template-columns: minmax(360px, 0.92fr) minmax(420px, 1.08fr);
  border: 1px solid var(--border-default);
  border-radius: 12px;
  overflow: hidden;
  background: var(--surface-panel);
  color: var(--foreground-primary);
}
.brand-panel {
  display: flex;
  flex-direction: column;
  padding: 38px 48px;
  background: var(--surface-background);
  border-right: 1px solid var(--border-default);
}
.brand {
  display: flex;
  align-items: center;
  gap: 12px;
}
.brand-symbol {
  width: 46px;
  height: 46px;
  border-radius: 12px;
  background: var(--action-primary);
  color: var(--surface-panel);
  display: grid;
  place-items: center;
}
.brand strong {
  font-size: 20px;
  display: block;
  letter-spacing: -0.03em;
}
.brand span:not(.brand-symbol) {
  display: block;
  color: var(--foreground-muted);
  font-size: 12px;
  margin-top: 4px;
}
.brand-story {
  margin: auto 0;
  padding: 64px 0;
  max-width: 480px;
}
.brand-eyebrow {
  color: var(--action-primary);
  font-size: 12px;
  font-weight: 600;
  margin-bottom: 22px;
}
.brand-story h2 {
  font-size: clamp(28px, 3vw, 42px);
  line-height: 1.35;
  letter-spacing: -0.035em;
  margin: 0 0 22px;
  text-wrap: balance;
}
.brand-story > p:not(.brand-eyebrow) {
  color: var(--foreground-muted);
  line-height: 1.9;
  font-size: 14px;
}
.story-chain {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  padding: 24px 0;
  color: var(--foreground-muted);
  font-size: 12px;
}
.source-preview {
  padding: 22px;
  border: 1px solid var(--border-default);
  border-radius: 10px;
  background: var(--surface-panel);
}
.source-preview > span {
  font-size: 12px;
  color: var(--foreground-muted);
  display: block;
  margin-bottom: 9px;
}
.source-preview strong {
  font-size: 16px;
}
.source-preview > p {
  color: var(--foreground-muted);
  line-height: 1.7;
  margin: 12px 0 18px;
  font-size: 13px;
}
.source-line {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--status-pass);
  font-size: 12px;
  padding-top: 14px;
  border-top: 1px solid var(--border-default);
}
.brand-footer {
  color: var(--foreground-muted);
  font-size: 12px;
  line-height: 1.7;
}
.auth-content {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 40px 48px;
}
.auth-form-area {
  width: 100%;
  max-width: 420px;
}
.auth-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  margin-bottom: 42px;
}
.auth-kicker {
  color: var(--foreground-muted);
  font-size: 12px;
}
.auth-heading h1 {
  font-size: 28px;
  line-height: 1.4;
  letter-spacing: -0.025em;
  margin: 20px 0 10px;
}
.auth-heading p {
  color: var(--foreground-muted);
  font-size: 14px;
  line-height: 1.8;
  margin-bottom: 28px;
}
.auth-form {
  display: grid;
  gap: 22px;
}
.field {
  display: grid;
  gap: 9px;
}
.field label {
  font-size: 13px;
  font-weight: 600;
}
.field input {
  height: 42px;
}
.field-label {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.field-label button {
  font-size: 12px;
}
.password-input {
  position: relative;
}
.password-input > input {
  padding-right: 48px;
}
.password-input > button {
  position: absolute;
  right: 4px;
  top: 3px;
  width: 36px;
  height: 36px;
}
.field-error {
  font-size: 12px;
  color: var(--status-violation);
  line-height: 1.6;
  margin: 0;
}
.auth-submit {
  height: 44px;
  width: 100%;
  justify-content: center;
}
.failure-option {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 12px;
  color: var(--foreground-muted);
}
.auth-links {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 9px;
  padding: 26px 0;
  font-size: 13px;
  color: var(--foreground-muted);
}
.auth-links button {
  display: inline-flex;
  align-items: center;
  gap: 7px;
}
.demo-note {
  display: flex;
  gap: 10px;
  align-items: flex-start;
  border-top: 1px solid var(--border-default);
  padding-top: 22px;
  color: var(--foreground-muted);
  font-size: 12px;
}
.demo-note svg {
  flex-shrink: 0;
  margin-top: 2px;
}
.demo-note p {
  line-height: 1.8;
  margin: 0;
}
.auth-success {
  display: grid;
  gap: 18px;
  padding: 22px 0;
}
.auth-success h3 {
  font-size: 20px;
}
.auth-success p {
  color: var(--foreground-muted);
  line-height: 1.8;
}
.success-symbol {
  width: 46px;
  height: 46px;
  border-radius: 50%;
  background: var(--action-soft);
  color: var(--status-pass);
  display: grid;
  place-items: center;
}
.password-strength p {
  font-size: 12px;
  color: var(--foreground-muted);
  margin-top: 7px;
}
.strength-track {
  height: 3px;
  background: var(--border-default);
  border-radius: 3px;
  overflow: hidden;
}
.strength-track span {
  display: block;
  height: 100%;
  background: var(--action-primary);
}
.link-button:focus-visible {
  outline: 2px solid var(--action-primary);
  outline-offset: 3px;
}
@media (max-width: 1120px) {
  .brand-panel {
    padding: 30px;
  }
  .auth-content {
    padding: 32px;
  }
  .auth-page {
    grid-template-columns: minmax(300px, 0.8fr) minmax(360px, 1.2fr);
  }
}
@media (max-width: 800px) {
  .auth-page {
    grid-template-columns: 1fr;
    min-height: 0;
  }
  .brand-panel {
    padding: 24px;
    border-right: 0;
    border-bottom: 1px solid var(--border-default);
  }
  .brand-story,
  .brand-footer {
    display: none;
  }
  .auth-content {
    padding: 32px 22px;
  }
  .auth-top {
    margin-bottom: 28px;
  }
}
@media (prefers-reduced-motion: reduce) {
  * {
    scroll-behavior: auto;
  }
}
</style>
