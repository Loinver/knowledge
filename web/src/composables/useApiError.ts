import { useI18n } from 'vue-i18n'

import type { ApiError } from '@/api/client'

export type ApiErrorDetails = Pick<ApiError, 'code' | 'params'>

/** Keep the transport code and interpolation values; never display a backend message. */
export function apiErrorDetails(error: unknown): ApiErrorDetails {
  const body = typeof error === 'object' && error !== null ? (error as Partial<ApiError>) : null
  return {
    code: typeof body?.code === 'string' ? body.code : '',
    params:
      body?.params && typeof body.params === 'object' && !Array.isArray(body.params)
        ? body.params
        : {},
  }
}

/**
 * 把后端错误码翻译成界面文案。
 *
 * 项目硬规则：界面永远用 `code` 走 i18n，绝不把 `code` 或英文 `message`
 * 直接展示给用户。未见过的码要显示「未知错误 + code」，不能吞掉。
 */
export function useApiError() {
  const { t, te } = useI18n()

  function toMessage(err: unknown): string {
    const { code, params } = apiErrorDetails(err)
    if (!code) return t('errors.network')
    // Existing endpoints also use iri/run_id or omit an identifier altogether.
    if (code === 'KG.RESOURCE_NOT_FOUND' && params.id == null) {
      return t('common.resourceNotFound')
    }
    const key = `errors.${code}`
    if (te(key)) return t(key, params)
    return t('errors.unknown', { code })
  }

  return { toMessage }
}
