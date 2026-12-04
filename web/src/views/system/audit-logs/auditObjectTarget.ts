import type { RouteLocationRaw } from 'vue-router'

import type { AssetAuditLog } from '@/api/asset-audit'

/** Only destinations that actually accept this object ID are offered. These open current state. */
export function auditObjectTarget(row: AssetAuditLog): RouteLocationRaw | null {
  const id = row.object_id
  if (
    !Number.isSafeInteger(id) ||
    !id ||
    id < 1 ||
    (row.action === 'DELETE' && row.result === 'OK')
  )
    return null
  switch (row.object_type) {
    case 'ENTITY_TYPE':
      return { name: 'entity-detail', params: { id } }
    case 'RELATION_TYPE':
      return { name: 'relation-detail', params: { id } }
    case 'ONTOLOGY':
      return { name: 'designer', query: { ontology: String(id) } }
    case 'MAPPING':
      return { name: 'mapping-wizard', query: { mapping: String(id) } }
    case 'GRAPH_REVISION':
      return { name: 'graph-browse', query: { graph: String(id) } }
    default:
      return null
  }
}
