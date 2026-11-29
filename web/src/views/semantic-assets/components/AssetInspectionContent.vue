<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'

import type { EntityType, EntityTypeUsages } from '@/api/entity-types'
import { entityTypesApi } from '@/api/entity-types'
import { ontologyApi } from '@/api/ontology'
import { ontologyHistoryApi } from '@/api/ontology-history'
import type { RelationTypeDetail, RelationTypeUsages } from '@/api/relations'
import { relationsApi } from '@/api/relations'
import { UiAlert, UiButton, UiTabPane, UiTabs, UiTag } from '@/components/ui'
import { useApiError } from '@/composables/useApiError'

const props = defineProps<{
  id: number
  kind: 'entity' | 'relation'
  typeNames?: Record<number, string>
}>()
const { t, locale } = useI18n()
const { toMessage } = useApiError()
const detail = ref<EntityType | RelationTypeDetail | null>(null)
const usages = ref<EntityTypeUsages | RelationTypeUsages | null>(null)
const detailLoading = ref(false)
const usagesLoading = ref(false)
const detailError = ref('')
const usagesError = ref('')
const tab = ref('properties')
type PinState = { loading: boolean; error: string; value?: number | null; found?: boolean }
const pins = ref<Record<number, PinState>>({})
let detailController: AbortController | undefined
let usagesController: AbortController | undefined
const pinControllers = new Map<number, AbortController>()
const entity = computed(() =>
  detail.value && !('domain_spec' in detail.value) ? detail.value : null,
)
const relation = computed(() =>
  detail.value && 'domain_spec' in detail.value ? detail.value : null,
)
const relations = computed(() =>
  usages.value && 'relations' in usages.value ? (usages.value.relations ?? []) : [],
)
const fields = computed(() =>
  entity.value
    ? (entity.value.data_props ?? []).map((field) => ({
        ...field,
        displayLabel: label(field.label_i18n),
        required: !field.nullable || (field.min_cardinality ?? 0) > 0,
      }))
    : (relation.value?.attribute_defs ?? []).map((field) => ({
        ...field,
        displayLabel: field.name,
        required: !field.nullable,
      })),
)
function label(value: Record<string, string> | null | undefined) {
  return value?.[locale.value]?.trim() || t('enumDictionaries.untranslated')
}
function cardinality(value?: { min: number; max: number }) {
  if (!value) return t('common.noneValue')
  return `${value.min} … ${value.max === -1 ? t('relationDetail.unbounded') : value.max}`
}
function abort() {
  detailController?.abort()
  usagesController?.abort()
  for (const controller of pinControllers.values()) controller.abort()
  pinControllers.clear()
}
async function loadDetail() {
  detailController?.abort()
  const controller = new AbortController()
  detailController = controller
  detail.value = null
  detailLoading.value = true
  detailError.value = ''
  try {
    const result =
      props.kind === 'entity'
        ? await entityTypesApi.get(props.id, controller.signal)
        : await relationsApi.get(props.id, controller.signal)
    if (!controller.signal.aborted) detail.value = result
  } catch (error) {
    if (!controller.signal.aborted) detailError.value = toMessage(error)
  } finally {
    if (!controller.signal.aborted) detailLoading.value = false
  }
}
async function loadUsages() {
  usagesController?.abort()
  const controller = new AbortController()
  usagesController = controller
  usages.value = null
  usagesLoading.value = true
  usagesError.value = ''
  try {
    const result =
      props.kind === 'entity'
        ? await entityTypesApi.usages(props.id, controller.signal)
        : await relationsApi.usages(props.id, controller.signal)
    if (!controller.signal.aborted) usages.value = result
  } catch (error) {
    if (!controller.signal.aborted) usagesError.value = toMessage(error)
  } finally {
    if (!controller.signal.aborted) usagesLoading.value = false
  }
}
async function inspectPin(ontologyId: number, revision: number) {
  pinControllers.get(ontologyId)?.abort()
  const controller = new AbortController()
  pinControllers.set(ontologyId, controller)
  const resourceId = props.id
  pins.value[ontologyId] = { loading: true, error: '' }
  try {
    const refs =
      revision > 0
        ? (
            await ontologyHistoryApi.contents(ontologyId, revision, controller.signal)
          ).resources.map((resource) => ({
            resource_id: resource.resource_id,
            pinned_revision: resource.revision,
          }))
        : await ontologyApi.refs(ontologyId, controller.signal)
    if (controller.signal.aborted) return
    const reference = refs.find((item) => item.resource_id === resourceId)
    pins.value[ontologyId] = {
      loading: false,
      error: '',
      value: reference?.pinned_revision,
      found: Boolean(reference),
    }
  } catch (error) {
    if (!controller.signal.aborted)
      pins.value[ontologyId] = { loading: false, error: toMessage(error) }
  } finally {
    if (pinControllers.get(ontologyId) === controller) pinControllers.delete(ontologyId)
  }
}
watch(
  () => [props.id, props.kind],
  () => {
    abort()
    pins.value = {}
    tab.value = 'properties'
    void loadDetail()
    void loadUsages()
  },
  { immediate: true },
)
onBeforeUnmount(abort)
</script>

<template>
  <div class="asset-inspection-content">
    <UiTabs v-model:value="tab" type="line">
      <UiTabPane
        name="properties"
        :tab="t(kind === 'entity' ? 'entityType.dataProps' : 'relationDetail.endpoints')"
      >
        <p v-if="detailLoading" role="status">{{ t('common.loading') }}</p>
        <UiAlert v-else-if="detailError" type="error" role="alert">
          {{ detailError }}<UiButton size="small" @click="loadDetail">{{ t('ui.retry') }}</UiButton>
        </UiAlert>
        <template v-else-if="detail">
          <p v-if="detail.definition_i18n?.[locale]" class="definition">
            {{ detail.definition_i18n[locale] }}
          </p>
          <dl v-if="relation" class="endpoint-details">
            <div>
              <dt>{{ t('relation.domain') }}</dt>
              <dd>
                {{
                  typeNames?.[relation.domain_spec.type_id] ?? `#${relation.domain_spec.type_id}`
                }}
              </dd>
              <small>{{ cardinality(relation.domain_spec.cardinality) }}</small>
            </div>
            <div>
              <dt>{{ t('relation.range') }}</dt>
              <dd>
                {{ typeNames?.[relation.range_spec.type_id] ?? `#${relation.range_spec.type_id}` }}
              </dd>
              <small>{{ cardinality(relation.range_spec.cardinality) }}</small>
            </div>
          </dl>
          <h3 v-if="relation">{{ t('relationDetail.attributeDefs') }}</h3>
          <ul v-if="fields.length" class="inspection-list property-list">
            <li v-for="field in fields" :key="field.name">
              <div>
                <strong>{{ field.displayLabel }}</strong
                ><code>{{ field.name }}</code>
              </div>
              <span class="field-type"
                >{{ field.datatype
                }}<small>{{
                  t(field.required ? 'assetWorkbench.required' : 'assetWorkbench.optional')
                }}</small></span
              >
            </li>
          </ul>
          <p v-else class="empty-note">
            {{ t(relation ? 'relationDetail.noAttributes' : 'common.empty') }}
          </p>
        </template>
      </UiTabPane>
      <UiTabPane
        name="relations"
        :tab="t(kind === 'entity' ? 'entityType.relations' : 'entityType.rules')"
      >
        <p v-if="usagesLoading" role="status">{{ t('common.loading') }}</p>
        <UiAlert v-else-if="usagesError" type="error" role="alert"
          >{{ usagesError
          }}<UiButton size="small" @click="loadUsages">{{ t('ui.retry') }}</UiButton></UiAlert
        >
        <template v-else-if="usages">
          <ul v-if="kind === 'entity' && relations.length" class="inspection-list">
            <li v-for="item in relations" :key="`${item.id}-${item.role}`">
              <RouterLink :to="{ name: 'relation-detail', params: { id: item.id } }">{{
                label(item.label_i18n)
              }}</RouterLink>
              <small
                >{{ t(item.role === 'domain' ? 'entityType.asDomain' : 'entityType.asRange') }} ·
                {{ label(item.other_label_i18n) }}</small
              >
            </li>
          </ul>
          <p v-else-if="kind === 'entity'" class="empty-note">{{ t('entityType.noRelations') }}</p>
          <ul v-else-if="usages.rules?.length" class="inspection-list">
            <li v-for="rule in usages.rules" :key="rule.id">
              <strong>{{ label(rule.name_i18n) }}</strong
              ><code>{{ rule.identifier }}</code>
            </li>
          </ul>
          <p v-else class="empty-note">{{ t('relationDetail.noRules') }}</p>
        </template>
      </UiTabPane>
      <UiTabPane name="validation" :tab="t('entityType.validationState')">
        <p v-if="usagesLoading" role="status">{{ t('common.loading') }}</p>
        <UiAlert v-else-if="usagesError" type="error" role="alert"
          >{{ usagesError
          }}<UiButton size="small" @click="loadUsages">{{ t('ui.retry') }}</UiButton></UiAlert
        >
        <template v-else-if="usages">
          <ul v-if="usages.validations?.length" class="inspection-list">
            <li v-for="check in usages.validations" :key="check.check_code">
              <div class="check-result">
                <code>{{ check.check_code }}</code
                ><UiTag
                  :type="
                    check.state === 'PASS'
                      ? 'success'
                      : check.state === 'VIOLATION'
                        ? 'error'
                        : check.state === 'NOT_RUN'
                          ? 'warning'
                          : 'default'
                  "
                  >{{ t(`report.states.${check.state}`) }}</UiTag
                >
              </div>
              <small v-if="check.message">{{ check.message }}</small>
            </li>
          </ul>
          <p v-else class="empty-note">{{ t('entityType.noValidation') }}</p>
        </template>
      </UiTabPane>
      <UiTabPane name="references" :tab="t('entityType.references')">
        <p v-if="usagesLoading" role="status">{{ t('common.loading') }}</p>
        <UiAlert v-else-if="usagesError" type="error" role="alert"
          >{{ usagesError
          }}<UiButton size="small" @click="loadUsages">{{ t('ui.retry') }}</UiButton></UiAlert
        >
        <template v-else-if="usages">
          <ul v-if="usages.ontologies?.length" class="inspection-list">
            <li v-for="ontology in usages.ontologies" :key="ontology.id" class="ontology-reference">
              <RouterLink :to="{ name: 'designer', query: { ontology: ontology.id } }">{{
                label(ontology.label_i18n)
              }}</RouterLink>
              <small>{{
                t('assetWorkbench.ontologyRevision', { revision: ontology.current_revision })
              }}</small>
              <UiButton
                size="small"
                :loading="pins[ontology.id]?.loading"
                @click="inspectPin(ontology.id, ontology.current_revision)"
                >{{ t('assetWorkbench.checkPin') }}</UiButton
              >
              <p v-if="pins[ontology.id]?.error" role="alert">{{ pins[ontology.id].error }}</p>
              <p v-else-if="pins[ontology.id]?.found !== undefined" class="pin-result">
                {{
                  !pins[ontology.id].found
                    ? t('assetWorkbench.referenceMissing')
                    : pins[ontology.id].value == null
                      ? t('assetWorkbench.unpinnedRevision')
                      : t('assetWorkbench.pinnedRevision', { revision: pins[ontology.id].value })
                }}
              </p>
            </li>
          </ul>
          <p v-else-if="!usages.domains?.length" class="empty-note">
            {{ t(kind === 'entity' ? 'entityType.notReferenced' : 'relationDetail.notReferenced') }}
          </p>
          <div v-if="usages.domains?.length" class="domain-references">
            <h3>{{ t('page.domains') }}</h3>
            <UiTag v-for="domain in usages.domains" :key="domain.id">{{
              label(domain.label_i18n)
            }}</UiTag>
          </div>
          <h3>{{ t('assetWorkbench.publishedHistory') }}</h3>
          <ul v-if="usages.revisions?.length" class="inspection-list">
            <li v-for="revision in usages.revisions" :key="revision.revision">
              <code>{{ `r${revision.revision}` }}</code
              ><small>{{
                new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(
                  new Date(revision.published_at),
                )
              }}</small>
            </li>
          </ul>
          <p v-else class="empty-note">{{ t('entityType.noRevisions') }}</p>
        </template>
      </UiTabPane>
    </UiTabs>
  </div>
</template>

<style scoped>
.asset-inspection-content {
  min-width: 0;
  font-size: 13px;
}
.asset-inspection-content :deep(.ui-tabs-list) {
  overflow-x: auto;
}
.definition,
.empty-note {
  margin: 12px 0;
  color: var(--foreground-secondary);
  line-height: 1.7;
}
.inspection-list {
  list-style: none;
  margin: 0;
  padding: 0;
}
.inspection-list li {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  padding: 12px 0;
  border-bottom: 1px solid var(--border-muted);
}
.inspection-list li:last-child {
  border-bottom: 0;
}
.property-list li {
  flex-direction: row;
  justify-content: space-between;
  gap: 16px;
}
.property-list li > div {
  min-width: 0;
}
strong {
  font-weight: 600;
}
code {
  display: block;
  color: var(--foreground-muted);
  font-size: 12px;
  overflow-wrap: anywhere;
}
small {
  display: block;
  color: var(--foreground-muted);
  font-size: 12px;
}
.field-type {
  flex: none;
  text-align: right;
  color: var(--foreground-secondary);
  font-size: 12px;
}
.field-type small {
  margin-top: 4px;
}
.check-result {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  width: 100%;
}
h3 {
  margin: 16px 0 6px;
  font-size: 13px;
}
.endpoint-details {
  display: grid;
  gap: 8px;
  margin: 12px 0;
}
.endpoint-details > div {
  padding: 12px;
  background: var(--surface-muted);
  border: 1px solid var(--border-muted);
  border-radius: var(--radius-control);
}
dt {
  font-size: 12px;
  color: var(--foreground-muted);
}
dd {
  margin: 6px 0;
  font-weight: 600;
}
.domain-references {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.domain-references h3 {
  width: 100%;
}
.pin-result {
  margin: 0;
  padding: 8px;
  background: var(--surface-muted);
  color: var(--foreground-secondary);
  border-radius: var(--radius-control);
}
</style>
