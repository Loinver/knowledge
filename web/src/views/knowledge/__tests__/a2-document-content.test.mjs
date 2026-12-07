import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'

import { transform } from 'esbuild'

import { contents, deferred, find, mountDrawer, settle } from './c4-drawer-harness.mjs'

const helperSource = await readFile(
  new URL('../components/document-content.ts', import.meta.url),
  'utf8',
)
const helperCode = await transform(helperSource, { loader: 'ts', format: 'esm' })
const helpers = await import(
  `data:text/javascript;base64,${Buffer.from(helperCode.code).toString('base64')}`
)
const messages = {
  content: {
    tab: { content: 'Content and chunks', tasks: 'Task history', info: 'Basic information' },
    noActive: 'No active index',
    newIndex: 'New active generation {n}',
    unavailableIndex: 'Active index unavailable',
    switch: 'Switch to new index',
    switched: 'Switched to generation {n}',
    conflict: 'Pinned index changed',
    reload: 'Refresh index status',
    readonly: 'Read-only normalized source',
    sourceTitle: 'Normalized source',
    warningLocation: 'Locate warning',
    lineLocation: 'Locate line {n}',
    chunksTitle: 'Chunks ({n})',
    noChunks: 'No chunks',
    chunkOrdinal: 'Chunk {n}',
    chunkNavigation: 'Chunk navigation',
    previousChunk: 'Previous chunk',
    nextChunk: 'Next chunk',
    pageNavigation: 'Chunk pagination',
    previousPage: 'Previous page',
    nextPage: 'Next page',
    page: 'Page {page} of {pages}',
    sourcePagination: 'Source pagination',
    sourcePreviousPage: 'Previous source page',
    sourceNextPage: 'Next source page',
    name: 'File name',
    mediaType: 'File type',
    size: 'Size',
    bytes: '{n} bytes',
    updated: 'Updated',
  },
}
const index = (generation = 1) => ({
  id: `index-${generation}`,
  generation,
  parser_version: 'p1',
  chunker_version: 'c1',
  parse_status: 'SUCCESS',
  warnings: [],
  chunk_count: 4,
})
const document = (id = 'd1', active = index(), extra = {}) => ({
  id,
  kb_id: 1,
  name: `${id}.md`,
  revision: 3,
  archived: false,
  latest_task: null,
  active_index: active,
  active_generation: active?.generation ?? null,
  semantic_status: 'NOT_RUN',
  media_type: 'text/markdown',
  size_bytes: 64,
  updated_at: '2026-12-05T00:00:00Z',
  ...extra,
})
const identity = (doc = 'd1', generation = 1) => ({
  document_id: doc,
  index_id: `index-${generation}`,
  generation,
})
const normalized = '# 😀 Heading\ne\u0301x 👩‍👩‍👧‍👦\n"a,b\nquoted"'.normalize('NFC')
const lines = helpers.sourceLines(normalized)
const chunksFor = (doc = 'd1', generation = 1) =>
  lines.map((line, n) => ({
    ...identity(doc, generation),
    id: `${doc}-${generation}-chunk-${n + 1}`,
    ordinal: n + 1,
    text: line.text,
    section: '# 😀 Heading',
    location: {
      start_offset: line.start,
      end_offset: line.end,
      start_line: n + 1,
      end_line: n + 1,
      row_number: n > 1 ? 1 : null,
    },
  }))
const source = (doc = 'd1', generation = 1, extra = {}) => ({
  ...identity(doc, generation),
  normalized_text: normalized,
  warnings: [],
  ...extra,
})
const page = (items = chunksFor(), number = 1, size = 20, total = items.length) => ({
  ...identity(items[0]?.document_id ?? 'd1', items[0]?.generation ?? 1),
  items,
  page: number,
  page_size: size,
  total,
})
const options = { messages }
async function mount(t, api = {}, extra = {}) {
  return mountDrawer(
    t,
    'DocumentDrawer.vue',
    {
      knowledge: {
        document: async (_kb, id) => document(id),
        tasks: async () => ({ items: [], total: 0 }),
        content: async (_kb, id, _index, generation) => source(id, generation),
        chunks: async (_kb, id, _index, generation) => page(chunksFor(id, generation)),
        ...api,
      },
    },
    '?doc=d1',
    { ...options, ...extra },
  )
}
const buttons = (ctx) => find(ctx.tree, (node) => node.type === 'button')
function button(ctx, text) {
  const result = buttons(ctx).find((node) => contents(node) === text)
  assert.ok(result, `rendered button: ${text}`)
  return result
}
async function click(ctx, text) {
  button(ctx, text).props.onClick()
  await settle()
}
const chunkButton = (ctx, id) => buttons(ctx).find((node) => node.props['data-chunk'] === id)
const highlights = (ctx) =>
  find(ctx.tree, (node) => node.type === 'mark')
    .map(contents)
    .join('')

for (const transition of ['role', 'responsive shell']) {
  test(`${transition} preserves the pinned index, selection and reading position until explicit switch`, async (t) => {
    let generation = 1
    const reads = []
    const ctx = await mount(
      t,
      {
        document: async () => document('d1', index(generation)),
        content: async (_kb, doc, _id, current) => {
          reads.push(current)
          return source(doc, current)
        },
      },
      { props: { inline: true } },
    )
    chunkButton(ctx, 'd1-1-chunk-2').props.onClick()
    await settle()
    const originalSource = find(ctx.tree, (n) => n.props['data-testid'] === 'kb-document-source')[0]
    originalSource.scrollTop = 55
    originalSource.props.onScroll({ target: originalSource })
    generation = 2
    ctx.vm.reload()
    await settle()
    assert.ok(contents(ctx.tree).includes('Switch to new index'))
    if (transition === 'role') ctx.user.role = 'VIEWER'
    else ctx.props.inline = false
    await settle()
    assert.deepEqual(reads, [1])
    assert.equal(chunkButton(ctx, 'd1-1-chunk-2').props['aria-pressed'], true)
    assert.equal(chunkButton(ctx, 'd1-2-chunk-2'), undefined)
    assert.equal(highlights(ctx), lines[1].text)
    assert.ok(contents(ctx.tree).includes('Switch to new index'))
    if (transition === 'responsive shell') {
      assert.equal(
        find(ctx.tree, (n) => n.props['data-testid'] === 'kb-document-source')[0].scrollTop,
        55,
      )
      ctx.props.inline = true
      await settle()
      assert.deepEqual(reads, [1])
      assert.equal(chunkButton(ctx, 'd1-1-chunk-2').props['aria-pressed'], true)
    }
    await click(ctx, 'Switch to new index')
    assert.deepEqual(reads, [1, 2])
    assert.ok(chunkButton(ctx, 'd1-2-chunk-2'))
  })
}

test('source offsets preserve emoji, combining marks, NFC Markdown and quoted multiline CSV', () => {
  for (const text of ['😀\ne\u0301\nx', normalized, 'a,"😀\ne\u0301"\nlast']) {
    const lines = helpers.sourceLines(text)
    assert.equal(lines.map((line) => line.text).join(''), text)
    for (const line of lines)
      assert.equal(Array.from(text).slice(line.start, line.end).join(''), line.text)
  }
  assert.deepEqual(helpers.warningRange({ location: { start_offset: 3, end_offset: 8 } }), {
    start_offset: 3,
    end_offset: 8,
  })
  assert.equal(helpers.warningRange({ location: { start_offset: -1, end_offset: 8 } }), null)
  assert.equal(helpers.warningRange({ location: { start_offset: 3, end_offset: 2 } }), null)
  assert.equal(helpers.warningRange({ location: { start_offset: '3', end_offset: 8 } }), null)
  assert.equal(helpers.ownsContent(identity('other'), 'd1', index()), false)
  assert.equal(helpers.ownsContent(identity('d1', 2), 'd1', index()), false)
  const reversed = chunksFor().reverse()
  assert.deepEqual(
    helpers.orderedChunks(reversed).map((chunk) => chunk.ordinal),
    [1, 2, 3, 4],
  )
  assert.equal(reversed[0].ordinal, 4, 'sorting never mutates the response')
  const chunks = chunksFor()
  assert.equal(helpers.chunkAtOffset(chunks, lines[1].start).id, chunks[1].id)
  assert.equal(helpers.chunkAtOffset(chunks, lines.at(-1).end + 2).id, chunks.at(-1).id)
  assert.equal(helpers.chunkAtOffset(chunks, lines.at(-1).end + 2, false), undefined)
})

test('no active index makes no content request; tabs support arrows, Home/End and paired panel semantics', async (t) => {
  let reads = 0
  const ctx = await mount(t, {
    document: async () => document('d1', null),
    content: async () => {
      reads++
      return source()
    },
  })
  assert.equal(reads, 0)
  assert.ok(contents(ctx.tree).includes('No active index'))
  const tabs = find(ctx.tree, (node) => node.props.role === 'tab')
  assert.equal(tabs.length, 3)
  assert.equal(tabs[0].props['aria-selected'], true)
  const list = find(ctx.tree, (node) => node.props.role === 'tablist')[0]
  let prevented = 0
  list.props.onKeydown({
    key: 'ArrowRight',
    preventDefault() {
      prevented++
    },
  })
  await settle()
  assert.equal(tabs[1].props['aria-selected'], true)
  assert.equal(tabs[1].props.tabindex, 0)
  assert.equal(ctx.tree.activeElement, tabs[1])
  list.props.onKeydown({ key: 'End', preventDefault() {} })
  await settle()
  assert.equal(tabs[2].props['aria-selected'], true)
  list.props.onKeydown({ key: 'Home', preventDefault() {} })
  await settle()
  assert.equal(tabs[0].props['aria-selected'], true)
  assert.equal(prevented, 1)
  for (const tab of tabs) {
    const panel = find(ctx.tree, (node) => node.props.id === tab.props['aria-controls'])[0]
    assert.equal(panel.props['aria-labelledby'], tab.props.id)
  }
})

test('chunks render in source order, selection highlights codepoints, line click uses server offset, source stays escaped', async (t) => {
  const requests = []
  const ctx = await mount(t, {
    content: async () =>
      source('d1', 1, { normalized_text: `${normalized}\n<script>literal</script>` }),
    chunks: async (_kb, _doc, _index, _generation, params) => {
      requests.push(params)
      return page(chunksFor().reverse())
    },
  })
  const nodes = buttons(ctx).filter((node) => node.props['data-chunk'])
  assert.deepEqual(
    nodes.map((node) => node.props['data-chunk']),
    chunksFor().map((chunk) => chunk.id),
  )
  chunkButton(ctx, 'd1-1-chunk-2').props.onClick()
  await settle()
  assert.equal(highlights(ctx), lines[1].text)
  assert.equal(chunkButton(ctx, 'd1-1-chunk-2').props['aria-pressed'], true)
  const line = buttons(ctx).find((node) => node.props['data-offset'] === lines[2].start)
  line.props.onClick()
  await settle()
  assert.equal(requests.at(-1).offset, Array.from(normalized).slice(0, lines[2].start).length)
  assert.equal(chunkButton(ctx, 'd1-1-chunk-3').props['aria-pressed'], true)
  assert.equal(highlights(ctx), lines[2].text)
  assert.equal(find(ctx.tree, (node) => node.type === 'script').length, 0)
  const link = find(
    ctx.tree,
    (node) => node.type === 'a' && contents(node) === 'Source evidence',
  )[0]
  assert.ok(link.props.href.startsWith('/knowledge-bases/1/search?'))
  const query = new URL(link.props.href, 'https://example.org').searchParams
  assert.equal(JSON.parse(query.get('documentReturn')).doc, 'd1')
  assert.equal(query.get('documents'), 'd1')
  assert.ok(link.props.href.includes('evidence=d1-1-chunk-3'))
})

test('previous/next chunk crosses server pages and keeps first/last selection; page navigation clears selection', async (t) => {
  const requests = []
  const all = chunksFor()
  const ctx = await mount(t, {
    chunks: async (_kb, _doc, _index, _generation, params) => {
      requests.push(params)
      const n = params.page ?? 1
      return page(all.slice((n - 1) * 2, n * 2), n, 2, all.length)
    },
  })
  chunkButton(ctx, all[1].id).props.onClick()
  await settle()
  await click(ctx, 'Next chunk')
  assert.equal(requests.at(-1).page, 2)
  assert.equal(chunkButton(ctx, all[2].id).props['aria-pressed'], true)
  await click(ctx, 'Previous chunk')
  assert.equal(requests.at(-1).page, 1)
  assert.equal(chunkButton(ctx, all[1].id).props['aria-pressed'], true)
  await click(ctx, 'Next page')
  assert.equal(highlights(ctx), '')
  assert.equal(
    buttons(ctx).some((node) => node.props['aria-pressed']),
    false,
  )
})

test('parser warning resolves offset outside retained chunks and highlights its rejected CSV row', async (t) => {
  let offset
  const row = lines[3]
  const ctx = await mount(t, {
    content: async () =>
      source('d1', 1, {
        warnings: [
          {
            reason: 'knowledge_csv_invalid',
            location: {
              start_offset: row.start,
              end_offset: row.end,
              start_line: 4,
              end_line: 4,
              row_number: 2,
            },
          },
        ],
      }),
    chunks: async (_kb, _doc, _index, _generation, params) => {
      if (params.offset !== undefined) {
        offset = params.offset
        return page([], 1, 20, 0)
      }
      return page(chunksFor().slice(0, 2))
    },
  })
  await click(ctx, 'Locate warning')
  assert.equal(offset, row.start)
  assert.equal(highlights(ctx), row.text)
  assert.equal(
    buttons(ctx).some((node) => node.props['aria-pressed']),
    false,
  )
})

test('new active index requires explicit switch, aborts old page request, and rejects its late completion', async (t) => {
  let active = index()
  const oldPage = deferred()
  let oldSignal
  const requests = []
  const ctx = await mount(t, {
    document: async () => document('d1', active),
    content: async (_kb, doc, _index, generation) => {
      requests.push(generation)
      return source(doc, generation)
    },
    chunks: async (_kb, doc, _index, generation, params, signal) => {
      if (generation === 1 && params.page === 2) {
        oldSignal = signal
        return oldPage.promise
      }
      return page(chunksFor(doc, generation).slice(0, 2), 1, 2, 4)
    },
  })
  chunkButton(ctx, 'd1-1-chunk-1').props.onClick()
  await settle()
  await click(ctx, 'Next page')
  active = index(2)
  ctx.vm.reload()
  await settle()
  assert.deepEqual(requests, [1])
  assert.ok(chunkButton(ctx, 'd1-1-chunk-1'))
  await click(ctx, 'Switch to new index')
  assert.equal(oldSignal.aborted, true)
  assert.deepEqual(requests, [1, 2])
  assert.equal(highlights(ctx), '')
  oldPage.resolve(page(chunksFor().slice(2), 2, 2, 4))
  await settle()
  assert.ok(chunkButton(ctx, 'd1-2-chunk-1'))
  assert.equal(chunkButton(ctx, 'd1-1-chunk-3'), undefined)
})

test('generation mismatch never mixes payloads; conflict retains cached source and chunks with refresh notice', async (t) => {
  let conflict = false
  const ctx = await mount(t, {
    chunks: async (_kb, _doc, _index, _generation, params) => {
      if (params.page === 2) {
        conflict = true
        throw { code: 'KG.REVISION_CONFLICT', params: { reason: 'knowledge_index_changed' } }
      }
      return page(chunksFor().slice(0, 2), 1, 2, 4)
    },
  })
  await click(ctx, 'Next page')
  assert.equal(conflict, true)
  assert.ok(contents(ctx.tree).includes('Pinned index changed'))
  assert.ok(button(ctx, 'Refresh index status'))
  chunkButton(ctx, 'd1-1-chunk-1').props.onClick()
  await settle()
  assert.equal(highlights(ctx), lines[0].text, 'cached chunks remain locally inspectable')
  const mismatch = await mount(t, { chunks: async () => page(chunksFor('d1', 2)) })
  assert.ok(contents(mismatch.tree).includes('Pinned index changed'))
  assert.equal(
    find(mismatch.tree, (node) => node.props['data-testid'] === 'kb-document-source').length,
    0,
  )
})

for (const change of ['document', 'user', 'session']) {
  for (const completion of ['success', 'failure']) {
    test(`late ${completion} after ${change} switch cannot expose source, error or release new loading`, async (t) => {
      const reads = []
      const ctx = await mount(t, {
        content: (_kb, doc, _index, generation, signal) => {
          const read = { ...deferred(), doc, generation, signal }
          reads.push(read)
          return read.promise
        },
      })
      assert.equal(reads.length, 1)
      if (change === 'document') await ctx.router.push('/knowledge-bases/1?doc=d2')
      else if (change === 'user') ctx.user.id = 2
      else ctx.rotateSession()
      await settle()
      assert.equal(reads.length, 2)
      assert.equal(reads[0].signal.aborted, true)
      if (completion === 'success') reads[0].resolve(source())
      else reads[0].reject({ code: 'KG.INTERNAL_ERROR' })
      await settle()
      assert.equal(
        find(ctx.tree, (node) => node.props['data-testid'] === 'kb-document-source').length,
        0,
      )
      assert.equal(find(ctx.tree, (node) => node.props.role === 'alert').length, 0)
      assert.ok(
        find(ctx.tree, (node) => node.props.role === 'status' && contents(node).includes('Loading'))
          .length,
      )
      reads[1].resolve(source(reads[1].doc, reads[1].generation))
      await settle()
      assert.ok(chunkButton(ctx, `${reads[1].doc}-1-chunk-1`))
    })
  }
}

test('retry succeeds after initial failure; token refresh preserves snapshot and unmount aborts reads', async (t) => {
  let fail = true
  let reads = 0
  const ctx = await mount(t, {
    content: async () => {
      reads++
      if (fail) throw { code: 'KG.INTERNAL_ERROR' }
      return source()
    },
  })
  fail = false
  await click(ctx, 'Retry')
  assert.ok(chunkButton(ctx, 'd1-1-chunk-1'))
  ctx.refreshTokens()
  await settle()
  assert.equal(reads, 2)
  let signal
  const pending = await mount(t, {
    content: (...args) => {
      signal = args.at(-1)
      return deferred().promise
    },
  })
  pending.stop()
  assert.equal(signal.aborted, true)
})

test('failed reprocessing keeps the old active index inspectable without switching', async (t) => {
  let failed = false
  let reads = 0
  const ctx = await mount(t, {
    document: async () =>
      document(
        'd1',
        index(),
        failed
          ? {
              generation: 2,
              latest_task: {
                id: 'task2',
                generation: 2,
                status: 'FAILED',
                phase: 'EXTRACTING',
                processed_chunks: 0,
                total_chunks: 0,
              },
            }
          : {},
      ),
    content: async () => {
      reads++
      return source()
    },
  })
  failed = true
  ctx.vm.reload()
  await settle()
  assert.equal(reads, 1)
  assert.ok(chunkButton(ctx, 'd1-1-chunk-1'))
  assert.equal(
    buttons(ctx).some((node) => contents(node) === 'Switch to new index'),
    false,
  )
})

test('task pagination and tab changes retain the opened pin and selection while task reads are pending', async (t) => {
  let active = index()
  const taskRead = deferred()
  let contentReads = 0
  const ctx = await mount(t, {
    document: async () => document('d1', active),
    tasks: async (_kb, _doc, number) =>
      number === 2 ? taskRead.promise : { items: [], total: 21 },
    content: async () => {
      contentReads++
      return source()
    },
  })
  chunkButton(ctx, 'd1-1-chunk-2').props.onClick()
  await settle()
  await click(ctx, 'Task history')
  active = index(2)
  await ctx.router.push('/knowledge-bases/1?doc=d1&taskPage=2')
  await settle()
  assert.equal(ctx.vm.loading, true)
  assert.equal(contentReads, 1)
  assert.equal(highlights(ctx), lines[1].text)
  taskRead.resolve({ items: [], total: 21 })
  await settle()
  await click(ctx, 'Content and chunks')
  assert.equal(contentReads, 1)
  assert.equal(chunkButton(ctx, 'd1-1-chunk-2').props['aria-pressed'], true)
  assert.ok(button(ctx, 'Switch to new index'))
  assert.equal(ctx.router.currentRoute.value.query.taskPage, '2')
})

test('warning highlight stays on its exact range even when the offset resolves a containing chunk', async (t) => {
  const warning = { start_offset: lines[1].start, end_offset: lines[1].start + 2 }
  const ctx = await mount(t, {
    content: async () =>
      source('d1', 1, { warnings: [{ reason: 'knowledge_csv_invalid', location: warning }] }),
  })
  await click(ctx, 'Locate warning')
  assert.equal(chunkButton(ctx, 'd1-1-chunk-2').props['aria-pressed'], true)
  assert.equal(highlights(ctx), 'éx')
})

test('evidence navigation validates base return and restores only document-list context', async (t) => {
  for (const baseReturn of ['/knowledge-bases?page=3', 'https://example.org/untrusted']) {
    const ctx = await mount(
      t,
      {},
      {
        start: `/knowledge-bases/1?doc=d1&q=ListFilter&page=4&page_size=50&status=all&sort=name&baseReturn=${encodeURIComponent(baseReturn)}`,
      },
    )
    chunkButton(ctx, 'd1-1-chunk-1').props.onClick()
    await settle()
    const link = find(
      ctx.tree,
      (node) => node.type === 'a' && contents(node) === 'Source evidence',
    )[0]
    const url = new URL(link.props.href, 'https://example.org')
    assert.equal(url.pathname, '/knowledge-bases/1/search')
    assert.equal(
      url.searchParams.get('q'),
      null,
      'list text is not silently submitted as retrieval',
    )
    assert.deepEqual(JSON.parse(url.searchParams.get('documentReturn')), {
      kb: 1,
      q: 'ListFilter',
      status: 'all',
      sort: 'name',
      page: 4,
      page_size: 50,
      doc: 'd1',
    })
    assert.equal(url.searchParams.get('baseReturn'), baseReturn.startsWith('/') ? baseReturn : null)
  }
})

test('evidence navigation retains the actual page size preference when the document list URL has no page_size', async (t) => {
  const ctx = await mount(
    t,
    {},
    {
      start: '/knowledge-bases/1?doc=d1&page=4&q=ListFilter',
      pagePreferences: {
        defaultPageSize: 100,
        listPageSizes: { 'knowledge-documents': 50 },
      },
    },
  )
  assert.equal(ctx.router.currentRoute.value.query.page_size, undefined)
  // The detail page resolves its UI preference and passes that actual size through the drawer.
  ctx.props.documentPageSize = ctx.ui.listPageSizes['knowledge-documents']
  await settle()
  chunkButton(ctx, 'd1-1-chunk-1').props.onClick()
  await settle()
  const link = find(
    ctx.tree,
    (node) => node.type === 'a' && contents(node) === 'Source evidence',
  )[0]
  const url = new URL(link.props.href, 'https://example.org')
  const context = JSON.parse(url.searchParams.get('documentReturn'))
  assert.equal(url.pathname, '/knowledge-bases/1/search')
  assert.equal(context.page_size, 50)
  assert.equal(context.page, 4)
  assert.equal(context.q, 'ListFilter')
  assert.equal(context.doc, 'd1')
  assert.equal(ctx.router.currentRoute.value.query.page_size, undefined)
})

test('large normalized source renders bounded lines and selected offsets open the correct source page', async (t) => {
  const text = Array.from({ length: 500 }, (_, n) => `😀 line ${n + 1}`).join('\n')
  const line = helpers.sourceLines(text, 410, 1)[0]
  assert.equal(helpers.sourceLineCount(text), 500)
  assert.equal(helpers.sourceLineNumber(text, line.start), 410)
  assert.equal(helpers.sourceLines('\n'.repeat(1_000_000)).length, 200)
  const chunk = {
    ...chunksFor()[0],
    location: { start_offset: line.start, end_offset: line.end, start_line: 410, end_line: 410 },
    text: line.text,
  }
  const ctx = await mount(t, {
    content: async () => source('d1', 1, { normalized_text: text }),
    chunks: async () => page([chunk]),
  })
  const lineButtons = () => buttons(ctx).filter((node) => node.props['data-offset'] !== undefined)
  assert.equal(lineButtons().length, 200)
  chunkButton(ctx, chunk.id).props.onClick()
  await settle()
  assert.equal(lineButtons()[0].props['data-offset'], helpers.sourceLines(text, 401, 1)[0].start)
  assert.equal(highlights(ctx), line.text)
  assert.equal(lineButtons().length, 100)
  await click(ctx, 'Previous source page')
  assert.equal(lineButtons().length, 200)
})

for (const completion of ['success', 'failure']) {
  test(`drawer snapshot rejects late parent ${completion} from the previous session`, async (t) => {
    const reads = []
    const ctx = await mount(t, {
      document: (_kb, id, signal) => {
        const read = { ...deferred(), id, signal }
        reads.push(read)
        return read.promise
      },
    })
    ctx.rotateSession()
    await settle()
    assert.equal(reads.length, 2)
    assert.equal(reads[0].signal.aborted, true)
    if (completion === 'success')
      reads[0].resolve(document('d1', index(99), { name: 'other-session-source' }))
    else reads[0].reject({ code: 'KG.INTERNAL_ERROR' })
    await settle()
    assert.equal(ctx.vm.current, null)
    assert.equal(ctx.vm.loading, true)
    assert.equal(contents(ctx.tree).includes('other-session-source'), false)
    assert.equal(find(ctx.tree, (node) => node.props.role === 'alert').length, 0)
    reads[1].resolve(document())
    await settle()
    assert.equal(ctx.vm.current.document.active_index.generation, 1)
    assert.ok(chunkButton(ctx, 'd1-1-chunk-1'))
  })
}

test('a newer source jump owns its page and highlight even when an earlier offset request completes later', async (t) => {
  const requests = []
  const ctx = await mount(t, {
    chunks: (_kb, _doc, _index, _generation, params, signal) => {
      if (params.offset === undefined) return Promise.resolve(page())
      const request = { ...deferred(), params, signal }
      requests.push(request)
      return request.promise
    },
  })
  const line = (number) =>
    buttons(ctx).find((node) => node.props['data-offset'] === lines[number].start)
  line(1).props.onClick()
  await settle()
  line(2).props.onClick()
  await settle()
  assert.equal(requests[0].signal.aborted, true)
  requests[1].resolve(page())
  await settle()
  assert.equal(highlights(ctx), lines[2].text)
  requests[0].resolve(page(chunksFor().slice(0, 2)))
  await settle()
  assert.equal(highlights(ctx), lines[2].text)
  assert.equal(chunkButton(ctx, 'd1-1-chunk-3').props['aria-pressed'], true)
})

test('original download preserves filename and cleans blob URLs and timers on document change and unmount', async (t) => {
  const ctx = await mount(t, { original: async () => new Blob(['original']) })
  const prior = Object.getOwnPropertyDescriptor(globalThis, 'document')
  const clicked = []
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: {
      createElement: () => ({
        click() {
          clicked.push({ href: this.href, name: this.download })
        },
      }),
    },
  })
  t.after(() => {
    if (prior) Object.defineProperty(globalThis, 'document', prior)
    else delete globalThis.document
  })
  let number = 0
  const revoked = []
  t.mock.method(URL, 'createObjectURL', () => `blob:fixture-${++number}`)
  t.mock.method(URL, 'revokeObjectURL', (url) => revoked.push(url))
  t.mock.timers.enable({ apis: ['setTimeout'] })
  await click(ctx, 'Download original')
  assert.deepEqual(clicked, [{ href: 'blob:fixture-1', name: 'd1.md' }])
  assert.equal(revoked.length, 0)
  await ctx.router.push('/knowledge-bases/1?doc=d2')
  await settle()
  assert.deepEqual(revoked, ['blob:fixture-1'])
  t.mock.timers.tick(1000)
  assert.equal(revoked.length, 1, 'the old owner timer was cancelled')
  await click(ctx, 'Download original')
  assert.equal(clicked[1].name, 'd2.md')
  ctx.stop()
  assert.deepEqual(revoked, ['blob:fixture-1', 'blob:fixture-2'])
  t.mock.timers.tick(1000)
  assert.equal(revoked.length, 2, 'unmount cancelled the remaining timer')
})
