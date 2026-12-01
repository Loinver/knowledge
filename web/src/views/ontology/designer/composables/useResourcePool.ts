import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'

import type { EntityTypeBrief, ResourceStatus } from '@/api/entity-types'

export type PoolKind = 'type' | 'relation' | 'domain'
type PoolResource = Pick<EntityTypeBrief, 'id' | 'name' | 'label_i18n' | 'status'>
export type PoolItem = {
  id: number
  label: string
  status: ResourceStatus
  unconfigured: boolean
  canAdd: boolean
}
export type PoolCategory = { kind: PoolKind; label: string; items: readonly PoolItem[] }
type CatalogCategory = {
  kind: PoolKind
  resources: readonly PoolResource[]
  byId: Readonly<Record<number, PoolResource>>
  canvasIds: readonly number[]
  unconfiguredIds?: readonly number[]
  canAdd?: (id: number) => boolean
}

/** Project the parent's working/frozen directory without owning identity or writes. */
export function useResourcePool(
  catalog: () => readonly CatalogCategory[],
  pickLabel: (labels: Record<string, string> | null | undefined, fallback: string) => string,
) {
  const { t } = useI18n()
  const search = ref('')
  const categoryKeys: Record<PoolKind, string> = {
    type: 'designer.categoryTypes',
    relation: 'designer.categoryRelations',
    domain: 'designer.categoryDomains',
  }
  const canvasCategories = computed<PoolCategory[]>(() =>
    catalog().map((category) => ({
      kind: category.kind,
      label: t(categoryKeys[category.kind]),
      items: category.canvasIds.map((id) => {
        const resource = category.byId[id]
        return {
          id,
          label: pickLabel(resource?.label_i18n, String(id)),
          status: resource?.status ?? 'DRAFT',
          unconfigured: category.unconfiguredIds?.includes(id) ?? false,
          canAdd: false,
        }
      }),
    })),
  )
  const availableCategories = computed<PoolCategory[]>(() =>
    catalog().map((category) => ({
      kind: category.kind,
      label: t(categoryKeys[category.kind]),
      items: category.resources
        .filter((resource) => !category.canvasIds.includes(resource.id))
        .map((resource) => ({
          id: resource.id,
          label: pickLabel(resource.label_i18n, resource.name),
          status: resource.status,
          unconfigured: false,
          canAdd: category.canAdd?.(resource.id) ?? true,
        })),
    })),
  )
  const canvasTotal = computed(() =>
    canvasCategories.value.reduce((sum, category) => sum + category.items.length, 0),
  )
  function filter(categories: readonly PoolCategory[]) {
    const query = search.value.trim().toLocaleLowerCase()
    return categories.map((category) => ({
      ...category,
      items: category.items.filter((item) => item.label.toLocaleLowerCase().includes(query)),
    }))
  }

  return {
    search,
    canvasTotal,
    canvasCategories: computed(() => filter(canvasCategories.value)),
    availableCategories: computed(() => filter(availableCategories.value)),
  }
}
