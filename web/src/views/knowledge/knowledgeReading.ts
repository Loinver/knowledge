import type { KnowledgeHit } from '@/api/knowledge'

/** Highlight literal query terms only. Vue renders these as text, never HTML. */
export function querySegments(text: string, query: string, mode: string) {
  const terms = mode === 'SEMANTIC' ? [] : [...new Set(query.trim().split(/\s+/u).filter(Boolean))]
  if (!terms.length) return [{ text, matched: false }]
  const pattern = terms
    .sort((a, b) => b.length - a.length)
    .map((term) => term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('|')
  const matches = text.matchAll(new RegExp(pattern, 'giu'))
  const parts: { text: string; matched: boolean }[] = []
  let offset = 0
  for (const match of matches) {
    if (match.index > offset) parts.push({ text: text.slice(offset, match.index), matched: false })
    parts.push({ text: match[0], matched: true })
    offset = match.index + match[0].length
  }
  if (offset < text.length) parts.push({ text: text.slice(offset), matched: false })
  return parts
}

export function groupHits<T extends { document_id: string; document_name: string }>(hits: T[]) {
  const groups = new Map<string, { id: string; name: string; hits: T[] }>()
  for (const hit of hits) {
    const group = groups.get(hit.document_id) ?? {
      id: hit.document_id,
      name: hit.document_name,
      hits: [],
    }
    group.hits.push(hit)
    groups.set(group.id, group)
  }
  return [...groups.values()]
}

export function citationText(
  quote: string,
  hit: KnowledgeHit,
  location: string,
  generation: string,
  url: string,
  state = '',
) {
  return `${quote}\n\n${[hit.document_name, location, generation, state].filter(Boolean).join(' · ')}\n${hit.index_id} / ${hit.chunk_id}\n${url}`
}
