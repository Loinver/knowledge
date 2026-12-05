import { shallowReactive } from 'vue'

/** Only callbacks are registered; draft contents never leave their owning component. */
interface DraftEntry {
  owner?: string
  version?: () => unknown
  dirty: () => boolean
  busy: () => boolean
  confirm: () => boolean
  acknowledge: () => void
}

const entries = shallowReactive(new Set<DraftEntry>())
const approvedNavigations = new WeakMap<object, Set<string | undefined>>()

export function registerDraft(entry: DraftEntry): () => void {
  entries.add(entry)
  return () => entries.delete(entry)
}

export function hasDirtyDrafts(owner?: string): boolean {
  return [...entries].some(
    (entry) => (owner === undefined || entry.owner === owner) && entry.dirty(),
  )
}

export function hasBusyDrafts(owner?: string): boolean {
  return [...entries].some(
    (entry) => (owner === undefined || entry.owner === owner) && entry.busy(),
  )
}

/** Confirmation is not a save. Recheck the same drafts after asynchronous navigation. */
export function prepareDraftDisposal(owners: string[]): (() => boolean) | null {
  const owned = () => [...entries].filter((entry) => entry.owner && owners.includes(entry.owner))
  if (owned().some((entry) => entry.busy())) return null
  const dirty = owned().find((entry) => entry.dirty())
  if (dirty && !dirty.confirm()) return null
  const versions = new Map(owned().map((entry) => [entry, entry.version?.()]))
  return () =>
    owned().every(
      (entry) => !entry.busy() && versions.has(entry) && versions.get(entry) === entry.version?.(),
    )
}

/** One decision covers all currently registered editors, before identity can be cleared. */
export function confirmDraftDiscard(confirm?: () => boolean): boolean {
  if (hasBusyDrafts()) return false
  const dirty = [...entries].filter((entry) => entry.dirty())
  if (!dirty.length) return true
  if (!(confirm ?? dirty[0]!.confirm)() || hasBusyDrafts()) return false
  for (const entry of dirty) entry.acknowledge()
  return true
}

/** A cancelled navigation must leave every editor's original dirty baseline intact. */
export function confirmDraftNavigation(target: object, owner?: string): boolean {
  if (hasBusyDrafts(owner)) return false
  const approved = approvedNavigations.get(target) ?? new Set<string | undefined>()
  if (approved.has(undefined) || (owner !== undefined && approved.has(owner))) return true
  const dirty = [...entries].find(
    (entry) =>
      (owner === undefined || entry.owner === owner) && !approved.has(entry.owner) && entry.dirty(),
  )
  if (dirty && !dirty.confirm()) return false
  approved.add(owner)
  approvedNavigations.set(target, approved)
  return true
}
