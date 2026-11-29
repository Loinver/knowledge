<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

import Badge from '../components/Badge.vue'
import Icon from '../components/Icon.vue'
import StateSurface from '../components/StateSurface.vue'
import type { DataMode, PageId, ViewState } from '../data'
import { assetsFor, denseRuns, localized, referenceRuns, statsFor } from '../data'

const props = defineProps<{ dataMode: DataMode; state: ViewState }>()
const emit = defineEmits<{
  navigate: [page: PageId, selection?: number]
  retry: []
  notify: [message: string]
}>()
const { t, locale } = useI18n()
const stats = computed(() => statsFor(props.dataMode))
const assets = computed(() => assetsFor(props.dataMode))
const drafts = computed(() => assets.value.filter((asset) => asset.status === 'DRAFT'))
const violations = computed(() => assets.value.filter((asset) => asset.validation === 'VIOLATION'))
const runs = computed(() => (props.dataMode === 'REFERENCE' ? referenceRuns : denseRuns))
const current = computed(() => runs.value.find((run) => run.current)!)
const number = (value: number) => new Intl.NumberFormat(locale.value).format(value)
const stages: Array<{ page: PageId; icon: string; key: string }> = [
  { page: 'assets', icon: 'ontology', key: 'types' },
  { page: 'designer', icon: 'modeling', key: 'ontologies' },
  { page: 'sources', icon: 'datasource', key: 'sources' },
  { page: 'mapping', icon: 'extraction', key: 'mappings' },
  { page: 'runs', icon: 'clock', key: 'runs' },
  { page: 'graph', icon: 'graph', key: 'graphs' },
]
const countFor = (key: string) => stats.value[key as keyof ReturnType<typeof statsFor>]
function openInventory(page: PageId, key: string): void {
  if (key === 'relations' || key === 'domains') {
    emit('notify', t('prototype.notDesigned', { page: t(`inventory.${key}`) }))
    return
  }
  emit('navigate', page)
}
</script>

<template>
  <section class="dashboard-page page-scroll">
    <header class="page-heading dashboard-heading">
      <div>
        <div class="eyebrow">{{ t('dashboard.eyebrow') }}</div>
        <h1>{{ t('dashboard.title') }}</h1>
        <p>{{ t('dashboard.subtitle') }}</p>
      </div>
      <span class="dashboard-date">{{ t('dashboard.date') }}</span>
    </header>
    <StateSurface
      v-if="state !== 'READY'"
      :state="state"
      @retry="$emit('retry')"
      @clear="$emit('retry')"
    />
    <template v-else>
      <section class="workflow-strip" :aria-label="t('dashboard.chain')">
        <button
          v-for="(stage, index) in stages"
          :key="stage.page"
          @click="$emit('navigate', stage.page)"
        >
          <span class="stage-index mono">{{ String(index + 1).padStart(2, '0') }}</span
          ><span class="stage-content"
            ><strong>{{ t(`stage.${stage.page}`) }}</strong
            ><small>{{ t('dashboard.objectCount', { count: countFor(stage.key) }) }}</small></span
          ><Icon :name="stage.icon" :size="20" />
        </button>
      </section>

      <div class="dashboard-grid">
        <div class="dashboard-primary">
          <section class="current-result panel">
            <div class="panel-heading">
              <div class="section-label">
                <Icon name="graph" :size="18" />
                <h2>{{ t('dashboard.currentResult') }}</h2>
              </div>
              <span class="subtle-label">{{ t('dashboard.currentScope') }}</span>
            </div>
            <div class="result-identity">
              <div>
                <span class="result-key mono">{{
                  t('dashboard.graphNumber', { id: stats.graph })
                }}</span>
                <h3>{{ t('dashboard.enterpriseResult') }}</h3>
                <p>{{ t('dashboard.resultHint') }}</p>
              </div>
              <Badge :code="current.status" />
            </div>
            <div class="result-summary">
              <div>
                <strong class="mono">{{ number(stats.entities) }}</strong
                ><span>{{ t('dashboard.entities') }}</span>
              </div>
              <div>
                <strong class="mono">{{ number(stats.facts) }}</strong
                ><span>{{ t('dashboard.facts') }}</span>
              </div>
              <div>
                <strong class="mono">{{
                  current.quarantine === null ? t('common.unknown') : number(current.quarantine)
                }}</strong
                ><span>{{ t('dashboard.quarantine') }}</span>
              </div>
              <button class="button button-primary" @click="$emit('navigate', 'graph')">
                {{ t('dashboard.explore') }}<Icon name="arrow" :size="17" />
              </button>
            </div>
            <div class="provenance-line">
              <span
                ><Icon name="modeling" :size="15" />{{
                  t('dashboard.ontologyRevision', { revision: dataMode === 'REFERENCE' ? 1 : 3 })
                }}</span
              ><Icon name="chevron" :size="12" /><span
                ><Icon name="extraction" :size="15" />{{
                  t('dashboard.mappingRevision', { revision: current.mapping })
                }}</span
              ><Icon name="chevron" :size="12" /><button @click="$emit('navigate', 'runs')">
                {{ t('dashboard.runNumber', { id: current.id }) }}</button
              ><span class="provenance-fixed"
                ><Icon name="link" :size="13" />{{ t('dashboard.frozen') }}</span
              >
            </div>
          </section>

          <section class="continue-panel panel">
            <header class="panel-heading">
              <div class="section-label">
                <Icon name="edit" :size="18" />
                <h2>{{ t('dashboard.continue') }}</h2>
                <span class="tiny-count">{{ drafts.length }}</span>
              </div>
              <button class="text-button" @click="$emit('navigate', 'assets')">
                {{ t('dashboard.allDrafts') }}<Icon name="arrow" :size="14" />
              </button>
            </header>
            <div v-if="drafts.length" class="work-items">
              <button
                v-for="asset in drafts.slice(0, 2)"
                :key="asset.id"
                class="work-item"
                @click="$emit('navigate', 'assets', asset.id)"
              >
                <span class="work-item-icon"><Icon name="ontology" :size="19" /></span
                ><span class="work-item-copy"
                  ><strong>{{ localized(asset.label, locale) }}</strong
                  ><small
                    >{{ t(`domain.${asset.domain}`) }}<span class="inline-dot">·</span
                    >{{ asset.name }}</small
                  ></span
                ><Badge :code="asset.validation" :dot="false" /><Icon name="chevron" :size="17" />
              </button>
            </div>
            <div v-else class="inline-empty">
              <Icon name="check" :size="20" />
              <div>
                <strong>{{ t('dashboard.noDraft') }}</strong
                ><span>{{ t('dashboard.noDraftHint') }}</span>
              </div>
              <button class="text-button" @click="$emit('navigate', 'designer')">
                {{ t('action.openDesigner') }}<Icon name="arrow" :size="15" />
              </button>
            </div>
          </section>

          <section class="recent-runs panel">
            <header class="panel-heading">
              <div class="section-label">
                <Icon name="clock" :size="18" />
                <h2>{{ t('dashboard.latestRuns') }}</h2>
              </div>
              <button class="text-button" @click="$emit('navigate', 'runs')">
                {{ t('action.viewAll') }}<Icon name="arrow" :size="14" />
              </button>
            </header>
            <div v-for="run in runs.slice(0, 3)" :key="run.id" class="dashboard-run-row">
              <span class="run-marker" :class="`run-marker-${run.status.toLowerCase()}`"
                ><Icon :name="run.status === 'SUCCESS' ? 'check' : 'warning'" :size="15" /></span
              ><span class="dashboard-run-name"
                ><strong>{{ localized(run.name, locale) }}</strong
                ><small class="mono">{{ t('dashboard.runNumber', { id: run.id }) }}</small></span
              ><Badge :code="run.status" /><span class="run-duration mono">{{ run.duration }}</span
              ><button
                class="icon-button"
                :aria-label="t('run.open', { id: run.id })"
                @click="$emit('navigate', 'runs', run.id)"
              >
                <Icon name="arrow" :size="16" />
              </button>
            </div>
          </section>
        </div>

        <aside class="dashboard-secondary">
          <section class="attention-panel panel">
            <header class="panel-heading">
              <div class="section-label">
                <Icon name="warning" :size="18" />
                <h2>{{ t('dashboard.attention') }}</h2>
              </div>
              <span v-if="dataMode === 'DENSE'" class="attention-indicator">{{
                t('dashboard.attentionCount')
              }}</span>
            </header>
            <template v-if="dataMode === 'DENSE'"
              ><button class="attention-item danger-item" @click="$emit('navigate', 'runs')">
                <span class="attention-count mono">{{ t('dashboard.seven') }}</span>
                <div>
                  <strong>{{ t('dashboard.quarantineTitle') }}</strong>
                  <p>{{ t('dashboard.quarantineHint') }}</p>
                  <small
                    >{{ t('dashboard.quarantineAction') }}<Icon name="arrow" :size="13"
                  /></small>
                </div></button
              ><button class="attention-item warning-item" @click="$emit('navigate', 'assets')">
                <span class="attention-count mono">{{ violations.length }}</span>
                <div>
                  <strong>{{ t('dashboard.violationTitle') }}</strong>
                  <p>{{ t('dashboard.violationHint') }}</p>
                  <small
                    >{{ t('dashboard.violationAction') }}<Icon name="arrow" :size="13"
                  /></small>
                </div></button
              ><button class="attention-item" @click="$emit('navigate', 'sources')">
                <span class="attention-count mono">{{ t('dashboard.one') }}</span>
                <div>
                  <strong>{{ t('dashboard.sourceTitle') }}</strong>
                  <p>{{ t('dashboard.sourceHint') }}</p>
                  <small>{{ t('dashboard.sourceAction') }}<Icon name="arrow" :size="13" /></small>
                </div></button
            ></template>
            <div v-else class="attention-empty">
              <Icon name="check" :size="26" /><strong>{{ t('dashboard.noAttention') }}</strong>
              <p>{{ t('dashboard.notRunContext') }}</p>
              <button class="text-button" @click="$emit('navigate', 'designer')">
                {{ t('dashboard.viewValidation') }}<Icon name="arrow" :size="15" />
              </button>
            </div>
          </section>

          <section class="asset-inventory panel">
            <header class="panel-heading">
              <h2>{{ t('dashboard.inventory') }}</h2>
              <span class="subtle-label">{{ t('dashboard.inventoryHint') }}</span>
            </header>
            <button
              v-for="item in [
                { page: 'assets', key: 'types' },
                { page: 'assets', key: 'relations' },
                { page: 'assets', key: 'domains' },
                { page: 'designer', key: 'ontologies' },
                { page: 'sources', key: 'sources' },
                { page: 'mapping', key: 'mappings' },
              ]"
              :key="item.key"
              @click="openInventory(item.page as PageId, item.key)"
            >
              <span>{{ t(`inventory.${item.key}`) }}</span
              ><strong class="mono">{{ countFor(item.key) }}</strong
              ><Icon name="chevron" :size="14" />
            </button>
          </section>
          <div class="dashboard-knowledge-entry">
            <Icon name="book" :size="23" />
            <div>
              <strong>{{ t('dashboard.knowledgeTitle') }}</strong
              ><span>{{ t('dashboard.knowledgeHint') }}</span>
            </div>
            <button
              class="icon-button"
              :aria-label="t('page.knowledge')"
              @click="$emit('navigate', 'knowledge')"
            >
              <Icon name="arrow" :size="18" />
            </button>
          </div>
        </aside>
      </div>
    </template>
  </section>
</template>
