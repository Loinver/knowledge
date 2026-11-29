<script setup lang="ts">
import './integration.css'

import {
  ArrowRight,
  ClipboardList,
  GitBranch,
  LoaderCircle,
  Play,
  Plus,
  Search,
  X,
} from '@lucide/vue'
import { computed, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'

import { Button } from '@/components/ui/primitives/button'
import { Input } from '@/components/ui/primitives/input'

import Modal from '../../components/Modal.vue'
import PageHeader from '../../components/PageHeader.vue'
import StateSurface from '../../components/StateSurface.vue'
import StatusBadge from '../../components/StatusBadge.vue'
import { demo, notify, useDraft } from '../../state'
import {
  createTask,
  executeRun,
  integrationState,
  latestRevision,
  type Task,
  useSimulation,
} from './integrationState'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const search = ref('')
const page = ref(1)
const open = ref(false)
const error = ref('')
const dirty = ref(false)
const selectedId = computed(() => String(route.query.task ?? ''))
const selectedTask = computed(() =>
  integrationState.tasks.find((task) => task.id === selectedId.value),
)
const isAdmin = computed(() => demo.role === 'admin' && demo.scenario !== 'forbidden')
const { busy, simulate } = useSimulation()
const runningTask = ref('')
const form = reactive({
  name: '',
  namespace: 'https://example.org/enterprise/',
  policy: 'ISOLATE' as Task['policy'],
})
const taskName = (task: Task) =>
  task.name === 'employeeTask' ? t('p.integration.employeeTask') : task.name
const filtered = computed(() =>
  integrationState.tasks.filter((task) =>
    `${taskName(task)} ${task.id}`.toLowerCase().includes(search.value.toLowerCase()),
  ),
)
const rows = computed(() => filtered.value.slice((page.value - 1) * 10, page.value * 10))
watch(search, () => {
  page.value = 1
})
function openCreate() {
  if (!isAdmin.value) return
  form.name = t('p.integration.newTaskName')
  error.value = ''
  open.value = true
}
function changed() {
  dirty.value = true
  error.value = ''
}
function save(): boolean {
  const task = createTask(form.name, form.policy, form.namespace)
  if (!task) {
    error.value = t(
      demo.scenario === 'error' ? 'p.integration.saveFailed' : 'p.integration.taskInputInvalid',
    )
    return false
  }
  dirty.value = false
  open.value = false
  notify(t('p.integration.taskCreated', { version: task.revision.version }))
  select(task.id)
  return true
}
function discard() {
  dirty.value = false
  open.value = false
  error.value = ''
}
useDraft(dirty, save, discard)
function close(value: boolean) {
  if (!value && dirty.value) {
    error.value = t('p.integration.keepOrDiscardTask')
    return
  }
  open.value = value
}
function select(id: string) {
  router.replace({ query: { ...route.query, task: id || undefined } })
}
async function start(task: Task) {
  if (!isAdmin.value || busy.value) return
  runningTask.value = task.id
  error.value = ''
  await simulate(() => {
    if (!isAdmin.value) return
    const source = integrationState.sources.find((item) => item.id === task.sourceId)
    const run = executeRun(
      task,
      demo.scenario === 'error' || source?.status === 'DISCONNECTED' ? 'error' : 'partial',
    )
    if (run) {
      notify(
        t('p.integration.runCreated', { id: run.id }),
        run.status === 'FAILED' ? 'error' : 'success',
      )
      router.push({ name: 'extraction-runs', query: { task: task.id, run: run.id } })
    }
  })
  runningTask.value = ''
}
function viewRun(task: Task) {
  router.push({ name: 'extraction-runs', query: { task: task.id, run: task.lastRun || undefined } })
}
</script>

<template>
  <div class="page integration-page">
    <PageHeader
      :title="t('p.integration.tasksTitle')"
      :description="t('p.integration.tasksDescription')"
      :eyebrow="t('p.integration.mappingExtraction')"
      ><Button v-if="isAdmin" @click="openCreate"
        ><Plus />{{ t('p.integration.createTask') }}</Button
      ></PageHeader
    >
    <div class="int-toolbar">
      <div class="int-action-row int-search">
        <Search :size="16" /><Input
          v-model="search"
          :placeholder="t('p.integration.searchTasks')"
          :aria-label="t('p.integration.searchTasks')"
        />
      </div>
      <Button variant="outline" @click="router.push('/extraction')"
        ><GitBranch />{{ t('p.integration.openMapping') }}</Button
      >
    </div>
    <StateSurface :empty="filtered.length === 0"
      ><div :class="{ 'int-split': selectedTask }">
        <div class="panel">
          <div class="table-wrap">
            <table class="int-table">
              <thead>
                <tr>
                  <th>{{ t('p.integration.taskName') }}</th>
                  <th>{{ t('p.integration.mappingVersion') }}</th>
                  <th>{{ t('p.integration.taskStatus') }}</th>
                  <th>{{ t('p.integration.lastRun') }}</th>
                  <th>{{ t('p.integration.actions') }}</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="task in rows"
                  :key="task.id"
                  :class="{ 'int-selected': task.id === selectedId }"
                >
                  <td>
                    <button class="link-button int-strong int-break" @click="select(task.id)">
                      {{
                        demo.scenario === 'long' ? t('p.integration.taskLongName') : taskName(task)
                      }}
                    </button>
                    <div class="int-code muted">{{ task.id }}</div>
                  </td>
                  <td>
                    <span class="int-code">{{ 'v' + task.revision.version }}</span>
                    <div class="int-muted">
                      {{
                        t('p.integration.ontologyVersion', {
                          version: task.revision.ontologyVersion,
                        })
                      }}
                    </div>
                  </td>
                  <td>
                    <StatusBadge
                      :status="busy && runningTask === task.id ? 'RUNNING' : task.status"
                    />
                    <div v-if="busy && runningTask === task.id" class="int-progress task-progress">
                      <span :style="{ width: '45%' }" />
                    </div>
                  </td>
                  <td>
                    <button v-if="task.lastRun" class="link-button int-code" @click="viewRun(task)">
                      {{ task.lastRun }}</button
                    ><span v-else class="int-muted">{{ t('p.integration.notRunYet') }}</span>
                  </td>
                  <td>
                    <div class="int-action-row">
                      <Button
                        v-if="isAdmin"
                        variant="outline"
                        size="sm"
                        :disabled="busy"
                        @click="start(task)"
                        ><LoaderCircle
                          v-if="busy && runningTask === task.id"
                          class="spinning"
                        /><Play v-else />{{ t('p.integration.startRun') }}</Button
                      ><Button
                        variant="ghost"
                        size="icon-sm"
                        :aria-label="t('p.integration.viewTask')"
                        @click="select(task.id)"
                        ><ArrowRight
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
        <aside v-if="selectedTask" class="int-detail">
          <div class="int-detail-head">
            <div>
              <h2 class="int-title"><ClipboardList :size="17" />{{ taskName(selectedTask) }}</h2>
              <p class="int-code muted">{{ selectedTask.id }}</p>
            </div>
            <Button
              variant="ghost"
              size="icon-sm"
              :aria-label="t('p.integration.closeDetails')"
              @click="select('')"
              ><X
            /></Button>
          </div>
          <StatusBadge
            :status="busy && runningTask === selectedTask.id ? 'RUNNING' : selectedTask.status"
          />
          <dl class="int-detail-grid">
            <div>
              <dt>{{ t('p.integration.sourceTable') }}</dt>
              <dd class="int-code">{{ selectedTask.revision.table }}</dd>
            </div>
            <div>
              <dt>{{ t('p.integration.sourceId') }}</dt>
              <dd class="int-code">{{ selectedTask.sourceId }}</dd>
            </div>
            <div>
              <dt>{{ t('p.integration.mappingVersion') }}</dt>
              <dd class="int-code">{{ 'v' + selectedTask.revision.version }}</dd>
            </div>
            <div>
              <dt>{{ t('p.integration.ontologyVersionLabel') }}</dt>
              <dd class="int-code">{{ 'v' + selectedTask.revision.ontologyVersion }}</dd>
            </div>
            <div>
              <dt>{{ t('p.integration.failurePolicy') }}</dt>
              <dd>{{ t(`p.integration.policy.${selectedTask.policy}`) }}</dd>
            </div>
            <div>
              <dt>{{ t('p.integration.executionMode') }}</dt>
              <dd>{{ t('p.integration.manualMock') }}</dd>
            </div>
          </dl>
          <div class="int-note">
            <span class="int-muted">{{ t('p.integration.entityNamespace') }}</span>
            <p class="int-code">{{ selectedTask.namespace }}</p>
          </div>
          <p class="int-note">{{ t('p.integration.taskFreezeHint') }}</p>
          <div class="int-action-row">
            <Button v-if="isAdmin" :disabled="busy" @click="start(selectedTask)"
              ><Play />{{ t('p.integration.startRun') }}</Button
            ><Button variant="outline" @click="viewRun(selectedTask)"
              >{{ t('p.integration.viewRuns') }}<ArrowRight
            /></Button>
          </div>
        </aside>
      </div>
      <p v-if="selectedId && !selectedTask" class="callout warning">
        {{ t('p.integration.taskNotFound') }}
      </p>
      <p class="int-note">{{ t('p.integration.taskRunDistinction') }}</p></StateSurface
    >
    <Modal
      :open="open"
      :title="t('p.integration.createTask')"
      :description="t('p.integration.createTaskDescription')"
      @update:open="close"
      ><form class="integration-page task-form" @submit.prevent="save">
        <label class="field"
          ><span>{{ t('p.integration.taskNameRequired') }}</span
          ><Input v-model="form.name" :disabled="!isAdmin" @update:model-value="changed"
        /></label>
        <div class="int-note">
          {{
            t('p.integration.selectedFrozenMapping', {
              mapping: latestRevision.version,
              ontology: latestRevision.ontologyVersion,
            })
          }}
        </div>
        <label class="field"
          ><span>{{ t('p.integration.entityNamespaceRequired') }}</span
          ><Input
            v-model="form.namespace"
            :disabled="!isAdmin"
            @update:model-value="changed" /></label
        ><label class="field"
          ><span>{{ t('p.integration.failurePolicy') }}</span
          ><select v-model="form.policy" class="int-select" :disabled="!isAdmin" @change="changed">
            <option value="ISOLATE">{{ t('p.integration.policy.ISOLATE') }}</option>
            <option value="STRICT">{{ t('p.integration.policy.STRICT') }}</option>
          </select></label
        >
        <p class="int-muted">{{ t('p.integration.strictPolicyHint') }}</p>
        <p v-if="error" class="callout danger" role="alert">{{ error }}</p>
      </form>
      <template #footer
        ><Button variant="ghost" @click="discard">{{ t('p.integration.discardChanges') }}</Button
        ><Button :disabled="!isAdmin" @click="save">{{
          t('p.integration.createTask')
        }}</Button></template
      ></Modal
    >
  </div>
</template>

<style scoped>
.task-progress {
  margin-top: 10px;
}
.task-form {
  display: flex;
  flex-direction: column;
  gap: 18px;
}
.int-detail .int-note {
  margin: 16px 0;
}
.int-detail .int-title {
  line-height: 1.6;
}
</style>
