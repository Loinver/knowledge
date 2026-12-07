import type { KnowledgeBase, KnowledgeDocument } from '../../web/src/api/knowledge'
import {
  expect,
  getData,
  responseData,
  settleApi,
  uniqueName,
  waitForApi,
} from '../ui-redesign-fixtures'
import {
  assertLocation,
  choose,
  closePanel,
  confirmAction,
  createBase,
  downloadOriginal,
  editor,
  expectFailure,
  holdRealResponse,
  injectIndexFailure,
  material,
  openEvidence,
  panel,
  prepareCase,
  search,
  test,
  upload,
  withActor,
} from './document-coverage-support'

// Dedicated supplemental-config service tests. No model is configured/called here.
// Protocol-only historical tests are recorded separately in the mapping.
for (const role of ['ADMIN', 'EDITOR'] as const) {
  test.describe(`document-coverage-${role}`, () => {
    test.use({ role })

    test('test_base_validation_failure_real_conflict_and_explicit_review', async ({
      signedIn: page,
      browser,
      identity,
      network,
      evidence,
    }) => {
      await page.goto('/knowledge-bases')
      await page.getByRole('button', { name: '创建知识库', exact: true }).click()
      const form = editor(page)
      const name = form.getByLabel(/^知识库名称/)
      const description = form.getByLabel('描述', { exact: true })
      const save = form.getByRole('button', { name: '保存', exact: true })
      await save.click()
      await expect(name).toHaveAttribute('aria-invalid', 'true')
      await expect(name).toBeFocused()
      await expect(name).toHaveAttribute('maxlength', '200')
      await expect(description).toHaveAttribute('maxlength', '4000')
      await name.fill('S'.repeat(201))
      await expect(name).toHaveValue('S'.repeat(200))
      await description.fill('D'.repeat(4001))
      await expect(description).toHaveValue('D'.repeat(4000))
      const originalName = uniqueName('Synthetic shared ')
      await name.fill(originalName)
      await description.fill('Synthetic original description')
      // Explicitly injected 503 tests retained input, never a successful fake.
      await network.failOnce({ path: '/knowledge-bases', method: 'POST' })
      const failed = waitForApi(page, { path: '/knowledge-bases', method: 'POST' })
      await save.click()
      expect((await failed).status()).toBe(503)
      await expect(form.getByRole('alert')).toBeVisible()
      await expect(name).toHaveValue(originalName)
      await expect(description).toHaveValue('Synthetic original description')
      const created = waitForApi(page, { path: '/knowledge-bases', method: 'POST' })
      await save.click()
      const base = await responseData<{ id: number; revision: number }>(await created)
      await expect(page).toHaveURL(new RegExp(`/knowledge-bases/${base.id}(?:\\?|$)`))
      await page.getByRole('button', { name: '编辑', exact: true }).click()
      await editor(page).getByLabel('描述', { exact: true }).fill('Synthetic retained draft')
      const peerRole = role === 'ADMIN' ? 'EDITOR' : 'ADMIN'
      await withActor(browser, identity.credentials[peerRole], peerRole, async (peer) => {
        await peer.goto(`/knowledge-bases/${base.id}`)
        await peer.getByRole('button', { name: '编辑', exact: true }).click()
        await editor(peer)
          .getByLabel('描述', { exact: true })
          .fill('Synthetic peer committed latest')
        const result = waitForApi(peer, { path: `/knowledge-bases/${base.id}`, method: 'PUT' })
        await editor(peer).getByRole('button', { name: '保存', exact: true }).click()
        expect(await responseData<{ revision: number }>(await result)).toMatchObject({
          revision: base.revision + 1,
        })
        await expect(editor(peer)).not.toBeVisible()
      })
      const conflict = waitForApi(page, { path: `/knowledge-bases/${base.id}`, method: 'PUT' })
      await editor(page).getByRole('button', { name: '保存', exact: true }).click()
      await expectFailure(await conflict, 'KG.REVISION_CONFLICT', evidence)
      await expect(editor(page).getByLabel('描述', { exact: true })).toHaveValue(
        'Synthetic retained draft',
      )
      await expect(editor(page).getByRole('button', { name: '保存', exact: true })).toBeDisabled()
      await editor(page)
        .getByRole('button', { name: '保留草稿并读取最新版本', exact: true })
        .click()
      await expect(
        editor(page).getByText('Synthetic peer committed latest', { exact: true }),
      ).toBeVisible()
      await expect(editor(page).getByLabel('描述', { exact: true })).toHaveValue(
        'Synthetic retained draft',
      )
      await expect(editor(page).getByRole('button', { name: '保存', exact: true })).toBeDisabled()
      await editor(page)
        .getByRole('button', { name: '已核对最新版本，继续编辑', exact: true })
        .click()
      const updated = waitForApi(page, { path: `/knowledge-bases/${base.id}`, method: 'PUT' })
      await editor(page).getByRole('button', { name: '保存', exact: true }).click()
      const response = await updated
      expect(response.request().headers()['if-match']).toBe(String(base.revision + 1))
      expect(await responseData<{ description: string }>(response)).toMatchObject({
        description: 'Synthetic retained draft',
      })
      await expect(editor(page)).not.toBeVisible()
      await withActor(browser, identity.credentials.VIEWER, 'VIEWER', async (viewer) => {
        await viewer.goto('/knowledge-bases')
        await expect(
          viewer.getByText('全局共享 · 所有已登录用户均可查看与检索，管理员和编辑者可维护。'),
        ).toBeVisible()
        await expect(viewer.getByRole('button', { name: '创建知识库', exact: true })).toBeDisabled()
        await viewer.goto(`/knowledge-bases/${base.id}`)
        await expect(viewer.getByRole('heading', { level: 1 })).toContainText(originalName)
        await expect(viewer.getByText('Synthetic retained draft', { exact: true })).toBeVisible()
        await expect(viewer.getByRole('button', { name: '编辑', exact: true })).toBeDisabled()
      })
    })

    test('test_supported_raw_formats_duplicate_and_truthful_rejections', async ({
      signedIn: page,
    }) => {
      const base = await createBase(page)
      for (const format of ['txt', 'md', 'csv'] as const) {
        const source = material(format)
        const first = await upload(page, base, source)
        await downloadOriginal(page, panel(page), source)
        await closePanel(page)
        const duplicate = await upload(page, base, source)
        expect(duplicate.id).toBe(first.id)
        expect(duplicate.duplicate).toBe(true)
        await closePanel(page)
        await expect(page.getByText('检测到相同内容，已打开现有文档，未重复创建。')).toBeVisible()
      }
      await expect(page.locator('.kb-file')).toHaveAttribute('accept', '.txt,.md,.csv')
      // Actual UI rejection: no OCR or unsupported parser endpoint is substituted.
      for (const input of [
        {
          name: 'synthetic-rejected.pdf',
          mimeType: 'application/pdf',
          buffer: Buffer.from('%PDF-Synthetic'),
        },
        {
          name: 'synthetic-rejected.docx',
          mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          buffer: Buffer.from('Synthetic Word'),
        },
        {
          name: 'synthetic-too-large.txt',
          mimeType: 'text/plain',
          buffer: Buffer.alloc(2 * 1024 * 1024 + 1, 65),
        },
      ]) {
        await page.getByLabel(/^上传文档/).setInputFiles(input)
        await page.getByRole('button', { name: '上传文档', exact: true }).click()
        await expect(page.getByRole('alert')).toContainText(
          input.name.endsWith('.txt') ? '2 MiB' : '仅支持 .txt、.md、.csv',
        )
        await expect(page).not.toHaveURL(/doc=/)
        await expect(page.getByRole('button', { name: '详情与任务', exact: true })).toHaveCount(3)
      }
      const invalid = {
        name: uniqueName('synthetic-invalid-') + '.txt',
        mimeType: 'text/plain',
        buffer: Buffer.from([0xff, 0xfe, 0x41]),
        marker: 'Synthetic invalid bytes',
      }
      await upload(page, base, invalid, 'FAILED')
      await expect(panel(page)).toContainText('文件不是有效的 UTF-8 文本。')
      await expect(panel(page).getByTestId('kb-latest-task')).not.toContainText('成功')
      await downloadOriginal(page, panel(page), invalid)
    })

    test('test_base_archive_cancel_restrict_and_restore_same_identity', async ({
      signedIn: page,
      browser,
      identity,
      evidence,
    }) => {
      const fixture = await prepareCase(page, browser, identity.credentials, role)
      await closePanel(page)
      await confirmAction(page, page.locator('.page-header'), '归档', false)
      await expect(page.getByRole('button', { name: '编辑', exact: true })).toBeEnabled()
      const hits = await search(page, fixture.base, fixture.material.marker)
      const old = hits[0]!
      await openEvidence(page, old)
      const evidencePath = new URL(page.url()).pathname + new URL(page.url()).search
      await page.goto(`/knowledge-bases/${fixture.base.id}`)
      const archived = waitForApi(page, {
        path: `/knowledge-bases/${fixture.base.id}/archive`,
        method: 'POST',
      })
      await confirmAction(page, page.locator('.page-header'), '归档')
      expect(
        await responseData<{ id: number; archived: boolean; document_count: number }>(
          await archived,
        ),
      ).toMatchObject({ id: fixture.base.id, archived: true, document_count: 1 })
      await expect(page.getByRole('button', { name: '编辑', exact: true })).toBeDisabled()
      await expect(page.getByRole('button', { name: '检索', exact: true })).toBeDisabled()
      await expect(page.getByLabel(/^上传文档/)).toBeDisabled()
      const rejected = waitForApi(page, {
        path: `/knowledge-bases/${fixture.base.id}/search`,
        method: 'POST',
      })
      await page.goto(evidencePath)
      await expectFailure(await rejected, 'KG.INVALID_REQUEST', evidence)
      await expect(panel(page)).toContainText(
        '这是已归档文档或知识库中的保留证据，不参与当前检索。',
      )
      await expect(panel(page).getByTestId('kb-evidence-highlight')).toHaveText(old.text)
      await downloadOriginal(page, panel(page), fixture.material)
      await expect(page.getByRole('button', { name: '开始检索', exact: true })).toBeDisabled()
      await page.goto(`/knowledge-bases/${fixture.base.id}`)
      const restored = waitForApi(page, {
        path: `/knowledge-bases/${fixture.base.id}/restore`,
        method: 'POST',
      })
      await confirmAction(page, page.locator('.page-header'), '恢复')
      expect(
        await responseData<{ id: number; archived: boolean; document_count: number }>(
          await restored,
        ),
      ).toMatchObject({ id: fixture.base.id, archived: false, document_count: 1 })
      await expect(page.getByLabel(/^上传文档/)).toBeEnabled()
      await expect(page.getByRole('button', { name: '编辑', exact: true })).toBeEnabled()
      const recovered = await search(page, fixture.base, fixture.material.marker)
      expect(recovered.map((hit) => hit.chunk_id)).toEqual(hits.map((hit) => hit.chunk_id))
    })

    test('test_injected_index_failure_preserves_active_generation_then_recovers', async ({
      signedIn: page,
      browser,
      identity,
      evidence,
    }) => {
      const fixture = await prepareCase(page, browser, identity.credentials, role, 'txt')
      const before = await getData<KnowledgeDocument>(
        identity.api,
        `/knowledge-bases/${fixture.base.id}/documents/${fixture.doc.id}`,
      )
      expect(before.active_generation).toBe(1)
      const removeFailure = injectIndexFailure(fixture.doc.id)
      evidence.injections.push({
        path: `/knowledge-bases/${fixture.base.id}/documents/${fixture.doc.id}/reprocess`,
        method: 'POST',
        kind: 'failure',
        hits: 1,
      })
      try {
        const path = `/knowledge-bases/${fixture.base.id}/documents/${fixture.doc.id}/reprocess`
        const queued = waitForApi(page, { path, method: 'POST' })
        await panel(page).getByRole('button', { name: '重新处理', exact: true }).click()
        expect(await responseData<{ generation: number }>(await queued)).toMatchObject({
          generation: 2,
        })
        await expect(panel(page).getByTestId('kb-latest-task')).toContainText('失败', {
          timeout: 30_000,
        })
        await expect(panel(page).getByTestId('kb-latest-task')).toContainText('处理代次 2')
        await expect(panel(page).getByTestId('kb-document-status')).toContainText('有效索引代次 1')
        await expect(panel(page).getByTestId('kb-document-status')).toContainText('可关键词检索')
        await expect(panel(page)).toContainText(
          '重处理失败时旧索引可能仍可检索，这不代表本次任务成功。',
        )
        await closePanel(page)
        const hits = await search(page, fixture.base, fixture.material.marker)
        expect(hits.length).toBeGreaterThan(0)
        expect(
          hits.every((hit) => hit.generation === 1 && hit.document_id === fixture.doc.id),
        ).toBe(true)
      } finally {
        removeFailure()
      }
      await page.goto(`/knowledge-bases/${fixture.base.id}?doc=${fixture.doc.id}`)
      await panel(page).getByRole('button', { name: '重新处理', exact: true }).click()
      await expect(panel(page).getByTestId('kb-latest-task')).toContainText('处理代次 3', {
        timeout: 30_000,
      })
      await expect(panel(page).getByTestId('kb-latest-task')).toContainText('成功', {
        timeout: 30_000,
      })
      await expect(panel(page).getByTestId('kb-document-status')).toContainText('有效索引代次 3')
      await downloadOriginal(page, panel(page), fixture.material)
    })

    test('test_document_archive_restore_and_late_response_cannot_replace_new_document', async ({
      signedIn: page,
      browser,
      identity,
      evidence,
    }) => {
      const first = await prepareCase(page, browser, identity.credentials, role)
      const secondMaterial = material('txt')
      const second = await upload(page, first.base, secondMaterial)
      await page.goto(`/knowledge-bases/${first.base.id}?doc=${first.doc.id}`)
      const delayed = await holdRealResponse(
        page,
        `/knowledge-bases/${first.base.id}/documents/${first.doc.id}/reprocess`,
        evidence,
      )
      try {
        await panel(page).getByRole('button', { name: '重新处理', exact: true }).click()
        await delayed.ready
        await page
          .locator('tr')
          .filter({ hasText: secondMaterial.name })
          .getByRole('button', { name: '详情与任务', exact: true })
          .click()
        await expect.poll(() => new URL(page.url()).searchParams.get('doc')).toBe(second.id)
        await expect(panel(page)).toContainText(secondMaterial.name)
        delayed.release()
        await delayed.done
        await expect.poll(() => new URL(page.url()).searchParams.get('doc')).toBe(second.id)
        await expect(panel(page)).toContainText(secondMaterial.name)
        await expect(panel(page).getByTestId('kb-document-status')).toContainText('有效索引代次 1')
      } finally {
        await delayed.remove()
      }
      await confirmAction(page, panel(page), '归档')
      await expect(
        panel(page).getByRole('button', { name: '重新处理', exact: true }),
      ).toBeDisabled()
      const noHits = await search(page, first.base, secondMaterial.marker)
      expect(noHits).toEqual([])
      await expect(page.getByTestId('kb-search-hit')).toHaveCount(0)
      await page.goto(`/knowledge-bases/${first.base.id}?status=all&doc=${second.id}`)
      await confirmAction(page, panel(page), '恢复')
      await expect(panel(page).getByTestId('kb-document-status')).toContainText('有效索引代次 1')
      const recovered = await search(page, first.base, secondMaterial.marker)
      expect(recovered[0]).toMatchObject({ document_id: second.id, generation: 1 })
    })

    test('test_manual_direct_fact_conflict_review_and_historical_readonly', async ({
      signedIn: page,
      browser,
      identity,
      graphCase,
      network,
      evidence,
    }) => {
      const fixture = await prepareCase(page, browser, identity.credentials, role)
      const hits = await search(page, fixture.base, fixture.material.marker)
      const hit = hits[0]!
      await openEvidence(page, hit)
      const pinnedPath = new URL(page.url()).pathname + new URL(page.url()).search
      const subject = graphCase.iri('person', 1)
      const fact = graphCase.graph.edges.find(
        (edge) => edge.subject === subject && edge.object_ === subject,
      )!
      expect(fact).toBeTruthy()
      await panel(page).getByRole('button', { name: '添加人工关联', exact: true }).click()
      await choose(
        page,
        '选择图谱版本',
        `图谱版本 ${graphCase.first.graph_revision!.id}`,
        panel(page),
      )
      await choose(page, '选择已有实体', `1 · ${subject}`, panel(page))
      await choose(page, '关联直接事实（可选）', `${fact.predicate} → ${fact.object_}`, panel(page))
      await expect(panel(page)).toContainText('不会创建或推导事实。')
      const peerRole = role === 'ADMIN' ? 'EDITOR' : 'ADMIN'
      // The peer adds a distinct entity-only reference through UI, bumping doc revision.
      await withActor(browser, identity.credentials[peerRole], peerRole, async (peer) => {
        await peer.goto(pinnedPath)
        await peer.getByRole('button', { name: '添加人工关联', exact: true }).click()
        await choose(
          peer,
          '选择图谱版本',
          `图谱版本 ${graphCase.first.graph_revision!.id}`,
          panel(peer),
        )
        await choose(peer, '选择已有实体', `1 · ${subject}`, panel(peer))
        const saved = waitForApi(peer, {
          path: `/knowledge-bases/${fixture.base.id}/evidence/${hit.chunk_id}/links`,
          method: 'POST',
        })
        await panel(peer).getByRole('button', { name: '保存人工关联', exact: true }).click()
        expect(
          await responseData<{ entity_iri: string; fact_id: number | null }>(await saved),
        ).toMatchObject({ entity_iri: subject, fact_id: null })
      })
      const linkPath = `/knowledge-bases/${fixture.base.id}/evidence/${hit.chunk_id}/links`
      const failed = waitForApi(page, { path: linkPath, method: 'POST' })
      await panel(page).getByRole('button', { name: '保存人工关联', exact: true }).click()
      await expectFailure(await failed, 'KG.REVISION_CONFLICT', evidence)
      await expect(
        panel(page).getByRole('button', { name: '保存人工关联', exact: true }),
      ).toBeDisabled()
      // Partial refresh fails: no enabling on a half-read context.
      await network.failOnce({
        path: `/knowledge-bases/${fixture.base.id}/documents/${fixture.doc.id}`,
      })
      await panel(page).getByRole('button', { name: '刷新', exact: true }).first().click()
      await expect(
        panel(page).getByRole('button', { name: '保存人工关联', exact: true }),
      ).toBeDisabled()
      await expect(
        panel(page).getByRole('combobox', { name: '选择已有实体', exact: true }),
      ).toHaveValue(`1 · ${subject}`)
      await panel(page).getByRole('button', { name: '刷新', exact: true }).first().click()
      await expect(
        panel(page).getByRole('button', { name: '已核对最新版本，继续编辑', exact: true }),
      ).toBeVisible()
      await expect(
        panel(page).getByRole('button', { name: '保存人工关联', exact: true }),
      ).toBeDisabled()
      await expect(
        panel(page).getByRole('combobox', { name: '关联直接事实（可选）', exact: true }),
      ).toHaveValue(`${fact.predicate} → ${fact.object_}`)
      await panel(page)
        .getByRole('button', { name: '已核对最新版本，继续编辑', exact: true })
        .click()
      const saved = waitForApi(page, { path: linkPath, method: 'POST' })
      await panel(page).getByRole('button', { name: '保存人工关联', exact: true }).click()
      expect(
        await responseData<{ graph_revision_id: number; entity_iri: string; fact_id: number }>(
          await saved,
        ),
      ).toMatchObject({
        graph_revision_id: graphCase.first.graph_revision!.id,
        entity_iri: subject,
        fact_id: fact.id,
      })
      await expect(
        panel(page).getByText('不代表该事实由此文档抽取', { exact: false }),
      ).toBeVisible()
      await expect(
        panel(page).getByRole('link', { name: new RegExp(`事实 #${fact.id}`) }),
      ).toBeVisible()
      const graphLink = panel(page)
        .getByRole('link', { name: '在图谱画布中探索', exact: true })
        .last()
      await graphLink.click()
      await expect
        .poll(() => new URL(page.url()).searchParams.get('graph'))
        .toBe(String(graphCase.first.graph_revision!.id))
      await page.getByRole('link', { name: '返回知识库检索', exact: true }).click()
      await assertLocation(page, pinnedPath)
      await page.goto(`/knowledge-bases/${fixture.base.id}?doc=${fixture.doc.id}`)
      await panel(page).getByRole('button', { name: '重新处理', exact: true }).click()
      await expect(panel(page).getByTestId('kb-document-status')).toContainText('有效索引代次 2', {
        timeout: 30_000,
      })
      await page.goto(pinnedPath)
      await expect(panel(page)).toContainText('这是历史处理代次的证据。')
      await expect(
        panel(page).getByRole('button', { name: '添加人工关联', exact: true }),
      ).toBeDisabled()
      await expect(panel(page).getByTestId('kb-evidence-highlight')).toHaveText(hit.text)
    })
  })
}

for (const role of ['ADMIN', 'EDITOR', 'VIEWER'] as const) {
  test.describe(`document-reading-${role}`, () => {
    test.use({ role })

    test('test_directory_real_counts_views_filters_failure_and_return_context', async ({
      signedIn: page,
      browser,
      identity,
      network,
      evidence,
    }) => {
      const prefix = uniqueName('Synthetic directory ')
      const seed = async (writer: Parameters<typeof createBase>[0]) => {
        const bases: KnowledgeBase[] = []
        for (const suffix of ['A', 'B', 'C']) bases.push(await createBase(writer, prefix + suffix))
        await upload(writer, bases[0]!, material('txt'))
        await writer.goto(`/knowledge-bases/${bases[2]!.id}`)
        await confirmAction(writer, writer.locator('.page-header'), '归档')
        await expect(writer.getByRole('button', { name: '恢复', exact: true })).toBeVisible()
        return bases
      }
      const bases =
        role === 'VIEWER'
          ? await withActor(browser, identity.credentials.ADMIN, 'ADMIN', seed)
          : await seed(page)
      await page.goto('/knowledge-bases')
      await page.getByRole('searchbox').fill(prefix)
      await page.getByRole('button', { name: '搜索', exact: true }).click()
      await choose(page, '状态', '全部')
      const sorted = waitForApi(page, {
        path: '/knowledge-bases',
        query: { q: prefix, status: 'all', sort: 'name' },
      })
      await choose(page, '排序', '按名称')
      const result = await responseData<{ items: KnowledgeBase[]; total: number }>(await sorted)
      expect(result.total).toBe(3)
      expect(result.items.map((base) => base.id)).toEqual(bases.map((base) => base.id))
      const card = page.locator('.kb-collection-card').filter({ hasText: bases[0]!.name })
      await expect(card.locator('.kb-collection-count strong')).toHaveText('1')
      await expect(card.locator('.kb-collection-facts')).toContainText('可关键词检索')
      await expect(card.locator('.kb-collection-facts dd').first()).toHaveText('1')
      await page.getByRole('button', { name: '表格视图', exact: true }).click()
      await expect(page.locator('tbody tr')).toHaveCount(3)
      const row = page.locator('tr').filter({ hasText: bases[0]!.name })
      await expect(row.getByRole('cell').nth(1)).toHaveText('1')
      await expect(row.getByRole('cell').nth(2)).toHaveText('1')
      await page.locator('.ui-pagination select').selectOption('100')
      await expect.poll(() => new URL(page.url()).searchParams.get('page_size')).toBe('100')
      const directory = new URL(page.url()).pathname + new URL(page.url()).search
      await row.getByRole('link', { name: bases[0]!.name, exact: true }).click()
      await page.getByRole('link', { name: '返回知识库', exact: true }).click()
      await assertLocation(page, directory)
      await page.getByRole('button', { name: '集合视图', exact: true }).click()
      await page
        .locator('.kb-collection-card')
        .filter({ hasText: bases[0]!.name })
        .getByRole('link', { name: '检索', exact: true })
        .click()
      await page.getByRole('link', { name: '返回资料管理', exact: true }).click()
      await page.getByRole('link', { name: '返回知识库', exact: true }).click()
      await assertLocation(page, directory)
      await network.failOnce({ path: '/knowledge-bases' })
      await page.getByRole('button', { name: '搜索', exact: true }).click()
      await expect(page.getByRole('alert')).toBeVisible()
      await expect(page.getByText('尚无知识库。创建知识库后即可上传文档。')).toHaveCount(0)
      await expect(page.locator('.kb-collection-card')).toHaveCount(3)
      await page.getByRole('button', { name: '重试', exact: true }).click()
      await expect(page.getByRole('alert')).toHaveCount(0)
      await choose(page, '状态', '使用中')
      await expect(page.locator('.kb-collection-card')).toHaveCount(2)
      await choose(page, '状态', '已归档')
      await expect(page.locator('.kb-collection-card')).toHaveCount(1)
      await page.getByRole('searchbox').fill(uniqueName('Synthetic missing '))
      await page.getByRole('button', { name: '搜索', exact: true }).click()
      await expect(page.locator('.kb-collection-card')).toHaveCount(0)
      await expect(page.getByText('没有符合筛选条件的记录，请调整筛选条件。')).toBeVisible()
      await settleApi(page, evidence)
    })

    test('test_manual_reference_navigation_fixed_graph_full_query_and_external_return_rejection', async ({
      signedIn: page,
      browser,
      identity,
      graphCase,
    }) => {
      const marker = uniqueName('SYNTHETICRETURN')
      const input = material('txt', marker)
      input.buffer = Buffer.from(
        Array.from(
          { length: 12 },
          (_, index) => `${marker} Synthetic return paragraph ${index + 1}`,
        ).join('\n\n'),
      )
      const fixture = await prepareCase(page, browser, identity.credentials, role, 'txt', input)
      const hits = await search(page, fixture.base, marker)
      await page
        .locator('.kb-pagination')
        .getByRole('button', { name: '下一页', exact: true })
        .click()
      const hit = hits[10]!
      await openEvidence(page, hit)
      const origin = new URL(page.url()).pathname + new URL(page.url()).search
      const subject = graphCase.iri('person', 1)
      const fact = graphCase.graph.edges.find(
        (edge) => edge.subject === subject && edge.object_ === subject,
      )!
      const add = async (writer: Parameters<typeof createBase>[0]) => {
        await writer.goto(origin)
        await panel(writer).getByRole('button', { name: '添加人工关联', exact: true }).click()
        await choose(
          writer,
          '选择图谱版本',
          `图谱版本 ${graphCase.first.graph_revision!.id}`,
          panel(writer),
        )
        await choose(writer, '选择已有实体', `1 · ${subject}`, panel(writer))
        await choose(
          writer,
          '关联直接事实（可选）',
          `${fact.predicate} → ${fact.object_}`,
          panel(writer),
        )
        const result = waitForApi(writer, {
          path: `/knowledge-bases/${fixture.base.id}/evidence/${hit.chunk_id}/links`,
          method: 'POST',
        })
        await panel(writer).getByRole('button', { name: '保存人工关联', exact: true }).click()
        expect(await responseData<{ fact_id: number }>(await result)).toMatchObject({
          fact_id: fact.id,
        })
      }
      if (role === 'VIEWER') await withActor(browser, identity.credentials.ADMIN, 'ADMIN', add)
      else await add(page)
      await page.goto(origin)
      for (const destination of ['graph', 'entity', 'fact'] as const) {
        const link =
          destination === 'graph'
            ? panel(page).getByRole('link', { name: '在图谱画布中探索', exact: true })
            : destination === 'entity'
              ? panel(page).getByRole('link', { name: subject, exact: true })
              : panel(page).getByRole('link', { name: new RegExp(`事实 #${fact.id}`) })
        await link.click()
        await expect
          .poll(() => new URL(page.url()).searchParams.get('graph'))
          .toBe(String(graphCase.first.graph_revision!.id))
        await expect.poll(() => new URL(page.url()).searchParams.get('kbReturn')).toBe(origin)
        if (destination === 'graph') {
          await expect(page.locator('.graph-inspector .document-references')).toContainText(
            '人工关联文档引用',
          )
          await page
            .locator('.graph-inspector .document-references')
            .getByRole('button', { name: '查看证据', exact: true })
            .click()
          await expect(page.locator('.source-context mark')).toHaveText(hit.text)
          await page.keyboard.press('Escape')
        }
        await page.getByRole('link', { name: '返回知识库检索', exact: true }).click()
        await assertLocation(page, origin)
        await expect(panel(page).getByTestId('kb-evidence-highlight')).toHaveText(hit.text)
        await expect.poll(() => new URL(page.url()).searchParams.get('page')).toBe('2')
      }
      for (const invalid of [
        'https://example.org/outside',
        '//example.org/outside',
        '/account/profile',
      ]) {
        await page.goto(
          '/graph?' +
            new URLSearchParams({
              graph: String(graphCase.first.graph_revision!.id),
              center: subject,
              kbReturn: invalid,
            }),
        )
        await expect(page.locator('.graph-inspector')).toBeVisible()
        await expect(page.getByRole('link', { name: '返回知识库检索', exact: true })).toHaveCount(0)
      }
    })

    test('test_keyword_pagination_retained_failure_new_query_clear_and_reset', async ({
      signedIn: page,
      browser,
      identity,
      network,
      evidence,
    }) => {
      const marker = uniqueName('SYNTHETICPAGING')
      const source = material('txt', marker)
      source.buffer = Buffer.from(
        Array.from(
          { length: 12 },
          (_, index) =>
            `${marker} Synthetic paragraph ${String(index + 1).padStart(2, '0')} has independent evidence.`,
        ).join('\n\n'),
      )
      const fixture = await prepareCase(page, browser, identity.credentials, role, 'txt', source)
      const hits = await search(page, fixture.base, marker)
      expect(hits).toHaveLength(12)
      await expect(page.getByTestId('kb-search-hit')).toHaveCount(10)
      await page.locator('.kb-pagination select').selectOption('20')
      await expect.poll(() => new URL(page.url()).searchParams.get('page_size')).toBe('20')
      await expect(page.getByTestId('kb-search-hit')).toHaveCount(12)
      await page.locator('.kb-pagination select').selectOption('10')
      await page
        .locator('.kb-pagination')
        .getByRole('button', { name: '下一页', exact: true })
        .click()
      await expect(page.getByTestId('kb-search-hit')).toHaveCount(2)
      // This snapshot's submit resets page to 1; page-2 retry remains a mapped gap.
      await page
        .locator('.kb-pagination')
        .getByRole('button', { name: '上一页', exact: true })
        .click()
      await expect(page.getByTestId('kb-search-hit')).toHaveCount(10)
      const accepted = await page.getByTestId('kb-search-hit').allTextContents()
      const url = new URL(page.url()).pathname + new URL(page.url()).search
      await network.failOnce({ path: `/knowledge-bases/${fixture.base.id}/search`, method: 'POST' })
      // Browser reload would discard accepted state; use same-query UI retry.
      await page.getByRole('searchbox', { name: '输入关键词或问题' }).press('Enter')
      await expect(page.getByRole('alert')).toBeVisible()
      await expect(
        page.getByRole('status').filter({ hasText: '本次检索失败，显示上次成功结果' }),
      ).toBeVisible()
      expect(await page.getByTestId('kb-search-hit').allTextContents()).toEqual(accepted)
      await assertLocation(page, url)
      await page.getByRole('button', { name: '重试', exact: true }).click()
      await expect(page.getByRole('alert')).toHaveCount(0)
      expect(await page.getByTestId('kb-search-hit').allTextContents()).toEqual(accepted)
      const newQuery = uniqueName('SYNTHETICABSENT')
      await network.failOnce({ path: `/knowledge-bases/${fixture.base.id}/search`, method: 'POST' })
      await page.getByRole('searchbox', { name: '输入关键词或问题' }).fill(newQuery)
      await page.getByRole('button', { name: '开始检索', exact: true }).click()
      await expect(page.getByRole('alert')).toBeVisible()
      await expect(page.getByTestId('kb-search-hit')).toHaveCount(0)
      await page.getByRole('button', { name: '清空', exact: true }).click()
      await expect(page.getByTestId('kb-search-hit')).toHaveCount(0)
      await expect.poll(() => new URL(page.url()).searchParams.get('q')).toBeNull()
      await expect.poll(() => new URL(page.url()).searchParams.get('min_similarity')).toBe('0')
      await page.getByRole('button', { name: '重置', exact: true }).click()
      await expect.poll(() => new URL(page.url()).searchParams.get('min_similarity')).toBeNull()
      await expect(page.getByRole('combobox', { name: '检索方式', exact: true })).toHaveValue(
        '关键词',
      )
      await expect(page.getByRole('combobox', { name: '结果形式', exact: true })).toHaveValue(
        '检索',
      )
      await settleApi(page, evidence)
    })

    test('test_keyword_page_two_failure_preserves_accepted_hits_and_page', async ({
      signedIn: page,
      browser,
      identity,
      network,
      evidence,
    }) => {
      const marker = uniqueName('SYNTHETICPAGETWO')
      const source = material('txt', marker)
      source.buffer = Buffer.from(
        Array.from(
          { length: 12 },
          (_, index) =>
            `${marker} Synthetic independent paragraph ${String(index + 1).padStart(2, '0')}.`,
        ).join('\n\n'),
      )
      const fixture = await prepareCase(page, browser, identity.credentials, role, 'txt', source)
      expect(await search(page, fixture.base, marker)).toHaveLength(12)
      await page
        .locator('.kb-pagination')
        .getByRole('button', { name: '下一页', exact: true })
        .click()
      await expect(page.getByTestId('kb-search-hit')).toHaveCount(2)
      const accepted = await page.getByTestId('kb-search-hit').allTextContents()
      const acceptedUrl = new URL(page.url()).pathname + new URL(page.url()).search
      // This product submits a query on page 1. Start a real same-query refresh
      // there, then browser Back restores page 2 while its response is pending.
      await page
        .locator('.kb-pagination')
        .getByRole('button', { name: '上一页', exact: true })
        .click()
      await expect.poll(() => new URL(page.url()).searchParams.get('page')).toBe('1')
      await network.failOnce({ path: `/knowledge-bases/${fixture.base.id}/search`, method: 'POST' })
      const hold = await network.hold({
        path: `/knowledge-bases/${fixture.base.id}/search`,
        method: 'POST',
      })
      const failed = waitForApi(page, {
        path: `/knowledge-bases/${fixture.base.id}/search`,
        method: 'POST',
      })
      try {
        await page.getByRole('searchbox', { name: '输入关键词或问题' }).press('Enter')
        await expect.poll(hold.hits).toBe(1)
        await page.goBack()
        await assertLocation(page, acceptedUrl)
      } finally {
        hold.release()
      }
      expect((await failed).status()).toBe(503)
      await expect(page.getByRole('alert')).toBeVisible()
      await expect(
        page.getByRole('status').filter({ hasText: '本次检索失败，显示上次成功结果' }),
      ).toBeVisible()
      expect(await page.getByTestId('kb-search-hit').allTextContents()).toEqual(accepted)
      await assertLocation(page, acceptedUrl)
      const recovered = waitForApi(page, {
        path: `/knowledge-bases/${fixture.base.id}/search`,
        method: 'POST',
      })
      await page.getByRole('button', { name: '重试', exact: true }).click()
      expect((await recovered).ok()).toBe(true)
      await expect(page.getByRole('alert')).toHaveCount(0)
      await expect(
        page.getByRole('status').filter({ hasText: '本次检索失败，显示上次成功结果' }),
      ).toHaveCount(0)
      await expect(page.getByTestId('kb-search-hit')).toHaveCount(2)
      expect(await page.getByTestId('kb-search-hit').allTextContents()).toEqual(accepted)
      await assertLocation(page, acceptedUrl)
      await settleApi(page, evidence)
    })

    test('test_no_model_options_zero_threshold_and_real_answer_boundaries', async ({
      signedIn: page,
      browser,
      identity,
      evidence,
    }) => {
      const fixture = await prepareCase(page, browser, identity.credentials, role)
      await search(page, fixture.base, fixture.material.marker)
      await expect(
        page.getByText('未配置嵌入服务，语义与混合检索不可用。关键词检索可正常使用。'),
      ).toBeVisible()
      await page.getByRole('combobox', { name: '检索方式', exact: true }).click()
      for (const mode of ['语义', '混合'])
        await expect(page.getByRole('option', { name: mode, exact: true })).toHaveAttribute(
          'aria-disabled',
          'true',
        )
      await page.keyboard.press('Escape')
      await page.getByRole('combobox', { name: '结果形式', exact: true }).click()
      await expect(page.getByRole('option', { name: '证据摘录回答', exact: true })).toHaveAttribute(
        'aria-disabled',
        'true',
      )
      await page.keyboard.press('Escape')
      await page.getByRole('button', { name: /高级/ }).click()
      const threshold = page.getByRole('spinbutton')
      await expect(threshold).toHaveAttribute('min', '-1')
      await expect(threshold).toHaveAttribute('max', '1')
      await threshold.fill('0')
      await threshold.blur()
      const request = waitForApi(page, {
        path: `/knowledge-bases/${fixture.base.id}/search`,
        method: 'POST',
      })
      await page.getByRole('button', { name: '开始检索', exact: true }).click()
      expect((await request).request().postDataJSON()).toMatchObject({
        min_similarity: 0,
        mode: 'KEYWORD',
      })
      await expect(page.locator('.kb-quote')).toHaveCount(0)
      for (const mode of ['SEMANTIC', 'HYBRID']) {
        const response = waitForApi(page, {
          path: `/knowledge-bases/${fixture.base.id}/search`,
          method: 'POST',
        })
        await page.goto(
          `/knowledge-bases/${fixture.base.id}/search?` +
            new URLSearchParams({ q: fixture.material.marker, mode, min_similarity: '0' }),
        )
        await expectFailure(await response, 'KG.LLM_NOT_CONFIGURED', evidence)
        await expect(page.getByRole('alert')).toBeVisible()
        await expect(page.getByRole('button', { name: '开始检索', exact: true })).toBeDisabled()
        await expect(page.getByTestId('kb-search-hit')).toHaveCount(0)
      }
      const answer = waitForApi(page, {
        path: `/knowledge-bases/${fixture.base.id}/answer`,
        method: 'POST',
      })
      await page.goto(
        `/knowledge-bases/${fixture.base.id}/search?` +
          new URLSearchParams({ q: fixture.material.marker, mode: 'KEYWORD', kind: 'answer' }),
      )
      await expectFailure(await answer, 'KG.LLM_NOT_CONFIGURED', evidence)
      await expect(page.getByRole('alert')).toBeVisible()
      await expect(page.locator('.kb-quote')).toHaveCount(0)
      // Real empty retrieval returns INSUFFICIENT_EVIDENCE before any model call.
      const insufficient = waitForApi(page, {
        path: `/knowledge-bases/${fixture.base.id}/answer`,
        method: 'POST',
      })
      await page.goto(
        `/knowledge-bases/${fixture.base.id}/search?` +
          new URLSearchParams({
            q: uniqueName('SYNTHETICABSENT'),
            mode: 'KEYWORD',
            kind: 'answer',
          }),
      )
      expect(
        await responseData<{ status: string; citations: unknown[] }>(await insufficient),
      ).toMatchObject({ status: 'INSUFFICIENT_EVIDENCE', citations: [] })
      await expect(
        page.getByText('证据不足，无法形成有来源支持的摘录回答。请调整问题或补充资料。'),
      ).toBeVisible()
      await expect(
        page.getByText('回答仅摘录检索证据原文，每条引用均可打开核对；不是自由生成的结论。'),
      ).toBeVisible()
      await expect(page.locator('.kb-quote')).toHaveCount(0)
    })

    test('test_original_locations_escaping_history_archive_download_and_focus', async ({
      signedIn: page,
      browser,
      identity,
    }) => {
      const fixture = await prepareCase(page, browser, identity.credentials, role)
      const hits = await search(page, fixture.base, fixture.material.marker)
      const hit = hits[0]!
      const queryUrl = new URL(page.url()).pathname + new URL(page.url()).search
      const trigger = page
        .getByTestId('kb-search-hit')
        .first()
        .getByRole('button', { name: '查看证据', exact: true })
      const source = await openEvidence(page, hit)
      expect(source.hit.location).toMatchObject({ start_line: 3, end_line: 3, paragraph_number: 2 })
      await expect(panel(page)).toContainText('文本行 3–3')
      await expect(panel(page)).toContainText('第 2 段')
      await expect(panel(page)).toContainText('处理代次 1')
      const normalized = fixture.material.buffer
        .toString('utf8')
        .replace(/^\ufeff/, '')
        .replace(/\r\n?/g, '\n')
        .normalize('NFC')
      expect(source.normalized_text).toBe(normalized)
      expect(
        Array.from(normalized).slice(hit.location.start_offset, hit.location.end_offset).join(''),
      ).toBe(hit.text)
      expect(await panel(page).getByTestId('kb-evidence-highlight').textContent()).toBe(hit.text)
      expect(await page.evaluate(() => '__syntheticDocumentExecuted' in window)).toBe(false)
      await expect(panel(page).locator('script')).toHaveCount(0)
      await downloadOriginal(page, panel(page), fixture.material)
      await closePanel(page)
      await expect(trigger).toBeFocused()
      await assertLocation(page, queryUrl)
      await expect(page.getByTestId('kb-search-hit').first()).toContainText(hit.text)
      const pinned = queryUrl + '&evidence=' + encodeURIComponent(hit.chunk_id)
      const reprocess = async (writer: Parameters<typeof createBase>[0]) => {
        await writer.goto(`/knowledge-bases/${fixture.base.id}?doc=${fixture.doc.id}`)
        await panel(writer).getByRole('button', { name: '重新处理', exact: true }).click()
        await expect(panel(writer).getByTestId('kb-document-status')).toContainText(
          '有效索引代次 2',
          { timeout: 30_000 },
        )
      }
      if (role === 'VIEWER')
        await withActor(browser, identity.credentials.ADMIN, 'ADMIN', reprocess)
      else await reprocess(page)
      await page.goto(pinned)
      await expect(panel(page)).toContainText('这是历史处理代次的证据。')
      await expect(panel(page)).toContainText('处理代次 1')
      await expect(panel(page).getByTestId('kb-evidence-highlight')).toHaveText(hit.text)
      await expect(
        panel(page).getByRole('button', { name: '添加人工关联', exact: true }),
      ).toBeDisabled()
      const archive = async (writer: Parameters<typeof createBase>[0]) => {
        await writer.goto(`/knowledge-bases/${fixture.base.id}?doc=${fixture.doc.id}`)
        await confirmAction(writer, panel(writer), '归档')
        await expect(panel(writer).getByRole('button', { name: '恢复', exact: true })).toBeVisible()
      }
      if (role === 'VIEWER') await withActor(browser, identity.credentials.ADMIN, 'ADMIN', archive)
      else await archive(page)
      await page.goto(pinned)
      await expect(panel(page)).toContainText(
        '这是已归档文档或知识库中的保留证据，不参与当前检索。',
      )
      await downloadOriginal(page, panel(page), fixture.material)
      // CSV locator comes from an independent real upload, never a manufactured hit.
      const csv = await prepareCase(page, browser, identity.credentials, role, 'csv')
      const csvHits = await search(page, csv.base, csv.material.marker)
      const csvSource = await openEvidence(page, csvHits[0]!)
      expect(csvSource.hit.location.row_number).toBe(2)
      await expect(panel(page)).toContainText('第 2 行记录')
      await downloadOriginal(page, panel(page), csv.material)
    })

    test('test_document_history_pagination_responsive_and_active_index_survives_latest_failure', async ({
      signedIn: page,
      browser,
      identity,
      evidence,
    }) => {
      const fixture = await prepareCase(page, browser, identity.credentials, role)
      const growHistory = async (writer: Parameters<typeof createBase>[0]) => {
        await writer.goto(`/knowledge-bases/${fixture.base.id}?doc=${fixture.doc.id}`)
        for (let generation = 2; generation <= 10; generation++) {
          await panel(writer).getByRole('button', { name: '重新处理', exact: true }).click()
          await expect(panel(writer).getByTestId('kb-document-status')).toContainText(
            `有效索引代次 ${generation}`,
            { timeout: 30_000 },
          )
        }
        const removeFailure = injectIndexFailure(fixture.doc.id)
        evidence.injections.push({
          path: `/knowledge-bases/${fixture.base.id}/documents/${fixture.doc.id}/reprocess`,
          method: 'POST',
          kind: 'failure',
          hits: 1,
        })
        try {
          await panel(writer).getByRole('button', { name: '重新处理', exact: true }).click()
          await expect(panel(writer).getByTestId('kb-latest-task')).toContainText('处理代次 11', {
            timeout: 30_000,
          })
          await expect(panel(writer).getByTestId('kb-latest-task')).toContainText('失败', {
            timeout: 30_000,
          })
        } finally {
          removeFailure()
        }
      }
      if (role === 'VIEWER')
        await withActor(browser, identity.credentials.ADMIN, 'ADMIN', growHistory)
      else await growHistory(page)
      await page.goto(`/knowledge-bases/${fixture.base.id}?doc=${fixture.doc.id}&taskPageSize=10`)
      await downloadOriginal(page, panel(page), fixture.material)
      await expect(panel(page)).toContainText('当前有效索引')
      await expect(panel(page)).toContainText('knowledge-parser-v1')
      await expect(panel(page).getByTestId('kb-latest-task')).toContainText('处理代次 11')
      await expect(panel(page).getByTestId('kb-latest-task')).toContainText('失败')
      await expect(panel(page).getByTestId('kb-document-status')).toContainText('有效索引代次 10')
      await expect(panel(page).getByTestId('kb-document-status')).toContainText('可关键词检索')
      const document = await getData<KnowledgeDocument>(
        identity.api,
        `/knowledge-bases/${fixture.base.id}/documents/${fixture.doc.id}`,
      )
      expect(document).toMatchObject({
        id: fixture.doc.id,
        active_generation: 10,
        active_index: { generation: 10, parse_status: 'SUCCESS' },
        latest_task: { generation: 11, status: 'FAILED' },
      })
      await panel(page).getByRole('button', { name: '下一页', exact: true }).click()
      await expect.poll(() => new URL(page.url()).searchParams.get('taskPage')).toBe('2')
      await expect(panel(page).locator('tbody tr')).toHaveCount(1)
      await expect(
        panel(page).locator('tbody tr').getByRole('cell', { name: '1', exact: true }),
      ).toBeVisible()
      await panel(page).locator('.ui-pagination select').selectOption('20')
      await expect.poll(() => new URL(page.url()).searchParams.get('taskPage')).toBe('1')
      await expect(panel(page).locator('tbody tr')).toHaveCount(11)
      for (const width of [1024, 1440]) {
        await page.setViewportSize({ width, height: 960 })
        await expect(panel(page)).toBeVisible()
        await expect.poll(() => new URL(page.url()).searchParams.get('doc')).toBe(fixture.doc.id)
        await expect(panel(page).getByTestId('kb-latest-task')).toContainText('处理代次 11')
        if (width === 1024)
          await expect(page.getByRole('dialog').and(page.locator('.ui-sheet'))).toBeVisible()
        else await expect(page.locator('.kb-document-inspector')).toBeVisible()
      }
      await closePanel(page)
      const row = page.locator('tr').filter({ hasText: fixture.material.name })
      const trigger = row.getByRole('button', { name: '详情与任务', exact: true })
      await trigger.click()
      await closePanel(page)
      await expect(trigger).toBeFocused()
      await expect(row).toContainText(fixture.material.name)
      const hits = await search(page, fixture.base, fixture.material.marker)
      // material('md') contains precisely one paragraph carrying this marker.
      expect(hits).toHaveLength(1)
      expect(hits[0]).toMatchObject({ document_id: fixture.doc.id, generation: 10 })
      await settleApi(page, evidence)
    })
  })
}

test.describe('document-viewer-write-boundary', () => {
  test.use({ role: 'VIEWER' })
  test('test_viewer_reads_global_data_and_all_write_controls_are_disabled', async ({
    signedIn: page,
    browser,
    identity,
  }) => {
    const fixture = await prepareCase(page, browser, identity.credentials, 'VIEWER')
    await expect(panel(page).getByRole('button', { name: '重新处理', exact: true })).toBeDisabled()
    await expect(panel(page).getByRole('button', { name: '归档', exact: true })).toBeDisabled()
    await downloadOriginal(page, panel(page), fixture.material)
    await closePanel(page)
    await expect(page.getByRole('button', { name: '编辑', exact: true })).toBeDisabled()
    await expect(page.getByRole('button', { name: '归档', exact: true })).toBeDisabled()
    await expect(page.getByLabel(/^上传文档/)).toBeDisabled()
    const hits = await search(page, fixture.base, fixture.material.marker)
    await openEvidence(page, hits[0]!)
    await expect(
      panel(page).getByRole('button', { name: '添加人工关联', exact: true }),
    ).toBeDisabled()
    await page.goto('/knowledge-bases')
    await expect(page.getByRole('button', { name: '创建知识库', exact: true })).toBeDisabled()
  })
})
