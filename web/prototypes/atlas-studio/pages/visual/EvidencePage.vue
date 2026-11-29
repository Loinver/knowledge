<script setup lang="ts">
import { ArrowUpRight, Database, FileText, GitBranch, Pencil, PlayCircle, Quote } from '@lucide/vue'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'

import { Button } from '@/components/ui/primitives/button'

import Modal from '../../components/Modal.vue'
import PageHeader from '../../components/PageHeader.vue'
import StateSurface from '../../components/StateSurface.vue'
import StatusBadge from '../../components/StatusBadge.vue'
import { demo, SAMPLE } from '../../state'
import { integrationState } from '../integration/integrationState'
import { contextTrace, entityById, facts, fieldTrace, resultForRun, typeLabel } from './model'

const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()
const reference = ref<'row' | 'document' | null>(null)
const run = computed(() =>
  resultForRun(typeof route.query.run === 'string' ? route.query.run : undefined),
)
const sourceId = computed(() => run.value?.revision.sourceId ?? SAMPLE.sourceId)
const selectedEntity = computed(() =>
  entityById(String(route.query.entity ?? SAMPLE.employeeId), run.value),
)
const fact = computed(() =>
  route.query.field
    ? null
    : (facts.find((entry) => entry.id === Number(route.query.fact)) ??
      facts.find(
        (entry) =>
          entry.source === selectedEntity.value?.id || entry.target === selectedEntity.value?.id,
      )),
)
const sourceEntity = computed(() =>
  fact.value ? entityById(fact.value.source, run.value) : selectedEntity.value,
)
const field = computed(() => String(route.query.field ?? fact.value?.field ?? 'department_id'))
const trace = computed(() => fieldTrace(run.value, sourceEntity.value?.id ?? '', field.value))
const context = computed(() => contextTrace(fact.value?.id ?? 0))
const sourceField = computed(() => trace.value?.source ?? context.value?.source ?? field.value)
const structured = computed(() =>
  Boolean(
    trace.value &&
    (!fact.value ||
      (fact.value.relation === 'memberOf' && trace.value.outputValue === fact.value.target)),
  ),
)
const relationMismatch = computed(() =>
  Boolean(fact.value?.relation === 'memberOf' && trace.value?.outputValue !== fact.value.target),
)
const table = computed(() =>
  structured.value ? (run.value?.revision.table ?? SAMPLE.table) : (context.value?.table ?? ''),
)
const rowKey = computed(() =>
  structured.value ? (sourceEntity.value?.id ?? SAMPLE.employeeId) : (context.value?.rowKey ?? ''),
)
const fieldValue = computed(() =>
  dataValue(
    trace.value?.outputValue ?? context.value?.value ?? sourceEntity.value?.attrs[field.value],
    field.value,
  ),
)
function dataValue(value: unknown, key = '') {
  if (typeof value === 'boolean') return t(`p.visual.common.${value ? 'yes' : 'no'}`)
  if (value == null) return t('p.visual.common.dash')
  const names: Record<string, string> = { personLin: 'lin', personChen: 'chen', personZhou: 'zhou' }
  return key === 'name' && names[String(value)]
    ? t(`p.visual.names.${names[String(value)]}`)
    : String(value)
}
const sourceStatus = computed(
  () =>
    integrationState.sources.find((source) => source.id === sourceId.value)?.status ?? 'NOT_RUN',
)
const back = computed(() =>
  typeof route.query.return === 'string' &&
  route.query.return.startsWith('/') &&
  !route.query.return.startsWith('//')
    ? route.query.return
    : `/graph/entities/${selectedEntity.value?.id ?? SAMPLE.employeeId}`,
)
const available = computed(() =>
  Boolean(
    run.value && selectedEntity.value && (fact.value || selectedEntity.value.type === 'Employee'),
  ),
)
function name(id: string) {
  const entity = entityById(id, run.value)
  return entity ? t(`p.visual.names.${entity.nameKey}`, { id }) : id
}
function openCatalog() {
  router.push({
    path: '/datasources/preview',
    query: {
      source: sourceId.value,
      table: table.value,
      row: rowKey.value,
      field: sourceField.value,
      return: route.fullPath,
    },
  })
}
function openDocument(edit = false) {
  router.push({
    path: `/knowledge-bases/${SAMPLE.kbId}`,
    query: {
      doc: SAMPLE.docId,
      evidence: 'chunk-handbook-01',
      edit: edit ? 'document' : undefined,
      return: route.fullPath,
    },
  })
}
</script>

<template>
  <div class="page">
    <PageHeader
      :title="t('p.visual.evidence.title')"
      :description="t('p.visual.evidence.description')"
      :back="back"
      :eyebrow="t('p.visual.graph.eyebrow')"
      ><Button
        v-if="selectedEntity"
        variant="outline"
        @click="
          router.push({
            path: `/graph/entities/${selectedEntity.id}`,
            query: { return: route.fullPath, run: run?.id },
          })
        "
        >{{ t('p.visual.evidence.entity') }}<ArrowUpRight /></Button
    ></PageHeader>
    <StateSurface :empty="!available"
      ><template v-if="available && selectedEntity"
        ><section class="fact-banner panel">
          <div class="icon-box"><GitBranch :size="24" /></div>
          <div>
            <p class="eyebrow">
              {{
                fact ? t('p.visual.evidence.selectedFact') : t('p.visual.evidence.selectedProperty')
              }}
            </p>
            <h2 v-if="fact">
              {{ name(fact.source) }}<span>{{ t(`p.visual.relations.${fact.relation}`) }}</span
              >{{ name(fact.target) }}
            </h2>
            <h2 v-else>
              {{ name(selectedEntity.id) }}<span class="mono">{{ field }}</span
              ><strong>{{ fieldValue }}</strong>
            </h2>
            <p class="mono muted">
              {{ fact ? t('p.visual.graph.factId', { id: fact.id }) : selectedEntity.id }} ·
              {{ typeLabel(selectedEntity.type, locale) }}
            </p>
          </div>
          <StatusBadge :status="structured ? (run?.status ?? 'NOT_RUN') : 'NOT_RUN'" />
        </section>
        <div v-if="!structured" class="callout warning">
          {{
            relationMismatch
              ? t('p.visual.evidence.relationMismatch', {
                  expected: fact?.target,
                  actual: fieldValue,
                })
              : context
                ? t('p.visual.evidence.contextFixtureEvidence')
                : t('p.visual.evidence.noStructuredEvidence')
          }}
        </div>
        <div class="evidence-layout">
          <main class="trace-main">
            <section v-if="structured || context" class="trace-step">
              <div class="step-marker"><Database :size="19" /></div>
              <div class="step-content">
                <div class="step-heading">
                  <div>
                    <p class="eyebrow">{{ t('p.visual.evidence.structured') }}</p>
                    <h2>{{ t('p.visual.names.erp') }}</h2>
                  </div>
                  <StatusBadge :status="sourceStatus" />
                </div>
                <div class="trace-values">
                  <div>
                    <span>{{ t('p.visual.evidence.source') }}</span
                    ><strong class="mono">{{ sourceId }}</strong>
                  </div>
                  <div>
                    <span>{{ t('p.visual.evidence.table') }}</span
                    ><strong class="mono">{{ table }}</strong>
                  </div>
                  <div>
                    <span>{{ t('p.visual.evidence.rowKey') }}</span
                    ><strong class="mono">{{ rowKey }}</strong>
                  </div>
                  <div>
                    <span>{{ t('p.visual.evidence.field') }}</span
                    ><strong class="mono" data-testid="source-field">{{ sourceField }}</strong>
                  </div>
                </div>
                <div class="field-evidence">
                  <code
                    >{{ sourceField }} ·
                    {{ t(`p.visual.evidence.transforms.${trace?.transform || 'NONE'}`) }} ·
                    {{ field }}</code
                  ><span>{{ t('p.visual.common.arrow') }}</span
                  ><strong class="mono" data-testid="output-value">{{ fieldValue }}</strong>
                </div>
                <p class="muted">{{ t('p.visual.evidence.rowHint') }}</p>
                <p data-testid="source-sample-value">
                  {{
                    t('p.visual.evidence.currentSampleValue', {
                      value: dataValue(trace?.sourceValue ?? context?.value, sourceField),
                    })
                  }}
                </p>
                <p class="muted">{{ t('p.visual.evidence.sampleNotSnapshot') }}</p>
                <div class="row">
                  <Button variant="outline" @click="reference = 'row'"
                    ><Quote />{{ t('p.visual.evidence.viewReference') }}</Button
                  ><Button variant="link" @click="openCatalog"
                    >{{ t('p.visual.evidence.openCatalog') }}<ArrowUpRight
                  /></Button>
                </div>
              </div>
            </section>
            <section class="trace-step">
              <div class="step-marker"><PlayCircle :size="19" /></div>
              <div class="step-content">
                <p class="eyebrow">{{ t('p.visual.evidence.transformation') }}</p>
                <h2 class="mono">{{ run?.id ?? SAMPLE.runId }}</h2>
                <StatusBadge :status="run?.status ?? 'NOT_RUN'" />
                <p>
                  {{
                    t(
                      structured ? 'p.visual.evidence.runHint' : 'p.visual.evidence.contextRunHint',
                      { ontology: run?.revision.ontologyVersion, mapping: run?.revision.version },
                    )
                  }}
                </p>
                <p class="callout warning">
                  {{
                    t('p.visual.graph.runSummary', {
                      total: run?.total,
                      accepted: run?.accepted,
                      failed: run?.failed,
                    })
                  }}
                </p>
                <dl class="detail-grid">
                  <div class="detail-item">
                    <dt>{{ t('p.visual.evidence.task') }}</dt>
                    <dd class="mono">{{ run?.taskId ?? SAMPLE.taskId }}</dd>
                  </div>
                  <div class="detail-item">
                    <dt>{{ t('p.visual.evidence.mapping') }}</dt>
                    <dd class="mono">
                      {{ run?.revision.id ?? SAMPLE.mappingId }} ·
                      {{ run?.revision.version ?? SAMPLE.mappingVersion }}
                    </dd>
                  </div>
                  <div class="detail-item">
                    <dt>{{ t('p.visual.evidence.ontology') }}</dt>
                    <dd class="mono">
                      {{ run?.revision.ontologyId ?? SAMPLE.ontologyId }} ·
                      {{ run?.revision.ontologyVersion ?? SAMPLE.ontologyVersion }}
                    </dd>
                  </div>
                </dl>
                <div class="row">
                  <Button
                    variant="outline"
                    @click="
                      router.push({
                        path: '/extraction/runs',
                        query: { run: run?.id ?? SAMPLE.runId, return: route.fullPath },
                      })
                    "
                    >{{ t('p.visual.evidence.viewRun') }}<ArrowUpRight /></Button
                  ><Button
                    variant="link"
                    :disabled="demo.role !== 'admin'"
                    @click="
                      router.push({
                        path: '/extraction',
                        query: {
                          mapping: run?.revision.id ?? SAMPLE.mappingId,
                          field,
                          return: route.fullPath,
                        },
                      })
                    "
                    ><Pencil />{{ t('p.visual.evidence.editMapping') }}</Button
                  >
                </div>
              </div>
            </section>
            <section class="trace-step">
              <div class="step-marker"><FileText :size="19" /></div>
              <div class="step-content">
                <div class="step-heading">
                  <div>
                    <p class="eyebrow">{{ t('p.visual.evidence.documentContext') }}</p>
                    <h2>{{ t('p.visual.names.handbook') }}</h2>
                  </div>
                  <span class="mono muted">{{ SAMPLE.docId }}</span>
                </div>
                <blockquote>{{ t('p.visual.evidence.snippet') }}</blockquote>
                <p class="muted">{{ t('p.visual.evidence.documentHint') }}</p>
                <div class="row">
                  <Button variant="outline" @click="reference = 'document'"
                    ><Quote />{{ t('p.visual.evidence.viewReference') }}</Button
                  ><Button variant="link" @click="openDocument()"
                    >{{ t('p.visual.evidence.openDocument') }}<ArrowUpRight
                  /></Button>
                </div>
              </div>
            </section>
          </main>
          <aside class="trace-sidebar panel">
            <h2 class="section-title">{{ t('p.visual.evidence.context') }}</h2>
            <p class="muted">{{ t('p.visual.evidence.contextHint') }}</p>
            <dl>
              <dt>{{ t('p.visual.evidence.entityIri') }}</dt>
              <dd class="mono">{{ selectedEntity.iri }}</dd>
              <dt>{{ t('p.visual.evidence.batch') }}</dt>
              <dd class="mono">{{ run?.id ?? SAMPLE.runId }}</dd>
              <dt>{{ t('p.visual.evidence.frozen') }}</dt>
              <dd><StatusBadge status="PUBLISHED" /></dd>
            </dl>
            <div class="callout warning">{{ t('p.visual.evidence.simulated') }}</div>
            <h3>{{ t('p.visual.evidence.manageSource') }}</h3>
            <p class="muted">{{ t('p.visual.evidence.manageHint') }}</p>
            <Button
              variant="outline"
              :disabled="demo.role !== 'admin'"
              @click="
                router.push({
                  path: `/ontology/entity-types/${selectedEntity.type}`,
                  query: { edit: 'true', return: route.fullPath },
                })
              "
              ><Pencil />{{ t('p.visual.evidence.editEntityType') }}</Button
            >
            <p v-if="demo.role !== 'admin'" class="muted">{{ t('p.visual.common.viewer') }}</p>
          </aside>
        </div>
      </template></StateSurface
    >
    <Modal
      :open="reference !== null"
      :title="
        reference === 'row'
          ? t('p.visual.evidence.rowReference')
          : t('p.visual.evidence.documentReference')
      "
      :description="t('p.visual.evidence.referenceHint')"
      wide
      @update:open="
        (value) => {
          if (!value) reference = null
        }
      "
      ><template v-if="reference === 'row'"
        ><div class="callout">
          <span class="mono">{{ sourceId }} / {{ table }} / {{ rowKey }}</span>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>{{ t('p.visual.evidence.field') }}</th>
                <th>{{ t('p.visual.entity.value') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="(value, key) in trace?.sourceRow || context?.row || {}"
                :key="key"
                :class="{ highlighted: key === sourceField }"
              >
                <td class="mono">{{ key }}</td>
                <td class="mono">
                  {{ dataValue(value, key) }}
                </td>
              </tr>
            </tbody>
          </table>
        </div></template
      ><template v-else
        ><p class="mono muted">{{ SAMPLE.docId }} · {{ t('p.visual.evidence.chunkId') }}</p>
        <blockquote>{{ t('p.visual.evidence.snippet') }}</blockquote>
        <p>{{ t('p.visual.evidence.documentHint') }}</p></template
      ><template #footer
        ><Button variant="outline" @click="reference = null">{{
          t('p.visual.common.close')
        }}</Button
        ><Button @click="reference === 'row' ? openCatalog() : openDocument()"
          >{{ t('p.visual.evidence.openSource') }}<ArrowUpRight /></Button></template
    ></Modal>
  </div>
</template>

<style scoped>
.fact-banner {
  display: flex;
  align-items: center;
  gap: 18px;
}
.fact-banner > div:nth-child(2) {
  flex: 1;
  min-width: 0;
}
.fact-banner h2 {
  font-size: 20px;
  display: flex;
  align-items: center;
  gap: 16px;
  flex-wrap: wrap;
}
.fact-banner h2 > span {
  font-size: 14px;
  color: var(--foreground-muted);
  font-weight: 400;
}
.evidence-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 320px;
  gap: 32px;
  margin-top: 28px;
}
.trace-main {
  min-width: 0;
}
.trace-step {
  display: flex;
  gap: 20px;
  position: relative;
  padding-bottom: 28px;
}
.trace-step:not(:last-child)::before {
  content: '';
  position: absolute;
  left: 20px;
  top: 40px;
  bottom: 0;
  width: 1px;
  background: var(--border-default);
}
.step-marker {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: var(--action-soft);
  color: var(--action-primary);
  display: grid;
  place-items: center;
  flex-shrink: 0;
  z-index: 1;
}
.step-content {
  background: var(--surface-panel);
  border: 1px solid var(--border-default);
  border-radius: 10px;
  padding: 24px;
  flex: 1;
  min-width: 0;
}
.step-heading {
  display: flex;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
}
.step-content h2 {
  font-size: 18px;
  margin: 4px 0 16px;
}
.trace-values {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px 24px;
}
.trace-values span {
  display: block;
  color: var(--foreground-muted);
  font-size: 12px;
  margin-bottom: 5px;
}
.trace-values strong {
  font-weight: 500;
  overflow-wrap: anywhere;
}
.field-evidence {
  display: flex;
  gap: 16px;
  background: var(--action-soft);
  border-radius: 6px;
  padding: 14px;
  margin: 20px 0;
}
.trace-sidebar {
  align-self: start;
  position: sticky;
  top: 20px;
}
.trace-sidebar dd {
  overflow-wrap: anywhere;
  margin: 6px 0 20px;
  font-size: 12px;
}
.trace-sidebar dt {
  font-size: 12px;
  color: var(--foreground-muted);
}
blockquote {
  padding: 16px 20px;
  margin: 12px 0;
  border-left: 3px solid var(--action-primary);
  background: var(--surface-background);
  line-height: 1.8;
}
.highlighted {
  background: var(--action-soft);
}
.row {
  flex-wrap: wrap;
}
@media (max-width: 1100px) {
  .evidence-layout {
    grid-template-columns: 1fr;
  }
  .trace-sidebar {
    position: static;
  }
}
@media (max-width: 700px) {
  .step-content {
    padding: 16px;
  }
  .trace-step {
    gap: 10px;
  }
  .trace-values {
    grid-template-columns: 1fr;
  }
}
</style>
