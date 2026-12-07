import type { KnowledgeChunk, KnowledgeContent, KnowledgeDocument } from '@/api/knowledge'

export type IndexIdentity = Pick<
  NonNullable<KnowledgeDocument['active_index']>,
  'id' | 'generation'
>
export type SourceRange = { start_offset: number; end_offset: number }

export function sameIndex(a: IndexIdentity | null, b: IndexIdentity | null) {
  return a?.id === b?.id && a?.generation === b?.generation
}

export function ownsContent(
  value: Pick<KnowledgeContent, 'document_id' | 'index_id' | 'generation'>,
  documentId: string,
  index: IndexIdentity,
) {
  return (
    value.document_id === documentId &&
    value.index_id === index.id &&
    value.generation === index.generation
  )
}

export const SOURCE_PAGE_SIZE = 200

export function sourceLineNumber(text: string, codepointOffset: number) {
  let line = 1
  let offset = 0
  for (const point of text) {
    if (offset++ >= codepointOffset) break
    if (point === '\n') line++
  }
  return line
}

export function sourceLineCount(text: string) {
  let lines = 1
  let next = text.indexOf('\n')
  while (next >= 0) {
    lines++
    next = text.indexOf('\n', next + 1)
  }
  return lines
}

export function sourceLines(text: string, firstLine = 1, count = SOURCE_PAGE_SIZE) {
  // Never normalize again: all offsets belong to the backend's normalized text.
  // Only materialize a bounded window, even for a valid file with millions of empty lines.
  const lines: { number: number; start: number; end: number; text: string }[] = []
  let offset = 0
  let start = 0
  for (let number = 1; number < firstLine + count; number++) {
    const newline = text.indexOf('\n', start)
    const end = newline < 0 ? text.length : newline + 1
    const line = text.slice(start, end)
    const stop = offset + Array.from(line).length
    if (number >= firstLine) lines.push({ number, start: offset, end: stop, text: line })
    offset = stop
    start = end
    if (newline < 0) break
  }
  return lines
}

export function orderedChunks(items: KnowledgeChunk[]) {
  return [...items].sort(
    (a, b) =>
      a.location.start_offset - b.location.start_offset ||
      a.ordinal - b.ordinal ||
      a.id.localeCompare(b.id),
  )
}

export function chunkAtOffset(items: KnowledgeChunk[], offset: number, nearest = true) {
  const contained = items.find(
    (chunk) => chunk.location.start_offset <= offset && offset < chunk.location.end_offset,
  )
  if (contained || !nearest) return contained
  // The server has already chosen the nearest source page. Resolve only within that page.
  return [...items].sort((a, b) => {
    const distance = (chunk: KnowledgeChunk) =>
      Math.max(chunk.location.start_offset - offset, offset - chunk.location.end_offset, 0)
    return distance(a) - distance(b) || a.ordinal - b.ordinal
  })[0]
}

export function warningRange(warning: unknown): SourceRange | null {
  if (!warning || typeof warning !== 'object') return null
  const location = (warning as { location?: unknown }).location
  if (!location || typeof location !== 'object') return null
  const { start_offset: start, end_offset: end } = location as Partial<SourceRange>
  return Number.isSafeInteger(start) && Number.isSafeInteger(end) && start! >= 0 && end! >= start!
    ? { start_offset: start!, end_offset: end! }
    : null
}
