<script setup lang="ts">
import { ArrowUpRight, Expand, List, PanelLeftClose, PanelRightClose, Search } from '@lucide/vue'
import { computed, nextTick, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'

import { Button } from '@/components/ui/primitives/button'
import { Checkbox } from '@/components/ui/primitives/checkbox'
import { Input } from '@/components/ui/primitives/input'
import GraphCanvas from '@/views/graph/browse/components/GraphCanvas.vue'
import { nodeAppearance } from '@/views/graph/components/graphPresentation'

import PageHeader from '../../components/PageHeader.vue'
import StateSurface from '../../components/StateSurface.vue'
import StatusBadge from '../../components/StatusBadge.vue'
import { demo, notify, SAMPLE } from '../../state'
import {
  canonicalRelations,
  entities,
  entityById,
  expandNeighbors,
  facts,
  factsForRun,
  graphView,
  relationIri,
  relations,
  resultForRun,
  typeLabel,
  visual,
} from './model'

const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()
const search = ref('')
const showFilters = ref(true)
const showDetail = ref(true)
const pane = ref('canvas')
const canvas = ref<InstanceType<typeof GraphCanvas> | null>(null)
const types = [...new Set(entities.map((entity) => entity.type))]
const enabledTypes = ref([...types])
const run = computed(() =>
  resultForRun(typeof route.query.run === 'string' ? route.query.run : undefined),
)
const label = (key: string, id?: string) =>
  t(`p.visual.names.${key}${demo.scenario === 'long' && key === 'engineering' ? 'Long' : ''}`, {
    id: id ?? visual.selectedId,
  })
const graph = computed(() => {
  const result = graphView(label, search.value, run.value)
  result.nodes = result.nodes.filter((node) =>
    enabledTypes.value.some((type) => node.type_iri.endsWith(`/${type}`)),
  )
  const iris = new Set(result.nodes.map((node) => node.iri))
  result.edges = result.edges.filter((edge) => iris.has(edge.subject) && iris.has(edge.object_))
  return result
})
const selected = computed(() => entityById(visual.selectedId, run.value))
const selectedEdge = computed(() =>
  factsForRun(run.value).find((fact) => fact.id === visual.selectedFact),
)
const related = computed(() =>
  factsForRun(run.value).filter(
    (fact) =>
      (fact.source === visual.selectedId || fact.target === visual.selectedId) &&
      visual.enabledRelations.includes(fact.relation),
  ),
)
const labels = computed(() =>
  Object.fromEntries(
    relations.map((relation) => [relationIri(relation), t(`p.visual.relations.${relation}`)]),
  ),
)
function select(iri: string) {
  visual.selectedId = entityById(iri, run.value)?.id ?? visual.selectedId
  visual.selectedFact = null
  showDetail.value = true
}
function selectFact(edge: { id: number }) {
  visual.selectedFact = edge.id
  showDetail.value = true
}
function expand() {
  const count = expandNeighbors(visual.selectedId, run.value)
  notify(t('p.visual.graph.expanded', { count }), 'info')
  void nextTick(() => canvas.value?.fitView())
}
function toggleRelation(relation: string, checked: boolean | 'indeterminate') {
  visual.enabledRelations =
    checked === true
      ? [...new Set([...visual.enabledRelations, relation])]
      : visual.enabledRelations.filter((entry) => entry !== relation)
  if (selectedEdge.value && !visual.enabledRelations.includes(selectedEdge.value.relation))
    visual.selectedFact = null
}
function toggleType(type: string, checked: boolean | 'indeterminate') {
  enabledTypes.value =
    checked === true
      ? [...new Set([...enabledTypes.value, type])]
      : enabledTypes.value.filter((entry) => entry !== type)
}
function details() {
  router.push({
    path: `/graph/entities/${visual.selectedId}`,
    query: { return: route.fullPath, run: run.value?.id },
  })
}
function resetFilters() {
  enabledTypes.value = [...types]
  visual.enabledRelations = [...relations]
  search.value = ''
}
function evidence() {
  router.push({
    path: '/graph/evidence',
    query: {
      entity: selectedEdge.value?.source ?? visual.selectedId,
      fact: String(selectedEdge.value?.id ?? related.value[0]?.id ?? ''),
      run: run.value?.id,
      return: route.fullPath,
    },
  })
}
watch(
  () => route.query.entity,
  (value) => {
    if (typeof value === 'string' && entityById(value)) {
      visual.selectedId = entityById(value)!.id
      visual.selectedFact = null
      visual.visibleIds = [...new Set([...visual.visibleIds, visual.selectedId])]
      expandNeighbors(visual.selectedId, run.value)
    }
  },
  { immediate: true },
)
</script>

<template>
  <div class="page graph-page">
    <PageHeader
      :title="t('p.visual.graph.title')"
      :description="t('p.visual.graph.description')"
      :eyebrow="t('p.visual.graph.eyebrow')"
      ><Button variant="outline" @click="router.push('/graph/entities')"
        ><List />{{ t('p.visual.graph.entities') }}</Button
      ></PageHeader
    >
    <div class="toolbar graph-toolbar">
      <div class="graph-search">
        <Search :size="16" /><Input
          v-model="search"
          :aria-label="t('p.visual.graph.search')"
          :placeholder="t('p.visual.graph.search')"
        />
      </div>
      <span class="mono">{{ run?.id ?? SAMPLE.runId }}</span
      ><span class="muted">{{
        t('p.visual.graph.frozen', {
          ontology: run?.revision.ontologyVersion ?? SAMPLE.ontologyVersion,
          mapping: run?.revision.version ?? SAMPLE.mappingVersion,
        })
      }}</span
      ><span class="spacer" /><Button
        size="sm"
        variant="ghost"
        :aria-expanded="showFilters"
        @click="showFilters = !showFilters"
        ><PanelLeftClose />{{ t('p.visual.graph.filters') }}</Button
      ><Button
        size="sm"
        variant="ghost"
        :aria-expanded="showDetail"
        @click="showDetail = !showDetail"
        ><PanelRightClose />{{ t('p.visual.graph.details') }}</Button
      >
    </div>
    <div v-if="run" class="callout" :class="run.status === 'PARTIAL' ? 'warning' : 'success'">
      <StatusBadge :status="run.status" />{{
        t('p.visual.graph.runSummary', {
          total: run.total,
          accepted: run.accepted,
          failed: run.failed,
        })
      }}<span class="muted">{{ t('p.visual.graph.contextFixtures') }}</span>
    </div>
    <StateSurface :empty="graph.nodes.length === 0 || !run || run.accepted === 0">
      <template #empty
        ><Button data-testid="graph-reset-filters" variant="outline" @click="resetFilters">{{
          t('p.visual.graph.clearFilters')
        }}</Button></template
      >
      <nav class="tabs mobile-tabs">
        <button
          v-for="tab in ['filters', 'canvas', 'details']"
          :key="tab"
          class="tab"
          :class="{ active: pane === tab }"
          @click="pane = tab"
        >
          {{ t(`p.visual.graph.${tab}`) }}
        </button>
      </nav>
      <div class="graph-workspace panel" :data-pane="pane">
        <aside v-if="showFilters || pane === 'filters'" class="filter-pane">
          <h2 class="section-title">{{ t('p.visual.graph.filters') }}</h2>
          <h3>{{ t('p.visual.graph.relationTypes') }}</h3>
          <label v-for="relation in relations" :key="relation" class="filter-row"
            ><Checkbox
              :model-value="visual.enabledRelations.includes(relation)"
              :aria-label="t(`p.visual.relations.${relation}`)"
              @update:model-value="toggleRelation(relation, $event)"
            /><span>{{ t(`p.visual.relations.${relation}`) }}</span
            ><small>{{ facts.filter((fact) => fact.relation === relation).length }}</small></label
          >
          <h3>{{ t('p.visual.graph.typeLegend') }}</h3>
          <label v-for="type in types" :key="type" class="filter-row"
            ><Checkbox
              :model-value="enabledTypes.includes(type)"
              :aria-label="typeLabel(type, locale)"
              @update:model-value="toggleType(type, $event)"
            /><span
              class="legend-dot"
              :data-type="type"
              :style="{ background: nodeAppearance(`https://example.org/type/${type}`).color }"
            /><span>{{ typeLabel(type, locale) }}</span></label
          >
          <div class="callout legend-hint">{{ t('p.visual.graph.multipleFacts') }}</div>
          <Button variant="link" @click="resetFilters">{{
            t('p.visual.graph.clearFilters')
          }}</Button>
        </aside>
        <main class="graph-canvas-pane">
          <div class="canvas-summary">
            <span>{{
              t('p.visual.graph.result', { nodes: graph.nodes.length, edges: graph.edges.length })
            }}</span
            ><span class="muted">{{ t('p.visual.common.canvasHint') }}</span>
          </div>
          <div class="renderer">
            <GraphCanvas
              ref="canvas"
              :graph="graph"
              :neighborhood="true"
              layout-id="supply_chain"
              :selected-iri="selected?.iri"
              :selected-edge-key="visual.selectedFact ? `DIRECT:${visual.selectedFact}` : null"
              :relation-labels="labels"
              @select="select"
              @select-edge="selectFact"
            />
          </div>
        </main>
        <aside v-if="showDetail || pane === 'details'" class="detail-pane">
          <template v-if="selectedEdge"
            ><p class="eyebrow">{{ t('p.visual.graph.fact') }}</p>
            <h2>{{ t(`p.visual.relations.${selectedEdge.relation}`) }}</h2>
            <p class="mono muted">{{ t('p.visual.graph.factId', { id: selectedEdge.id }) }}</p>
            <div class="fact-path">
              <button class="link-button" @click="select(entityById(selectedEdge.source)!.iri)">
                {{ label(entityById(selectedEdge.source)!.nameKey) }}</button
              ><span>{{ t('p.visual.common.arrow') }}</span
              ><button class="link-button" @click="select(entityById(selectedEdge.target)!.iri)">
                {{ label(entityById(selectedEdge.target)!.nameKey) }}
              </button>
            </div>
            <p class="muted">{{ t('p.visual.graph.factIndependent') }}</p>
            <p v-if="selectedEdge.relation !== 'memberOf'" class="callout warning">
              {{ t('p.visual.graph.presetContext') }}
            </p>
            <Button variant="outline" @click="evidence"
              ><ArrowUpRight />{{ t('p.visual.graph.evidence') }}</Button
            >
            <Button
              v-if="canonicalRelations[selectedEdge.relation]"
              variant="link"
              @click="
                router.push(
                  `/ontology/relation-types/${canonicalRelations[selectedEdge?.relation || '']}`,
                )
              "
              >{{ t('p.visual.graph.relationSource') }}<ArrowUpRight
            /></Button>
          </template>
          <template v-else-if="selected"
            ><p class="eyebrow">{{ typeLabel(selected.type, locale) }}</p>
            <h2>{{ label(selected.nameKey) }}</h2>
            <p class="mono muted">{{ selected.id }}</p>
            <p class="iri mono">{{ selected.iri }}</p>
            <div class="detail-actions">
              <Button @click="expand"><Expand />{{ t('p.visual.graph.expand') }}</Button
              ><Button variant="outline" @click="details"
                >{{ t('p.visual.graph.openEntity') }}<ArrowUpRight
              /></Button>
            </div>
            <h3>{{ t('p.visual.graph.relatedFacts') }}</h3>
            <button
              v-for="fact in related"
              :key="fact.id"
              class="neighbor"
              @click="visual.selectedFact = fact.id"
            >
              <span
                >{{ t(`p.visual.relations.${fact.relation}`)
                }}<small>{{ t('p.visual.graph.factId', { id: fact.id }) }}</small></span
              ><strong>{{
                label(entityById(fact.source === selected.id ? fact.target : fact.source)!.nameKey)
              }}</strong></button
            ><Button variant="link" @click="evidence"
              >{{ t('p.visual.graph.evidence') }}<ArrowUpRight /></Button
          ></template>
        </aside>
      </div>
    </StateSurface>
  </div>
</template>

<style scoped>
.graph-page {
  max-width: none;
}
.graph-toolbar {
  gap: 12px;
  flex-wrap: wrap;
}
.graph-search {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 220px;
  width: 300px;
}
.spacer {
  flex: 1;
}
.graph-workspace {
  --g-entity: var(--action-primary);
  --g-relation: var(--status-not-run);
  --accent: var(--status-pass);
  display: flex;
  padding: 0;
  overflow: hidden;
  min-height: 640px;
  height: max(640px, calc(100dvh - 265px));
}
.filter-pane {
  width: 232px;
  flex-shrink: 0;
  padding: 20px 16px;
  border-right: 1px solid var(--border-default);
  overflow: auto;
}
.detail-pane {
  width: 300px;
  flex-shrink: 0;
  padding: 22px;
  border-left: 1px solid var(--border-default);
  overflow: auto;
}
.filter-pane h3,
.detail-pane h3 {
  margin-top: 24px;
  font-size: 13px;
}
.filter-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 0;
  font-size: 13px;
  cursor: pointer;
}
.filter-row small {
  margin-left: auto;
  color: var(--foreground-muted);
}
.legend-dot {
  height: 9px;
  width: 9px;
  border-radius: 50%;
  background: var(--action-primary);
}
.type-1 {
  background: var(--status-pass);
}
.type-2 {
  background: var(--status-not-run);
}
.legend-hint {
  font-size: 12px;
  margin-top: 20px;
}
.graph-canvas-pane {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.canvas-summary {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding: 12px 16px;
  border-bottom: 1px solid var(--border-default);
  font-size: 12px;
}
.canvas-summary .muted {
  margin-left: auto;
}
.renderer {
  flex: 1;
  min-height: 0;
  --canvas: var(--surface-background);
  --g-entity: var(--action-primary);
  --g-relation: var(--status-not-run);
  --accent: var(--status-pass);
}
.renderer :deep(.canvas-frame) {
  background-image: radial-gradient(var(--border-default) 1px, transparent 1px);
  background-size: 20px 20px;
}
.renderer :deep(.node-name) {
  font-size: 14px;
}
.renderer :deep(.edge-label text) {
  font-size: 14px;
}
.renderer :deep([data-edge-key='DIRECT:2'] .edge-label text) {
  transform: translateY(-8px);
}
.renderer :deep([data-edge-key='DIRECT:3'] .edge-label text) {
  transform: translateY(8px);
}
.detail-pane h2 {
  font-size: 20px;
  overflow-wrap: anywhere;
}
.iri {
  font-size: 12px;
  overflow-wrap: anywhere;
  margin: 20px 0;
  color: var(--foreground-muted);
}
.detail-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.neighbor {
  width: 100%;
  display: flex;
  text-align: left;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  padding: 14px 0;
  background: transparent;
  border: 0;
  border-bottom: 1px solid var(--border-default);
  color: var(--foreground-primary);
  cursor: pointer;
  font-size: 13px;
}
.neighbor small {
  display: block;
  color: var(--foreground-muted);
  font-size: 12px;
}
.neighbor strong {
  font-weight: 500;
  max-width: 50%;
  overflow-wrap: anywhere;
}
.fact-path {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin: 22px 0;
}
.mobile-tabs {
  display: none;
}
@media (max-width: 1280px) {
  .detail-pane {
    width: 265px;
  }
  .filter-pane {
    width: 200px;
  }
}
@media (max-width: 1100px) {
  .mobile-tabs {
    display: flex;
  }
  .graph-workspace[data-pane='canvas'] > aside,
  .graph-workspace[data-pane='filters'] > .graph-canvas-pane,
  .graph-workspace[data-pane='filters'] > .detail-pane,
  .graph-workspace[data-pane='details'] > .graph-canvas-pane,
  .graph-workspace[data-pane='details'] > .filter-pane {
    display: none;
  }
  .graph-workspace[data-pane='filters'] > .filter-pane,
  .graph-workspace[data-pane='details'] > .detail-pane {
    width: 100%;
    border: 0;
  }
  .graph-toolbar > .muted {
    display: none;
  }
}
</style>
