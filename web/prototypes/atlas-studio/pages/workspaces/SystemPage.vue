<script setup lang="ts">
import { Check, Cpu, Eye, EyeOff, FileClock, Plus, Search, ShieldCheck, Users } from '@lucide/vue'
import { computed, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'

import { Button } from '@/components/ui/primitives/button'
import { Checkbox } from '@/components/ui/primitives/checkbox'
import { Input } from '@/components/ui/primitives/input'
import { Switch } from '@/components/ui/primitives/switch'
import UiSelect from '@/components/ui/UiSelect.vue'

import Modal from '../../components/Modal.vue'
import PageHeader from '../../components/PageHeader.vue'
import StateSurface from '../../components/StateSurface.vue'
import StatusBadge from '../../components/StatusBadge.vue'
import { demo, notify, requestLeave, useDraft } from '../../state'
import {
  emailValid,
  expandWorkspaceDemo,
  localize,
  recordAudit,
  type RoleCode,
  workspace,
} from './workspace-state'

const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()
const key = (name: string) => t(`p.workspaces.${name}`)
const sections = [
  { path: '/system/users', name: 'users', icon: Users },
  { path: '/system/roles', name: 'roles', icon: ShieldCheck },
  { path: '/system/audit-logs', name: 'audit', icon: FileClock },
  { path: '/system/ai-models', name: 'models', icon: Cpu },
]
const area = computed(() => sections.find((item) => item.path === route.path)?.name || 'users')
const admin = computed(() => demo.role === 'admin' && demo.scenario !== 'forbidden')
const q = ref('')
const filter = ref('all')
const auditKind = ref('operation')
const startDate = ref('')
const endDate = ref('')
const actor = ref<string | null>(null)
const invalidDates = computed(() =>
  Boolean(startDate.value && endDate.value && startDate.value > endDate.value),
)
const actorOptions = computed(() =>
  [...new Set(workspace.audit.map((item) => item.actor))].map((value) => {
    const user = workspace.users.find((user) => user.username === value)
    return { value, label: user ? `${value} · ${localize(user.name, locale.value)}` : value }
  }),
)
watch(
  () => demo.scenario,
  (value) => {
    if (value === 'many') expandWorkspaceDemo()
  },
  { immediate: true },
)
const roleCodes: RoleCode[] = ['ADMIN', 'EDITOR', 'VIEWER']
const capabilities = ['read', 'test', 'write', 'admin'] as const
const page = computed(() => Math.max(1, Number(route.query.page) || 1))
watch(
  () => route.query.q,
  (value) => {
    q.value = typeof value === 'string' ? value : ''
  },
  { immediate: true },
)
watch(
  () => route.query.filter,
  (value) => {
    filter.value = typeof value === 'string' ? value : 'all'
  },
  { immediate: true },
)
watch(
  () => route.query.kind,
  (value) => {
    auditKind.value = value === 'asset' ? 'asset' : 'operation'
  },
  { immediate: true },
)
watch(
  () => route.query.start,
  (value) => {
    startDate.value = typeof value === 'string' ? value : ''
  },
  { immediate: true },
)
watch(
  () => route.query.end,
  (value) => {
    endDate.value = typeof value === 'string' ? value : ''
  },
  { immediate: true },
)
watch(
  () => route.query.actor,
  (value) => {
    actor.value = typeof value === 'string' ? value : null
  },
  { immediate: true },
)
const query = computed(() =>
  String(route.query.q || '')
    .trim()
    .toLowerCase(),
)
const users = computed(() =>
  workspace.users.filter(
    (user) =>
      `${user.username} ${localize(user.name, locale.value)} ${user.email} ${user.id}`
        .toLowerCase()
        .includes(query.value) &&
      (filter.value === 'all' || user.role === filter.value),
  ),
)
const models = computed(() =>
  workspace.models.filter(
    (model) =>
      `${model.name} ${model.model}`.toLowerCase().includes(query.value) &&
      (filter.value === 'all' || model.capability === filter.value),
  ),
)
const audits = computed(() =>
  workspace.audit.filter(
    (item) =>
      item.kind === auditKind.value &&
      `${item.actor} ${item.object} ${key(`audit_${item.action}`)} ${item.id}`
        .toLowerCase()
        .includes(query.value) &&
      (filter.value === 'all' || item.status === filter.value) &&
      (!route.query.actor || item.actor === route.query.actor) &&
      (!route.query.start || calendarDay(item.time) >= String(route.query.start)) &&
      (!route.query.end || calendarDay(item.time) <= String(route.query.end)),
  ),
)
const total = computed(() =>
  area.value === 'users'
    ? users.value.length
    : area.value === 'models'
      ? models.value.length
      : audits.value.length,
)
const userPage = computed(() => users.value.slice((page.value - 1) * 8, page.value * 8))
const modelPage = computed(() => models.value.slice((page.value - 1) * 8, page.value * 8))
const auditPage = computed(() => audits.value.slice((page.value - 1) * 8, page.value * 8))
const editor = ref<'user' | 'role' | 'model' | null>(null)
const editingId = ref('')
const form = reactive({
  username: '',
  name: '',
  englishName: '',
  email: '',
  role: 'VIEWER' as RoleCode,
  enabled: true,
  read: true,
  test: true,
  write: false,
  admin: false,
  modelName: '',
  model: '',
  capability: 'CHAT',
  endpoint: '',
  version: '',
  timeout: 30,
  credential: '',
})
const baseline = ref('')
const dirty = computed(() => Boolean(editor.value) && JSON.stringify(form) !== baseline.value)
const error = ref('')
const failNext = ref(false)
const showCredential = ref(false)
const detail = ref<(typeof workspace.audit)[number] | null>(null)

function updateQuery() {
  if (area.value === 'audit' && invalidDates.value) return
  void router.push({
    query: {
      q: q.value.trim() || undefined,
      filter: filter.value,
      kind: auditKind.value,
      page: undefined,
      start: area.value === 'audit' ? startDate.value || undefined : undefined,
      end: area.value === 'audit' ? endDate.value || undefined : undefined,
      actor: area.value === 'audit' ? actor.value || undefined : undefined,
    },
  })
}
function clearFilters() {
  q.value = ''
  filter.value = 'all'
  startDate.value = ''
  endDate.value = ''
  actor.value = null
  updateQuery()
}
function calendarDay(value: string) {
  const date = new Date(value)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}
function commitDate(field: 'start' | 'end', event: Event) {
  const value = (event.target as HTMLInputElement).value
  if (field === 'start') startDate.value = value
  else endDate.value = value
  updateQuery()
}
function setAuditKind(value: string) {
  auditKind.value = value
  filter.value = 'all'
  updateQuery()
}
function openUser(id = '') {
  if (!admin.value) return
  const user = workspace.users.find((user) => user.id === id)
  editingId.value = id
  Object.assign(form, {
    username: user?.username || '',
    name: user?.name.zh || '',
    englishName: user?.name.en || '',
    email: user?.email || '',
    role: user?.role || 'VIEWER',
    enabled: user?.enabled ?? true,
  })
  openEditor('user')
}
function openRole(code: RoleCode) {
  if (!admin.value) return
  const role = workspace.roles.find((role) => role.code === code)
  if (!role) return
  editingId.value = code
  Object.assign(form, role)
  openEditor('role')
}
function openModel(id = '') {
  if (!admin.value) return
  const model = workspace.models.find((model) => model.id === id)
  editingId.value = id
  Object.assign(form, {
    modelName: model?.name || '',
    model: model?.model || '',
    capability: model?.capability || 'CHAT',
    endpoint: model?.endpoint || 'https://models.example.org/v1',
    version: model?.version || '1.0',
    timeout: model?.timeout || 30,
    enabled: model?.enabled ?? true,
    credential: '',
  })
  openEditor('model')
}
function openEditor(kind: 'user' | 'role' | 'model') {
  editor.value = kind
  baseline.value = JSON.stringify(form)
  error.value = ''
  failNext.value = false
  showCredential.value = false
}
function discard() {
  Object.assign(form, JSON.parse(baseline.value || '{}'))
  form.credential = ''
  editor.value = null
  error.value = ''
}
async function closeEditor(open: boolean) {
  if (!open && (await requestLeave())) discard()
}
function save(): boolean {
  error.value = ''
  if (!admin.value) {
    error.value = key('systemReadonly')
    return false
  }
  if (editor.value === 'user') {
    if (
      !/^[a-zA-Z0-9_.-]{3,32}$/.test(form.username) ||
      !form.name.trim() ||
      !form.englishName.trim()
    ) {
      error.value = key('userInvalid')
      return false
    }
    if (!emailValid(form.email.trim())) {
      error.value = key('emailInvalid')
      return false
    }
    if (
      workspace.users.some(
        (user) =>
          user.id !== editingId.value &&
          (user.username === form.username ||
            user.email.toLowerCase() === form.email.trim().toLowerCase()),
      )
    ) {
      error.value = key('userDuplicate')
      return false
    }
  }
  if (editor.value === 'model') {
    let validUrl = false
    try {
      const url = new URL(form.endpoint)
      validUrl = ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password
    } catch {
      /* Validation is shown below. */
    }
    if (
      !form.modelName.trim() ||
      !form.model.trim() ||
      !validUrl ||
      !Number.isFinite(Number(form.timeout)) ||
      Number(form.timeout) < 1 ||
      Number(form.timeout) > 120
    ) {
      error.value = key('modelInvalid')
      return false
    }
  }
  if (failNext.value) {
    failNext.value = false
    error.value = key('saveFailed')
    return false
  }
  if (editor.value === 'user') {
    const existing = workspace.users.find((user) => user.id === editingId.value)
    const data = {
      username: form.username,
      name: { zh: form.name.trim(), en: form.englishName.trim() },
      email: form.email.trim(),
      role: form.role,
      enabled: form.enabled,
    }
    if (existing) Object.assign(existing, data)
    else workspace.users.unshift({ id: `USER-${Date.now()}`, ...data })
    recordAudit('userSaved', existing?.id || workspace.users[0]!.id)
    notify(key('userSaved'))
  } else if (editor.value === 'role') {
    const role = workspace.roles.find((role) => role.code === editingId.value)
    if (!role) return false
    Object.assign(role, { read: form.read, test: form.test, write: form.write, admin: form.admin })
    recordAudit('roleSaved', role.code)
    notify(key('roleSaved'))
  } else if (editor.value === 'model') {
    const existing = workspace.models.find((model) => model.id === editingId.value)
    const data = {
      name: form.modelName.trim(),
      model: form.model.trim(),
      capability: form.capability,
      endpoint: form.endpoint.trim(),
      version: form.version.trim(),
      timeout: Number(form.timeout),
      enabled: form.enabled,
      tested: false,
    }
    if (existing) {
      Object.assign(existing, data)
      if (!existing.enabled) existing.selected = false
    } else workspace.models.unshift({ id: `model-${Date.now()}`, ...data, selected: false })
    recordAudit('modelSaved', existing?.id || workspace.models[0]!.id)
    notify(key('modelSaved'))
  } else return false
  form.credential = ''
  baseline.value = JSON.stringify(form)
  editor.value = null
  return true
}
useDraft(dirty, save, discard)
function testModel(id: string) {
  if (!admin.value) return
  const model = workspace.models.find((model) => model.id === id)
  if (!model || !model.enabled) return
  if (demo.scenario === 'partial') {
    model.tested = false
    recordAudit('modelTested', id, 'operation', 'FAILED')
    notify(key('modelTestFailed'), 'error')
    return
  }
  model.tested = true
  recordAudit('modelTested', id)
  notify(key('modelTested'))
}
function chooseDefault(id: string) {
  const model = workspace.models.find((model) => model.id === id)
  if (!admin.value || !model || !model.enabled) return
  const selected = !model.selected
  workspace.models
    .filter((item) => item.capability === model.capability)
    .forEach((item) => {
      item.selected = false
    })
  model.selected = selected
  recordAudit('defaultChanged', id)
  notify(key(selected ? 'defaultChanged' : 'defaultCleared'))
}
const date = (value: string) =>
  new Intl.DateTimeFormat(locale.value, { dateStyle: 'medium', timeStyle: 'short' }).format(
    new Date(value),
  )
const memberCount = (role: string) => workspace.users.filter((user) => user.role === role).length
</script>

<template>
  <section class="page system-page">
    <PageHeader
      :title="key(area)"
      :description="key(`${area}Description`)"
      :eyebrow="key('systemEyebrow')"
      ><Button v-if="area === 'users'" :disabled="!admin" @click="openUser()"
        ><Plus />{{ key('newUser') }}</Button
      ><Button v-if="area === 'models'" :disabled="!admin" @click="openModel()"
        ><Plus />{{ key('newModel') }}</Button
      ></PageHeader
    >
    <nav class="tabs system-tabs" :aria-label="key('systemNavigation')">
      <button
        v-for="section in sections"
        :key="section.name"
        class="tab"
        :class="{ active: section.name === area }"
        :aria-current="section.name === area ? 'page' : undefined"
        @click="router.push(section.path)"
      >
        <component :is="section.icon" :size="16" />{{ key(section.name) }}
      </button>
    </nav>
    <div class="callout" :class="admin ? 'success' : 'warning'">
      <ShieldCheck :size="18" />{{ key(admin ? 'systemSimulation' : 'systemReadonly') }}
    </div>
    <StateSurface>
      <template v-if="area === 'roles'">
        <section class="panel capability-panel">
          <div class="toolbar">
            <h2 class="section-title">{{ key('capabilityMatrix') }}</h2>
            <span class="muted">{{ key('roleConcept') }}</span>
          </div>
          <div class="table-wrap">
            <table class="data-table capability-table">
              <thead>
                <tr>
                  <th>{{ key('role') }}</th>
                  <th>{{ key('members') }}</th>
                  <th v-for="capability in capabilities" :key="capability">
                    {{ key(`capability_${capability}`) }}
                  </th>
                  <th>{{ key('actions') }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="role in workspace.roles" :key="role.code">
                  <td>
                    <strong>{{ key(`role_${role.code}`) }}</strong>
                    <p class="mono muted">{{ role.code }}</p>
                    <p class="muted">{{ key(`roleDescription_${role.code}`) }}</p>
                  </td>
                  <td>
                    <button
                      class="link-button"
                      @click="router.push({ path: '/system/users', query: { filter: role.code } })"
                    >
                      {{ memberCount(role.code) }}
                    </button>
                  </td>
                  <td v-for="capability in capabilities" :key="capability">
                    <span class="capability" :class="{ enabled: role[capability] }"
                      ><Check v-if="role[capability]" :size="15" />{{
                        key(role[capability] ? 'allowed' : 'notAllowed')
                      }}</span
                    >
                  </td>
                  <td>
                    <Button variant="outline" :disabled="!admin" @click="openRole(role.code)">{{
                      key('editSimulation')
                    }}</Button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
        <div class="callout warning">{{ key('roleBoundary') }}</div>
      </template>
      <template v-else>
        <div v-if="area === 'models'" class="default-models">
          <article
            v-for="capability in ['CHAT', 'EMBEDDING']"
            :key="capability"
            class="panel default-model"
          >
            <div class="icon-box"><Cpu :size="21" /></div>
            <div>
              <p class="muted">{{ key(`default_${capability}`) }}</p>
              <h2>
                {{
                  workspace.models.find(
                    (model) => model.capability === capability && model.selected,
                  )?.name || key('notConfigured')
                }}
              </h2>
              <p class="mono muted">
                {{
                  workspace.models.find(
                    (model) => model.capability === capability && model.selected,
                  )?.model || key('none')
                }}
              </p>
            </div>
          </article>
        </div>
        <div v-if="area === 'audit'" class="tabs">
          <button
            class="tab"
            :class="{ active: auditKind === 'operation' }"
            :aria-pressed="auditKind === 'operation'"
            @click="setAuditKind('operation')"
          >
            {{ key('operationAudit') }}</button
          ><button
            class="tab"
            :class="{ active: auditKind === 'asset' }"
            :aria-pressed="auditKind === 'asset'"
            @click="setAuditKind('asset')"
          >
            {{ key('assetAudit') }}
          </button>
        </div>
        <section class="panel ledger">
          <form class="toolbar" novalidate @submit.prevent="updateQuery">
            <Input
              v-model="q"
              :aria-label="key('systemFilter')"
              :placeholder="key(`${area}Filter`)"
            /><select v-model="filter" :aria-label="key('filter')">
              <option value="all">{{ key('all') }}</option>
              <template v-if="area === 'users'"
                ><option v-for="role in roleCodes" :key="role" :value="role">
                  {{ key(`role_${role}`) }}
                </option></template
              ><template v-else-if="area === 'models'"
                ><option value="CHAT">{{ key('capability_CHAT') }}</option>
                <option value="EMBEDDING">{{ key('capability_EMBEDDING') }}</option></template
              ><template v-else
                ><option value="SUCCESS">{{ key('success') }}</option>
                <option value="PARTIAL">{{ key('partial') }}</option>
                <option value="FAILED">{{ key('failed') }}</option></template
              ></select
            ><Button variant="outline" type="submit" :disabled="area === 'audit' && invalidDates"
              ><Search />{{ key('filter') }}</Button
            ><Button variant="ghost" type="button" @click="clearFilters">{{
              key('clearFilters')
            }}</Button>
            <div v-if="area === 'audit'" class="audit-filters">
              <div class="field">
                <label for="audit-start">{{ key('startDate') }}</label
                ><Input
                  id="audit-start"
                  v-model="startDate"
                  type="date"
                  :max="endDate || undefined"
                  :style="{ colorScheme: demo.theme }"
                  :aria-invalid="invalidDates"
                  :aria-describedby="invalidDates ? 'audit-date-error' : undefined"
                  @change="commitDate('start', $event)"
                />
              </div>
              <div class="field">
                <label for="audit-end">{{ key('endDate') }}</label
                ><Input
                  id="audit-end"
                  v-model="endDate"
                  type="date"
                  :min="startDate || undefined"
                  :style="{ colorScheme: demo.theme }"
                  :aria-invalid="invalidDates"
                  :aria-describedby="invalidDates ? 'audit-date-error' : undefined"
                  @change="commitDate('end', $event)"
                />
              </div>
              <div class="field">
                <label for="audit-actor">{{ key('actor') }}</label
                ><UiSelect
                  v-model:value="actor"
                  :options="actorOptions"
                  filterable
                  clearable
                  :placeholder="key('allActors')"
                  :input-props="{ id: 'audit-actor', 'aria-label': key('filterActor') }"
                  @change="updateQuery"
                />
              </div>
              <p v-if="invalidDates" id="audit-date-error" class="date-error" role="alert">
                {{ key('dateRangeInvalid') }}
              </p>
            </div>
          </form>
          <div v-if="!total" class="empty-surface">
            <Search :size="30" />
            <h2>{{ key('noMatchingRecords') }}</h2>
            <p>{{ key('clearFiltersHint') }}</p>
          </div>
          <div v-else class="table-wrap">
            <table v-if="area === 'users'" class="data-table">
              <thead>
                <tr>
                  <th>{{ key('user') }}</th>
                  <th>{{ key('email') }}</th>
                  <th>{{ key('role') }}</th>
                  <th>{{ key('status') }}</th>
                  <th>{{ key('actions') }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="user in userPage" :key="user.id">
                  <td>
                    <div class="user-cell">
                      <span class="avatar">{{ localize(user.name, locale).slice(0, 1) }}</span>
                      <div>
                        <button class="link-button" :disabled="!admin" @click="openUser(user.id)">
                          {{ localize(user.name, locale) }}
                        </button>
                        <p class="mono muted">{{ user.username }} · {{ user.id }}</p>
                      </div>
                    </div>
                  </td>
                  <td>{{ user.email }}</td>
                  <td>{{ key(`role_${user.role}`) }}</td>
                  <td><StatusBadge :status="user.enabled ? 'ENABLED' : 'DISABLED'" /></td>
                  <td>
                    <Button variant="outline" :disabled="!admin" @click="openUser(user.id)">{{
                      key('editUser')
                    }}</Button>
                  </td>
                </tr>
              </tbody>
            </table>
            <table v-else-if="area === 'models'" class="data-table">
              <thead>
                <tr>
                  <th>{{ key('modelConfiguration') }}</th>
                  <th>{{ key('capability') }}</th>
                  <th>{{ key('endpoint') }}</th>
                  <th>{{ key('status') }}</th>
                  <th>{{ key('actions') }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="model in modelPage" :key="model.id">
                  <td>
                    <strong>{{ model.name }}</strong>
                    <p class="mono muted">{{ model.model }} · {{ model.version }}</p>
                    <span v-if="model.selected" class="default-tag">{{ key('default') }}</span>
                  </td>
                  <td>{{ key(`capability_${model.capability}`) }}</td>
                  <td>
                    <span class="mono">{{ model.endpoint }}</span>
                    <p class="muted">{{ key('timeoutSeconds') }} · {{ model.timeout }}</p>
                  </td>
                  <td>
                    <StatusBadge :status="model.enabled ? 'ENABLED' : 'DISABLED'" />
                    <p class="muted">{{ key(model.tested ? 'simulationTested' : 'notTested') }}</p>
                  </td>
                  <td>
                    <div class="model-actions">
                      <Button variant="outline" :disabled="!admin" @click="openModel(model.id)">{{
                        key('edit')
                      }}</Button
                      ><Button
                        variant="ghost"
                        :disabled="!admin || !model.enabled"
                        @click="testModel(model.id)"
                        >{{ key('testSimulation') }}</Button
                      ><Button
                        variant="ghost"
                        :disabled="!admin || !model.enabled"
                        @click="chooseDefault(model.id)"
                        >{{ key(model.selected ? 'clearDefault' : 'setDefault') }}</Button
                      >
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
            <table v-else class="data-table">
              <thead>
                <tr>
                  <th>{{ key('time') }}</th>
                  <th>{{ key('actor') }}</th>
                  <th>{{ key('operation') }}</th>
                  <th>{{ key('object') }}</th>
                  <th>{{ key('result') }}</th>
                  <th>{{ key('actions') }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="item in auditPage" :key="item.id">
                  <td class="mono">{{ date(item.time) }}</td>
                  <td>{{ item.actor }}</td>
                  <td>{{ key(`audit_${item.action}`) }}</td>
                  <td class="mono">
                    {{ item.object }}
                    <p v-if="item.processed != null" class="muted">
                      {{
                        t('p.workspaces.runSummary', {
                          processed: item.processed,
                          accepted: item.accepted,
                          quarantined: item.quarantined,
                        })
                      }}
                    </p>
                  </td>
                  <td><StatusBadge :status="item.status" /></td>
                  <td>
                    <Button variant="ghost" @click="detail = item">{{ key('auditDetail') }}</Button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <div class="pagination">
            <span class="muted">{{ key('total') }} · {{ total }}</span
            ><Button
              variant="outline"
              :disabled="page <= 1"
              @click="router.push({ query: { ...route.query, page: page - 1 } })"
              >{{ key('previous') }}</Button
            ><span>{{ page }} / {{ Math.max(1, Math.ceil(total / 8)) }}</span
            ><Button
              variant="outline"
              :disabled="page * 8 >= total"
              @click="router.push({ query: { ...route.query, page: page + 1 } })"
              >{{ key('next') }}</Button
            >
          </div>
        </section>
      </template>
    </StateSurface>
    <Modal
      :open="Boolean(editor)"
      :title="
        key(
          editor === 'role'
            ? 'editRole'
            : editor === 'model'
              ? editingId
                ? 'editModel'
                : 'newModel'
              : editingId
                ? 'editUser'
                : 'newUser',
        )
      "
      :description="key(editor === 'role' ? 'roleBoundary' : 'formSimulation')"
      wide
      @update:open="closeEditor"
    >
      <form id="system-editor" class="stack" @submit.prevent="save">
        <div v-if="error" class="callout danger" role="alert">{{ error }}</div>
        <template v-if="editor === 'user'"
          ><div class="form-grid">
            <div class="field">
              <label for="system-username">{{ key('username') }}</label
              ><Input
                id="system-username"
                v-model="form.username"
                :readonly="Boolean(editingId)"
                maxlength="32"
              />
            </div>
            <div class="field">
              <label for="system-email">{{ key('email') }}</label
              ><Input
                id="system-email"
                v-model="form.email"
                type="email"
                :aria-invalid="Boolean(error)"
              />
            </div>
            <div class="field">
              <label for="system-name">{{ key('chineseName') }}</label
              ><Input id="system-name" v-model="form.name" maxlength="80" />
            </div>
            <div class="field">
              <label for="system-name-en">{{ key('englishName') }}</label
              ><Input id="system-name-en" v-model="form.englishName" maxlength="80" />
            </div>
            <div class="field">
              <label for="system-role">{{ key('role') }}</label
              ><select id="system-role" v-model="form.role">
                <option v-for="role in roleCodes" :key="role" :value="role">
                  {{ key(`role_${role}`) }}
                </option>
              </select>
            </div>
            <div class="field switch-field">
              <label for="system-enabled">{{ key('accountEnabled') }}</label
              ><Switch id="system-enabled" v-model="form.enabled" />
            </div>
          </div>
          <p class="muted">{{ key('userNoPassword') }}</p></template
        >
        <template v-else-if="editor === 'role'"
          ><div class="role-editor-heading">
            <ShieldCheck :size="28" />
            <div>
              <h2>{{ key(`role_${editingId}`) }}</h2>
              <p class="mono muted">{{ editingId }}</p>
            </div>
          </div>
          <div v-for="capability in capabilities" :key="capability" class="capability-row">
            <div>
              <label :for="`role-${capability}`">{{ key(`capability_${capability}`) }}</label>
              <p class="muted">{{ key(`capabilityHint_${capability}`) }}</p>
            </div>
            <Switch :id="`role-${capability}`" v-model="form[capability]" /></div
        ></template>
        <template v-else-if="editor === 'model'"
          ><div class="form-grid">
            <div class="field">
              <label for="model-name">{{ key('configurationName') }}</label
              ><Input id="model-name" v-model="form.modelName" maxlength="100" />
            </div>
            <div class="field">
              <label for="model-capability">{{ key('capability') }}</label
              ><select
                id="model-capability"
                v-model="form.capability"
                :disabled="Boolean(editingId)"
              >
                <option value="CHAT">{{ key('capability_CHAT') }}</option>
                <option value="EMBEDDING">{{ key('capability_EMBEDDING') }}</option>
              </select>
            </div>
            <div class="field">
              <label for="model-id">{{ key('modelId') }}</label
              ><Input id="model-id" v-model="form.model" maxlength="100" />
            </div>
            <div class="field">
              <label for="model-version">{{ key('version') }}</label
              ><Input id="model-version" v-model="form.version" maxlength="40" />
            </div>
            <div class="field full-field">
              <label for="model-endpoint">{{ key('endpoint') }}</label
              ><Input id="model-endpoint" v-model="form.endpoint" :aria-invalid="Boolean(error)" />
              <p class="muted">{{ key('endpointHint') }}</p>
            </div>
            <div class="field">
              <label for="model-timeout">{{ key('timeoutSeconds') }}</label
              ><Input id="model-timeout" v-model="form.timeout" type="number" min="1" max="120" />
            </div>
            <div class="field switch-field">
              <label for="model-enabled">{{ key('modelEnabled') }}</label
              ><Switch id="model-enabled" v-model="form.enabled" />
            </div>
            <div class="field full-field">
              <label for="model-credential">{{ key('simulatedCredential') }}</label>
              <div class="secret-input">
                <Input
                  id="model-credential"
                  v-model="form.credential"
                  :type="showCredential ? 'text' : 'password'"
                  autocomplete="off"
                  :placeholder="key('credentialPlaceholder')"
                /><Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  :aria-label="key(showCredential ? 'hidePassword' : 'showPassword')"
                  @click="showCredential = !showCredential"
                  ><EyeOff v-if="showCredential" /><Eye v-else
                /></Button>
              </div>
              <p class="muted">{{ key('credentialHint') }}</p>
            </div>
          </div></template
        >
        <div class="row">
          <Checkbox id="system-fail" v-model="failNext" /><label for="system-fail">{{
            key('simulateFailure')
          }}</label>
        </div>
      </form>
      <template #footer
        ><Button variant="outline" @click="closeEditor(false)">{{ key('cancel') }}</Button
        ><Button form="system-editor" type="submit" :disabled="!admin">{{
          key('saveSimulation')
        }}</Button></template
      >
    </Modal>
    <Modal
      :open="Boolean(detail)"
      :title="key('auditDetail')"
      :description="key('auditDetailHint')"
      @update:open="detail = null"
      ><dl v-if="detail" class="detail-grid">
        <div class="detail-item">
          <dt>{{ key('identifier') }}</dt>
          <dd class="mono">{{ detail.id }}</dd>
        </div>
        <div class="detail-item">
          <dt>{{ key('time') }}</dt>
          <dd>{{ date(detail.time) }}</dd>
        </div>
        <div class="detail-item">
          <dt>{{ key('actor') }}</dt>
          <dd>{{ detail.actor }}</dd>
        </div>
        <div class="detail-item">
          <dt>{{ key('operation') }}</dt>
          <dd>{{ key(`audit_${detail.action}`) }}</dd>
        </div>
        <div class="detail-item">
          <dt>{{ key('object') }}</dt>
          <dd class="mono">{{ detail.object }}</dd>
        </div>
        <div v-if="detail.processed != null" class="detail-item">
          <dt>{{ key('runCounts') }}</dt>
          <dd>
            {{
              t('p.workspaces.runSummary', {
                processed: detail.processed,
                accepted: detail.accepted,
                quarantined: detail.quarantined,
              })
            }}
          </dd>
        </div>
        <div class="detail-item">
          <dt>{{ key('result') }}</dt>
          <dd><StatusBadge :status="detail.status" /></dd>
        </div>
      </dl>
      <template #footer
        ><Button variant="outline" @click="detail = null">{{ key('close') }}</Button></template
      ></Modal
    >
  </section>
</template>

<style scoped>
.system-page {
  min-width: 0;
  padding-bottom: 72px;
}
.system-tabs .tab,
.callout {
  display: inline-flex;
  gap: 9px;
  align-items: center;
}
.callout {
  display: flex;
  line-height: 1.7;
}
.ledger,
.capability-panel {
  padding: 20px;
}
.ledger .toolbar > input {
  max-width: 430px;
}
.data-table td {
  vertical-align: middle;
}
.data-table td p {
  margin: 5px 0 0;
  font-size: 12px;
}
.data-table td .mono {
  overflow-wrap: anywhere;
}
.user-cell {
  display: flex;
  align-items: center;
  gap: 12px;
}
.avatar {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: var(--action-soft);
  color: var(--action-primary);
  display: grid;
  place-items: center;
  flex-shrink: 0;
  font-weight: 600;
}
.capability-table {
  min-width: 830px;
}
.capability-table td:first-child {
  width: 270px;
}
.capability {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--foreground-muted);
}
.capability.enabled {
  color: var(--status-pass);
}
.default-models {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
}
.default-model {
  display: flex;
  align-items: center;
  gap: 18px;
  padding: 22px;
}
.default-model h2 {
  font-size: 19px;
  margin: 8px 0;
}
.default-model p {
  margin: 0;
}
.default-tag {
  display: inline-block;
  padding: 3px 8px;
  margin-top: 6px;
  border: 1px solid var(--border-default);
  border-radius: 5px;
  color: var(--action-primary);
  font-size: 12px;
}
.model-actions {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  min-width: 190px;
}
.pagination {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  padding-top: 20px;
  flex-wrap: wrap;
}
.audit-filters {
  flex-basis: 100%;
  display: grid;
  grid-template-columns: repeat(3, minmax(160px, 1fr));
  gap: 16px;
  padding-top: 8px;
}
.audit-filters label {
  font-size: 12px;
}
.date-error {
  color: var(--status-violation);
  grid-column: 1 / -1;
  font-size: 12px;
}
select {
  padding: 8px 12px;
  min-height: 38px;
  border: 1px solid var(--border-default);
  border-radius: 7px;
  background: var(--surface-panel);
  color: var(--foreground-primary);
  font: inherit;
}
select:focus-visible,
.tab:focus-visible,
.link-button:focus-visible {
  outline: 2px solid var(--action-primary);
  outline-offset: 3px;
}
.switch-field {
  align-content: center;
}
.full-field {
  grid-column: 1 / -1;
}
.secret-input {
  display: flex;
  gap: 8px;
}
.role-editor-heading {
  display: flex;
  gap: 16px;
  align-items: center;
  padding-bottom: 14px;
}
.role-editor-heading h2 {
  font-size: 20px;
  margin: 0 0 5px;
}
.capability-row {
  display: flex;
  justify-content: space-between;
  gap: 24px;
  align-items: center;
  padding: 15px 0;
  border-bottom: 1px solid var(--border-default);
}
.capability-row label {
  font-weight: 600;
}
.capability-row p {
  margin-top: 6px;
  font-size: 13px;
  line-height: 1.7;
}
@media (max-width: 780px) {
  .audit-filters {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .audit-filters .field:last-of-type {
    grid-column: 1 / -1;
  }
  .default-models {
    grid-template-columns: 1fr;
  }
  .ledger,
  .capability-panel {
    padding: 14px;
  }
  .system-tabs {
    overflow-x: auto;
    flex-wrap: nowrap;
  }
  .system-tabs .tab {
    white-space: nowrap;
  }
}
@media (max-width: 460px) {
  .audit-filters {
    grid-template-columns: 1fr;
  }
}
</style>
