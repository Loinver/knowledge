import { readFileSync } from 'node:fs'

import type { EvidenceItem, GraphPath, GraphView, ViewTemplate } from '../../web/src/api/graph'
import { attachJson, capture, settleApi, waitForApi } from '../ui-redesign-fixtures'
import {
  assertChain,
  camera,
  chooseNode,
  clickFact,
  currentGraph,
  expect,
  expectNodeIris,
  getData,
  mutateSyntheticSource,
  openGraph,
  PARTICIPATIONS,
  PERSON_COUNT,
  post,
  responseData,
  selectOption,
  seedDerivedGraph,
  sheet,
  startAuxiliaryRun,
  test,
} from './graph-coverage-support'

// Business coverage only; do not duplicate the existing 21 complete layout atoms.
// ASSERTION_VERIFIED in the mapping means source reconciliation, NOT a passed run.
for (const role of ['ADMIN', 'EDITOR', 'VIEWER'] as const) {
  test.describe(`graph business acceptance ${role}`, () => {
    test.use({ role })

    test('test_history_view_and_switch_preserve_frozen_graph_and_evidence', async ({
      signedIn: page,
      identity,
      graphCase: fixture,
      evidence,
    }, info) => {
      const firstId = fixture.first.graph_revision!.id
      mutateSyntheticSource(
        fixture.sourcePath,
        "UPDATE people SET name='Synthetic changed person' WHERE id=1",
      )
      const second = await startAuxiliaryRun(identity.api, fixture)
      expect(second.run.status).toBe('SUCCESS')
      const secondId = second.graph_revision!.id
      expect(await currentGraph(identity.api)).toEqual([secondId])
      await openGraph(page, fixture, { graph: String(secondId) })
      await page.getByRole('button', { name: '历史图谱版本', exact: true }).click()
      const history = sheet(page, '历史图谱版本')
      const old = history
        .locator('li')
        .filter({ hasText: `图谱 #${firstId} · 运行 #${fixture.first.run.id}` })
      await old.getByRole('button', { name: '查看', exact: true }).click()
      await expect(page).toHaveURL((url) => url.searchParams.get('graph') === String(firstId))
      await chooseNode(page, fixture.iri('person', 1))
      await expect(page.locator('.graph-inspector h2')).toHaveText('Synthetic person 001')
      expect(await currentGraph(identity.api), 'Viewing history is a read').toEqual([secondId])
      const oldTrace = waitForApi(page, { path: '/extraction/evidence/trace/entity' })
      await page
        .locator('.graph-inspector')
        .getByRole('button', { name: '追溯证据', exact: true })
        .click()
      const oldEvidence = await responseData<{
        graph_revision_id: number
        evidences: EvidenceItem[]
      }>(await oldTrace)
      expect(oldEvidence.graph_revision_id).toBe(firstId)
      expect(
        oldEvidence.evidences.find((item) => item.table_name === 'people' && item.row_key === '1')
          ?.run_id,
      ).toBe(fixture.first.run.id)
      await expect(page.locator('.graph-inspector .evidence-context')).toContainText(
        `结果集 #${firstId}`,
      )
      await page
        .locator('.graph-inspector')
        .getByRole('button', { name: '返回对象', exact: true })
        .click()
      if (role === 'VIEWER') {
        await page.getByRole('button', { name: '历史图谱版本', exact: true }).click()
        await expect(history.getByRole('button', { name: '设为当前', exact: true })).toHaveCount(0)
        const token = await responseData<{ access_token: string }>(
          await page.request.post('/api/v1/auth/login', { data: identity.credentials.VIEWER }),
        )
        const denied = await page.request.post(`/api/v1/extraction/graph/${firstId}/switch`, {
          headers: { Authorization: `Bearer ${token.access_token}` },
        })
        expect(denied.status()).toBe(403)
        expect(await currentGraph(identity.api)).toEqual([secondId])
        await history.getByRole('button', { name: '关闭', exact: true }).click()
      } else {
        for (const [graph, run, name] of [
          [firstId, fixture.first.run.id, 'Synthetic person 001'],
          [secondId, second.run.id, 'Synthetic changed person'],
        ] as const) {
          await page.getByRole('button', { name: '历史图谱版本', exact: true }).click()
          await history
            .locator('li')
            .filter({ hasText: `图谱 #${graph} · 运行 #${run}` })
            .getByRole('button', { name: '设为当前', exact: true })
            .click()
          const switched = waitForApi(page, {
            path: `/extraction/graph/${graph}/switch`,
            method: 'POST',
          })
          await page.getByRole('button', { name: '确认', exact: true }).click()
          await responseData(await switched)
          expect(await currentGraph(identity.api)).toEqual([graph])
          await expectNodeIris(page, fixture.expectedIris)
          await chooseNode(page, fixture.iri('person', 1))
          await expect(page.locator('.graph-inspector h2')).toHaveText(name)
          const traced = waitForApi(page, { path: '/extraction/evidence/trace/entity' })
          await page
            .locator('.graph-inspector')
            .getByRole('button', { name: '追溯证据', exact: true })
            .click()
          const trace = await responseData<{
            graph_revision_id: number
            evidences: EvidenceItem[]
          }>(await traced)
          expect(trace.graph_revision_id).toBe(graph)
          expect(
            trace.evidences.find((item) => item.table_name === 'people' && item.row_key === '1'),
          ).toMatchObject({
            run_id: run,
            mapping_revision_id: fixture.mappingRevision,
            ontology_revision: 1,
          })
          await expect(page.locator('.graph-inspector')).toContainText(`结果集 #${graph}`)
          await page
            .locator('.graph-inspector')
            .getByRole('button', { name: '返回对象', exact: true })
            .click()
        }
      }
      // Failed candidates are located by their run identity; /runs returns the
      // retained current graph on failure, which must never be called a new result.
      mutateSyntheticSource(
        fixture.sourcePath,
        'DELETE FROM links; DELETE FROM bridge_in; DELETE FROM bridge_out; DELETE FROM participations; DELETE FROM people; DELETE FROM bridges; DELETE FROM places; DELETE FROM fusion_a; DELETE FROM fusion_b',
      )
      const failed = await startAuxiliaryRun(identity.api, fixture)
      expect(failed.run.status).toBe('FAILED')
      expect(await currentGraph(identity.api)).toEqual([secondId])
      const revisions = await getData<Array<{ id: number; run_id: number; publishable: boolean }>>(
        identity.api,
        '/extraction/graph/revisions?page=1&page_size=200',
      )
      const rejected = revisions.find((item) => item.run_id === failed.run.id)!
      expect(rejected).toMatchObject({ publishable: false })
      await page.getByRole('button', { name: '历史图谱版本', exact: true }).click()
      await expect(
        history
          .locator('li')
          .filter({ hasText: `图谱 #${rejected.id} · 运行 #${failed.run.id}` })
          .getByRole('button', { name: '设为当前', exact: true }),
      ).toHaveCount(0)
      await history.getByRole('button', { name: '关闭', exact: true }).click()
      if (role !== 'VIEWER') {
        const token = await responseData<{ access_token: string }>(
          await page.request.post('/api/v1/auth/login', { data: identity.credentials[role] }),
        )
        for (const invalid of [rejected.id, 2147483647]) {
          const denied = await page.request.post(`/api/v1/extraction/graph/${invalid}/switch`, {
            headers: { Authorization: `Bearer ${token.access_token}` },
          })
          expect(denied.ok()).toBe(false)
          expect((await denied.json()).code).toBe(
            invalid === rejected.id ? 'KG.VALIDATION_VIOLATION' : 'KG.RESOURCE_NOT_FOUND',
          )
          expect(await currentGraph(identity.api)).toEqual([secondId])
        }
      }
      await settleApi(page, evidence)
      await attachJson(info, 'history-independent-oracle', {
        role,
        firstId,
        secondId,
        firstName: 'Synthetic person 001',
        secondName: 'Synthetic changed person',
        pointerAfterView: secondId,
      })
    })

    test('test_real_neighborhood_hidden_bridge_isolates_and_shared_branch_collapse', async ({
      signedIn: page,
      graphCase: fixture,
      evidence,
    }, info) => {
      const p = (id: number) => fixture.iri('person', id)
      const b = fixture.iri('bridge', 1),
        place = fixture.iri('place', 1)
      await openGraph(page, fixture, { center: p(1) })
      await expectNodeIris(page, [p(1), p(2), b, place])
      const search = page.getByRole('combobox', {
        name: '按名称、实体 IRI、类型或源行键搜索',
        exact: true,
      })
      // Search outside the loaded neighborhood forces real center navigation.
      await search.fill('Synthetic person 064')
      await page
        .getByRole('option')
        .filter({ hasText: p(64) })
        .click()
      await expect(page).toHaveURL((url) => url.searchParams.get('center') === p(64))
      await expectNodeIris(page, [p(64), b])
      await search.fill('Synthetic person 001')
      await page
        .getByRole('option')
        .filter({ hasText: p(1) })
        .click()
      await expectNodeIris(page, [p(1), p(2), b, place])
      await page.getByRole('button', { name: '筛选与视图', exact: true }).click()
      await selectOption(page, '邻域深度', '2 度')
      await expectNodeIris(page, [p(1), p(2), p(3), p(4), p(64), b, place])
      await selectOption(page, '隐藏类型（展开前排除，不作为桥接点）', fixture.types.bridge.iri)
      await expectNodeIris(page, [p(1), p(2), p(3), p(4), place])
      await sheet(page, '筛选与视图').getByRole('button', { name: '清除筛选', exact: true }).click()
      await selectOption(page, '邻域深度', '1 度')
      await sheet(page, '筛选与视图').getByRole('button', { name: '关闭', exact: true }).click()
      await chooseNode(page, p(2))
      await page
        .locator('.graph-inspector')
        .getByRole('button', { name: '展开关联', exact: true })
        .click()
      await expectNodeIris(page, [p(1), p(2), p(3), p(4), b, place])
      await chooseNode(page, p(3))
      await page
        .locator('.graph-inspector')
        .getByRole('button', { name: '展开关联', exact: true })
        .click()
      await chooseNode(page, p(2))
      await page
        .locator('.graph-inspector')
        .getByRole('button', { name: '收起分支', exact: true })
        .click()
      await expectNodeIris(page, [p(1), p(2), p(3), p(4), b, place])
      await page.getByRole('button', { name: '按类型全图概览', exact: true }).click()
      await expectNodeIris(page, fixture.expectedIris)
      await expect(page.locator(`.node[data-iri="${p(63)}"]`)).toBeAttached()
      await selectOption(page, '形态', '本体模式图')
      const type = page.locator(
        `.node[data-iri="${fixture.types.person.iri}"], .mark-group[data-iri="${fixture.types.person.iri}"]`,
      )
      await type.focus()
      await type.press('Enter')
      await expect(page).toHaveURL((url) => url.searchParams.get('layout') === 'type_grid')
      await expectNodeIris(
        page,
        Array.from({ length: PERSON_COUNT }, (_, index) => p(index + 1)),
      )
      await settleApi(page, evidence)
      await attachJson(info, 'filter-oracle', {
        role,
        depth1: [p(1), p(2), b, place],
        depth2: [p(1), p(2), p(3), p(4), p(64), b, place],
        hiddenBridgeDepth2: [p(1), p(2), p(3), p(4), place],
        isolated: p(63),
      })
    })

    test('test_distinct_facts_associative_rows_and_layout_selection_cleanup', async ({
      signedIn: page,
      identity,
      graphCase: fixture,
      evidence,
    }, info) => {
      let graph = fixture.graph
      if (role !== 'VIEWER') {
        // Actual ASSOCIATIVE execution is a browser operation, not a seeded success.
        await page.goto(
          `/extraction?mapping=${fixture.mapping.id}&datasource=${fixture.source.id}&step=5`,
        )
        await page.locator('.namespace-field input').fill(fixture.model)
        const run = waitForApi(page, { path: '/extraction/runs', method: 'POST' })
        await page.getByRole('button', { name: '启动抽取', exact: true }).click()
        const result = await responseData<{
          run: { id: number; status: string }
          graph_revision: { id: number }
        }>(await run)
        expect(result.run.status).toBe('SUCCESS')
        graph = await getData<GraphView>(
          identity.api,
          `/extraction/graph-view?graph_revision_id=${result.graph_revision.id}`,
        )
        expect(graph.nodes.map((node) => node.iri).sort()).toEqual(fixture.expectedIris)
      } else {
        await page.goto(
          `/extraction?mapping=${fixture.mapping.id}&datasource=${fixture.source.id}&step=5`,
        )
        await expect(page.getByRole('button', { name: '启动抽取', exact: true })).toBeDisabled()
      }
      await openGraph(page, fixture, { graph: String(graph.graph_revision_id) })
      const links = graph.edges.filter(
        (edge) =>
          edge.predicate === fixture.relations.link.name &&
          edge.subject === fixture.iri('person', 1) &&
          edge.object_ === fixture.iri('person', 2),
      )
      expect(links).toHaveLength(2)
      expect(new Set(links.map((edge) => edge.id)).size).toBe(2)
      const chosen = [
        ...links,
        ...graph.edges.filter(
          (edge) =>
            edge.predicate === fixture.relations.link.name &&
            edge.object_ === fixture.iri('person', 1),
        ),
      ]
      for (const [index, fact] of chosen.entries()) {
        const edge = page.locator(`.edge-group[data-edge-key="DIRECT:${fact.id}"]`)
        if (index % 2) {
          await edge.focus()
          await edge.press('Enter')
        } else {
          await page.getByRole('button', { name: '适应视图', exact: true }).click()
          await clickFact(page, `DIRECT:${fact.id}`)
        }
        await expect(page.locator('.inspector-binding code')).toHaveText(`DIRECT:${fact.id}`)
        await expect(page.locator('.graph-inspector')).toContainText(fact.subject)
        await expect(page.locator('.graph-inspector')).toContainText(fact.predicate)
        await expect(page.locator('.graph-inspector')).toContainText(fact.object_)
      }
      const associations = graph.edges.filter(
        (edge) => edge.predicate === fixture.relations.participation.name,
      )
      expect(associations).toHaveLength(2)
      expect(associations.map((edge) => edge.props?.role).sort()).toEqual(
        PARTICIPATIONS.map((row) => row.role).sort(),
      )
      for (const { role: value, row: sourceRow } of PARTICIPATIONS) {
        const fact = associations.find((edge) => edge.props?.role === value)!
        expect(fact.subject).toBe(fixture.iri('person', 1))
        expect(fact.object_).toBe(fixture.iri('place', 1))
        const edge = page.locator(`.edge-group[data-edge-key="DIRECT:${fact.id}"]`)
        await edge.focus()
        await edge.press('Enter')
        await expect(page.locator('.inspector-binding code')).toHaveText(`DIRECT:${fact.id}`)
        await expect(page.locator('.graph-inspector')).toContainText(value)
        const trace = waitForApi(page, { path: '/extraction/evidence/trace' })
        await page
          .locator('.graph-inspector')
          .getByRole('button', { name: '追溯证据', exact: true })
          .click()
        const result = await responseData<{ graph_revision_id: number; evidences: EvidenceItem[] }>(
          await trace,
        )
        expect(result.graph_revision_id).toBe(graph.graph_revision_id)
        expect(result.evidences.map((item) => item.row_key).sort()).toEqual(['101', '102'])
        expect(result.evidences.find((item) => item.row_key === sourceRow)).toMatchObject({
          source_id: fixture.source.id,
          table_name: 'participations',
          columns: ['src', 'dst', 'role'],
        })
        await expect(page.locator('.graph-inspector')).toContainText(sourceRow)
        await page
          .locator('.graph-inspector')
          .getByRole('button', { name: '返回对象', exact: true })
          .click()
      }
      await selectOption(page, '形态', '本体模式图')
      await expect(page.locator('.graph-inspector')).toHaveCount(0)
      const aggregate = page.locator('.edge-group').first()
      await aggregate.focus()
      await aggregate.press('Enter')
      await expect(page.locator('.graph-inspector')).toContainText('聚合关系')
      await expect(
        page.locator('.graph-inspector').getByRole('button', { name: '追溯证据', exact: true }),
      ).toBeDisabled()
      await selectOption(page, '形态', '圆形打包图')
      await expect(page.locator('.graph-inspector')).toHaveCount(0)
      await settleApi(page, evidence)
      await attachJson(info, 'business-fact-identities', {
        role,
        associations,
        readLimit:
          'Each selection preserves its fact ID/role. Triple trace returns both independently selectable source rows; no fact_id trace contract exists.',
      })
    })

    test('test_viewport_minimap_legend_focus_and_responsive_drawers', async ({
      signedIn: page,
      graphCase: fixture,
      evidence,
    }, info) => {
      await openGraph(page, fixture)
      const writes: string[] = []
      page.on('request', (request) => {
        if (new URL(request.url()).pathname.startsWith('/api/v1/') && request.method() !== 'GET')
          writes.push(request.method() + ' ' + request.url())
      })
      const canvas = page.locator('.canvas-scroll')
      const box = await canvas.boundingBox()
      expect(box).not.toBeNull()
      const pointer = { x: box!.x + box!.width * 0.55, y: box!.y + box!.height * 0.8 }
      await page.mouse.move(pointer.x, pointer.y)
      const before = await camera(page)
      await page.mouse.wheel(47, 63)
      // SVG matrices expose float32 coordinates. A subpixel tolerance preserves
      // the exact wheel displacement contract without testing representation noise.
      await expect.poll(async () => (await camera(page)).x).toBeCloseTo(before.x - 47, 3)
      await expect.poll(async () => (await camera(page)).y).toBeCloseTo(before.y - 63, 3)
      expect((await camera(page)).scale).toBe(before.scale)
      for (const modifier of ['Control', 'Meta'] as const) {
        const old = await camera(page)
        const world = {
          x: (pointer.x - box!.x - old.x) / old.scale,
          y: (pointer.y - box!.y - old.y) / old.scale,
        }
        await page.keyboard.down(modifier)
        await page.mouse.wheel(0, -55)
        await page.keyboard.up(modifier)
        await expect.poll(async () => (await camera(page)).scale).toBeGreaterThan(old.scale)
        const next = await camera(page)
        expect((pointer.x - box!.x - next.x) / next.scale).toBeCloseTo(world.x, 1)
        expect((pointer.y - box!.y - next.y) / next.scale).toBeCloseTo(world.y, 1)
      }
      await page.mouse.move(box!.x + 12, box!.y + box!.height - 12)
      const dragStart = await camera(page)
      await page.mouse.down()
      await page.mouse.move(box!.x + 52, box!.y + box!.height - 32, { steps: 4 })
      await page.mouse.up()
      await expect.poll(async () => (await camera(page)).x).toBeCloseTo(dragStart.x + 40, 3)
      await expect.poll(async () => (await camera(page)).y).toBeCloseTo(dragStart.y - 20, 3)
      expect((await camera(page)).scale).toBe(dragStart.scale)
      await canvas.focus()
      await canvas.press('ArrowRight')
      const displaced = await camera(page)
      await page.getByRole('button', { name: '适应视图', exact: true }).click()
      const outside = await canvas.evaluate((host) => {
        const view = host.getBoundingClientRect()
        return [...host.querySelectorAll('.node-body')].filter((node) => {
          const bounds = node.getBoundingClientRect()
          return (
            bounds.left < view.left - 1 ||
            bounds.right > view.right + 1 ||
            bounds.top < view.top - 1 ||
            bounds.bottom > view.bottom + 1
          )
        }).length
      })
      expect(outside).toBe(0)
      await expect(page.getByRole('button', { name: '恢复视图', exact: true })).toBeEnabled()
      await page.getByRole('button', { name: '恢复视图', exact: true }).click()
      await expect.poll(() => camera(page)).toEqual(displaced)
      await page.getByRole('button', { name: '放大', exact: true }).click()
      await page.getByRole('button', { name: '缩小', exact: true }).click()
      await page.getByRole('button', { name: '小地图', exact: true }).click()
      await expect(page.locator('.minimap circle')).toHaveCount(fixture.expectedIris.length)
      await expect(page.locator('.minimap-panel')).toContainText('已加载范围')
      await page.locator('.minimap').click({ position: { x: 20, y: 20 } })
      await page.locator('.minimap').focus()
      await page.locator('.minimap').press('ArrowLeft')
      await page.locator('.minimap').press('Escape')
      await expect(page.locator('.minimap-panel')).toHaveCount(0)
      await expect(page.getByRole('button', { name: '小地图', exact: true })).toBeFocused()
      await page.getByRole('button', { name: '图例', exact: true }).click()
      await page.locator('.legend-panel').getByRole('button', { name: '关闭', exact: true }).click()
      await expect(page.getByRole('button', { name: '图例', exact: true })).toBeFocused()
      const node = await chooseNode(page, fixture.iri('person', 1))
      await page
        .locator('.graph-inspector')
        .getByRole('button', { name: '追溯证据', exact: true })
        .click()
      await page.keyboard.press('Escape')
      await expect(page.locator('.graph-inspector h2')).toHaveText('Synthetic person 001')
      await expect(
        page.locator('.graph-inspector').getByRole('button', { name: '追溯证据', exact: true }),
      ).toBeFocused()
      await page.keyboard.press('Escape')
      await expect(page.locator('.graph-inspector')).toHaveCount(0)
      await expect(node).toBeFocused()
      const focus = page.getByRole('button', { name: '焦点模式', exact: true })
      await focus.click()
      await expect(page.locator('.graph-page')).toHaveClass(/focus-mode/)
      await expect(page.locator('#graph-resources')).toHaveCount(0)
      await page.keyboard.press('Escape')
      await expect(page.locator('.graph-page')).not.toHaveClass(/focus-mode/)
      await expect(focus).toBeFocused()
      for (const width of [768, 767]) {
        await page.setViewportSize({ width, height: 960 })
        await page.getByRole('button', { name: '已加载实例', exact: true }).click()
        await page.getByRole('button', { name: '已加载实例', exact: true }).click()
        await page.getByRole('button', { name: '历史图谱版本', exact: true }).click()
        const history = sheet(page, '历史图谱版本')
        await expect(
          history.getByText(
            `图谱 #${fixture.first.graph_revision!.id} · 运行 #${fixture.first.run.id}`,
            { exact: true },
          ),
        ).toBeVisible()
        await page.keyboard.press('Escape')
        await expect(history).toHaveCount(0)
        await capture(
          page,
          info,
          evidence,
          `graph-business-${width}`,
          'Real graph; resources, history and focus boundary',
        )
      }
      expect(writes).toEqual([])
      await page.setViewportSize({ width: 1440, height: 960 })
      await openGraph(page, fixture, { center: fixture.iri('person', 1) })
      await page.getByRole('button', { name: '小地图', exact: true }).click()
      await expect(page.locator('.minimap circle')).toHaveCount(4)
      expect(fixture.expectedIris.length).toBe(69)
    })

    test('test_explicit_semantic_binding_and_template_role_contract', async ({
      signedIn: page,
      identity,
      graphCase: fixture,
      evidence,
    }, info) => {
      const property = fixture.types.person.iri + '/moment'
      const frozenContents = await getData(
        identity.api,
        `/ontologies/${fixture.ontology.id}/revisions/1/contents`,
      )
      await openGraph(page, fixture)
      await selectOption(page, '形态', '时间轴')
      await expect(page.locator('.canvas-area')).toContainText('尚未配置当前视图的语义字段')
      await page.getByRole('button', { name: '筛选与视图', exact: true }).click()
      const settings = sheet(page, '筛选与视图')
      await settings.getByText('视图语义配置', { exact: true }).click()
      await selectOption(page, '时间属性', property)
      await expect(settings.getByRole('combobox', { name: '时间属性', exact: true })).toHaveValue(
        new RegExp(property),
      )
      await selectOption(page, '邻域深度', '2 度')
      await selectOption(page, '隐藏类型（展开前排除，不作为桥接点）', fixture.types.bridge.iri)
      const name = `Synthetic template ${fixture.source.id} ${role}`
      let saved: ViewTemplate
      if (role === 'VIEWER') {
        await expect(
          settings.getByRole('button', { name: '保存当前视图', exact: true }),
        ).toHaveCount(0)
        saved = await post<ViewTemplate>(identity.api, '/view-templates', {
          name_i18n: { 'zh-CN': name },
          ontology_id: fixture.ontology.id,
          ontology_revision: 1,
          layout_id: 'timeline',
          config: {
            semantic_version: 1,
            time_property_iri: property,
            depth: 2,
            excluded_types: [fixture.types.bridge.iri],
          },
        })
      } else {
        await settings.getByPlaceholder('输入模板名称', { exact: true }).fill(name)
        const created = waitForApi(page, { path: '/view-templates', method: 'POST' })
        await settings.getByRole('button', { name: '保存当前视图', exact: true }).click()
        const response = await created
        expect(response.request().postDataJSON()).toMatchObject({
          ontology_id: fixture.ontology.id,
          ontology_revision: 1,
          layout_id: 'timeline',
          config: {
            semantic_version: 1,
            time_property_iri: property,
            depth: 2,
            excluded_types: [fixture.types.bridge.iri],
          },
        })
        saved = await responseData<ViewTemplate>(response)
      }
      await settings.getByRole('button', { name: '关闭', exact: true }).click()
      await selectOption(page, '形态', '力导向网络')
      await page.getByRole('button', { name: '筛选与视图', exact: true }).click()
      const applicable = waitForApi(page, { path: `/view-templates/${saved.id}/applicable` })
      await selectOption(page, '视图模板', name)
      const eligibility = await applicable
      expect(new URL(eligibility.url()).searchParams.get('ontology_revision')).toBe('1')
      await responseData(eligibility)
      await expect(page).toHaveURL(
        (url) =>
          url.searchParams.get('template') === String(saved.id) &&
          url.searchParams.get('layout') === 'timeline',
      )
      await settings.getByRole('button', { name: '关闭', exact: true }).click()
      await page.reload()
      await expect(page.getByRole('combobox', { name: '形态', exact: true })).toHaveValue('时间轴')
      await page.getByRole('button', { name: '筛选与视图', exact: true }).click()
      await settings.getByText('视图语义配置', { exact: true }).click()
      await expect(settings.getByRole('combobox', { name: '时间属性', exact: true })).toHaveValue(
        new RegExp(property),
      )
      await expect(settings.getByRole('combobox', { name: '邻域深度', exact: true })).toHaveValue(
        '2 度',
      )
      await expect(
        settings.getByRole('button', {
          name: `清空: ${fixture.types.bridge.iri} (1)`,
          exact: true,
        }),
      ).toBeVisible()
      if (role === 'VIEWER') {
        await expect(
          settings.getByRole('button', { name: '删除当前模板', exact: true }),
        ).toHaveCount(0)
      } else {
        await settings.getByRole('button', { name: '删除当前模板', exact: true }).click()
        const removed = waitForApi(page, { path: `/view-templates/${saved.id}`, method: 'DELETE' })
        await page.getByRole('button', { name: '确认', exact: true }).click()
        await responseData(await removed)
        await expect(page).toHaveURL((url) => !url.searchParams.has('template'))
        const after = await getData<GraphView>(
          identity.api,
          `/extraction/graph-view?graph_revision_id=${fixture.first.graph_revision!.id}`,
        )
        expect(after).toEqual(fixture.graph)
        expect(
          await getData(identity.api, `/ontologies/${fixture.ontology.id}/revisions/1/contents`),
        ).toEqual(frozenContents)
      }
      await settings.getByRole('button', { name: '关闭', exact: true }).click()
      // Create a distinct old-version template, then advance only this Synthetic
      // ontology. Old graph and template must retain r1 and reject applicability.
      const staleName = name + ' stale'
      const staleTemplate = await post<ViewTemplate>(identity.api, '/view-templates', {
        name_i18n: { 'zh-CN': staleName },
        ontology_id: fixture.ontology.id,
        ontology_revision: 1,
        layout_id: 'timeline',
        config: { semantic_version: 1, time_property_iri: property },
      })
      const current = await getData<{ current_revision: number; edit_revision: number }>(
        identity.api,
        `/ontologies/${fixture.ontology.id}`,
      )
      await responseData(
        await identity.api.put(`/api/v1/ontologies/${fixture.ontology.id}`, {
          data: {
            if_match: current.current_revision,
            if_edit_match: current.edit_revision,
            label_i18n: { 'zh-CN': 'Synthetic 图谱本体 r2' },
          },
        }),
      )
      await post(identity.api, `/ontologies/${fixture.ontology.id}/publish`)
      if (role === 'VIEWER')
        evidence.allowedFailures.push({
          path: `/api/v1/view-templates/${saved.id}/applicable`,
          method: 'GET',
          status: 409,
        })
      await page.reload()
      await page.getByRole('button', { name: '筛选与视图', exact: true }).click()
      await settings.getByRole('combobox', { name: '视图模板', exact: true }).click()
      const staleOption = page.getByRole('option').filter({ hasText: staleName })
      await expect(staleOption).toHaveAttribute('data-disabled', '')
      await page.keyboard.press('Escape')
      await expect(page).toHaveURL(
        (url) => url.searchParams.get('template') !== String(staleTemplate.id),
      )
      await settings.getByText('视图语义配置', { exact: true }).click()
      await expect(settings).toContainText('本体版本已变化，此模板不可应用。')
      if (role !== 'VIEWER')
        await expect(
          settings.getByRole('button', { name: '保存当前视图', exact: true }),
        ).toBeDisabled()
      await settleApi(page, evidence)
      await attachJson(info, 'template-oracle', {
        role,
        property,
        ontology: fixture.ontology.id,
        revision: 1,
        layout: 'timeline',
        excluded: fixture.types.bridge.iri,
        limits: 'Same-name inherited-field cases remain unmapped.',
      })
    })

    test('test_path_validation_bounded_reachability_and_fixed_result', async ({
      signedIn: page,
      graphCase: fixture,
    }, info) => {
      await openGraph(page, fixture)
      await page.getByRole('button', { name: '关系路径', exact: true }).click()
      const path = sheet(page, '关系路径')
      const requests: string[] = []
      page.on('request', (request) => {
        if (new URL(request.url()).pathname.endsWith('/path')) requests.push(request.url())
      })
      await path.getByRole('button', { name: '查找路径', exact: true }).click()
      await expect(path.locator('[aria-invalid="true"]').first()).toBeVisible()
      expect(requests).toEqual([])
      await path.getByLabel(/起点 IRI 此项必填/, { exact: true }).fill('x'.repeat(641))
      await path.getByLabel(/终点 IRI 此项必填/, { exact: true }).fill(fixture.iri('person', 5))
      await path.getByRole('button', { name: '查找路径', exact: true }).click()
      expect(requests).toEqual([])
      await path.getByLabel(/起点 IRI 此项必填/, { exact: true }).fill(fixture.iri('person', 1))
      await path.getByRole('spinbutton', { name: '最大跳数 此项必填', exact: true }).fill('')
      await path.getByRole('button', { name: '查找路径', exact: true }).click()
      expect(requests).toEqual([])
      await path.getByLabel(/起点 IRI 此项必填/, { exact: true }).fill(fixture.iri('person', 1))
      for (const [to, hops, found, nodes] of [
        [5, 2, false, []],
        [5, 3, true, [1, 2, 4, 5]],
        [63, 6, false, []],
      ] as const) {
        await path.getByLabel(/终点 IRI 此项必填/, { exact: true }).fill(fixture.iri('person', to))
        await path
          .getByRole('spinbutton', { name: '最大跳数 此项必填', exact: true })
          .fill(String(hops))
        const response = waitForApi(page, {
          path: `/extraction/graph/${fixture.first.graph_revision!.id}/path`,
        })
        await path.getByRole('button', { name: '查找路径', exact: true }).click()
        expect(await responseData<GraphPath>(await response)).toMatchObject({
          graph_revision_id: fixture.first.graph_revision!.id,
          from_iri: fixture.iri('person', 1),
          to_iri: fixture.iri('person', to),
          max_hops: hops,
          found,
          nodes: nodes.map((id) => fixture.iri('person', id)),
        })
        if (found)
          await expect(path.locator('.path-list li')).toHaveText(
            nodes.map((id) => fixture.iri('person', id)),
          )
        else await expect(path.getByText('未在最大跳数内找到路径', { exact: true })).toBeVisible()
      }
      await attachJson(info, 'path-oracle', {
        role,
        path: [1, 2, 4, 5],
        maxHops: [2, 3, 6],
        isolated: 63,
        limitation: 'No derived edges are manufactured; derived participation remains a gap.',
      })
    })

    test('test_diff_matrix_and_centrality_use_explicit_loaded_scope', async ({
      signedIn: page,
      identity,
      graphCase: fixture,
    }, info) => {
      mutateSyntheticSource(
        fixture.sourcePath,
        "UPDATE people SET name='Synthetic diff change' WHERE id=1; DELETE FROM people WHERE id=63; INSERT INTO people VALUES(66,'Synthetic added',0,NULL,'2024-02-01',30,100); DELETE FROM links WHERE id=18",
      )
      const second = await startAuxiliaryRun(identity.api, fixture)
      expect(second.run.status).toBe('SUCCESS')
      await openGraph(page, fixture)
      await page.getByRole('button', { name: '筛选与视图', exact: true }).click()
      await page.getByRole('button', { name: '版本差异', exact: true }).click()
      const diff = sheet(page, '版本差异')
      await diff
        .getByRole('spinbutton', { name: '基准结果集 此项必填', exact: true })
        .fill(String(fixture.first.graph_revision!.id))
      await diff
        .getByRole('spinbutton', { name: '目标结果集 此项必填', exact: true })
        .fill(String(second.graph_revision!.id))
      await diff.getByRole('button', { name: '计算差异', exact: true }).click()
      await expect(diff).toContainText('实体 +1/−1，修改 1；事实 +0/−1')
      await expect(diff.locator('.diff-list li.added')).toContainText(fixture.iri('person', 66))
      await expect(diff.locator('.diff-list li.removed').first()).toContainText(
        fixture.iri('person', 63),
      )
      await expect(diff.locator('.diff-list')).toContainText('Synthetic diff change')
      await diff.getByRole('button', { name: '关闭', exact: true }).click()
      await page.getByRole('button', { name: '筛选与视图', exact: true }).click()
      await expect(sheet(page, '筛选与视图')).toContainText(
        '矩阵、中心性、事实表和导出使用当前显示范围，不能据此推断全图统计。',
      )
      await page.getByRole('button', { name: '邻接矩阵', exact: true }).click()
      const matrix = sheet(page, '邻接矩阵')
      const types = Object.values(fixture.types)
        .map((type) => type.iri)
        .sort()
      for (const from of types) {
        const row = matrix.locator(`tr[data-row-key="${from}"]`)
        for (const [index, to] of types.entries()) {
          const count =
            from === fixture.types.person.iri
              ? to === fixture.types.person.iri
                ? 8
                : to === fixture.types.bridge.iri
                  ? 1
                  : to === fixture.types.place.iri
                    ? 2
                    : 0
              : from === fixture.types.bridge.iri && to === fixture.types.person.iri
                ? 1
                : 0
          await expect(row.getByRole('cell').nth(index + 1)).toHaveText(String(count))
        }
      }
      await matrix.getByRole('button', { name: '关闭', exact: true }).click()
      await page.getByRole('button', { name: '筛选与视图', exact: true }).click()
      await page.getByRole('button', { name: '中心性排行', exact: true }).click()
      const centrality = sheet(page, '中心性排行')
      const top = centrality.locator(`tr[data-row-key="${fixture.iri('person', 1)}"]`)
      await expect(top.getByRole('cell').nth(1)).toHaveText('2')
      await expect(top.getByRole('cell').nth(2)).toHaveText('6')
      await expect(top.getByRole('cell').nth(3)).toHaveText('8')
      await top.getByRole('button', { name: '打开', exact: true }).click()
      await expect(page.locator('.graph-inspector .object-iri')).toHaveText(
        fixture.iri('person', 1),
      )
      await attachJson(info, 'analysis-oracle', {
        role,
        diff: { added: 66, removed: 63, modified: 1, factsRemoved: [4, 5] },
        degreePerson1: { in: 2, out: 6, total: 8 },
        limitation: 'Truncation branch is not exercised by this 69-node graph.',
      })
    })

    test('test_downloads_are_independent_svg_png_and_raw_node_csv', async ({
      signedIn: page,
      graphCase: fixture,
      evidence,
    }, info) => {
      const exported: Record<string, string> = {}
      const independent = await page.context().browser()!.newPage()
      try {
        for (const theme of ['light', 'dark']) {
          await page.evaluate((value) => localStorage.setItem('kg-theme-mode', value), theme)
          await openGraph(page, fixture)
          await page.getByRole('button', { name: '筛选与视图', exact: true }).click()
          await expect(sheet(page, '筛选与视图')).toContainText('导出使用当前显示范围')
          for (const format of ['SVG', 'PNG', '节点 CSV']) {
            await page.getByRole('button', { name: '导出', exact: true }).click()
            const downloaded = page.waitForEvent('download')
            await page
              .getByText('导出' + (format === '节点 CSV' ? format : ' ' + format), { exact: true })
              .click()
            const download = await downloaded
            expect(await download.failure()).toBeNull()
            const file = await download.path()
            expect(file).not.toBeNull()
            const bytes = readFileSync(file!)
            expect(bytes.byteLength).toBeGreaterThan(100)
            await info.attach(`graph-${theme}-${format}`, {
              path: file!,
              contentType:
                format === 'SVG' ? 'image/svg+xml' : format === 'PNG' ? 'image/png' : 'text/csv',
            })
            if (format === 'SVG' || format === 'PNG') {
              if (format === 'PNG')
                expect(bytes.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a')
              else {
                expect(bytes.toString('utf8')).toContain(fixture.iri('person', 1))
                exported[theme] = bytes.toString('utf8')
                // Unused custom-property declarations may remain in the clone.
                // Check actual paint/text properties in a document with no app CSS.
                const paint = [
                  'fill',
                  'stroke',
                  'stroke-width',
                  'opacity',
                  'font-size',
                  'font-weight',
                ]
                const sourcePaint = await page
                  .locator('.canvas-scroll svg')
                  .first()
                  .evaluate(
                    (svg, properties) =>
                      [svg, ...svg.querySelectorAll('*')].map((node) => {
                        const style = getComputedStyle(node)
                        return properties.map((property) => style.getPropertyValue(property))
                      }),
                    paint,
                  )
                await independent.setContent(exported[theme]!)
                const standalonePaint = await independent
                  .locator('svg')
                  .first()
                  .evaluate(
                    (svg, properties) =>
                      [svg, ...svg.querySelectorAll('*')].map((node) => {
                        const style = getComputedStyle(node)
                        return properties.map((property) => style.getPropertyValue(property))
                      }),
                    paint,
                  )
                expect(standalonePaint).toEqual(sourcePaint)
                await info.attach(`graph-${theme}-standalone`, {
                  body: await independent.screenshot(),
                  contentType: 'image/png',
                })
              }
              await independent.setContent(
                `<img alt="Synthetic exported graph" src="data:image/${format === 'SVG' ? 'svg+xml' : 'png'};base64,${bytes.toString('base64')}">`,
              )
              const dimensions = await independent
                .locator('img')
                .evaluate(async (image: HTMLImageElement) => {
                  await image.decode()
                  return { width: image.naturalWidth, height: image.naturalHeight }
                })
              expect(dimensions.width).toBeGreaterThan(0)
              expect(dimensions.height).toBeGreaterThan(0)
            } else {
              const rows = bytes
                .toString('utf8')
                .replace(/^\uFEFF/, '')
                .trim()
                .split(/\r?\n/)
              expect(bytes.subarray(0, 3).toString('hex')).toBe('efbbbf')
              expect(rows).toHaveLength(fixture.expectedIris.length + 1)
              expect(rows[0]).toBe('"iri","type_iri","row_key"')
              const expectedRows = fixture.expectedIris.map((iri) => {
                const slash = iri.lastIndexOf('/'),
                  key = iri.slice(slash + 1)
                return `"${iri}","${iri.slice(0, slash)}","${key === 'F1' ? '1' : key === 'F2' ? '2' : key}"`
              })
              expect(rows.slice(1).sort()).toEqual(expectedRows.sort())
            }
          }
        }
        expect(exported.light).not.toBe(exported.dark)
        let failuresDownloaded = 0
        page.on('download', () => failuresDownloaded++)
        await page.evaluate(() => {
          HTMLCanvasElement.prototype.toBlob = (callback) => callback(null)
        })
        await page.getByRole('button', { name: '导出', exact: true }).click()
        await page.getByText('导出 PNG', { exact: true }).click()
        await expect(page.locator('.graph-message [role="alert"]')).toBeVisible()
        expect(failuresDownloaded).toBe(0)
        await settleApi(page, evidence)
      } finally {
        await independent.close()
      }
    })

    test('test_remote_ledger_windows_sort_search_and_return_context', async ({
      signedIn: page,
      graphCase: fixture,
    }, info) => {
      const kbReturn = '/knowledge-bases/1/search?q=Synthetic&mode=hybrid&page=2'
      const context = {
        graph: String(fixture.first.graph_revision!.id),
        q: 'Synthetic person',
        size: '25',
        sort: '-iri',
        page: '1',
        kbReturn,
      }
      const expected = fixture.expectedIris
        .filter((iri) => iri.startsWith(fixture.types.person.iri + '/'))
        .sort()
        .reverse()
      await page.goto('/graph/entities?' + new URLSearchParams(context))
      const rows = page.locator('tr[data-row-key]')
      await expect(rows).toHaveCount(25)
      await expect(page.getByTestId('pagination-total')).toContainText('65')
      await expect
        .poll(() => rows.locator('.entity-cell small').allTextContents())
        .toEqual(expected.slice(0, 25))
      await page.getByRole('button', { name: '下一页', exact: true }).click()
      await expect(page).toHaveURL((url) => url.searchParams.get('page') === '2')
      await expect(rows).toHaveCount(25)
      await expect
        .poll(() => rows.locator('.entity-cell small').allTextContents())
        .toEqual(expected.slice(25, 50))
      await rows.first().locator('.entity-cell').click()
      await expect(page.locator('.entity-identity')).toContainText(
        `#${fixture.first.graph_revision!.id}`,
      )
      const link = page.getByRole('link', { name: '返回列表位置', exact: true })
      await link.click()
      await expect(page).toHaveURL((url) =>
        Object.entries({ ...context, page: '2' }).every(
          ([key, value]) => url.searchParams.get(key) === value,
        ),
      )
      await page.locator('main').getByRole('button', { name: '证据追溯', exact: true }).click()
      await expect(page).toHaveURL((url) =>
        Object.entries({ ...context, page: '2' }).every(
          ([key, value]) => url.searchParams.get(key) === value,
        ),
      )
      await page.locator('main').getByRole('button', { name: '实体实例', exact: true }).click()
      await selectOption(page, '排序', 'IRI 升序')
      await expect
        .poll(() => rows.locator('.entity-cell small').allTextContents())
        .toEqual([...expected].reverse().slice(0, 25))
      await page.locator('.ui-pagination select').selectOption('50')
      await expect(rows).toHaveCount(50)
      await expect
        .poll(() => rows.locator('.entity-cell small').allTextContents())
        .toEqual([...expected].reverse().slice(0, 50))
      await page.getByRole('button', { name: '重置条件', exact: true }).click()
      await expect(rows).toHaveCount(50)
      await expect(page.getByTestId('pagination-total')).toContainText('69')
      await attachJson(info, 'ledger-oracle', {
        role,
        expectedPersonCount: PERSON_COUNT,
        descendingPage2: expected.slice(25, 50),
        allCount: fixture.expectedIris.length,
        limitation:
          'Pinned product has no type-filter control and does not preserve a type parameter; S3/E3 remain partial.',
      })
    })

    test('test_detail_zero_null_tabs_and_two_kinds_of_frozen_source_chain', async ({
      signedIn: page,
      graphCase: fixture,
    }, info) => {
      const graph = fixture.first.graph_revision!.id,
        iri = fixture.iri('person', 1)
      const kbReturn = '/knowledge-bases/1/search?q=Synthetic&mode=hybrid'
      await page.goto(
        `/graph/entities/${encodeURIComponent(iri)}?` +
          new URLSearchParams({ graph: String(graph), kbReturn }),
      )
      const attrs = page.locator('.detail-content tr[data-row-key]')
      await expect(
        attrs
          .filter({ has: page.getByRole('cell', { name: 'zero', exact: true }) })
          .getByRole('cell')
          .nth(1),
      ).toHaveText('0')
      await expect(
        attrs
          .filter({ has: page.getByRole('cell', { name: 'nothing', exact: true }) })
          .getByRole('cell')
          .nth(1),
      ).toHaveText('null')
      await page.getByRole('tab', { name: '出边', exact: true }).click()
      await expect(page.locator('.detail-content tr[data-row-key]')).toHaveCount(6)
      for (const participation of PARTICIPATIONS)
        await expect(
          page.getByRole('cell').filter({ hasText: 'role=' + participation.role }),
        ).toHaveCount(1)
      const relationRow = page
        .locator('.detail-content tr[data-row-key]')
        .filter({ hasText: 'role=Synthetic lead' })
      const relationLink = relationRow.getByRole('link', { name: '追溯证据', exact: true })
      const target = new URL((await relationLink.getAttribute('href'))!, 'http://localhost')
      expect(Object.fromEntries(target.searchParams)).toMatchObject({
        graph: String(graph),
        subject: iri,
        predicate: fixture.relations.participation.name,
        object: fixture.iri('place', 1),
        kbReturn,
      })
      const traced = waitForApi(page, { path: '/extraction/evidence/trace' })
      await relationLink.click()
      const result = await responseData<{ evidences: EvidenceItem[] }>(await traced)
      expect(result.evidences).toHaveLength(2)
      for (const participation of PARTICIPATIONS) {
        const item = result.evidences.find((row) => row.row_key === participation.row)!
        await assertChain(page, fixture, item, {
          table: 'participations',
          row: participation.row,
          fields: ['src', 'dst', 'role'],
          run: fixture.first.run.id,
        })
      }
      await page.getByRole('link', { name: '返回对象', exact: true }).click()
      await page.getByRole('tab', { name: '入边', exact: true }).click()
      await expect(page.locator('.detail-content tr[data-row-key]')).toHaveCount(2)
      await page.getByRole('tab', { name: '派生边', exact: true }).click()
      await expect(page.locator('.detail-content')).toContainText(
        '派生边仅用于查询加速，不计入事实数量',
      )
      await expect(
        page.locator('.detail-content').getByRole('link', { name: '追溯证据', exact: true }),
      ).toHaveCount(0)
      const entityTrace = waitForApi(page, { path: '/extraction/evidence/trace/entity' })
      await page.getByRole('tab', { name: '证据追溯', exact: true }).click()
      // Trace may already be loaded by this detail's independent evidence read.
      await page.getByRole('button', { name: '刷新', exact: true }).first().click()
      const entity = await responseData<{ evidences: EvidenceItem[] }>(await entityTrace)
      const item = entity.evidences.find(
        (row) => row.table_name === 'people' && row.predicate === '_entity_attrs',
      )!
      expect(item).toMatchObject({
        subject: iri,
        object: iri,
        source_id: fixture.source.id,
        table_name: 'people',
        row_key: '1',
      })
      await page
        .locator(`.detail-content tr[data-row-key="${item.id}"]`)
        .getByRole('button', { name: '查看链', exact: true })
        .click()
      await expect(page).toHaveURL(
        (url) =>
          url.searchParams.get('iri') === iri &&
          url.searchParams.get('evidence') === String(item.id) &&
          url.searchParams.get('graph') === String(graph),
      )
      await assertChain(page, fixture, item, {
        table: 'people',
        row: '1',
        fields: ['name', 'zero', 'nothing', 'moment', 'lat', 'lon'],
        run: fixture.first.run.id,
      })
      await expect(
        page.locator('.chain-card').getByRole('link', { name: '导出冻结本体快照', exact: true }),
      ).toHaveAttribute('href', `/ontology/export?ontology=${fixture.ontology.id}&revision=1`)
      await expect(page.getByRole('link', { name: '返回知识库检索', exact: true })).toHaveAttribute(
        'href',
        kbReturn,
      )
      await page
        .locator('.chain-card')
        .getByRole('link', { name: '导出冻结本体快照', exact: true })
        .click()
      await expect(page).toHaveURL(
        (url) =>
          url.searchParams.get('ontology') === String(fixture.ontology.id) &&
          url.searchParams.get('revision') === '1',
      )
      await expect(page.getByRole('spinbutton', { name: '发布版本', exact: true })).toHaveValue('1')
      const downloaded = page.waitForEvent('download')
      const exported = page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname === `/api/v1/ontologies/${fixture.ontology.id}/export`,
      )
      await page.getByRole('button', { name: '下载文件', exact: true }).click()
      const exportResponse = await exported
      expect(exportResponse.ok()).toBe(true)
      expect(new URL(exportResponse.url()).searchParams.get('revision')).toBe('1')
      const download = await downloaded
      expect(download.suggestedFilename()).toMatch(/-r1\.ttl$/)
      expect(await download.failure()).toBeNull()
      const file = await download.path()
      const turtle = readFileSync(file!, 'utf8')
      for (const type of Object.values(fixture.types)) expect(turtle).toContain(type.iri)
      expect(turtle).toContain(fixture.types.person.iri + '/moment')
      await info.attach('frozen-ontology-r1', { path: file!, contentType: 'text/turtle' })
      await attachJson(info, 'frozen-source-oracle', {
        role,
        source: fixture.source.id,
        table: 'people',
        row: '1',
        fields: ['name', 'zero', 'nothing', 'moment', 'lat', 'lon'],
        relationRows: PARTICIPATIONS,
        graph,
        run: fixture.first.run.id,
        mapping: fixture.mappingRevision,
        ontologyRevision: 1,
      })
    })

    test('test_evidence_modes_validation_reverse_result_and_missing_fact', async ({
      signedIn: page,
      graphCase: fixture,
    }, info) => {
      await page.goto('/graph/evidence')
      const form = page.locator('.workspace-panel')
      const reads: string[] = []
      page.on('request', (request) => {
        if (new URL(request.url()).pathname.includes('/evidence/trace')) reads.push(request.url())
      })
      await form.getByRole('button', { name: '追溯证据', exact: true }).click()
      await expect(form.locator('[aria-invalid="true"]').first()).toBeVisible()
      expect(reads).toEqual([])
      await form.getByLabel(/IRI 此项必填/, { exact: true }).fill(fixture.iri('person', 1))
      await form.getByRole('button', { name: '追溯证据', exact: true }).click()
      await expect(page.locator('.evidence-readout').first()).toContainText(
        `结果集 #${fixture.first.graph_revision!.id}`,
      )
      await form.getByRole('radio', { name: '按事实', exact: true }).click()
      await form.getByRole('button', { name: '追溯证据', exact: true }).click()
      const before = reads.length
      await form.getByLabel(/主体 此项必填/, { exact: true }).fill(fixture.iri('person', 1))
      await form
        .getByLabel(/谓词 此项必填/, { exact: true })
        .fill(fixture.relations.participation.name)
      await form.getByLabel(/客体 此项必填/, { exact: true }).fill(fixture.iri('place', 1))
      const factTrace = waitForApi(page, { path: '/extraction/evidence/trace' })
      await form.getByRole('button', { name: '追溯证据', exact: true }).click()
      const factResponse = await factTrace
      expect(new URL(factResponse.url()).searchParams.get('subject')).toBe(fixture.iri('person', 1))
      expect(new URL(factResponse.url()).searchParams.get('predicate')).toBe(
        fixture.relations.participation.name,
      )
      expect(new URL(factResponse.url()).searchParams.get('object')).toBe(fixture.iri('place', 1))
      expect(
        (await responseData<{ evidences: EvidenceItem[] }>(factResponse)).evidences
          .map((item) => item.row_key)
          .sort(),
      ).toEqual(['101', '102'])
      expect(reads.length).toBe(before + 1)
      await form
        .getByLabel(/谓词 此项必填/, { exact: true })
        .fill('https://example.org/SyntheticUnknownPredicate')
      await form.getByRole('button', { name: '追溯证据', exact: true }).click()
      await expect(
        page.getByText('没有来源证据，不能认定该事实已具备完整追溯链。', { exact: true }),
      ).toBeVisible()
      await page.goto('/graph/evidence') // Reverse deliberately has no graph parameter.
      await form.getByRole('radio', { name: '按来源行反查', exact: true }).click()
      await form.getByRole('button', { name: '追溯证据', exact: true }).click()
      await expect(form.locator('[aria-invalid="true"]').first()).toBeVisible()
      await form
        .getByRole('spinbutton', { name: '数据源 ID 此项必填', exact: true })
        .fill(String(fixture.source.id))
      await form.getByLabel(/来源表 此项必填/, { exact: true }).fill('participations')
      await form.getByLabel(/行键 此项必填/, { exact: true }).fill('101')
      const reverse = waitForApi(page, { path: '/extraction/evidence/trace/reverse' })
      await form.getByRole('button', { name: '追溯证据', exact: true }).click()
      const response = await reverse
      expect(new URL(response.url()).searchParams.has('graph_revision_id')).toBe(false)
      expect(await responseData<{ graph_revision_id: number }>(response)).toMatchObject({
        graph_revision_id: fixture.first.graph_revision!.id,
      })
      await expect(page.locator('.reverse-facts')).toContainText(fixture.iri('person', 1))
      await expect(page.locator('.reverse-facts')).toContainText(fixture.iri('place', 1))
      const returned = page.locator('.reverse-entities a').first()
      await expect(returned).toHaveAttribute(
        'href',
        new RegExp(`graph=${fixture.first.graph_revision!.id}`),
      )
      await returned.click()
      await expect(page.locator('.entity-identity')).toContainText(
        `#${fixture.first.graph_revision!.id}`,
      )
      await attachJson(info, 'reverse-oracle', {
        role,
        source: fixture.source.id,
        table: 'participations',
        row: '101',
        expectedGraph: fixture.first.graph_revision!.id,
        limitation:
          'Missing fact returns no evidence; UI wording is asserted without relabeling it complete.',
      })
    })

    test('test_fusion_uses_frozen_candidates_after_source_changes', async ({
      signedIn: page,
      identity,
      graphCase: fixture,
    }, info) => {
      const iri = fixture.iri('fusion', 'F1')
      const url = (graph: number) =>
        '/graph/evidence?' +
        new URLSearchParams({
          iri,
          graph: String(graph),
          kbReturn: '/knowledge-bases/1/search?q=Synthetic',
        })
      await page.goto(
        `/graph/entities/${encodeURIComponent(iri)}?graph=${fixture.first.graph_revision!.id}`,
      )
      await page.getByRole('tab', { name: '融合解释（G-29）', exact: true }).click()
      await expect(page.locator('.detail-content')).toContainText('来源数：1，来源行数：2')
      for (const table of ['fusion_a', 'fusion_b'])
        await expect(
          page.locator('.detail-content').getByRole('cell', { name: table, exact: true }),
        ).toBeVisible()
      await page
        .getByRole('link', { name: '证据溯源链（事实 → 来源行 → 运行 → 冻结版本）', exact: true })
        .click()
      await expect(page).toHaveURL(
        (target) =>
          target.searchParams.get('iri') === iri &&
          target.searchParams.get('graph') === String(fixture.first.graph_revision!.id),
      )
      const fusion = page
        .getByTestId('fusion-attribute')
        .filter({ has: page.getByRole('heading', { name: 'name', exact: true }) })
      await expect(fusion).toContainText('Synthetic First')
      await expect(fusion).toContainText('Synthetic Second')
      const candidates = fusion.locator('tbody tr')
      await expect(candidates).toHaveCount(2)
      await expect(candidates.first().getByRole('cell').nth(1)).toHaveText('1')
      await expect(candidates.nth(1).getByRole('cell').nth(1)).toHaveText('2')
      await expect(candidates.first().getByRole('cell').nth(2)).toHaveText('"  Synthetic First  "')
      await expect(candidates.first().getByRole('cell').nth(3)).toHaveText(
        '"Mapped:  Synthetic First  "',
      )
      await expect(fusion).toContainText('来源优先级')
      mutateSyntheticSource(
        fixture.sourcePath,
        "UPDATE fusion_a SET name='Synthetic Updated' WHERE code='F1'",
      )
      const second = await startAuxiliaryRun(identity.api, fixture)
      expect(second.run.status).toBe('SUCCESS')
      await page.goto(url(second.graph_revision!.id))
      await expect(fusion).toContainText('Synthetic Updated')
      await page.goto(url(fixture.first.graph_revision!.id))
      await expect(fusion).toContainText('Synthetic First')
      await expect(fusion).not.toContainText('Synthetic Updated')
      await expect(page.getByTestId('fusion-evidence')).toContainText(String(fixture.first.run.id))
      await expect(page.getByRole('link', { name: '返回知识库检索', exact: true })).toHaveAttribute(
        'href',
        '/knowledge-bases/1/search?q=Synthetic',
      )
      await page.goto(
        '/graph/evidence?' +
          new URLSearchParams({
            iri: fixture.iri('person', 1),
            graph: String(fixture.first.graph_revision!.id),
            kbReturn: 'https://example.org/untrusted',
          }),
      )
      await expect(page.getByRole('link', { name: '返回知识库检索', exact: true })).toHaveCount(0)
      await expect(page.getByTestId('fusion-evidence')).toContainText(
        '旧运行未保存属性候选值与选值理由（LEGACY）。不从当前数据补造历史证据。',
      )
      await expect(page.getByTestId('fusion-attribute')).toHaveCount(0)
      await attachJson(info, 'fusion-oracle', {
        role,
        firstInput: '  Synthetic First  ',
        firstMapped: 'Mapped:  Synthetic First  ',
        secondCandidate: 'Synthetic Second',
        changedInput: 'Synthetic Updated',
        priority: [1, 2],
        limitation: 'No LEGACY metadata or derived evidence is manufactured.',
      })
    })

    test('test_independent_evidence_label_and_fusion_failure_recovery', async ({
      signedIn: page,
      graphCase: fixture,
      network,
      evidence,
    }, info) => {
      const graph = fixture.first.graph_revision!.id,
        iri = fixture.iri('person', 1)
      const url = `/graph/entities/${encodeURIComponent(iri)}?graph=${graph}`
      await network.failOnce({ path: '/extraction/evidence/trace/entity' })
      await page.goto(url)
      await expect(page.locator('.entity-identity')).toContainText(
        iri.slice(iri.lastIndexOf('/') + 1),
      )
      await page.getByRole('tab', { name: '证据追溯', exact: true }).click()
      const content = page.locator('.detail-content')
      await expect(content.getByRole('alert')).toBeVisible()
      await content.getByRole('button', { name: '重试', exact: true }).click()
      await expect(content.locator('tr[data-row-key]').first()).toBeVisible()
      await page.getByRole('tab', { name: '数据属性', exact: true }).click()
      await expect(content.getByRole('cell', { name: '0', exact: true })).toBeVisible()
      await network.failOnce({ path: '/extraction/evidence/fusion' })
      await page.getByRole('tab', { name: '融合解释（G-29）', exact: true }).click()
      await expect(content.getByRole('alert')).toBeVisible()
      await content.getByRole('button', { name: '重试', exact: true }).click()
      await expect(content.getByRole('alert')).toHaveCount(0)
      await page.getByRole('tab', { name: '数据属性', exact: true }).click()
      await expect(content.getByRole('cell', { name: 'null', exact: true })).toBeVisible()
      // Frozen relation catalog failure is separate from entity/attribute ownership.
      await network.failOnce({ path: '/extraction/graph-view' })
      await page.goto(url)
      await expect(content.getByRole('alert')).toBeVisible()
      await expect(content.getByRole('cell', { name: '0', exact: true })).toBeVisible()
      await content.getByRole('button', { name: '重试', exact: true }).click()
      await expect(content.getByRole('alert')).toHaveCount(0)
      await expect(page.locator('.entity-identity')).toContainText(`#${graph}`)
      await settleApi(page, evidence)
      await capture(
        page,
        info,
        evidence,
        'graph-independent-recovery',
        'Only failure responses injected; every recovery uses the real backend',
      )
    })

    test('test_quality_overlay_never_guesses_same_row_key_across_sources', async ({
      signedIn: page,
      identity,
      graphCase: fixture,
    }, info) => {
      mutateSyntheticSource(fixture.sourcePath, 'UPDATE people SET name=NULL WHERE id=1')
      const partial = await startAuxiliaryRun(identity.api, fixture)
      expect(partial.run.status).toBe('PARTIAL')
      const graph = partial.graph_revision!.id
      await openGraph(page, fixture, { graph: String(graph) })
      await page.getByRole('button', { name: '筛选与视图', exact: true }).click()
      await page.getByRole('checkbox', { name: '质量叠加', exact: true }).check()
      await expect(page.locator('.graph-message')).toContainText(
        '本次运行有 1 条隔离记录。节点缺少完整来源标识，暂不按行键猜测异常对象；请从来源证据核实。',
      )
      await expect(page.locator('.quality-flag')).toHaveCount(0)
      await sheet(page, '筛选与视图').getByRole('button', { name: '关闭', exact: true }).click()
      const identities = [
        fixture.iri('person', 1),
        fixture.iri('bridge', 1),
        fixture.iri('place', 1),
      ]
      for (const iri of identities) {
        await page.goto('/graph/evidence?' + new URLSearchParams({ graph: String(graph), iri }))
        const row = page
          .locator('.evidence-ledger tr[data-row-key]')
          .filter({ has: page.getByRole('cell', { name: '实体属性', exact: true }) })
        await expect(row.getByRole('cell', { name: '1', exact: true })).toBeVisible()
        await expect(row).toContainText(
          iri === fixture.iri('person', 1) ? '存在隔离问题' : '无隔离记录',
        )
      }
      await attachJson(info, 'quality-source-identities', {
        role,
        sourceId: fixture.source.id,
        sameRowKey: '1',
        tables: ['people', 'bridges', 'places'],
        quarantinedTable: 'people',
        qualityFlagCount: 0,
      })
    })

    test('test_real_derived_edges_have_separate_explanation_and_path_scope', async ({
      signedIn: page,
      identity,
      graphCase: fixture,
    }, info) => {
      const derived = await seedDerivedGraph(identity.api, fixture)
      const graphId = derived.graph.graph_revision_id
      await openGraph(page, fixture, { graph: String(graphId) })
      const reads: string[] = []
      page.on('request', (request) => {
        if (new URL(request.url()).pathname.includes('/evidence/trace')) reads.push(request.url())
      })
      const edge = page.locator(`.edge-group[data-edge-key="DERIVED:${derived.edge.id}"]`)
      await edge.focus()
      await edge.press('Enter')
      await expect(page.locator('.inspector-binding code')).toHaveText(`DERIVED:${derived.edge.id}`)
      await expect(page.locator('.graph-inspector')).toContainText(
        '当前接口未提供规则版本及推导依据链，不能按直接事实追溯。',
      )
      await expect(page.locator('.graph-inspector')).toContainText(derived.predicate)
      await expect(
        page.locator('.graph-inspector').getByRole('button', { name: '追溯证据', exact: true }),
      ).toBeDisabled()
      expect(reads).toEqual([])
      for (const include of [false, true]) {
        await page.getByRole('button', { name: '筛选与视图', exact: true }).click()
        await page.getByRole('checkbox', { name: '显示派生边', exact: true }).setChecked(include)
        await sheet(page, '筛选与视图').getByRole('button', { name: '关闭', exact: true }).click()
        await page.getByRole('button', { name: '关系路径', exact: true }).click()
        const path = sheet(page, '关系路径')
        await path.getByLabel(/起点 IRI 此项必填/, { exact: true }).fill(fixture.iri('person', 5))
        await path.getByLabel(/终点 IRI 此项必填/, { exact: true }).fill(fixture.iri('person', 1))
        await path.getByRole('spinbutton', { name: '最大跳数 此项必填', exact: true }).fill('3')
        const queried = waitForApi(page, { path: `/extraction/graph/${graphId}/path` })
        await path.getByRole('button', { name: '查找路径', exact: true }).click()
        const response = await queried
        expect(new URL(response.url()).searchParams.get('include_derived')).toBe(String(include))
        expect(await responseData<GraphPath>(response)).toMatchObject({
          graph_revision_id: graphId,
          found: include,
          nodes: include ? [5, 4, 2, 1].map((id) => fixture.iri('person', id)) : [],
        })
        await expect(path).toContainText(
          include ? '找到最短路径（3 跳）' : '未在最大跳数内找到路径',
        )
        await path.getByRole('button', { name: '关闭', exact: true }).click()
      }
      await page.getByRole('button', { name: '事实表', exact: true }).click()
      const facts = sheet(page, '事实表')
      await facts.getByRole('tab', { name: '派生边', exact: true }).click()
      await expect(facts).toContainText('推导')
      await expect(facts.getByRole('link', { name: '追溯证据', exact: true })).toHaveCount(0)
      await attachJson(info, 'derived-independent-oracle', {
        role,
        rule: 'symmetric',
        inputRow15: [2, 3],
        expectedReverse: [3, 2],
        pathWithDerived: [5, 4, 2, 1],
        limitation:
          'Real rule-generated edges; numeric DIRECT/DERIVED ID collision not forced or claimed.',
      })
    })

    test('test_semantic_invalid_hierarchy_time_coordinates_and_gantt_boundary', async ({
      signedIn: page,
      identity,
      graphCase: fixture,
    }, info) => {
      mutateSyntheticSource(
        fixture.sourcePath,
        "UPDATE people SET moment='2024-01-01T12:00:00',lat=91,lon=181 WHERE id=2",
      )
      const invalid = await startAuxiliaryRun(identity.api, fixture)
      expect(invalid.run.status).toBe('SUCCESS')
      await openGraph(page, fixture, { graph: String(invalid.graph_revision!.id) })
      const settings = sheet(page, '筛选与视图')
      await selectOption(page, '形态', '组织架构树')
      await page.getByRole('button', { name: '筛选与视图', exact: true }).click()
      await settings.getByText('视图语义配置', { exact: true }).click()
      await selectOption(page, '层级关系', fixture.relations.link.iri)
      await settings.getByRole('button', { name: '关闭', exact: true }).click()
      await expect(page.locator('.canvas-area')).toContainText(
        '所选关系包含环，或树节点存在多个父项',
      )
      await selectOption(page, '形态', '时间轴')
      await page.getByRole('button', { name: '筛选与视图', exact: true }).click()
      await settings.getByText('视图语义配置', { exact: true }).click()
      await selectOption(page, '时间属性', fixture.types.person.iri + '/moment')
      await settings.getByRole('button', { name: '关闭', exact: true }).click()
      await expect(page.locator('.canvas-area')).toContainText(
        '已排除 5 个实体：所选时间缺失、日期无效或时间戳未指定时区。',
      )
      await selectOption(page, '形态', '地理分布')
      await page.getByRole('button', { name: '筛选与视图', exact: true }).click()
      await settings.getByText('视图语义配置', { exact: true }).click()
      await selectOption(page, '纬度属性', fixture.types.person.iri + '/lat')
      await selectOption(page, '经度属性', fixture.types.person.iri + '/lon')
      await settings.getByRole('button', { name: '关闭', exact: true }).click()
      await expect(page.locator('.canvas-area')).toContainText('已排除 5 个实体')
      await expect(page.locator(`.node[data-iri="${fixture.iri('person', 1)}"]`)).toBeAttached() // Numeric 0,0 is valid WGS84.
      await expect(page.locator(`.node[data-iri="${fixture.iri('person', 2)}"]`)).toHaveCount(0)
      await selectOption(page, '形态', '履历甘特图')
      await expect(page.locator('.canvas-area')).toContainText(
        '当前仅配置一个时间属性，甘特图按时间点显示，不推断结束时间或持续区间。',
      )
      await attachJson(info, 'semantic-independent-oracle', {
        role,
        invalidTimestampWithoutZone: 2,
        invalidCoordinates: { lat: 91, lon: 181 },
        validZeroCoordinates: 1,
        excluded: 5,
        limitation: 'No inherited same-name field or fixed ontology revision switch is asserted.',
      })
    })
  })
}
