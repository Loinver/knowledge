import type { LocationQueryRaw } from 'vue-router'

const identifier = /^[a-zA-Z0-9_-]{1,100}$/
const page = (value: unknown) => {
  const number = Number(value)
  return Number.isSafeInteger(number) && number > 0 ? number : 1
}
const pageSize = (value: unknown) =>
  [10, 20, 50, 100].includes(Number(value)) ? Number(value) : 20

/** A document-list snapshot, never a URL or a retrieval query. */
export function documentReturnContext(
  kb: number,
  query: Record<string, unknown>,
  size: number,
): string {
  return JSON.stringify({
    kb,
    q: typeof query.q === 'string' ? query.q.slice(0, 2000) : '',
    status: query.status === 'all' || query.status === 'archived' ? query.status : 'active',
    sort: query.sort === 'name' ? 'name' : '-updated_at',
    page: page(query.page),
    page_size: pageSize(size),
    doc: typeof query.doc === 'string' && identifier.test(query.doc) ? query.doc : undefined,
  })
}

export function restoreDocumentContext(value: unknown, kb: number): LocationQueryRaw {
  if (typeof value !== 'string' || value.length > 5000) return {}
  try {
    const context = JSON.parse(value)
    if (!context || Array.isArray(context) || context.kb !== kb) return {}
    if (
      typeof context.q !== 'string' ||
      context.q.length > 2000 ||
      !['active', 'archived', 'all'].includes(context.status) ||
      !['name', '-updated_at'].includes(context.sort) ||
      !Number.isSafeInteger(context.page) ||
      context.page < 1 ||
      ![10, 20, 50, 100].includes(context.page_size) ||
      (context.doc !== undefined &&
        (typeof context.doc !== 'string' || !identifier.test(context.doc)))
    )
      return {}
    return {
      q: context.q,
      status: context.status,
      sort: context.sort,
      page: context.page,
      page_size: context.page_size,
      ...(context.doc ? { doc: context.doc } : {}),
    }
  } catch {
    return {}
  }
}

export const searchTopK = (value: unknown) =>
  [5, 10, 20, 50].includes(Number(value)) ? Number(value) : 50

export function searchDocuments(value: unknown): string[] {
  const values = Array.isArray(value) ? value : [value]
  return [
    ...new Set(
      values.filter((item): item is string => typeof item === 'string' && identifier.test(item)),
    ),
  ]
    .slice(0, 100)
    .sort()
}

export function searchFormats(value: unknown): ('txt' | 'md' | 'csv')[] {
  const values = Array.isArray(value) ? value : [value]
  return [
    ...new Set(
      values.filter((item): item is 'txt' | 'md' | 'csv' =>
        ['txt', 'md', 'csv'].includes(String(item)),
      ),
    ),
  ].sort()
}
