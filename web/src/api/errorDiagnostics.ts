/** Safe transport metadata only. Never include response messages, params, query or request bodies. */
export interface ErrorDiagnostic {
  correlationId: string
  code: string
  timestamp: string
  method: string
  objectType?: string
  objectId?: string
}

export function correlationId(value: unknown): string | undefined {
  // The asset-audit contract currently returns uuid4().hex; accept UUID formatting as well.
  return typeof value === 'string' &&
    /^(?:[a-f0-9]{32}|[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})$/i.test(value)
    ? value
    : undefined
}

const assetPaths: Record<string, string> = {
  '/namespaces': 'NAMESPACE',
  '/entity-types': 'ENTITY_TYPE',
  '/relations': 'RELATION_TYPE',
  '/domains': 'BUSINESS_DOMAIN',
  '/ontologies': 'ONTOLOGY',
  '/mappings': 'MAPPING',
  '/datasources': 'DATASOURCE',
  '/governance/rules': 'RULE',
  '/governance/templates': 'ASSEMBLY_TEMPLATE',
  '/governance/enum-dictionaries': 'ENUM_DICTIONARY',
  '/governance/clauses': 'STANDARD_CLAUSE',
  '/extraction/graph': 'GRAPH_REVISION',
}

export function errorDiagnostic(
  id: string,
  code: unknown,
  method?: string,
  url = '',
): ErrorDiagnostic {
  const path = (url.split('?')[0] ?? '').replace(/^\/api\/v1\//, '/')
  const asset = Object.entries(assetPaths).find(
    ([base]) => path === base || path.startsWith(`${base}/`),
  )
  const objectType = asset?.[1]
  const objectId = asset
    ? /^\/([1-9]\d{0,18})(?:\/|$)/.exec(path.slice(asset[0].length))?.[1]
    : undefined
  return {
    correlationId: id,
    code: typeof code === 'string' && /^[A-Z][A-Z0-9_.]{0,99}$/.test(code) ? code : '',
    timestamp: new Date().toISOString(),
    method: ['get', 'post', 'put', 'patch', 'delete'].includes(method ?? '')
      ? method!.toUpperCase()
      : '',
    ...(objectType ? { objectType, ...(objectId ? { objectId } : {}) } : {}),
  }
}

export function diagnosticText(diagnostic: ErrorDiagnostic): string {
  // Explicit allowlist also protects callers passing a richer error object.
  return JSON.stringify(
    {
      correlationId: diagnostic.correlationId,
      code: diagnostic.code,
      timestamp: diagnostic.timestamp,
      method: diagnostic.method,
      ...(diagnostic.objectType ? { objectType: diagnostic.objectType } : {}),
      ...(diagnostic.objectId ? { objectId: diagnostic.objectId } : {}),
    },
    null,
    2,
  )
}
