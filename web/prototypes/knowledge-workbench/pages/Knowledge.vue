<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'

import Badge from '../components/Badge.vue'
import Icon from '../components/Icon.vue'
import type { DataMode } from '../data'

withDefaults(defineProps<{ canWrite?: boolean; dataMode: DataMode }>(), { canWrite: true })
const emit = defineEmits<{ notify: [message: string] }>()
const { t, locale } = useI18n()
const base = ref(1)
const tab = ref('documents')
const query = ref('')
const selected = ref(1)
const searchQuery = ref('')
const searched = ref(false)
const bases = [
  { id: 1, key: 'institution', icon: 'book' },
  { id: 2, key: 'delivery', icon: 'folder' },
  { id: 3, key: 'operations', icon: 'governance' },
]
const documents = [
  {
    id: 1,
    base: 1,
    zh: '供应商准入资质与年度复核作业指引.md',
    en: 'Supplier qualification and annual review.md',
    status: 'SUCCESS',
    revision: 3,
    generation: 3,
    activeGeneration: 3,
    chunks: 48,
    keyword: true,
    vector: 'STALE',
  },
  {
    id: 2,
    base: 1,
    zh: '企业语义资产命名与标识管理规范.md',
    en: 'Semantic asset naming and identification.md',
    status: 'SUCCESS',
    revision: 2,
    generation: 2,
    activeGeneration: 2,
    chunks: 32,
    keyword: true,
    vector: 'READY',
  },
  {
    id: 3,
    base: 1,
    zh: '采购合同交付验收与缺陷整改流程.txt',
    en: 'Contract acceptance and defect remediation.txt',
    status: 'PARTIAL',
    revision: 1,
    generation: 1,
    activeGeneration: 1,
    chunks: 18,
    keyword: true,
    vector: 'NOT_CONFIGURED',
  },
  {
    id: 4,
    base: 1,
    zh: '组织机构历史编码与新编码对照.csv',
    en: 'Organization identifier crosswalk.csv',
    status: 'FAILED',
    revision: 2,
    generation: 2,
    activeGeneration: 1,
    chunks: 26,
    keyword: true,
    vector: 'NOT_CONFIGURED',
  },
  {
    id: 5,
    base: 1,
    zh: '专业资格证书有效期核查清单.csv',
    en: 'Certificate validity checklist.csv',
    status: 'QUEUED',
    revision: 1,
    generation: 1,
    activeGeneration: null,
    chunks: null,
    keyword: false,
    vector: 'NOT_RUN',
  },
  {
    id: 6,
    base: 1,
    zh: '员工入职与岗位资格核验流程.md',
    en: 'Employment and qualification checks.md',
    status: 'RUNNING',
    revision: 1,
    generation: 1,
    activeGeneration: null,
    chunks: null,
    keyword: false,
    vector: 'INDEXING',
  },
  {
    id: 7,
    base: 2,
    zh: '项目参与记录与阶段职责登记手册.md',
    en: 'Project participation handbook.md',
    status: 'SUCCESS',
    revision: 4,
    generation: 4,
    activeGeneration: 4,
    chunks: 62,
    keyword: true,
    vector: 'READY',
  },
  {
    id: 8,
    base: 2,
    zh: '项目验收里程碑检查项.csv',
    en: 'Acceptance milestones.csv',
    status: 'SUCCESS',
    revision: 2,
    generation: 2,
    activeGeneration: 2,
    chunks: 29,
    keyword: true,
    vector: 'READY',
  },
  {
    id: 9,
    base: 3,
    zh: '抽取运行与隔离记录排查手册.md',
    en: 'Extraction and quarantine troubleshooting.md',
    status: 'SUCCESS',
    revision: 3,
    generation: 3,
    activeGeneration: 3,
    chunks: 57,
    keyword: true,
    vector: 'READY',
  },
  {
    id: 10,
    base: 3,
    zh: '数据源结构快照与变更记录.csv',
    en: 'Source metadata change log.csv',
    status: 'PARTIAL',
    revision: 2,
    generation: 2,
    activeGeneration: 2,
    chunks: 120,
    keyword: true,
    vector: 'STALE',
  },
]
const name = (document: (typeof documents)[number]) =>
  locale.value === 'en-US' ? document.en : document.zh
const visible = computed(() =>
  documents.filter(
    (document) =>
      document.base === base.value &&
      name(document).toLowerCase().includes(query.value.toLowerCase()),
  ),
)
const selectedDocument = computed(() =>
  visible.value.find((document) => document.id === selected.value),
)
const searchResults = computed(() =>
  documents.filter(
    (document) =>
      document.base === base.value &&
      document.keyword &&
      [name(document), t(`knowledge.excerpt${document.id}Body`)].some((value) =>
        value.toLowerCase().includes(searchQuery.value.trim().toLowerCase()),
      ),
  ),
)
watch(base, () => {
  query.value = ''
  selected.value = documents.find((document) => document.base === base.value)?.id || 0
  searched.value = false
})
const upload = ref<HTMLDialogElement | null>(null)
function searchDocument() {
  if (!selectedDocument.value) return
  searchQuery.value = name(selectedDocument.value).split('.')[0] || ''
  tab.value = 'search'
  searched.value = true
}
function openDocument(id: number) {
  selected.value = id
  tab.value = 'documents'
}
function uploadDemo() {
  upload.value?.close()
  emit('notify', t('knowledge.uploadBoundary'))
}
</script>
<template>
  <section class="knowledge-page">
    <header class="page-heading">
      <div>
        <div class="eyebrow">{{ t('knowledge.eyebrow') }}</div>
        <h1>{{ t('page.knowledge') }}</h1>
        <p>{{ t('knowledge.subtitle') }}</p>
      </div>
      <button class="button button-primary" :disabled="!canWrite" @click="upload?.showModal()">
        <Icon name="plus" :size="17" />{{ t('knowledge.upload') }}
      </button>
    </header>
    <div v-if="dataMode === 'REFERENCE'" class="state-surface">
      <div class="state-icon"><Icon name="book" :size="28" /></div>
      <h2>{{ t('knowledge.referenceEmpty') }}</h2>
      <p>{{ t('knowledge.referenceEmptyHint') }}</p>
    </div>
    <div v-else class="knowledge-workspace">
      <aside class="knowledge-collections">
        <header>
          <h2>{{ t('knowledge.collections') }}</h2>
          <span class="tiny-count">{{ bases.length }}</span>
        </header>
        <button
          v-for="item in bases"
          :key="item.id"
          :class="{ selected: base === item.id }"
          @click="base = item.id"
        >
          <span class="collection-icon"><Icon :name="item.icon" :size="22" /></span
          ><strong>{{ t(`knowledge.base${item.key}`) }}</strong
          ><small>{{
            t('knowledge.documentCount', {
              count: documents.filter((document) => document.base === item.id).length,
            })
          }}</small
          ><span class="collection-shared"
            ><Icon name="globe" :size="12" />{{ t('knowledge.shared') }}</span
          >
        </button>
        <div class="knowledge-capability-note">
          <Icon name="file" :size="18" /><strong>{{ t('knowledge.formats') }}</strong
          ><span>{{ t('knowledge.formatsHint') }}</span>
        </div>
      </aside>
      <div class="knowledge-body">
        <header class="knowledge-base-heading">
          <div>
            <h2>{{ t(`knowledge.base${bases.find((item) => item.id === base)?.key}`) }}</h2>
            <span>{{ t('knowledge.activeIndex') }}</span>
          </div>
          <Badge code="ACTIVE" />
        </header>
        <nav class="index-tabs" :aria-label="t('knowledge.views')">
          <button
            v-for="item in ['documents', 'tasks', 'search']"
            :key="item"
            :class="{ active: tab === item }"
            @click="tab = item"
          >
            {{ t(`knowledge.tab${item}`)
            }}<span v-if="item === 'documents'">{{ visible.length }}</span>
          </button>
        </nav>
        <template v-if="tab !== 'search'">
          <div class="asset-filters">
            <label class="search-input"
              ><Icon name="search" :size="17" /><span class="sr-only">{{
                t('knowledge.searchFiles')
              }}</span
              ><input v-model="query" :placeholder="t('knowledge.searchFiles')" /></label
            ><span class="subtle-label">{{ t('knowledge.indexHint') }}</span>
          </div>
          <div class="knowledge-document-layout" :class="{ 'with-reader': !!selectedDocument }">
            <div class="document-index">
              <table class="operations-table document-table">
                <thead>
                  <tr>
                    <th>{{ t('knowledge.document') }}</th>
                    <th>{{ t('knowledge.processing') }}</th>
                    <th>
                      {{
                        t(
                          tab === 'tasks'
                            ? 'knowledge.activeGeneration'
                            : 'knowledge.availableIndex',
                        )
                      }}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr
                    v-for="document in visible"
                    :key="document.id"
                    :class="{ selected: selected === document.id }"
                  >
                    <td>
                      <button class="document-name" @click="selected = document.id">
                        <Icon name="file" :size="18" /><span
                          >{{ name(document)
                          }}<small class="mono">{{
                            t('knowledge.documentMeta', {
                              revision: document.revision,
                              chunks:
                                document.chunks === null ? t('common.unknown') : document.chunks,
                            })
                          }}</small></span
                        >
                      </button>
                    </td>
                    <td>
                      <Badge :code="document.status" /><small class="mono">{{
                        t('knowledge.processingGeneration', { generation: document.generation })
                      }}</small>
                    </td>
                    <td>
                      <span class="index-availability" :class="{ unavailable: !document.keyword }"
                        ><span class="status-dot"></span
                        >{{
                          t(document.keyword ? 'knowledge.keywordReady' : 'knowledge.noIndex', {
                            generation: document.activeGeneration,
                          })
                        }}</span
                      ><small>{{ t(`knowledge.vector${document.vector}`) }}</small>
                      <small
                        v-if="
                          document.activeGeneration !== null &&
                          document.activeGeneration < document.generation
                        "
                        class="index-retained"
                        >{{ t('knowledge.previousGenerationRetained') }}</small
                      >
                    </td>
                  </tr>
                  <tr v-if="!visible.length">
                    <td colspan="3" class="table-empty">{{ t('state.empty') }}</td>
                  </tr>
                </tbody>
              </table>
              <div class="document-retention-note">
                <Icon name="link" :size="16" /><span>{{ t('knowledge.retention') }}</span>
              </div>
            </div>
            <aside v-if="selectedDocument" class="document-reader">
              <div class="inspector-kicker">
                <span><Icon name="file" :size="15" />{{ t('knowledge.original') }}</span
                ><button class="icon-button" :aria-label="t('action.close')" @click="selected = 0">
                  <Icon name="close" :size="16" />
                </button>
              </div>
              <h3>{{ name(selectedDocument) }}</h3>
              <div class="reader-context">
                <code>{{ `r${selectedDocument.revision}` }}</code
                ><span>{{ t('knowledge.lines') }}</span>
              </div>
              <div class="reader-generation-context">
                {{
                  t('knowledge.generationContext', {
                    generation: selectedDocument.generation,
                    active:
                      selectedDocument.activeGeneration === null
                        ? t('common.unknown')
                        : selectedDocument.activeGeneration,
                  })
                }}
              </div>
              <div class="reader-content">
                <span class="reader-line-number mono">{{ t('knowledge.lineEight') }}</span>
                <h4>{{ t(`knowledge.excerpt${selectedDocument.id}Title`) }}</h4>
                <p v-if="selectedDocument.id === 1">
                  {{ t('knowledge.excerptBefore')
                  }}<mark>{{ t('knowledge.excerptHighlight') }}</mark
                  >{{ t('knowledge.excerptAfter') }}
                </p>
                <p>{{ t(`knowledge.excerpt${selectedDocument.id}Body`) }}</p>
              </div>
              <div class="reader-source-label">
                <Icon name="link" :size="15" />{{ t('knowledge.sourceTruth') }}
              </div>
              <button class="button" @click="searchDocument">
                {{ t('knowledge.searchThis') }}<Icon name="arrow" :size="15" />
              </button>
            </aside>
          </div>
        </template>
        <div v-else class="knowledge-search-view">
          <div class="knowledge-search-intro">
            <Icon name="search" :size="25" />
            <h3>{{ t('knowledge.searchTitle') }}</h3>
            <p>{{ t('knowledge.searchScope') }}</p>
          </div>
          <form class="knowledge-query" @submit.prevent="searched = true">
            <label for="knowledge-query" class="sr-only">{{ t('knowledge.question') }}</label
            ><input
              id="knowledge-query"
              v-model="searchQuery"
              :placeholder="t('knowledge.question')"
            /><button class="button button-primary">
              {{ t('knowledge.keywordSearch') }}<Icon name="arrow" :size="16" />
            </button>
          </form>
          <div class="knowledge-search-mode">
            <Badge code="KEYWORD" :dot="false" /><span>{{
              t('knowledge.semanticUnavailable')
            }}</span>
          </div>
          <template v-if="searched"
            ><div class="search-result-heading">
              <h3>{{ t('knowledge.resultCount', { count: searchResults.length }) }}</h3>
              <span>{{ t('knowledge.demoSearch') }}</span>
            </div>
            <button
              v-for="(document, index) in searchResults"
              :key="document.id"
              class="knowledge-search-result"
              @click="openDocument(document.id)"
            >
              <span class="search-reference-number mono">{{ index + 1 }}</span>
              <div>
                <strong>{{ name(document) }}</strong>
                <p>
                  {{ t(`knowledge.excerpt${document.id}Body`) }}
                </p>
                <small>{{ t('knowledge.searchReference', { revision: document.revision }) }}</small>
              </div>
              <Icon name="arrow" :size="18" />
            </button>
            <p v-if="!searchResults.length" class="table-empty">{{ t('state.empty') }}</p></template
          >
          <div v-else class="search-ready-hint">
            <Icon name="book" :size="20" /><span>{{ t('knowledge.searchReady') }}</span>
          </div>
        </div>
      </div>
    </div>
    <dialog ref="upload" class="upload-dialog" :aria-label="t('knowledge.upload')">
      <header class="dialog-heading">
        <h2>{{ t('knowledge.upload') }}</h2>
        <button class="icon-button" :aria-label="t('action.close')" @click="upload?.close()">
          <Icon name="close" />
        </button>
      </header>
      <div class="upload-example">
        <Icon name="file" :size="34" /><strong>{{ t('knowledge.formats') }}</strong>
        <p>{{ t('knowledge.uploadHint') }}</p>
        <div class="upload-file-example">
          <Icon name="file" :size="21" /><span
            >{{ t('knowledge.exampleFile') }}<small>{{ t('knowledge.exampleSize') }}</small></span
          ><Badge code="QUEUED" />
        </div>
      </div>
      <footer class="dialog-footer">
        <button class="button" @click="upload?.close()">{{ t('action.cancel') }}</button
        ><button class="button button-primary" :disabled="!canWrite" @click="uploadDemo">
          {{ t('knowledge.uploadDemo') }}
        </button>
      </footer>
    </dialog>
  </section>
</template>
