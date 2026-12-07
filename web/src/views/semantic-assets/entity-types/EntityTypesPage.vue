<script setup lang="ts">
import { computed, h, onActivated, onMounted, onUnmounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'

import type { DomainBrief } from '@/api/domains'
import { domainsApi } from '@/api/domains'
import type { EntityTypeBrief, EntityTypeStats, ResourceStatus } from '@/api/entity-types'
import { entityTypesApi } from '@/api/entity-types'
import type { Namespace } from '@/api/namespaces'
import { namespacesApi } from '@/api/namespaces'
import PageHeader from '@/components/PageHeader.vue'
import type { DataTableColumns, FormInst, FormRules } from '@/components/ui'
import {
  FormActions,
  FormContainer,
  FormField,
  FormSection,
  ListPanel,
  RowActions,
  TableToolbar,
  UiAlert,
  UiButton,
  UiDrawer,
  UiDrawerContent,
  UiEmpty,
  UiInput,
  UiPagination,
  UiPopconfirm,
  UiSelect,
  UiSpin,
  ViewSwitcher,
} from '@/components/ui'
import { SearchPanel, SearchTable } from '@/components/ui'
import { usePageActive } from '@/composables/pageLifetime'
import { useApiError } from '@/composables/useApiError'
import { useDraftGuard } from '@/composables/useDraftGuard'
import { useListPageSize } from '@/composables/useListPageSize'
import { useOwnedMutation } from '@/composables/useOwnedMutation'
import { usePageBusy } from '@/composables/usePageBusy'
import { useAuthStore } from '@/stores/auth'

import AssetDomainFilter from '../components/AssetDomainFilter.vue'
import AssetInspectionContent from '../components/AssetInspectionContent.vue'
import AssetInspector from '../components/AssetInspector.vue'
import AssetStatusFilter from '../components/AssetStatusFilter.vue'
import NamespaceCreateModal from '../components/NamespaceCreateModal.vue'

const { t, locale } = useI18n()
const { toMessage } = useApiError()
const router = useRouter()
const route = useRoute()
const pageActive = usePageActive()
const auth = useAuthStore()
const canWrite = computed(() => auth.user?.role === 'ADMIN' || auth.user?.role === 'EDITOR')

const loading = ref(false)
const items = ref<EntityTypeBrief[]>([])
const total = ref<number | undefined>()
const { pageSize, pageSizes, resolvePageSize } = useListPageSize(
  'entity-types',
  () => route.query.page_size,
)
const loadError = ref('')
const searchQuery = ref(typeof route.query.q === 'string' ? route.query.q : '')
const appliedQuery = ref(searchQuery.value)
const showCreate = ref(false)
const namespaces = ref<Namespace[]>([])
const namespacesLoading = ref(true)
const namespacesLoaded = ref(false)
const namespacesError = ref('')
let namespacesController: AbortController | undefined
const domains = ref<DomainBrief[]>([])
const domainsError = ref('')
const domainsLoading = ref(false)
const stats = ref<EntityTypeStats | null>(null)
const removingId = ref<number | null>(null)
const removeError = ref('')
const notice = ref('')

/** 空串表示「全部」。统计条本身即筛选入口，不额外占一行控件。 */
const statusFilter = ref<ResourceStatus | ''>(
  ['DRAFT', 'PUBLISHED', 'ARCHIVED'].includes(String(route.query.status))
    ? (route.query.status as ResourceStatus)
    : '',
)
/** 第四张卡：只看最近一次资产层校验里判为违反的类型。 */
const violationOnly = ref(route.query.violation === '1')
const domainFilter = ref<number | null>(Number(route.query.domain) || null)
const view = ref<'table' | 'card'>(route.query.view === 'card' ? 'card' : 'table')
function queryPage(value: unknown): number {
  const parsed = Number(value)
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : 1
}
const page = ref(queryPage(route.query.page))
const selected = computed(() => items.value.find((item) => item.id === Number(route.query.preview)))
const showPreview = computed({
  get: () => Boolean(selected.value),
  set: (open: boolean) => {
    if (!open && pageActive.value)
      void router.replace({ query: { ...route.query, preview: undefined } })
  },
})
let listController: AbortController | undefined
let listGeneration = 0
const pageController = new AbortController()
let applyingRoute = false
let enteringDetail = false
let statsRequest = 0
let domainsRequest = 0
const listParams = computed(() => ({
  q: appliedQuery.value,
  page: page.value,
  page_size: pageSize.value,
  domain_id: domainFilter.value ?? undefined,
  status: statusFilter.value || undefined,
  violation_only: violationOnly.value,
}))
const listKey = computed(() => JSON.stringify(listParams.value))
onUnmounted(() => {
  pageController.abort()
  listController?.abort()
  namespacesController?.abort()
})
watch(
  [appliedQuery, statusFilter, violationOnly, domainFilter, pageSize],
  () => {
    if (!applyingRoute) page.value = 1
  },
  { flush: 'sync' },
)
watch(
  listKey,
  () => {
    listGeneration++
    listController?.abort()
    total.value = undefined
    items.value = []
    removeError.value = ''
  },
  { flush: 'sync' },
)
// Vue batches changes from one interaction, including its page reset, into one read.
watch(listKey, () => void loadList())
const listQuery = computed(() => ({
  ...route.query,
  q: appliedQuery.value || undefined,
  status: statusFilter.value || undefined,
  violation: violationOnly.value ? '1' : undefined,
  domain: domainFilter.value || undefined,
  view: view.value === 'card' ? 'card' : undefined,
  page: page.value > 1 ? page.value : undefined,
  page_size: pageSize.value,
}))
function syncListQuery(toOwnRoute = false) {
  if (!pageActive.value || enteringDetail) return
  const query = listQuery.value
  if (
    Object.entries(query).some(
      ([key, value]) => String(route.query[key] ?? '') !== String(value ?? ''),
    )
  )
    void router.replace(toOwnRoute ? { name: 'entity-types', query } : { query })
}
watch([appliedQuery, statusFilter, violationOnly, domainFilter, view, page, pageSize], () =>
  syncListQuery(),
)
watch(
  () => route.query,
  (query) => {
    applyingRoute = true
    try {
      const nextQuery = typeof query.q === 'string' ? query.q : ''
      if (nextQuery !== appliedQuery.value) {
        appliedQuery.value = nextQuery
        searchQuery.value = nextQuery
      }
      statusFilter.value = ['DRAFT', 'PUBLISHED', 'ARCHIVED'].includes(String(query.status))
        ? (query.status as ResourceStatus)
        : ''
      violationOnly.value = query.violation === '1'
      domainFilter.value = Number(query.domain) || null
      view.value = query.view === 'card' ? 'card' : 'table'
      pageSize.value = resolvePageSize(query.page_size)
      page.value = queryPage(query.page)
    } finally {
      applyingRoute = false
    }
  },
  { flush: 'sync' },
)
function preview(id: number) {
  if (!pageActive.value) return
  void router.replace({ query: { ...route.query, preview: id } })
}
function clearFilters() {
  const previous = listKey.value
  searchQuery.value = ''
  appliedQuery.value = ''
  statusFilter.value = ''
  violationOnly.value = false
  domainFilter.value = null
  page.value = 1
  if (listKey.value === previous) void loadList()
}

/** 统计条点击即筛选：三个状态卡与「校验违反」互斥，统一在这里收口。 */
function selectAllStatuses() {
  statusFilter.value = ''
  violationOnly.value = false
}

function selectStatus(status: ResourceStatus) {
  violationOnly.value = false
  statusFilter.value = statusFilter.value === status ? '' : status
}

function toggleViolationOnly() {
  statusFilter.value = ''
  violationOnly.value = !violationOnly.value
}

const statusOptions = computed(() => [
  { value: '', label: t('entityType.total'), count: stats.value?.total },
  { value: 'PUBLISHED', label: t('resourceStatus.PUBLISHED'), count: stats.value?.published },
  { value: 'DRAFT', label: t('entityType.draftUnpublished'), count: stats.value?.draft },
  {
    value: 'VIOLATION',
    label: t('entityType.violation'),
    count: stats.value?.violation,
    tone: 'danger' as const,
  },
])
function selectFilter(value: string) {
  if (value === 'VIOLATION') toggleViolationOnly()
  else if (value === 'DRAFT' || value === 'PUBLISHED') selectStatus(value)
  else selectAllStatuses()
}
const viewOptions = computed(() => [
  { value: 'table' as const, label: t('common.viewTable') },
  { value: 'card' as const, label: t('common.viewCard') },
])

/** 状态色取自设计令牌，与校验四态同一套语义（已发布=pass / 草稿=notrun / 归档=na）。 */
const STATUS_VAR: Record<ResourceStatus, string> = {
  PUBLISHED: 'var(--s-pass)',
  DRAFT: 'var(--s-notrun)',
  ARCHIVED: 'var(--s-na)',
}

function displayLabel(row: EntityTypeBrief): string {
  const labels = row.label_i18n ?? {}
  return labels[locale.value]?.trim() || t('enumDictionaries.untranslated')
}

/** 列表只到分钟；跨天数据看的是「最近改过没有」，不需要秒。 */
function formatUpdated(value: string | null | undefined): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat(locale.value, {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

const columns = computed<DataTableColumns<EntityTypeBrief>>(() => [
  {
    title: t('common.displayName'),
    key: 'name',
    // 固定列宽合计 + 这两列的 minWidth 就是 scroll-x：窗口变窄时表格在容器内
    // 横向滚动，而不是把「名称」列压到只剩几十像素、逐字换行。
    minWidth: 200,
    render(row) {
      const label = displayLabel(row)
      return h('div', { class: 'cell-name' }, [
        h('button', { type: 'button', class: 'name-link', onClick: () => preview(row.id) }, label),
        label === row.name ? null : h('span', { class: 'cell-sub mono' }, row.name),
      ])
    },
  },
  {
    title: t('entityType.propCount'),
    key: 'data_prop_count',
    width: 80,
    render: (row) => h('span', { class: 'mono count' }, String(row.data_prop_count ?? 0)),
  },
  {
    title: t('entityType.relationCount'),
    key: 'relation_count',
    width: 80,
    render: (row) => h('span', { class: 'mono count' }, String(row.relation_count ?? 0)),
  },
  {
    title: t('common.status'),
    key: 'status',
    width: 130,
    render: (row) =>
      h('div', { class: 'status-cell' }, [
        renderStatus(row.status),
        // 状态与校验是两个维度：状态照常显示，违反另起一个徽标
        row.has_violation
          ? h('span', { class: 'status-tag', style: { '--dot': 'var(--s-violation)' } }, [
              h('i', { class: 'status-dot' }),
              t('entityType.violation'),
            ])
          : null,
      ]),
  },
  {
    title: t('common.revision'),
    key: 'current_revision',
    width: 90,
    render: (row) => h('span', { class: 'mono rev' }, `v${row.current_revision}`),
  },
  {
    title: t('entityType.updatedAt'),
    key: 'updated_at',
    width: 110,
    render: (row) => h('span', { class: 'mono rev' }, formatUpdated(row.updated_at)),
  },
  {
    title: t('common.actions'),
    key: 'actions',
    width: 150,
    fixed: 'right',
    render: (row) =>
      h(RowActions<EntityTypeBrief>, { row }, () => [
        h(
          UiButton,
          { size: 'small', quaternary: true, onClick: () => goToDetail(row.id) },
          { default: () => t('ui.view') },
        ),
        canDelete(row)
          ? h(
              UiPopconfirm,
              { onPositiveClick: () => remove(row) },
              {
                default: () => t('entityType.deleteConfirm', { name: displayLabel(row) }),
                trigger: () =>
                  h(
                    UiButton,
                    {
                      size: 'small',
                      quaternary: true,
                      type: 'error',
                      loading: removingId.value === row.id,
                      disabled: removingId.value !== null && removingId.value !== row.id,
                    },
                    { default: () => t('common.delete') },
                  ),
              },
            )
          : null,
      ]),
  },
])

function canDelete(row: EntityTypeBrief): boolean {
  return canWrite.value && row.status === 'DRAFT' && row.current_revision === 0
}

function renderStatus(status: ResourceStatus) {
  return h('span', { class: 'status-tag', style: { '--dot': STATUS_VAR[status] } }, [
    h('i', { class: 'status-dot' }),
    t(`resourceStatus.${status}`),
  ])
}

const formData = ref({ name: '', namespace_id: null as number | null, labelZh: '', labelEn: '' })
const formRef = ref<FormInst | null>(null)
const createSession = ref(0)
const {
  busy: creating,
  error: createError,
  run: createRun,
} = useOwnedMutation(
  () => [showCreate.value, createSession.value],
  (error) =>
    error instanceof Error && ['FORM_INVALID', 'FORM_CONTEXT_CHANGED'].includes(error.message)
      ? ''
      : toMessage(error),
)
usePageBusy(() => creating.value || removingId.value !== null)

/**
 * 字段级校验：错误贴着字段显示，blur 即校验，校验不通过不发请求。
 * 机读名沿用后端的 PascalCase 约定（与属性编辑器同一套规则）。
 */
const rules = computed<FormRules>(() => ({
  name: [
    { required: true, message: t('common.required'), trigger: ['blur', 'input'] },
    {
      pattern: /^[A-Z][A-Za-z0-9]*$/,
      message: t('entityType.namePattern'),
      trigger: ['blur', 'input'],
    },
  ],
  namespace_id: {
    required: true,
    type: 'number',
    message: t('common.required'),
    trigger: ['blur', 'change'],
  },
  labelZh: { required: true, message: t('common.required'), trigger: ['blur', 'input'] },
}))

const nsOptions = computed(() => namespaces.value.map((ns) => ({ label: ns.prefix, value: ns.id })))
const showNamespaceCreate = ref(false)

/** 就地登记的命名空间直接选中，空库也能在一个抽屉里完成第一个类型的创建。 */
function onNamespaceCreated(ns: Namespace) {
  namespacesController?.abort()
  namespacesLoading.value = false
  namespacesLoaded.value = true
  namespacesError.value = ''
  namespaces.value = [...namespaces.value, ns]
  formData.value.namespace_id = ns.id
  // 程序赋值不会触发字段校验；只重校这一项，清掉此前残留的「必填」提示。
  void formRef.value?.validate(undefined, ['namespace_id']).catch(() => undefined)
}

async function goToDetail(id: number) {
  if (!pageActive.value) return
  enteringDetail = true
  try {
    await router.push({
      name: 'entity-detail',
      params: { id },
      query: { ...listQuery.value, preview: id },
    })
  } finally {
    enteringDetail = false
  }
}

async function loadList() {
  if (pageController.signal.aborted) return
  listGeneration++
  listController?.abort()
  const controller = new AbortController()
  listController = controller
  loading.value = true
  total.value = undefined
  loadError.value = ''
  try {
    const next = await entityTypesApi.page(listParams.value, controller.signal)
    if (controller.signal.aborted) return
    const lastPage = Math.max(1, Math.ceil(next.total / pageSize.value))
    if (page.value > lastPage) {
      page.value = lastPage
      return
    }
    items.value = next.items
    total.value = next.total
  } catch (err) {
    if (controller.signal.aborted) return
    // 加载失败静默清空会让用户以为「没有数据」；至少给出可见的错误提示
    items.value = []
    loadError.value = toMessage(err)
  } finally {
    // Aborting the predecessor is not a completed current load. Releasing the
    // spinner on every old request lets a subsequent mounted read appear done
    // before its response lands.
    if (!controller.signal.aborted) loading.value = false
    if (listController === controller) listController = undefined
  }
}

/** 统计条走库级统计接口，不能拿当前页去数（分页后会失真）。 */
async function loadStats() {
  const request = ++statsRequest
  try {
    const next = await entityTypesApi.stats(pageController.signal)
    if (!pageController.signal.aborted && request === statsRequest) stats.value = next
  } catch {
    if (!pageController.signal.aborted && request === statsRequest) stats.value = null
  }
}

async function remove(row: EntityTypeBrief) {
  if (!canDelete(row) || removingId.value !== null) return false
  removingId.value = row.id
  removeError.value = ''
  notice.value = ''
  const previous = listKey.value
  const owner = listGeneration
  try {
    await entityTypesApi.remove(row.id)
    if (pageController.signal.aborted) return
    if (owner === listGeneration)
      notice.value = t('entityType.deleted', { name: displayLabel(row) })
    if (
      owner === listGeneration &&
      listKey.value === previous &&
      items.value.length === 1 &&
      page.value > 1
    ) {
      page.value--
      await loadStats()
    } else await Promise.all([loadList(), loadStats()])
    return true
  } catch (err) {
    if (!pageController.signal.aborted && owner === listGeneration)
      removeError.value = toMessage(err)
    return false
  } finally {
    if (!pageController.signal.aborted) removingId.value = null
  }
}

async function loadDomains() {
  const request = ++domainsRequest
  domainsLoading.value = true
  domainsError.value = ''
  try {
    const next = await domainsApi.list(undefined, pageController.signal)
    if (!pageController.signal.aborted && request === domainsRequest) domains.value = next
  } catch (error) {
    if (!pageController.signal.aborted && request === domainsRequest)
      domainsError.value = toMessage(error)
  } finally {
    if (!pageController.signal.aborted && request === domainsRequest) domainsLoading.value = false
  }
}

async function loadNamespaces() {
  if (pageController.signal.aborted) return
  namespacesController?.abort()
  const controller = new AbortController()
  namespacesController = controller
  namespacesLoading.value = true
  namespacesError.value = ''
  try {
    const next = await namespacesApi.list(controller.signal)
    if (!pageController.signal.aborted && !controller.signal.aborted) {
      namespaces.value = next
      namespacesLoaded.value = true
    }
  } catch (cause) {
    if (!pageController.signal.aborted && !controller.signal.aborted)
      namespacesError.value = toMessage(cause)
  } finally {
    if (!pageController.signal.aborted && !controller.signal.aborted)
      namespacesLoading.value = false
  }
}

async function handleCreate() {
  if (!canWrite.value || creating.value || !showCreate.value) return
  if (namespacesLoading.value || namespacesError.value || !namespacesLoaded.value) return
  const draft = { ...formData.value }
  const result = await createRun(async (signal) => {
    await formRef.value?.validate()
    if (signal.aborted) throw new Error('FORM_CONTEXT_CHANGED')
    return entityTypesApi.create({
      name: draft.name,
      namespace_id: draft.namespace_id as number,
      label_i18n: {
        'zh-CN': draft.labelZh.trim(),
        ...(draft.labelEn.trim() ? { 'en-US': draft.labelEn.trim() } : {}),
      },
    })
  })
  if (result) {
    showCreate.value = false
    formData.value = { name: '', namespace_id: null, labelZh: '', labelEn: '' }
    formRef.value?.restoreValidation()
    await Promise.all([loadList(), loadStats()])
  }
}

/** 打开抽屉即重置表单与校验态，避免上一轮的报错残留到下一次新建。 */
watch(
  showCreate,
  (open) => {
    createSession.value++
    if (!open) return
    formData.value = { name: '', namespace_id: null, labelZh: '', labelEn: '' }
    formRef.value?.restoreValidation()
  },
  { flush: 'sync' },
)

onMounted(async () => {
  await Promise.all([loadList(), loadStats(), loadNamespaces(), loadDomains()])
})
let activatedOnce = false
onActivated(() => {
  if (!activatedOnce) {
    activatedOnce = true
    return
  }
  // Keep an open editor's dependencies and input stable until it is closed.
  if (!pageActive.value || showCreate.value || creating.value || removingId.value !== null) return
  syncListQuery(true)
  void Promise.all([loadList(), loadStats(), loadNamespaces(), loadDomains()])
})

function submitSearch(query: string) {
  const previous = listKey.value
  searchQuery.value = query
  appliedQuery.value = query
  page.value = 1
  if (listKey.value === previous) void loadList()
}
function clearSearch() {
  submitSearch('')
}

const createVisible = useDraftGuard(
  showCreate,
  () => formData.value,
  () => true,
  () => createSession.value,
  { busy: () => creating.value },
)
</script>

<template>
  <section class="page asset-page asset-catalog">
    <PageHeader :title="t('page.entityTypes')" :description="t('entityType.description')">
      <template #actions>
        <UiButton type="primary" :disabled="!canWrite" @click="showCreate = true">{{
          t('common.create')
        }}</UiButton>
      </template>
    </PageHeader>
    <UiAlert v-if="!canWrite" type="info" class="list-error">{{ t('ui.readonly') }}</UiAlert>

    <UiAlert v-if="notice" type="success" role="status">{{ notice }}</UiAlert>
    <UiAlert v-if="removeError" type="error" role="alert">{{ removeError }}</UiAlert>

    <!-- 统计条：本身就是筛选入口，点击即过滤。数值取库级统计，不受分页影响 -->
    <div class="ledger-workspace" :class="{ 'has-selection': selected }">
      <ListPanel class="ledger-main">
        <template #header>
          <AssetStatusFilter
            :value="violationOnly ? 'VIOLATION' : statusFilter"
            :options="statusOptions"
            @select="selectFilter"
          />
        </template>
        <template #search>
          <SearchPanel
            v-model:query="searchQuery"
            :loading="loading"
            @submit="submitSearch"
            @clear="clearSearch"
            @reset="clearFilters"
          >
            <template #filters>
              <AssetDomainFilter
                v-model:value="domainFilter"
                :domains="domains"
                :loading="domainsLoading"
                :error="domainsError"
                @retry="loadDomains"
              />
            </template>
            <template #actions>
              <UiButton attr-type="submit">{{ t('common.search') }}</UiButton>
              <UiButton quaternary @click="clearFilters">{{ t('ui.clearFilters') }}</UiButton>
            </template>
            <template #tools><ViewSwitcher v-model="view" :options="viewOptions" /></template>
          </SearchPanel>
        </template>
        <template #summary>
          <TableToolbar :total="loading || loadError ? undefined : total" :loading="loading" />
        </template>

        <UiSpin :show="loading" :aria-busy="loading" :description="t('ui.loading')">
          <UiAlert v-if="loadError" type="error" class="list-error" role="alert">
            {{ loadError }}
            <UiButton :disabled="loading" @click="loadList">{{ t('ui.retry') }}</UiButton>
          </UiAlert>
          <div v-else-if="view === 'table'">
            <SearchTable
              v-model:page="page"
              mode="remote"
              :searchable="false"
              :columns="columns"
              :rows="items"
              :total="total"
              :page-size="pageSize"
              :pagination="{ showSizePicker: true, pageSizes }"
              :loading="loading"
              :bordered="false"
              size="small"
              :scroll-x="740"
              :selection="selected ? [selected.id] : []"
              :row-key="(row: EntityTypeBrief) => row.id"
              @update:page-size="pageSize = resolvePageSize($event)"
              @row-click="(row: EntityTypeBrief) => preview(row.id)"
            >
              <template #toolbar />
              <template #empty>
                <UiEmpty
                  v-if="!loading"
                  :description="
                    t(
                      appliedQuery || statusFilter || domainFilter || violationOnly
                        ? 'ui.emptyFiltered'
                        : 'ui.emptyStart',
                    )
                  "
                />
                <span v-else role="status">{{ t('ui.loading') }}</span>
              </template>
            </SearchTable>
          </div>

          <!-- 卡片视图：同一份数据换一种扫读方式，IRI 仍然可见 -->
          <div v-else-if="items.length" class="cards">
            <button
              v-for="row in items"
              :key="row.id"
              type="button"
              class="type-card"
              :class="{ selected: selected?.id === row.id }"
              @click="preview(row.id)"
            >
              <span class="type-head">
                <i class="type-dot" :style="{ background: STATUS_VAR[row.status] }" />
                <span class="cell-primary">{{ displayLabel(row) }}</span>
                <span class="mono rev">{{ `v${row.current_revision}` }}</span>
              </span>
              <span class="cell-sub mono">{{ row.name }}</span>
              <!-- IRI 在窄卡片里会被截断，用 title 保留完整值可悬停查看 -->
              <span class="iri type-iri" :title="row.iri">{{ row.iri }}</span>
              <span class="status-tag" :style="{ '--dot': STATUS_VAR[row.status] }">
                <i class="status-dot" />
                {{ t(`resourceStatus.${row.status}`) }}
              </span>
            </button>
          </div>

          <div v-else class="card empty-card">
            <UiEmpty v-if="!loading" :description="t('ui.emptyFiltered')" />
          </div>
          <UiPagination
            v-if="view === 'card'"
            v-model:page="page"
            :page-size="pageSize"
            :page-sizes="pageSizes"
            show-size-picker
            :total="loading || loadError ? undefined : total"
            :disabled="loading || !!loadError || total === undefined"
            @update:page-size="pageSize = resolvePageSize($event)"
          />
        </UiSpin>
      </ListPanel>
      <AssetInspector
        v-if="selected"
        :label="displayLabel(selected)"
        :name="selected.name"
        :iri="selected.iri"
        :status="selected.status"
        :revision="selected.current_revision"
        @close="showPreview = false"
        @open="goToDetail(selected.id)"
      >
        <AssetInspectionContent :id="selected.id" kind="entity" />
      </AssetInspector>
    </div>

    <UiDrawer
      v-model:show="createVisible"
      width="min(460px, 100vw)"
      :mask-closable="!creating"
      :close-on-esc="!creating"
    >
      <UiDrawerContent class="asset-editor" :title="t('entityType.create')" :closable="!creating">
        <FormContainer
          id="entity-create-form"
          ref="formRef"
          :model="formData"
          :rules="rules"
          :disabled="creating"
          label-placement="top"
          @submit="handleCreate"
        >
          <FormSection :title="t('common.name')">
            <FormField :label="t('common.name')" path="name">
              <UiInput v-model:value="formData.name" placeholder="Employee" />
              <template #feedback>{{ t('entityType.nameHint') }}</template>
            </FormField>
            <FormField :label="t('common.namespace')" path="namespace_id">
              <div class="ns-field">
                <UiSelect
                  v-model:value="formData.namespace_id"
                  :options="nsOptions"
                  :loading="namespacesLoading"
                  :disabled="namespacesLoading || !!namespacesError"
                  :aria-label="t('common.namespace')"
                />
                <UiButton
                  :disabled="namespacesLoading || !!namespacesError"
                  @click="showNamespaceCreate = true"
                  >{{ t('namespace.createShort') }}</UiButton
                >
              </div>
            </FormField>
            <p v-if="namespacesLoading" role="status">{{ t('common.loading') }}</p>
            <UiAlert v-else-if="namespacesError" type="error" class="ns-hint">
              {{ namespacesError }}
              <UiButton @click="loadNamespaces">{{ t('ui.retry') }}</UiButton>
            </UiAlert>
            <UiAlert v-else-if="namespacesLoaded && !namespaces.length" type="info" class="ns-hint">
              {{ t('namespace.emptyHint') }}
            </UiAlert>
          </FormSection>
          <FormSection :title="t('common.label')">
            <div class="form-grid">
              <FormField :label="t('common.labelZh')" path="labelZh">
                <UiInput v-model:value="formData.labelZh" />
              </FormField>
              <FormField :label="t('common.labelEn')" path="labelEn">
                <UiInput v-model:value="formData.labelEn" />
              </FormField></div></FormSection
        ></FormContainer>
        <UiAlert v-if="createError" type="error" class="create-error">{{ createError }}</UiAlert>
        <template #footer>
          <FormActions :submitting="creating">
            <UiButton :disabled="creating" @click="createVisible = false">{{
              t('common.cancel')
            }}</UiButton>
            <UiButton
              type="primary"
              attr-type="submit"
              form="entity-create-form"
              :loading="creating"
            >
              {{ t('common.save') }}
            </UiButton>
          </FormActions>
        </template>
      </UiDrawerContent>
    </UiDrawer>
    <NamespaceCreateModal v-model:show="showNamespaceCreate" @created="onNamespaceCreated" />
  </section>
</template>

<style scoped>
.page {
  padding-bottom: var(--space-5);
}

/* ── 容器 ───────────────────────────────────────────────── */
.card {
  padding: var(--space-2) var(--space-3);
  background: var(--bg-surface);
  border-radius: var(--r-lg);
  box-shadow: var(--elev-1);
}

.empty-card {
  padding: var(--space-6);
}

/* 表格内的单元格样式（SearchTable 的 render 里用 class，必须非 scoped 才生效，见下方 :deep） */
:deep(.cell-name) {
  display: flex;
  flex-direction: column;
  gap: 2px;
  align-items: flex-start;
}

:deep(.cell-primary) {
  font-weight: 500;
}

:deep(.name-link) {
  padding: 0;
  font: inherit;
  font-weight: 600;
  color: var(--accent);
  cursor: pointer;
  background: none;
  border: 0;
  text-align: left;
}

.preview-meta {
  display: grid;
  gap: 10px;
  margin-top: 24px;
}
.preview-meta dt {
  color: var(--text-secondary);
}
.preview-meta dd {
  margin: 0 0 12px;
  overflow-wrap: anywhere;
}

:deep(.cell-sub) {
  color: var(--text-tertiary);
  font-size: 11px;
}

:deep(.rev) {
  color: var(--text-tertiary);
  font-size: 11px;
}

:deep(.count) {
  color: var(--text-secondary);
  font-size: 12px;
}

/* 状态列可能同时放「状态」与「校验违反」两个徽标 */
:deep(.status-cell) {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.domain-filter {
  width: 200px;
}

:deep(.status-tag) {
  display: inline-flex;
  gap: 6px;
  align-items: center;
  padding: 2px 9px;
  font-size: 11px;
  color: var(--text-secondary);
  white-space: nowrap;
  border: 1px solid var(--border-subtle);
  border-radius: var(--r-pill);
}

:deep(.status-dot) {
  width: 6px;
  height: 6px;
  background: var(--dot);
  border-radius: 50%;
}

/* ── 卡片视图 ───────────────────────────────────────────── */
.cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(232px, 1fr));
  gap: var(--space-3);
}

.type-card {
  display: flex;
  flex-direction: column;
  gap: 6px;
  align-items: flex-start;
  padding: var(--space-3) var(--space-4);
  font: inherit;
  color: inherit;
  text-align: left;
  cursor: pointer;
  background: var(--bg-surface);
  border: 1px solid var(--border-default);
  border-radius: var(--r-lg);
  transition: border-color var(--dur-base) var(--ease-out);
}

.type-card:hover {
  border-color: var(--action-primary);
}

.type-head {
  display: flex;
  gap: 8px;
  align-items: center;
  width: 100%;
}

.type-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
}

.type-head .rev {
  margin-left: auto;
}

.type-iri {
  max-width: 100%;
}

/* ── 抽屉 ───────────────────────────────────────────────── */
.ns-field {
  display: flex;
  gap: var(--space-2);
  width: 100%;
}

.ns-hint {
  margin-bottom: var(--space-3);
}

.create-error {
  margin-bottom: var(--space-3);
}

.list-error {
  margin-bottom: var(--space-3);
}

.drawer-actions {
  display: flex;
  gap: var(--space-2);
  justify-content: flex-end;
}

@media (max-width: 720px) {
  .stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>

<style scoped src="../styles/observatory.css"></style>
