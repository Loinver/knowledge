import { menuTrail } from './menuConfig.ts'
import { routeIdentity } from './routeIdentity.ts'

/** No asset names are indexed. Parameterized details resolve to their safe list entry. */
export function searchIndex(isAdmin: boolean, translate: (key: string) => string, query = '') {
  const text = query.trim().toLocaleLowerCase()
  const groups = new Map<
    string,
    {
      key: string
      routeName: string
      query?: { intent: string }
      label: string
      description: string
      terms: string
    }
  >()
  for (const [name, identity] of Object.entries(routeIdentity).filter(
    ([name, identity]) =>
      (!identity.adminOnly || isAdmin) &&
      ![
        'login',
        'register',
        'forgot-password',
        'reset-password',
        'forbidden',
        'not-found',
      ].includes(name),
  )) {
    const search = name === 'knowledge-base-search'
    const destination = identity.object ? identity.owner : name
    const key = search ? name : destination
    const terms = [
      name,
      identity.title,
      translate(identity.title),
      ...(identity.aliases ?? []).map(translate),
    ].join(' ')
    const existing = groups.get(key)
    if (existing) {
      existing.terms += ` ${terms}`
      continue
    }
    groups.set(key, {
      key,
      routeName: destination,
      ...(search ? { query: { intent: 'search' } } : {}),
      label: translate(
        search
          ? 'navigation.knowledgeSearchSelect'
          : (routeIdentity[destination]?.title ?? identity.title),
      ),
      description:
        menuTrail(identity.owner)
          .map((node) => translate(node.labelKey))
          .join(' / ') || translate(identity.title),
      terms,
    })
  }
  return [...groups.values()].filter(
    (entry) => !text || `${entry.label} ${entry.terms}`.toLocaleLowerCase().includes(text),
  )
}
