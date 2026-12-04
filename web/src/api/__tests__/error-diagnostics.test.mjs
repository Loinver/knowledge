import assert from 'node:assert/strict'
import { test } from 'node:test'

import { correlationId, diagnosticText, errorDiagnostic } from '../errorDiagnostics.ts'

test('diagnostics recognize actual asset endpoints and never copy payload, params or URLs', () => {
  const id = '0123456789abcdef0123456789abcdef'
  for (const [url, type] of [
    ['/relations/12/rename', 'RELATION_TYPE'],
    ['/namespaces/12', 'NAMESPACE'],
    ['/governance/templates/12', 'ASSEMBLY_TEMPLATE'],
    ['/governance/rules/12', 'RULE'],
    ['/governance/clauses/12', 'STANDARD_CLAUSE'],
    ['/governance/enum-dictionaries/12', 'ENUM_DICTIONARY'],
    ['/extraction/graph/12/switch', 'GRAPH_REVISION'],
  ]) {
    const diagnostic = errorDiagnostic(
      id,
      'KG.REVISION_CONFLICT',
      'patch',
      `${url}?password=secret`,
    )
    assert.equal(diagnostic.objectType, type)
    assert.equal(diagnostic.objectId, '12')
    assert.doesNotMatch(
      diagnosticText({ ...diagnostic, params: { password: 'secret' }, message: 'private', url }),
      /secret|password|private|url|params|message/,
    )
  }
  assert.equal(errorDiagnostic(id, 'KG.INVALID_NAME', 'post', '/namespaces').objectId, undefined)
  assert.equal(correlationId(id), id)
  assert.equal(correlationId('invented'), undefined)
  assert.equal(correlationId(`${id}\nsecret`), undefined)
})
