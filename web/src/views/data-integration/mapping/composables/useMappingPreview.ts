import { computed, onScopeDispose, ref, shallowRef, watch } from 'vue'

import type { Mapping, MappingPreview } from '@/api/mappings'
import { mappingsApi } from '@/api/mappings'

interface MappingPreviewInputs {
  getMapping: () => Mapping | null
  getDatasourceId: () => number | null
  getLimit: () => number
  getSignature: () => string
  getGeneration: () => number
}

/** Owns only the read-only compile request. Draft saving and action permissions stay in the page. */
export function useMappingPreview(inputs: MappingPreviewInputs) {
  const preview = ref<MappingPreview | null>(null)
  const previewSignature = ref('')
  const previewInvalidated = ref(false)
  const loading = ref(false)
  const error = shallowRef<unknown>(null)
  let controller: AbortController | undefined
  let disposed = false

  function cancel(): void {
    controller?.abort()
    controller = undefined
    loading.value = false
  }

  function clear(): void {
    cancel()
    preview.value = null
    previewSignature.value = ''
    error.value = null
  }

  function invalidate(): void {
    if (preview.value) previewInvalidated.value = true
    clear()
  }

  // Identity/source changes must expire even a transport that ignores AbortSignal.
  watch([() => inputs.getMapping()?.id, inputs.getDatasourceId, inputs.getLimit], invalidate, {
    flush: 'sync',
  })

  async function execute(): Promise<boolean> {
    const mapping = inputs.getMapping()
    const datasourceId = inputs.getDatasourceId()
    if (disposed || !mapping || !datasourceId || loading.value) return false
    const mappingId = mapping.id
    const editRevision = mapping.edit_revision
    const useDraft = mapping.status !== 'PUBLISHED'
    const generation = inputs.getGeneration()
    const signature = inputs.getSignature()
    const limit = Math.max(1, Math.min(100, inputs.getLimit() ?? 20))
    clear()
    const requestController = new AbortController()
    controller = requestController
    loading.value = true

    function isCurrent(): boolean {
      const currentMapping = inputs.getMapping()
      return (
        !disposed &&
        controller === requestController &&
        !requestController.signal.aborted &&
        generation === inputs.getGeneration() &&
        mappingId === currentMapping?.id &&
        editRevision === currentMapping.edit_revision &&
        useDraft === (currentMapping.status !== 'PUBLISHED') &&
        datasourceId === inputs.getDatasourceId() &&
        signature === inputs.getSignature()
      )
    }

    try {
      const result = await mappingsApi.compile(
        mappingId,
        { datasource_id: datasourceId, limit, use_draft: useDraft },
        requestController.signal,
      )
      if (!isCurrent()) return false
      previewSignature.value = signature
      preview.value = result
      previewInvalidated.value = false
      return true
    } catch (failure: unknown) {
      if (isCurrent()) error.value = failure
      return false
    } finally {
      // Only this request may release its loading state; A's finally cannot finish B.
      if (controller === requestController) {
        controller = undefined
        loading.value = false
      }
    }
  }

  // An explicit save of identical content advances its edit token without changing the preview.
  function acceptSavedDraft(previousSignature: string): void {
    if (!disposed && preview.value && previewSignature.value === previousSignature)
      previewSignature.value = inputs.getSignature()
  }

  const resultErrorCount = computed(() => {
    if (!preview.value) return 0
    const entityErrors = preview.value.entities.reduce(
      (count, item) => count + item.errors.length,
      0,
    )
    const relationErrors = preview.value.relations.reduce(
      (count, item) => count + item.errors.length,
      0,
    )
    const cellErrors = preview.value.entities.reduce(
      (count, item) =>
        count +
        item.rows.reduce(
          (rowCount, row) => rowCount + row.cells.filter((cell) => cell.status === 'error').length,
          0,
        ),
      0,
    )
    return Math.max(
      entityErrors + relationErrors + cellErrors,
      Number(preview.value.summary?.error_count ?? 0),
    )
  })
  const currentPreviewIsClean = computed(() =>
    Boolean(
      preview.value &&
      previewSignature.value === inputs.getSignature() &&
      resultErrorCount.value === 0,
    ),
  )
  const previewEntityRows = computed(() => preview.value?.entities ?? [])
  const previewRelationRows = computed(() => preview.value?.relations ?? [])

  onScopeDispose(() => {
    disposed = true
    cancel()
  })

  return {
    preview,
    previewSignature,
    previewInvalidated,
    loading,
    error,
    resultErrorCount,
    currentPreviewIsClean,
    previewEntityRows,
    previewRelationRows,
    clear,
    invalidate,
    execute,
    acceptSavedDraft,
  }
}
