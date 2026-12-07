import assert from 'node:assert/strict'
import { test } from 'node:test'

import { contents, deferred, find, input, mountDrawer, settle } from './c4-drawer-harness.mjs'

const messages = {
  'kb.selectForSearch': 'Choose a base for search',
  'kb.readLatestKeepDraft': 'Read latest and keep draft',
  'kb.reviewLatest': 'Review latest r{revision}',
  'kb.confirmLatest': 'Confirm reviewed version',
  'kb.reviewReference': 'Review evidence and document r{revision}',
  'kb.searchRetainedLoading': 'Waiting; showing last successful results',
  'kb.searchCancelledRetained': 'Cancelled; last successful results were not updated',
  'kb.searchFailedRetained': 'Failed; last successful results were not updated',
}
const base = (extra = {}) => ({
  id: 1,
  name: 'Example base',
  description: 'Original description',
  revision: 1,
  archived: false,
  document_count: 1,
  searchable_count: 1,
  index_revision: 1,
  processing_count: 0,
  failed_count: 0,
  partial_count: 0,
  updated_at: '2026-12-03T00:00:00Z',
  ...extra,
})
const doc = (extra = {}) => ({
  id: 'd1',
  revision: 1,
  active_generation: 1,
  archived: false,
  ...extra,
})
const evidence = (extra = {}) => ({
  hit: {
    kb_id: 1,
    kb_name: 'Example base',
    document_id: 'd1',
    document_name: 'Example.txt',
    chunk_id: 'c1',
    index_id: 'index-1',
    text: 'text',
    generation: 1,
    section: 'Example',
    graph_links: [],
    location: { start_offset: 0, end_offset: 4, start_line: 1, end_line: 1 },
  },
  normalized_text: 'text evidence',
  parser_version: 'p1',
  chunker_version: 'c1',
  archived: false,
  historical: false,
  ...extra,
})
const graph = {
  revisions: async () => [{ id: 7 }],
  entities: async () => ({ items: [{ iri: 'urn:example:entity', row_key: 'example' }], total: 1 }),
  detail: async () => ({
    entity: { iri: 'urn:example:entity' },
    out_edges: [{ id: 9, predicate: 'urn:p', object_: 'urn:o' }],
  }),
}
async function click(ctx, text) {
  const button = find(ctx.tree, (node) => node.type === 'button' && contents(node) === text)[0]
  assert.ok(button, `rendered action: ${text}`)
  assert.ok(!button.props.disabled, `enabled action: ${text}`)
  button.props.onClick()
  await settle()
}
async function openReference(ctx) {
  await click(ctx, 'Add manual reference')
  const form = ctx.vm.linkForm
  form.graph = 7
  await settle()
  form.entity = 'urn:example:entity'
  await settle()
  form.fact = 9
  const search = find(ctx.tree, (node) => node.type === 'input' && node.props.type === 'search')[0]
  await input(search, 'unsent target query')
  assert.equal(form.canSave, true)
  return form
}

test('base revision conflict retains draft, reads latest content and requires review before writing', async (t) => {
  const writes = []
  const ctx = await mountDrawer(
    t,
    'BaseEditor.vue',
    {
      knowledge: {
        get: async () =>
          base({ revision: 2, name: 'Another editor name', description: 'Their description' }),
        update: async (id, payload, revision) => {
          writes.push({ id, payload, revision })
          if (writes.length === 1) throw { code: 'KG.REVISION_CONFLICT' }
          return base({ ...payload, revision: 3 })
        },
      },
    },
    '',
    { props: { show: true, base: base() }, messages },
  )
  await input(find(ctx.tree, (node) => node.type === 'input')[0], 'My draft')
  await ctx.vm.save()
  await settle()
  assert.equal(ctx.vm.conflict, true)
  assert.equal(writes[0].revision, 1)
  await ctx.vm.save()
  assert.equal(writes.length, 1)
  await click(ctx, messages['kb.readLatestKeepDraft'])
  assert.equal(ctx.vm.form.name, 'My draft')
  assert.equal(ctx.vm.target.revision, 1)
  assert.ok(contents(ctx.tree).includes('Another editor name'))
  assert.ok(contents(ctx.tree).includes('Their description'))
  await ctx.vm.save()
  assert.equal(writes.length, 1, 'reading latest must not rebase or write automatically')
  await click(ctx, messages['kb.confirmLatest'])
  assert.equal(ctx.vm.target.revision, 2)
  await ctx.vm.save()
  await settle()
  assert.equal(writes.length, 2)
  assert.deepEqual(writes[1], {
    id: 1,
    revision: 2,
    payload: {
      name: 'My draft',
      description: 'Original description',
    },
  })
})

test('pending base save registers global busy and forbids discard without asking until completion', async (t) => {
  const write = deferred()
  const ctx = await mountDrawer(
    t,
    'BaseEditor.vue',
    {
      knowledge: { update: () => write.promise },
    },
    '',
    { props: { show: true, base: base() }, messages },
  )
  await input(find(ctx.tree, (node) => node.type === 'input')[0], 'My pending draft')
  const saving = ctx.vm.save()
  await settle()
  let confirmations = 0
  const confirm = () => {
    confirmations++
    return true
  }
  assert.equal(ctx.vm.target.id, 1)
  assert.equal(ctx.drafts.hasBusyDrafts(), true)
  assert.equal(ctx.drafts.confirmDraftDiscard(confirm), false)
  assert.equal(confirmations, 0)
  assert.equal(ctx.vm.form.name, 'My pending draft')
  write.resolve(base({ name: 'My pending draft', revision: 2 }))
  await saving
  await settle()
  assert.equal(ctx.drafts.hasBusyDrafts(), false)
  assert.equal(ctx.drafts.confirmDraftDiscard(confirm), true)
})

test('pending reference save registers global busy and forbids discard without asking until completion', async (t) => {
  const write = deferred()
  const ctx = await mountDrawer(
    t,
    'EvidenceDrawer.vue',
    {
      graph,
      knowledge: {
        evidence: async () => evidence(),
        document: async () => doc(),
        link: () => write.promise,
      },
    },
    '?evidence=c1',
    { messages },
  )
  const form = await openReference(ctx)
  const saving = form.save()
  await settle()
  let confirmations = 0
  const confirm = () => {
    confirmations++
    return true
  }
  assert.equal(ctx.drafts.hasBusyDrafts(), true)
  assert.equal(ctx.drafts.confirmDraftDiscard(confirm), false)
  assert.equal(confirmations, 0)
  assert.equal(form.query, 'unsent target query')
  write.resolve({})
  await saving
  await settle()
  assert.equal(ctx.drafts.hasBusyDrafts(), false)
  assert.equal(ctx.drafts.confirmDraftDiscard(confirm), true)
})

test('archived latest base stays closed to writes and refresh failure never changes its revision', async (t) => {
  let reads = 0,
    writes = 0
  const ctx = await mountDrawer(
    t,
    'BaseEditor.vue',
    {
      knowledge: {
        get: async () => {
          if (++reads === 1) throw { code: 'KG.INTERNAL_ERROR' }
          return base({ revision: 2, archived: true })
        },
        update: async () => {
          writes++
          throw { code: 'KG.REVISION_CONFLICT' }
        },
      },
    },
    '',
    { props: { show: true, base: base() }, messages },
  )
  ctx.vm.form.name = 'Keep this'
  await ctx.vm.save()
  await ctx.vm.refreshLatest()
  assert.equal(ctx.vm.latest, null)
  assert.equal(ctx.vm.target.revision, 1)
  await ctx.vm.refreshLatest()
  await settle()
  ctx.vm.confirmLatest()
  await ctx.vm.save()
  assert.equal(writes, 1)
  assert.equal(ctx.vm.form.name, 'Keep this')
  assert.equal(ctx.vm.target.revision, 1)
  const confirm = find(
    ctx.tree,
    (node) => node.type === 'button' && contents(node) === messages['kb.confirmLatest'],
  )[0]
  assert.equal(confirm.props.disabled, true)
})

test('closing an editor cancels latest read and late completion cannot change another base', async (t) => {
  const pending = deferred()
  let signal,
    writes = 0
  const ctx = await mountDrawer(
    t,
    'BaseEditor.vue',
    {
      knowledge: {
        get: (_id, current) => {
          signal = current
          return pending.promise
        },
        update: async () => {
          writes++
          throw { code: 'KG.REVISION_CONFLICT' }
        },
      },
    },
    '',
    { props: { show: true, base: base() }, messages },
  )
  await ctx.vm.save()
  const reading = ctx.vm.refreshLatest()
  ctx.props.show = false
  await settle()
  assert.equal(signal.aborted, true)
  ctx.props.base = base({ id: 2, revision: 4 })
  ctx.props.show = true
  await settle()
  pending.resolve(base({ revision: 2 }))
  await reading
  assert.equal(ctx.vm.target.id, 2)
  assert.equal(ctx.vm.target.revision, 4)
  assert.equal(ctx.vm.latest, null)
  assert.equal(writes, 1)
})

for (const historical of [false, true]) {
  test(`reference recovery reads evidence and document together and ${historical ? 'locks history' : 'requires review'}`, async (t) => {
    let refreshed = false,
      evidenceReads = 0,
      documentReads = 0
    const writes = []
    const ctx = await mountDrawer(
      t,
      'EvidenceDrawer.vue',
      {
        graph,
        knowledge: {
          evidence: async () => {
            evidenceReads++
            return evidence({ historical: refreshed && historical })
          },
          document: async () => {
            documentReads++
            return doc({
              revision: refreshed ? 2 : 1,
              active_generation: refreshed && historical ? 2 : 1,
            })
          },
          link: async (kb, chunk, payload, revision) => {
            writes.push({ kb, chunk, payload, revision })
            if (writes.length === 1)
              throw historical
                ? { code: 'KG.INVALID_REQUEST', params: { reason: 'knowledge_evidence_readonly' } }
                : { code: 'KG.REVISION_CONFLICT' }
            return {}
          },
        },
      },
      '?evidence=c1',
      { messages },
    )
    const form = await openReference(ctx)
    await form.save()
    assert.equal(form.recoveryRequired, true)
    await form.save()
    assert.equal(writes.length, 1)
    refreshed = true
    const readsBefore = { evidence: evidenceReads, documents: documentReads }
    await click(ctx, 'Refresh')
    assert.ok(evidenceReads > readsBefore.evidence)
    assert.ok(documentReads > readsBefore.documents)
    assert.equal(form.latestContext.document.revision, 2)
    assert.equal(form.latestContext.evidence.historical, historical)
    assert.equal(ctx.vm.linkForm, form)
    assert.equal(form.graph, 7)
    assert.equal(form.entity, 'urn:example:entity')
    assert.equal(form.fact, 9)
    assert.equal(form.query, 'unsent target query')
    assert.equal(form.canSave, false)
    if (historical) {
      form.confirmContext()
      await form.save()
      assert.equal(writes.length, 1)
      assert.ok(contents(ctx.tree).includes('historical'))
      assert.ok(
        find(ctx.tree, (node) => node.type === 'select').every((node) => node.props.disabled),
      )
      const back = find(
        ctx.tree,
        (node) => node.type === 'a' && contents(node) === 'Back to knowledge search',
      )[0]
      assert.ok(back)
      assert.ok(!back.props.href.includes('evidence='))
    } else {
      await form.save()
      assert.equal(writes.length, 1)
      await click(ctx, messages['kb.confirmLatest'])
      assert.equal(form.canSave, true)
      await form.save()
      assert.equal(writes[1].revision, 2)
      assert.equal(writes[1].chunk, 'c1')
      assert.deepEqual(writes[1].payload, writes[0].payload)
    }
  })
}

test('partial context refresh failure keeps reference disabled until a complete refresh is reviewed', async (t) => {
  let fail = false,
    writes = 0
  const ctx = await mountDrawer(
    t,
    'EvidenceDrawer.vue',
    {
      graph,
      knowledge: {
        evidence: async () => {
          if (fail) throw { code: 'KG.INTERNAL_ERROR' }
          return evidence()
        },
        document: async () => doc({ revision: 2 }),
        link: async () => {
          writes++
          throw { code: 'KG.REVISION_CONFLICT' }
        },
      },
    },
    '?evidence=c1',
    { messages },
  )
  const form = await openReference(ctx)
  await form.save()
  fail = true
  await form.refreshContext()
  assert.equal(form.latestContext, null)
  assert.notEqual(form.refreshError, '')
  form.confirmContext()
  await form.save()
  assert.equal(writes, 1)
  fail = false
  await form.refreshContext()
  form.confirmContext()
  assert.equal(form.canSave, true)
})

test('token fixture rejects only its specified credential without moving the session identity', async (t) => {
  const ctx = await mountDrawer(t, 'EvidenceDrawer.vue', {
    knowledge: {
      evidence: async () => evidence(),
    },
  })
  const previous = ctx.tokenGeneration
  ctx.rotateSession()
  const current = ctx.tokenGeneration
  ctx.invalidateCredential(previous, 'fixture')
  assert.equal(
    ctx.hasSession(),
    true,
    'a refused old-session token must not revoke the current one',
  )
  ctx.invalidateCredential(current, 'other-token')
  assert.equal(
    ctx.hasSession(),
    true,
    'a different refused credential must not revoke the active token',
  )
  ctx.invalidateCredential(current, null)
  assert.equal(ctx.hasSession(), true)
  ctx.invalidateCredential(current, 'fixture')
  assert.equal(ctx.hasSession(), false)
  assert.equal(
    ctx.tokenGeneration,
    current,
    'credential refusal must not move the identity pointer',
  )
})

test('revoked recovery aborts both reads and late replies retain the original draft without rebasing', async (t) => {
  const evidenceRead = deferred()
  const documentRead = deferred()
  const signals = []
  let readingLatest = false,
    writes = 0
  const ctx = await mountDrawer(
    t,
    'EvidenceDrawer.vue',
    {
      graph,
      knowledge: {
        evidence: (_kb, _chunk, signal) => {
          if (!readingLatest) return Promise.resolve(evidence())
          signals.push(signal)
          return evidenceRead.promise
        },
        document: (_kb, _doc, signal) => {
          if (!readingLatest) return Promise.resolve(doc())
          signals.push(signal)
          return documentRead.promise
        },
        link: async () => {
          writes++
          throw { code: 'KG.REVISION_CONFLICT' }
        },
      },
    },
    '?evidence=c1',
    { messages },
  )
  const form = await openReference(ctx)
  await form.save()
  readingLatest = true
  const refreshing = form.refreshContext()
  ctx.user.role = 'VIEWER'
  assert.equal(signals.length, 2)
  assert.ok(signals.every((signal) => signal.aborted))
  evidenceRead.resolve(evidence({ historical: true }))
  documentRead.resolve(doc({ revision: 2, active_generation: 2 }))
  await refreshing
  await settle()
  assert.equal(ctx.vm.linkForm, form)
  assert.equal(form.latestContext, null)
  assert.equal(form.query, 'unsent target query')
  assert.equal(form.graph, 7)
  assert.equal(form.entity, 'urn:example:entity')
  assert.equal(form.fact, 9)
  assert.equal(form.canSave, false)
  ctx.user.role = 'EDITOR'
  await form.save()
  assert.equal(writes, 1)
})

const result = (query, version = 'accepted') => ({
  query,
  items: [],
  total_matches: 0,
  ranking_version: version,
  coverage: { total_documents: 1, searchable_documents: 1 },
})
for (const kind of ['search', 'answer']) {
  test(`${kind} same-query cancellation visibly retains results, isolates new queries and clears marker on success`, async (t) => {
    const requests = []
    const read = (_id, payload, signal) => {
      const item = { ...deferred(), query: payload.q, signal }
      requests.push(item)
      return item.promise
    }
    const ctx = await mountDrawer(
      t,
      '../KnowledgeSearchPage.vue',
      {
        knowledge: {
          get: async () => base(),
          capabilities: async () => ({ chat_configured: true, embedding_configured: true }),
          documents: async () => ({ items: [], total: 0 }),
          search: read,
          answer: read,
        },
      },
      '',
      { start: `/knowledge-bases/1/search?q=accepted&kind=${kind}`, messages },
    )
    const resolve = (index, query, version) =>
      requests[index].resolve(
        kind === 'search'
          ? result(query, version)
          : { retrieval: result(query, version), citations: [], status: 'INSUFFICIENT_EVIDENCE' },
      )
    resolve(0, 'accepted', 'first-batch')
    await settle()
    const accepted = ctx.vm.current
    ctx.vm.reload()
    await settle()
    assert.ok(contents(ctx.tree).includes(messages['kb.searchRetainedLoading']))
    await click(ctx, 'Cancel search')
    assert.equal(requests[1].signal.aborted, true)
    assert.equal(ctx.vm.current, accepted)
    assert.ok(contents(ctx.tree).includes(messages['kb.searchCancelledRetained']))
    resolve(1, 'late', 'late-batch')
    await settle()
    assert.equal(ctx.vm.current, accepted)
    ctx.vm.reload()
    await settle()
    resolve(2, 'accepted', 'updated-batch')
    await settle()
    assert.equal(ctx.vm.current.retrieval.ranking_version, 'updated-batch')
    assert.equal(ctx.vm.retainedStatus, '')
    assert.ok(!contents(ctx.tree).includes(messages['kb.searchCancelledRetained']))
    ctx.vm.reload()
    await settle()
    requests[3].reject({ code: 'KG.INTERNAL_ERROR' })
    await settle()
    assert.ok(contents(ctx.tree).includes(messages['kb.searchFailedRetained']))
    await ctx.router.push(`/knowledge-bases/1/search?q=new&kind=${kind}`)
    await settle()
    await click(ctx, 'Cancel search')
    assert.equal(ctx.vm.current, null)
    assert.equal(ctx.vm.retainedStatus, '')
    assert.ok(!contents(ctx.tree).includes('updated-batch'))
    resolve(4, 'new late', 'new-late-batch')
    await settle()
    assert.equal(ctx.vm.current, null)
  })
}

for (const view of ['cards', 'table']) {
  for (const intent of ['', '&intent=search']) {
    test(`${view} ${intent ? 'search chooser' : 'normal list'} routes selected base with isolated list context`, async (t) => {
      const start = `/knowledge-bases?q=Example&status=all&sort=name&page=2${intent}`
      const ctx = await mountDrawer(
        t,
        '../KnowledgeBaseListPage.vue',
        {
          knowledge: {
            page: async () => ({ items: [base()], total: 25 }),
          },
        },
        '',
        { start, role: 'VIEWER', messages },
      )
      ctx.vm.view = view
      await settle()
      assert.equal(contents(ctx.tree).includes(messages['kb.selectForSearch']), !!intent)
      const link = find(ctx.tree, (node) => node.type === 'a' && contents(node) === base().name)[0]
      assert.ok(link)
      const target = ctx.router.resolve(link.props.href)
      assert.equal(target.name, intent ? 'knowledge-base-search' : 'knowledge-base-detail')
      assert.equal(target.params.id, '1')
      assert.equal(target.query.baseReturn, start)
      assert.equal(
        target.query.q,
        undefined,
        'base list filters must not become document/search filters',
      )
      assert.equal(target.query.page, undefined)
      assert.equal(ctx.router.currentRoute.value.fullPath, start, 'no base is chosen automatically')
      const create = find(
        ctx.tree,
        (node) => node.type === 'button' && contents(node) === 'Create knowledge base',
      )[0]
      assert.equal(create.props.disabled, true)
    })
  }
}

test('detail return restores only a validated base list URL and falls back for external or nested targets', async (t) => {
  const source = '/knowledge-bases?q=Example&status=all&sort=name&page=2'
  const ctx = await mountDrawer(
    t,
    '../KnowledgeBaseDetailPage.vue',
    {
      knowledge: {
        get: async () => base(),
        documents: async () => ({ items: [], total: 0 }),
        capabilities: async () => ({ supported_formats: [], max_file_bytes: 1 }),
      },
    },
    `?baseReturn=${encodeURIComponent(source)}`,
    { role: 'VIEWER', messages },
  )
  assert.equal(ctx.vm.baseReturn, source)
  for (const invalid of [
    'https://example.org',
    '//example.org',
    '/knowledge-bases/2',
    '/knowledge-bases/../away',
  ]) {
    await ctx.router.push(`/knowledge-bases/1?baseReturn=${encodeURIComponent(invalid)}`)
    await settle()
    assert.deepEqual(ctx.vm.baseReturn, { name: 'knowledge-bases' })
  }
  await ctx.router.push('/knowledge-bases/1')
  await settle()
  assert.deepEqual(ctx.vm.baseReturn, { name: 'knowledge-bases' })
})
