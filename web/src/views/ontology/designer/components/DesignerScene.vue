<script setup lang="ts">
import { useI18n } from 'vue-i18n'

import type { ResourceStatus } from '@/api/entity-types'

// Render a fixed scene; camera, pointer capture, selection and saved positions belong to the page.
defineProps<{
  nodes: readonly {
    key: string
    label: string
    name: string
    iri: string
    status: ResourceStatus
    x: number
    y: number
  }[]
  edges: readonly {
    id: number
    key: string
    d: string
    lx: number
    ly: number
    labelWidth: number
    label: string
    displayLabel: string
    status: ResourceStatus
  }[]
  domainBands: readonly {
    id: number
    label: string
    x: number
    y: number
    w: number
    h: number
    count: number
  }[]
  selectedKey: string | null
  draggingKey: string | undefined
  worldWidth: number
  worldHeight: number
  nodeWidth: number
  nodeHeight: number
  statusColors: Readonly<Record<ResourceStatus, string>>
}>()
const emit = defineEmits<{
  selectNode: [key: string]
  selectRelation: [id: number]
  nodePointerDown: [key: string, event: PointerEvent]
}>()
const { t } = useI18n()
</script>

<template>
  <svg class="edges" :width="worldWidth" :height="worldHeight">
    <defs>
      <marker
        id="edge-arrow"
        viewBox="0 0 10 10"
        refX="9"
        refY="5"
        markerWidth="6"
        markerHeight="6"
        orient="auto-start-reverse"
      >
        <path
          d="M2 1L8 5L2 9"
          fill="none"
          stroke="var(--graph-relation)"
          stroke-width="1.5"
          stroke-linecap="round"
        />
      </marker>
    </defs>

    <!-- 业务域分区：画在连线与节点之下，让「域」在画布上可见 -->
    <g v-for="band in domainBands" :key="`band-${band.id}`" class="band">
      <rect
        :x="band.x"
        :y="band.y"
        :width="band.w"
        :height="band.h"
        rx="14"
        class="band-rect"
        :class="{ 'band-rect--empty': band.count === 0 }"
      />
      <text :x="band.x + 14" :y="band.y + 17" class="band-label">
        {{ band.label }} · {{ band.count }}
      </text>
    </g>

    <g
      v-for="edge in edges"
      :key="edge.key"
      class="edge"
      :class="{ selected: selectedKey === edge.key }"
    >
      <path
        class="edge-hit"
        :d="edge.d"
        fill="none"
        stroke="transparent"
        stroke-width="18"
        pointer-events="stroke"
        tabindex="0"
        role="button"
        :data-selection="edge.key"
        :aria-label="t('designer.selectRelation', { name: edge.label })"
        @click.stop="emit('selectRelation', edge.id)"
        @keydown.enter.stop="emit('selectRelation', edge.id)"
        @keydown.space.prevent.stop="emit('selectRelation', edge.id)"
      />
      <path
        :d="edge.d"
        fill="none"
        :stroke="
          selectedKey === edge.key
            ? 'var(--action-primary)'
            : edge.status === 'PUBLISHED'
              ? 'var(--graph-relation)'
              : 'var(--border-emphasis)'
        "
        :stroke-width="selectedKey === edge.key ? 2.6 : 1.6"
        marker-end="url(#edge-arrow)"
      />
      <g
        class="edge-label-button"
        role="button"
        :aria-label="t('designer.selectRelation', { name: edge.label })"
        @click.stop="emit('selectRelation', edge.id)"
      >
        <title>{{ edge.label }}</title>
        <rect
          :x="edge.lx - edge.labelWidth / 2"
          :y="edge.ly - 13"
          :width="edge.labelWidth"
          height="26"
          rx="5"
        />
        <text :x="edge.lx" :y="edge.ly + 4" text-anchor="middle" class="edge-label">
          {{ edge.displayLabel }}
        </text>
      </g>
    </g>
  </svg>

  <div
    v-for="node in nodes"
    :key="node.key"
    class="node"
    role="button"
    tabindex="0"
    :aria-label="node.label"
    :aria-pressed="selectedKey === node.key"
    :data-selection="node.key"
    :title="node.label + '\n' + node.iri"
    :class="{ on: selectedKey === node.key, dragging: draggingKey === node.key }"
    :style="{
      left: `${node.x}px`,
      top: `${node.y}px`,
      width: `${nodeWidth}px`,
      height: `${nodeHeight}px`,
    }"
    @pointerdown="emit('nodePointerDown', node.key, $event)"
    @keydown.enter.stop="emit('selectNode', node.key)"
    @keydown.space.prevent.stop="emit('selectNode', node.key)"
  >
    <span class="node-head">
      <svg class="node-icon" viewBox="0 0 20 20" aria-hidden="true">
        <path d="m10 2 7 4v8l-7 4-7-4V6Zm0 8 7-4M10 10 3 6m7 4v8" />
      </svg>
      <span class="node-label">{{ node.label }}</span>
    </span>
    <span class="node-meta">{{ node.name }}</span>
    <span class="node-status" :style="{ color: statusColors[node.status] }">{{
      t(`resourceStatus.${node.status}`)
    }}</span>
  </div>
</template>

<style scoped>
.edges {
  position: absolute;
  top: 0;
  left: 0;
  pointer-events: none;
  overflow: visible;
}

.edge-label {
  font-size: var(--font-small);
  fill: var(--foreground-secondary);
  pointer-events: none;
}
.edge-label-button {
  pointer-events: all;
  cursor: pointer;
}
.edge-label-button rect {
  fill: var(--surface-panel);
  stroke: var(--border-default);
}
.edge.selected .edge-label-button rect {
  fill: var(--action-soft);
  stroke: var(--action-primary);
}
.edge.selected .edge-label {
  fill: var(--action-primary);
}
.edge-hit {
  cursor: pointer;
}
.edge-hit:focus-visible {
  stroke: var(--action-primary);
  stroke-opacity: 0.35;
  stroke-width: 18;
  outline: none;
}

.node {
  position: absolute;
  display: flex;
  flex-direction: column;
  gap: 3px;
  justify-content: center;
  padding: 0 12px;
  cursor: grab;
  background: var(--surface-panel);
  border: 1px solid var(--border-emphasis);
  border-radius: var(--radius-control);
  transition: box-shadow var(--duration-fast) var(--ease-out);
}

.node:hover {
  box-shadow: var(--shadow-raised);
}

.node.on {
  border-color: var(--action-primary);
  box-shadow: var(--glow);
}

.node.dragging {
  cursor: grabbing;
  box-shadow: var(--glow);
}

.node-head {
  display: flex;
  gap: 7px;
  align-items: center;
}

.node-label {
  font-size: var(--font-small);
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.node-icon {
  width: 18px;
  height: 18px;
  flex: none;
  fill: none;
  stroke: var(--graph-entity);
  stroke-width: 1.3;
}
.node-status {
  color: var(--foreground-muted);
  font-size: var(--font-caption);
  padding-left: 25px;
}

.node-iri {
  overflow: hidden;
  color: var(--action-primary);
  font-size: var(--font-caption);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.node-meta {
  color: var(--foreground-muted);
  font-size: var(--font-caption);
  padding-left: 25px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* ── 业务域分区 ─────────────────────────────────────────── */
.band-rect {
  fill: var(--action-soft);
  stroke: var(--border-default);
  stroke-width: 1;
}

/* 还没有成员上画布的域：虚线框，一眼看出「这个域还是空的」 */
.band-rect--empty {
  fill: transparent;
  stroke-dasharray: 6 5;
}

.band-label {
  font-size: var(--font-caption);
  font-weight: 500;
  fill: var(--foreground-secondary);
}
</style>
