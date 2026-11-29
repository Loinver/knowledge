<script setup lang="ts">
import { ArrowRight, Eye, EyeOff, LockKeyhole, Save, ShieldCheck, UserRound } from '@lucide/vue'
import { computed, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'

import { Button } from '@/components/ui/primitives/button'
import { Checkbox } from '@/components/ui/primitives/checkbox'
import { Input } from '@/components/ui/primitives/input'

import PageHeader from '../../components/PageHeader.vue'
import StateSurface from '../../components/StateSurface.vue'
import StatusBadge from '../../components/StatusBadge.vue'
import { demo, notify, useDraft } from '../../state'
import { localize, recordAudit, workspace } from './workspace-state'

const { t, locale } = useI18n()
const router = useRouter()
const route = useRoute()
const key = (name: string) => t(`p.workspaces.${name}`)
const security = computed(() => route.path.endsWith('/security'))
const user = computed(
  () => workspace.users.find((user) => user.id === workspace.currentUserId) || workspace.users[0]!,
)
const form = reactive({
  name: '',
  englishName: '',
  avatar: '',
  oldPassword: '',
  password: '',
  confirm: '',
})
const baseline = ref('')
const dirty = computed(() => JSON.stringify(form) !== baseline.value)
const showPassword = ref(false)
const failNext = ref(false)
const errors = reactive<Record<string, string>>({})
const result = ref('')
function reset() {
  Object.assign(form, {
    name: user.value.name.zh,
    englishName: user.value.name.en,
    avatar: workspace.profile.avatar,
    oldPassword: '',
    password: '',
    confirm: '',
  })
  baseline.value = JSON.stringify(form)
  Object.keys(errors).forEach((key) => delete errors[key])
  result.value = ''
  failNext.value = false
  showPassword.value = false
}
watch(() => [route.path, workspace.currentUserId], reset, { immediate: true })
function save(): boolean {
  Object.keys(errors).forEach((key) => delete errors[key])
  result.value = ''
  if (demo.scenario === 'forbidden') {
    errors.form = key('accountForbidden')
    return false
  }
  if (security.value) {
    if (form.oldPassword.length < 8) errors.oldPassword = key('oldPasswordInvalid')
    if (form.password.length < 8 || form.password.length > 128)
      errors.password = key('passwordLength')
    if (form.password && form.password === form.oldPassword)
      errors.password = key('passwordUnchanged')
    if (form.password !== form.confirm || !form.confirm) errors.confirm = key('passwordMismatch')
  } else {
    if (!form.name.trim() || form.name.length > 80) errors.name = key('nameInvalid')
    if (!form.englishName.trim() || form.englishName.length > 80)
      errors.englishName = key('nameInvalid')
    if (form.avatar.trim()) {
      try {
        const url = new URL(form.avatar)
        if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password)
          errors.avatar = key('avatarInvalid')
      } catch {
        errors.avatar = key('avatarInvalid')
      }
    }
  }
  if (Object.keys(errors).length) return false
  if (failNext.value) {
    failNext.value = false
    errors.form = key('saveFailed')
    return false
  }
  if (security.value) {
    workspace.passwordChanged = true
    form.oldPassword = ''
    form.password = ''
    form.confirm = ''
    recordAudit('passwordChanged', user.value.id)
    result.value = key('passwordChanged')
  } else {
    user.value.name = { zh: form.name.trim(), en: form.englishName.trim() }
    workspace.profile.name = { ...user.value.name }
    workspace.profile.avatar = form.avatar.trim()
    recordAudit('profileSaved', user.value.id)
    result.value = key('profileSaved')
  }
  baseline.value = JSON.stringify(form)
  return true
}
useDraft(dirty, save, reset)
function clearResult() {
  result.value = ''
}
function signOut() {
  if (dirty.value) {
    void router.push('/login')
    return
  }
  recordAudit('signedOut', user.value.id)
  notify(key('signedOut'), 'info')
  void router.push('/login')
}
</script>

<template>
  <section class="page account-page">
    <PageHeader
      :title="key(security ? 'securityTitle' : 'profileTitle')"
      :description="key(security ? 'securityDescription' : 'profileDescription')"
      :eyebrow="key('accountEyebrow')"
      ><Button variant="outline" @click="signOut">{{
        key('signOutSimulation')
      }}</Button></PageHeader
    >
    <nav class="tabs" :aria-label="key('accountNavigation')">
      <button
        class="tab"
        :class="{ active: !security }"
        :aria-current="!security ? 'page' : undefined"
        @click="router.push('/account/profile')"
      >
        <UserRound :size="16" />{{ key('profileTitle') }}</button
      ><button
        class="tab"
        :class="{ active: security }"
        :aria-current="security ? 'page' : undefined"
        @click="router.push('/account/security')"
      >
        <LockKeyhole :size="16" />{{ key('securityTitle') }}
      </button>
    </nav>
    <StateSurface>
      <div class="account-layout">
        <aside class="identity-panel">
          <div class="identity-avatar">{{ localize(user.name, locale).slice(0, 1) }}</div>
          <h2>{{ localize(user.name, locale) }}</h2>
          <p class="mono muted">{{ user.id }}</p>
          <StatusBadge :status="user.enabled ? 'ENABLED' : 'DISABLED'" />
          <dl>
            <div>
              <dt>{{ key('username') }}</dt>
              <dd class="mono">{{ user.username }}</dd>
            </div>
            <div>
              <dt>{{ key('email') }}</dt>
              <dd>{{ user.email }}</dd>
            </div>
            <div>
              <dt>{{ key('role') }}</dt>
              <dd>{{ key(`role_${user.role}`) }}</dd>
            </div>
            <div>
              <dt>{{ key('department') }}</dt>
              <dd>{{ key('departmentName') }}</dd>
            </div>
          </dl>
          <p class="muted">{{ key('accountSimulation') }}</p>
        </aside>
        <form class="panel settings-form" novalidate @submit.prevent="save" @input="clearResult">
          <div class="form-heading">
            <div class="icon-box">
              <LockKeyhole v-if="security" :size="20" /><UserRound v-else :size="20" />
            </div>
            <div>
              <h2 class="section-title">
                {{ key(security ? 'changePassword' : 'publicProfile') }}
              </h2>
              <p class="muted">
                {{ key(security ? 'passwordSimulationHint' : 'profileFormHint') }}
              </p>
            </div>
          </div>
          <div v-if="errors.form" class="callout danger" role="alert">{{ errors.form }}</div>
          <div v-if="result" class="callout success" role="status">
            <ShieldCheck :size="18" />{{ result }}
          </div>
          <template v-if="!security"
            ><div class="form-grid">
              <div class="field">
                <label for="account-name">{{ key('chineseDisplayName') }}</label
                ><Input
                  id="account-name"
                  v-model="form.name"
                  maxlength="80"
                  :aria-invalid="Boolean(errors.name)"
                  :aria-describedby="errors.name ? 'account-name-error' : undefined"
                />
                <p v-if="errors.name" id="account-name-error" class="field-error">
                  {{ errors.name }}
                </p>
              </div>
              <div class="field">
                <label for="account-name-en">{{ key('englishDisplayName') }}</label
                ><Input
                  id="account-name-en"
                  v-model="form.englishName"
                  maxlength="80"
                  :aria-invalid="Boolean(errors.englishName)"
                  :aria-describedby="errors.englishName ? 'account-name-en-error' : undefined"
                />
                <p v-if="errors.englishName" id="account-name-en-error" class="field-error">
                  {{ errors.englishName }}
                </p>
              </div>
            </div>
            <div class="field">
              <label for="account-avatar">{{ key('avatarAddress') }}</label
              ><Input
                id="account-avatar"
                v-model="form.avatar"
                :aria-invalid="Boolean(errors.avatar)"
                :aria-describedby="errors.avatar ? 'account-avatar-error' : 'account-avatar-hint'"
                :placeholder="key('avatarPlaceholder')"
              />
              <p id="account-avatar-hint" class="muted">{{ key('avatarHint') }}</p>
              <p v-if="errors.avatar" id="account-avatar-error" class="field-error">
                {{ errors.avatar }}
              </p>
            </div>
            <div class="readonly-row">
              <ShieldCheck :size="18" />
              <p>{{ key('identityReadonly') }}</p>
            </div></template
          >
          <template v-else
            ><div class="field">
              <label for="account-old-password">{{ key('oldPassword') }}</label
              ><Input
                id="account-old-password"
                v-model="form.oldPassword"
                :type="showPassword ? 'text' : 'password'"
                autocomplete="current-password"
                maxlength="128"
                :aria-invalid="Boolean(errors.oldPassword)"
                :aria-describedby="errors.oldPassword ? 'account-old-error' : undefined"
              />
              <p v-if="errors.oldPassword" id="account-old-error" class="field-error">
                {{ errors.oldPassword }}
              </p>
            </div>
            <div class="field">
              <label for="account-new-password">{{ key('newPassword') }}</label>
              <div class="secret-input">
                <Input
                  id="account-new-password"
                  v-model="form.password"
                  :type="showPassword ? 'text' : 'password'"
                  autocomplete="new-password"
                  maxlength="128"
                  :aria-invalid="Boolean(errors.password)"
                  :aria-describedby="
                    errors.password ? 'account-password-error' : 'account-password-hint'
                  "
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
              <p id="account-password-hint" class="muted">{{ key('passwordLength') }}</p>
              <p v-if="errors.password" id="account-password-error" class="field-error">
                {{ errors.password }}
              </p>
            </div>
            <div class="field">
              <label for="account-confirm-password">{{ key('confirmPassword') }}</label
              ><Input
                id="account-confirm-password"
                v-model="form.confirm"
                :type="showPassword ? 'text' : 'password'"
                autocomplete="new-password"
                maxlength="128"
                :aria-invalid="Boolean(errors.confirm)"
                :aria-describedby="errors.confirm ? 'account-confirm-error' : undefined"
              />
              <p v-if="errors.confirm" id="account-confirm-error" class="field-error">
                {{ errors.confirm }}
              </p>
            </div>
            <p class="muted">
              {{
                key(workspace.passwordChanged ? 'passwordChangedSession' : 'passwordNeverStored')
              }}
            </p></template
          >
          <div class="row failure-control">
            <Checkbox id="account-fail" v-model="failNext" /><label for="account-fail">{{
              key('simulateFailure')
            }}</label>
          </div>
          <div class="form-footer">
            <span class="muted">{{ key(dirty ? 'unsavedChanges' : 'savedState') }}</span>
            <div class="row">
              <Button type="button" variant="outline" :disabled="!dirty" @click="reset">{{
                key('discardChanges')
              }}</Button
              ><Button type="submit" :disabled="!dirty || demo.scenario === 'forbidden'"
                ><Save />{{ key(security ? 'updatePasswordSimulation' : 'saveProfile') }}</Button
              >
            </div>
          </div>
        </form>
      </div>
      <div class="account-next">
        <span class="muted">{{ key(security ? 'profileShortcut' : 'securityShortcut') }}</span
        ><Button
          variant="ghost"
          @click="router.push(security ? '/account/profile' : '/account/security')"
          >{{ key(security ? 'profileTitle' : 'securityTitle') }}<ArrowRight
        /></Button>
      </div>
    </StateSurface>
  </section>
</template>

<style scoped>
.account-page {
  min-width: 0;
  padding-bottom: 72px;
}
.tabs .tab {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
.tab:focus-visible {
  outline: 2px solid var(--action-primary);
  outline-offset: 3px;
}
.account-layout {
  display: grid;
  grid-template-columns: minmax(230px, 280px) minmax(0, 800px);
  gap: 40px;
  align-items: start;
}
.identity-panel {
  padding: 20px 4px;
}
.identity-avatar {
  display: grid;
  place-items: center;
  width: 70px;
  height: 70px;
  border-radius: 18px;
  background: var(--action-soft);
  color: var(--action-primary);
  font-size: 28px;
  font-weight: 600;
}
.identity-panel h2 {
  font-size: 23px;
  margin: 20px 0 5px;
}
.identity-panel > p {
  margin: 10px 0 16px;
  line-height: 1.7;
}
.identity-panel dl {
  display: grid;
  gap: 18px;
  margin: 24px 0;
}
.identity-panel dt {
  font-size: 12px;
  color: var(--foreground-muted);
  margin-bottom: 5px;
}
.identity-panel dd {
  margin: 0;
  overflow-wrap: anywhere;
}
.settings-form {
  display: grid;
  gap: 24px;
  padding: 28px;
}
.form-heading {
  display: flex;
  gap: 14px;
  align-items: flex-start;
  padding-bottom: 18px;
  border-bottom: 1px solid var(--border-default);
}
.form-heading p {
  margin: 8px 0 0;
  line-height: 1.7;
}
.field {
  display: grid;
  gap: 9px;
}
.field p {
  font-size: 12px;
  margin: 0;
  line-height: 1.6;
}
.field-error {
  color: var(--status-violation);
}
.secret-input {
  display: flex;
  align-items: center;
  gap: 8px;
}
.readonly-row {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  color: var(--foreground-muted);
  font-size: 13px;
  line-height: 1.7;
}
.readonly-row svg {
  flex-shrink: 0;
  margin-top: 2px;
}
.failure-control {
  font-size: 13px;
  color: var(--foreground-muted);
}
.form-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 18px;
  padding-top: 20px;
  border-top: 1px solid var(--border-default);
}
.callout {
  display: flex;
  gap: 10px;
  align-items: center;
}
.account-next {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 16px;
  max-width: 1120px;
}
@media (max-width: 920px) {
  .account-layout {
    grid-template-columns: 1fr;
    gap: 18px;
  }
  .identity-panel {
    display: grid;
    grid-template-columns: 70px 1fr;
    gap: 10px 20px;
    padding: 0;
  }
  .identity-avatar {
    grid-row: span 3;
  }
  .identity-panel h2 {
    margin: 2px 0;
  }
  .identity-panel > p {
    margin: 0;
  }
  .identity-panel dl {
    grid-column: 1 / -1;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .identity-panel > p:last-child {
    grid-column: 1 / -1;
  }
}
@media (max-width: 540px) {
  .settings-form {
    padding: 20px;
  }
  .form-footer .row {
    width: 100%;
    flex-wrap: wrap;
  }
  .identity-panel dl {
    grid-template-columns: 1fr;
  }
}
</style>
