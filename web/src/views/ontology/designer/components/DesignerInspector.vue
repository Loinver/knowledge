<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

import type { DataTypeProp, ResourceStatus } from '@/api/entity-types'
import type { ValidationState, ValidationSummary } from '@/api/validation'
import { UiAlert, UiButton } from '@/components/ui'

import type { SelectedInspector } from './inspectorTypes'

const props = defineProps<{
  selected: SelectedInspector | null
  properties: readonly DataTypeProp[]
  propertiesLoading: boolean
  propertiesError: string
  resourceContext: string
  canEdit: boolean
  validationSummary: ValidationSummary | null
  validationOpen: boolean
}>()
const emit = defineEmits<{
  close: []
  remove: [resourceId: number]
  'update:validationOpen': [open: boolean]
}>()
const { t, locale } = useI18n()
const statusColors: Record<ResourceStatus, string> = {
  PUBLISHED: 'var(--status-pass)',
  DRAFT: 'var(--status-not-run)',
  ARCHIVED: 'var(--status-na)',
}
const stateColors: Record<ValidationState, string> = {
  PASS: 'var(--status-pass)',
  VIOLATION: 'var(--status-violation)',
  NA: 'var(--status-na)',
  NOT_RUN: 'var(--status-not-run)',
}
const validationReadouts = computed(() =>
  (['PASS', 'VIOLATION', 'NA', 'NOT_RUN'] as const).map((state) => ({
    state,
    count: props.validationSummary?.[state.toLowerCase() as Lowercase<ValidationState>],
  })),
)
function pickLabel(labels: Record<string, string> | null | undefined, fallback: string): string {
  return labels?.[locale.value]?.trim() || `${fallback} (${t('enumDictionaries.untranslated')})`
}
</script>

<template>
  <aside id="designer-inspector" class="panel inspector" :aria-label="t('designer.inspector')">
    <div class="panel-head">
      <span>{{ t('designer.inspector') }}</span
      ><UiButton
        variant="ghost"
        size="small"
        class="panel-close"
        attr-type="button"
        @click="emit('close')"
      >
        {{ t('common.close') }}
      </UiButton>
    </div>
    <div v-if="selected" class="inspect-body">
      <div class="inspect-title">
        <i
          class="dot"
          :style="{
            background:
              selected.kind === 'entity'
                ? 'var(--graph-entity)'
                : selected.kind === 'relation'
                  ? 'var(--graph-relation)'
                  : 'var(--foreground-secondary)',
            width: '8px',
            height: '8px',
          }"
        />
        <b>{{ selected.label }}</b>
        <span class="status-tag" :style="{ '--dot': statusColors[selected.status] }">
          <i class="status-dot" />
          {{ t(`resourceStatus.${selected.status}`) }}
        </span>
      </div>
      <span class="iri inspect-iri">{{ selected.iri }}</span>
      <p class="resource-context">{{ resourceContext }}</p>

      <dl class="inspect-kv">
        <dt>{{ t('common.name') }}</dt>
        <dd class="mono">{{ selected.name }}</dd>
        <template v-if="selected.kind === 'entity'">
          <dt>{{ t('designer.nodePosition') }}</dt>
          <dd class="mono">
            {{ t('designer.positionValue', { x: selected.x, y: selected.y }) }}
          </dd>
          <dt>{{ t('designer.domainMembership') }}</dt>
          <dd>
            {{
              selected.domainLabels.length
                ? selected.domainLabels.join(' · ')
                : t('common.noneValue')
            }}
          </dd>
        </template>
        <template v-else-if="selected.kind === 'relation'">
          <dt>{{ t('designer.relationDomain') }}</dt>
          <dd>{{ selected.domainLabel || t('common.noneValue') }}</dd>
          <dt>{{ t('designer.relationRange') }}</dt>
          <dd>{{ selected.rangeLabel || t('common.noneValue') }}</dd>
        </template>
        <template v-else>
          <dt>{{ t('designer.domainMembers') }}</dt>
          <dd class="mono">{{ selected.memberCount }}</dd>
        </template>
      </dl>

      <!-- 数据属性清单：装配时最需要知道这个类型有哪些属性（映射阶段依赖它） -->
      <div v-if="selected.kind === 'entity'" class="inspect-props">
        <div class="inspect-props-head">
          <span>{{ t('entityType.dataProps') }}</span>
          <span v-if="!propertiesLoading && !propertiesError" class="mono">{{
            properties.length
          }}</span>
        </div>
        <p v-if="propertiesLoading" class="inspect-empty">{{ t('common.loading') }}</p>
        <UiAlert v-else-if="propertiesError" type="error">{{ propertiesError }}</UiAlert>
        <template v-else-if="properties.length">
          <ul class="prop-list">
            <li v-for="prop in properties" :key="prop.name">
              <div class="prop-name">
                <strong>{{ pickLabel(prop.label_i18n, prop.name) }}</strong>
                <code>{{ prop.name }}</code>
              </div>
              <div class="prop-constraints">
                <span class="prop-type">{{ t(`entityProps.datatypes.${prop.datatype}`) }}</span>
                <span>{{
                  t(
                    !prop.nullable || (prop.min_cardinality ?? 0) > 0
                      ? 'assetWorkbench.required'
                      : 'assetWorkbench.optional',
                  )
                }}</span>
              </div>
            </li>
          </ul>
        </template>
        <p v-else class="inspect-empty">{{ t('common.empty') }}</p>
      </div>

      <p v-if="selected.kind === 'domain'" class="inspect-empty">
        {{ t('designer.domainMembersHint') }}
      </p>
      <UiButton v-else size="small" block :disabled="!canEdit" @click="emit('remove', selected.id)">
        {{ t('designer.removeFromCanvas') }}
      </UiButton>
    </div>
    <div v-else class="inspect-empty">{{ t('designer.selectNode') }}</div>
    <section class="inspection-validation">
      <header>{{ t('designer.validationTitle') }}</header>
      <div class="validation-readouts">
        <div
          v-for="entry in validationReadouts"
          :key="entry.state"
          :style="{ '--state': stateColors[entry.state] }"
        >
          <code>{{ entry.state }}</code
          ><strong>{{ entry.count ?? '—' }}</strong>
          <span>{{ t(`report.states.${entry.state}`) }}</span>
        </div>
      </div>
      <p v-if="!validationSummary">{{ t('studio.validationPending') }}</p>
      <UiButton
        size="small"
        :aria-expanded="validationOpen"
        @click="emit('update:validationOpen', !validationOpen)"
        >{{ t('report.results') }}</UiButton
      >
    </section>
  </aside>
</template>

<style scoped>
.inspection-validation {
  margin-top: auto;
  padding: var(--space-4);
  border-top: 1px solid var(--border-default);
  display: grid;
  gap: var(--space-3);
  background: var(--surface-inset);
}
.inspection-validation header {
  color: var(--foreground-primary);
  font-size: var(--font-caption);
  font-weight: 600;
}
.inspection-validation p {
  margin: 0;
  color: var(--foreground-secondary);
  font-size: var(--font-caption);
}
.validation-readouts {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-2);
}
.validation-readouts > div {
  padding: var(--space-2);
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 5px;
  border: 1px solid var(--border-default);
  background: var(--surface-panel);
}
.validation-readouts code,
.validation-readouts strong {
  color: var(--state);
  font-size: var(--font-caption);
}
.validation-readouts span {
  grid-column: 1 / -1;
  font-size: var(--font-caption);
  color: var(--foreground-secondary);
}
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

.inspector {
  width: 282px;
  overflow: auto;
}

.panel-head {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-3) var(--space-4);
  color: var(--foreground-secondary);
  font-size: var(--font-caption);
  border-bottom: 1px solid var(--border-muted);
}
.panel-head > span:first-child {
  flex: 1;
}
.panel-close {
  border: 0;
  background: transparent;
  color: var(--foreground-secondary);
  font: inherit;
  cursor: pointer;
  padding: var(--space-1);
}
.resource-context {
  margin: 0;
  padding: 10px;
  background: var(--surface-muted);
  border-radius: var(--radius-control);
  font-size: var(--font-caption);
}

/* ── 检查器 ─────────────────────────────────────────────── */
.inspect-body {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  padding: 14px;
}

.inspect-title {
  display: flex;
  gap: var(--space-2);
  align-items: center;
  flex-wrap: wrap;
}

.inspect-title b {
  font-weight: 500;
  overflow-wrap: anywhere;
}

.inspect-iri {
  max-width: 100%;
  white-space: normal;
  overflow-wrap: anywhere;
}

.inspect-kv {
  display: grid;
  grid-template-columns: 72px minmax(0, 1fr);
  gap: 7px 10px;
  margin: 0;
  font-size: var(--font-caption);
}

.inspect-kv dt {
  color: var(--foreground-muted);
}

.inspect-kv dd {
  margin: 0;
  overflow-wrap: anywhere;
}

.inspect-empty {
  padding: 18px 14px;
  color: var(--foreground-muted);
  font-size: var(--font-caption);
  line-height: 1.7;
}

/* ── 检查器 · 数据属性清单 ──────────────────────────────── */
.inspect-props {
  display: grid;
  gap: 6px;
  padding-top: 10px;
  border-top: 1px solid var(--border-muted);
}

.inspect-props-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: var(--font-caption);
  color: var(--foreground-secondary);
}

.prop-list {
  display: grid;
  gap: var(--space-1);
  padding: 0;
  margin: 0;
  list-style: none;
}

.prop-list li {
  display: flex;
  gap: 10px;
  align-items: baseline;
  justify-content: space-between;
  font-size: var(--font-caption);
  padding: 10px 0;
  border-bottom: 1px solid var(--border-muted);
}

.prop-name {
  display: grid;
  gap: 4px;
  min-width: 0;
  color: var(--foreground-primary);
  overflow-wrap: anywhere;
}
.prop-name strong {
  font-size: var(--font-small);
  font-weight: 500;
}
.prop-name code {
  color: var(--foreground-muted);
}
.prop-constraints {
  display: grid;
  flex: none;
  gap: 4px;
  text-align: right;
  color: var(--foreground-secondary);
}

.prop-type {
  flex: none;
  color: var(--foreground-muted);
}

.prop-more {
  margin: 0;
  font-size: var(--font-caption);
  color: var(--foreground-muted);
}

/* ── 共享 ───────────────────────────────────────────────── */
.dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  flex: none;
}

.status-tag {
  display: inline-flex;
  gap: 6px;
  align-items: center;
  padding: 2px 9px;
  font-size: var(--font-caption);
  color: var(--foreground-secondary);
  white-space: nowrap;
  border: 1px solid var(--border-muted);
  border-radius: var(--radius-pill);
}

.status-dot {
  width: 6px;
  height: 6px;
  background: var(--dot);
  border-radius: 50%;
}
@container designer-workspace (max-width: 960px) {
  .inspector {
    position: absolute;
    inset: 0 0 0 auto;
    z-index: 4;
    box-shadow: var(--shadow-raised);
    max-width: 90%;
  }
}
</style>
