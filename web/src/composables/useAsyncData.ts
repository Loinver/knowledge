import { computed, ref, shallowRef, watchEffect } from 'vue'

import type { ApiErrorDetails } from './useApiError'
import { apiErrorDetails, useApiError } from './useApiError'

/** Cancel obsolete reads on navigation; never let an old response replace the active result set. */
export function useAsyncData<T>(load: (signal: AbortSignal) => Promise<T | null>) {
  const { toMessage } = useApiError()
  const data = shallowRef<T | null>(null)
  const cause = shallowRef<ApiErrorDetails | null>(null)
  const error = computed(() => (cause.value === null ? '' : toMessage(cause.value)))
  const loading = ref(false)
  const refresh = ref(0)

  watchEffect((onCleanup) => {
    void refresh.value
    const controller = new AbortController()
    onCleanup(() => controller.abort())
    data.value = null
    cause.value = null
    loading.value = true
    // Invoke inside the effect so reactive inputs read before the first await stay tracked.
    let pending: Promise<T | null>
    try {
      pending = load(controller.signal)
    } catch (err: unknown) {
      pending = Promise.reject(err)
    }
    void pending
      .then((result) => {
        if (!controller.signal.aborted) data.value = result
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return
        cause.value = apiErrorDetails(err)
      })
      .finally(() => {
        if (!controller.signal.aborted) loading.value = false
      })
  })

  return { data, error, cause, loading, reload: () => refresh.value++ }
}
