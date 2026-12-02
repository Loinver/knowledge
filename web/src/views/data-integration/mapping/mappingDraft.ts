import type { FusionPolicy } from '@/api/mappings'
import type { components } from '@/api/schema'

export type FieldMap = components['schemas']['FieldMap']
export type RelationMode = components['schemas']['RelMode']

export interface EntityDraft {
  localId: number
  entity_type: string
  table: string
  schema: string
  field_maps: FieldMap[]
  key_fields: string[]
  incremental_field: string | null
  /** 跨表业务键：多表映射同一类型时按业务键值融合为同一稳定 IRI */
  match_keys: string[]
  fusion: FusionPolicy | null
}
export interface RelationAttributeMap {
  attr: string
  field: string
}
export interface EndpointCandidate {
  field: string
  ref_table: string
  when: string
  ref_entity_type: string
}
export interface RelationDraft {
  localId: number
  relation_type: string
  mode: RelationMode
  table: string
  schema: string
  fk_field: string
  source_field: string
  source_ref_table: string
  source_ref_field: string
  /** 多态端点：判别字段 + 候选列表（可二跳经由） */
  source_type_field: string
  source_candidates: EndpointCandidate[]
  source_via_table: string
  source_via_field: string
  source_via_ref_field: string
  target_field: string
  target_ref_table: string
  target_ref_field: string
  target_type_field: string
  target_candidates: EndpointCandidate[]
  target_via_table: string
  target_via_field: string
  target_via_ref_field: string
  attributes: RelationAttributeMap[]
}

export type EntityEditorPatch = Partial<Pick<EntityDraft, 'incremental_field' | 'fusion'>>
export type RelationEditorPatch = Partial<
  Omit<
    RelationDraft,
    | 'localId'
    | 'relation_type'
    | 'table'
    | 'schema'
    | 'attributes'
    | 'source_candidates'
    | 'target_candidates'
  >
>
