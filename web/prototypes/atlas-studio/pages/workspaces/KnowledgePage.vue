<script setup lang="ts">
import {
  ArrowRight,
  BookOpen,
  FileText,
  FolderSearch,
  Plus,
  Search,
  ShieldCheck,
} from '@lucide/vue'
import { computed, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'

import { Button } from '@/components/ui/primitives/button'
import { Checkbox } from '@/components/ui/primitives/checkbox'
import { Input } from '@/components/ui/primitives/input'

import Modal from '../../components/Modal.vue'
import PageHeader from '../../components/PageHeader.vue'
import StateSurface from '../../components/StateSurface.vue'
import StatusBadge from '../../components/StatusBadge.vue'
import { demo, notify, requestLeave, SAMPLE, useDraft } from '../../state'
import { expandWorkspaceDemo, localize, recordAudit, workspace } from './workspace-state'

const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()
const key = (name: string) => t(`p.workspaces.${name}`)
const mode = computed(() =>
  route.path.endsWith('/search') ? 'search' : route.params.id ? 'detail' : 'list',
)
const base = computed(() => workspace.bases.find((item) => item.id === String(route.params.id)))
const canEdit = computed(() => demo.role === 'admin' && demo.scenario !== 'forbidden')
const q = ref('')
const filter = ref('active')
const scope = ref('all')
const view = ref('cards')
watch(
  () => demo.scenario,
  (value) => {
    if (value === 'many') expandWorkspaceDemo()
  },
  { immediate: true },
)
watch(
  () => route.fullPath,
  (path) => {
    if (mode.value === 'list') workspace.knowledgeListPath = path
  },
  { immediate: true },
)
const back = computed(() =>
  mode.value === 'search'
    ? typeof route.query.baseReturn === 'string' &&
      route.query.baseReturn.startsWith('/knowledge-bases')
      ? route.query.baseReturn
      : `/knowledge-bases/${base.value?.id}`
    : mode.value === 'detail'
      ? typeof route.query.return === 'string' && route.query.return.startsWith('/')
        ? route.query.return
        : workspace.knowledgeListPath
      : undefined,
)
const page = computed(() => Math.max(1, Number(route.query.page) || 1))
watch(
  () => [route.query.q, route.query.filter, route.query.scope],
  () => {
    q.value = typeof route.query.q === 'string' ? route.query.q : ''
    filter.value = typeof route.query.filter === 'string' ? route.query.filter : 'active'
    scope.value = typeof route.query.scope === 'string' ? route.query.scope : 'all'
  },
  { immediate: true },
)
const translated = (value: { zh: string; en: string }) => localize(value, locale.value)
const submittedQuery = computed(() => String(route.query.q || '').trim())
const documents = computed(() => workspace.documents.filter((doc) => doc.kbId === base.value?.id))
const activeDocuments = computed(() => documents.value.filter((doc) => !doc.archived))
const searchable = computed(() => activeDocuments.value.filter((doc) => doc.status === 'SUCCESS'))
const bases = computed(() =>
  workspace.bases.filter((item) => {
    const matches = `${translated(item.name)} ${translated(item.description)} ${item.id}`
      .toLowerCase()
      .includes(submittedQuery.value.toLowerCase())
    return matches && (filter.value === 'all' || item.archived === (filter.value === 'archived'))
  }),
)
const filteredDocuments = computed(() =>
  documents.value.filter((doc) => {
    return (
      `${translated(doc.title)} ${doc.id}`
        .toLowerCase()
        .includes(submittedQuery.value.toLowerCase()) &&
      (filter.value === 'all' || doc.archived === (filter.value === 'archived'))
    )
  }),
)
const documentPage = computed(() =>
  filteredDocuments.value.slice((page.value - 1) * 8, page.value * 8),
)
const basePage = computed(() => bases.value.slice((page.value - 1) * 6, page.value * 6))
const hits = computed(() => {
  if (!submittedQuery.value) return []
  const terms = submittedQuery.value.toLowerCase().split(/\s+/)
  return searchable.value
    .filter((doc) => scope.value === 'all' || doc.id === scope.value)
    .flatMap((doc) =>
      doc.sections
        .filter((section) => {
          const haystack =
            `${translated(section.text)} ${translated(section.heading)} ${translated(doc.title)}`.toLowerCase()
          return terms.every((term) => haystack.includes(term))
        })
        .map((section) => ({ doc, section })),
    )
})
const selectedDoc = computed(() => documents.value.find((doc) => doc.id === route.query.doc))
const selectedSection = computed(() =>
  selectedDoc.value?.sections.find((section) => section.id === route.query.evidence),
)
const editor = ref<'base' | 'document' | null>(null)
const editingId = ref('')
const form = reactive({
  title: '',
  english: '',
  description: '',
  englishDescription: '',
  content: '',
  englishContent: '',
})
const baseline = ref('')
const formError = ref('')
const failNext = ref(false)
const saving = ref(false)
const dirty = computed(() => Boolean(editor.value) && JSON.stringify(form) !== baseline.value)
const archiveTarget = ref<{ kind: 'base' | 'document'; id: string } | null>(null)
const archiveItem = computed(() =>
  archiveTarget.value?.kind === 'base'
    ? workspace.bases.find((item) => item.id === archiveTarget.value?.id)
    : workspace.documents.find((item) => item.id === archiveTarget.value?.id),
)

function openEditor(kind: 'base' | 'document', existing = false) {
  if (!canEdit.value) return
  editor.value = kind
  editingId.value = existing ? base.value?.id || '' : ''
  Object.assign(form, {
    title: existing ? base.value?.name.zh : '',
    english: existing ? base.value?.name.en : '',
    description: existing ? base.value?.description.zh : '',
    englishDescription: existing ? base.value?.description.en : '',
    content: '',
    englishContent: '',
  })
  baseline.value = JSON.stringify(form)
  formError.value = ''
  failNext.value = false
}
function discard() {
  Object.assign(form, JSON.parse(baseline.value || '{}'))
  editor.value = null
  formError.value = ''
}
async function closeEditor(open: boolean) {
  if (!open && (await requestLeave())) discard()
}
function save(): boolean {
  if (saving.value) return false
  formError.value = ''
  if (!canEdit.value) {
    formError.value = key('readonly')
    return false
  }
  if (
    !form.title.trim() ||
    !form.english.trim() ||
    (editor.value === 'document' && (!form.content.trim() || !form.englishContent.trim()))
  ) {
    formError.value = key('bilingualRequired')
    return false
  }
  if (form.title.length > 160 || form.english.length > 160) {
    formError.value = key('titleTooLong')
    return false
  }
  if (failNext.value) {
    failNext.value = false
    formError.value = key('saveFailed')
    return false
  }
  saving.value = true
  if (editor.value === 'base') {
    const item = workspace.bases.find((item) => item.id === editingId.value)
    const data = {
      name: { zh: form.title.trim(), en: form.english.trim() },
      description: { zh: form.description.trim(), en: form.englishDescription.trim() },
    }
    if (item) Object.assign(item, data)
    else workspace.bases.unshift({ id: `kb-${Date.now()}`, ...data, archived: false })
    recordAudit('baseSaved', item?.id || workspace.bases[0]!.id, 'asset')
    notify(key('baseSaved'))
  } else if (base.value && !base.value.archived) {
    const id = `doc-${Date.now()}`
    workspace.documents.unshift({
      id,
      kbId: base.value.id,
      title: { zh: form.title.trim(), en: form.english.trim() },
      status: 'NOT_RUN',
      archived: false,
      generation: 0,
      sections: [
        {
          id: `${id}-01`,
          heading: { zh: '01 / 文档内容', en: '01 / Document content' },
          text: { zh: form.content.trim(), en: form.englishContent.trim() },
        },
      ],
    })
    recordAudit('documentAdded', id, 'asset')
    notify(key('documentAdded'))
  } else {
    saving.value = false
    formError.value = key('archivedHint')
    return false
  }
  baseline.value = JSON.stringify(form)
  editor.value = null
  saving.value = false
  return true
}
useDraft(dirty, save, discard)
function updateQuery() {
  void router.push({
    query: {
      ...route.query,
      q: q.value.trim() || undefined,
      filter: filter.value,
      scope: scope.value,
      page: undefined,
      doc: undefined,
      evidence: undefined,
    },
  })
}
function clearFilters() {
  q.value = ''
  filter.value = 'all'
  updateQuery()
}
function pickSuggestion(suggestion: string) {
  q.value = key(suggestion)
  updateQuery()
}
function useExample() {
  q.value = key('employeeQuery')
  scope.value = 'all'
  updateQuery()
}
function openDocument(doc: string, evidence?: string) {
  void router.push({ query: { ...route.query, doc, evidence } })
}
function closeDocument(open: boolean) {
  if (!open) void router.push({ query: { ...route.query, doc: undefined, evidence: undefined } })
}
function indexDocument(id: string) {
  const doc = workspace.documents.find((doc) => doc.id === id)
  if (!doc || !canEdit.value || doc.archived || base.value?.archived) return
  if (doc.status === 'RUNNING') {
    doc.status = 'SUCCESS'
    doc.generation++
    if (!doc.sections.length)
      doc.sections.push({
        id: `${doc.id}-01`,
        heading: { zh: '01 / 工艺校核', en: '01 / Process review' },
        text: {
          zh: '研发部 D-001 负责知识工程项目 P-001 的工艺说明校核，林语（EMP-001）负责数据规范。',
          en: 'R&D D-001 reviews process guidance for the Knowledge Engineering Project P-001. Lin Yu (EMP-001) maintains data standards.',
        },
        entity: SAMPLE.employeeId,
      })
    recordAudit('indexCompleted', id, 'asset')
    notify(key('indexCompleted'))
  } else {
    doc.status = 'RUNNING'
    notify(key('indexStarted'), 'info')
  }
}
function archive() {
  if (!canEdit.value || !archiveItem.value || !archiveTarget.value) return
  archiveItem.value.archived = !archiveItem.value.archived
  recordAudit(archiveItem.value.archived ? 'archived' : 'restored', archiveTarget.value.id, 'asset')
  notify(key(archiveItem.value.archived ? 'archivedDone' : 'restoredDone'))
  archiveTarget.value = null
}
function segments(text: string) {
  const term = submittedQuery.value.split(/\s+/)[0] || ''
  const index = text.toLowerCase().indexOf(term.toLowerCase())
  return !term || index < 0
    ? [text, '', '']
    : [
        text.slice(0, index),
        text.slice(index, index + term.length),
        text.slice(index + term.length),
      ]
}
const number = (value: number) => new Intl.NumberFormat(locale.value).format(value)
</script>

<template>
  <section class="page knowledge-page">
    <PageHeader
      :title="
        mode === 'list'
          ? key('knowledgeTitle')
          : mode === 'search'
            ? key('searchTitle')
            : base
              ? translated(base.name)
              : key('knowledgeDetail')
      "
      :description="
        mode === 'list'
          ? key('knowledgeDescription')
          : mode === 'search'
            ? key('searchDescription')
            : base
              ? translated(base.description)
              : key('baseMissing')
      "
      :back="back"
      :eyebrow="key('knowledgeEyebrow')"
    >
      <template v-if="mode === 'list'"
        ><Button :disabled="!canEdit" @click="openEditor('base')"
          ><Plus />{{ key('newBase') }}</Button
        ></template
      >
      <template v-else-if="base && mode === 'detail'"
        ><Button variant="outline" :disabled="!canEdit" @click="openEditor('base', true)">{{
          key('editBase')
        }}</Button
        ><Button
          @click="
            router.push({
              path: `/knowledge-bases/${base.id}/search`,
              query: { baseReturn: route.fullPath },
            })
          "
          ><Search />{{ key('searchKnowledge') }}</Button
        ></template
      >
    </PageHeader>
    <div v-if="demo.role === 'viewer'" class="callout warning">{{ key('readonly') }}</div>
    <StateSurface>
      <div v-if="mode !== 'list' && !base" class="empty-surface">
        <BookOpen :size="32" />
        <h2>{{ key('baseMissing') }}</h2>
        <Button variant="outline" @click="router.push('/knowledge-bases')">{{
          key('backToBases')
        }}</Button>
      </div>
      <template v-else-if="mode === 'list'">
        <form class="toolbar" @submit.prevent="updateQuery">
          <Input
            v-model="q"
            :aria-label="key('filterBases')"
            :placeholder="key('filterBases')"
          /><select v-model="filter" :aria-label="key('status')">
            <option value="active">{{ key('active') }}</option>
            <option value="archived">{{ key('archived') }}</option>
            <option value="all">{{ key('all') }}</option></select
          ><Button variant="outline" type="submit"><Search />{{ key('filter') }}</Button>
          <div class="tabs">
            <button
              class="tab"
              :class="{ active: view === 'cards' }"
              :aria-pressed="view === 'cards'"
              @click.prevent="view = 'cards'"
            >
              {{ key('cards') }}</button
            ><button
              class="tab"
              :class="{ active: view === 'table' }"
              :aria-pressed="view === 'table'"
              @click.prevent="view = 'table'"
            >
              {{ key('table') }}
            </button>
          </div>
        </form>
        <p class="muted">{{ key('baseCount') }} · {{ number(bases.length) }}</p>
        <div v-if="!bases.length" class="empty-surface">
          <FolderSearch :size="32" />
          <h2>{{ key('noMatchingBases') }}</h2>
          <Button variant="outline" @click="clearFilters">{{ key('clearFilters') }}</Button>
        </div>
        <div v-else-if="view === 'cards'" class="collection-grid">
          <article v-for="item in basePage" :key="item.id" class="collection panel">
            <div class="row">
              <div class="icon-box"><BookOpen :size="24" /></div>
              <StatusBadge :status="item.archived ? 'ARCHIVED' : 'ENABLED'" />
            </div>
            <h2>
              <button class="link-button" @click="router.push(`/knowledge-bases/${item.id}`)">
                {{ translated(item.name)
                }}<template v-if="demo.scenario === 'long'"> · {{ key('longTitle') }}</template>
              </button>
            </h2>
            <p>{{ translated(item.description) }}</p>
            <p class="mono muted">{{ item.id }}</p>
            <div class="collection-bottom">
              <span class="muted"
                >{{ key('documents') }} ·
                {{
                  number(
                    workspace.documents.filter((doc) => doc.kbId === item.id && !doc.archived)
                      .length,
                  )
                }}</span
              ><Button variant="ghost" @click="router.push(`/knowledge-bases/${item.id}/search`)"
                >{{ key('search') }}<ArrowRight
              /></Button>
            </div>
          </article>
        </div>
        <div v-else class="table-wrap panel">
          <table class="data-table">
            <thead>
              <tr>
                <th>{{ key('name') }}</th>
                <th>{{ key('documents') }}</th>
                <th>{{ key('status') }}</th>
                <th>{{ key('actions') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="item in basePage" :key="item.id">
                <td>
                  <button class="link-button" @click="router.push(`/knowledge-bases/${item.id}`)">
                    {{ translated(item.name) }}
                  </button>
                  <p class="muted">{{ translated(item.description) }}</p>
                </td>
                <td>
                  {{
                    workspace.documents.filter((doc) => doc.kbId === item.id && !doc.archived)
                      .length
                  }}
                </td>
                <td><StatusBadge :status="item.archived ? 'ARCHIVED' : 'ENABLED'" /></td>
                <td>
                  <Button
                    variant="ghost"
                    @click="router.push(`/knowledge-bases/${item.id}/search`)"
                    >{{ key('search') }}</Button
                  ><Button
                    variant="ghost"
                    :disabled="!canEdit"
                    @click="archiveTarget = { kind: 'base', id: item.id }"
                    >{{ key(item.archived ? 'restore' : 'archive') }}</Button
                  >
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div v-if="bases.length > 6" class="pagination">
          <Button
            variant="outline"
            :disabled="page <= 1"
            @click="router.push({ query: { ...route.query, page: page - 1 } })"
            >{{ key('previous') }}</Button
          ><span>{{ page }} / {{ Math.ceil(bases.length / 6) }}</span
          ><Button
            variant="outline"
            :disabled="page * 6 >= bases.length"
            @click="router.push({ query: { ...route.query, page: page + 1 } })"
            >{{ key('next') }}</Button
          >
        </div>
      </template>
      <template v-else-if="base && mode === 'detail'">
        <div v-if="base.archived" class="callout warning">{{ key('archivedHint') }}</div>
        <div class="base-summary">
          <div>
            <span class="mono muted">{{ base.id }}</span>
            <p>
              {{ key('indexCoverage') }}
              <strong>{{ searchable.length }} / {{ activeDocuments.length }}</strong>
            </p>
          </div>
          <div class="callout success"><ShieldCheck :size="18" />{{ key('traceableHint') }}</div>
        </div>
        <section class="panel document-panel">
          <div class="toolbar">
            <h2 class="section-title">{{ key('documents') }}</h2>
            <Button :disabled="!canEdit || base.archived" @click="openEditor('document')"
              ><Plus />{{ key('addDocument') }}</Button
            >
          </div>
          <form class="toolbar" @submit.prevent="updateQuery">
            <Input
              v-model="q"
              :aria-label="key('filterDocuments')"
              :placeholder="key('filterDocuments')"
            /><select v-model="filter" :aria-label="key('status')">
              <option value="active">{{ key('active') }}</option>
              <option value="archived">{{ key('archived') }}</option>
              <option value="all">{{ key('all') }}</option></select
            ><Button type="submit" variant="outline">{{ key('filter') }}</Button>
          </form>
          <div v-if="!filteredDocuments.length" class="empty-surface">
            <FileText :size="32" />
            <h2>{{ key('noDocuments') }}</h2>
            <p>{{ key('noDocumentsHint') }}</p>
          </div>
          <div v-else class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>{{ key('document') }}</th>
                  <th>{{ key('indexStatus') }}</th>
                  <th>{{ key('generation') }}</th>
                  <th>{{ key('chunks') }}</th>
                  <th>{{ key('actions') }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="doc in documentPage" :key="doc.id">
                  <td>
                    <button class="link-button" @click="openDocument(doc.id)">
                      {{ translated(doc.title) }}
                    </button>
                    <p class="mono muted">{{ doc.id }}</p>
                  </td>
                  <td>
                    <StatusBadge :status="doc.archived ? 'ARCHIVED' : doc.status" />
                    <p v-if="doc.status === 'FAILED'" class="muted">{{ key('indexFailure') }}</p>
                  </td>
                  <td class="mono">{{ doc.generation }}</td>
                  <td>{{ doc.status === 'SUCCESS' ? doc.sections.length : key('notIndexed') }}</td>
                  <td>
                    <div class="row">
                      <Button
                        variant="ghost"
                        :disabled="!canEdit || doc.archived || base.archived"
                        @click="indexDocument(doc.id)"
                        >{{
                          key(
                            doc.status === 'RUNNING'
                              ? 'completeIndex'
                              : doc.status === 'FAILED'
                                ? 'retryIndex'
                                : 'indexDocument',
                          )
                        }}</Button
                      ><Button
                        variant="ghost"
                        :disabled="!canEdit || base.archived"
                        @click="archiveTarget = { kind: 'document', id: doc.id }"
                        >{{ key(doc.archived ? 'restore' : 'archive') }}</Button
                      >
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <div class="pagination">
            <span class="muted">{{ key('total') }} · {{ filteredDocuments.length }}</span
            ><Button
              variant="outline"
              :disabled="page <= 1"
              @click="router.push({ query: { ...route.query, page: page - 1 } })"
              >{{ key('previous') }}</Button
            ><span>{{ page }} / {{ Math.max(1, Math.ceil(filteredDocuments.length / 8)) }}</span
            ><Button
              variant="outline"
              :disabled="page * 8 >= filteredDocuments.length"
              @click="router.push({ query: { ...route.query, page: page + 1 } })"
              >{{ key('next') }}</Button
            >
          </div>
        </section>
      </template>
      <template v-else-if="base && mode === 'search'">
        <div v-if="base.archived" class="callout warning">{{ key('archivedHint') }}</div>
        <form class="search-workspace panel" @submit.prevent="updateQuery">
          <label for="knowledge-query">{{ key('queryLabel') }}</label>
          <div class="search-entry">
            <Search :size="22" /><Input
              id="knowledge-query"
              v-model="q"
              maxlength="2000"
              :placeholder="key('queryPlaceholder')"
            /><Button type="submit">{{ key('search') }}<ArrowRight /></Button>
          </div>
          <div class="search-scope">
            <label for="knowledge-scope">{{ key('scope') }}</label
            ><select id="knowledge-scope" v-model="scope">
              <option value="all">{{ key('allDocuments') }}</option>
              <option v-for="doc in searchable" :key="doc.id" :value="doc.id">
                {{ translated(doc.title) }}
              </option></select
            ><span class="muted">{{ key('keywordRetrieval') }}</span>
          </div>
          <div class="suggestions">
            <span class="muted">{{ key('tryQuery') }}</span
            ><button
              v-for="suggestion in ['employeeQuery', 'departmentQuery', 'projectQuery']"
              :key="suggestion"
              class="link-button"
              @click.prevent="pickSuggestion(suggestion)"
            >
              {{ key(suggestion) }}
            </button>
          </div>
        </form>
        <div v-if="!submittedQuery" class="search-intro">
          <FolderSearch :size="38" />
          <h2>{{ key('searchIntro') }}</h2>
          <p>{{ key('searchIntroHint') }}</p>
        </div>
        <div v-else-if="!hits.length" class="empty-surface">
          <FolderSearch :size="32" />
          <h2>{{ key('noSearchResults') }}</h2>
          <p>{{ key('noSearchResultsHint') }}</p>
          <Button variant="outline" @click="useExample">{{ key('useExample') }}</Button>
        </div>
        <div v-else class="search-results">
          <div class="toolbar">
            <h2 class="section-title">{{ key('matchingFragments') }} · {{ hits.length }}</h2>
            <span class="muted">{{ key('resultsEvidence') }}</span>
          </div>
          <article v-for="hit in hits" :key="hit.section.id" class="search-result">
            <div class="result-source">
              <FileText :size="17" /><span>{{ translated(hit.doc.title) }}</span
              ><span class="mono muted">{{ key('generation') }} {{ hit.doc.generation }}</span>
            </div>
            <h3>
              <button class="link-button" @click="openDocument(hit.doc.id, hit.section.id)">
                {{ translated(hit.section.heading) }}
              </button>
            </h3>
            <p class="fragment">
              {{ segments(translated(hit.section.text))[0]
              }}<mark>{{ segments(translated(hit.section.text))[1] }}</mark
              >{{ segments(translated(hit.section.text))[2] }}
            </p>
            <div class="row">
              <Button variant="outline" @click="openDocument(hit.doc.id, hit.section.id)"
                >{{ key('openEvidence') }}<ArrowRight /></Button
              ><Button
                v-if="hit.section.entity"
                variant="ghost"
                @click="
                  router.push({
                    path: `/graph/entities/${hit.section.entity}`,
                    query: { kbReturn: route.fullPath },
                  })
                "
                >{{ key('openEmployee') }}</Button
              >
            </div>
          </article>
        </div>
      </template>
    </StateSurface>

    <Modal
      :open="Boolean(selectedDoc)"
      :title="selectedDoc ? translated(selectedDoc.title) : key('documentEvidence')"
      :description="key('sourceDescription')"
      wide
      @update:open="closeDocument"
    >
      <template v-if="selectedDoc"
        ><div class="source-meta">
          <span class="mono">{{ selectedDoc.id }}</span
          ><StatusBadge :status="selectedDoc.archived ? 'ARCHIVED' : selectedDoc.status" /><span
            >{{ key('generation') }} {{ selectedDoc.generation }}</span
          >
        </div>
        <div v-if="selectedDoc.status !== 'SUCCESS'" class="callout warning">
          {{ key('documentNotSearchable') }}
        </div>
        <div class="document-reader">
          <section
            v-for="section in selectedDoc.sections"
            :key="section.id"
            :class="{ 'selected-evidence': selectedSection?.id === section.id }"
          >
            <h3>{{ translated(section.heading) }}</h3>
            <p>{{ translated(section.text) }}</p>
            <span class="mono muted">{{ section.id }}</span>
            <div v-if="section.entity" class="evidence-links">
              <Button
                variant="outline"
                @click="
                  router.push({
                    path: `/graph/entities/${section.entity}`,
                    query: { kbReturn: route.fullPath },
                  })
                "
                >{{ key('openEmployee') }}<ArrowRight /></Button
              ><Button
                variant="ghost"
                @click="
                  router.push({
                    path: '/graph/evidence',
                    query: {
                      entity: section.entity,
                      doc: selectedDoc.id,
                      evidence: section.id,
                      run: demo.currentRun,
                      kbReturn: route.fullPath,
                    },
                  })
                "
                >{{ key('structuredEvidence') }}</Button
              >
            </div>
          </section>
        </div>
        <div class="callout warning">{{ key('manualLinkHint') }}</div></template
      >
      <template #footer
        ><Button variant="outline" @click="closeDocument(false)">{{
          key(mode === 'search' ? 'backToResults' : 'close')
        }}</Button></template
      >
    </Modal>
    <Modal
      :open="Boolean(editor)"
      :title="key(editor === 'document' ? 'addDocument' : editingId ? 'editBase' : 'newBase')"
      :description="key(editor === 'document' ? 'addDocumentHint' : 'baseFormHint')"
      wide
      @update:open="closeEditor"
    >
      <form id="knowledge-editor" class="stack" @submit.prevent="save">
        <div v-if="formError" class="callout danger" role="alert">{{ formError }}</div>
        <div class="form-grid">
          <div class="field">
            <label for="knowledge-title">{{ key('chineseName') }}</label
            ><Input
              id="knowledge-title"
              v-model="form.title"
              :aria-invalid="Boolean(formError)"
              maxlength="160"
            />
          </div>
          <div class="field">
            <label for="knowledge-english">{{ key('englishName') }}</label
            ><Input id="knowledge-english" v-model="form.english" maxlength="160" />
          </div>
        </div>
        <div v-if="editor === 'base'" class="form-grid">
          <div class="field">
            <label for="knowledge-description">{{ key('chineseDescription') }}</label
            ><textarea id="knowledge-description" v-model="form.description" rows="4" />
          </div>
          <div class="field">
            <label for="knowledge-description-en">{{ key('englishDescription') }}</label
            ><textarea id="knowledge-description-en" v-model="form.englishDescription" rows="4" />
          </div>
        </div>
        <div v-else class="form-grid">
          <div class="field">
            <label for="knowledge-content">{{ key('chineseContent') }}</label
            ><textarea
              id="knowledge-content"
              v-model="form.content"
              rows="9"
              :placeholder="key('contentExample')"
            />
          </div>
          <div class="field">
            <label for="knowledge-content-en">{{ key('englishContent') }}</label
            ><textarea id="knowledge-content-en" v-model="form.englishContent" rows="9" />
          </div>
        </div>
        <div class="row">
          <Checkbox id="knowledge-fail" v-model="failNext" /><label for="knowledge-fail">{{
            key('simulateFailure')
          }}</label>
        </div>
      </form>
      <template #footer
        ><Button variant="outline" @click="closeEditor(false)">{{ key('cancel') }}</Button
        ><Button form="knowledge-editor" type="submit" :disabled="saving || !canEdit">{{
          key(editor === 'document' ? 'addToQueue' : 'save')
        }}</Button></template
      >
    </Modal>
    <Modal
      :open="Boolean(archiveTarget)"
      :title="key(archiveItem?.archived ? 'restore' : 'archive')"
      :description="key('archiveConfirm')"
      @update:open="archiveTarget = null"
      ><p class="mono">{{ archiveTarget?.id }}</p>
      <template #footer
        ><Button variant="outline" @click="archiveTarget = null">{{ key('cancel') }}</Button
        ><Button :disabled="!canEdit" @click="archive">{{ key('confirm') }}</Button></template
      ></Modal
    >
  </section>
</template>

<style scoped>
.knowledge-page {
  min-width: 0;
  padding-bottom: 72px;
}
.collection-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(330px, 100%), 1fr));
  gap: 20px;
}
.collection {
  display: flex;
  flex-direction: column;
  padding: 24px;
  gap: 14px;
}
.collection h2 {
  font-size: 19px;
  line-height: 1.5;
  margin: 2px 0;
}
.collection h2 button {
  text-align: start;
  overflow-wrap: anywhere;
}
.collection > p {
  margin: 0;
  line-height: 1.7;
  color: var(--foreground-muted);
}
.collection .row {
  justify-content: space-between;
}
.collection-bottom {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: auto;
  padding-top: 12px;
  border-top: 1px solid var(--border-default);
  gap: 12px;
}
.base-summary {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 24px;
}
.base-summary .callout {
  display: flex;
  gap: 10px;
  align-items: center;
}
.document-panel {
  padding: 20px;
}
.document-panel .toolbar:first-child {
  justify-content: space-between;
}
select,
textarea {
  border: 1px solid var(--border-default);
  border-radius: 7px;
  padding: 8px 12px;
  background: var(--surface-panel);
  color: var(--foreground-primary);
  font: inherit;
  min-height: 38px;
}
textarea {
  width: 100%;
  resize: vertical;
}
select:focus-visible,
textarea:focus-visible,
.tab:focus-visible,
.link-button:focus-visible {
  outline: 2px solid var(--action-primary);
  outline-offset: 3px;
}
.toolbar > input {
  max-width: 420px;
}
.pagination {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  padding-top: 18px;
}
.search-workspace {
  padding: 28px;
}
.search-workspace > label {
  display: block;
  font-weight: 600;
  margin-bottom: 12px;
}
.search-entry {
  display: flex;
  align-items: center;
  gap: 12px;
}
.search-entry > svg {
  color: var(--foreground-muted);
  flex-shrink: 0;
}
.search-entry input {
  height: 46px;
}
.search-scope,
.suggestions {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  margin-top: 18px;
  font-size: 13px;
}
.search-scope select {
  min-width: 190px;
}
.suggestions button {
  border-radius: 5px;
  background: var(--action-soft);
  padding: 4px 10px;
}
.search-intro {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  padding: 54px 24px;
  color: var(--foreground-muted);
  gap: 12px;
}
.search-intro h2 {
  font-size: 20px;
  color: var(--foreground-primary);
}
.search-intro p {
  max-width: 540px;
  line-height: 1.7;
}
.search-results {
  max-width: 1100px;
}
.search-result {
  padding: 24px 4px;
  border-bottom: 1px solid var(--border-default);
}
.result-source {
  display: flex;
  gap: 10px;
  align-items: center;
  font-size: 13px;
  flex-wrap: wrap;
}
.search-result h3 {
  font-size: 18px;
  margin: 12px 0;
}
.fragment {
  line-height: 1.85;
  margin: 12px 0 18px;
  overflow-wrap: anywhere;
}
mark {
  background: var(--action-soft);
  color: var(--action-primary);
  border-radius: 2px;
}
.source-meta {
  display: flex;
  align-items: center;
  gap: 16px;
  flex-wrap: wrap;
}
.document-reader {
  max-height: 53vh;
  overflow-y: auto;
  padding: 8px 2px;
}
.document-reader section {
  padding: 20px;
  border-left: 3px solid transparent;
  border-bottom: 1px solid var(--border-default);
}
.document-reader h3 {
  font-size: 17px;
}
.document-reader p {
  line-height: 1.95;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  margin: 14px 0;
}
.document-reader .selected-evidence {
  background: var(--action-soft);
  border-left-color: var(--action-primary);
}
.evidence-links {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  margin-top: 18px;
}
@media (max-width: 720px) {
  .base-summary {
    align-items: stretch;
    flex-direction: column;
  }
  .search-workspace {
    padding: 18px;
  }
  .search-entry {
    flex-wrap: wrap;
  }
  .search-entry input {
    flex: 1;
  }
  .search-entry > button {
    width: 100%;
  }
  .search-results .toolbar {
    align-items: flex-start;
  }
}
</style>
