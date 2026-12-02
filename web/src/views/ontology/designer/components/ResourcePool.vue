<script setup lang="ts">
import { useI18n } from 'vue-i18n'

import type { ResourceStatus } from '@/api/entity-types'
import { UiButton, UiInput } from '@/components/ui'

import type { PoolCategory, PoolKind } from '../composables/useResourcePool'

defineProps<{
  canvasCategories: readonly PoolCategory[]
  availableCategories: readonly PoolCategory[]
  canvasTotal: number
  selectedKey: string | null
  search: string
  busy: boolean
  frozen: boolean
}>()
const emit = defineEmits<{
  select: [kind: PoolKind, id: number]
  add: [kind: PoolKind, id: number]
  'update:search': [value: string]
}>()
const { t } = useI18n()
const statusColors: Record<ResourceStatus, string> = {
  PUBLISHED: 'var(--status-pass)',
  DRAFT: 'var(--status-not-run)',
  ARCHIVED: 'var(--status-na)',
}
function selectionKey(kind: PoolKind, id: number): string {
  if (kind === 'relation') return `rel-${id}`
  if (kind === 'domain') return `domain-${id}`
  return String(id)
}
</script>

<template>
  <aside id="designer-resources" class="panel pool" :aria-label="t('designer.resourcePool')">
    <div class="panel-head">
      <span>{{ t('designer.resourcePool') }}</span>
      <slot name="header-actions" />
    </div>
    <slot name="identity" />
    <UiInput
      :value="search"
      class="pool-search"
      clearable
      :placeholder="t('designerUi.searchResources')"
      :aria-label="t('designerUi.searchResources')"
      @update:value="emit('update:search', $event)"
    />
    <div class="pool-body">
      <slot name="actions" />
      <div class="pool-group">
        <span>{{ t('designer.inCanvas') }}</span>
        <span class="mono pool-count">{{ canvasTotal }}</span>
      </div>
      <template v-for="cat in canvasCategories" :key="`c-${cat.kind}`">
        <div v-if="cat.items.length" class="pool-subgroup">
          <span>{{ cat.label }}</span>
          <span class="mono">{{ cat.items.length }}</span>
        </div>
        <UiButton
          v-for="item in cat.items"
          :key="`c-${cat.kind}-${item.id}`"
          variant="ghost"
          size="small"
          attr-type="button"
          class="pool-item on"
          :class="{ active: selectedKey === selectionKey(cat.kind, item.id) }"
          @click="emit('select', cat.kind, item.id)"
        >
          <i
            class="dot"
            :style="{
              background:
                cat.kind === 'type'
                  ? 'var(--graph-entity)'
                  : cat.kind === 'relation'
                    ? 'var(--graph-relation)'
                    : 'var(--foreground-secondary)',
            }"
          />
          <span class="pool-name">{{ item.label }}</span>
          <!-- Missing endpoints remain visible even when the relation has no canvas edge. -->
          <span v-if="item.unconfigured" class="pool-tag">
            {{ t('designer.legendUnconfigured') }}
          </span>
        </UiButton>
      </template>
      <div v-if="!canvasTotal" class="pool-empty">{{ t('common.empty') }}</div>

      <div v-if="!frozen" class="pool-group">{{ t('designer.notInCanvas') }}</div>
      <template v-for="cat in frozen ? [] : availableCategories" :key="`a-${cat.kind}`">
        <div v-if="cat.items.length" class="pool-subgroup">
          <span>{{ cat.label }}</span>
          <span class="mono">{{ cat.items.length }}</span>
        </div>
        <UiButton
          v-for="item in cat.items"
          :key="`a-${cat.kind}-${item.id}`"
          variant="ghost"
          size="small"
          attr-type="button"
          class="pool-item addable"
          :disabled="busy || !item.canAdd"
          :title="cat.kind === 'domain' ? t('designer.addDomainMembersHint') : undefined"
          @click="emit('add', cat.kind, item.id)"
        >
          <i class="dot" :style="{ background: statusColors[item.status] }" />
          <span class="pool-name">{{ item.label }}</span>
          <span
            class="plus"
            :aria-label="
              t(cat.kind === 'domain' ? 'designer.addDomainMembers' : 'designer.addToCanvas')
            "
          />
        </UiButton>
      </template>
    </div>
    <div class="pool-foot">
      {{ t(frozen ? 'designerUi.frozenHint' : 'designerUi.workingHint') }}
    </div>
  </aside>
</template>

<style scoped>
.panel {
  display: flex;
  flex-direction: column;
  flex: none;
  background: var(--surface-panel);
  min-height: 0;
  border: 1px solid var(--border-default);
  border-radius: var(--radius-panel);
  overflow: hidden;
}
.pool {
  width: 224px;
}
.panel-head {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-3) var(--space-4);
  color: var(--foreground-secondary);
  font-size: var(--font-caption);
  border-bottom: 1px solid var(--border-muted);
  flex-wrap: wrap;
}
.panel-head > span:first-child {
  flex: 1;
}
.panel-head :deep(button:not(.panel-close)) {
  order: 3;
  flex: 0 0 100%;
}
.pool-search {
  margin: 10px;
  width: calc(100% - 20px);
}
.pool-body {
  flex: 1;
  padding: 10px;
  overflow: auto;
}
.pool-group {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 4px 6px;
  color: var(--foreground-muted);
  font-size: var(--font-caption);
}
.pool-subgroup {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 6px 6px 2px 10px;
  color: var(--foreground-secondary);
  font-size: var(--font-caption);
}
.pool-count {
  color: var(--foreground-muted);
  font-size: var(--font-caption);
}
.pool-item {
  display: flex;
  gap: var(--space-2);
  align-items: center;
  width: 100%;
  padding: 7px 10px;
  margin-bottom: var(--space-1);
  font: inherit;
  font-size: var(--font-caption);
  color: var(--foreground-secondary);
  text-align: left;
  cursor: pointer;
  background: var(--surface-raised);
  border: 1px solid var(--border-muted);
  border-radius: var(--radius-control);
  transition: border-color var(--duration-fast) var(--ease-out);
}
.pool-item:hover {
  border-color: var(--action-primary);
}
.pool-item.on {
  color: var(--foreground-primary);
  background: transparent;
  border-color: transparent;
}
.pool-item.active {
  background: var(--action-soft);
  border-color: var(--action-primary);
}
.pool-tag {
  flex: none;
  margin-left: auto;
  padding: 1px 6px;
  font-size: var(--font-caption);
  color: var(--status-not-run);
  border: 1px solid var(--status-not-run);
  border-radius: var(--radius-pill);
}
.pool-item.addable {
  background: transparent;
  border-color: transparent;
}
.pool-item:disabled {
  cursor: default;
  opacity: 0.65;
}
.pool-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.plus {
  margin-left: auto;
  color: var(--foreground-disabled);
}
.plus::before {
  content: '+';
}
.pool-empty {
  padding: 8px 6px;
  color: var(--foreground-disabled);
  font-size: var(--font-caption);
}
.pool-foot {
  padding: 10px 14px;
  color: var(--foreground-muted);
  font-size: var(--font-caption);
  line-height: 1.7;
  border-top: 1px solid var(--border-muted);
}
.dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  flex: none;
}
@container designer-workspace (max-width: 960px) {
  .pool {
    position: absolute;
    inset: 0 auto 0 0;
    z-index: 4;
    box-shadow: var(--shadow-raised);
    max-width: 90%;
  }
}
</style>
