<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'

import type { RunTypeStatistics } from '@/api/extraction'
import type { MappingGraphContext, MappingRevision } from '@/api/mappings'
import { UiButton } from '@/components/ui'

import type { MappingIssue, MappingSelection, PositionedNode, TypeNode } from './mappingTypeGraph'
import {
  buildTypeNodes,
  executionState,
  layoutTypes,
  record,
  records,
  typeCount,
} from './mappingTypeGraph'

const props = defineProps<{
  context: MappingGraphContext
  entityMaps: MappingRevision['entity_maps']
  relationMaps: MappingRevision['rel_maps']
  issues?: MappingIssue[]
  results?: RunTypeStatistics | null
  executionStatus?: string
  selectedKey?: string
  selectedMapIndex?: number
  configurable?: boolean
}>()
const emit = defineEmits<{
  select: [selection: MappingSelection]
  locate: [selection: MappingSelection]
  deselect: []
}>()
const { t, locale } = useI18n()
const uid = useId().replace(/:/g, '')
const query = ref('')
const filter = ref('ALL')
const kind = ref('ALL')
const selected = ref('')
const selectedMap = ref<number | undefined>()
const viewport = ref<SVGSVGElement | null>(null)
const width = ref(900)
const height = ref(440)
const zoom = ref(1)
const offset = ref({ x: 0, y: 0 })
let observer: ResizeObserver | undefined
let drag: { id: number; x: number; y: number; startX: number; startY: number } | undefined
const types = computed(() =>
  buildTypeNodes(props.context, props.entityMaps, props.relationMaps, locale.value, props.issues),
)
const filtered = computed(() =>
  types.value.filter((node) => {
    const matchesText =
      `${node.name} ${node.label} ${node.maps.map((m) => `${m.value.schema}.${m.value.table}`).join(' ')}`
        .toLocaleLowerCase()
        .includes(query.value.trim().toLocaleLowerCase())
    return (
      matchesText &&
      (kind.value === 'ALL' || node.kind === kind.value) &&
      (filter.value === 'ALL' ||
        (filter.value === 'MAPPED'
          ? node.maps.length > 0
          : filter.value === 'PROBLEMS'
            ? ['ISSUE', 'INCOMPLETE'].includes(node.state)
            : node.state === filter.value))
    )
  }),
)
const contextKeys = computed(() => {
  const matched = new Set(filtered.value.map((node) => node.key))
  const endpoints = new Set(
    filtered.value
      .filter((node) => node.kind === 'RELATION')
      .flatMap((node) => [node.sourceIri, node.targetIri]),
  )
  return new Set(
    types.value
      .filter((node) => node.kind === 'ENTITY' && endpoints.has(node.iri) && !matched.has(node.key))
      .map((node) => node.key),
  )
})
const visibleTypes = computed(() =>
  types.value.filter(
    (node) =>
      filtered.value.some((match) => match.key === node.key) || contextKeys.value.has(node.key),
  ),
)
const diagram = computed(() => layoutTypes(visibleTypes.value, contextKeys.value))
const detail = computed(() =>
  visibleTypes.value.find((type) => type.key === (props.selectedKey || selected.value)),
)
const detailMaps = computed(() => {
  const index = props.selectedKey ? props.selectedMapIndex : selectedMap.value
  return detail.value?.maps.filter((map) => index === undefined || map.index === index) ?? []
})
const selectedMapIndex = computed(() =>
  props.selectedKey ? props.selectedMapIndex : selectedMap.value,
)
const detailState = computed(() =>
  detailMaps.value.length === 1 && selectedMapIndex.value !== undefined
    ? detailMaps.value[0]!.state
    : detail.value?.state,
)
const detailIssues = computed(() =>
  selectedMapIndex.value === undefined
    ? (detail.value?.issues ?? [])
    : detailMaps.value.flatMap((map) => map.issues),
)
const number = (value: number) => new Intl.NumberFormat(locale.value).format(value)
function fit() {
  const scale = Math.min(
    (width.value - 32) / diagram.value.width,
    (height.value - 32) / diagram.value.height,
    1,
  )
  zoom.value = Math.max(0.1, scale)
  offset.value = {
    x: (width.value - diagram.value.width * zoom.value) / 2,
    y: (height.value - diagram.value.height * zoom.value) / 2,
  }
}
function initializeViewport() {
  fit()
  if (width.value < 600 && zoom.value < 0.65) {
    zoom.value = 0.65
    offset.value = { x: 12, y: 16 }
  }
}
function setZoom(value: number, x = width.value / 2, y = height.value / 2) {
  const next = Math.min(2.5, Math.max(0.1, value))
  const ratio = next / zoom.value
  offset.value = { x: x - (x - offset.value.x) * ratio, y: y - (y - offset.value.y) * ratio }
  zoom.value = next
}
function reset() {
  query.value = ''
  filter.value = 'ALL'
  kind.value = 'ALL'
  void nextTick(fit)
}
function wheel(event: WheelEvent) {
  const factor = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? height.value : 1
  if (event.ctrlKey || event.metaKey) {
    const rect = viewport.value!.getBoundingClientRect()
    setZoom(
      zoom.value * Math.exp(-event.deltaY * factor * 0.002),
      event.clientX - rect.left,
      event.clientY - rect.top,
    )
  } else
    offset.value = {
      x: offset.value.x - event.deltaX * factor,
      y: offset.value.y - event.deltaY * factor,
    }
}
function startPan(event: PointerEvent) {
  if (event.button !== 0 || (event.target as Element).closest('[data-node]')) return
  drag = {
    id: event.pointerId,
    x: event.clientX,
    y: event.clientY,
    startX: offset.value.x,
    startY: offset.value.y,
  }
  viewport.value?.setPointerCapture(event.pointerId)
}
function movePan(event: PointerEvent) {
  if (drag?.id !== event.pointerId) return
  offset.value = {
    x: drag.startX + event.clientX - drag.x,
    y: drag.startY + event.clientY - drag.y,
  }
}
function endPan() {
  drag = undefined
}
function keyboard(event: KeyboardEvent) {
  const movement: Record<string, [number, number]> = {
    ArrowLeft: [40, 0],
    ArrowRight: [-40, 0],
    ArrowUp: [0, 40],
    ArrowDown: [0, -40],
  }
  if (movement[event.key]) {
    event.preventDefault()
    const [x, y] = movement[event.key]!
    offset.value = { x: offset.value.x + x, y: offset.value.y + y }
  } else if (event.key === '+' || event.key === '=') {
    event.preventDefault()
    setZoom(zoom.value * 1.2)
  } else if (event.key === '-') {
    event.preventDefault()
    setZoom(zoom.value / 1.2)
  } else if (event.key === '0') {
    event.preventDefault()
    fit()
  }
}
function selectNode(node: PositionedNode) {
  selected.value = node.type.key
  selectedMap.value = node.mapIndex
  emit('select', { kind: node.type.kind, name: node.type.name, mapIndex: node.mapIndex })
}
function nodeLabel(node: PositionedNode) {
  const label = node.mapIndex === undefined ? node.type.label : table(node)
  const state = t(`mappingCanvas.states.${nodeState(node)}`)
  return node.mapIndex === undefined && props.executionStatus
    ? `${label} · ${state} · ${resultText(node.type)}`
    : `${label} · ${state}`
}
function nodeState(node: PositionedNode) {
  return node.mapIndex === undefined
    ? node.type.state
    : node.type.maps.find((map) => map.index === node.mapIndex)!.state
}
function isSelected(node: PositionedNode) {
  return (
    detail.value?.key === node.type.key &&
    (selectedMapIndex.value === undefined
      ? node.mapIndex === undefined
      : node.mapIndex === selectedMapIndex.value)
  )
}
function revealNode(node: PositionedNode) {
  const margin = 20
  const x = offset.value.x + node.x * zoom.value
  const y = offset.value.y + node.y * zoom.value
  const right = x + node.width * zoom.value
  const bottom = y + node.height * zoom.value
  offset.value = {
    x:
      offset.value.x +
      (x < margin ? margin - x : right > width.value - margin ? width.value - margin - right : 0),
    y:
      offset.value.y +
      (y < margin
        ? margin - y
        : bottom > height.value - margin
          ? height.value - margin - bottom
          : 0),
  }
}
async function closeDetail() {
  const origin = diagram.value.nodes.find(isSelected)
  selected.value = ''
  selectedMap.value = undefined
  emit('deselect')
  await nextTick()
  const elements = viewport.value?.querySelectorAll<SVGGElement>('[data-node-id]')
  const element =
    elements && Array.from(elements).find((node) => node.dataset.nodeId === origin?.id)
  ;(element ?? viewport.value)?.focus()
}
function table(node: PositionedNode) {
  const map = node.type.maps.find((item) => item.index === node.mapIndex)?.value
  return map?.table ? `${map.schema || 'main'}.${map.table}` : t('mappingCanvas.sourceMissing')
}
function short(value: string, limit = 26) {
  let length = 0
  let text = ''
  for (const character of value) {
    length += character.codePointAt(0)! > 255 ? 2 : 1
    if (length > limit) return `${text}…`
    text += character
  }
  return text
}
function endpoint(iri: string | null | undefined) {
  return (
    types.value.find((item) => item.iri === iri)?.label || iri || t('mappingCanvas.endpointUnknown')
  )
}
function display(value: unknown) {
  return value === undefined || value === null || value === ''
    ? t('common.noneValue')
    : typeof value === 'object'
      ? JSON.stringify(value)
      : String(value)
}
function resultText(node: TypeNode) {
  const count = typeCount(node, props.results)
  return count === null
    ? t(
        `mappingCanvas.execution.${executionState(node, props.executionStatus || '', props.results)}`,
      )
    : t('mappingCanvas.typeCount', { count: number(count) })
}
watch(
  () =>
    visibleTypes.value
      .map((type) => `${type.key}:${type.maps.length}:${contextKeys.value.has(type.key)}`)
      .join('|'),
  () => void nextTick(initializeViewport),
)
watch(
  () => props.context,
  () => {
    selected.value = ''
    selectedMap.value = undefined
  },
)
watch(
  () => [props.selectedKey, props.selectedMapIndex] as const,
  async ([key, index]) => {
    selected.value = key ?? ''
    selectedMap.value = index
    if (!key) return
    if (!diagram.value.nodes.some(isSelected)) {
      query.value = ''
      filter.value = 'ALL'
      kind.value = 'ALL'
    }
    await nextTick()
    const node = diagram.value.nodes.find(isSelected)
    if (node) revealNode(node)
  },
)
onMounted(() => {
  observer = new ResizeObserver(([entry]) => {
    if (entry && entry.contentRect.width > 0) {
      const nextHeight = entry.contentRect.height || 440
      if (width.value === entry.contentRect.width && height.value === nextHeight) return
      width.value = entry.contentRect.width
      height.value = nextHeight
      initializeViewport()
    }
  })
  if (viewport.value) observer.observe(viewport.value)
  initializeViewport()
})
onBeforeUnmount(() => observer?.disconnect())
</script>

<template>
  <section
    class="mapping-type-canvas"
    :aria-label="t('mappingCanvas.title')"
    data-testid="mapping-type-canvas"
  >
    <div class="canvas-context">
      <strong>{{
        context.frozen
          ? t('mappingCanvas.frozen', { version: context.ontology_revision })
          : t('mappingCanvas.draftContext')
      }}</strong>
      <span>{{
        t('mappingCanvas.scopeSummary', {
          entities: new Set(entityMaps.map((m) => m.entity_type)).size,
          relations: new Set(relationMaps.map((m) => m.relation_type)).size,
        })
      }}</span>
    </div>
    <p v-if="executionStatus" class="canvas-hint">{{ t('mappingCanvas.scopeHint') }}</p>
    <div class="canvas-tools">
      <label :for="`${uid}-search`"
        >{{ t('mappingCanvas.search')
        }}<input
          :id="`${uid}-search`"
          v-model="query"
          type="search"
          :placeholder="t('mappingCanvas.searchPlaceholder')"
      /></label>
      <label :for="`${uid}-kind`"
        >{{ t('mappingCanvas.kind')
        }}<select :id="`${uid}-kind`" v-model="kind">
          <option value="ALL">{{ t('mappingCanvas.all') }}</option>
          <option value="ENTITY">{{ t('mappingCanvas.ENTITY') }}</option>
          <option value="RELATION">{{ t('mappingCanvas.RELATION') }}</option>
        </select></label
      >
      <label :for="`${uid}-filter`"
        >{{ t('mappingCanvas.filter')
        }}<select :id="`${uid}-filter`" v-model="filter">
          <option
            v-for="value in ['ALL', 'MAPPED', 'UNMAPPED', 'PROBLEMS']"
            :key="value"
            :value="value"
          >
            {{ t(`mappingCanvas.filters.${value}`) }}
          </option>
        </select></label
      >
      <div class="viewport-tools" role="group" :aria-label="t('mappingCanvas.viewport')">
        <UiButton
          size="small"
          :aria-label="t('mappingCanvas.zoomOut')"
          @click="setZoom(zoom / 1.2)"
          >{{ t('mappingCanvas.minus') }}</UiButton
        >
        <output>{{
          new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 }).format(zoom)
        }}</output>
        <UiButton
          size="small"
          :aria-label="t('mappingCanvas.zoomIn')"
          @click="setZoom(zoom * 1.2)"
          >{{ t('mappingCanvas.plus') }}</UiButton
        >
        <UiButton size="small" @click="fit">{{ t('mappingCanvas.fit') }}</UiButton>
        <UiButton size="small" @click="reset">{{ t('mappingCanvas.reset') }}</UiButton>
      </div>
    </div>
    <p class="canvas-hint" role="status">
      {{
        t('mappingCanvas.filterSummary', {
          matched: number(filtered.length),
          total: number(types.length),
          context: number(contextKeys.size),
        })
      }}
    </p>
    <div class="canvas-legend" :aria-label="t('mappingCanvas.legend')">
      <span
        v-for="state in ['UNMAPPED', 'CONFIGURED', 'INCOMPLETE', 'ISSUE']"
        :key="state"
        :class="`state-${state}`"
        ><i />{{ t(`mappingCanvas.states.${state}`) }}</span
      >
      <span class="edge-legend">{{ t('mappingCanvas.edgeLegend') }}</span>
    </div>
    <svg
      ref="viewport"
      class="type-viewport"
      :viewBox="`0 0 ${width} ${height}`"
      tabindex="0"
      role="group"
      :aria-label="t('mappingCanvas.keyboardHelp')"
      @wheel.prevent="wheel"
      @pointerdown="startPan"
      @pointermove="movePan"
      @pointerup="endPan"
      @pointercancel="endPan"
      @lostpointercapture="endPan"
      @keydown.self="keyboard"
    >
      <defs>
        <marker
          :id="`${uid}-arrow`"
          viewBox="0 0 10 10"
          refX="9"
          refY="5"
          markerWidth="7"
          markerHeight="7"
          orient="auto-start-reverse"
        >
          <path d="M0 0 L10 5 L0 10Z" fill="currentColor" />
        </marker>
      </defs>
      <g :transform="`translate(${offset.x},${offset.y}) scale(${zoom})`">
        <path
          v-for="edge in diagram.edges"
          :key="edge.id"
          :d="edge.path"
          :class="['type-edge', `edge-${edge.kind}`]"
          :marker-end="`url(#${uid}-arrow)`"
        />
        <g
          v-for="node in diagram.nodes"
          :key="node.id"
          :transform="`translate(${node.x},${node.y})`"
          :class="[
            'type-node',
            `state-${nodeState(node)}`,
            {
              'source-node': node.mapIndex !== undefined,
              'is-selected': isSelected(node),
              'context-node': node.contextOnly,
            },
          ]"
          data-node="true"
          :data-node-id="node.id"
          :data-kind="node.type.kind"
          :data-context-only="node.contextOnly || undefined"
          tabindex="0"
          role="button"
          :aria-label="nodeLabel(node)"
          :aria-pressed="isSelected(node)"
          @focus="revealNode(node)"
          @click="selectNode(node)"
          @keydown.enter.prevent="selectNode(node)"
          @keydown.space.prevent="selectNode(node)"
        >
          <title>{{ nodeLabel(node) }}</title>
          <rect :width="node.width" :height="node.height" rx="10" />
          <text x="14" y="21" class="node-kind">
            {{
              t(
                node.contextOnly
                  ? 'mappingCanvas.endpointContext'
                  : node.mapIndex === undefined
                    ? `mappingCanvas.${node.type.kind}`
                    : 'mappingCanvas.source',
              )
            }}
          </text>
          <text x="14" y="43" class="node-name">
            {{ short(node.mapIndex === undefined ? node.type.label : table(node)) }}
          </text>
          <text x="14" y="64" class="node-status">
            {{ t(`mappingCanvas.states.${nodeState(node)}`) }}
          </text>
          <text
            v-if="node.mapIndex === undefined && executionStatus"
            x="14"
            y="86"
            class="node-result"
          >
            {{ short(resultText(node.type), 32) }}
          </text>
          <text
            v-else-if="node.mapIndex === undefined && node.type.kind === 'RELATION'"
            x="14"
            y="86"
            class="node-result"
          >
            {{ short(`${endpoint(node.type.sourceIri)} → ${endpoint(node.type.targetIri)}`, 30) }}
          </text>
          <text
            v-else-if="node.mapIndex !== undefined && node.type.kind === 'RELATION'"
            x="14"
            y="86"
            class="node-result"
          >
            {{ display(node.type.maps.find((m) => m.index === node.mapIndex)?.value.mode) }}
          </text>
        </g>
      </g>
      <text
        v-if="!filtered.length"
        :x="width / 2"
        :y="height / 2"
        text-anchor="middle"
        class="canvas-empty"
      >
        {{ t('mappingCanvas.empty') }}
      </text>
    </svg>
    <p class="canvas-hint">{{ t('mappingCanvas.keyboardHelp') }}</p>
    <aside
      v-if="detail"
      class="node-detail"
      :aria-label="t('mappingCanvas.details')"
      aria-live="polite"
      @keydown.esc.stop.prevent="closeDetail"
    >
      <div class="detail-heading">
        <h4>{{ detail.label }}</h4>
        <span>{{ t(`mappingCanvas.states.${detailState}`) }}</span
        ><UiButton size="small" @click="closeDetail">{{ t('common.close') }}</UiButton>
      </div>
      <p class="iri">{{ detail.iri }}</p>
      <p v-if="detail.kind === 'RELATION'">
        {{
          t('mappingCanvas.endpoints', {
            source: endpoint(detail.sourceIri),
            target: endpoint(detail.targetIri),
          })
        }}
      </p>
      <p v-if="executionStatus">
        {{ t(detail.maps.length ? 'mappingCanvas.inScope' : 'mappingCanvas.outOfScope') }} ·
        {{ t(`mappingCanvas.execution.${executionState(detail, executionStatus, results)}`) }}
      </p>
      <p v-if="executionStatus && typeCount(detail, results) !== null">
        {{ t('mappingCanvas.typeCount', { count: number(typeCount(detail, results)!) }) }}
      </p>
      <div v-for="(issue, index) in detailIssues" :key="index" class="issue-message">
        <span>{{ issue.message }}</span>
        <UiButton v-if="configurable" size="small" @click="emit('locate', issue)">{{
          t('mappingCanvas.locateIssue')
        }}</UiButton>
      </div>
      <p v-if="!detail.maps.length">
        {{
          t(
            configurable && !context.frozen
              ? 'mappingCanvas.unmappedHint'
              : 'mappingCanvas.unmappedReadOnly',
          )
        }}
      </p>
      <section v-for="map in detailMaps" :key="map.index" class="map-detail">
        <h5>{{ `${map.value.schema || 'main'}.${map.value.table || '—'}` }}</h5>
        <p>{{ t(`mappingCanvas.states.${map.state}`) }}</p>
        <UiButton
          v-if="configurable"
          size="small"
          @click="emit('locate', { kind: detail.kind, name: detail.name, mapIndex: map.index })"
          >{{ t('mappingCanvas.configuration') }}</UiButton
        >
        <table v-if="detail.kind === 'ENTITY'">
          <thead>
            <tr>
              <th>{{ t('dataAccess.mapping.sourceField') }}</th>
              <th>{{ t('dataAccess.mapping.targetAttribute') }}</th>
              <th>{{ t('dataAccess.mapping.transform') }}</th>
              <th>{{ t('dataAccess.mapping.nullPolicy') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(field, index) in records(map.value.field_maps)" :key="index">
              <td>{{ display(field.source_field) }}</td>
              <td>{{ display(field.target_attr) }}</td>
              <td>
                {{ t(`dataAccess.mapping.transforms.${field.transform}`, String(field.transform)) }}
              </td>
              <td>
                {{
                  t(
                    `dataAccess.mapping.nullPolicies.${field.null_policy}`,
                    String(field.null_policy),
                  )
                }}
              </td>
            </tr>
          </tbody>
        </table>
        <div v-else class="relation-path">
          <p>{{ display(map.value.mode) }} · {{ t('mappingCanvas.path') }}</p>
          <p v-if="map.value.mode === 'FK'">
            {{
              t('mappingCanvas.fkPath', {
                table: map.value.table,
                field: map.value.fk_field,
                target: endpoint(detail.targetIri),
              })
            }}
          </p>
          <div v-for="side in map.value.mode === 'FK' ? [] : ['source', 'target']" :key="side">
            <strong>{{ t(`mappingCanvas.${side}Endpoint`) }}</strong>
            <p v-if="record(map.value[side]).via">
              {{ t('mappingCanvas.via') }}
              {{
                t('mappingCanvas.endpointPath', {
                  field: `${map.value.table}.${display(record(record(map.value[side]).via).field)}`,
                  table: `${display(record(record(map.value[side]).via).table)}.${record(record(map.value[side]).via).ref_field || 'id'}`,
                })
              }}
            </p>
            <p v-if="record(map.value[side]).type_field">
              {{ t('mappingCanvas.discriminator') }}
              {{ display(record(map.value[side]).type_field) }}
            </p>
            <p
              v-for="(candidate, index) in records(record(map.value[side]).candidates).length
                ? records(record(map.value[side]).candidates)
                : [record(map.value[side])]"
              :key="index"
            >
              {{
                t('mappingCanvas.endpointPath', {
                  field: display(candidate.field),
                  table: candidate.ref_field
                    ? `${display(candidate.ref_table)}.${candidate.ref_field}`
                    : display(candidate.ref_table),
                })
              }}
              <span v-if="candidate.when">{{
                t('mappingCanvas.when', { value: display(candidate.when) })
              }}</span>
            </p>
          </div>
          <table v-if="records(map.value.attributes).length">
            <thead>
              <tr>
                <th>{{ t('dataAccess.mapping.sourceField') }}</th>
                <th>{{ t('extractionUi.relationAttributes') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(attribute, index) in records(map.value.attributes)" :key="index">
                <td>{{ display(attribute.field) }}</td>
                <td>{{ display(attribute.attr) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </aside>
  </section>
</template>

<style scoped>
.mapping-type-canvas {
  min-width: 0;
  display: grid;
  gap: 12px;
}
.canvas-context,
.canvas-tools,
.viewport-tools,
.canvas-legend,
.detail-heading {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}
.canvas-context {
  justify-content: space-between;
}
.canvas-context span,
.canvas-hint,
.canvas-legend {
  font-size: 12px;
  color: var(--text-secondary);
}
.canvas-tools label {
  display: grid;
  gap: 5px;
  font-size: 12px;
  color: var(--text-secondary);
}
.canvas-tools input,
.canvas-tools select {
  min-height: 36px;
  border: 1px solid var(--border);
  border-radius: var(--radius-small);
  background: var(--bg-surface);
  color: var(--text-primary);
  padding: 6px 10px;
  font: inherit;
}
.viewport-tools {
  margin-left: auto;
}
.viewport-tools output {
  min-width: 42px;
  text-align: center;
  font-size: 12px;
}
.canvas-legend span {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.canvas-legend i {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: var(--node-accent);
}
.edge-legend {
  margin-left: auto;
}
.state-UNMAPPED {
  --node-accent: var(--text-tertiary);
}
.state-CONFIGURED {
  --node-accent: var(--accent);
}
.state-INCOMPLETE {
  --node-accent: var(--s-notrun);
}
.state-ISSUE {
  --node-accent: var(--s-violation);
}
.type-viewport {
  display: block;
  width: 100%;
  height: 440px;
  background: var(--bg-base);
  border: 1px solid var(--border);
  border-radius: var(--radius-medium);
  touch-action: none;
  cursor: grab;
}
.type-viewport:active {
  cursor: grabbing;
}
.type-edge {
  fill: none;
  stroke: var(--text-tertiary);
  stroke-width: 1.4;
  color: var(--text-tertiary);
}
.edge-mapping {
  stroke-dasharray: 6 4;
}
.edge-target {
  stroke: var(--accent);
  color: var(--accent);
}
.type-node {
  cursor: pointer;
  outline: none;
}
.type-node rect {
  fill: var(--bg-surface);
  stroke: var(--node-accent);
  stroke-width: 1.6;
}
.type-node.is-selected rect {
  stroke: var(--accent);
  stroke-width: 3;
}
.type-node.context-node rect {
  stroke-dasharray: 4 3;
}
.type-node:focus-visible rect {
  stroke: var(--text-primary);
  stroke-width: 4;
  stroke-dasharray: 5 2;
}
.type-node text {
  fill: var(--text-primary);
  pointer-events: none;
  font-family: var(--font-sans);
}
.type-node .node-kind {
  fill: var(--text-secondary);
  font-size: 11px;
}
.node-name {
  font-size: 14px;
  font-weight: 600;
}
.type-node .node-status {
  font-size: 12px;
  fill: var(--node-accent);
}
.type-node .node-result {
  font-size: 11px;
  fill: var(--text-secondary);
}
.canvas-empty {
  fill: var(--text-secondary);
  font-size: 14px;
}
.canvas-hint {
  margin: 0;
  line-height: 1.6;
}
.node-detail {
  border: 1px solid var(--border);
  border-radius: var(--radius-medium);
  padding: 16px;
  overflow-x: auto;
}
.detail-heading h4 {
  margin: 0;
}
.detail-heading :deep(button) {
  margin-left: auto;
}
.iri {
  font: 12px var(--font-mono);
  overflow-wrap: anywhere;
  color: var(--text-secondary);
}
.map-detail {
  border-top: 1px solid var(--border);
  margin-top: 12px;
}
.map-detail h5 {
  font: 13px var(--font-mono);
  overflow-wrap: anywhere;
}
.map-detail table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
}
.map-detail th,
.map-detail td {
  text-align: left;
  padding: 8px;
  border-bottom: 1px solid var(--border);
  overflow-wrap: anywhere;
}
.relation-path {
  font-size: 12px;
  overflow-wrap: anywhere;
}
.issue-message {
  color: var(--s-violation);
  display: flex;
  gap: 8px;
  align-items: center;
  flex-wrap: wrap;
}
.issue-message span {
  overflow-wrap: anywhere;
  min-width: 0;
}
input:focus-visible,
select:focus-visible,
.type-viewport:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 3px;
}
@media (max-width: 767px) {
  .canvas-tools label {
    flex: 1 1 120px;
    min-width: 0;
  }
  .canvas-tools input,
  .canvas-tools select {
    width: 100%;
    min-width: 0;
  }
  .viewport-tools {
    margin-left: 0;
    gap: 8px;
  }
  .type-viewport {
    height: 360px;
  }
  .edge-legend {
    margin-left: 0;
  }
  .node-detail {
    padding: 10px;
  }
}
</style>
