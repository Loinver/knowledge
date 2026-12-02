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
const endpointSides = ['source', 'target'] as const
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
      <div v-for="side in endpointSides" :key="side" class="endpoint-card">
        <strong>{{
          side === 'source'
            ? t('dataAccess.mapping.sourceEndpoint')
            : t('dataAccess.mapping.targetEndpoint')
        }}</strong
        ><FormField
          class="field-group"
          :path="`relationMaps.${index}.${side}_field`"
          :label="t('dataAccess.mapping.endpointField')"
          ><UiSelect
            :value="map[`${side}_field`]"
            :options="fieldOptions"
            :disabled="readOnly || working"
            :placeholder="t('dataAccess.mapping.chooseSourceField')"
            clearable
            @update:value="
              (value) => emit('update-map', { [`${side}_field`]: value })
            " /></FormField
        ><FormField
          class="field-group"
          :path="`relationMaps.${index}.${side}_ref_table`"
          :label="t('dataAccess.mapping.referencedTable')"
          ><UiSelect
            :value="map[`${side}_ref_table`]"
            :options="refTableOptions"
            :disabled="readOnly || working"
            filterable
            @update:value="
              (value) => emit('update-map', { [`${side}_ref_table`]: value })
            " /></FormField
        ><FormField
          class="field-group"
          :path="`relationMaps.${index}.${side}_ref_field`"
          :label="t('dataAccess.mapping.referencedField')"
          ><UiInput
            :value="map[`${side}_ref_field`]"
            :disabled="readOnly || working"
            @update:value="(value) => emit('update-map', { [`${side}_ref_field`]: value })"
        /></FormField>
        <details class="poly-editor">
          <summary>{{ t('dataAccess.mapping.polyEndpoint') }}</summary>
          <FormField
            class="field-group"
            :path="`relationMaps.${index}.${side}_type_field`"
            :label="t('dataAccess.mapping.discriminator')"
            ><UiInput
              :value="map[`${side}_type_field`]"
              :disabled="readOnly || working"
              :placeholder="t('dataAccess.mapping.discriminatorHint')"
              @update:value="(value) => emit('update-map', { [`${side}_type_field`]: value })"
          /></FormField>
          <FormField
            class="field-group"
            :path="`relationMaps.${index}.${side}_via_table`"
            :label="t('dataAccess.mapping.viaTable')"
            ><UiSelect
              :value="map[`${side}_via_table`]"
              :options="refTableOptions"
              :disabled="readOnly || working"
              clearable
              filterable
              @update:value="
                (value) => emit('update-map', { [`${side}_via_table`]: value })
              " /></FormField
          ><FormField
            class="field-group"
            :path="`relationMaps.${index}.${side}_via_field`"
            :label="t('dataAccess.mapping.viaField')"
            ><UiInput
              :value="map[`${side}_via_field`]"
              :disabled="readOnly || working || !map[`${side}_via_table`]"
              @update:value="(value) => emit('update-map', { [`${side}_via_field`]: value })"
          /></FormField>
          <div class="candidate-rows">
            <span>{{ t('dataAccess.mapping.candidates') }}</span>
            <div
              v-for="(candidate, candidateIndex) in map[`${side}_candidates`]"
              :key="candidateIndex"
              class="candidate-row"
            >
              <FormField
                :path="`relationMaps.${index}.${side}_candidates.${candidateIndex}.field`"
                :label="t('dataAccess.mapping.endpointField')"
                ><UiSelect
                  :value="candidate.field"
                  :options="side === 'source' ? sourceCandidateOptions : targetCandidateOptions"
                  :disabled="readOnly || working"
                  :placeholder="t('dataAccess.mapping.endpointField')"
                  @update:value="
                    (value) => emit('update-candidate', side, candidateIndex, { field: value })
                  "
              /></FormField>
              <FormField
                :path="`relationMaps.${index}.${side}_candidates.${candidateIndex}.ref_table`"
                :label="t('dataAccess.mapping.referencedTable')"
                ><UiSelect
                  :value="candidate.ref_table"
                  :options="refTableOptions"
                  :disabled="readOnly || working"
                  :placeholder="t('dataAccess.mapping.referencedTable')"
                  filterable
                  @update:value="
                    (value) => emit('update-candidate', side, candidateIndex, { ref_table: value })
                  "
              /></FormField>
              <FormField
                :path="`relationMaps.${index}.${side}_candidates.${candidateIndex}.when`"
                :label="t('dataAccess.mapping.whenValue')"
                ><UiInput
                  :value="candidate.when"
                  :disabled="readOnly || working"
                  :placeholder="t('dataAccess.mapping.whenValue')"
                  @update:value="
                    (value) => emit('update-candidate', side, candidateIndex, { when: value })
                  "
              /></FormField>
              <UiButton
                quaternary
                size="tiny"
                :disabled="readOnly || working"
                @click="emit('remove-candidate', side, candidateIndex)"
                >{{ t('dataAccess.mapping.removeCandidate') }}</UiButton
              >
            </div>
            <UiButton
              size="tiny"
              secondary
              :disabled="readOnly || working"
              @click="emit('add-candidate', side)"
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
