<script setup lang="ts">
import {
  computed,
  h,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  shallowRef,
  useId,
  watch,
} from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'

import { knowledgeApi, type KnowledgeTask } from '@/api/knowledge'
import type { DataTableColumns } from '@/components/ui'
import { SearchTable, TableToolbar } from '@/components/ui'
import {
  UiAlert,
  UiButton,
  UiDrawer,
  UiDrawerContent,
  UiEmpty,
  UiPopconfirm,
  UiSpin,
  UiTag,
} from '@/components/ui'
import { useListPageSize } from '@/composables/useListPageSize'
import { useAuthStore } from '@/stores/auth'

import {
  activeTask,
  positivePage,
  useKnowledgeAction,
  useKnowledgeActor,
  useKnowledgeMessage,
  useKnowledgeRead,
} from '../composables/useKnowledge'
import DocumentContent from './DocumentContent.vue'
import DocumentStatus from './DocumentStatus.vue'
import { useDocumentContent } from './useDocumentContent'

const props = defineProps<{
  kbId: number
  baseArchived: boolean
  inline?: boolean
  documentPageSize?: number
}>()
let origin: HTMLElement | null = null
const downloads = new Map<string, ReturnType<typeof setTimeout>>()
function clearDownloads() {
  for (const [url, timer] of downloads) {
    clearTimeout(timer)
    URL.revokeObjectURL(url)
  }
  downloads.clear()
}
onMounted(() => {
  if (typeof document !== 'undefined')
    origin = document.activeElement instanceof HTMLElement ? document.activeElement : null
})
onBeforeUnmount(() => {
  clearDownloads()
  void nextTick(() => origin?.isConnected && origin.focus())
})
const emit = defineEmits<{ changed: [] }>()
const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const actor = useKnowledgeActor()
// A token refresh stays in the same session; a new user/session owns fresh read data.
const readActor = computed(() => {
  const [session] = JSON.parse(actor.value) as unknown[]
  return JSON.stringify([session, auth.user?.id])
})
const docId = computed(() => (typeof route.query.doc === 'string' ? route.query.doc : ''))
const tab = ref<'content' | 'tasks' | 'info'>('content')
const tabs = ['content', 'tasks', 'info'] as const
const tabId = useId()
const tabButtons = ref<HTMLElement[]>([])
watch(
  () => [props.kbId, docId.value],
  () => {
    tab.value = 'content'
  },
)
function tabKey(event: KeyboardEvent) {
  const index = tabs.indexOf(tab.value)
  const next =
    event.key === 'ArrowRight'
      ? (index + 1) % tabs.length
      : event.key === 'ArrowLeft'
        ? (index + tabs.length - 1) % tabs.length
        : event.key === 'Home'
          ? 0
          : event.key === 'End'
            ? tabs.length - 1
            : -1
  if (next < 0) return
  event.preventDefault()
  tab.value = tabs[next]
  void nextTick(() => tabButtons.value[next]?.focus())
}
const taskPage = computed(() => positivePage(route.query.taskPage))
const { pageSize, pageSizes, resolvePageSize } = useListPageSize(
  'knowledge-document-tasks',
  () => route.query.taskPageSize,
  { defaultSize: 10, useDefaultPreference: false },
)
watch(
  () => route.query.taskPageSize,
  (value) => {
    pageSize.value = resolvePageSize(value)
  },
  { flush: 'sync' },
)
const readKey = computed(() =>
  JSON.stringify([props.kbId, docId.value, taskPage.value, pageSize.value, readActor.value]),
)
const { data, error, loading, paused, reload } = useKnowledgeRead(
  (signal) => {
    const id = props.kbId
    const doc = docId.value
    const page = taskPage.value
    const size = pageSize.value
    const key = JSON.stringify([id, doc, page, size, readActor.value])
    return doc
      ? Promise.all([
          knowledgeApi.document(id, doc, signal),
          knowledgeApi.tasks(id, doc, page, signal, size),
        ]).then(([document, tasks]) => ({ key, document, tasks }))
      : Promise.resolve(null)
  },
  (value) => activeTask(value.document),
)
const {
  busy,
  error: actionError,
  run,
} = useKnowledgeAction(() =>
  JSON.stringify([props.kbId, docId.value, actor.value, props.baseArchived]),
)
const snapshot = shallowRef<NonNullable<typeof data.value> | null>(null)
const documentKey = computed(() => JSON.stringify([props.kbId, docId.value, readActor.value]))
watch(documentKey, clearDownloads, { flush: 'sync' })
const documentSnapshot = shallowRef<{
  key: string
  document: NonNullable<typeof data.value>['document']
} | null>(null)
watch(data, (value) => {
  if (!value || loading.value || error.value || value.key !== readKey.value) return
  snapshot.value = value
  documentSnapshot.value = { key: documentKey.value, document: value.document }
  const lastPage = Math.max(1, Math.ceil(value.tasks.total / pageSize.value))
  if (taskPage.value > lastPage)
    void router.replace({ query: { ...route.query, taskPage: lastPage } })
})
const current = computed(() => {
  const value = data.value ?? snapshot.value
  return value?.key === readKey.value ? value : null
})
// Task pagination must not unmount the pinned content inspector for the same document.
const displayed = computed(() => {
  const doc = documentSnapshot.value
  if (doc?.key !== documentKey.value) return null
  return { document: doc.document, tasks: current.value?.tasks ?? { items: [], total: 0 } }
})
// The responsive shell may remount; the pinned reading session belongs here.
const contentState = useDocumentContent(
  () => props.kbId,
  () => displayed.value?.document ?? null,
)
const { reason, message } = useKnowledgeMessage()
const canWrite = computed(
  () =>
    ['ADMIN', 'EDITOR'].includes(auth.user?.role ?? '') &&
    !props.baseArchived &&
    !!current.value &&
    !error.value &&
    !loading.value,
)
function close() {
  void router.push({
    query: { ...route.query, doc: undefined, taskPage: undefined, taskPageSize: undefined },
  })
}
let changingPageSize = false
function changePage(value: number) {
  if (changingPageSize) return
  void router.push({ query: { ...route.query, taskPage: value } })
}
async function changePageSize(value: number) {
  if (changingPageSize) return
  changingPageSize = true
  try {
    await router.push({
      query: { ...route.query, taskPageSize: resolvePageSize(value), taskPage: 1 },
    })
  } finally {
    changingPageSize = false
  }
}
async function act(action: 'archive' | 'restore' | 'reprocess') {
  const doc = current.value?.document
  if (
    !doc ||
    busy.value ||
    !canWrite.value ||
    (action === 'reprocess' && (doc.archived || activeTask(doc)))
  )
    return
  const result = await run((signal) =>
    knowledgeApi.documentAction(props.kbId, doc.id, action, doc.revision, signal),
  )
  if (result) {
    reload()
    emit('changed')
  }
}
async function download() {
  const doc = current.value?.document
  if (!doc || busy.value || loading.value || error.value) return
  const blob = await run((signal) => knowledgeApi.original(props.kbId, doc.id, signal))
  if (!blob) return
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = doc.name
  a.click()
  downloads.set(
    url,
    setTimeout(() => {
      URL.revokeObjectURL(url)
      downloads.delete(url)
    }, 1000),
  )
}
const date = (value?: string) =>
  value && !Number.isNaN(Date.parse(value))
    ? new Intl.DateTimeFormat(locale.value, { dateStyle: 'medium', timeStyle: 'short' }).format(
        new Date(value),
      )
    : '—'
const columns = computed<DataTableColumns<KnowledgeTask>>(() => [
  { key: 'generation', title: t('kb.generation', { n: '' }), width: 90 },
  {
    key: 'status',
    title: t('kb.status'),
    minWidth: 110,
    render: (task) => t(`kb.taskStatus.${task.status}`),
  },
  {
    key: 'phase',
    title: t('kb.indexAndTask'),
    minWidth: 160,
    render: (task) =>
      h('div', { class: 'kb-stack' }, [
        h('span', t(`kb.phase.${task.phase}`)),
        h('span', t('kb.taskProgress', { done: task.processed_chunks, total: task.total_chunks })),
        task.error_code || task.error_reason
          ? h(UiAlert, { type: 'warning' }, () =>
              task.error_code
                ? message({ code: task.error_code, params: { reason: task.error_reason } })
                : reason(task.error_reason),
            )
          : null,
      ]),
  },
  {
    key: 'created_at',
    title: t('kb.updatedAt'),
    width: 150,
    render: (task) => date(task.created_at),
  },
])
</script>

<template>
  <component
    :is="inline ? 'aside' : UiDrawer"
    :show="!!docId"
    :width="'min(860px, 100vw)'"
    :class="{ 'kb-document-inspector': inline }"
    :aria-label="t('kb.documentDetail')"
    @update:show="!$event && close()"
    @keydown.esc="inline && close()"
  >
    <UiDrawerContent
      :title="displayed?.document.name ?? t('kb.documentDetail')"
      :closable="!inline"
    >
      <template v-if="inline" #header>
        <span>{{ displayed?.document.name ?? t('kb.documentDetail') }}</span>
        <UiButton size="small" quaternary @click="close">{{ t('common.close') }}</UiButton>
      </template>
      <div class="kb-stack kb-inspector-content">
        <UiAlert v-if="error" type="error" role="alert"
          >{{ error }} <UiButton @click="reload">{{ t('kb.retry') }}</UiButton></UiAlert
        >
        <UiAlert v-if="actionError" type="error" role="alert"
          >{{ actionError }} <UiButton @click="reload">{{ t('kb.refresh') }}</UiButton></UiAlert
        >
        <UiAlert v-if="paused" type="warning"
          >{{ t('kb.pollPaused') }}
          <UiButton @click="reload">{{ t('kb.refresh') }}</UiButton></UiAlert
        >
        <UiSpin :show="loading">
          <p v-if="loading" role="status">{{ t('kb.loading') }}</p>
          <div v-if="displayed" class="kb-stack">
            <UiAlert v-if="!canWrite" type="info">{{ t('ui.readonly') }}</UiAlert>
            <UiTag v-if="displayed.document.archived" type="warning">{{ t('kb.archived') }}</UiTag>
            <DocumentStatus :document="displayed.document" />
            <p class="kb-muted">{{ t('kb.indexTaskExplanation') }}</p>
            <div class="kb-actions">
              <UiButton :loading="busy" @click="download">{{ t('kb.original') }}</UiButton>
              <UiButton
                :disabled="
                  !canWrite || busy || displayed.document.archived || activeTask(displayed.document)
                "
                @click="act('reprocess')"
                >{{ t('kb.reprocess') }}</UiButton
              >
              <UiPopconfirm
                @positive-click="act(displayed.document.archived ? 'restore' : 'archive')"
                ><template #trigger
                  ><UiButton :disabled="!canWrite || busy">{{
                    t(displayed.document.archived ? 'kb.restore' : 'kb.archive')
                  }}</UiButton></template
                >{{
                  t(displayed.document.archived ? 'kb.restoreConfirm' : 'kb.documentArchiveConfirm')
                }}</UiPopconfirm
              >
            </div>
            <div
              role="tablist"
              class="ui-tabs-list document-tabs"
              :aria-label="t('kb.documentDetail')"
              @keydown="tabKey"
            >
              <button
                v-for="name in tabs"
                :id="`${tabId}-${name}-tab`"
                :key="name"
                ref="tabButtons"
                type="button"
                role="tab"
                class="ui-tab"
                :data-state="tab === name ? 'active' : 'inactive'"
                :aria-selected="tab === name"
                :aria-controls="`${tabId}-${name}-panel`"
                :tabindex="tab === name ? 0 : -1"
                @click="tab = name"
              >
                {{ t(`kb.content.tab.${name}`) }}
              </button>
            </div>
            <section
              v-show="tab === 'content'"
              :id="`${tabId}-content-panel`"
              role="tabpanel"
              :aria-labelledby="`${tabId}-content-tab`"
              tabindex="0"
            >
              <DocumentContent
                :key="`${kbId}:${docId}:${readActor}`"
                :kb-id="kbId"
                :document="displayed.document"
                :state="contentState"
                :document-page-size="documentPageSize"
                @refresh="reload"
              />
            </section>
            <section
              v-show="tab === 'info'"
              :id="`${tabId}-info-panel`"
              role="tabpanel"
              :aria-labelledby="`${tabId}-info-tab`"
              tabindex="0"
              class="kb-stack"
            >
              <dl class="document-info">
                <dt>{{ t('kb.content.name') }}</dt>
                <dd>{{ displayed.document.name }}</dd>
                <dt>{{ t('kb.content.mediaType') }}</dt>
                <dd>{{ displayed.document.media_type }}</dd>
                <dt>{{ t('kb.content.size') }}</dt>
                <dd>
                  {{
                    t('kb.content.bytes', {
                      n: new Intl.NumberFormat(locale).format(displayed.document.size_bytes),
                    })
                  }}
                </dd>
                <dt>{{ t('kb.content.updated') }}</dt>
                <dd>{{ date(displayed.document.updated_at) }}</dd>
              </dl>
              <div v-if="displayed.document.active_index" class="kb-panel kb-stack">
                <strong>{{ t('kb.activeIndex') }}</strong>
                <span>{{
                  t('kb.chunks', { n: displayed.document.active_index.chunk_count })
                }}</span>
                <span
                  >{{ displayed.document.active_index.parser_version }} ·
                  {{ displayed.document.active_index.chunker_version }}</span
                >
                <span
                  >{{ t('kb.parseStatus') }} ·
                  {{ t(`kb.taskStatus.${displayed.document.active_index.parse_status}`) }}</span
                >
                <span v-if="displayed.document.active_index.embedding_model"
                  >{{ displayed.document.active_index.embedding_model }} ·
                  {{ displayed.document.active_index.embedding_version }}</span
                >
                <UiAlert v-if="displayed.document.active_index.error_reason" type="warning">{{
                  reason(displayed.document.active_index.error_reason)
                }}</UiAlert>
                <UiAlert
                  v-for="(warning, index) in displayed.document.active_index.warnings"
                  :key="index"
                  type="warning"
                  >{{ reason(String(warning.reason ?? '')) }}</UiAlert
                >
              </div>
            </section>
            <section
              v-show="tab === 'tasks'"
              :id="`${tabId}-tasks-panel`"
              role="tabpanel"
              :aria-labelledby="`${tabId}-tasks-tab`"
              tabindex="0"
            >
              <SearchTable
                :rows="displayed.tasks.items"
                :columns="columns"
                :total="displayed.tasks.total"
                :page="taskPage"
                :page-size="pageSize"
                :pagination="{ showSizePicker: true, pageSizes }"
                :row-key="(task: KnowledgeTask) => task.id"
                mode="remote"
                :searchable="false"
                :initialized="!!current"
                :loading="loading"
                :error="error"
                :scroll-x="510"
                @retry="reload"
                @update:page="changePage"
                @update:page-size="changePageSize"
              >
                <template #toolbar="{ total }"
                  ><TableToolbar :label="t('kb.tasks')" :total="total" :loading="loading"
                /></template>
                <template #empty><UiEmpty :description="t('kb.emptyTasks')" /></template>
              </SearchTable>
            </section>
          </div>
        </UiSpin>
      </div>
    </UiDrawerContent>
  </component>
</template>

<style scoped>
.kb-document-inspector {
  min-width: 0;
  max-height: calc(100vh - 140px);
  overflow: auto;
  border: 1px solid var(--border-default);
  border-radius: var(--radius-panel);
  background: var(--surface-panel);
  overscroll-behavior: contain;
}
.document-tabs {
  flex-wrap: wrap;
}
.document-info {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: var(--space-2) var(--space-3);
  margin: 0;
}
.document-info dt {
  color: var(--foreground-muted);
}
.document-info dd {
  margin: 0;
  overflow-wrap: anywhere;
}
[role='tabpanel']:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}
.kb-document-inspector :deep(.ui-overlay-title) {
  display: flex;
  align-items: start;
  justify-content: space-between;
  width: 100%;
  gap: 12px;
  font-size: 17px;
}
.kb-document-inspector :deep(.ui-overlay-title span) {
  overflow-wrap: anywhere;
  min-width: 0;
}
</style>
