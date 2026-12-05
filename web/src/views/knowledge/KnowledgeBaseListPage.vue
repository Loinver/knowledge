<script setup lang="ts">
import './knowledge.css'

import { computed, h, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, useRoute, useRouter } from 'vue-router'

import { knowledgeApi, type KnowledgeBase } from '@/api/knowledge'
import AppIcon from '@/components/AppIcon.vue'
import PageHeader from '@/components/PageHeader.vue'
import type { DataTableColumns } from '@/components/ui'
import {
  ListPanel,
  RowActions,
  SearchPanel,
  SearchTable,
  TableToolbar,
  UiAlert,
  UiButton,
  UiEmpty,
  UiPagination,
  UiSelect,
  UiSpin,
  UiTag,
  ViewSwitcher,
} from '@/components/ui'
import { useListPageSize } from '@/composables/useListPageSize'
import { useAuthStore } from '@/stores/auth'

import BaseEditor from './components/BaseEditor.vue'
import { pageQuery, useKnowledgeRead } from './composables/useKnowledge'

const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const canWrite = computed(() => ['ADMIN', 'EDITOR'].includes(auth.user?.role ?? ''))
const selectingForSearch = computed(() => route.query.intent === 'search')
function baseDestination(base: KnowledgeBase, search = selectingForSearch.value) {
  return {
    name: search ? 'knowledge-base-search' : 'knowledge-base-detail',
    params: { id: base.id },
    query: { baseReturn: route.fullPath },
  }
}
const showCreate = ref(false)
const view = ref<'cards' | 'table'>('cards')
const viewOptions = computed(() => [
  { value: 'cards' as const, label: t('kb.collectionView') },
  { value: 'table' as const, label: t('kb.tableView') },
])
const q = ref('')
const { pageSize, pageSizes, resolvePageSize } = useListPageSize(
  'knowledge-bases',
  () => route.query.page_size,
)
watch(
  () => route.query.page_size,
  (value) => {
    pageSize.value = resolvePageSize(value)
  },
  { flush: 'sync' },
)
watch(
  () => route.query.q,
  (value) => {
    q.value = typeof value === 'string' ? value : ''
  },
  { immediate: true },
)
const filters = computed<ReturnType<typeof pageQuery>>((previous) => {
  const next = pageQuery(route.query, pageSize.value)
  return previous && JSON.stringify(previous) === JSON.stringify(next) ? previous : next
})
const { data, error, loading, reload } = useKnowledgeRead((signal) => {
  const params = filters.value
  const query = JSON.stringify(params)
  return knowledgeApi.page(params, signal).then((value) => ({ query, value }))
})
const snapshot = shallowRef<NonNullable<typeof data.value> | null>(null)
watch(data, (response) => {
  if (!response || loading.value || error.value || response.query !== JSON.stringify(filters.value))
    return
  snapshot.value = response
  const lastPage = Math.max(1, Math.ceil(response.value.total / (filters.value.page_size ?? 20)))
  if ((filters.value.page ?? 1) > lastPage)
    void router.replace({ query: { ...route.query, page: lastPage } })
})
const current = computed(() => {
  const response = data.value ?? snapshot.value
  return response?.query === JSON.stringify(filters.value) ? response.value : null
})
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
function created(base: KnowledgeBase) {
  void router.push(baseDestination(base))
}
const date = (value: string) =>
  new Intl.DateTimeFormat(locale.value, { dateStyle: 'medium' }).format(new Date(value))
const number = (value: number) => new Intl.NumberFormat(locale.value).format(value)
const columns = computed<DataTableColumns<KnowledgeBase>>(() => [
  {
    key: 'name',
    title: t('kb.name'),
    minWidth: 260,
    render: (item) =>
      h('div', { class: 'kb-name' }, [
        h(RouterLink, { to: baseDestination(item), title: item.name }, () => item.name),
        h('div', { class: 'kb-muted kb-wrap' }, item.description),
      ]),
  },
  {
    key: 'document_count',
    title: t('kb.documents'),
    width: 100,
    render: (item) => number(item.document_count),
  },
  {
    key: 'searchable_count',
    title: t('kb.searchable'),
    width: 100,
    render: (item) => number(item.searchable_count),
  },
  { key: 'index_revision', title: t('kb.indexRevision'), width: 100 },
  {
    key: 'archived',
    title: t('kb.status'),
    width: 100,
    render: (item) =>
      h(UiTag, { size: 'small' }, () => t(item.archived ? 'kb.archived' : 'kb.active')),
  },
  {
    key: 'updated_at',
    title: t('kb.updatedAt'),
    width: 140,
    render: (item) => date(item.updated_at),
  },
  {
    key: 'actions',
    title: t('kb.actions'),
    width: 130,
    fixed: 'right',
    render: (item) =>
      h(RowActions<KnowledgeBase>, { row: item }, () =>
        h(RouterLink, { to: baseDestination(item, true) }, () => t('kb.search')),
      ),
  },
])
</script>
<template>
  <section class="kb-page kb-list-page">
    <PageHeader :title="t('kb.title')" :description="t('kb.subtitle')">
      <template #actions
        ><UiButton type="primary" :disabled="!canWrite" @click="showCreate = true">{{
          t('kb.create')
        }}</UiButton></template
      >
    </PageHeader>
    <UiAlert v-if="selectingForSearch" type="info" role="status">{{
      t('kb.selectForSearch')
    }}</UiAlert>
    <div class="kb-access-note">
      <AppIcon name="book" :size="16" />
      <span>{{ t('kb.globalAccess') }}</span>
      <UiTag v-if="!canWrite" size="small">{{ t('ui.readonly') }}</UiTag>
    </div>
    <ListPanel class="kb-base-ledger">
      <template #search>
        <SearchPanel
          v-model:query="q"
          :placeholder="t('kb.filterPlaceholder')"
          :label="t('kb.filterPlaceholder')"
          :loading="loading"
          @submit="filter('q', $event)"
          @clear="filter('q', '')"
          @reset="resetFilters"
        >
          <template #filters>
            <UiSelect
              :value="filters.status"
              :options="statuses"
              :aria-label="t('kb.status')"
              @update:value="filter('status', $event)"
            />
            <UiSelect
              :value="filters.sort"
              :options="sorts"
              :aria-label="t('kb.sort')"
              @update:value="filter('sort', $event)"
            />
          </template>
          <template #tools>
            <ViewSwitcher v-model="view" :options="viewOptions" :label="t('kb.presentation')" />
          </template>
        </SearchPanel>
      </template>
      <template #summary>
        <TableToolbar
          :label="t('kb.title')"
          :total="loading || error ? undefined : current?.total"
          :loading="loading"
        />
      </template>
      <div v-if="view === 'cards'" class="kb-collections" :aria-busy="loading">
        <UiAlert v-if="error" type="error" role="alert">
          {{ error }} <UiButton @click="reload">{{ t('kb.retry') }}</UiButton>
        </UiAlert>
        <UiSpin :show="loading">
          <p v-if="loading" role="status" class="kb-muted">{{ t('kb.loading') }}</p>
          <div v-if="current?.items.length" class="kb-collection-grid">
            <article v-for="base in current.items" :key="base.id" class="kb-collection-card">
              <div class="kb-collection-top">
                <AppIcon name="book" :size="24" />
                <span class="kb-collection-count"
                  ><strong>{{ number(base.document_count) }}</strong
                  >{{ t('kb.documents') }}</span
                >
              </div>
              <h2>
                <RouterLink :to="baseDestination(base)">{{ base.name }}</RouterLink>
              </h2>
              <p class="kb-collection-description kb-wrap">
                {{ base.description || t('common.noneValue') }}
              </p>
              <div class="kb-collection-status">
                <UiTag size="small">{{ t(base.archived ? 'kb.archived' : 'kb.active') }}</UiTag>
                <span>{{ t('kb.indexRevision') }} · {{ base.index_revision }}</span>
              </div>
              <dl class="kb-collection-facts">
                <div>
                  <dt>{{ t('kb.searchable') }}</dt>
                  <dd>{{ number(base.searchable_count) }}</dd>
                </div>
                <div>
                  <dt>{{ t('kb.processing') }}</dt>
                  <dd>{{ number(base.processing_count) }}</dd>
                </div>
                <div>
                  <dt>{{ t('kb.failedPartial') }}</dt>
                  <dd>{{ number(base.failed_count) }} / {{ number(base.partial_count) }}</dd>
                </div>
              </dl>
              <footer class="kb-collection-footer">
                <span>{{ t('kb.updatedAt') }} · {{ date(base.updated_at) }}</span>
                <RouterLink :to="baseDestination(base, true)"
                  >{{ t('kb.search') }}<AppIcon name="chevron" :size="14"
                /></RouterLink>
              </footer>
            </article>
          </div>
          <UiEmpty
            v-else-if="!loading && !error && current"
            :description="
              t(filters.q || filters.status !== 'active' ? 'kb.noMatch' : 'kb.emptyBases')
            "
          />
        </UiSpin>
      </div>
      <SearchTable
        v-else
        :rows="current?.items ?? []"
        :columns="columns"
        :total="current?.total"
        :page="filters.page"
        :page-size="pageSize"
        :pagination="{ showSizePicker: true, pageSizes }"
        mode="remote"
        :searchable="false"
        :loading="loading"
        :error="error"
        :initialized="!!current"
        :scroll-x="1030"
        :row-key="(row: KnowledgeBase) => row.id"
        @update:page="filter('page', $event)"
        @update:page-size="changePageSize"
        @retry="reload"
      >
        <template #toolbar><span /></template>
        <template #empty
          ><UiEmpty
            :description="
              t(filters.q || filters.status !== 'active' ? 'kb.noMatch' : 'kb.emptyBases')
            "
        /></template>
      </SearchTable>
      <template v-if="view === 'cards' && current" #footer>
        <div class="kb-pagination">
          <UiPagination
            :page="filters.page"
            :page-size="pageSize"
            :page-sizes="pageSizes"
            show-size-picker
            :item-count="current.total"
            :disabled="loading || !!error"
            @update:page="filter('page', $event)"
            @update:page-size="changePageSize"
          />
        </div>
      </template>
    </ListPanel>
    <BaseEditor v-model:show="showCreate" @saved="created" />
  </section>
</template>
