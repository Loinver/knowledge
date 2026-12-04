/** Only callbacks are registered; draft contents never leave their owning component. */
interface DraftEntry {
  dirty: () => boolean
  busy: () => boolean
  confirm: () => boolean
  acknowledge: () => void
}

const entries = new Set<DraftEntry>()
const approvedNavigations = new WeakSet<object>()

export function registerDraft(entry: DraftEntry): () => void {
  entries.add(entry)
  return () => entries.delete(entry)
}

export function hasDirtyDrafts(): boolean {
  return [...entries].some((entry) => entry.dirty())
}

export function hasBusyDrafts(): boolean {
  return [...entries].some((entry) => entry.busy())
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
export function confirmDraftNavigation(target: object): boolean {
  if (hasBusyDrafts()) return false
  if (approvedNavigations.has(target)) return true
  const dirty = [...entries].find((entry) => entry.dirty())
  if (dirty && !dirty.confirm()) return false
  approvedNavigations.add(target)
  return true
}
