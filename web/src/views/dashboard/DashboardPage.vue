<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'

import { dashboardApi } from '@/api/dashboard'
import AppIcon from '@/components/AppIcon.vue'
import PageHeader from '@/components/PageHeader.vue'
import { UiAlert, UiButton, UiSpin } from '@/components/ui'
import { useAsyncData } from '@/composables/useAsyncData'
import { useAuthStore } from '@/stores/auth'

import CurrentResult from './components/CurrentResult.vue'
import DraftWork from './components/DraftWork.vue'
import RecentRuns from './components/RecentRuns.vue'

const { t, locale } = useI18n()
const auth = useAuthStore()
const title = computed(() =>
  auth.displayName
    ? t('workbenchDashboard.welcome', { name: auth.displayName })
    : t('page.dashboard'),
)
const today = new Date()
const date = computed(() =>
  new Intl.DateTimeFormat(locale.value, { dateStyle: 'full' }).format(today),
)
const number = (value: number) => new Intl.NumberFormat(locale.value).format(value)
const { data: stats, loading, error, reload } = useAsyncData(dashboardApi.stats)

/**
 * 六个任务阶段。数量仅表示已有资产或运行记录，不能代表环节已通过。
 * 暂无聚合统计的环节展示操作入口，不用零值推断其完成情况。
 */
const pipeline = computed(
  () =>
    [
      {
        key: 'model',
        icon: 'ontology',
        step: t('appUi.model'),
        count: stats.value?.ontologies ?? 0,
        link: 'designer',
        hint: t('dashboard.goDesigner'),
      },
      {
        key: 'source',
        icon: 'datasource',
        step: t('menu.datasources'),
        count: stats.value?.datasources ?? 0,
        link: 'datasources',
        hint: t('appUi.sourceHint'),
      },
      {
        key: 'mapping',
        icon: 'modeling',
        step: t('appUi.mapping'),
        count: stats.value?.mappings ?? 0,
        link: 'mapping-wizard',
        hint: t('appUi.mappingHint'),
      },
      {
        key: 'execute',
        icon: 'extraction',
        step: t('page.extractionRuns'),
        count: stats.value?.runs ?? 0,
        link: 'extraction-runs',
        hint: t('dashboard.goExtractionRuns'),
      },
      {
        key: 'explore',
        icon: 'graph',
        step: t('page.graphBrowse'),
        count: stats.value?.result_set_count ?? 0,
        link: 'graph-browse',
        hint: t('dashboard.goGraphBrowse'),
      },
      {
        key: 'govern',
        icon: 'governance',
        step: t('appUi.govern'),
        count: null,
        link: 'graph-reports',
        hint: t('appUi.governHint'),
      },
    ] as const,
)

/** 资产总览：仅指向已登录角色可访问的现有列表。 */
const assets = computed(() => [
  {
    key: 'entityTypes',
    label: t('dashboard.entityTypes'),
    value: stats.value?.entity_types ?? 0,
    link: 'entity-types',
  },
  {
    key: 'relationTypes',
    label: t('dashboard.relationTypes'),
    value: stats.value?.relation_types ?? 0,
    link: 'relation-types',
  },
  {
    key: 'domains',
    label: t('dashboard.domains'),
    value: stats.value?.domains ?? 0,
    link: 'domains',
  },
  {
    key: 'ontologies',
    label: t('dashboard.ontologies'),
    value: stats.value?.ontologies ?? 0,
    link: 'ontologies',
  },
  {
    key: 'datasources',
    label: t('dashboard.datasources'),
    value: stats.value?.datasources ?? 0,
    link: 'datasources',
  },
  {
    key: 'mappings',
    label: t('dashboard.mappings'),
    value: stats.value?.mappings ?? 0,
    link: 'mapping-wizard',
  },
  {
    key: 'runs',
    label: t('dashboard.runs'),
    value: stats.value?.runs ?? 0,
    link: 'extraction-runs',
  },
])

const hasIssues = computed(
  () =>
    (stats.value && (stats.value.quarantine_count > 0 || stats.value.unpublished_count > 0)) ||
    false,
)
</script>

<template>
  <section class="dashboard">
    <PageHeader :title="title" :description="t('dashboard.description')">
      <template #actions>
        <span class="dashboard-date">{{ date }}</span>
        <RouterLink :to="{ name: 'ontologies' }">
          <UiButton type="primary">{{ t('page.ontologies') }}</UiButton>
        </RouterLink>
      </template>
    </PageHeader>
    <UiAlert v-if="error" type="error" :title="error">
      <UiButton size="small" @click="reload">{{ t('dashboard.retry') }}</UiButton>
    </UiAlert>
    <UiSpin v-else-if="loading" :show="true">
      <div class="loading-state" role="status">{{ t('common.loading') }}</div>
    </UiSpin>
    <template v-else-if="stats">
      <nav class="pipeline-panel panel" :aria-label="t('dashboard.overview')">
        <header class="panel-heading">
          <h2>{{ t('workbenchDashboard.pipeline') }}</h2>
          <span class="scope-note">{{ t('workbenchDashboard.pipelineHint') }}</span>
        </header>
        <ol class="pipeline">
          <li v-for="(item, index) in pipeline" :key="item.key" class="pipe-cell">
            <RouterLink
              :to="{ name: item.link }"
              class="pipe-step"
              :class="{ empty: item.count === 0 }"
            >
              <span class="pipe-icon"><AppIcon :name="item.icon" /></span>
              <span class="pipe-no mono">{{ String(index + 1).padStart(2, '0') }}</span>
              <span class="pipe-name">{{ item.step }}</span>
              <span v-if="item.count !== null" class="pipe-count mono">{{
                number(item.count)
              }}</span>
              <span v-else class="pipe-action">{{ t('dashboard.open') }}</span>
            </RouterLink>
          </li>
        </ol>
      </nav>
      <div class="console-grid">
        <div class="dashboard-primary">
          <DraftWork
            :total="stats.unpublished_count"
            :asset-count="stats.entity_types + stats.relation_types + stats.ontologies"
          />
          <CurrentResult
            v-if="stats.current_graph_id !== null"
            :graph-id="stats.current_graph_id"
          />
          <section v-else class="observation-panel panel">
            <header class="panel-heading">
              <h2>{{ t('dashboard.currentGraph') }}</h2>
            </header>
            <div class="result-empty">
              <strong>{{ t('dashboard.none') }}</strong>
              <p>{{ t('dashboard.noCurrentGraph') }}</p>
            </div>
            <div class="continue-work">
              <p>{{ t('appUi.startHint') }}</p>
              <RouterLink :to="{ name: 'designer' }"
                ><UiButton type="primary">{{ t('dashboard.goDesigner') }}</UiButton></RouterLink
              >
            </div>
          </section>
        </div>
        <aside class="dashboard-secondary">
          <section class="attention-panel panel">
            <header class="panel-heading">
              <h2>{{ t('dashboard.issues') }}</h2>
              <AppIcon name="governance" />
            </header>
            <div v-if="!hasIssues" class="empty-ok">{{ t('appUi.noPending') }}</div>
            <div v-else class="issue-list">
              <article v-if="stats.unpublished_count" class="attention-item">
                <span class="attention-count mono">{{ number(stats.unpublished_count) }}</span>
                <div class="attention-copy">
                  <h3>
                    {{ t('dashboard.draftResources', { count: number(stats.unpublished_count) }) }}
                  </h3>
                  <p>{{ t('assetStudio.draftScope') }}</p>
                </div>
              </article>
              <RouterLink
                v-if="stats.quarantine_count"
                :to="{ name: 'extraction-runs' }"
                class="attention-item"
              >
                <span class="attention-count mono">{{ number(stats.quarantine_count) }}</span>
                <div class="attention-copy">
                  <h3>
                    {{ t('dashboard.quarantineCount', { count: number(stats.quarantine_count) }) }}
                  </h3>
                  <p>{{ t('dashboard.quarantineHint') }}</p>
                </div>
              </RouterLink>
            </div>
            <p class="state-note">{{ t('workbenchDashboard.validationNote') }}</p>
            <div class="attention-actions">
              <RouterLink :to="{ name: 'extraction-runs' }">{{
                t('dashboard.goExtractionRuns')
              }}</RouterLink>
              <RouterLink :to="{ name: 'graph-reports' }">{{
                t('dashboard.goGraphReports')
              }}</RouterLink>
            </div>
          </section>
          <RecentRuns :total="stats.runs" />
          <section class="asset-panel panel">
            <header class="panel-heading">
              <h2>{{ t('dashboard.assets') }}</h2>
            </header>
            <div class="asset-grid">
              <RouterLink
                v-for="item in assets"
                :key="item.key"
                :to="{ name: item.link }"
                class="asset"
              >
                <span class="card-label">{{ item.label }}</span
                ><span class="asset-value mono">{{ number(item.value) }}</span>
              </RouterLink>
            </div>
            <div class="aggregate-readouts">
              <div class="readout">
                <span>{{ t('dashboard.resultSets') }}</span
                ><strong class="metric mono">{{ number(stats.result_set_count) }}</strong>
              </div>
              <div class="readout">
                <span>{{ t('dashboard.quarantine') }}</span
                ><strong class="metric mono">{{ number(stats.quarantine_count) }}</strong>
              </div>
            </div>
          </section>
        </aside>
      </div>
    </template>
  </section>
</template>

<style src="./dashboard.css"></style>
