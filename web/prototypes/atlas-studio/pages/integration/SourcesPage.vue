<script setup lang="ts">
import './integration.css'

import {
  Database,
  EyeOff,
  FlaskConical,
  FolderTree,
  LoaderCircle,
  Plus,
  Search,
  Settings2,
} from '@lucide/vue'
import { computed, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'

import { Button } from '@/components/ui/primitives/button'
import { Input } from '@/components/ui/primitives/input'
import { Switch } from '@/components/ui/primitives/switch'

import Modal from '../../components/Modal.vue'
import PageHeader from '../../components/PageHeader.vue'
import StateSurface from '../../components/StateSurface.vue'
import StatusBadge from '../../components/StatusBadge.vue'
import { demo, notify, SAMPLE, useDraft } from '../../state'
import { clone, integrationState, type Source, useSimulation } from './integrationState'

const { t } = useI18n()
const router = useRouter()
const search = ref('')
const filter = ref('ALL')
const page = ref(1)
const open = ref(false)
const dirty = ref(false)
const error = ref('')
const testFailure = ref(false)
const { busy, simulate } = useSimulation()
const initial: Source = {
  id: '',
  name: '',
  kind: 'PostgreSQL',
  host: 'erp.demo.invalid',
  port: '5432',
  database: 'enterprise_demo',
  username: 'prototype_reader',
  secret: '',
  ssl: true,
  status: 'NOT_RUN',
  tested: '',
}
const form = reactive<Source>(clone(initial))
const isAdmin = computed(() => demo.role === 'admin' && demo.scenario !== 'forbidden')
const sourceName = (source: Source) =>
  source.name === 'erp' ? t('p.integration.erp') : source.name
const allSources = computed(() =>
  demo.scenario === 'many'
    ? [
        ...integrationState.sources,
        ...Array.from({ length: 24 }, (_, index): Source => ({
          ...clone(integrationState.sources[0]!),
          id: `ds-demo-${index}`,
          name: t('p.integration.erpBranch', { n: index + 1 }),
          status: index % 4 ? 'CONNECTED' : 'DISCONNECTED',
        })),
      ]
    : integrationState.sources,
)
const filtered = computed(() =>
  allSources.value.filter(
    (source) =>
      (filter.value === 'ALL' || source.status === filter.value) &&
      `${sourceName(source)} ${source.database} ${source.kind}`
        .toLowerCase()
        .includes(search.value.toLowerCase()),
  ),
)
const rows = computed(() => filtered.value.slice((page.value - 1) * 10, page.value * 10))
watch([search, filter, () => demo.scenario], () => {
  page.value = 1
})
function changed() {
  dirty.value = true
  error.value = ''
  form.status = 'NOT_RUN'
}
function edit(source?: Source) {
  if (!isAdmin.value) return
  Object.assign(form, clone(source ?? { ...initial, name: t('p.integration.newSourceName') }))
  dirty.value = false
  error.value = ''
  open.value = true
}
function valid() {
  if (
    !form.name.trim() ||
    !form.host.trim() ||
    !form.database.trim() ||
    !form.username.trim() ||
    !/^\d+$/.test(form.port) ||
    Number(form.port) < 1 ||
    Number(form.port) > 65535
  ) {
    error.value = t('p.integration.connectionRequired')
    return false
  }
  return true
}
async function testConnection() {
  if (!isAdmin.value || busy.value || !valid()) return
  form.status = 'RUNNING'
  error.value = ''
  await simulate(() => {
    if (!isAdmin.value) {
      form.status = 'NOT_RUN'
      return
    }
    const failed = testFailure.value || demo.scenario === 'error' || form.host.includes('fail')
    form.status = failed ? 'DISCONNECTED' : 'CONNECTED'
    form.tested = new Date().toISOString()
    if (failed) error.value = t('p.integration.connectionFailed', { host: form.host })
  })
}
function save(): boolean {
  if (!isAdmin.value || busy.value || !valid()) return false
  if (demo.scenario === 'error') {
    error.value = t('p.integration.saveFailed')
    return false
  }
  const value = clone(form)
  value.secret = ''
  if (!value.id) value.id = `ds-demo-${integrationState.sources.length + 1}`
  const existing = integrationState.sources.findIndex((source) => source.id === value.id)
  if (existing < 0) integrationState.sources.push(value)
  else integrationState.sources[existing] = value
  integrationState.sourceDraft = null
  dirty.value = false
  open.value = false
  notify(t('p.integration.sourceSaved'))
  return true
}
function discard() {
  dirty.value = false
  integrationState.sourceDraft = null
  open.value = false
}
function close(value: boolean) {
  if (busy.value) return
  if (!value && dirty.value) {
    integrationState.sourceDraft = clone({ ...form, secret: '' })
    error.value = t('p.integration.sourceDraftKept')
    return
  }
  open.value = value
}
useDraft(dirty, save, discard)
watch(
  form,
  () => {
    if (open.value && dirty.value) integrationState.sourceDraft = clone({ ...form, secret: '' })
  },
  { deep: true },
)
if (integrationState.sourceDraft) {
  Object.assign(form, clone(integrationState.sourceDraft))
  dirty.value = true
  open.value = true
}
function catalog(source: Source) {
  router.push({ name: 'data-catalog', query: { source: source.id, table: SAMPLE.table } })
}
</script>

<template>
  <div class="page integration-page">
    <PageHeader
      :title="t('p.integration.sourcesTitle')"
      :description="t('p.integration.sourcesDescription')"
      :eyebrow="t('p.integration.dataAccess')"
    >
      <Button v-if="isAdmin" @click="edit()"><Plus />{{ t('p.integration.addSource') }}</Button>
    </PageHeader>
    <div class="int-toolbar">
      <div class="int-action-row int-search">
        <Search :size="16" /><Input
          v-model="search"
          :aria-label="t('p.integration.searchSources')"
          :placeholder="t('p.integration.searchSources')"
        />
      </div>
      <label class="int-action-row"
        ><span class="int-muted">{{ t('p.integration.connectionStatus') }}</span
        ><select v-model="filter" class="int-select filter-select">
          <option value="ALL">{{ t('p.integration.allStatus') }}</option>
          <option value="CONNECTED">{{ t('p.integration.connected') }}</option>
          <option value="DISCONNECTED">{{ t('p.integration.disconnected') }}</option>
        </select></label
      >
    </div>
    <StateSurface :empty="filtered.length === 0">
      <div class="panel">
        <div class="table-wrap">
          <table class="int-table data-table">
            <thead>
              <tr>
                <th>{{ t('p.integration.sourceName') }}</th>
                <th>{{ t('p.integration.connectionType') }}</th>
                <th>{{ t('p.integration.database') }}</th>
                <th>{{ t('p.integration.connectionStatus') }}</th>
                <th>{{ t('p.integration.owner') }}</th>
                <th>{{ t('p.integration.actions') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="source in rows" :key="source.id">
                <td>
                  <div class="int-action-row">
                    <span class="icon-box"><Database :size="18" /></span>
                    <div>
                      <button class="link-button int-strong" @click="catalog(source)">
                        {{
                          demo.scenario === 'long' ? t('p.integration.erpLong') : sourceName(source)
                        }}
                      </button>
                      <div class="int-code muted">{{ source.id }}</div>
                    </div>
                  </div>
                </td>
                <td>{{ source.kind }}</td>
                <td class="int-code">
                  {{ source.database }}
                  <div class="int-muted">{{ source.host }}</div>
                </td>
                <td><StatusBadge :status="source.status" /></td>
                <td>{{ t('p.integration.departmentIT') }}</td>
                <td>
                  <div class="int-action-row">
                    <Button variant="ghost" size="sm" @click="catalog(source)"
                      ><FolderTree />{{ t('p.integration.openCatalog') }}</Button
                    ><Button
                      v-if="isAdmin"
                      variant="ghost"
                      size="icon-sm"
                      :aria-label="t('p.integration.editConnection')"
                      @click="edit(source)"
                      ><Settings2
                    /></Button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="int-footer">
          <span>{{ t('p.integration.recordsCount', { count: filtered.length }) }}</span>
          <div class="int-action-row">
            <Button variant="outline" size="sm" :disabled="page === 1" @click="page--">{{
              t('p.integration.previous')
            }}</Button
            ><span>{{ t('p.integration.pageNumber', { n: page }) }}</span
            ><Button
              variant="outline"
              size="sm"
              :disabled="page * 10 >= filtered.length"
              @click="page++"
              >{{ t('p.integration.next') }}</Button
            >
          </div>
        </div>
      </div>
      <p class="int-note">{{ t('p.integration.mockConnectionHint') }}</p>
    </StateSurface>
    <Modal
      :open="open"
      :title="t('p.integration.editConnection')"
      :description="t('p.integration.connectionDescription')"
      wide
      @update:open="close"
    >
      <form class="integration-page connection-form" @submit.prevent="save">
        <div class="section-title">{{ t('p.integration.basicSettings') }}</div>
        <div class="form-grid">
          <label class="field"
            ><span>{{ t('p.integration.sourceNameRequired') }}</span
            ><Input
              v-model="form.name"
              :disabled="busy || !isAdmin"
              @update:model-value="changed" /></label
          ><label class="field"
            ><span>{{ t('p.integration.connectionType') }}</span
            ><Input :model-value="form.kind" disabled
          /></label>
        </div>
        <div class="section-title">{{ t('p.integration.connectionSettings') }}</div>
        <div class="form-grid">
          <label class="field"
            ><span>{{ t('p.integration.hostRequired') }}</span
            ><Input
              v-model="form.host"
              :disabled="busy || !isAdmin"
              :aria-invalid="form.status === 'DISCONNECTED'"
              @update:model-value="changed" /></label
          ><label class="field"
            ><span>{{ t('p.integration.portRequired') }}</span
            ><Input
              v-model="form.port"
              :disabled="busy || !isAdmin"
              inputmode="numeric"
              @update:model-value="changed" /></label
          ><label class="field"
            ><span>{{ t('p.integration.databaseRequired') }}</span
            ><Input
              v-model="form.database"
              :disabled="busy || !isAdmin"
              @update:model-value="changed" /></label
          ><label class="field"
            ><span>{{ t('p.integration.usernameRequired') }}</span
            ><Input
              v-model="form.username"
              :disabled="busy || !isAdmin"
              @update:model-value="changed"
          /></label>
        </div>
        <label class="field"
          ><span class="row"><EyeOff :size="14" />{{ t('p.integration.secret') }}</span
          ><Input
            v-model="form.secret"
            type="password"
            autocomplete="off"
            :disabled="busy || !isAdmin"
            :placeholder="t('p.integration.secretPlaceholder')"
            @update:model-value="changed"
          /><small class="muted">{{ t('p.integration.secretHint') }}</small></label
        >
        <label class="row"
          ><Switch
            v-model="form.ssl"
            :disabled="busy || !isAdmin"
            @update:model-value="changed"
          /><span>{{ t('p.integration.ssl') }}</span></label
        >
        <div class="connection-test">
          <div class="row">
            <Button
              variant="outline"
              :disabled="busy || !isAdmin"
              type="button"
              @click="testConnection"
              ><LoaderCircle v-if="busy" class="spinning" /><FlaskConical v-else />{{
                t(busy ? 'p.integration.testing' : 'p.integration.testConnection')
              }}</Button
            ><StatusBadge :status="form.status" />
          </div>
          <label class="row muted"
            ><Switch v-model="testFailure" :disabled="busy" /><span>{{
              t('p.integration.simulateConnectionFailure')
            }}</span></label
          >
        </div>
        <p
          v-if="error"
          class="callout"
          :class="form.status === 'DISCONNECTED' ? 'danger' : 'warning'"
          role="alert"
        >
          {{ error }}
        </p>
        <p v-if="form.status === 'CONNECTED'" class="callout success" role="status">
          {{ t('p.integration.connectionPassed') }}
        </p>
      </form>
      <template #footer
        ><Button variant="ghost" :disabled="busy" @click="discard">{{
          t('p.integration.discardChanges')
        }}</Button
        ><Button :disabled="busy || !isAdmin" @click="save">{{
          t('p.integration.saveConnection')
        }}</Button></template
      >
    </Modal>
  </div>
</template>

<style scoped>
.filter-select {
  width: 150px;
}
.connection-form {
  display: flex;
  flex-direction: column;
  gap: 18px;
}
.connection-test {
  display: flex;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  padding: 14px 0;
  border-top: 1px solid var(--border-default);
}
</style>
