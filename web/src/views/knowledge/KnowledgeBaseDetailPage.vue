<script setup lang="ts">
import './knowledge.css'

import { useMediaQuery } from '@vueuse/core'
import { computed, h, nextTick, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, useRoute, useRouter } from 'vue-router'

import { knowledgeApi, type KnowledgeBase, type KnowledgeDocument } from '@/api/knowledge'
import PageHeader from '@/components/PageHeader.vue'
import type { DataTableColumns } from '@/components/ui'
import { ListPanel, RowActions, SearchPanel, SearchTable } from '@/components/ui'
import { UiAlert, UiButton, UiEmpty, UiPopconfirm, UiSelect, UiSpin, UiTag } from '@/components/ui'
import { useListPageSize } from '@/composables/useListPageSize'
import { usePageIdentity } from '@/layout/navigation/usePageIdentity'
import { useAuthStore } from '@/stores/auth'

import BaseEditor from './components/BaseEditor.vue'
import BatchUpload from './components/BatchUpload.vue'
import DocumentDrawer from './components/DocumentDrawer.vue'
import DocumentStatus from './components/DocumentStatus.vue'
import {
  activeTask,
  pageQuery,
  useKnowledgeAction,
  useKnowledgeActor,
  useKnowledgeRead,
} from './composables/useKnowledge'
import { useUploadQueue } from './composables/useUploadQueue'
import { documentReturnContext, searchDocuments } from './knowledgeNavigation'

const { t } = useI18n()
const route = useRoute()
const documentNarrow = useMediaQuery('(max-width: 1200px)')
const router = useRouter()
const auth = useAuthStore()
const actor = useKnowledgeActor()
const id = computed(() => Number(route.params.id))
const baseReturn = computed(() =>
  typeof route.query.baseReturn === 'string' &&
  /^\/knowledge-bases(?:\?|$)/.test(route.query.baseReturn)
    ? route.query.baseReturn
    : { name: 'knowledge-bases' },
)
const canWrite = computed(() => ['ADMIN', 'EDITOR'].includes(auth.user?.role ?? ''))
const { pageSize, pageSizes, resolvePageSize } = useListPageSize(
  'knowledge-documents',
  () => route.query.page_size,
)
watch(
  () => route.query.page_size,
  (value) => {
    pageSize.value = resolvePageSize(value)
  },
  { flush: 'sync' },
)
const filters = computed<ReturnType<typeof pageQuery>>((previous) => {
  const next = pageQuery(route.query, pageSize.value)
  return previous && JSON.stringify(previous) === JSON.stringify(next) ? previous : next
})
const q = ref('')
watch(
  () => route.query.q,
  (value) => {
    q.value = typeof value === 'string' ? value : ''
  },
  { immediate: true },
)
const readKey = computed(() => JSON.stringify([id.value, filters.value, actor.value]))
const { data, error, loading, paused, reload } = useKnowledgeRead(
  (signal) => {
    const current = id.value
    const params = filters.value
    const owner = actor.value
    const key = JSON.stringify([current, params, owner])
    return Promise.all([
      knowledgeApi.get(current, signal),
      knowledgeApi.documents(current, params, signal),
    ])
      .then(([base, documents]) => ({ key, base, documents }))
      .catch((cause: unknown) => {
        const failure = cause as { status?: number; params?: { reason?: string } } | null
        if (
          !signal.aborted &&
          actor.value === owner &&
          (failure?.status === 401 ||
            failure?.status === 403 ||
            failure?.params?.reason === 'knowledge_archived')
        ) {
          writableBase.value = null
        }
        throw cause
      })
  },
  (value) => value.base.processing_count > 0 || value.documents.items.some(activeTask),
)
const capabilities = useKnowledgeRead(knowledgeApi.capabilities)
const snapshot = shallowRef<NonNullable<typeof data.value> | null>(null)
watch(data, (value) => {
  if (!value || loading.value || error.value || value.key !== readKey.value) return
  snapshot.value = value
  const lastPage = Math.max(1, Math.ceil(value.documents.total / pageSize.value))
  if ((filters.value.page ?? 1) > lastPage)
    void router.replace({ query: { ...route.query, page: lastPage } })
})
const current = computed(() => {
  const value = data.value ?? snapshot.value
  return value?.key === readKey.value ? value : null
})
// A restored selection has no connected original trigger, so recover the row link.
let selectedDocument = typeof route.query.doc === 'string' ? route.query.doc : ''
watch(
  () => route.query.doc,
  async (value, previous) => {
    if (typeof value === 'string') selectedDocument = value
    if (!value && previous) {
      await nextTick()
      const link = Array.from(document.querySelectorAll<HTMLElement>('[data-document-link]')).find(
        (node) => node.dataset.documentLink === selectedDocument,
      )
      link?.focus()
    }
  },
)
function openSearch() {
  void router.push({
    name: 'knowledge-base-search',
    params: { id: id.value },
    query: {
      baseReturn: typeof baseReturn.value === 'string' ? baseReturn.value : undefined,
      documentReturn: documentReturnContext(id.value, route.query, pageSize.value),
      documents: searchDocuments(route.query.doc),
    },
  })
}
usePageIdentity(() => (data.value?.base.id === id.value ? data.value.base.name : ''))
const { busy, error: actionError, run } = useKnowledgeAction(() => `${id.value}:${actor.value}`)
const notice = ref('')
watch(id, () => {
  notice.value = ''
  showEdit.value = false
})
const showEdit = ref(false)
const editBase = ref<KnowledgeBase | null>(null)
const canEdit = computed(
  () =>
    canWrite.value &&
    data.value?.base.id === id.value &&
    !data.value.base.archived &&
    !error.value &&
    !loading.value,
)
// List reloads briefly clear data/loading. Keep an actor-owned base snapshot for
// uploads so accepting one file and reloading the list does not cancel the next.
const writableBase = shallowRef<{ owner: string; base: KnowledgeBase } | null>(null)
const uploadOwner = computed(() => JSON.stringify([id.value, actor.value]))
watch(
  uploadOwner,
  () => {
    writableBase.value = null
  },
  { flush: 'sync' },
)
watch(
  data,
  (value) => {
    if (value?.key === readKey.value && value.base.id === id.value && !error.value) {
      if (
        writableBase.value?.owner === uploadOwner.value &&
        value.base.revision < writableBase.value.base.revision
      )
        return
      writableBase.value = { owner: uploadOwner.value, base: value.base }
    }
  },
  { flush: 'sync' },
)
const uploadWritable = computed(
  () =>
    canWrite.value &&
    auth.user?.status === 'ACTIVE' &&
    writableBase.value?.owner === uploadOwner.value &&
    !writableBase.value.base.archived,
)
const uploadQueue = useUploadQueue({
  kbId: () => id.value,
  writable: () => uploadWritable.value,
  capabilities: () => capabilities.data.value,
  accepted: () => reload(),
  updated: () => reload(),
})
function upload(event?: Event) {
  if (event) uploadQueue.add(Array.from((event.target as HTMLInputElement).files ?? []))
  return uploadQueue.start()
}
function openUpload(document: KnowledgeDocument) {
  void router.push({ query: { ...route.query, doc: document.id, taskPage: undefined } })
}
function reloadUploads() {
  capabilities.reload()
  reload()
}
const statuses = computed(() =>
  ['active', 'archived', 'all'].map((value) => ({ value, label: t(`kb.filter.${value}`) })),
)
const sorts = computed(() => [
  { value: '-updated_at', label: t('kb.updatedFirst') },
  { value: 'name', label: t('kb.nameSort') },
])
let changingPageSize = false
function filter(key: string, value: unknown) {
  if (key === 'page' && changingPageSize) return
  const next = typeof value === 'string' || typeof value === 'number' ? value : ''
  void router.push({
    query: { ...route.query, [key]: next, ...(key === 'page' ? {} : { page: 1 }) },
  })
}
async function changePageSize(value: number) {
  if (changingPageSize) return
  changingPageSize = true
  try {
    await router.push({ query: { ...route.query, page_size: resolvePageSize(value), page: 1 } })
  } finally {
    changingPageSize = false
  }
}
function resetFilters() {
  q.value = ''
  void router.push({
    query: { ...route.query, q: undefined, status: undefined, sort: undefined, page: undefined },
  })
}
function openEdit() {
  editBase.value = data.value?.base ?? null
  showEdit.value = true
}
async function archive() {
  const base = data.value?.base
  if (
    !base ||
    base.id !== id.value ||
    !canWrite.value ||
    error.value ||
    loading.value ||
    busy.value
  )
    return
  const result = await run((signal) =>
    knowledgeApi[base.archived ? 'restore' : 'archive'](base.id, base.revision, signal),
  )
  if (result) {
    writableBase.value = { owner: uploadOwner.value, base: result }
    notice.value = t(result.archived ? 'kb.archiveDone' : 'kb.restoreDone')
    reload()
  }
}
const columns = computed<DataTableColumns<KnowledgeDocument>>(() => [
  {
    key: 'name',
    title: t('kb.filename'),
    minWidth: 230,
    render: (doc) =>
      h('div', { class: 'kb-name' }, [
        h(
          RouterLink,
          {
            title: doc.name,
            'data-document-link': doc.id,
            to: { query: { ...route.query, doc: doc.id, taskPage: undefined } },
          },
          () => doc.name,
        ),
        doc.archived ? h(UiTag, { size: 'small' }, () => t('kb.archived')) : null,
      ]),
  },
  {
    key: 'status',
    title: t('kb.indexAndTask'),
    minWidth: 260,
    render: (doc) => h(DocumentStatus, { document: doc }),
  },
  {
    key: 'size_bytes',
    title: t('kb.size'),
    width: 100,
    render: (doc) => t('kb.byteSize', { n: doc.size_bytes }),
  },
  {
    key: 'actions',
    title: t('kb.actions'),
    width: 130,
    fixed: 'right',
    render: (doc) =>
      h(RowActions<KnowledgeDocument>, { row: doc }, () =>
        h(
          UiButton,
          {
            size: 'small',
            quaternary: true,
            onClick: () =>
              router.push({ query: { ...route.query, doc: doc.id, taskPage: undefined } }),
          },
          () => t('kb.viewTasks'),
        ),
      ),
  },
])
</script>

<template>
  <section class="kb-page kb-detail-page">
    <PageHeader
      :title="current?.base.name ?? t('kb.detail')"
      :description="current?.base.description"
      :identity="current ? `${current.base.id} · r${current.base.revision}` : undefined"
    >
      <template #context
        ><div class="kb-meta">
          <span>{{ t('kb.globalAccess') }}</span
          ><span v-if="current"
            >{{ t('kb.indexRevision') }} · {{ current.base.index_revision }}</span
          ><UiTag v-if="current?.base.archived" size="small">{{ t('kb.archived') }}</UiTag>
        </div></template
      >
      <template #actions>
        <RouterLink :to="baseReturn">{{ t('kb.backToBases') }}</RouterLink>
        <UiButton :disabled="!canEdit || busy" @click="openEdit">{{ t('common.edit') }}</UiButton>
        <UiPopconfirm @positive-click="archive"
          ><template #trigger
            ><UiButton :loading="busy" :disabled="!canWrite || !current || !!error || loading">{{
              t(current?.base.archived ? 'kb.restore' : 'kb.archive')
            }}</UiButton></template
          >{{ t(current?.base.archived ? 'kb.restoreConfirm' : 'kb.archiveConfirm') }}</UiPopconfirm
        >
        <UiButton type="primary" @click="openSearch">{{ t('kb.search') }}</UiButton>
      </template>
    </PageHeader>
    <UiAlert v-if="!canWrite" type="info">{{ t('ui.readonly') }}</UiAlert>
    <UiAlert v-if="current?.base.archived" type="warning">{{ t('kb.archivedNotice') }}</UiAlert>
    <UiAlert v-if="error" type="error" role="alert"
      >{{ error }} <UiButton @click="reload">{{ t('kb.retry') }}</UiButton></UiAlert
    >
    <UiAlert v-if="actionError" type="error" role="alert"
      >{{ actionError }} <UiButton @click="reload">{{ t('kb.refresh') }}</UiButton></UiAlert
    >
    <UiAlert v-if="notice" type="success" role="status">{{ notice }}</UiAlert>
    <UiAlert v-if="paused" type="warning"
      >{{ t('kb.pollPaused') }} <UiButton @click="reload">{{ t('kb.refresh') }}</UiButton></UiAlert
    >
    <UiSpin :show="loading">
      <p v-if="loading" role="status">{{ t('kb.loading') }}</p>
      <div class="kb-stack">
        <section v-if="current" class="kb-panel kb-metrics" :aria-label="t('kb.coverage')">
          <div class="kb-metric">
            <span>{{ t('kb.documents') }}</span
            ><strong>{{ current.base.document_count }}</strong>
          </div>
          <div class="kb-metric">
            <span>{{ t('kb.searchable') }}</span
            ><strong>{{ current.base.searchable_count }}</strong>
          </div>
          <div class="kb-metric">
            <span>{{ t('kb.processing') }}</span
            ><strong>{{ current.base.processing_count }}</strong>
          </div>
          <div class="kb-metric">
            <span>{{ t('kb.failedPartial') }}</span
            ><strong>{{ current.base.failed_count }} / {{ current.base.partial_count }}</strong>
          </div>
        </section>
        <div class="kb-detail-workspace" :class="{ 'has-document': !!route.query.doc }">
          <ListPanel class="kb-document-ledger">
            <template #header>
              <header class="kb-panel-heading">
                <h2>{{ t('kb.documents') }}</h2>
                <span class="kb-muted">{{ t('kb.indexAndTask') }}</span>
              </header>
            </template>
            <template #search>
              <SearchPanel
                v-model:query="q"
                :placeholder="t('kb.documentFilter')"
                :label="t('kb.documentFilter')"
                :loading="loading"
                @submit="filter('q', $event)"
                @clear="filter('q', '')"
                @reset="resetFilters"
              >
                <template #filters>
                  <UiSelect
                    class="w-full sm:w-36"
                    :value="filters.status"
                    :options="statuses"
                    :aria-label="t('kb.status')"
                    @update:value="filter('status', $event)"
                  />
                  <UiSelect
                    class="w-full sm:w-40"
                    :value="filters.sort"
                    :options="sorts"
                    :aria-label="t('kb.sort')"
                    @update:value="filter('sort', $event)"
                  />
                </template>
              </SearchPanel>
            </template>
            <SearchTable
              :rows="current?.documents.items ?? []"
              :columns="columns"
              :total="current?.documents.total ?? 0"
              :page="filters.page"
              :page-size="pageSize"
              :pagination="{ showSizePicker: true, pageSizes }"
              :row-key="(doc: KnowledgeDocument) => doc.id"
              mode="remote"
              :searchable="false"
              :initialized="!!current"
              :loading="loading"
              :error="error"
              :scroll-x="720"
              @update:page="filter('page', $event)"
              @update:page-size="changePageSize"
              @retry="reload"
            >
              <template #empty
                ><UiEmpty
                  :description="
                    t(filters.q || filters.status !== 'active' ? 'kb.noMatch' : 'kb.emptyDocuments')
                  "
              /></template>
            </SearchTable>
          </ListPanel>
          <aside class="kb-stack kb-upload-inspector" :aria-label="t('kb.detail')">
            <DocumentDrawer
              v-if="route.query.doc"
              :kb-id="id"
              :document-page-size="pageSize"
              :base-archived="writableBase?.base.archived ?? true"
              :inline="!documentNarrow"
              @changed="reload"
            />
            <BatchUpload
              :queue="uploadQueue"
              :capabilities="capabilities.data.value"
              :capability-error="capabilities.error.value"
              :base-archived="writableBase?.base.archived ?? true"
              @start="upload()"
              @open="openUpload"
              @reload="reloadUploads"
            />
          </aside>
        </div>
      </div>
    </UiSpin>
    <BaseEditor v-model:show="showEdit" :base="editBase" @saved="reload" />
  </section>
</template>

<style scoped>
.kb-upload-inspector {
  min-width: 0;
}
</style>
