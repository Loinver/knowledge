<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useId } from 'vue'
import { useI18n } from 'vue-i18n'

import type { Camera, Point } from '@/components/graph/viewport'
import {
  centerCamera,
  fitCamera,
  resizeCamera,
  wheelCamera,
  zoomAt,
} from '@/components/graph/viewport'
import { Button } from '@/components/ui/primitives/button'
import { designerEdges } from '@/views/ontology/designer/components/designerGeometry'

import { demo } from '../../state'
import type { Ontology } from './model'
import { typeLabel } from './model'

const props = defineProps<{
  model: Ontology
  selected: number | null
  selectedLink: number | null
  readonly: boolean
  frozen?: boolean
}>()
const emit = defineEmits<{
  select: [id: number]
  selectLink: [id: number]
  move: [id: number, point: Point]
}>()
const { t, locale } = useI18n()
const id = useId()
const host = ref<HTMLElement | null>(null)
const camera = ref<Camera>({ x: 0, y: 0, scale: 1 })
const size = ref({ width: 900, height: 640 })
const positions = computed(() =>
  Object.fromEntries(props.model.nodes.map((node) => [node.id, { x: node.x, y: node.y }])),
)
const paths = computed(() =>
  designerEdges(
    props.model.links.map((link) => ({ ...link, labelWidth: 190 })),
    positions.value,
    240,
    152,
  ),
)
function resource(type: string) {
  return (props.frozen ? props.model.resourceSnapshots : demo.assets).find(
    (asset) => asset.name === type,
  )
}
function nodeLabel(type: string) {
  const asset = resource(type)
  return props.frozen
    ? ((locale.value.startsWith('zh') ? asset?.label : asset?.enLabel) ?? type)
    : typeLabel(type, locale.value)
}
const relationName = (linkId: number) => {
  const link = props.model.links.find((entry) => entry.id === linkId)!
  return (
    (locale.value.startsWith('zh') ? link.zh : link.en) || t(`p.visual.relations.${link.relation}`)
  )
}
function fit() {
  const points = [
    ...props.model.nodes.flatMap((node) => [
      { x: node.x, y: node.y },
      { x: node.x + 240, y: node.y + 152 },
    ]),
    ...paths.value.map((edge) => ({ x: edge.lx, y: edge.ly })),
  ]
  if (!points.length) return
  const x = Math.min(...points.map((point) => point.x)) - 40
  const y = Math.min(...points.map((point) => point.y)) - 40
  camera.value = fitCamera(
    {
      x,
      y,
      width: Math.max(...points.map((point) => point.x)) - x + 40,
      height: Math.max(...points.map((point) => point.y)) - y + 40,
    },
    size.value,
    36,
  )
}
function zoom(factor: number) {
  camera.value = zoomAt(
    camera.value,
    { x: size.value.width / 2, y: size.value.height / 2 },
    camera.value.scale * factor,
  )
}
function defaultView() {
  if (!window.matchMedia('(max-width: 700px)').matches) {
    fit()
    return
  }
  const node = props.model.nodes.find((node) => node.id === props.selected) ?? props.model.nodes[0]
  if (!node) return
  camera.value = centerCamera(
    { x: 0, y: 0, scale: 0.95 },
    { x: node.x + 120, y: node.y + 76 },
    size.value,
  )
}
function wheel(event: WheelEvent) {
  const rect = host.value!.getBoundingClientRect()
  camera.value = wheelCamera(
    camera.value,
    event,
    { x: event.clientX - rect.left, y: event.clientY - rect.top },
    size.value,
  )
}
let observer: ResizeObserver | undefined
let measured = false
onMounted(() => {
  observer = new ResizeObserver(([entry]) => {
    if (!entry) return
    const next = { width: entry.contentRect.width, height: entry.contentRect.height }
    if (next.width <= 0 || next.height <= 0) return
    if (!measured) {
      size.value = next
      measured = true
      defaultView()
      return
    }
    camera.value = resizeCamera(camera.value, size.value, next)
    size.value = next
  })
  if (host.value) observer.observe(host.value)
})
onBeforeUnmount(() => observer?.disconnect())
let drag: {
  pointer: number
  start: Point
  camera: Camera
  node?: number
  origin?: Point
  moved: boolean
} | null = null
let suppress = false
function start(event: PointerEvent, node?: number) {
  if (event.button !== 0 || !event.isPrimary || !host.value) return
  host.value.setPointerCapture(event.pointerId)
  const moving = node && !props.readonly ? node : undefined
  drag = {
    pointer: event.pointerId,
    start: { x: event.clientX, y: event.clientY },
    camera: { ...camera.value },
    node: moving,
    origin: moving ? positions.value[moving] : undefined,
    moved: false,
  }
  suppress = false
}
function move(event: PointerEvent) {
  if (!drag || drag.pointer !== event.pointerId) return
  const dx = event.clientX - drag.start.x
  const dy = event.clientY - drag.start.y
  drag.moved ||= Math.hypot(dx, dy) > 4
  if (!drag.moved) return
  if (drag.node && drag.origin)
    emit('move', drag.node, {
      x: drag.origin.x + dx / drag.camera.scale,
      y: drag.origin.y + dy / drag.camera.scale,
    })
  else camera.value = { ...drag.camera, x: drag.camera.x + dx, y: drag.camera.y + dy }
}
function end() {
  suppress = drag?.moved ?? false
  drag = null
}
function select(node: number) {
  if (!suppress) emit('select', node)
  suppress = false
}
function key(event: KeyboardEvent, node?: number) {
  if (event.key === 'Enter' || event.key === ' ') {
    if (node) {
      event.preventDefault()
      emit('select', node)
    }
    return
  }
  const steps: Record<string, Point> = {
    ArrowLeft: { x: -24, y: 0 },
    ArrowRight: { x: 24, y: 0 },
    ArrowUp: { x: 0, y: -24 },
    ArrowDown: { x: 0, y: 24 },
  }
  const delta = steps[event.key]
  if (delta) {
    event.preventDefault()
    event.stopPropagation()
    if (node && !props.readonly) {
      const point = positions.value[node]!
      emit('move', node, { x: point.x + delta.x, y: point.y + delta.y })
    } else
      camera.value = { ...camera.value, x: camera.value.x - delta.x, y: camera.value.y - delta.y }
  } else if (['Home', '+', '=', '-'].includes(event.key)) {
    event.preventDefault()
    event.stopPropagation()
    if (event.key === 'Home') fit()
    else zoom(event.key === '-' ? 1 / 1.2 : 1.2)
  }
}
defineExpose({ fit, defaultView })
</script>

<template>
  <div class="designer-canvas">
    <div
      ref="host"
      class="canvas-host"
      tabindex="0"
      role="region"
      :aria-label="t('p.visual.designer.canvas')"
      :aria-describedby="`${id}-help`"
      @wheel.prevent="wheel"
      @pointerdown="start($event)"
      @pointermove="move"
      @pointerup="end"
      @pointercancel="end"
      @lostpointercapture="end"
      @keydown="key($event)"
    >
      <svg
        :width="size.width"
        :height="size.height"
        :viewBox="`0 0 ${size.width} ${size.height}`"
        :aria-label="t('p.visual.designer.canvas')"
      >
        <defs>
          <marker
            :id="`${id}-arrow`"
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerWidth="7"
            markerHeight="7"
            orient="auto-start-reverse"
          >
            <path d="M0 0L10 5L0 10Z" class="arrow" />
          </marker>
        </defs>
        <g :transform="`translate(${camera.x},${camera.y}) scale(${camera.scale})`">
          <g
            v-for="edge in paths"
            :key="edge.id"
            :data-relation-id="edge.id"
            class="relation"
            :class="{ selected: selectedLink === edge.id }"
            tabindex="0"
            role="button"
            :aria-label="
              t('p.visual.designer.edgeName', {
                source: typeLabel(
                  model.nodes.find((n) => n.id === edge.source)?.type || '',
                  locale,
                ),
                relation: relationName(edge.id),
                target: typeLabel(
                  model.nodes.find((n) => n.id === edge.target)?.type || '',
                  locale,
                ),
              })
            "
            :aria-pressed="selectedLink === edge.id"
            @pointerdown.stop
            @click.stop="emit('selectLink', edge.id)"
            @keydown.enter.prevent.stop="emit('selectLink', edge.id)"
            @keydown.space.prevent.stop="emit('selectLink', edge.id)"
          >
            <path :d="edge.d" class="edge-hit" />
            <path :d="edge.d" class="edge" :marker-end="`url(#${id}-arrow)`" />
            <rect
              :x="edge.lx - 95"
              :y="edge.ly - 15"
              width="190"
              height="30"
              rx="5"
              class="edge-label-bg"
            />
            <text :x="edge.lx" :y="edge.ly + 5" text-anchor="middle" class="edge-label">
              {{ relationName(edge.id) }}
            </text>
          </g>
          <g
            v-for="node in model.nodes"
            :key="node.id"
            :transform="`translate(${node.x},${node.y})`"
            class="model-node"
            :class="{ selected: selected === node.id }"
            tabindex="0"
            role="button"
            :data-node-id="node.id"
            :aria-label="t('p.visual.designer.nodeName', { name: nodeLabel(node.type) })"
            :aria-pressed="selected === node.id"
            @pointerdown.stop="start($event, node.id)"
            @click.stop="select(node.id)"
            @keydown.stop="key($event, node.id)"
          >
            <rect width="240" height="152" rx="10" class="node-body" />
            <rect width="5" height="152" rx="2" class="node-accent" />
            <text x="18" y="29" class="node-title">{{ nodeLabel(node.type) }}</text>
            <text x="18" y="49" class="node-type">{{ node.type }}</text>
            <path d="M16 61H224" class="node-divider" />
            <text
              v-for="(property, index) in (resource(node.type)?.properties || []).slice(0, 3)"
              :key="property.id"
              x="18"
              :y="83 + index * 23"
              class="node-field"
            >
              {{ property.name }}
              <tspan x="226" text-anchor="end" class="field-type">{{ property.type }}</tspan>
            </text>
          </g>
        </g>
      </svg>
    </div>
    <div class="canvas-controls" role="toolbar" :aria-label="t('p.visual.common.canvasTools')">
      <Button
        variant="ghost"
        size="sm"
        :aria-label="t('p.visual.common.zoomOut')"
        @click="zoom(1 / 1.2)"
        >{{ t('p.visual.common.minus') }}</Button
      ><output>{{ t('p.visual.common.percent', { value: Math.round(camera.scale * 100) }) }}</output
      ><Button
        variant="ghost"
        size="sm"
        :aria-label="t('p.visual.common.zoomIn')"
        @click="zoom(1.2)"
        >{{ t('p.visual.common.plus') }}</Button
      ><Button variant="ghost" size="sm" @click="fit">{{ t('p.visual.common.fit') }}</Button>
    </div>
    <p :id="`${id}-help`" class="canvas-help">{{ t('p.visual.common.canvasHint') }}</p>
  </div>
</template>

<style scoped>
.designer-canvas {
  position: relative;
  height: auto;
  min-height: 520px;
  background: var(--surface-background);
  background-image: radial-gradient(var(--border-default) 1px, transparent 1px);
  background-size: 20px 20px;
  overflow: hidden;
}
.canvas-host {
  position: absolute;
  inset: 0;
  touch-action: none;
  cursor: grab;
  outline: none;
}
.canvas-host > svg {
  display: block;
}
.canvas-host:focus-visible {
  outline: 2px solid var(--action-primary);
  outline-offset: -3px;
}
.canvas-controls {
  position: absolute;
  bottom: 20px;
  left: 20px;
  display: flex;
  align-items: center;
  gap: 4px;
  background: var(--surface-panel);
  border: 1px solid var(--border-default);
  padding: 4px;
  border-radius: 8px;
  font-size: 12px;
}
.canvas-help {
  position: absolute;
  bottom: 22px;
  right: 20px;
  max-width: 44%;
  color: var(--foreground-muted);
  font-size: 12px;
  pointer-events: none;
}
.node-body,
.edge-label-bg {
  fill: var(--surface-panel);
  stroke: var(--border-default);
}
.node-accent,
.arrow {
  fill: var(--action-primary);
}
.node-title {
  fill: var(--foreground-primary);
  font-size: 16px;
  font-weight: 600;
}
.node-type,
.node-field,
.edge-label {
  fill: var(--foreground-primary);
  font-size: 16px;
}
.node-type,
.field-type {
  fill: var(--foreground-muted);
  font-size: 16px;
}
.node-divider {
  stroke: var(--border-default);
}
.model-node,
.relation {
  cursor: pointer;
  outline: none;
}
.selected .node-body,
.model-node:focus-visible .node-body {
  stroke: var(--action-primary);
  stroke-width: 3;
}
.edge {
  fill: none;
  stroke: var(--foreground-muted);
  stroke-width: 2;
}
.edge-hit {
  fill: none;
  stroke: transparent;
  stroke-width: 20;
}
.selected .edge,
.relation:focus-visible .edge {
  stroke: var(--action-primary);
  stroke-width: 3;
}
.selected .edge-label-bg,
.relation:focus-visible .edge-label-bg {
  stroke: var(--action-primary);
}
@media (max-width: 700px) {
  .designer-canvas {
    min-height: 380px;
  }
  .canvas-controls {
    top: 12px;
    bottom: auto;
    left: 12px;
  }
  .canvas-help {
    display: none;
  }
}
</style>
