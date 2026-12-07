import { ref, watch } from 'vue'

import { useUiStore } from '@/stores/ui'

export const DEFAULT_PAGE_SIZES = [10, 20, 50, 100]

/** Display preferences only. Route and request ownership remain in the calling page. */
export function useListPageSize(
  key: string,
  query: () => unknown = () => undefined,
  options: { sizes?: number[]; defaultSize?: number; useDefaultPreference?: boolean } = {},
) {
  const ui = useUiStore()
  const pageSizes = options.sizes ?? DEFAULT_PAGE_SIZES
  const valid = (value: unknown): number | undefined => {
    if (typeof value !== 'number' && typeof value !== 'string') return undefined
    const size = Number(value)
    return Number.isSafeInteger(size) && pageSizes.includes(size) ? size : undefined
  }
  function resolvePageSize(value: unknown): number {
    return (
      valid(value) ??
      valid(ui.listPageSizes[key]) ??
      (options.useDefaultPreference === false ? undefined : valid(ui.defaultPageSize)) ??
      valid(options.defaultSize) ??
      pageSizes[0]!
    )
  }
  const pageSize = ref(resolvePageSize(query()))
  watch(pageSize, (size) => {
    if (valid(size) !== undefined) ui.setListPageSize(key, size)
  })
  return { pageSize, pageSizes, resolvePageSize }
}
