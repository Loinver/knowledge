<script setup lang="ts">
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Boxes,
  Braces,
  Check,
  ChevronRight,
  Clock3,
  Database,
  FileCode2,
  GitBranch,
  Network,
  Plus,
  ShieldCheck,
} from '@lucide/vue'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'

import { Button } from '@/components/ui/primitives/button'

import PageHeader from '../components/PageHeader.vue'
import StateSurface from '../components/StateSurface.vue'
import StatusBadge from '../components/StatusBadge.vue'
import { demo } from '../state'
import { records } from './assets/asset-state'
import { currentResult, integrationState } from './integration/integrationState'
import { checks, resultEntities } from './visual/model'
const { t, locale } = useI18n()
const router = useRouter()
const recent = computed(() => demo.assets.slice(0, 5))
const employeeDraft = computed(() =>
  demo.assets.some((asset) => asset.id === 'Employee' && asset.status === 'DRAFT'),
)
const stages = computed(() => [
  { icon: Boxes, key: 'assets', to: '/ontology/entity-types', value: demo.assets.length },
  {
    icon: GitBranch,
    key: 'ontology',
    to: '/ontology/ontologies',
    value: records.ontologies.length,
  },
  { icon: Database, key: 'source', to: '/datasources', value: integrationState.sources.length },
  { icon: Braces, key: 'mapping', to: '/extraction', value: 1 },
  { icon: Network, key: 'graph', to: '/graph', value: resultEntities().length },
])
const validationHint = computed(() => {
  const issues = checks().filter((check) => check.status === 'VIOLATION').length
  const pending = checks().filter((check) => check.status === 'NOT_RUN').length
  return t(
    issues
      ? 'p.dashboard.reviewViolation'
      : pending
        ? 'p.dashboard.reviewNotRun'
        : 'p.dashboard.reviewComplete',
    { count: issues || pending },
  )
})
const resultHint = computed(() =>
  t('p.dashboard.runHint', {
    accepted: currentResult.value?.accepted ?? 0,
    failed: currentResult.value?.failed ?? 0,
    run: currentResult.value?.id ?? '',
  }),
)
const go = (path: string) => router.push(path)
const date = computed(() =>
  new Intl.DateTimeFormat(locale.value, {
    month: 'long',
    day: 'numeric',
    weekday: 'long',
    timeZone: 'Asia/Shanghai',
  }).format(new Date('2026-11-29T10:00:00+08:00')),
)
</script>
<template>
  <div class="page dashboard-page">
    <PageHeader :title="t('p.dashboard.greeting')" :description="t('p.dashboard.description')"
      ><span class="dashboard-date">{{ date }}</span
      ><Button @click="go('/ontology/ontologies?create=1')"
        ><Plus />{{ t('p.dashboard.newOntology') }}</Button
      ></PageHeader
    >
    <StateSurface>
      <div class="overview-strip">
        <span class="overview-label"
          ><span class="connection-dot" />{{ t('p.dashboard.overview') }}</span
        ><span>{{ t('p.dashboard.updated') }}</span
        ><span class="sample-label">{{ t('p.brand.sample') }}</span>
      </div>
      <div class="journey-strip">
        <template v-for="(stage, index) in stages" :key="stage.key"
          ><button class="journey-stage" @click="go(stage.to)">
            <span class="journey-icon"><component :is="stage.icon" :size="19" /></span
            ><span
              ><small>{{ t(`p.dashboard.stage.${stage.key}`) }}</small
              ><strong
                >{{ stage.value }}<span>{{ t(`p.dashboard.unit.${stage.key}`) }}</span></strong
              ></span
            ><ArrowUpRight class="stage-link" :size="14" /></button
          ><ChevronRight v-if="index < stages.length - 1" class="stage-chevron" :size="17"
        /></template>
      </div>
      <div class="dashboard-grid">
        <div class="dashboard-primary">
          <section class="continue-section">
            <div class="section-heading">
              <h2>{{ t('p.dashboard.continue') }}</h2>
              <span class="muted">{{ t('p.dashboard.continueHint') }}</span>
            </div>
            <div class="continue-grid">
              <button
                class="continue-item featured"
                @click="go('/ontology/designer?ontology=onto-enterprise')"
              >
                <div class="continue-top">
                  <span class="icon-box"><GitBranch :size="20" /></span
                  ><StatusBadge status="DRAFT" />
                </div>
                <h3>{{ t('p.dashboard.ontologyName') }}</h3>
                <p>{{ t('p.dashboard.ontologyHint') }}</p>
                <div class="continue-footer">
                  <span><Clock3 :size="13" />{{ t('p.dashboard.recentTime') }}</span
                  ><span class="continue-cta"
                    >{{ t('p.dashboard.openDesigner') }}<ArrowRight :size="15"
                  /></span>
                </div>
              </button>
              <button class="continue-item" @click="go('/extraction')">
                <div class="continue-top">
                  <span class="icon-box violet"><Braces :size="20" /></span
                  ><StatusBadge status="DRAFT" />
                </div>
                <h3>{{ t('p.dashboard.mappingName') }}</h3>
                <p>{{ t('p.dashboard.mappingHint') }}</p>
                <div class="mapping-mini-progress">
                  <span /><span /><span /><span class="remaining" />
                </div>
                <div class="continue-footer">
                  <span>{{ t('p.dashboard.mappingProgress') }}</span
                  ><span class="continue-cta"
                    >{{ t('p.dashboard.continueMapping') }}<ArrowRight :size="15"
                  /></span>
                </div>
              </button>
            </div>
          </section>
          <section class="recent-section">
            <div class="section-heading">
              <h2>{{ t('p.dashboard.recentAssets') }}</h2>
              <Button variant="ghost" size="sm" @click="go('/ontology/entity-types')"
                >{{ t('p.common.viewAll') }}<ArrowUpRight
              /></Button>
            </div>
            <div class="panel table-wrap">
              <table class="data-table recent-table">
                <thead>
                  <tr>
                    <th>{{ t('p.common.name') }}</th>
                    <th>{{ t('p.common.status') }}</th>
                    <th>{{ t('p.common.version') }}</th>
                    <th>{{ t('p.common.updated') }}</th>
                    <th class="row-action-heading">
                      <span class="sr-only">{{ t('p.common.open') }}</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="asset in recent" :key="asset.id">
                    <td>
                      <RouterLink class="asset-name-cell" :to="`/ontology/entity-types/${asset.id}`"
                        ><span class="table-type-icon"><Boxes :size="16" /></span
                        ><span
                          ><strong>{{ locale === 'zh-CN' ? asset.label : asset.enLabel }}</strong
                          ><small>{{ asset.name }}</small></span
                        ></RouterLink
                      >
                    </td>
                    <td><StatusBadge :status="asset.status" /></td>
                    <td class="mono">{{ `v${asset.version}` }}</td>
                    <td class="muted">
                      <span>{{
                        new Intl.DateTimeFormat(locale, {
                          month: '2-digit',
                          day: '2-digit',
                        }).format(new Date(asset.updated))
                      }}</span>
                    </td>
                    <td>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        :aria-label="`${t('p.common.open')} ${asset.label}`"
                        @click="go(`/ontology/entity-types/${asset.id}`)"
                        ><ArrowUpRight
                      /></Button>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>
          <section class="knowledge-entry">
            <div class="icon-box"><BookOpen :size="22" /></div>
            <div>
              <h3>{{ t('p.dashboard.searchTitle') }}</h3>
              <p>{{ t('p.dashboard.searchHint') }}</p>
            </div>
            <Button variant="outline" @click="go('/knowledge-bases/kb-manufacturing/search')"
              >{{ t('p.dashboard.searchAction') }}<ArrowRight
            /></Button>
          </section>
        </div>
        <aside class="dashboard-secondary">
          <section class="attention-section">
            <div class="section-heading">
              <h2>{{ t('p.dashboard.attention') }}</h2>
              <span class="count-badge">{{ 1 + Number(employeeDraft) }}</span>
            </div>
            <div class="attention-panel">
              <button class="attention-item" @click="go('/graph/reports')">
                <span class="attention-icon warning"><ShieldCheck :size="17" /></span
                ><span
                  ><strong>{{ validationHint }}</strong
                  ><small>{{ t('p.dashboard.issueOneHint') }}</small
                  ><em>{{ t('p.dashboard.viewIssues') }}<ArrowRight :size="13" /></em
                ></span></button
              ><button
                v-if="employeeDraft"
                class="attention-item"
                @click="go('/ontology/entity-types/Employee')"
              >
                <span class="attention-icon"><Boxes :size="17" /></span
                ><span
                  ><strong>{{ t('p.dashboard.issueTwo') }}</strong
                  ><small>{{ t('p.dashboard.issueTwoHint') }}</small
                  ><em>{{ t('p.dashboard.reviewAsset') }}<ArrowRight :size="13" /></em
                ></span>
              </button>
            </div>
          </section>
          <section class="activity-section">
            <div class="section-heading">
              <h2>{{ t('p.dashboard.activity') }}</h2>
              <Button
                variant="ghost"
                size="icon-sm"
                :aria-label="t('p.dashboard.viewRun')"
                @click="go('/extraction/runs')"
                ><ArrowUpRight
              /></Button>
            </div>
            <div class="activity-timeline">
              <button class="timeline-event" @click="go(`/extraction/runs?run=${demo.currentRun}`)">
                <span class="timeline-marker completed"><Check :size="13" /></span
                ><span
                  ><strong>{{ t('p.dashboard.runComplete') }}</strong>
                  <p>{{ resultHint }}</p>
                  <small>{{ t('p.dashboard.timeRun') }}</small></span
                ></button
              ><button class="timeline-event" @click="go('/ontology/ontologies')">
                <span class="timeline-marker"><GitBranch :size="13" /></span
                ><span
                  ><strong>{{ t('p.dashboard.versionPublished') }}</strong>
                  <p>{{ t('p.dashboard.versionHint') }}</p>
                  <small>{{ t('p.dashboard.timeVersion') }}</small></span
                ></button
              ><button class="timeline-event" @click="go('/datasources/catalog')">
                <span class="timeline-marker"><Database :size="13" /></span
                ><span
                  ><strong>{{ t('p.dashboard.catalogSynced') }}</strong>
                  <p>
                    {{
                      t('p.dashboard.catalogHint', {
                        tables: integrationState.catalog.length,
                        fields: integrationState.catalog.reduce(
                          (sum, table) => sum + table.columns.length,
                          0,
                        ),
                      })
                    }}
                  </p>
                  <small>{{ t('p.dashboard.timeCatalog') }}</small></span
                >
              </button>
            </div>
          </section>
          <div class="lineage-note">
            <FileCode2 :size="20" />
            <h3>{{ t('p.dashboard.lineageTitle') }}</h3>
            <p>{{ t('p.dashboard.lineageHint') }}</p>
            <button class="link-button" @click="go('/graph/evidence')">
              {{ t('p.dashboard.lineageAction') }}<ArrowDownRight :size="15" />
            </button>
          </div>
        </aside>
      </div>
      <footer class="dashboard-footnote">
        <span>{{ t('p.dashboard.footnote') }}</span
        ><span>{{ t('p.brand.version') }}</span>
      </footer>
    </StateSurface>
  </div>
</template>
