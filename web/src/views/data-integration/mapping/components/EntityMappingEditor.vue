<script setup lang="ts">
import { useI18n } from 'vue-i18n'

import type { CatalogColumn } from '@/api/datasources'
import { FormField } from '@/components/business'
import { UiButton, UiCheckbox, UiInput, UiSelect, UiTable } from '@/components/ui'
import type { SelectOption } from '@/components/ui/selectionTypes'

import type { EntityDraft, EntityEditorPatch, FieldMap } from '../mappingDraft'
import FusionPolicyEditor from './FusionPolicyEditor.vue'

const props = defineProps<{
  map: EntityDraft
  index: number
  entityIri?: string
  entityOptions: SelectOption[]
  tableValue: string
  tableOptions: SelectOption[]
  hasTable: boolean
  columns: CatalogColumn[]
  fieldOptions: SelectOption[]
  transformOptions: SelectOption[]
  nullPolicyOptions: SelectOption[]
  incrementalOptions: SelectOption[]
  readOnly: boolean
  working: boolean
  focusedField: string
}>()
const emit = defineEmits<{
  remove: [localId: number]
  'change-type': [value: string | null]
  'change-table': [value: string | null]
  'update-field': [index: number, patch: Partial<FieldMap>]
  'update-map': [patch: EntityEditorPatch]
  'toggle-key': [field: string, checked: boolean]
  'toggle-match-key': [field: string, checked: boolean]
  'field-row': [key: string, element: HTMLElement | null]
}>()
const { t } = useI18n()
function fieldKey(attribute: string): string {
  return `${props.map.localId}:${attribute}`
}
</script>

<template>
  <section class="editor-card" data-testid="entity-mapping">
    <div class="editor-heading">
      <div>
        <strong>{{ t('dataAccess.mapping.entityTarget', { name: map.entity_type }) }}</strong
        ><span class="subtle-copy">{{ entityIri }}</span>
      </div>
      <UiButton
        v-if="!readOnly"
        size="small"
        quaternary
        type="error"
        :disabled="working"
        @click="emit('remove', map.localId)"
        >{{ t('common.delete') }}</UiButton
      >
    </div>
    <div class="map-selectors">
      <FormField
        class="field-group"
        :path="`entityMaps.${index}.entity_type`"
        :label="t('dataAccess.mapping.targetType')"
        ><UiSelect
          :value="map.entity_type"
          data-testid="entity-type"
          :aria-label="t('dataAccess.mapping.targetType')"
          :options="entityOptions"
          :disabled="readOnly || working"
          @update:value="(value) => emit('change-type', value)"
      /></FormField>
      <FormField
        class="field-group"
        :path="`entityMaps.${index}.table`"
        :label="t('dataAccess.mapping.sourceTable')"
        ><UiSelect
          :value="tableValue"
          data-testid="entity-source-table"
          :aria-label="t('dataAccess.mapping.sourceTable')"
          :options="tableOptions"
          :disabled="readOnly || working"
          :placeholder="t('dataAccess.mapping.chooseTable')"
          filterable
          @update:value="(value) => emit('change-table', value)"
      /></FormField>
    </div>
    <div v-if="hasTable" class="table-scroll field-table">
      <UiTable>
        <thead>
          <tr>
            <th>{{ t('dataAccess.mapping.sourceField') }}</th>
            <th>{{ t('dataAccess.mapping.targetAttribute') }}</th>
            <th>{{ t('dataAccess.mapping.transform') }}</th>
            <th>{{ t('dataAccess.mapping.nullPolicy') }}</th>
            <th>{{ t('dataAccess.mapping.defaultValue') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="(field, fieldIndex) in map.field_maps"
            :key="field.target_attr"
            :ref="
              (element) =>
                emit('field-row', fieldKey(field.target_attr), element as HTMLElement | null)
            "
            :class="{
              'focused-field': focusedField === fieldKey(field.target_attr),
            }"
          >
            <td>
              <FormField
                :path="`entityMaps.${index}.field_maps.${fieldIndex}.source_field`"
                :label="`${t('dataAccess.mapping.sourceField')} ${field.target_attr}`"
                ><UiSelect
                  :value="field.source_field"
                  data-testid="field-source"
                  :aria-label="`${t('dataAccess.mapping.sourceField')} ${field.target_attr}`"
                  :options="fieldOptions"
                  :disabled="readOnly || working"
                  :placeholder="t('dataAccess.mapping.chooseSourceField')"
                  clearable
                  filterable
                  @update:value="
                    (value) => emit('update-field', fieldIndex, { source_field: value })
                  "
              /></FormField>
            </td>
            <td>
              <span class="mono">{{ field.target_attr }}</span>
            </td>
            <td>
              <FormField
                :path="`entityMaps.${index}.field_maps.${fieldIndex}.transform`"
                :label="`${t('dataAccess.mapping.transform')} ${field.target_attr}`"
                ><UiSelect
                  :value="field.transform"
                  :options="transformOptions"
                  :disabled="readOnly || working"
                  @update:value="(value) => emit('update-field', fieldIndex, { transform: value })"
              /></FormField>
            </td>
            <td>
              <FormField
                :path="`entityMaps.${index}.field_maps.${fieldIndex}.null_policy`"
                :label="`${t('dataAccess.mapping.nullPolicy')} ${field.target_attr}`"
                ><UiSelect
                  :value="field.null_policy"
                  :options="nullPolicyOptions"
                  :disabled="readOnly || working"
                  @update:value="
                    (value) => emit('update-field', fieldIndex, { null_policy: value })
                  "
              /></FormField>
            </td>
            <td>
              <FormField
                v-if="field.null_policy === 'DEFAULT'"
                :path="`entityMaps.${index}.field_maps.${fieldIndex}.default_value`"
                :label="`${t('dataAccess.mapping.defaultValue')} ${field.target_attr}`"
                ><UiInput
                  :value="field.default_value"
                  :disabled="readOnly || working"
                  :placeholder="t('dataAccess.mapping.defaultValue')"
                  @update:value="
                    (value) => emit('update-field', fieldIndex, { default_value: value })
                  " /></FormField
              ><span v-else class="muted-copy">{{ t('dataAccess.mapping.notApplicable') }}</span>
            </td>
          </tr>
        </tbody>
      </UiTable>
    </div>
    <FormField
      v-if="hasTable"
      :path="`entityMaps.${index}.key_fields`"
      :label="t('dataAccess.mapping.keyFields')"
      class="key-fields"
    >
      <span>{{ t('dataAccess.mapping.keyFields') }}</span>
      <div v-for="column in columns" :key="column.name" class="key-option">
        <FormField :show-feedback="false"
          ><UiCheckbox
            :checked="map.key_fields.includes(column.name)"
            data-testid="entity-row-key"
            :aria-label="`${t('dataAccess.mapping.keyFields')} ${column.name}`"
            :disabled="readOnly || working"
            @update:checked="(checked) => emit('toggle-key', column.name, checked)" /></FormField
        ><span class="mono">{{ column.name }}</span
        ><span v-if="column.primary_key" class="muted-copy">{{
          t('dataAccess.mapping.primaryKey')
        }}</span>
      </div>
      <span v-if="map.key_fields.length === 0" class="warning-copy">{{
        t('dataAccess.mapping.noStableKey')
      }}</span>
    </FormField>
    <div class="mapping-advanced">
      <FormField
        :path="`entityMaps.${index}.incremental_field`"
        :label="t('dataAccess.mapping.incrementalField')"
      >
        <UiSelect
          :value="map.incremental_field"
          :options="incrementalOptions"
          :disabled="readOnly || working"
          clearable
          :aria-label="t('dataAccess.mapping.incrementalField')"
          @update:value="(value) => emit('update-map', { incremental_field: value })"
        />
      </FormField>
      <p class="muted-copy">{{ t('dataAccess.mapping.incrementalHint') }}</p>
    </div>
    <div v-if="hasTable" class="key-fields">
      <span>{{ t('dataAccess.mapping.matchKeys') }}</span>
      <div v-for="column in columns" :key="'mk-' + column.name" class="key-option">
        <FormField :show-feedback="false"
          ><UiCheckbox
            :checked="map.match_keys.includes(column.name)"
            data-testid="entity-match-key"
            :aria-label="`${t('dataAccess.mapping.matchKeys')} ${column.name}`"
            :disabled="readOnly || working"
            @update:checked="
              (checked) => emit('toggle-match-key', column.name, checked)
            " /></FormField
        ><span class="mono">{{ column.name }}</span>
      </div>
      <span v-if="map.match_keys.length" class="muted-copy">{{
        t('dataAccess.mapping.matchKeysHint')
      }}</span>
    </div>
    <FormField
      v-if="map.match_keys.length"
      :path="`entityMaps.${index}.fusion`"
      :label="t('fusion.policyTitle')"
    >
      <FusionPolicyEditor
        :model-value="map.fusion"
        :path="`entityMaps.${index}.fusion`"
        :disabled="readOnly || working"
        @update:model-value="(value) => emit('update-map', { fusion: value })"
      />
    </FormField>
  </section>
</template>

<style scoped src="./mapping-editors.css"></style>
