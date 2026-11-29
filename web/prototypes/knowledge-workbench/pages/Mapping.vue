<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'

import Badge from '../components/Badge.vue'
import Icon from '../components/Icon.vue'
import type { DataMode, PageId } from '../data'
import { localized, referenceAssets } from '../data'

const props = withDefaults(defineProps<{ canWrite: boolean; dataMode?: DataMode }>(), {
  dataMode: 'DENSE',
})
const emit = defineEmits<{ notify: [message: string]; navigate: [page: PageId] }>()
const { t, locale } = useI18n()
const step = ref(props.dataMode === 'REFERENCE' ? 5 : 3)
const published = ref(props.dataMode === 'REFERENCE')
const selected = ref('Employee')
const preview = ref('NOT_RUN')
const source = ref('DBX')
const sourceKey = computed(() => `${selected.value.toLowerCase()}_id`)
const identityTemplate = computed(
  () => `https://example.org/enterprise/${selected.value}/{${sourceKey.value}}`,
)
function fieldsFor(entity: string) {
  return referenceAssets
    .find((asset) => asset.name === entity)!
    .props.map((field) => ({
      source:
        entity === 'Employee'
          ? (
              { name: 'full_name', email: 'email_address', hire_date: 'joined_at' } as Record<
                string,
                string
              >
            )[field.name]
          : field.name,
      target: field.name,
      label: field.label,
      datatype: field.datatype,
      transform:
        field.datatype === 'date'
          ? 'DATE'
          : field.name === 'email'
            ? 'LOWERCASE'
            : field.name === 'name'
              ? 'TRIM'
              : 'NONE',
      nullable: !field.required,
    }))
}
const mappings = ref(fieldsFor('Employee'))
const sourceFields = computed(() => [
  ...new Set([
    sourceKey.value,
    ...fieldsFor(selected.value).map((field) => field.source),
    'department_id',
  ]),
])
const hasPreview = computed(() => preview.value !== 'NOT_RUN')
const entityNames = ['Employee', 'Department', 'Company', 'Customer', 'Project', 'Contract']
watch(selected, () => {
  mappings.value = fieldsFor(selected.value)
  preview.value = 'NOT_RUN'
})
watch(
  () => props.dataMode,
  (mode) => {
    published.value = mode === 'REFERENCE'
    step.value = published.value ? 5 : 3
    preview.value = 'NOT_RUN'
  },
)
watch(
  mappings,
  () => {
    preview.value = 'NOT_RUN'
  },
  { deep: true },
)
function copyDraft() {
  published.value = false
  step.value = 3
  emit('notify', t('mapping.localCopy'))
}
function runPreview() {
  if (selected.value !== 'Employee') {
    emit('notify', t('mapping.previewOnlyEmployee'))
    return
  }
  preview.value = 'VIOLATION'
  emit('notify', t('mapping.previewBoundary'))
}
</script>
<template>
  <section class="mapping-page page-scroll">
    <header class="page-heading">
      <div>
        <div class="eyebrow">{{ t('mapping.eyebrow') }}</div>
        <div class="title-line">
          <h1>{{ t('mapping.title') }}</h1>
          <Badge :code="published ? 'PUBLISHED' : 'DRAFT'" />
        </div>
        <p>{{ t('mapping.subtitle') }}</p>
      </div>
      <div class="heading-actions">
        <button
          v-if="published"
          class="button button-primary"
          :disabled="!canWrite"
          @click="copyDraft"
        >
          <Icon name="copy" :size="16" />{{ t('mapping.copyDraft') }}</button
        ><button
          v-else
          class="button"
          :disabled="!canWrite"
          @click="$emit('notify', t('mapping.localSave'))"
        >
          {{ t('mapping.save') }}</button
        ><button class="button button-quiet" @click="$emit('navigate', 'runs')">
          {{ t('page.runs') }}<Icon name="arrow" :size="16" />
        </button>
      </div>
    </header>
    <div class="mapping-context">
      <span
        ><Icon name="modeling" :size="17" /><strong>{{ t('asset.ontologyName') }}</strong
        ><code>{{ t('mapping.ontoVersion') }}</code></span
      ><span
        ><Icon name="datasource" :size="17" /><strong>{{ t('mapping.sourceName') }}</strong
        ><small>{{ t('mapping.snapshot') }}</small></span
      ><span class="context-integrity"
        ><Icon name="link" :size="15" />{{ t('mapping.frozen') }}</span
      >
    </div>
    <nav class="configuration-steps" :aria-label="t('mapping.steps')">
      <button
        v-for="(key, index) in ['target', 'source', 'design', 'preview', 'run']"
        :key="key"
        :aria-current="step === index + 1 ? 'step' : undefined"
        :class="{ active: step === index + 1 }"
        @click="step = index + 1"
      >
        <span class="step-number mono">{{ String(index + 1).padStart(2, '0') }}</span
        ><span>{{ t(`mapping.step${key}`) }}</span
        ><Icon v-if="index < 4" name="chevron" :size="13" />
      </button>
    </nav>
    <div v-if="published" class="frozen-banner">
      <Icon name="link" :size="17" /><span>{{ t('mapping.publishedHint') }}</span
      ><button class="text-button" :disabled="!canWrite" @click="copyDraft">
        {{ t('mapping.copyDraft') }}<Icon name="arrow" :size="14" />
      </button>
    </div>
    <div v-if="step === 3" class="mapping-design-grid">
      <aside class="mapping-objects panel">
        <header class="panel-heading">
          <h2>{{ t('mapping.entities') }}</h2>
          <span class="tiny-count">{{ entityNames.length }}</span>
        </header>
        <button
          v-for="entity in entityNames"
          :key="entity"
          :class="{ selected: selected === entity }"
          @click="selected = entity"
        >
          <Icon name="ontology" :size="17" /><span
            ><strong>{{ t(`entity.${entity}`) }}</strong
            ><small class="mono">{{ entity }}</small></span
          ><Badge code="CONFIGURED" :dot="false" />
        </button>
        <footer>{{ t('mapping.selectionHint') }}</footer>
      </aside>
      <section class="mapping-matrix panel">
        <header class="panel-heading">
          <div class="section-label">
            <Icon name="ontology" :size="19" />
            <h2>{{ t(`entity.${selected}`) }}</h2>
          </div>
          <span class="mono subtle-label">{{ selected }}</span>
        </header>
        <div class="identity-configuration">
          <div>
            <h3>{{ t('mapping.identity') }}</h3>
            <span>{{ t('mapping.identityHint') }}</span>
          </div>
          <label
            ><span>{{ t('mapping.sourceKey') }}</span
            ><select :disabled="published || !canWrite">
              <option>{{ sourceKey }}</option>
            </select></label
          ><code>{{ identityTemplate }}</code>
        </div>
        <div class="mapping-table-wrap">
          <table class="mapping-table">
            <thead>
              <tr>
                <th>{{ t('mapping.sourceField') }}</th>
                <th></th>
                <th>{{ t('mapping.targetProperty') }}</th>
                <th>{{ t('mapping.transform') }}</th>
                <th>{{ t('mapping.nullability') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in mappings" :key="row.target">
                <td>
                  <select
                    v-model="row.source"
                    :disabled="published || !canWrite"
                    :aria-label="t('mapping.sourceFor', { target: row.target })"
                  >
                    <option v-for="field in sourceFields" :key="field" :value="field">
                      {{ field }}
                    </option>
                  </select>
                </td>
                <td class="mapping-arrow"><Icon name="arrow" :size="17" /></td>
                <td>
                  <strong>{{ localized(row.label, locale) }}</strong
                  ><small class="mono">{{ row.target }}<span> · </span>{{ row.datatype }}</small>
                </td>
                <td>
                  <select
                    v-model="row.transform"
                    :disabled="published || !canWrite"
                    :aria-label="t('mapping.transformFor', { target: row.target })"
                  >
                    <option
                      v-for="value in ['NONE', 'TRIM', 'LOWERCASE', 'DATE']"
                      :key="value"
                      :value="value"
                    >
                      {{ t(`transform.${value}`) }}
                    </option>
                  </select>
                </td>
                <td>
                  <span class="constraint-tag" :class="{ required: !row.nullable }">{{
                    t(row.nullable ? 'mapping.allowNull' : 'mapping.rejectNull')
                  }}</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div v-if="selected === 'Employee'" class="mapping-notice">
          <Icon name="warning" :size="17" />
          <div>
            <strong>{{ t('mapping.dateTitle') }}</strong>
            <p>{{ t('mapping.dateHint') }}</p>
          </div>
        </div>
        <div class="matrix-add">
          <button
            class="text-button"
            :disabled="published || !canWrite"
            @click="$emit('notify', t('prototype.localOnly'))"
          >
            <Icon name="plus" :size="16" />{{ t('mapping.addField') }}</button
          ><button class="text-button" @click="step = 4">
            {{ t('mapping.viewSample') }}<Icon name="arrow" :size="15" />
          </button>
        </div>
      </section>
    </div>
    <section v-else-if="step === 4" class="mapping-preview panel">
      <header class="panel-heading">
        <h2>{{ t('mapping.samplePreview') }}</h2>
        <Badge :code="preview" :dot="false" /><button
          class="button button-primary"
          :disabled="!canWrite"
          @click="runPreview"
        >
          <Icon name="refresh" :size="16" />{{ t('mapping.previewLocal') }}
        </button>
      </header>
      <div v-if="!hasPreview" class="preview-unrun">
        <Icon name="clock" :size="32" />
        <h3>{{ t('mapping.notRun') }}</h3>
        <p>{{ t('mapping.notRunHint') }}</p>
      </div>
      <template v-else
        ><div class="mapping-notice">
          <Icon name="warning" :size="18" />
          <div>
            <strong>{{ t('mapping.previewProblem') }}</strong>
            <p>{{ t('mapping.previewProblemHint') }}</p>
          </div>
        </div>
        <table class="mapping-table">
          <thead>
            <tr>
              <th>{{ t('graph.rowKey') }}</th>
              <th>{{ t('mapping.fieldname') }}</th>
              <th>{{ t('mapping.fieldhire_date') }}</th>
              <th>{{ t('asset.validation') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td class="mono">{{ t('mapping.sampleKey') }}</td>
              <td>{{ t('graph.employeeName') }}</td>
              <td class="mono danger-text">{{ t('mapping.invalidDate') }}</td>
              <td><Badge code="VIOLATION" :dot="false" /></td>
            </tr>
          </tbody>
        </table>
        <p class="prototype-inline-note">{{ t('mapping.previewBoundary') }}</p></template
      >
    </section>
    <section v-else-if="step === 5" class="mapping-run-context panel">
      <header class="panel-heading">
        <h2>{{ t('mapping.executeContext') }}</h2>
        <Badge :code="published ? 'PUBLISHED' : 'DRAFT'" />
      </header>
      <div class="execution-form">
        <label
          >{{ t('mapping.executionSource')
          }}<select v-model="source">
            <option value="DBX">{{ t('mapping.sourceName') }}</option>
            <option value="HR">{{ t('mapping.alternativeSource') }}</option>
          </select></label
        ><label
          >{{ t('mapping.namespace')
          }}<input class="mono" :value="t('mapping.namespaceValue')" readonly
        /></label>
        <div class="object-validation">
          <Icon name="clock" />
          <div>
            <strong>{{ t('validation.NOT_RUN') }}</strong>
            <p>{{ t('mapping.runValidationHint') }}</p>
          </div>
        </div>
        <button
          class="button button-primary"
          :disabled="!canWrite || !published"
          @click="$emit('notify', t('mapping.executionBoundary'))"
        >
          {{ t('mapping.executionDemo') }}<Icon name="arrow" :size="16" />
        </button>
      </div>
    </section>
    <section v-else class="configuration-form panel">
      <header class="panel-heading">
        <h2>{{ t(step === 1 ? 'mapping.steptarget' : 'mapping.stepsource') }}</h2>
      </header>
      <div class="form-grid">
        <label
          >{{ t(step === 1 ? 'mapping.targetOntology' : 'mapping.executionSource')
          }}<select :disabled="published || !canWrite">
            <option>
              {{ t(step === 1 ? 'asset.ontologyName' : 'mapping.sourceName') }}
            </option></select
          ><small>{{ t(step === 1 ? 'mapping.targetHint' : 'mapping.sourceHint') }}</small></label
        ><label
          >{{ t(step === 1 ? 'mapping.frozenVersion' : 'mapping.snapshotLabel')
          }}<input :value="t(step === 1 ? 'mapping.ontoVersion' : 'mapping.snapshot')" readonly
        /></label>
      </div>
    </section>
    <footer class="configuration-footer">
      <button class="button" :disabled="step === 1" @click="step--">
        <Icon name="back" :size="16" />{{ t('action.previous') }}</button
      ><span>{{ t('mapping.progress', { step }) }}</span
      ><button class="button button-primary" :disabled="step === 5" @click="step++">
        {{ t('action.next') }}<Icon name="arrow" :size="16" />
      </button>
    </footer>
  </section>
</template>
