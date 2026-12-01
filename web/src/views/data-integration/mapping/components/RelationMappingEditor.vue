<script setup lang="ts">
import { useI18n } from 'vue-i18n'

import { FormField } from '@/components/business'
import { UiButton, UiInput, UiSelect } from '@/components/ui'
import type { SelectOption } from '@/components/ui/selectionTypes'

import type { EndpointCandidate, RelationDraft, RelationEditorPatch } from '../mappingDraft'

defineProps<{
  map: RelationDraft
  index: number
  relationOptions: SelectOption[]
  modeOptions: SelectOption[]
  tableValue: string
  tableOptions: SelectOption[]
  fieldOptions: SelectOption[]
  refTableOptions: SelectOption[]
  sourceCandidateOptions: SelectOption[]
  targetCandidateOptions: SelectOption[]
  readOnly: boolean
  working: boolean
}>()
const emit = defineEmits<{
  remove: [localId: number]
  'change-type': [value: string | null]
  'change-table': [value: string | null]
  'update-map': [patch: RelationEditorPatch]
  'add-candidate': [side: 'source' | 'target']
  'remove-candidate': [side: 'source' | 'target', index: number]
  'update-candidate': [side: 'source' | 'target', index: number, patch: Partial<EndpointCandidate>]
  'update-attribute': [index: number, value: string]
  'relation-row': [localId: number, element: HTMLElement | null]
}>()
const { t } = useI18n()
</script>

<template>
  <section
    :ref="(element) => emit('relation-row', map.localId, element as HTMLElement | null)"
    class="editor-card relation-editor"
    tabindex="-1"
  >
    <div class="editor-heading">
      <strong>{{ t('dataAccess.mapping.relationTarget', { name: map.relation_type }) }}</strong
      ><UiButton
        v-if="!readOnly"
        size="small"
        quaternary
        type="error"
        :disabled="working"
        @click="emit('remove', map.localId)"
        >{{ t('common.delete') }}</UiButton
      >
    </div>
    <div class="map-selectors three-columns">
      <FormField
        class="field-group"
        :path="`relationMaps.${index}.relation_type`"
        :label="t('dataAccess.mapping.relationType')"
        ><UiSelect
          :value="map.relation_type"
          :options="relationOptions"
          :disabled="readOnly || working"
          @update:value="(value) => emit('change-type', value)"
      /></FormField>
      <FormField
        class="field-group"
        :path="`relationMaps.${index}.mode`"
        :label="t('dataAccess.mapping.relationMode')"
        ><UiSelect
          :value="map.mode"
          :options="modeOptions"
          :disabled="readOnly || working"
          @update:value="(value) => emit('update-map', { mode: value })"
      /></FormField>
      <FormField
        class="field-group"
        :path="`relationMaps.${index}.table`"
        :label="t('dataAccess.mapping.sourceTable')"
        ><UiSelect
          :value="tableValue"
          :options="tableOptions"
          :disabled="readOnly || working"
          :placeholder="t('dataAccess.mapping.chooseTable')"
          filterable
          @update:value="(value) => emit('change-table', value)"
      /></FormField>
    </div>
    <div v-if="map.mode === 'FK'" class="endpoint-grid">
      <FormField
        class="field-group"
        :path="`relationMaps.${index}.fk_field`"
        :label="t('dataAccess.mapping.foreignKeyField')"
        ><UiSelect
          :value="map.fk_field"
          :options="fieldOptions"
          :disabled="readOnly || working"
          :placeholder="t('dataAccess.mapping.chooseSourceField')"
          clearable
          @update:value="(value) => emit('update-map', { fk_field: value })"
      /></FormField>
    </div>
    <div v-else class="endpoint-grid">
      <div class="endpoint-card">
        <strong>{{ t('dataAccess.mapping.sourceEndpoint') }}</strong
        ><FormField
          class="field-group"
          :path="`relationMaps.${index}.source_field`"
          :label="t('dataAccess.mapping.endpointField')"
          ><UiSelect
            :value="map.source_field"
            :options="fieldOptions"
            :disabled="readOnly || working"
            :placeholder="t('dataAccess.mapping.chooseSourceField')"
            clearable
            @update:value="(value) => emit('update-map', { source_field: value })" /></FormField
        ><FormField
          class="field-group"
          :path="`relationMaps.${index}.source_ref_table`"
          :label="t('dataAccess.mapping.referencedTable')"
          ><UiSelect
            :value="map.source_ref_table"
            :options="refTableOptions"
            :disabled="readOnly || working"
            filterable
            @update:value="(value) => emit('update-map', { source_ref_table: value })" /></FormField
        ><FormField
          class="field-group"
          :path="`relationMaps.${index}.source_ref_field`"
          :label="t('dataAccess.mapping.referencedField')"
          ><UiInput
            :value="map.source_ref_field"
            :disabled="readOnly || working"
            @update:value="(value) => emit('update-map', { source_ref_field: value })"
        /></FormField>
        <details class="poly-editor">
          <summary>{{ t('dataAccess.mapping.polyEndpoint') }}</summary>
          <FormField
            class="field-group"
            :path="`relationMaps.${index}.source_type_field`"
            :label="t('dataAccess.mapping.discriminator')"
            ><UiInput
              :value="map.source_type_field"
              :disabled="readOnly || working"
              :placeholder="t('dataAccess.mapping.discriminatorHint')"
              @update:value="(value) => emit('update-map', { source_type_field: value })"
          /></FormField>
          <FormField
            class="field-group"
            :path="`relationMaps.${index}.source_via_table`"
            :label="t('dataAccess.mapping.viaTable')"
            ><UiSelect
              :value="map.source_via_table"
              :options="refTableOptions"
              :disabled="readOnly || working"
              clearable
              filterable
              @update:value="
                (value) => emit('update-map', { source_via_table: value })
              " /></FormField
          ><FormField
            class="field-group"
            :path="`relationMaps.${index}.source_via_field`"
            :label="t('dataAccess.mapping.viaField')"
            ><UiInput
              :value="map.source_via_field"
              :disabled="readOnly || working || !map.source_via_table"
              @update:value="(value) => emit('update-map', { source_via_field: value })"
          /></FormField>
          <div class="candidate-rows">
            <span>{{ t('dataAccess.mapping.candidates') }}</span>
            <div
              v-for="(candidate, candidateIndex) in map.source_candidates"
              :key="candidateIndex"
              class="candidate-row"
            >
              <FormField
                :path="`relationMaps.${index}.source_candidates.${candidateIndex}.field`"
                :label="t('dataAccess.mapping.endpointField')"
                ><UiSelect
                  :value="candidate.field"
                  :options="sourceCandidateOptions"
                  :disabled="readOnly || working"
                  :placeholder="t('dataAccess.mapping.endpointField')"
                  @update:value="
                    (value) => emit('update-candidate', 'source', candidateIndex, { field: value })
                  "
              /></FormField>
              <FormField
                :path="`relationMaps.${index}.source_candidates.${candidateIndex}.ref_table`"
                :label="t('dataAccess.mapping.referencedTable')"
                ><UiSelect
                  :value="candidate.ref_table"
                  :options="refTableOptions"
                  :disabled="readOnly || working"
                  :placeholder="t('dataAccess.mapping.referencedTable')"
                  filterable
                  @update:value="
                    (value) =>
                      emit('update-candidate', 'source', candidateIndex, { ref_table: value })
                  "
              /></FormField>
              <FormField
                :path="`relationMaps.${index}.source_candidates.${candidateIndex}.when`"
                :label="t('dataAccess.mapping.whenValue')"
                ><UiInput
                  :value="candidate.when"
                  :disabled="readOnly || working"
                  :placeholder="t('dataAccess.mapping.whenValue')"
                  @update:value="
                    (value) => emit('update-candidate', 'source', candidateIndex, { when: value })
                  "
              /></FormField>
              <UiButton
                quaternary
                size="tiny"
                :disabled="readOnly || working"
                @click="emit('remove-candidate', 'source', candidateIndex)"
                >{{ t('dataAccess.mapping.removeCandidate') }}</UiButton
              >
            </div>
            <UiButton
              size="tiny"
              secondary
              :disabled="readOnly || working"
              @click="emit('add-candidate', 'source')"
              >{{ t('dataAccess.mapping.addCandidate') }}</UiButton
            >
          </div>
        </details>
      </div>
      <div class="endpoint-card">
        <strong>{{ t('dataAccess.mapping.targetEndpoint') }}</strong
        ><FormField
          class="field-group"
          :path="`relationMaps.${index}.target_field`"
          :label="t('dataAccess.mapping.endpointField')"
          ><UiSelect
            :value="map.target_field"
            :options="fieldOptions"
            :disabled="readOnly || working"
            :placeholder="t('dataAccess.mapping.chooseSourceField')"
            clearable
            @update:value="(value) => emit('update-map', { target_field: value })" /></FormField
        ><FormField
          class="field-group"
          :path="`relationMaps.${index}.target_ref_table`"
          :label="t('dataAccess.mapping.referencedTable')"
          ><UiSelect
            :value="map.target_ref_table"
            :options="refTableOptions"
            :disabled="readOnly || working"
            filterable
            @update:value="(value) => emit('update-map', { target_ref_table: value })" /></FormField
        ><FormField
          class="field-group"
          :path="`relationMaps.${index}.target_ref_field`"
          :label="t('dataAccess.mapping.referencedField')"
          ><UiInput
            :value="map.target_ref_field"
            :disabled="readOnly || working"
            @update:value="(value) => emit('update-map', { target_ref_field: value })"
        /></FormField>
        <details class="poly-editor">
          <summary>{{ t('dataAccess.mapping.polyEndpoint') }}</summary>
          <FormField
            class="field-group"
            :path="`relationMaps.${index}.target_type_field`"
            :label="t('dataAccess.mapping.discriminator')"
            ><UiInput
              :value="map.target_type_field"
              :disabled="readOnly || working"
              :placeholder="t('dataAccess.mapping.discriminatorHint')"
              @update:value="(value) => emit('update-map', { target_type_field: value })"
          /></FormField>
          <FormField
            class="field-group"
            :path="`relationMaps.${index}.target_via_table`"
            :label="t('dataAccess.mapping.viaTable')"
            ><UiSelect
              :value="map.target_via_table"
              :options="refTableOptions"
              :disabled="readOnly || working"
              clearable
              filterable
              @update:value="
                (value) => emit('update-map', { target_via_table: value })
              " /></FormField
          ><FormField
            class="field-group"
            :path="`relationMaps.${index}.target_via_field`"
            :label="t('dataAccess.mapping.viaField')"
            ><UiInput
              :value="map.target_via_field"
              :disabled="readOnly || working || !map.target_via_table"
              @update:value="(value) => emit('update-map', { target_via_field: value })"
          /></FormField>
          <div class="candidate-rows">
            <span>{{ t('dataAccess.mapping.candidates') }}</span>
            <div
              v-for="(candidate, candidateIndex) in map.target_candidates"
              :key="candidateIndex"
              class="candidate-row"
            >
              <FormField
                :path="`relationMaps.${index}.target_candidates.${candidateIndex}.field`"
                :label="t('dataAccess.mapping.endpointField')"
                ><UiSelect
                  :value="candidate.field"
                  :options="targetCandidateOptions"
                  :disabled="readOnly || working"
                  :placeholder="t('dataAccess.mapping.endpointField')"
                  @update:value="
                    (value) => emit('update-candidate', 'target', candidateIndex, { field: value })
                  "
              /></FormField>
              <FormField
                :path="`relationMaps.${index}.target_candidates.${candidateIndex}.ref_table`"
                :label="t('dataAccess.mapping.referencedTable')"
                ><UiSelect
                  :value="candidate.ref_table"
                  :options="refTableOptions"
                  :disabled="readOnly || working"
                  :placeholder="t('dataAccess.mapping.referencedTable')"
                  filterable
                  @update:value="
                    (value) =>
                      emit('update-candidate', 'target', candidateIndex, { ref_table: value })
                  "
              /></FormField>
              <FormField
                :path="`relationMaps.${index}.target_candidates.${candidateIndex}.when`"
                :label="t('dataAccess.mapping.whenValue')"
                ><UiInput
                  :value="candidate.when"
                  :disabled="readOnly || working"
                  :placeholder="t('dataAccess.mapping.whenValue')"
                  @update:value="
                    (value) => emit('update-candidate', 'target', candidateIndex, { when: value })
                  "
              /></FormField>
              <UiButton
                quaternary
                size="tiny"
                :disabled="readOnly || working"
                @click="emit('remove-candidate', 'target', candidateIndex)"
                >{{ t('dataAccess.mapping.removeCandidate') }}</UiButton
              >
            </div>
            <UiButton
              size="tiny"
              secondary
              :disabled="readOnly || working"
              @click="emit('add-candidate', 'target')"
              >{{ t('dataAccess.mapping.addCandidate') }}</UiButton
            >
          </div>
        </details>
      </div>
    </div>
    <div v-if="map.mode === 'ASSOCIATIVE' && map.attributes.length" class="attribute-maps">
      <span class="node-kicker">{{ t('dataAccess.mapping.associativeAttributes') }}</span
      ><FormField
        v-for="(attribute, attributeIndex) in map.attributes"
        :key="attribute.attr"
        class="field-group attribute-row"
        :path="`relationMaps.${index}.attributes.${attributeIndex}.field`"
        :label="attribute.attr"
        ><UiSelect
          :value="attribute.field || null"
          :options="fieldOptions"
          :disabled="readOnly || working"
          :placeholder="t('dataAccess.mapping.chooseSourceField')"
          clearable
          @update:value="(value) => emit('update-attribute', attributeIndex, value ?? '')"
      /></FormField>
    </div>
  </section>
</template>

<style scoped src="./mapping-editors.css"></style>
