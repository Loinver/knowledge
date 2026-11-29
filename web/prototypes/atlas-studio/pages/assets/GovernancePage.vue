<script setup lang="ts">
import {
  ArrowUpRight,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Columns3,
  Download,
  FileCode2,
  LockKeyhole,
  Play,
  Search,
  ShieldCheck,
} from '@lucide/vue'
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'

import { Button } from '@/components/ui/primitives/button'
import { Checkbox } from '@/components/ui/primitives/checkbox'
import { Input } from '@/components/ui/primitives/input'
import { Switch } from '@/components/ui/primitives/switch'

import Modal from '../../components/Modal.vue'
import PageHeader from '../../components/PageHeader.vue'
import StateSurface from '../../components/StateSurface.vue'
import StatusBadge from '../../components/StatusBadge.vue'
import { demo, notify, requestLeave, SAMPLE, useDraft } from '../../state'
import { cloneAsset, downloadText, frozen, getListState, propertyErrors } from './asset-state'
import { type GovernanceItem, governanceRows, publishedVersions, rules } from './governance-state'

const route = useRoute()
const router = useRouter()
const { t, locale } = useI18n()
const area = computed(() =>
  route.name === 'ontology-export'
    ? 'exchange'
    : route.name === 'governance-clauses'
      ? 'clauses'
      : 'rules',
)
const state = computed(() =>
  getListState(`governance-${area.value}`, ['code', 'category', 'scope', 'status', 'version']),
)
const isAdmin = computed(() => demo.role === 'admin' && demo.scenario !== 'forbidden')
const columnOptions = computed(() => [
  'code',
  'category',
  'scope',
  'status',
  'version',
  ...(area.value === 'rules' ? ['enabled'] : ['source']),
])
const columnsOpen = ref(false)
const label = (row: GovernanceItem) => t(`p.assets.governance.${row.key}.title`)
const rows = computed(() => governanceRows(area.value === 'clauses' ? 'clauses' : 'rules'))
const filtered = computed(() =>
  rows.value
    .filter(
      (row) =>
        (!state.value.status || row.status === state.value.status) &&
        `${row.code} ${label(row)} ${t(`p.assets.governance.categories.${row.category}`)}`
          .toLowerCase()
          .includes(state.value.search.toLowerCase()),
    )
    .sort((a, b) =>
      state.value.sort === 'name'
        ? label(a).localeCompare(label(b), locale.value)
        : a.code.localeCompare(b.code),
    ),
)
const pages = computed(() => Math.max(1, Math.ceil(filtered.value.length / state.value.size)))
const visible = computed(() =>
  filtered.value.slice(
    (state.value.page - 1) * state.value.size,
    state.value.page * state.value.size,
  ),
)
watch(
  () => [area.value, state.value.search, state.value.status, state.value.sort, state.value.size],
  () => {
    state.value.page = 1
  },
)
watch(pages, (value) => {
  if (state.value.page > value) state.value.page = value
})
const selected = computed(() => rows.value.filter((row) => state.value.selected.includes(row.id)))
function toggleSelection(id: string, checked: boolean | 'indeterminate') {
  state.value.selected =
    checked === true
      ? [...new Set([...state.value.selected, id])]
      : state.value.selected.filter((key) => key !== id)
}
function toggleColumn(key: string, checked: boolean | 'indeterminate') {
  state.value.columns =
    checked === true
      ? [...state.value.columns, key]
      : state.value.columns.filter((column) => column !== key)
}
const detail = ref<GovernanceItem | null>(null)
const sourceOpen = ref(false)
const editingRule = ref(false)
const expression = ref('')
const ruleError = ref('')
const dirty = computed(() => editingRule.value && expression.value !== detail.value?.expression)
function discard() {
  editingRule.value = false
  expression.value = detail.value?.expression || ''
  ruleError.value = ''
}
function saveRule(): boolean {
  if (!detail.value || !isAdmin.value) return false
  ruleError.value = !expression.value.trim()
    ? t('p.assets.governance.expressionRequired')
    : demo.scenario === 'partial' || demo.scenario === 'error'
      ? t('p.assets.errors.simulated')
      : ''
  if (ruleError.value) return false
  detail.value.expression = expression.value
  detail.value.version = '2.4'
  detail.value.status = 'NOT_RUN'
  discard()
  notify(t('p.assets.governance.ruleSaved'))
  return true
}
useDraft(dirty, saveRule, discard)
function openDetail(row: GovernanceItem) {
  detail.value = row
  sourceOpen.value = false
  discard()
}
async function closeDetail(value: boolean) {
  if (!value && (await requestLeave())) {
    discard()
    detail.value = null
    sourceOpen.value = false
  }
}
async function viewSource(row: GovernanceItem) {
  if (!(await requestLeave())) return
  detail.value = row
  sourceOpen.value = true
  discard()
}
function setEnabled(enabled: boolean) {
  if (!isAdmin.value) return
  selected.value.forEach((row) => {
    row.enabled = enabled
    row.status = enabled ? 'NOT_RUN' : 'NA'
  })
}
function setRuleEnabled(row: GovernanceItem, enabled: boolean) {
  if (!isAdmin.value) return
  row.enabled = enabled
  row.status = enabled ? 'NOT_RUN' : 'NA'
}
function checkRules() {
  if (!isAdmin.value) return
  const properties = demo.assets.find((row) => row.name === 'Employee')?.properties || []
  const errors = propertyErrors(properties)
  const requiredValid = ['employee_id', 'name'].every((name) =>
    properties.some((p) => p.name === name && p.required),
  )
  const typeValid = properties.every((p) =>
    ['string', 'integer', 'decimal', 'boolean', 'date', 'datetime', 'iri'].includes(p.type),
  )
  rules.forEach((rule) => {
    rule.status = !rule.enabled
      ? 'NA'
      : ['rule-unique', 'rule-optional'].includes(rule.id)
        ? 'NOT_RUN'
        : Object.keys(errors).length || (rule.id === 'rule-required' ? !requiredValid : !typeValid)
          ? 'VIOLATION'
          : 'PASS'
  })
  notify(t('p.assets.governance.localCheckFinished'), 'info')
}
watch(
  () => [route.name, route.query.id],
  () => {
    const id = String(route.query.id || '')
    detail.value = rows.value.find((row) => row.id === id) || null
    sourceOpen.value = false
    discard()
  },
  { immediate: true },
)
const exportVersion = ref('2.3')
const format = ref<'jsonld' | 'turtle'>('jsonld')
const exportPreview = ref(false)
const freezeOpen = ref(false)
const freezeError = ref('')
const exportRecords = computed(() =>
  exportVersion.value === 'draft'
    ? demo.assets.filter((asset) => asset.status !== 'ARCHIVED')
    : publishedVersions[exportVersion.value] ||
      Object.values(frozen).filter((row) => demo.assets.some((asset) => asset.id === row.id)),
)
const exportText = computed(() => {
  if (format.value === 'jsonld')
    return JSON.stringify(
      {
        '@context': {
          ent: 'https://example.org/enterprise#',
          rdfs: 'http://www.w3.org/2000/01/rdf-schema#',
          label: 'rdfs:label',
        },
        prototype: true,
        ontology: SAMPLE.ontologyId,
        version: exportVersion.value === 'draft' ? '2.4-DRAFT' : exportVersion.value,
        '@graph': exportRecords.value.map((asset) => ({
          '@id': `ent:${asset.name}`,
          '@type': 'rdfs:Class',
          label: [
            { '@value': asset.label, '@language': 'zh-Hans' },
            { '@value': asset.enLabel, '@language': 'en' },
          ],
          properties: asset.properties.map((p) => ({
            name: p.name,
            datatype: p.type,
            required: p.required,
          })),
        })),
      },
      null,
      2,
    )
  const literal = (value: string) => JSON.stringify(value)
  return [
    '# Simulated prototype export — in-memory content',
    '@prefix ent: <https://example.org/enterprise#> .',
    '@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .',
    '@prefix sh: <http://www.w3.org/ns/shacl#> .',
    '@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .',
    '',
    ...exportRecords.value.map((asset) => {
      const shape = asset.properties
        .map(
          (p) =>
            `  sh:property [ sh:path ent:${p.name} ; ${p.type === 'iri' ? 'sh:nodeKind sh:IRI' : `sh:datatype xsd:${p.type === 'datetime' ? 'dateTime' : p.type}`}${p.required ? ' ; sh:minCount 1' : ''} ]`,
        )
        .join(' ;\n')
      return `ent:${asset.name} a rdfs:Class ;\n  rdfs:label ${literal(asset.label)}@zh-Hans, ${literal(asset.enLabel)}@en .\nent:${asset.name}Shape a sh:NodeShape ;\n  sh:targetClass ent:${asset.name}${shape ? ` ;\n${shape}` : ''} .`
    }),
  ].join('\n')
})
function freezeDraft() {
  if (!isAdmin.value) return
  freezeError.value = ''
  if (demo.assets.some((row) => Object.keys(propertyErrors(row.properties)).length)) {
    freezeError.value = t('p.assets.governance.freezeInvalid')
    return
  }
  if (demo.scenario === 'partial' || demo.scenario === 'error') {
    freezeError.value = t('p.assets.errors.simulated')
    return
  }
  if (publishedVersions['2.4']) {
    freezeError.value = t('p.assets.governance.alreadyFrozen')
    return
  }
  publishedVersions['2.4'] = demo.assets
    .filter((asset) => asset.status !== 'ARCHIVED')
    .map((asset) => ({
      ...cloneAsset(asset),
      status: 'PUBLISHED',
      version: '2.4',
    }))
  exportVersion.value = '2.4'
  freezeOpen.value = false
  notify(t('p.assets.governance.frozenCreated'))
}
</script>

<template>
  <section class="page governance-page">
    <PageHeader
      :title="t(`p.assets.governance.titles.${area}`)"
      :description="t(`p.assets.governance.descriptions.${area}`)"
      :eyebrow="t('p.assets.governance.eyebrow')"
      ><Button v-if="area === 'rules' && isAdmin" variant="outline" @click="checkRules"
        ><Play />{{ t('p.assets.governance.runLocalCheck') }}</Button
      ><Button v-if="area === 'exchange'" @click="exportPreview = true"
        ><FileCode2 />{{ t('p.assets.governance.generatePreview') }}</Button
      ></PageHeader
    >
    <template v-if="area !== 'exchange'">
      <div v-if="area === 'rules'" class="callout governance-callout">
        <ShieldCheck :size="20" />
        <div>
          <strong>{{ t('p.assets.governance.fourStatesTitle') }}</strong>
          <p>{{ t('p.assets.governance.fourStatesHint') }}</p>
        </div>
      </div>
      <div class="panel governance-list">
        <div class="toolbar">
          <div class="search-control">
            <Search :size="17" /><Input
              v-model="state.search"
              :aria-label="t('p.assets.search')"
              :placeholder="t('p.assets.governance.search')"
            />
          </div>
          <select v-model="state.status" :aria-label="t('p.assets.statusFilter')">
            <option value="">{{ t('p.assets.allStatuses') }}</option>
            <option
              v-for="status in area === 'rules'
                ? ['PASS', 'VIOLATION', 'NA', 'NOT_RUN']
                : ['PUBLISHED', 'DRAFT']"
              :key="status"
              :value="status"
            >
              {{ t(`p.status.${status}`) }}
            </option></select
          ><select v-model="state.sort" :aria-label="t('p.assets.sort')">
            <option value="updated">{{ t('p.assets.governance.sortCode') }}</option>
            <option value="name">{{ t('p.assets.sortName') }}</option></select
          ><span class="spacer" /><Button variant="outline" @click="columnsOpen = !columnsOpen"
            ><Columns3 />{{ t('p.assets.columns') }}</Button
          >
        </div>
        <div v-if="columnsOpen" class="column-picker">
          <label v-for="column in columnOptions" :key="column"
            ><Checkbox
              :model-value="state.columns.includes(column)"
              @update:model-value="toggleColumn(column, $event)"
            />{{ t(`p.assets.governance.columns.${column}`) }}</label
          >
        </div>
        <div v-if="selected.length" class="selection-bar">
          <strong>{{ t('p.assets.selected', { count: selected.length }) }}</strong
          ><Button
            v-if="area === 'rules' && isAdmin"
            variant="ghost"
            size="sm"
            @click="setEnabled(true)"
            >{{ t('p.assets.governance.enable') }}</Button
          ><Button
            v-if="area === 'rules' && isAdmin"
            variant="ghost"
            size="sm"
            @click="setEnabled(false)"
            >{{ t('p.assets.governance.disable') }}</Button
          ><Button
            variant="ghost"
            size="sm"
            @click="
              downloadText(
                `${area}.prototype.json`,
                JSON.stringify({ prototype: true, items: selected }, null, 2),
              )
            "
            ><Download />{{ t('p.assets.exportSelected') }}</Button
          ><Button variant="ghost" size="sm" @click="state.selected = []">{{
            t('p.assets.clearSelection')
          }}</Button>
        </div>
        <StateSurface :empty="!filtered.length"
          ><div class="table-wrap">
            <table class="data-table governance-table">
              <thead>
                <tr>
                  <th>
                    <Checkbox
                      :model-value="
                        visible.length > 0 &&
                        visible.every((row) => state.selected.includes(row.id))
                      "
                      :aria-label="t('p.assets.selectAll')"
                      @update:model-value="
                        visible.forEach((row) => toggleSelection(row.id, $event))
                      "
                    />
                  </th>
                  <th>{{ t('p.assets.governance.columns.name') }}</th>
                  <th v-for="key in state.columns" :key="key">
                    {{ t(`p.assets.governance.columns.${key}`) }}
                  </th>
                  <th>{{ t('p.assets.actions') }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="row in visible" :key="row.id">
                  <td>
                    <Checkbox
                      :model-value="state.selected.includes(row.id)"
                      :aria-label="t('p.assets.selectRow', { name: row.code })"
                      @update:model-value="toggleSelection(row.id, $event)"
                    />
                  </td>
                  <td class="name-cell">
                    <button class="link-button" @click="openDetail(row)">
                      {{ label(row)
                      }}<span v-if="demo.scenario === 'long'">{{ t('p.assets.longSuffix') }}</span>
                    </button>
                    <p class="muted">{{ t(`p.assets.governance.${row.key}.summary`) }}</p>
                  </td>
                  <td v-for="key in state.columns" :key="key">
                    <StatusBadge v-if="key === 'status'" :status="row.status" /><Switch
                      v-else-if="key === 'enabled'"
                      :model-value="row.enabled"
                      :disabled="!isAdmin"
                      :aria-label="t('p.assets.governance.enableRule', { name: label(row) })"
                      @update:model-value="setRuleEnabled(row, $event)"
                    /><span v-else-if="key === 'category'">{{
                      t(`p.assets.governance.categories.${row.category}`)
                    }}</span
                    ><span v-else-if="key === 'scope'" class="mono">{{
                      route.query.asset || row.scope
                    }}</span
                    ><span v-else class="mono">{{
                      row[key as 'code' | 'version' | 'source']
                    }}</span>
                  </td>
                  <td>
                    <Button variant="ghost" size="sm" @click="openDetail(row)">{{
                      t('p.assets.view')
                    }}</Button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div></StateSurface
        >
        <footer class="list-footer">
          <span class="muted">{{ t('p.assets.total', { count: filtered.length }) }}</span
          ><label
            >{{ t('p.assets.perPage')
            }}<select v-model.number="state.size" :aria-label="t('p.assets.perPage')">
              <option v-for="size in [5, 10, 20]" :key="size" :value="size">{{ size }}</option>
            </select></label
          ><Button
            variant="outline"
            size="icon-sm"
            :disabled="state.page <= 1"
            :aria-label="t('p.assets.previous')"
            @click="state.page--"
            ><ChevronLeft /></Button
          ><span>{{ t('p.assets.pageNumber', { page: state.page, pages }) }}</span
          ><Button
            variant="outline"
            size="icon-sm"
            :disabled="state.page >= pages"
            :aria-label="t('p.assets.next')"
            @click="state.page++"
            ><ChevronRight
          /></Button>
        </footer>
      </div>
    </template>
    <StateSurface v-else
      ><div class="exchange-layout">
        <div class="panel">
          <h2 class="section-title">{{ t('p.assets.governance.exportHeading') }}</h2>
          <div class="form-grid exchange-form">
            <div class="field full-field">
              <label for="exchange-ontology">{{ t('p.assets.kinds.ontologies') }}</label
              ><Input
                id="exchange-ontology"
                :model-value="t('p.assets.detail.enterpriseOntology')"
                readonly
              />
            </div>
            <div class="field">
              <label for="export-version">{{ t('p.assets.detail.viewVersion') }}</label
              ><select id="export-version" v-model="exportVersion">
                <option value="2.3">{{ t('p.assets.detail.frozenVersion') }}</option>
                <option v-if="publishedVersions['2.4']" value="2.4">
                  {{ t('p.assets.governance.frozen24') }}
                </option>
                <option value="draft">{{ t('p.assets.governance.draft24') }}</option>
              </select>
            </div>
            <div class="field">
              <label for="exchange-format">{{ t('p.assets.governance.format') }}</label
              ><select id="exchange-format" v-model="format">
                <option value="jsonld">{{ t('p.assets.governance.jsonld') }}</option>
                <option value="turtle">{{ t('p.assets.governance.turtle') }}</option>
              </select>
            </div>
          </div>
          <div class="export-summary">
            <FileCode2 :size="22" />
            <div>
              <strong>{{
                t('p.assets.governance.exportSummary', { count: exportRecords.length })
              }}</strong>
              <p class="muted">{{ t('p.assets.governance.exportSummaryHint') }}</p>
            </div>
            <StatusBadge :status="exportVersion === 'draft' ? 'DRAFT' : 'PUBLISHED'" />
          </div>
          <Button @click="exportPreview = true"
            >{{ t('p.assets.governance.generatePreview') }}<ArrowUpRight
          /></Button>
        </div>
        <aside class="panel freeze-panel">
          <LockKeyhole :size="24" />
          <h2 class="section-title">{{ t('p.assets.governance.versionBoundary') }}</h2>
          <p>{{ t('p.assets.governance.versionBoundaryHint') }}</p>
          <dl>
            <div>
              <dt>{{ t('p.assets.detail.enterpriseOntology') }}</dt>
              <dd class="mono">
                {{ SAMPLE.ontologyVersion }} · {{ t('p.assets.governance.frozen') }}
              </dd>
            </div>
            <div>
              <dt>{{ t('p.assets.detail.employeeMapping') }}</dt>
              <dd class="mono">
                {{
                  t('p.assets.governance.mappingReference', {
                    mapping: SAMPLE.mappingVersion,
                    ontology: SAMPLE.ontologyVersion,
                  })
                }}
              </dd>
            </div>
            <div>
              <dt>{{ t('p.assets.governance.editableDraft') }}</dt>
              <dd class="mono">{{ t('p.assets.governance.draft24') }}</dd>
            </div>
          </dl>
          <Button
            v-if="isAdmin"
            variant="outline"
            :disabled="!!publishedVersions['2.4']"
            @click="freezeOpen = true"
            ><LockKeyhole />{{
              publishedVersions['2.4']
                ? t('p.assets.governance.alreadyFrozen')
                : t('p.assets.governance.freezeDraft')
            }}</Button
          >
        </aside>
      </div></StateSurface
    >
    <Modal
      :open="!!detail"
      :title="detail ? (sourceOpen ? t('p.assets.governance.sourceTitle') : label(detail)) : ''"
      :description="detail?.code"
      wide
      @update:open="closeDetail"
    >
      <template v-if="detail"
        ><div class="row">
          <StatusBadge :status="detail.status" /><span class="mono">{{ detail.version }}</span
          ><span v-if="area === 'rules'" class="muted">{{
            detail.enabled ? t('p.assets.governance.enabled') : t('p.assets.governance.disabled')
          }}</span>
        </div>
        <template v-if="sourceOpen"
          ><div class="source-reference">
            <BookOpen :size="22" />
            <div>
              <strong>{{ t('p.assets.detail.standardLabel') }}</strong>
              <p class="mono muted">
                {{ detail.source }} · {{ t('p.assets.governance.pageReference') }}
              </p>
            </div>
          </div>
          <blockquote>{{ t(`p.assets.governance.${detail.key}.sourceText`) }}</blockquote>
          <p class="callout warning">{{ t('p.assets.governance.sourceSimulation') }}</p>
          <Button variant="outline" @click="sourceOpen = false">{{
            t('p.assets.governance.returnRule')
          }}</Button></template
        >
        <template v-else
          ><p class="rule-summary">{{ t(`p.assets.governance.${detail.key}.summary`) }}</p>
          <div class="detail-grid">
            <div class="detail-item">
              <span>{{ t('p.assets.governance.columns.scope') }}</span
              ><strong class="mono">{{ route.query.asset || detail.scope }}</strong>
            </div>
            <div class="detail-item">
              <span>{{ t('p.assets.governance.columns.category') }}</span
              ><strong>{{ t(`p.assets.governance.categories.${detail.category}`) }}</strong>
            </div>
          </div>
          <div v-if="area === 'rules'" class="rule-expression">
            <label for="rule-expression">{{ t('p.assets.governance.expression') }}</label
            ><textarea
              v-if="editingRule"
              id="rule-expression"
              v-model="expression"
              rows="4"
              :aria-invalid="!!ruleError"
            />
            <pre v-else class="mono">{{ detail.expression }}</pre>
            <p v-if="ruleError" class="field-error" role="alert">{{ ruleError }}</p>
            <Button v-if="isAdmin && !editingRule" variant="outline" @click="editingRule = true">{{
              t('p.assets.governance.editRule')
            }}</Button
            ><Button v-else-if="editingRule" :disabled="!isAdmin" @click="saveRule">{{
              t('p.assets.save')
            }}</Button>
          </div>
          <div v-else class="clause-content">
            <h3 class="section-title">{{ t('p.assets.governance.clauseContent') }}</h3>
            <p>{{ t(`p.assets.governance.${detail.key}.sourceText`) }}</p>
          </div>
          <div class="rule-reference">
            <BookOpen :size="19" />
            <div>
              <span class="muted">{{ t('p.assets.governance.sourceTitle') }}</span
              ><strong class="mono">{{ detail.source }}</strong>
            </div>
            <Button variant="outline" @click="viewSource(detail)"
              >{{ t('p.assets.detail.viewSource') }}<ArrowUpRight
            /></Button>
          </div>
          <Button
            variant="ghost"
            @click="
              router.push({
                name: 'entity-detail',
                params: { id: String(route.query.asset || 'Employee') },
                query: { edit: route.query.property ? 'properties' : undefined },
              })
            "
            >{{ t('p.assets.governance.locateAsset') }}<ArrowUpRight /></Button
        ></template> </template
      ><template #footer
        ><Button variant="outline" @click="closeDetail(false)">{{
          t('p.assets.close')
        }}</Button></template
      >
    </Modal>
    <Modal
      :open="exportPreview"
      :title="t('p.assets.exportPreview')"
      :description="t('p.assets.simulationHint')"
      wide
      @update:open="exportPreview = $event"
    >
      <pre class="export-preview">{{ exportText }}</pre>
      <template #footer
        ><Button variant="outline" @click="exportPreview = false">{{ t('p.assets.close') }}</Button
        ><Button
          @click="
            downloadText(
              `enterprise-${exportVersion}.${format === 'jsonld' ? 'jsonld' : 'ttl'}`,
              exportText,
              format === 'jsonld' ? 'application/ld+json' : 'text/turtle',
            )
          "
          ><Download />{{ t('p.assets.download') }}</Button
        ></template
      ></Modal
    >
    <Modal
      :open="freezeOpen"
      :title="t('p.assets.governance.freezeDraft')"
      :description="t('p.assets.governance.freezeConfirmHint')"
      @update:open="freezeOpen = $event"
      ><div class="callout">
        <LockKeyhole :size="22" />
        <p>{{ t('p.assets.governance.freezeImpact') }}</p>
      </div>
      <p v-if="freezeError" class="field-error" role="alert">{{ freezeError }}</p>
      <template #footer
        ><Button variant="outline" @click="freezeOpen = false">{{ t('p.assets.cancel') }}</Button
        ><Button :disabled="!isAdmin" @click="freezeDraft">{{
          t('p.assets.governance.confirmFreeze')
        }}</Button></template
      ></Modal
    >
  </section>
</template>

<style scoped>
.governance-page {
  min-width: 0;
}
.governance-page :deep([data-slot='input']) {
  color: var(--foreground-primary);
}
.governance-page :deep([data-slot='button'][data-variant='default']) {
  color: var(--action-foreground);
}
.governance-page :deep([data-slot='button'][data-variant='outline']) {
  background: var(--surface-panel);
  color: var(--foreground-primary);
}
.exchange-layout > .panel {
  padding: 24px;
}
.governance-callout {
  display: flex;
  gap: 14px;
  align-items: flex-start;
  margin-bottom: 20px;
}
.governance-callout svg {
  color: var(--action-primary);
  flex-shrink: 0;
}
.governance-callout p {
  font-size: 13px;
  margin: 5px 0 0;
  line-height: 1.7;
}
.governance-list {
  padding: 0;
  overflow: hidden;
}
.governance-list .toolbar {
  padding: 16px 18px;
  flex-wrap: wrap;
}
.search-control {
  width: min(360px, 100%);
  position: relative;
}
.search-control svg {
  position: absolute;
  top: 50%;
  left: 12px;
  transform: translateY(-50%);
  color: var(--foreground-muted);
}
.search-control :deep(input) {
  padding-left: 38px;
}
.spacer {
  flex: 1;
}
.column-picker {
  padding: 16px 18px;
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  background: var(--surface-background);
}
.column-picker label {
  display: flex;
  align-items: center;
  gap: 8px;
}
.selection-bar {
  padding: 10px 18px;
  display: flex;
  gap: 12px;
  align-items: center;
  flex-wrap: wrap;
  background: var(--action-soft);
}
.governance-table {
  min-width: 850px;
}
.name-cell {
  min-width: 230px;
  max-width: 350px;
}
.name-cell .link-button {
  text-align: left;
}
.name-cell p {
  font-size: 12px;
  line-height: 1.6;
  margin: 6px 0 0;
}
.list-footer {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  padding: 14px 18px;
  border-top: 1px solid var(--border-default);
  font-size: 13px;
}
.list-footer > span:first-child {
  flex: 1;
}
.list-footer label {
  display: flex;
  gap: 8px;
  align-items: center;
}
.exchange-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 340px;
  gap: 24px;
}
.exchange-form {
  margin: 24px 0;
}
.full-field {
  grid-column: 1/-1;
}
.export-summary {
  display: flex;
  gap: 14px;
  align-items: center;
  padding: 20px 0;
  margin-bottom: 20px;
  border-top: 1px solid var(--border-default);
  border-bottom: 1px solid var(--border-default);
}
.export-summary > div {
  flex: 1;
}
.export-summary svg,
.freeze-panel > svg {
  color: var(--action-primary);
}
.export-summary p {
  margin: 6px 0 0;
  font-size: 13px;
}
.freeze-panel {
  align-self: start;
}
.freeze-panel h2 {
  margin-top: 14px;
}
.freeze-panel > p {
  line-height: 1.8;
  font-size: 13px;
  color: var(--foreground-muted);
  margin: 16px 0;
}
.freeze-panel dl > div {
  padding: 14px 0;
  border-top: 1px solid var(--border-default);
}
.freeze-panel dt {
  font-size: 12px;
  color: var(--foreground-muted);
}
.freeze-panel dd {
  margin: 6px 0 0;
}
select,
textarea {
  min-height: 36px;
  border: 1px solid var(--border-default);
  background: var(--surface-panel);
  color: var(--foreground-primary);
  padding: 8px 10px;
  border-radius: 7px;
  font: inherit;
}
select:focus-visible,
textarea:focus-visible {
  outline: 2px solid var(--action-primary);
  outline-offset: 2px;
}
textarea {
  width: 100%;
}
.rule-summary {
  margin: 20px 0;
  line-height: 1.8;
}
.rule-expression {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 12px;
  margin: 20px 0;
}
.rule-expression pre {
  width: 100%;
  padding: 16px;
  background: var(--surface-background);
  border: 1px solid var(--border-default);
  border-radius: 8px;
  white-space: pre-wrap;
  word-break: break-word;
}
.rule-expression textarea {
  font-family: monospace;
}
.rule-reference {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 18px 0;
  border-top: 1px solid var(--border-default);
}
.rule-reference div {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.rule-reference span {
  font-size: 12px;
}
.source-reference {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-top: 20px;
}
.source-reference p {
  margin-top: 5px;
  font-size: 12px;
}
blockquote {
  border-left: 3px solid var(--action-primary);
  padding: 18px 22px;
  margin: 24px 0;
  background: var(--action-soft);
  line-height: 1.9;
}
.clause-content {
  margin: 24px 0;
}
.clause-content p {
  line-height: 1.8;
}
.field-error {
  color: var(--status-violation);
  font-size: 13px;
}
.export-preview {
  max-height: 52vh;
  overflow: auto;
  padding: 18px;
  background: var(--surface-background);
  border: 1px solid var(--border-default);
  border-radius: 8px;
  font-size: 12px;
}
@media (max-width: 1000px) {
  .exchange-layout {
    grid-template-columns: 1fr;
  }
  .freeze-panel {
    width: 100%;
  }
}
@media (max-width: 650px) {
  .search-control {
    width: 100%;
  }
  .form-grid {
    grid-template-columns: 1fr;
  }
  .list-footer > span:first-child {
    flex-basis: 100%;
  }
  .export-summary {
    flex-wrap: wrap;
  }
  .rule-reference {
    flex-wrap: wrap;
  }
}
</style>
