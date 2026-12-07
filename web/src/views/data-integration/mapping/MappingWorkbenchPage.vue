<script setup lang="ts">
import '../integration.css'

import { computed, inject, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { LocationQuery } from 'vue-router'
import { onBeforeRouteLeave, onBeforeRouteUpdate, useRoute, useRouter } from 'vue-router'

import type { Catalog, CatalogColumn, CatalogTable } from '@/api/datasources'
import { datasourcesApi, metadataApi } from '@/api/datasources'
import type { EntityType, EntityTypeBrief } from '@/api/entity-types'
import { entityTypesApi } from '@/api/entity-types'
import type { RunStartResponse } from '@/api/extraction'
import { extractionApi } from '@/api/extraction'
import type { FusionPolicy, Mapping, MappingGraphContext, MappingRevision } from '@/api/mappings'
import { mappingsApi } from '@/api/mappings'
import type { Ontology } from '@/api/ontology'
import { ontologyApi } from '@/api/ontology'
import type { RelationTypeBrief, RelationTypeDetail } from '@/api/relations'
import { relationsApi } from '@/api/relations'
import type { components } from '@/api/schema'
import { getSessionGeneration, hasSession } from '@/api/tokens'
import { FormContainer, FormField, SearchPanel, SearchTable } from '@/components/business'
import { fieldRules, readField, validateFieldValue } from '@/components/business/formValidation'
import PageHeader from '@/components/PageHeader.vue'
import {
  UiAlert,
  UiButton,
  UiCard,
  UiDrawer,
  UiDrawerContent,
  UiEmpty,
  UiInput,
  UiPopconfirm,
  UiSelect,
  UiSpin,
  UiTag,
} from '@/components/ui'
import type { FormInst, FormRules } from '@/components/ui/formTypes'
import { confirmDraftNavigation, registerDraft } from '@/composables/draftRegistry'
import { pageLifetimeKey } from '@/composables/pageLifetime'
import { useApiError } from '@/composables/useApiError'
import { useAsyncData } from '@/composables/useAsyncData'
import { usePageIdentity } from '@/layout/navigation/usePageIdentity'
import { useAuthStore } from '@/stores/auth'
import MappingTypeCanvas from '@/views/data-integration/components/MappingTypeCanvas.vue'
import type {
  MappingIssue,
  MappingSelection,
} from '@/views/data-integration/components/mappingTypeGraph'
import EntityMappingEditor from '@/views/data-integration/mapping/components/EntityMappingEditor.vue'
import ExtractionSuggestions from '@/views/data-integration/mapping/components/ExtractionSuggestions.vue'
import FrozenMapping from '@/views/data-integration/mapping/components/FrozenMapping.vue'
import MappingReviewRunPanel from '@/views/data-integration/mapping/components/MappingReviewRunPanel.vue'
import MappingSourcePanel from '@/views/data-integration/mapping/components/MappingSourcePanel.vue'
import RelationMappingEditor from '@/views/data-integration/mapping/components/RelationMappingEditor.vue'
import { useMappingPreview } from '@/views/data-integration/mapping/composables/useMappingPreview'
import type {
  EndpointCandidate,
  EntityDraft,
  EntityEditorPatch,
  FieldMap,
  RelationDraft,
  RelationEditorPatch,
  RelationMode,
} from '@/views/data-integration/mapping/mappingDraft'

type S = components['schemas']
type Datasource = components['schemas']['DatasourceBrief']
type EntityBrief = EntityTypeBrief
type EntityDetail = EntityType
type RelationBrief = RelationTypeBrief
type RelationDetail = RelationTypeDetail
type TransformKind = S['TransformKind']
type NullPolicy = S['NullPolicy']

const { t, locale } = useI18n()
const { toMessage: describeError } = useApiError()
const router = useRouter()
const route = useRoute()
const auth = useAuthStore()
const canWrite = computed(() => auth.user?.role === 'ADMIN' || auth.user?.role === 'EDITOR')
const isPublished = computed(() => selectedMapping.value?.status === 'PUBLISHED')
const readOnly = computed(() => !canWrite.value || isPublished.value)
const step = ref(1)
const loading = ref(false)
const mutationWorking = ref(false)
const validating = ref(false)
const mappingForm = ref<FormInst | null>(null)
const loadError = ref('')
const actionError = ref('')
const notice = ref('')
const mappings = ref<Mapping[]>([])
const datasources = ref<Datasource[]>([])
const ontologies = ref<Ontology[]>([])
const entityBriefs = ref<EntityBrief[]>([])
const relationBriefs = ref<RelationBrief[]>([])
const selectedMappingId = ref<number | null>(null)
const selectedDatasourceId = ref<number | null>(null)
const selectedOntologyId = ref<number | null>(null)
const mappingName = ref('')
const catalog = ref<Catalog | null>(null)
const metadataRevision = ref<number | null>(null)
const entityTypes = ref<EntityDetail[]>([])
const relationTypes = ref<RelationDetail[]>([])
const ontologyRefs = ref<S['OntologyRefOut'][]>([])
const loadedOntologyId = ref<number | null>(null)
const ontologyAssetsLoading = ref(false)
const ontologyAssetsReady = computed(
  () => selectedOntologyId.value !== null && loadedOntologyId.value === selectedOntologyId.value,
)
const entityMaps = ref<EntityDraft[]>([])
const relationMaps = ref<RelationDraft[]>([])
function draftContentSignature(): string {
  return JSON.stringify([
    selectedDatasourceId.value,
    selectedOntologyId.value,
    metadataRevision.value,
    sampleLimit.value,
    serializeDraft(),
  ])
}
function draftSignature(): string {
  return JSON.stringify([
    selectionGeneration,
    selectedMappingId.value,
    selectedMapping.value?.edit_revision,
    draftContentSignature(),
  ])
}
const draftRevision = ref<MappingRevision | null>(null)
const publishedRevision = ref<MappingRevision | null>(null)
const runResult = ref<RunStartResponse | null>(null)
const samplePreview = ref<S['PreviewResponse'] | null>(null)
const selectedSampleTable = ref<string | null>(null)
const sampleLimit = ref<number>(20)
const sampleQuery = ref('')
const appliedSampleQuery = ref('')
const samplePage = ref(1)
const samplePageSize = ref(20)
const sampleRows = computed(() =>
  (samplePreview.value?.rows ?? [])
    .map((values, rowIndex) => ({ rowIndex, values }))
    .filter(
      (row) =>
        !appliedSampleQuery.value ||
        Object.values(row.values).some((value) =>
          displayCell(value)
            .toLocaleLowerCase()
            .includes(appliedSampleQuery.value.toLocaleLowerCase()),
        ),
    ),
)
const sampleColumns = computed(() =>
  (samplePreview.value?.columns ?? []).map((column) => ({ key: column.name, title: column.name })),
)
function searchSample(query: string) {
  appliedSampleQuery.value = query.trim()
  samplePage.value = 1
}
function resetSampleSearch() {
  sampleQuery.value = ''
  searchSample('')
}
function resizeSamplePage(size: number) {
  samplePageSize.value = size
  samplePage.value = 1
}
watch([selectedDatasourceId, selectedSampleTable, samplePreview], resetSampleSearch)
const namespace = ref('')
const viewMode = ref<'graph' | 'table'>('table')
const selectedCanvasMapping = ref<MappingSelection | null>(null)
const frozenGraph = useAsyncData((signal) => {
  const revision = publishedRevision.value
  return revision && viewMode.value === 'graph'
    ? mappingsApi.graphContext(revision.id, signal)
    : Promise.resolve(null)
})
const graphContext = computed<MappingGraphContext | null>(() => {
  if (isPublished.value) return frozenGraph.data.value
  if (!ontologyAssetsReady.value) return null
  return {
    ontology_id: selectedOntologyId.value!,
    ontology_revision: null,
    frozen: false,
    types: [
      ...entityTypes.value.map((item) => ({
        id: item.id,
        kind: 'ENTITY' as const,
        name: item.name,
        iri: item.iri,
        label_i18n: item.label_i18n ?? null,
        properties: (item.data_props ?? []).map((prop) => prop.name),
      })),
      ...relationTypes.value.map((item) => ({
        id: item.id,
        kind: 'RELATION' as const,
        name: item.name,
        iri: item.iri,
        label_i18n: item.label_i18n ?? null,
        source_iri:
          entityTypes.value.find((entity) => entity.id === item.domain_spec.type_id)?.iri ?? null,
        target_iri:
          entityTypes.value.find((entity) => entity.id === item.range_spec.type_id)?.iri ?? null,
        properties: [],
      })),
    ],
  }
})
const graphDraft = computed(() => serializeDraft())
const selectedCanvasKey = computed(() => {
  const selection = selectedCanvasMapping.value
  const type = graphContext.value?.types.find(
    (item) => item.kind === selection?.kind && item.name === selection.name,
  )
  return selection
    ? `${selection.kind}:${type?.iri ?? `missing:${selection.kind}:${selection.name}`}`
    : undefined
})
const graphIssues = computed<MappingIssue[]>(() => [
  ...(preview.value?.entities ?? []).flatMap((entity, mapIndex) =>
    entity.errors.map((error) => ({
      kind: 'ENTITY' as const,
      name: entity.entity_type,
      table: entity.table,
      mapIndex,
      field: typeof error.field === 'string' ? error.field : undefined,
      message: [
        entity.table,
        error.field,
        describeError({ code: error.code ?? 'KG.VALIDATION_VIOLATION', params: error }),
      ]
        .filter(Boolean)
        .join(' · '),
    })),
  ),
  ...(preview.value?.relations ?? []).flatMap((relation, mapIndex) =>
    relation.errors.map((error) => ({
      kind: 'RELATION' as const,
      name: relation.relation_type,
      table: relation.table,
      mapIndex,
      field: typeof error.field === 'string' ? error.field : undefined,
      message: [
        relation.table,
        error.field,
        describeError({ code: error.code ?? 'KG.VALIDATION_VIOLATION', params: error }),
      ]
        .filter(Boolean)
        .join(' · '),
    })),
  ),
])
const mappingEditors = ref<HTMLElement | null>(null)
async function locateMapping(selection: MappingSelection): Promise<void> {
  selectedCanvasMapping.value = selection
  await nextTick()
  const elements = mappingEditors.value?.querySelectorAll<HTMLElement>(
    `[data-mapping-kind="${selection.kind}"]`,
  )
  const index =
    selection.mapIndex ??
    (selection.kind === 'ENTITY'
      ? entityMaps.value.findIndex((map) => map.entity_type === selection.name)
      : relationMaps.value.findIndex((map) => map.relation_type === selection.name))
  const element = elements?.[index]
  if (selection.kind === 'ENTITY' && selection.field && !isPublished.value) {
    const map = entityMaps.value[index]
    const field = map?.field_maps.find(
      (item) => item.target_attr === selection.field || item.source_field === selection.field,
    )
    if (map && field) {
      focusedField.value = fieldKey(map, field.target_attr)
      await nextTick()
      const row = fieldRows.get(focusedField.value)
      row?.scrollIntoView({ block: 'center', behavior: 'smooth' })
      row?.querySelector<HTMLElement>('input, button, [tabindex="0"]')?.focus()
      return
    }
  }
  element?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  ;(
    element?.querySelector<HTMLElement>('input, [role="combobox"], [tabindex="0"]') ?? element
  )?.focus()
}
const showAi = ref(false)
watch([selectedMappingId, selectedOntologyId], () => {
  selectedCanvasMapping.value = null
})
const selectionLoading = ref(false)
const selectionFailed = ref(false)
const savedContentSignature = ref('')
const discardedDraftSignature = ref('')
function navigationSignature(): string {
  return JSON.stringify([
    selectedMappingId.value,
    mappingName.value,
    selectedOntologyId.value,
    serializeDraft(),
  ])
}
const hasUnsavedChanges = computed(
  () => savedContentSignature.value !== JSON.stringify(serializeDraft()),
)
const navigationDirty = computed(
  () =>
    !readOnly.value &&
    !selectionLoading.value &&
    !selectionFailed.value &&
    discardedDraftSignature.value !== navigationSignature() &&
    (selectedMapping.value
      ? hasUnsavedChanges.value
      : !!mappingName.value.trim() ||
        !!selectedOntologyId.value ||
        entityMaps.value.length > 0 ||
        relationMaps.value.length > 0),
)
const draftSession = hasSession() ? getSessionGeneration() : undefined
function ownsDraftSession(): boolean {
  return draftSession === undefined || (hasSession() && draftSession === getSessionGeneration())
}
function confirmDiscard(): boolean {
  return (
    !ownsDraftSession() ||
    !navigationDirty.value ||
    typeof window === 'undefined' ||
    window.confirm(t('ui.unsaved'))
  )
}
const pageLifetime = inject(pageLifetimeKey, null)
const unregisterDraft = registerDraft({
  owner: pageLifetime?.owner,
  version: navigationSignature,
  dirty: () => ownsDraftSession() && navigationDirty.value,
  busy: () => ownsDraftSession() && (mutationWorking.value || validating.value),
  confirm: () => typeof window !== 'undefined' && window.confirm(t('ui.unsaved')),
  acknowledge: () => {
    discardedDraftSignature.value = navigationSignature()
  },
})
function beforeUnload(event: BeforeUnloadEvent) {
  if (
    !ownsDraftSession() ||
    (!navigationDirty.value && !mutationWorking.value && !validating.value)
  )
    return
  event.preventDefault()
  event.returnValue = ''
}
onBeforeRouteLeave(
  (to) => pageLifetime?.approved() || confirmDraftNavigation(to, pageLifetime?.owner),
)
onBeforeRouteUpdate((to) => {
  const requested = routeId(to.query.mapping)
  if (
    requested !== selectedMappingId.value ||
    (to.query.mapping !== undefined && !requested) ||
    routeId(to.query.datasource) !== selectedDatasourceId.value
  )
    return pageLifetime?.approved() || confirmDraftNavigation(to, pageLifetime?.owner)
  return true
})
let restoringLocation = false
let locationActive = true
let locationGeneration = 0
function routeId(value: LocationQuery[string]): number | null {
  const id = typeof value === 'string' ? Number(value) : NaN
  return Number.isSafeInteger(id) && id > 0 ? id : null
}
function syncLocation(): void {
  if (
    !locationActive ||
    restoringLocation ||
    loading.value ||
    !!loadError.value ||
    selectionLoading.value ||
    selectionFailed.value
  )
    return
  const query = {
    ...route.query,
    mapping: selectedMappingId.value ? String(selectedMappingId.value) : undefined,
    datasource: selectedDatasourceId.value ? String(selectedDatasourceId.value) : undefined,
    step: String(step.value),
  }
  if (
    route.query.mapping !== query.mapping ||
    route.query.datasource !== query.datasource ||
    route.query.step !== query.step
  )
    void router.replace({ query })
}
async function restoreLocation(query: LocationQuery): Promise<void> {
  const generation = ++locationGeneration
  restoringLocation = true
  try {
    const mappingId = routeId(query.mapping)
    if (query.mapping !== undefined && !mappingId) {
      resetMapping()
      selectionFailed.value = true
      actionError.value = describeError({ code: 'KG.RESOURCE_NOT_FOUND' })
      return
    }
    if (mappingId !== selectedMappingId.value) await selectMapping(mappingId, true)
    if (generation !== locationGeneration || selectionFailed.value) return
    const datasourceId = routeId(query.datasource)
    if (datasourceId !== selectedDatasourceId.value) await chooseDatasource(datasourceId)
    if (generation !== locationGeneration) return
    const requestedStep = Number(query.step)
    if (Number.isInteger(requestedStep) && requestedStep >= 1 && requestedStep <= 5) {
      // Preview results are transient and must be produced again after a reload.
      step.value = !selectedMappingId.value
        ? 1
        : requestedStep === 4 && !preview.value && !isPublished.value
          ? 3
          : requestedStep
    }
  } finally {
    if (generation === locationGeneration) {
      restoringLocation = false
      syncLocation()
    }
  }
}
const focusedField = ref('')
const fieldRows = new Map<string, HTMLElement>()
const relationRows = new Map<number, HTMLElement>()
let datasourceGeneration = 0
let ontologyGeneration = 0
let selectionController: AbortController | undefined
let assetController: AbortController | undefined
let lifecycleController: AbortController | undefined
let selectionGeneration = 0
let nextLocalId = 1

const selectedMapping = computed(
  () => mappings.value.find((item) => item.id === selectedMappingId.value) ?? null,
)
const mappingPreview = useMappingPreview({
  getMapping: () => selectedMapping.value,
  getDatasourceId: () => selectedDatasourceId.value,
  getLimit: () => sampleLimit.value,
  getSignature: draftSignature,
  getGeneration: () => selectionGeneration,
})
const {
  preview,
  previewInvalidated,
  loading: previewLoading,
  error: previewError,
  resultErrorCount,
  currentPreviewIsClean,
  clear: clearMappingPreview,
  invalidate: invalidateMappingPreview,
  execute: executeMappingPreview,
  acceptSavedDraft: acceptPreviewSavedDraft,
} = mappingPreview
const working = computed({
  get: () => mutationWorking.value || previewLoading.value || ontologyAssetsLoading.value,
  set: (value: boolean) => {
    mutationWorking.value = value
  },
})
watch(
  previewError,
  (error) => {
    if (error && !isCanceled(error)) actionError.value = describeError(error)
  },
  { flush: 'sync' },
)
const selectedOntology = computed(
  () => ontologies.value.find((item) => item.id === selectedOntologyId.value) ?? null,
)
const allTables = computed(() =>
  (catalog.value?.schemas ?? []).flatMap((schema) =>
    schema.tables.map((table) => ({ schema: schema.schema, ...table })),
  ),
)
const tableOptions = computed(() =>
  allTables.value.map((table) => ({
    value: tableValue(table.schema, table.name),
    label: `${table.schema}.${table.name}`,
  })),
)
const entityOptions = computed(() =>
  entityTypes.value.map((item) => ({ value: item.name, label: resourceLabel(item) })),
)
const relationOptions = computed(() =>
  relationTypes.value.map((item) => ({ value: item.name, label: resourceLabel(item) })),
)
function hasMappedProperties(map: EntityDraft): boolean {
  const properties =
    entityTypes.value.find((item) => item.name === map.entity_type)?.data_props ?? []
  return (
    map.field_maps.length > 0 &&
    properties.every((property) =>
      map.field_maps.some((field) => field.target_attr === property.name),
    )
  )
}
const canSaveDraft = computed(() => {
  if (readOnly.value || !ontologyAssetsReady.value) return false
  if (!mappingName.value.trim() || !selectedOntologyId.value || entityMaps.value.length === 0)
    return false
  const entitiesComplete = entityMaps.value.every((map) => {
    return (
      Boolean(getTable(map.schema, map.table)) &&
      (!map.match_keys.length || Boolean(map.fusion && map.key_fields.length)) &&
      hasMappedProperties(map) &&
      map.field_maps.every((field) => hasSourceField(map, field.source_field)) &&
      map.field_maps.every(
        (field) => field.null_policy !== 'DEFAULT' || Boolean(field.default_value?.trim()),
      )
    )
  })
  const relationsComplete = relationMaps.value.every((map) => {
    if (!map.relation_type || !getTable(map.schema, map.table)) return false
    if (map.mode === 'FK') return Boolean(map.fk_field)
    const endpointOk = (side: 'source' | 'target') => {
      const single = map[`${side}_field`] && map[`${side}_ref_table`] && map[`${side}_ref_field`]
      const candidates = map[`${side}_candidates`]
      const candidatesOk =
        candidates.length > 0 &&
        candidates.every(
          (candidate) =>
            candidate.field &&
            candidate.ref_table &&
            (!map[`${side}_type_field`] || candidate.when),
        )
      return (single || candidatesOk) && (!map[`${side}_via_table`] || map[`${side}_via_field`])
    }
    return (
      endpointOk('source') &&
      endpointOk('target') &&
      map.attributes.every((attribute) => Boolean(attribute.field))
    )
  })
  return entitiesComplete && relationsComplete
})
const canPublish = computed(() =>
  Boolean(
    selectedMapping.value &&
    selectedMapping.value.status !== 'PUBLISHED' &&
    selectedOntology.value?.status === 'PUBLISHED' &&
    draftRevision.value &&
    canSaveDraft.value &&
    currentPreviewIsClean.value,
  ),
)
const canRun = computed(() =>
  Boolean(canWrite.value && selectedDatasourceId.value && publishedRevision.value),
)
const savedRevisionLabel = computed(() =>
  selectedMapping.value?.status === 'PUBLISHED'
    ? `rev.${selectedMapping.value.current_revision}`
    : draftRevision.value
      ? t('dataAccess.mapping.draft')
      : t('dataAccess.mapping.unsaved'),
)
const metadataTableCount = computed(() => catalog.value?.table_count ?? 0)
const metadataColumnCount = computed(() => catalog.value?.column_count ?? 0)

// A read-through view of the existing refs, never a second editable draft.
const formModel = computed(() => ({
  mappingName: mappingName.value,
  selectedOntologyId: selectedOntologyId.value,
  selectedDatasourceId: selectedDatasourceId.value,
  entityMaps: entityMaps.value,
  relationMaps: relationMaps.value,
  sampleLimit: sampleLimit.value,
  namespace: namespace.value,
}))
const formRules = computed<FormRules>(() => {
  const required = { required: true, message: t('common.required') }
  const incomplete = t('dataAccess.mapping.errors.incomplete')
  const rules: FormRules = {
    mappingName: required,
    selectedOntologyId: required,
    selectedDatasourceId: required,
    sampleLimit: { required: true, type: 'integer', min: 1, max: 100, message: incomplete },
    entityMaps: { validator: () => entityMaps.value.length > 0, message: incomplete },
  }
  entityMaps.value.forEach((map, index) => {
    const path = `entityMaps.${index}`
    rules[`${path}.entity_type`] = [
      required,
      {
        validator: () => hasMappedProperties(map),
        message: incomplete,
      },
    ]
    rules[`${path}.table`] = {
      validator: () => Boolean(getTable(map.schema, map.table)),
      message: incomplete,
    }
    map.field_maps.forEach((field, fieldIndex) => {
      const fieldPath = `${path}.field_maps.${fieldIndex}`
      rules[`${fieldPath}.source_field`] = {
        validator: () => hasSourceField(map, field.source_field),
        message: incomplete,
      }
      if (field.null_policy === 'DEFAULT') rules[`${fieldPath}.default_value`] = required
    })
    if (map.match_keys.length) {
      rules[`${path}.key_fields`] = required
      rules[`${path}.fusion`] = { required: true, message: t('fusion.policyRequired') }
      if (map.fusion) {
        rules[`${path}.fusion.priority`] = {
          required: true,
          type: 'integer',
          min: 1,
          max: 1000000,
          message: incomplete,
        }
        rules[`${path}.fusion.null_policy`] = {
          validator: (_, value) => value === 'IGNORE' || value === 'KEEP',
          message: incomplete,
        }
        rules[`${path}.fusion.conflict_policy`] = {
          validator: (_, value) => value === 'PRIORITY' || value === 'QUARANTINE',
          message: incomplete,
        }
      }
    }
  })
  relationMaps.value.forEach((map, index) => {
    const path = `relationMaps.${index}`
    rules[`${path}.relation_type`] = required
    rules[`${path}.table`] = {
      validator: () => Boolean(getTable(map.schema, map.table)),
      message: incomplete,
    }
    if (map.mode === 'FK') rules[`${path}.fk_field`] = required
    else {
      for (const side of ['source', 'target'] as const) {
        const candidates = map[`${side}_candidates`]
        const single = Boolean(
          map[`${side}_field`] && map[`${side}_ref_table`] && map[`${side}_ref_field`],
        )
        if (!candidates.length) {
          for (const field of ['field', 'ref_table', 'ref_field'] as const)
            rules[`${path}.${side}_${field}`] = required
        } else if (!single) {
          candidates.forEach((_, candidateIndex) => {
            for (const field of [
              'field',
              'ref_table',
              ...(map[`${side}_type_field`] ? ['when'] : []),
            ])
              rules[`${path}.${side}_candidates.${candidateIndex}.${field}`] = required
          })
        }
        if (map[`${side}_via_table`]) rules[`${path}.${side}_via_field`] = required
      }
      map.attributes.forEach((_, attributeIndex) => {
        rules[`${path}.attributes.${attributeIndex}.field`] = required
      })
    }
  })
  return rules
})
async function invalidFields(errors: Record<string, string>) {
  const generation = selectionGeneration
  const first = Object.keys(errors)[0]
  if (!first) return
  step.value =
    first === 'mappingName' || first === 'selectedOntologyId'
      ? 1
      : first === 'selectedDatasourceId'
        ? 2
        : first === 'sampleLimit'
          ? 4
          : 3
  await nextTick()
  if (generation !== selectionGeneration) return
  // Candidate/via fields live inside details. Reveal them before FormContainer focuses.
  if (typeof document !== 'undefined')
    for (const details of document.querySelectorAll<HTMLDetailsElement>('.mapping-stage details'))
      details.open = true
}
async function validateMapping(paths?: string[]): Promise<boolean> {
  if (validating.value || working.value || !canWrite.value) return false
  const generation = selectionGeneration
  const signature = draftSignature()
  validating.value = true
  try {
    const rules = formRules.value
    const errors: Record<string, string> = {}
    for (const path of paths ?? Object.keys(rules)) {
      const error = await validateFieldValue(
        readField(formModel.value, path),
        fieldRules(rules, path),
        t('common.required'),
      )
      if (error) errors[path] = error
    }
    if (generation !== selectionGeneration || signature !== draftSignature() || !canWrite.value)
      return false
    if (Object.keys(errors).length) {
      await invalidFields(errors)
    }
    if (generation !== selectionGeneration || signature !== draftSignature() || !canWrite.value)
      return false
    if (mappingForm.value) await mappingForm.value.validate(undefined, paths)
    return (
      !Object.keys(errors).length &&
      generation === selectionGeneration &&
      signature === draftSignature() &&
      canWrite.value
    )
  } catch {
    return false
  } finally {
    if (generation === selectionGeneration) validating.value = false
  }
}

function errorCode(error: unknown): string {
  return typeof error === 'object' && error !== null && 'code' in error
    ? String(error.code)
    : 'NETWORK_ERROR'
}
function isCanceled(error: unknown): boolean {
  return errorCode(error) === 'ERR_CANCELED'
}
function resourceLabel(item: { name: string; label_i18n?: Record<string, string> | null }): string {
  return (
    item.label_i18n?.[locale.value]?.trim() ||
    `${item.name} (${t('enumDictionaries.untranslated')})`
  )
}
function tableValue(schema: string, table: string): string {
  return `${schema}::${table}`
}
function tableParts(value: string): { schema: string; table: string } {
  const splitAt = value.indexOf('::')
  return splitAt < 0
    ? { schema: 'main', table: value }
    : { schema: value.slice(0, splitAt), table: value.slice(splitAt + 2) }
}
function getTable(schema: string, table: string): CatalogTable | undefined {
  return catalog.value?.schemas
    .find((item) => item.schema === schema)
    ?.tables.find((item) => item.name === table)
}
function tableColumns(schema: string, table: string): CatalogColumn[] {
  return getTable(schema, table)?.columns ?? []
}
function fieldOptions(schema: string, table: string) {
  return tableColumns(schema, table).map((column) => ({
    label: `${column.name} · ${column.type}`,
    value: column.name,
  }))
}
function incrementalFieldOptions(map: EntityDraft) {
  return tableColumns(map.schema, map.table)
    .filter((column) => /INT/i.test(column.type))
    .map((column) => ({ label: column.name, value: column.name }))
}
function relationFieldOptions(map: RelationDraft, viaTable?: string) {
  return tableColumns(map.schema, viaTable || map.table).map((column) => ({
    label: column.name,
    value: column.name,
  }))
}
function refTableOptions() {
  return allTables.value.map((table) => ({
    value: table.name,
    label: `${table.schema}.${table.name}`,
  }))
}
function invalidatePreview(): void {
  invalidateMappingPreview()
  samplePreview.value = null
}
function fieldKey(map: EntityDraft, attribute: string): string {
  return `${map.localId}:${attribute}`
}
function registerFieldRow(key: string, element: HTMLElement | null): void {
  if (element) fieldRows.set(key, element)
  else fieldRows.delete(key)
}
function registerRelationRow(localId: number, element: HTMLElement | null): void {
  if (element) relationRows.set(localId, element)
  else relationRows.delete(localId)
}
function updateEntityField(map: EntityDraft, index: number, patch: Partial<FieldMap>): void {
  Object.assign(map.field_maps[index], patch)
  invalidatePreview()
}
function updateEntityMap(map: EntityDraft, patch: EntityEditorPatch): void {
  Object.assign(map, patch)
  invalidatePreview()
}
function updateRelationMap(map: RelationDraft, patch: RelationEditorPatch): void {
  Object.assign(map, patch)
  invalidatePreview()
}
function updateEndpointCandidate(
  map: RelationDraft,
  side: 'source' | 'target',
  index: number,
  patch: Partial<EndpointCandidate>,
): void {
  Object.assign(map[`${side}_candidates`][index], patch)
  invalidatePreview()
}
function updateRelationAttribute(map: RelationDraft, index: number, value: string): void {
  map.attributes[index].field = value
  invalidatePreview()
}
async function correctField(type: string, table: string, attribute: string): Promise<void> {
  const map = entityMaps.value.find((item) => item.entity_type === type && item.table === table)
  if (!map) return
  focusedField.value = fieldKey(map, attribute)
  step.value = 3
  viewMode.value = 'table'
  await nextTick()
  const row = fieldRows.get(focusedField.value)
  row?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  row?.querySelector<HTMLElement>('input, [tabindex="0"]')?.focus()
}
async function correctRelation(type: string, table: string): Promise<void> {
  const map = relationMaps.value.find((item) => item.relation_type === type && item.table === table)
  if (!map) return
  step.value = 3
  await nextTick()
  const row = relationRows.get(map.localId)
  row?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  row?.focus()
}
function hasSourceField(map: EntityDraft, field: string): boolean {
  return tableColumns(map.schema, map.table).some((column) => column.name === field)
}
function setEntityTable(map: EntityDraft, value: string | null): void {
  const parsed = tableParts(value ?? '')
  map.schema = parsed.schema
  map.table = parsed.table
  map.incremental_field = null
  map.key_fields = tableColumns(map.schema, map.table)
    .filter((column) => column.primary_key)
    .map((column) => column.name)
  for (const field of map.field_maps) {
    if (!hasSourceField(map, field.source_field)) field.source_field = ''
  }
  invalidatePreview()
}
function setRelationTable(map: RelationDraft, value: string | null): void {
  const parsed = tableParts(value ?? '')
  map.schema = parsed.schema
  map.table = parsed.table
  map.fk_field = ''
  map.source_field = ''
  map.target_field = ''
  invalidatePreview()
}
function toggleKeyField(map: EntityDraft, field: string, checked: boolean): void {
  map.key_fields = checked
    ? [...new Set([...map.key_fields, field])]
    : map.key_fields.filter((item) => item !== field)
  invalidatePreview()
}
function toggleMatchKey(map: EntityDraft, field: string, checked: boolean): void {
  map.match_keys = checked
    ? [...new Set([...map.match_keys, field])]
    : map.match_keys.filter((item) => item !== field)
  invalidatePreview()
}
function addEndpointCandidate(map: RelationDraft, side: 'source' | 'target'): void {
  const list = map[`${side}_candidates`]
  list.push({ field: '', ref_table: '', when: '', ref_entity_type: '' })
  invalidatePreview()
}
function removeEndpointCandidate(
  map: RelationDraft,
  side: 'source' | 'target',
  index: number,
): void {
  map[`${side}_candidates`].splice(index, 1)
  invalidatePreview()
}
function newFieldMap(property: S['DataTypePropOut']): FieldMap {
  return {
    target_attr: property.name,
    source_field: '',
    transform: 'IDENTITY',
    transform_params: null,
    null_policy: property.nullable ? 'NULLABLE' : 'REQUIRED',
    default_value: property.default_value ?? null,
  }
}
function newEntityMap(typeName: string): EntityDraft {
  const type = entityTypes.value.find((item) => item.name === typeName)
  return {
    localId: nextLocalId++,
    entity_type: typeName,
    table: '',
    schema: 'main',
    field_maps: (type?.data_props ?? []).map(newFieldMap),
    key_fields: [],
    incremental_field: null,
    match_keys: [],
    fusion: null,
  }
}
function addEntityMap(): void {
  if (readOnly.value || working.value || !ontologyAssetsReady.value) return
  const next =
    entityTypes.value.find(
      (item) => !entityMaps.value.some((map) => map.entity_type === item.name),
    ) ?? entityTypes.value[0]
  if (next) entityMaps.value.push(newEntityMap(next.name))
  invalidatePreview()
}
function changeEntityType(map: EntityDraft, typeName: string | null): void {
  const replacement = newEntityMap(typeName ?? '')
  map.entity_type = replacement.entity_type
  map.field_maps = replacement.field_maps
  invalidatePreview()
}
function addRelationMap(): void {
  if (readOnly.value || working.value || !ontologyAssetsReady.value) return
  const next = relationTypes.value.find(
    (item) => !relationMaps.value.some((map) => map.relation_type === item.name),
  )
  if (!next) return
  relationMaps.value.push(
    normalizeRelationMap({
      relation_type: next.name,
      attributes: (next.attribute_defs ?? []).map((item) => ({ attr: item.name, field: '' })),
    }),
  )
  invalidatePreview()
}
function changeRelationType(map: RelationDraft, typeName: string | null): void {
  map.relation_type = typeName ?? ''
  const type = relationTypes.value.find((item) => item.name === map.relation_type)
  map.attributes = (type?.attribute_defs ?? []).map((item) => ({ attr: item.name, field: '' }))
  invalidatePreview()
}
function removeEntityMap(localId: number): void {
  entityMaps.value = entityMaps.value.filter((item) => item.localId !== localId)
  invalidatePreview()
}
function removeRelationMap(localId: number): void {
  relationMaps.value = relationMaps.value.filter((item) => item.localId !== localId)
  invalidatePreview()
}
function recordOf(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {}
}
function textOf(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback
}
function normalizeEntityMap(value: unknown, enrich = true): EntityDraft {
  const row = recordOf(value)
  const maps = Array.isArray(row.field_maps) ? row.field_maps : []
  const fields = maps.map((item): FieldMap => {
    const field = recordOf(item)
    return {
      target_attr: textOf(field.target_attr),
      source_field: textOf(field.source_field),
      transform: (field.transform ?? 'IDENTITY') as TransformKind,
      transform_params: field.transform_params
        ? (JSON.parse(JSON.stringify(field.transform_params)) as Record<string, unknown>)
        : null,
      null_policy: (field.null_policy ?? 'NULLABLE') as NullPolicy,
      default_value: typeof field.default_value === 'string' ? field.default_value : null,
    }
  })
  const name = textOf(row.entity_type)
  const properties = enrich
    ? (entityTypes.value.find((item) => item.name === name)?.data_props ?? [])
    : []
  for (const property of properties)
    if (!fields.some((item) => item.target_attr === property.name))
      fields.push(newFieldMap(property))
  return {
    localId: nextLocalId++,
    entity_type: name,
    table: textOf(row.table),
    schema: textOf(row.schema, 'main'),
    incremental_field: textOf(row.incremental_field) || null,
    field_maps: fields,
    key_fields: Array.isArray(row.key_fields)
      ? row.key_fields.filter((item): item is string => typeof item === 'string')
      : [],
    match_keys: Array.isArray(row.match_keys)
      ? row.match_keys.filter((item): item is string => typeof item === 'string')
      : [],
    fusion: normalizeFusionPolicy(row.fusion),
  }
}
function normalizeFusionPolicy(value: unknown): FusionPolicy | null {
  const policy = recordOf(value)
  if (
    typeof policy.priority !== 'number' ||
    !Number.isInteger(policy.priority) ||
    policy.priority < 1 ||
    policy.priority > 1000000 ||
    (policy.null_policy !== 'IGNORE' && policy.null_policy !== 'KEEP') ||
    (policy.conflict_policy !== 'PRIORITY' && policy.conflict_policy !== 'QUARANTINE')
  )
    return null
  return {
    priority: policy.priority,
    null_policy: policy.null_policy,
    conflict_policy: policy.conflict_policy,
  }
}
function normalizeRelationMap(value: unknown): RelationDraft {
  const row = recordOf(value)
  const source = recordOf(row.source)
  const target = recordOf(row.target)
  const attributes = Array.isArray(row.attributes)
    ? row.attributes.map((item) => ({
        attr: textOf(recordOf(item).attr),
        field: textOf(recordOf(item).field),
      }))
    : []
  return {
    localId: nextLocalId++,
    relation_type: textOf(row.relation_type),
    mode: (row.mode ?? 'JUNCTION') as RelationMode,
    table: textOf(row.table),
    schema: textOf(row.schema, 'main'),
    fk_field: textOf(row.fk_field),
    source_field: textOf(source.field),
    source_ref_table: textOf(source.ref_table),
    source_ref_field: textOf(source.ref_field, 'id'),
    source_type_field: textOf(source.type_field),
    source_candidates: parseCandidates(source.candidates),
    source_via_table: textOf(recordOf(source.via).table),
    source_via_field: textOf(recordOf(source.via).field),
    source_via_ref_field: textOf(recordOf(source.via).ref_field, 'id'),
    target_field: textOf(target.field),
    target_ref_table: textOf(target.ref_table),
    target_ref_field: textOf(target.ref_field, 'id'),
    target_type_field: textOf(target.type_field),
    target_candidates: parseCandidates(target.candidates),
    target_via_table: textOf(recordOf(target.via).table),
    target_via_field: textOf(recordOf(target.via).field),
    target_via_ref_field: textOf(recordOf(target.via).ref_field, 'id'),
    attributes,
  }
}
function parseCandidates(value: unknown): EndpointCandidate[] {
  if (!Array.isArray(value)) return []
  return value.map((item) => {
    const row = recordOf(item)
    return {
      field: textOf(row.field),
      ref_table: textOf(row.ref_table),
      when: textOf(row.when),
      ref_entity_type: textOf(row.ref_entity_type),
    }
  })
}

async function loadInitial(): Promise<void> {
  lifecycleController?.abort()
  loading.value = true
  lifecycleController = new AbortController()
  loadError.value = ''
  const signal = lifecycleController.signal
  try {
    const [mappingItems, datasourceItems, ontologyItems, entityItems, relationItems] =
      await Promise.all([
        mappingsApi.list(signal),
        datasourcesApi.list({}, signal),
        ontologyApi.list({}, signal),
        entityTypesApi.list({}, signal),
        relationsApi.list({}, signal),
      ])
    if (signal.aborted) return
    mappings.value = mappingItems
    datasources.value = datasourceItems
    ontologies.value = ontologyItems
    entityBriefs.value = entityItems
    relationBriefs.value = relationItems
    await restoreLocation(route.query)
  } catch (error: unknown) {
    if (!signal.aborted && !isCanceled(error)) loadError.value = describeError(error)
  } finally {
    if (!signal.aborted) loading.value = false
  }
}
function clearOntologyAssets(): void {
  assetController?.abort()
  loadedOntologyId.value = null
  ontologyAssetsLoading.value = false
  ontologyRefs.value = []
  entityTypes.value = []
  relationTypes.value = []
}
async function loadOntologyAssets(ontologyId: number, signal: AbortSignal): Promise<void> {
  clearOntologyAssets()
  if (signal.aborted) return
  const controller = new AbortController()
  assetController = controller
  ontologyAssetsLoading.value = true
  const abortListener = () => controller.abort()
  signal.addEventListener('abort', abortListener, { once: true })
  try {
    const refs = await ontologyApi.refs(ontologyId, controller.signal)
    if (controller.signal.aborted || assetController !== controller) return
    const ids = new Set(refs.map((item) => item.resource_id))
    const entityRefs = entityBriefs.value.filter((item) => ids.has(item.id))
    const relationRefs = relationBriefs.value.filter((item) => ids.has(item.id))
    const [entities, relations] = await Promise.all([
      Promise.all(entityRefs.map((item) => entityTypesApi.get(item.id, controller.signal))),
      Promise.all(relationRefs.map((item) => relationsApi.get(item.id, controller.signal))),
    ])
    if (controller.signal.aborted || assetController !== controller) return
    ontologyRefs.value = refs
    entityTypes.value = entities
    relationTypes.value = relations
    loadedOntologyId.value = ontologyId
  } finally {
    if (assetController === controller) ontologyAssetsLoading.value = false
    signal.removeEventListener('abort', abortListener)
  }
}
async function chooseOntology(value: number | null): Promise<void> {
  if (readOnly.value) return
  if (
    value !== selectedOntologyId.value &&
    (entityMaps.value.length || relationMaps.value.length) &&
    !confirmDiscard()
  )
    return
  const generation = ++ontologyGeneration
  clearOntologyAssets()
  selectedOntologyId.value = value
  entityMaps.value = []
  relationMaps.value = []
  draftRevision.value = null
  clearMappingPreview()
  if (!value) return
  actionError.value = ''
  try {
    await loadOntologyAssets(value, lifecycleController?.signal ?? new AbortController().signal)
  } catch (error: unknown) {
    if (generation === ontologyGeneration && !isCanceled(error))
      actionError.value = describeError(error)
  }
}
function newMapping(): void {
  if (!confirmDiscard()) return
  resetMapping()
}
function resetMapping(): void {
  selectionGeneration += 1
  ontologyGeneration++
  working.value = false
  validating.value = false
  mappingForm.value?.restoreValidation()
  selectionController?.abort()
  clearOntologyAssets()
  selectionLoading.value = false
  selectionFailed.value = false
  showAi.value = false
  previewInvalidated.value = false
  selectedMappingId.value = null
  mappingName.value = ''
  selectedOntologyId.value = null
  entityTypes.value = []
  relationTypes.value = []
  ontologyRefs.value = []
  entityMaps.value = []
  relationMaps.value = []
  draftRevision.value = null
  publishedRevision.value = null
  clearMappingPreview()
  runResult.value = null
  samplePreview.value = null
  step.value = 1
  notice.value = ''
  actionError.value = ''
}
async function removeMapping(): Promise<void> {
  const mapping = selectedMapping.value
  if (!canWrite.value || !mapping || mapping.status === 'PUBLISHED' || working.value) return
  const generation = selectionGeneration
  working.value = true
  actionError.value = ''
  notice.value = ''
  try {
    await mappingsApi.remove(mapping)
    if (generation !== selectionGeneration) return
    mappings.value = mappings.value.filter((item) => item.id !== mapping.id)
    resetMapping()
    notice.value = t('dataAccess.mapping.deleted', { name: mapping.name })
  } catch (error: unknown) {
    if (generation === selectionGeneration && !isCanceled(error))
      actionError.value = describeError(error)
  } finally {
    if (generation === selectionGeneration) working.value = false
  }
}
async function selectMapping(value: number | null, confirmed = false): Promise<void> {
  if (!confirmed && !confirmDiscard()) return
  if (!value) {
    resetMapping()
    return
  }
  selectionGeneration += 1
  ontologyGeneration++
  working.value = false
  validating.value = false
  mappingForm.value?.restoreValidation()
  selectionController?.abort()
  clearOntologyAssets()
  const controller = new AbortController()
  selectionController = controller
  selectedMappingId.value = value
  selectionLoading.value = true
  selectionFailed.value = false
  showAi.value = false
  previewInvalidated.value = false
  entityTypes.value = []
  relationTypes.value = []
  ontologyRefs.value = []
  actionError.value = ''
  notice.value = ''
  clearMappingPreview()
  runResult.value = null
  samplePreview.value = null
  entityMaps.value = []
  relationMaps.value = []
  draftRevision.value = null
  publishedRevision.value = null
  try {
    const item = await mappingsApi.get(value, controller.signal)
    if (controller.signal.aborted || selectedMappingId.value !== value) return
    mappings.value = mappings.value.some((mapping) => mapping.id === value)
      ? mappings.value.map((mapping) => (mapping.id === value ? item : mapping))
      : [...mappings.value, item]
    mappingName.value = item.name
    selectedOntologyId.value = item.ontology_id
    // Published correspondence is read only from the frozen mapping revision.
    // Current upstream resources may contain newer fields and must not enrich it.
    if (item.status !== 'PUBLISHED') await loadOntologyAssets(item.ontology_id, controller.signal)
    if (controller.signal.aborted || selectedMappingId.value !== value) return
    const revision =
      item.status === 'PUBLISHED'
        ? await mappingsApi.published(item.id, controller.signal)
        : await mappingsApi.draft(item.id, controller.signal)
    if (controller.signal.aborted || selectedMappingId.value !== value) return
    if (item.status === 'PUBLISHED' && !revision) throw { code: 'KG.REVISION_NOT_FOUND' }
    if (item.status === 'PUBLISHED') publishedRevision.value = revision
    else draftRevision.value = revision
    if (revision) {
      mappings.value = mappings.value.map((mapping) =>
        mapping.id === value ? { ...mapping, edit_revision: revision.edit_revision } : mapping,
      )
      entityMaps.value = revision.entity_maps.map((map) =>
        normalizeEntityMap(map, item.status !== 'PUBLISHED'),
      )
      relationMaps.value = revision.rel_maps.map(normalizeRelationMap)
      savedContentSignature.value = JSON.stringify(serializeDraft())
    }
    step.value = item.status === 'PUBLISHED' ? 5 : 3
  } catch (error: unknown) {
    if (!controller.signal.aborted && !isCanceled(error)) {
      actionError.value = describeError(error)
      selectionFailed.value = true
    }
  } finally {
    if (!controller.signal.aborted) selectionLoading.value = false
  }
}

function copyPublishedMapping(): void {
  const mapping = selectedMapping.value
  if (
    !mapping ||
    !canWrite.value ||
    mapping.status !== 'PUBLISHED' ||
    working.value ||
    loading.value ||
    publishedRevision.value?.mapping_id !== mapping.id
  )
    return
  selectionGeneration++
  selectionController?.abort()
  selectedMappingId.value = null
  mappingName.value = `${mapping.name.slice(0, 110)}Copy`
  draftRevision.value = null
  publishedRevision.value = null
  invalidatePreview()
  runResult.value = null
  actionError.value = ''
  notice.value = t('dataAccess.mapping.copiedDraft')
  step.value = 1
  const generation = selectionGeneration
  const assetGeneration = ++ontologyGeneration
  const ownsCopy = () =>
    generation === selectionGeneration && assetGeneration === ontologyGeneration
  void loadOntologyAssets(
    mapping.ontology_id,
    lifecycleController?.signal ?? new AbortController().signal,
  )
    .then(() => {
      if (!ownsCopy() || !ontologyAssetsReady.value) return
      // A new draft may target the current ontology. Add its new properties only
      // after the user has explicitly copied out of the frozen revision.
      entityMaps.value = entityMaps.value.map((map) => ({
        ...normalizeEntityMap(map),
        localId: map.localId,
      }))
    })
    .catch((error: unknown) => {
      if (ownsCopy() && !isCanceled(error)) actionError.value = describeError(error)
    })
}
function serializeEndpoint(map: RelationDraft, side: 'source' | 'target') {
  if (map.mode === 'FK') return null
  const viaTable = map[`${side}_via_table`]
  const viaField = map[`${side}_via_field`]
  return {
    field: map[`${side}_field`],
    ref_table: map[`${side}_ref_table`],
    ref_field: map[`${side}_ref_field`],
    type_field: map[`${side}_type_field`] || null,
    candidates: map[`${side}_candidates`].map((candidate) => ({ ...candidate })),
    via:
      viaTable && viaField
        ? { table: viaTable, field: viaField, ref_field: map[`${side}_via_ref_field`] || 'id' }
        : null,
  }
}
function serializeDraft(): S['MappingRevisionCreate'] {
  return {
    entity_maps: entityMaps.value.map((item) => ({
      entity_type: item.entity_type,
      table: item.table,
      schema: item.schema,
      field_maps: item.field_maps.map((field) => ({ ...field })),
      key_fields: [...item.key_fields],
      incremental_field: item.incremental_field,
      match_keys: [...item.match_keys],
      fusion: item.match_keys.length && item.fusion ? { ...item.fusion } : null,
    })),
    rel_maps: relationMaps.value.map((item) => ({
      relation_type: item.relation_type,
      mode: item.mode,
      table: item.table,
      schema: item.schema,
      fk_field: item.mode === 'FK' ? item.fk_field : null,
      source: serializeEndpoint(item, 'source'),
      target: serializeEndpoint(item, 'target'),
      attributes:
        item.mode === 'ASSOCIATIVE' ? item.attributes.map((attribute) => ({ ...attribute })) : [],
    })),
  }
}
async function saveDraft(): Promise<MappingRevision | null> {
  if (!canSaveDraft.value) {
    actionError.value = t('dataAccess.mapping.errors.incomplete')
    return null
  }
  const generation = selectionGeneration
  const draft = serializeDraft()
  const contentSignature = JSON.stringify(draft)
  const previewContentSignature = draftContentSignature()
  const previousPreviewSignature = draftSignature()
  const previousPreview = preview.value
  let mapping = selectedMapping.value
  let revision: MappingRevision | null
  if (!mapping) {
    const ontologyId = selectedOntologyId.value
    if (ontologyId === null) return null
    const data = await mappingsApi.create({
      name: mappingName.value.trim(),
      ontology_id: ontologyId,
      draft,
    })
    if (generation !== selectionGeneration) return null
    mapping = data
    mappings.value = [data, ...mappings.value.filter((item) => item.id !== data.id)]
    selectedMappingId.value = data.id
    revision = await mappingsApi.draft(mapping.id)
    if (generation !== selectionGeneration) return null
    if (!revision) throw { code: 'KG.REVISION_NOT_FOUND' }
    if (revision.edit_revision !== mapping.edit_revision) {
      throw {
        code: 'KG.REVISION_CONFLICT',
        params: {
          resource: mapping.name,
          expected: mapping.edit_revision,
          actual: revision.edit_revision,
        },
      }
    }
  } else {
    revision = await mappingsApi.saveDraft(mapping.id, {
      draft,
      if_match: mapping.current_revision,
      if_edit_match: mapping.edit_revision,
    })
  }
  if (generation !== selectionGeneration) return null
  mappings.value = mappings.value.map((item) =>
    item.id === mapping.id ? { ...item, edit_revision: revision.edit_revision } : item,
  )
  draftRevision.value = revision
  savedContentSignature.value = contentSignature
  if (
    previousPreview &&
    preview.value === previousPreview &&
    selectedMappingId.value === mapping.id &&
    previewContentSignature === draftContentSignature() &&
    contentSignature === JSON.stringify(serializeDraft())
  )
    acceptPreviewSavedDraft(previousPreviewSignature)
  notice.value = t('dataAccess.mapping.draftSaved')
  return revision
}
async function handleSaveDraft(): Promise<void> {
  if (readOnly.value || working.value) return
  const generation = selectionGeneration
  if (
    !(await validateMapping()) ||
    generation !== selectionGeneration ||
    readOnly.value ||
    working.value
  )
    return
  working.value = true
  actionError.value = ''
  notice.value = ''
  try {
    await saveDraft()
  } catch (error: unknown) {
    if (generation === selectionGeneration && !isCanceled(error))
      actionError.value = describeError(error)
  } finally {
    if (generation === selectionGeneration) working.value = false
  }
}
async function loadLatestMetadata(datasourceId: number): Promise<void> {
  const generation = selectionGeneration
  const sourceGeneration = datasourceGeneration
  const data = await metadataApi.latest(datasourceId, lifecycleController?.signal)
  if (
    generation !== selectionGeneration ||
    sourceGeneration !== datasourceGeneration ||
    selectedDatasourceId.value !== datasourceId
  )
    return
  catalog.value = data.catalog
  metadataRevision.value = data.revision
  selectedSampleTable.value = null
  samplePreview.value = null
}
async function captureMetadata(): Promise<void> {
  if (!canWrite.value || !selectedDatasourceId.value || working.value) return
  const generation = selectionGeneration
  const datasourceId = selectedDatasourceId.value
  working.value = true
  actionError.value = ''
  notice.value = ''
  try {
    await metadataApi.capture(datasourceId)
    if (generation !== selectionGeneration) return
    await loadLatestMetadata(datasourceId)
    if (generation !== selectionGeneration) return
    notice.value = t('dataAccess.mapping.metadataCaptured')
  } catch (error: unknown) {
    if (generation === selectionGeneration && !isCanceled(error))
      actionError.value = describeError(error)
  } finally {
    if (generation === selectionGeneration) working.value = false
  }
}
async function chooseDatasource(value: number | null): Promise<void> {
  const generation = selectionGeneration
  const sourceGeneration = ++datasourceGeneration
  selectedDatasourceId.value = value
  catalog.value = null
  metadataRevision.value = null
  samplePreview.value = null
  invalidatePreview()
  if (!value) return
  working.value = true
  actionError.value = ''
  try {
    await loadLatestMetadata(value)
  } catch (error: unknown) {
    if (
      generation === selectionGeneration &&
      sourceGeneration === datasourceGeneration &&
      !isCanceled(error)
    ) {
      if (errorCode(error) === 'KG.RESOURCE_NOT_FOUND')
        notice.value = t('dataAccess.mapping.metadataMissing')
      else actionError.value = describeError(error)
    }
  } finally {
    if (generation === selectionGeneration && sourceGeneration === datasourceGeneration)
      working.value = false
  }
}
async function fetchSamplePreview(): Promise<void> {
  if (!selectedDatasourceId.value || !selectedSampleTable.value || working.value) return
  const generation = selectionGeneration
  const datasourceId = selectedDatasourceId.value
  const sampleTable = selectedSampleTable.value
  working.value = true
  actionError.value = ''
  try {
    const parsed = tableParts(selectedSampleTable.value)
    const result = await datasourcesApi.preview(
      {
        datasource_id: selectedDatasourceId.value,
        table: parsed.table,
        schema: parsed.schema,
        limit: 20,
        offset: 0,
      },
      lifecycleController?.signal,
    )
    if (
      generation !== selectionGeneration ||
      datasourceId !== selectedDatasourceId.value ||
      sampleTable !== selectedSampleTable.value
    )
      return
    samplePreview.value = result
  } catch (error: unknown) {
    if (generation === selectionGeneration && !isCanceled(error))
      actionError.value = describeError(error)
  } finally {
    if (generation === selectionGeneration) working.value = false
  }
}
async function runCompile(): Promise<void> {
  if (!canWrite.value || !selectedDatasourceId.value || working.value) return
  const generation = selectionGeneration
  if (
    !(await validateMapping(
      isPublished.value ? ['selectedDatasourceId', 'sampleLimit'] : undefined,
    )) ||
    generation !== selectionGeneration ||
    !canWrite.value ||
    working.value
  )
    return
  const signature = draftContentSignature()
  let preparing = true
  working.value = true
  actionError.value = ''
  notice.value = ''
  clearMappingPreview()
  try {
    if (selectedMapping.value?.status !== 'PUBLISHED' && !(await saveDraft())) return
    if (
      generation !== selectionGeneration ||
      signature !== draftContentSignature() ||
      !canWrite.value ||
      !selectedMapping.value
    )
      return
    // The page releases its save lock before the composable owns the read-only request.
    preparing = false
    working.value = false
    if (await executeMappingPreview()) step.value = 4
  } catch (error: unknown) {
    if (
      generation === selectionGeneration &&
      signature === draftContentSignature() &&
      !isCanceled(error)
    )
      actionError.value = describeError(error)
  } finally {
    if (preparing && generation === selectionGeneration) working.value = false
  }
}
async function publishMapping(): Promise<void> {
  if (!canPublish.value || working.value || !selectedMapping.value) return
  const generation = selectionGeneration
  if (!(await validateMapping()) || !canPublish.value || !selectedMapping.value) return
  if (generation !== selectionGeneration || working.value) return
  const mapping = selectedMapping.value
  const signature = draftContentSignature()
  working.value = true
  actionError.value = ''
  notice.value = ''
  try {
    const saved = await saveDraft()
    if (
      !saved ||
      !canWrite.value ||
      generation !== selectionGeneration ||
      signature !== draftContentSignature() ||
      !currentPreviewIsClean.value
    )
      return
    const data = await mappingsApi.publish(saved.mapping_id, {
      if_match: mapping.current_revision,
      if_edit_match: saved.edit_revision,
    })
    if (generation !== selectionGeneration) return
    publishedRevision.value = data
    const published: Mapping = {
      ...mapping,
      status: 'PUBLISHED',
      current_revision: data.revision,
      edit_revision: data.edit_revision,
    }
    mappings.value = mappings.value.map((item) => (item.id === published.id ? published : item))
    step.value = 5
    notice.value = t('dataAccess.mapping.published')
  } catch (error: unknown) {
    if (generation === selectionGeneration && !isCanceled(error))
      actionError.value = describeError(error)
  } finally {
    if (generation === selectionGeneration) working.value = false
  }
}
async function startRun(): Promise<void> {
  if (!canRun.value || !selectedDatasourceId.value || !publishedRevision.value || working.value)
    return
  const generation = selectionGeneration
  working.value = true
  actionError.value = ''
  notice.value = ''
  try {
    const result = await extractionApi.start({
      mapping_revision_id: publishedRevision.value.id,
      datasource_id: selectedDatasourceId.value,
      namespace: namespace.value.trim() || selectedOntology.value?.iri || 'https://example.org/kg/',
    })
    if (generation !== selectionGeneration) return
    runResult.value = result
    notice.value = t('dataAccess.mapping.runStarted', { id: runResult.value.run.id })
  } catch (error: unknown) {
    if (generation === selectionGeneration && !isCanceled(error))
      actionError.value = describeError(error)
  } finally {
    if (generation === selectionGeneration) working.value = false
  }
}
function gotoStep(target: number): void {
  if (target === 1 || target <= step.value) step.value = target
  else if (target === 2 && selectedOntologyId.value) step.value = target
  else if (target === 3 && selectedOntologyId.value && selectedDatasourceId.value && catalog.value)
    step.value = target
  else if (target === 4 && preview.value) step.value = target
  else if (target === 5 && selectedMapping.value) step.value = target
}
function nextStep(): void {
  if (step.value === 1 && selectedOntologyId.value && mappingName.value.trim()) step.value = 2
  else if (step.value === 2 && selectedDatasourceId.value && catalog.value) step.value = 3
  else if (step.value === 3 && readOnly.value) step.value = 4
  else if (step.value === 3) void runCompile()
  else if (step.value === 4 && preview.value) step.value = 5
}
function previousStep(): void {
  if (step.value > 1) step.value -= 1
}
function displayCell(value: unknown): string {
  if (value === null || value === undefined) return t('dataAccess.mapping.nullValue')
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean')
    return String(value)
  try {
    return JSON.stringify(value)
  } catch {
    return t('dataAccess.mapping.unavailableValue')
  }
}
function relationModeOptions() {
  return (['FK', 'JUNCTION', 'ASSOCIATIVE'] as RelationMode[]).map((value) => ({
    value,
    label: t(`dataAccess.mapping.relationModes.${value}`),
  }))
}
function transformOptions() {
  return (['IDENTITY', 'DATE', 'DECIMAL'] as TransformKind[]).map((value) => ({
    value,
    label: t(`dataAccess.mapping.transforms.${value}`),
  }))
}
function nullPolicyOptions() {
  return (['REQUIRED', 'NULLABLE', 'DEFAULT', 'SKIP'] as NullPolicy[]).map((value) => ({
    value,
    label: t(`dataAccess.mapping.nullPolicies.${value}`),
  }))
}
function ontologyOption(item: Ontology) {
  return { label: `${resourceLabel(item)} · ${item.name}`, value: item.id }
}
function datasourceOption(item: Datasource) {
  return { label: `${item.name} · ${item.kind}`, value: item.id }
}
function mappingOption(item: Mapping) {
  return { label: `${item.name} · ${t(`resourceStatus.${item.status}`)}`, value: item.id }
}

watch(
  [
    entityMaps,
    relationMaps,
    selectedDatasourceId,
    selectedOntologyId,
    metadataRevision,
    sampleLimit,
  ],
  invalidatePreview,
  { deep: true, flush: 'sync' },
)
watch(selectedSampleTable, () => {
  samplePreview.value = null
})
watch([selectedMappingId, selectedDatasourceId, step, loading, selectionLoading], syncLocation)
watch(
  () => [route.query.mapping, route.query.datasource, route.query.step],
  () => {
    // Catalog loading reads the latest route when it finishes. Once object
    // restoration starts, a new destination must immediately supersede it.
    if (loading.value && !restoringLocation) return
    if (
      routeId(route.query.mapping) === selectedMappingId.value &&
      (route.query.mapping === undefined || routeId(route.query.mapping) !== null) &&
      routeId(route.query.datasource) === selectedDatasourceId.value &&
      Number(route.query.step) === step.value
    )
      return
    void restoreLocation(route.query)
  },
)
onMounted(() => {
  void loadInitial()
  if (typeof window !== 'undefined') window.addEventListener('beforeunload', beforeUnload)
})
onBeforeUnmount(() => {
  locationActive = false
  locationGeneration++
  unregisterDraft()
  if (typeof window !== 'undefined') window.removeEventListener('beforeunload', beforeUnload)
  selectionGeneration += 1
  ontologyGeneration++
  lifecycleController?.abort()
  selectionController?.abort()
  assetController?.abort()
})
usePageIdentity(() =>
  !selectionLoading.value && !selectionFailed.value ? selectedMapping.value?.name : '',
)
</script>

<template>
  <section class="integration-page mapping-page">
    <PageHeader
      :title="selectedMapping?.name || mappingName || t('page.mappingWizard')"
      :identity="selectedMapping ? `${selectedMapping.id}` : undefined"
    >
      <template #context>
        <div class="mapping-object-state">
          <UiTag size="small" :type="isPublished ? 'success' : 'warning'">{{
            savedRevisionLabel
          }}</UiTag>
          <span>{{
            t(
              isPublished
                ? 'dataAccess.mapping.publishedImmutable'
                : 'dataAccess.mapping.description',
            )
          }}</span>
        </div>
      </template>
      <template #actions>
        <UiSelect
          :value="selectedMappingId"
          :options="[
            ...mappings.map(mappingOption),
            { label: t('dataAccess.mapping.newMapping'), value: 0 },
          ]"
          :placeholder="t('dataAccess.mapping.selectMapping')"
          :aria-label="t('dataAccess.mapping.selectMapping')"
          clearable
          class="mapping-picker"
          @update:value="(value) => selectMapping(value)"
        />
        <UiButton type="primary" :disabled="!canWrite || working" @click="newMapping">{{
          t('dataAccess.mapping.newMapping')
        }}</UiButton>
        <UiButton
          v-if="selectedMapping?.status === 'PUBLISHED'"
          :disabled="
            !canWrite || working || loading || publishedRevision?.mapping_id !== selectedMapping.id
          "
          @click="copyPublishedMapping"
          >{{ t('dataAccess.mapping.copyDraft') }}</UiButton
        >
        <UiButton
          v-if="selectedMapping && !readOnly"
          :disabled="readOnly || working || validating"
          :loading="working"
          @click="handleSaveDraft"
          >{{ t('dataAccess.mapping.saveDraft') }}</UiButton
        >
        <UiButton
          v-if="selectedMapping && selectedDatasourceId && !readOnly"
          :disabled="working || hasUnsavedChanges"
          :title="hasUnsavedChanges ? t('extractionUi.aiSaveFirst') : undefined"
          @click="showAi = true"
          >{{ t('ai.mappingTitle') }}</UiButton
        >
      </template>
    </PageHeader>

    <UiAlert v-if="loadError" type="error" :show-icon="true"
      >{{ loadError
      }}<UiButton @click="loadInitial">{{ t('extractionUi.retry') }}</UiButton></UiAlert
    >
    <UiAlert v-if="!canWrite" type="info">{{ t('extractionUi.viewer') }}</UiAlert>
    <UiAlert v-if="actionError" type="error" :show-icon="true"
      >{{ actionError
      }}<UiButton v-if="selectionFailed" @click="selectMapping(selectedMappingId)">{{
        t('extractionUi.retry')
      }}</UiButton></UiAlert
    >
    <UiAlert v-if="notice" type="info" role="status" :show-icon="true">{{ notice }}</UiAlert>

    <UiSpin :show="loading || selectionLoading" :aria-busy="loading || selectionLoading">
      <div class="wizard-shell">
        <div class="wizard-heading">
          <div class="wizard-title">
            <UiPopconfirm v-if="selectedMapping && !readOnly" @positive-click="removeMapping">
              <template #trigger>
                <UiButton
                  size="small"
                  secondary
                  type="error"
                  :disabled="working"
                  :loading="working"
                  >{{ t('common.delete') }}</UiButton
                >
              </template>
              {{ t('dataAccess.mapping.deleteConfirm', { name: selectedMapping.name }) }}
            </UiPopconfirm>
          </div>
          <div class="wizard-steps" role="list">
            <UiButton
              v-for="number in [1, 2, 3, 4, 5]"
              :key="number"
              attr-type="button"
              variant="ghost"
              class="wizard-step"
              :class="{ active: step === number, visited: step > number }"
              :aria-current="step === number ? 'step' : undefined"
              :disabled="number > step + 1"
              @click="gotoStep(number)"
            >
              <span class="step-number">{{ String(number).padStart(2, '0') }}</span
              ><span>{{ t('dataAccess.mapping.steps.' + number) }}</span>
            </UiButton>
          </div>
          <UiAlert v-if="previewInvalidated" type="warning">{{
            t('extractionUi.previewInvalidated')
          }}</UiAlert>
        </div>

        <SearchPanel
          v-if="step === 2 && samplePreview"
          v-model:query="sampleQuery"
          :label="t('dataAccess.mapping.sampleTable')"
          @submit="searchSample"
          @clear="resetSampleSearch"
          @reset="resetSampleSearch"
        />
        <section class="mapping-context-bar" :aria-label="t('extractionUi.versionChain')">
          <div>
            <span>{{ t('tasks.datasource') }}</span>
            <strong>{{
              datasources.find((item) => item.id === selectedDatasourceId)?.name ??
              t('dataAccess.mapping.unselected')
            }}</strong>
            <span v-if="metadataRevision !== null">{{
              t('dataAccess.mapping.snapshotRevision', { revision: metadataRevision })
            }}</span>
          </div>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16m-6-6 6 6-6 6" /></svg>
          <div>
            <span>{{ t('dataAccess.mapping.targetOntology') }}</span>
            <strong>{{
              selectedOntology
                ? resourceLabel(selectedOntology)
                : (selectedOntologyId ?? t('dataAccess.mapping.unselected'))
            }}</strong>
            <span>{{
              isPublished
                ? t('extractionUi.frozenVersion', {
                    version: publishedRevision?.onto_version ?? '—',
                  })
                : t('extractionUi.workingVersion', {
                    version: selectedOntology?.current_revision ?? '—',
                  })
            }}</span>
          </div>
        </section>
        <div class="mapping-workspace">
          <FormContainer
            ref="mappingForm"
            class="mapping-stage"
            :model="formModel"
            :rules="formRules"
            :submitting="working"
            @invalid="invalidFields"
            @submit="handleSaveDraft"
          >
            <div v-if="step === 1" class="step-content">
              <UiCard :title="t('dataAccess.mapping.targetOntology')" size="small">
                <div class="form-grid">
                  <FormField
                    class="field-group"
                    path="mappingName"
                    :label="t('dataAccess.mapping.mappingName')"
                    ><UiInput
                      v-model:value="mappingName"
                      :disabled="!canWrite || Boolean(selectedMapping)"
                      :placeholder="t('dataAccess.mapping.mappingNamePlaceholder')"
                  /></FormField>
                  <FormField
                    class="field-group"
                    path="selectedOntologyId"
                    :label="t('dataAccess.mapping.ontologySelector')"
                  >
                    <UiSelect
                      :value="selectedOntologyId"
                      :options="ontologies.map(ontologyOption)"
                      :placeholder="t('dataAccess.mapping.chooseOntology')"
                      :disabled="!canWrite || Boolean(selectedMapping)"
                      filterable
                      @update:value="chooseOntology"
                    />
                  </FormField>
                </div>
                <div
                  v-if="
                    selectedOntologyId &&
                    !isPublished &&
                    !entityTypes.length &&
                    !relationTypes.length
                  "
                  class="inline-empty"
                >
                  <UiEmpty
                    :description="t('dataAccess.mapping.noOntologyResources')"
                    size="small"
                  />
                </div>
                <div v-else-if="selectedOntologyId" class="resource-summary">
                  <span>{{
                    t('dataAccess.mapping.entityResources', {
                      count: isPublished ? entityMaps.length : entityTypes.length,
                    })
                  }}</span>
                  <span>{{
                    t('dataAccess.mapping.relationResources', {
                      count: isPublished ? relationMaps.length : relationTypes.length,
                    })
                  }}</span>
                  <span
                    v-if="!isPublished && selectedOntology?.status !== 'PUBLISHED'"
                    class="warning-copy"
                    >{{ t('dataAccess.mapping.publishOntologyFirst') }}</span
                  >
                </div>
              </UiCard>
              <UiEmpty
                v-if="!loading && ontologies.length === 0"
                class="page-empty"
                :description="t('dataAccess.mapping.noOntologies')"
              />
            </div>

            <div v-else-if="step === 2" class="step-content">
              <MappingSourcePanel
                :datasource-id="selectedDatasourceId"
                :datasource-options="datasources.map(datasourceOption)"
                :metadata-revision="metadataRevision"
                :has-catalog="!!catalog"
                :table-count="metadataTableCount"
                :column-count="metadataColumnCount"
                :loading="loading"
                :working="working"
                :can-write="canWrite"
                @select="chooseDatasource"
                @capture="captureMetadata"
              />
              <UiCard v-if="catalog" :title="t('dataAccess.mapping.sampleTable')" size="small">
                <div class="sample-toolbar">
                  <UiSelect
                    v-model:value="selectedSampleTable"
                    :options="tableOptions"
                    :placeholder="t('dataAccess.mapping.chooseTable')"
                    :aria-label="t('dataAccess.mapping.sampleTable')"
                    filterable
                  /><UiButton
                    :disabled="!selectedSampleTable || working"
                    :loading="working"
                    @click="fetchSamplePreview"
                    >{{ t('dataAccess.mapping.previewSource') }}</UiButton
                  >
                </div>
                <div v-if="samplePreview" class="sample-table">
                  <SearchTable
                    :rows="sampleRows"
                    :columns="sampleColumns"
                    row-key="rowIndex"
                    mode="local"
                    :searchable="false"
                    :page="samplePage"
                    :page-size="samplePageSize"
                    :label="t('dataAccess.mapping.sampleTable')"
                    :empty-text="
                      appliedSampleQuery
                        ? t('ui.emptyFiltered')
                        : t('dataAccess.preview.emptyResult')
                    "
                    @update:page="samplePage = $event"
                    @update:page-size="resizeSamplePage"
                  >
                    <template #cell="{ row, column }">{{
                      displayCell(row.values[String(column.key)])
                    }}</template>
                  </SearchTable>
                  <div v-if="samplePreview.truncated" class="table-footnote">
                    {{ t('dataAccess.mapping.sampleTruncated') }}
                  </div>
                </div>
              </UiCard>
            </div>

            <div v-else-if="step === 3 && isPublished" ref="mappingEditors" class="step-content">
              <div
                class="view-switch"
                role="group"
                :aria-label="t('dataAccess.mapping.designViews')"
              >
                <UiButton
                  :type="viewMode === 'graph' ? 'primary' : 'default'"
                  @click="viewMode = 'graph'"
                  >{{ t('dataAccess.mapping.graphView') }}</UiButton
                >
                <UiButton
                  :type="viewMode === 'table' ? 'primary' : 'default'"
                  @click="viewMode = 'table'"
                  >{{ t('dataAccess.mapping.tableView') }}</UiButton
                >
              </div>
              <UiAlert v-if="frozenGraph.error.value && viewMode === 'graph'" type="error"
                >{{ frozenGraph.error.value
                }}<UiButton @click="frozenGraph.reload">{{
                  t('extractionUi.retry')
                }}</UiButton></UiAlert
              >
              <UiSpin v-if="viewMode === 'graph'" :show="frozenGraph.loading.value">
                <MappingTypeCanvas
                  v-if="graphContext && publishedRevision"
                  :context="graphContext"
                  :selected-key="selectedCanvasKey"
                  :selected-map-index="selectedCanvasMapping?.mapIndex"
                  :entity-maps="publishedRevision.entity_maps"
                  :relation-maps="publishedRevision.rel_maps"
                  :issues="graphIssues"
                  configurable
                  @deselect="selectedCanvasMapping = null"
                  @select="selectedCanvasMapping = $event"
                  @locate="locateMapping"
                />
              </UiSpin>
              <FrozenMapping v-if="publishedRevision" :revision="publishedRevision" />
              <UiEmpty v-else :description="t('extractionUi.frozenUnavailable')" />
            </div>
            <div v-else-if="step === 3" ref="mappingEditors" class="step-content">
              <UiCard size="small">
                <template #header
                  ><div class="card-heading">
                    <div>
                      <h4>{{ t('dataAccess.mapping.designTitle') }}</h4>
                      <p>{{ t('dataAccess.mapping.designHint') }}</p>
                    </div>
                    <div
                      class="view-switch"
                      role="group"
                      :aria-label="t('dataAccess.mapping.designViews')"
                    >
                      <UiButton
                        size="small"
                        :type="viewMode === 'graph' ? 'primary' : 'default'"
                        @click="viewMode = 'graph'"
                        >{{ t('dataAccess.mapping.graphView') }}</UiButton
                      ><UiButton
                        size="small"
                        :type="viewMode === 'table' ? 'primary' : 'default'"
                        @click="viewMode = 'table'"
                        >{{ t('dataAccess.mapping.tableView') }}</UiButton
                      >
                    </div>
                  </div></template
                >
                <MappingTypeCanvas
                  v-if="viewMode === 'graph' && graphContext"
                  :context="graphContext"
                  :selected-key="selectedCanvasKey"
                  :selected-map-index="selectedCanvasMapping?.mapIndex"
                  :entity-maps="graphDraft.entity_maps ?? []"
                  :relation-maps="graphDraft.rel_maps ?? []"
                  :issues="graphIssues"
                  configurable
                  @deselect="selectedCanvasMapping = null"
                  @select="selectedCanvasMapping = $event"
                  @locate="locateMapping"
                />
                <p v-if="viewMode === 'graph'" class="table-footnote">
                  {{ t('mappingCanvas.notValidated') }}
                </p>
                <UiEmpty
                  v-if="!entityMaps.length"
                  class="inline-empty"
                  :description="t('dataAccess.mapping.noEntityMaps')"
                  size="small"
                />
              </UiCard>

              <UiCard :title="t('dataAccess.mapping.entityMappings')" size="small">
                <UiEmpty
                  v-if="entityTypes.length === 0"
                  :description="t('dataAccess.mapping.noEntityResources')"
                  size="small"
                />
                <FormField
                  v-else
                  path="entityMaps"
                  :label="t('dataAccess.mapping.entityMappings')"
                  class="editors"
                >
                  <EntityMappingEditor
                    v-for="(map, mapIndex) in entityMaps"
                    :key="map.localId"
                    data-mapping-kind="ENTITY"
                    :class="{
                      'canvas-selected-mapping':
                        selectedCanvasMapping?.kind === 'ENTITY' &&
                        selectedCanvasMapping.name === map.entity_type &&
                        (selectedCanvasMapping.mapIndex === undefined ||
                          selectedCanvasMapping.mapIndex === mapIndex),
                    }"
                    :map="map"
                    :index="mapIndex"
                    :entity-iri="entityTypes.find((item) => item.name === map.entity_type)?.iri"
                    :entity-options="entityOptions"
                    :table-value="tableValue(map.schema, map.table)"
                    :table-options="tableOptions"
                    :has-table="Boolean(getTable(map.schema, map.table))"
                    :columns="tableColumns(map.schema, map.table)"
                    :field-options="fieldOptions(map.schema, map.table)"
                    :transform-options="transformOptions()"
                    :null-policy-options="nullPolicyOptions()"
                    :incremental-options="incrementalFieldOptions(map)"
                    :read-only="readOnly"
                    :working="working"
                    :focused-field="focusedField"
                    @focusin="
                      selectedCanvasMapping = { kind: 'ENTITY', name: map.entity_type, mapIndex }
                    "
                    @remove="removeEntityMap"
                    @change-type="(value) => changeEntityType(map, value)"
                    @change-table="(value) => setEntityTable(map, value)"
                    @update-field="(index, patch) => updateEntityField(map, index, patch)"
                    @update-map="(patch) => updateEntityMap(map, patch)"
                    @toggle-key="(field, checked) => toggleKeyField(map, field, checked)"
                    @toggle-match-key="(field, checked) => toggleMatchKey(map, field, checked)"
                    @field-row="registerFieldRow"
                  />
                  <UiButton
                    v-if="!readOnly"
                    secondary
                    data-testid="add-entity-mapping"
                    :disabled="working || !ontologyAssetsReady"
                    @click="addEntityMap"
                    >{{ t('dataAccess.mapping.addEntityMapping') }}</UiButton
                  >
                </FormField>
              </UiCard>

              <UiCard :title="t('dataAccess.mapping.relationMappings')" size="small">
                <UiEmpty
                  v-if="relationTypes.length === 0"
                  :description="t('dataAccess.mapping.noRelationResources')"
                  size="small"
                />
                <div v-else class="editors">
                  <RelationMappingEditor
                    v-for="(map, relationIndex) in relationMaps"
                    :key="map.localId"
                    data-mapping-kind="RELATION"
                    :class="{
                      'canvas-selected-mapping':
                        selectedCanvasMapping?.kind === 'RELATION' &&
                        selectedCanvasMapping.name === map.relation_type &&
                        (selectedCanvasMapping.mapIndex === undefined ||
                          selectedCanvasMapping.mapIndex === relationIndex),
                    }"
                    :map="map"
                    :index="relationIndex"
                    :relation-options="relationOptions"
                    :mode-options="relationModeOptions()"
                    :table-value="tableValue(map.schema, map.table)"
                    :table-options="tableOptions"
                    :field-options="relationFieldOptions(map)"
                    :ref-table-options="refTableOptions()"
                    :source-candidate-options="relationFieldOptions(map, map.source_via_table)"
                    :target-candidate-options="relationFieldOptions(map, map.target_via_table)"
                    :read-only="readOnly"
                    :working="working"
                    @focusin="
                      selectedCanvasMapping = {
                        kind: 'RELATION',
                        name: map.relation_type,
                        mapIndex: relationIndex,
                      }
                    "
                    @remove="removeRelationMap"
                    @change-type="(value) => changeRelationType(map, value)"
                    @change-table="(value) => setRelationTable(map, value)"
                    @update-map="(patch) => updateRelationMap(map, patch)"
                    @add-candidate="(side) => addEndpointCandidate(map, side)"
                    @remove-candidate="(side, index) => removeEndpointCandidate(map, side, index)"
                    @update-candidate="
                      (side, index, patch) => updateEndpointCandidate(map, side, index, patch)
                    "
                    @update-attribute="(index, value) => updateRelationAttribute(map, index, value)"
                    @relation-row="registerRelationRow"
                  />
                </div>
                <UiButton
                  v-if="relationTypes.length && !readOnly"
                  secondary
                  :disabled="
                    working || !ontologyAssetsReady || relationMaps.length >= relationTypes.length
                  "
                  @click="addRelationMap"
                  >{{ t('dataAccess.mapping.addRelationMapping') }}</UiButton
                >
              </UiCard>
            </div>

            <MappingReviewRunPanel
              v-else
              v-model:sample-limit="sampleLimit"
              v-model:namespace="namespace"
              :mode="step === 4 ? 'review' : 'run'"
              :can-write="canWrite"
              :is-published="isPublished"
              :read-only="readOnly"
              :can-save-draft="canSaveDraft"
              :has-datasource="!!selectedDatasourceId"
              :working="working"
              :preview="preview"
              :result-error-count="resultErrorCount"
              :current-preview-is-clean="currentPreviewIsClean"
              :entity-count="entityMaps.length"
              :relation-count="relationMaps.length"
              :ontology-status="selectedOntology?.status"
              :ontology-revision="selectedOntology?.current_revision"
              :ontology-iri="selectedOntology?.iri"
              :can-publish="canPublish"
              :can-run="canRun"
              :published-revision="publishedRevision"
              :run-result="runResult"
              @preview="runCompile"
              @correct-field="correctField"
              @correct-relation="correctRelation"
              @publish="publishMapping"
              @run="startRun"
              @view-run-history="
                (id) =>
                  router.push({
                    name: 'extraction-runs',
                    query: { run: id, kbReturn: route.query.kbReturn },
                  })
              "
              @view-graph="
                (id) =>
                  router.push({
                    name: 'graph-browse',
                    query: { graph: id, kbReturn: route.query.kbReturn },
                  })
              "
            />
          </FormContainer>
          <aside class="mapping-inspector" :aria-label="t('extractionUi.versionChain')">
            <section class="mapping-checks">
              <h2>{{ t('dataAccess.mapping.previewTitle') }}</h2>
              <dl class="integration-facts">
                <dt>{{ t('dataAccess.mapping.entityMappings') }}</dt>
                <dd>{{ entityMaps.length }}</dd>
                <dt>{{ t('dataAccess.mapping.relationMappings') }}</dt>
                <dd>{{ relationMaps.length }}</dd>
                <dt>{{ t('common.status') }}</dt>
                <dd>
                  {{
                    preview
                      ? t(
                          currentPreviewIsClean
                            ? 'dataAccess.mapping.cellStatus.ok'
                            : 'dataAccess.mapping.cellStatus.error',
                        )
                      : t('validation.NOT_RUN')
                  }}
                </dd>
                <dt>
                  {{ t('dataAccess.mapping.previewErrorCount', { count: resultErrorCount }) }}
                </dt>
                <dd>{{ preview ? resultErrorCount : t('extractionUi.notRecorded') }}</dd>
              </dl>
              <p v-if="!isPublished" class="integration-caption">
                {{ t('extractionUi.aiSaveFirst') }}
              </p>
              <UiButton
                v-if="selectedMapping && !readOnly"
                :disabled="readOnly || working || validating"
                :loading="working"
                @click="handleSaveDraft"
                >{{ t('dataAccess.mapping.saveDraft') }}</UiButton
              >
            </section>
          </aside>
        </div>

        <div class="wizard-footer">
          <UiButton :disabled="step === 1 || working" @click="previousStep">{{
            t('dataAccess.mapping.previous')
          }}</UiButton>
          <div class="footer-progress">
            <span>{{ t('dataAccess.mapping.progress', { step, total: 5 }) }}</span
            ><UiButton
              v-if="step < 5"
              type="primary"
              :disabled="
                (step === 1 && (!selectedOntologyId || !mappingName.trim())) ||
                (step === 2 && (!selectedDatasourceId || !catalog)) ||
                (step === 3 && ((!readOnly && !canSaveDraft) || working)) ||
                (step === 4 && !preview)
              "
              :loading="step === 3 && working"
              @click="nextStep"
              >{{
                step === 3 && !readOnly
                  ? t('dataAccess.mapping.saveAndPreview')
                  : t('dataAccess.mapping.next')
              }}</UiButton
            >
          </div>
        </div>
      </div>

      <!-- AI 映射建议（V-EX-07）：逐条人工确认后并入映射草稿 -->
      <UiDrawer v-model:show="showAi" :width="'min(560px, 100vw)'" placement="right">
        <UiDrawerContent :title="t('ai.mappingTitle')" closable>
          <ExtractionSuggestions
            v-if="
              showAi && !readOnly && selectedMappingId !== null && selectedDatasourceId !== null
            "
            :key="`${selectedMappingId}:${selectedDatasourceId}`"
            kind="MAPPING_SUGGEST"
            :title="t('ai.mappingTitle')"
            :target-id="selectedMappingId"
            :datasource-id="selectedDatasourceId"
            @applied="() => void selectMapping(selectedMappingId)"
          />
        </UiDrawerContent>
      </UiDrawer>
    </UiSpin>
  </section>
</template>

<style scoped>
.mapping-page {
  display: grid;
  gap: var(--space-4);
}
.mapping-picker {
  width: 260px;
}
.wizard-shell {
  min-width: 0;
  border: 1px solid var(--border);
  border-radius: var(--radius-medium);
  background: var(--bg-surface);
}
.wizard-heading {
  position: sticky;
  top: 0;
  z-index: 3;
  display: grid;
  gap: var(--space-4);
  padding: var(--space-4) var(--space-5);
  border-bottom: 1px solid var(--border-subtle);
  background: var(--bg-surface);
}
.wizard-title,
.card-heading,
.inline-actions,
.sample-toolbar,
.wizard-footer,
.footer-progress,
.resource-summary {
  display: flex;
  align-items: center;
  gap: var(--space-3);
}
.wizard-title h3,
.card-heading h4 {
  margin: 0;
  color: var(--text);
  font-size: var(--font-h2);
  font-weight: 550;
}
.wizard-steps {
  display: flex;
  align-items: center;
  gap: clamp(8px, 2vw, 26px);
  overflow-x: auto;
}
.wizard-step {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 8px;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--text-tertiary);
  cursor: pointer;
  font: inherit;
  font-size: var(--font-small);
}
.wizard-step:disabled {
  cursor: default;
  opacity: 0.55;
}
.step-number {
  display: grid;
  width: 24px;
  height: 24px;
  flex: none;
  place-items: center;
  border: 1px solid var(--border);
  border-radius: 50%;
  font-family: var(--font-mono);
  font-size: 11px;
}
.wizard-step.active {
  color: var(--text);
}
.wizard-step.active .step-number {
  border-color: transparent;
  background: var(--action-primary);
  color: var(--action-foreground);
}
.wizard-step.visited .step-number {
  border-color: color-mix(in srgb, var(--border) 80%, var(--accent));
  background: var(--bg-inset);
  color: var(--action-primary);
}
.ontology-version {
  color: var(--text-secondary);
  font-size: var(--font-small);
}
.step-content {
  display: grid;
  gap: var(--space-4);
  min-height: 340px;
  padding: var(--space-5);
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-4);
}
.field-group {
  display: grid;
  min-width: 0;
  gap: var(--space-1);
  color: var(--text-secondary);
  font-size: var(--font-small);
}
.field-group > span {
  color: var(--text-secondary);
}
.resource-summary {
  flex-wrap: wrap;
  margin-top: var(--space-4);
  color: var(--text-secondary);
  font-size: var(--font-small);
}
.warning-copy {
  color: var(--s-notrun);
}
.muted-copy,
.table-footnote {
  color: var(--text-tertiary);
  font-size: var(--font-small);
}
.inline-empty,
.page-empty {
  padding: var(--space-5);
}
.inline-actions {
  flex-wrap: wrap;
}
.sample-toolbar {
  justify-content: space-between;
}
.sample-toolbar :deep(.ui-select) {
  width: min(460px, 100%);
}
.table-scroll {
  width: 100%;
  overflow: auto;
}
.sample-table {
  max-height: 380px;
  overflow: auto;
  margin-top: var(--space-4);
}
.table-scroll :deep(.ui-table) {
  width: 100%;
  border-collapse: collapse;
  color: var(--text);
  font-size: var(--font-small);
  white-space: nowrap;
}
.table-scroll th,
.table-scroll td {
  padding: 9px 12px;
  border-bottom: 1px solid var(--border-subtle);
  text-align: left;
  vertical-align: top;
}
.table-scroll th {
  position: sticky;
  top: 0;
  z-index: 1;
  background: var(--bg-surface);
  color: var(--text-tertiary);
  font-size: 11px;
  font-weight: 500;
}
.table-scroll th small {
  display: block;
  color: var(--text-disabled);
  font-family: var(--font-mono);
  font-weight: 400;
}
.table-scroll tbody tr:hover {
  background: var(--bg-hover);
}
.table-footnote {
  padding: var(--space-2) var(--space-3);
}
.mono {
  font-family: var(--font-mono);
}
.card-heading {
  justify-content: space-between;
}
.card-heading p {
  margin: var(--space-1) 0 0;
  color: var(--text-secondary);
  font-size: var(--font-small);
}
.view-switch {
  display: flex;
  flex: none;
  gap: 4px;
}
.node-kicker {
  color: var(--text-tertiary);
  font-size: 11px;
}
.canvas-selected-mapping {
  outline: 2px solid var(--accent);
  outline-offset: 3px;
}
.overview-table {
  margin-top: var(--space-4);
}
.editors {
  display: grid;
  gap: var(--space-4);
  margin-bottom: var(--space-4);
}
.wizard-footer {
  position: sticky;
  bottom: 0;
  z-index: 3;
  background: var(--bg-surface);
  justify-content: space-between;
  padding: var(--space-4) var(--space-5);
  border-top: 1px solid var(--border-subtle);
  background: var(--bg-surface);
}
.footer-progress {
  color: var(--text-tertiary);
  font-size: var(--font-small);
}
@media (max-width: 900px) {
  .step-content,
  .wizard-heading {
    padding: var(--space-3);
  }
  .form-grid {
    grid-template-columns: 1fr;
  }
  .mapping-page > :deep(.page-header) {
    flex-wrap: wrap;
  }
  .mapping-picker {
    width: 100%;
  }
}
.object-context {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: center;
  color: var(--text-secondary);
}
.wizard-step {
  min-height: 36px;
}
.wizard-step:focus-visible {
  outline: 2px solid var(--pri);
  outline-offset: 3px;
}
.mapping-page :deep(.ui-card) {
  box-shadow: none;
}
</style>
