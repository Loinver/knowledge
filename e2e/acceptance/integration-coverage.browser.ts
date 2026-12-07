import type { components } from '../../web/src/api/schema'
import { attachJson, settleApi, uniqueName } from '../ui-redesign-fixtures'
import {
  auxiliaryPublish,
  captureMetadata,
  currentGraphs,
  downloadJSON,
  expect,
  getData,
  graphOracle,
  mutateSource,
  openMapping,
  openRun,
  pick,
  post,
  previewUI,
  publishUI,
  responseData,
  runUI,
  saveUI,
  sourceDigest,
  test,
  waitForApi,
} from './integration-coverage-support'
import type { Manifest, Revision, Run, Snapshot, Task } from './integration-coverage-support'

type S = components['schemas']
// ASSERTION_VERIFIED is a source-level coverage claim. Execution is NOT_RUN until
// the Chief runs these tests in the owned snapshot with supplemental.config.ts.
// Success is always the actual API/browser result. Fault injection has separate tests.
for (const role of ['ADMIN', 'EDITOR'] as const) {
  test.describe(`integration writes ${role}`, () => {
    test.use({ role })

    test('test_source_kinds_validation_real_sqlite_and_unreachable_network', async ({
      signedIn: page,
      integration: c,
      evidence,
      rejectingConnectorPort,
    }, info) => {
      await page.goto('/datasources')
      for (const kind of ['sqlite', 'mysql', 'postgresql'] as const) {
        await page.getByRole('button', { name: '新建数据源', exact: true }).click()
        const modal = page.locator('.source-modal')
        await pick(
          page,
          modal.getByRole('combobox', { name: '类型', exact: true }),
          kind === 'sqlite' ? 'SQLite' : kind === 'mysql' ? 'MySQL' : 'PostgreSQL',
        )
        await modal.getByRole('button', { name: '保存', exact: true }).click()
        await expect(modal.locator('[aria-invalid="true"]').first()).toBeFocused()
        const name = uniqueName('Synthetic create ')
        await modal.getByRole('textbox', { name: '名称', exact: true }).fill(name)
        await modal
          .getByRole('textbox', { name: '数据库', exact: true })
          .fill(kind === 'sqlite' ? c.sourcePath : 'synthetic')
        await modal.getByLabel('密码', { exact: true }).fill(c.secret)
        if (kind === 'sqlite') {
          await expect(modal.getByLabel('主机', { exact: true })).toHaveCount(0)
          await expect(modal.getByLabel('用户名', { exact: true })).toHaveCount(0)
          // A missing read-only SQLite path must not create a source database.
          await modal.getByLabel('数据库', { exact: true }).fill(c.sourcePath + '-missing')
          const failed = waitForApi(page, { path: '/datasources/test-connection', method: 'POST' })
          await modal.getByRole('button', { name: '测试连接', exact: true }).click()
          expect((await responseData<S['TestConnectionResponse']>(await failed)).ok).toBe(false)
          await expect(modal.getByLabel('数据库', { exact: true })).toHaveValue(
            c.sourcePath + '-missing',
          )
          await modal.getByLabel('数据库', { exact: true }).fill(c.sourcePath)
          await expect(modal.locator('[role="status"]')).toHaveCount(0)
        } else {
          await expect(modal.getByLabel('主机', { exact: true })).toBeVisible()
          await expect(modal.getByLabel('端口', { exact: true })).toBeVisible()
          // Empty host/user validation must prevent a network request.
          const before = evidence.responses.filter((r) =>
            r.path.endsWith('/test-connection'),
          ).length
          await modal.getByRole('button', { name: '测试连接', exact: true }).click()
          await expect(modal.locator('[aria-invalid="true"]').first()).toBeFocused()
          expect(evidence.responses.filter((r) => r.path.endsWith('/test-connection')).length).toBe(
            before,
          )
          await modal.getByLabel('主机', { exact: true }).fill('127.0.0.1')
          await modal.getByLabel('用户名', { exact: true }).fill('synthetic')
          await expect(modal.getByLabel('端口', { exact: true })).toHaveValue(
            kind === 'mysql' ? '3306' : '5432',
          )
          await modal.getByLabel('端口', { exact: true }).fill(String(rejectingConnectorPort))
        }
        const digest = sourceDigest(c)
        const tested = waitForApi(page, { path: '/datasources/test-connection', method: 'POST' })
        await modal.getByRole('button', { name: '测试连接', exact: true }).click()
        const response = await tested
        const payload = response.request().postDataJSON()
        expect(payload).toMatchObject({
          kind,
          params: { database: kind === 'sqlite' ? c.sourcePath : 'synthetic' },
        })
        if (kind !== 'sqlite') expect(payload.params.port).toBe(rejectingConnectorPort)
        const result = await responseData<S['TestConnectionResponse']>(response)
        expect(result.ok).toBe(kind === 'sqlite')
        await expect(modal.getByLabel('名称', { exact: true })).toHaveValue(name)
        await expect(modal.getByLabel('密码', { exact: true })).toHaveValue(c.secret)
        expect(sourceDigest(c)).toBe(digest)
        const created = waitForApi(page, { path: '/datasources', method: 'POST' })
        await modal.getByRole('button', { name: '保存', exact: true }).click()
        const source = await responseData<S['DatasourceOut']>(await created)
        expect(source).toMatchObject({ name, kind, status: 'DISCONNECTED' })
        expect(JSON.stringify(source)).not.toContain(c.secret)
        expect(source).not.toHaveProperty('credential')
        await expect(modal).toHaveCount(0)
        await expect(page.locator('.sources-page')).not.toContainText(c.secret)
      }
      await settleApi(page, evidence)
      await attachJson(info, 'source-boundary', {
        role,
        sqlite: 'actual read-only success',
        network: 'owned rejecting TCP fixture; successful external network connection BLOCKED',
      })
    })

    test('test_stored_connection_secret_omission_and_cancelled_then_confirmed_delete', async ({
      signedIn: page,
      identity,
      integration: c,
      evidence,
    }) => {
      await page.goto('/datasources')
      await page.getByRole('searchbox').fill(c.source.name)
      await page.getByRole('searchbox').press('Enter')
      const row = page.getByRole('row').filter({ hasText: c.source.name })
      const tested = waitForApi(page, {
        path: `/datasources/${c.source.id}/test-connection`,
        method: 'POST',
      })
      const digest = sourceDigest(c)
      await row.getByRole('button', { name: '测试连接', exact: true }).click()
      expect(await responseData(await tested)).toMatchObject({ ok: true, status: 'CONNECTED' })
      expect(sourceDigest(c)).toBe(digest)
      await row.getByRole('button', { name: '编辑', exact: true }).click()
      const modal = page.locator('.source-modal')
      await expect(modal.getByLabel('密码', { exact: true })).toHaveValue('')
      const name = c.source.name + ' renamed'
      await modal.getByLabel('名称', { exact: true }).fill(name)
      const saved = waitForApi(page, { path: `/datasources/${c.source.id}`, method: 'PUT' })
      await modal.getByRole('button', { name: '保存', exact: true }).click()
      const response = await saved
      expect(response.request().postDataJSON()).toEqual({ name })
      expect(JSON.stringify(await responseData(response))).not.toContain(c.secret)
      const stored = await getData<S['DatasourceOut']>(identity.api, `/datasources/${c.source.id}`)
      expect(stored).toMatchObject({ name, status: 'CONNECTED' })
      expect(stored.params).toEqual(c.source.params)
      const renamed = page.getByRole('row').filter({ hasText: name })
      await renamed.getByRole('button', { name: '删除', exact: true }).click()
      await page.getByRole('button', { name: '取消', exact: true }).click()
      expect(
        (await getData<S['DatasourceOut']>(identity.api, `/datasources/${c.source.id}`)).name,
      ).toBe(name)
      await renamed.getByRole('button', { name: '删除', exact: true }).click()
      const deleted = waitForApi(page, { path: `/datasources/${c.source.id}`, method: 'DELETE' })
      await page.getByRole('button', { name: '确认', exact: true }).click()
      await responseData(await deleted)
      await expect(renamed).toHaveCount(0)
      expect(sourceDigest(c)).toBe(digest)
      await settleApi(page, evidence)
    })

    test('test_fault_source_row_lock_and_failed_save_delete_preserve_object', async ({
      signedIn: page,
      identity,
      integration: c,
      network,
      evidence,
    }) => {
      await page.goto('/datasources')
      await page.getByRole('searchbox').fill(c.source.name)
      await page.getByRole('searchbox').press('Enter')
      const row = page.getByRole('row').filter({ hasText: c.source.name })
      const hold = await network.hold({
        path: `/datasources/${c.source.id}/test-connection`,
        method: 'POST',
      })
      await row.getByRole('button', { name: '测试连接', exact: true }).click()
      await expect.poll(hold.hits).toBe(1)
      await expect(row.getByRole('button', { name: '编辑', exact: true })).toBeDisabled()
      await expect(row.getByRole('button', { name: '删除', exact: true })).toBeDisabled()
      const done = waitForApi(page, {
        path: `/datasources/${c.source.id}/test-connection`,
        method: 'POST',
      })
      hold.release()
      await responseData(await done)
      await row.getByRole('button', { name: '编辑', exact: true }).click()
      const modal = page.locator('.source-modal')
      await modal.getByLabel('名称', { exact: true }).fill(c.source.name + ' retained draft')
      await network.failOnce({ path: `/datasources/${c.source.id}`, method: 'PUT' })
      const failedSave = waitForApi(page, { path: `/datasources/${c.source.id}`, method: 'PUT' })
      const listsBefore = evidence.responses.filter((r) => r.path === '/api/v1/datasources').length
      await modal.getByRole('button', { name: '保存', exact: true }).click()
      expect((await failedSave).status()).toBe(503)
      await expect(modal.getByRole('alert')).toBeVisible()
      await expect(modal.getByLabel('名称', { exact: true })).toHaveValue(
        c.source.name + ' retained draft',
      )
      expect(
        (await getData<S['DatasourceOut']>(identity.api, `/datasources/${c.source.id}`)).name,
      ).toBe(c.source.name)
      expect(evidence.responses.filter((r) => r.path === '/api/v1/datasources').length).toBe(
        listsBefore,
      )
      await modal.getByRole('button', { name: '取消', exact: true }).click()
      await network.failOnce({ path: `/datasources/${c.source.id}`, method: 'DELETE' })
      await row.getByRole('button', { name: '删除', exact: true }).click()
      const failedDelete = waitForApi(page, {
        path: `/datasources/${c.source.id}`,
        method: 'DELETE',
      })
      await page.getByRole('button', { name: '确认', exact: true }).click()
      expect((await failedDelete).status()).toBe(503)
      await expect(row).toBeVisible()
      expect(
        (await getData<S['DatasourceOut']>(identity.api, `/datasources/${c.source.id}`)).name,
      ).toBe(c.source.name)
      await settleApi(page, evidence)
    })

    test('test_real_metadata_capture_revision_keys_and_added_removed_modified_diff', async ({
      signedIn: page,
      identity,
      integration: c,
      evidence,
    }) => {
      evidence.allowedFailures.push({
        path: `/api/v1/datasources/${c.source.id}/metadata/latest`,
        method: 'GET',
        status: 404,
      })
      await page.goto(`/datasources/catalog?datasourceId=${c.source.id}`)
      await expect(page.getByText('还没有结构快照', { exact: true }).first()).toBeVisible()
      const firstResponse = waitForApi(page, {
        path: `/datasources/${c.source.id}/metadata/capture`,
        method: 'POST',
      })
      const digest = sourceDigest(c)
      await page.getByRole('button', { name: '采集结构', exact: true }).first().click()
      const first = await responseData<Snapshot>(await firstResponse)
      expect(first).toMatchObject({ datasource_id: c.source.id, revision: 1 })
      expect(sourceDigest(c)).toBe(digest)
      expect(JSON.stringify(first.catalog)).not.toContain('Synthetic person 01')
      expect(first.catalog.schemas[0].tables.find((t) => t.name === 'people')?.columns).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ name: 'id', primary_key: true }),
          expect.objectContaining({ name: 'place_id', foreign_key: 'places.id' }),
        ]),
      )
      mutateSource(
        c,
        'DROP TABLE retired; CREATE TABLE added(id INTEGER PRIMARY KEY); ALTER TABLE people ADD COLUMN flag INTEGER; ALTER TABLE mutable RENAME TO old_mutable; CREATE TABLE mutable(id INTEGER PRIMARY KEY,value REAL); INSERT INTO mutable SELECT * FROM old_mutable; DROP TABLE old_mutable;',
      )
      const secondDigest = sourceDigest(c)
      const nextResponse = waitForApi(page, {
        path: `/datasources/${c.source.id}/metadata/capture`,
        method: 'POST',
      })
      await page.getByRole('button', { name: '采集结构', exact: true }).first().click()
      const second = await responseData<Snapshot>(await nextResponse)
      expect(second.revision).toBe(2)
      expect(second.id).not.toBe(first.id)
      expect(sourceDigest(c)).toBe(secondDigest)
      expect(second.diff?.tables).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ name: 'added', type: 'added' }),
          expect.objectContaining({ name: 'retired', type: 'removed' }),
        ]),
      )
      expect(second.diff?.columns).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ table: 'people', column: 'flag', type: 'added' }),
          expect.objectContaining({ table: 'mutable', column: 'value', type: 'modified' }),
        ]),
      )
      const snapshots = page.locator('.snapshot-selector').getByRole('combobox')
      await pick(page, snapshots, /^结构 rev\.1 ·/)
      await expect(page.locator('.catalog-inspector')).toContainText('结构 rev.1')
      expect(
        (await getData<Snapshot>(identity.api, `/datasources/metadata/${first.id}`)).catalog,
      ).toEqual(first.catalog)
      await pick(page, snapshots, /^结构 rev\.2 ·/)
      await expect(page.locator('.table-row.removed')).toContainText('retired')
      await expect(page.locator('.table-row').filter({ hasText: 'added' })).toContainText('新增')
      await page.locator('.table-row').filter({ hasText: 'mutable' }).click()
      await expect(page.getByRole('row').filter({ hasText: 'value' })).toContainText('修改')
      await settleApi(page, evidence)
    })

    test('test_entity_transform_default_zero_error_location_and_preview_invalidation', async ({
      signedIn: page,
      integration: c,
      identity,
      evidence,
    }) => {
      await captureMetadata(identity.api, c)
      await openMapping(page, c)
      const person = page.getByTestId('entity-mapping').first()
      const amount = person
        .getByRole('row')
        .filter({ has: page.getByText('amount', { exact: true }) })
      await pick(page, amount.getByRole('combobox').nth(1), '小数精度')
      const missing = person
        .getByRole('row')
        .filter({ has: page.getByText('missing', { exact: true }) })
      await pick(page, missing.getByRole('combobox').nth(2), '默认值')
      await missing.getByRole('textbox').fill('0')
      const saved = await saveUI(page, c)
      expect(saved.entity_maps[0]).toMatchObject({
        key_fields: ['id'],
        match_keys: ['code'],
        incremental_field: 'updated',
        fusion: { priority: 1, null_policy: 'IGNORE', conflict_policy: 'PRIORITY' },
      })
      expect(saved.entity_maps[0].field_maps).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ target_attr: 'amount', transform: 'DECIMAL' }),
          expect.objectContaining({
            target_attr: 'missing',
            null_policy: 'DEFAULT',
            default_value: '0',
          }),
        ]),
      )
      const digest = sourceDigest(c)
      const preview = await previewUI(page, c)
      expect(sourceDigest(c)).toBe(digest)
      expect(preview.summary.error_count).toBe(0)
      expect(preview.entities[0].rows[0].cells).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ target_attr: 'amount', value: '0.00', status: 'ok' }),
          expect.objectContaining({ target_attr: 'moment', value: '2024-01-02', status: 'ok' }),
          expect.objectContaining({ target_attr: 'missing', value: '0', status: 'ok' }),
        ]),
      )
      expect(
        preview.entities[0].rows[1].cells.find((cell) => cell.target_attr === 'amount')?.value,
      ).toBe('1.24')
      await page.locator('.wizard-step').nth(2).click()
      await pick(
        page,
        person.getByRole('combobox', { name: '源字段 moment', exact: true }),
        'name · TEXT',
      )
      await expect(page.locator('.mapping-inspector')).toContainText('未执行')
      await page.locator('.wizard-step').nth(4).click()
      await expect(page.getByRole('button', { name: '发布映射', exact: true })).toBeDisabled()
      await page.locator('.wizard-step').nth(2).click()
      const invalid = await previewUI(page, c)
      expect(invalid.summary.error_count).toBeGreaterThan(0)
      expect(invalid.entities[0].errors).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ field: 'moment', code: 'date_parse_failed' }),
        ]),
      )
      await page
        .locator('.preview-card')
        .first()
        .getByRole('button', { name: /修正.*moment/ })
        .first()
        .click()
      await expect(person.locator('.focused-field')).toContainText('moment')
      await expect(
        person.getByRole('combobox', { name: '源字段 moment', exact: true }),
      ).toBeFocused()
      await pick(
        page,
        person.getByRole('combobox', { name: '源字段 moment', exact: true }),
        'moment · TEXT',
      )
      expect((await previewUI(page, c)).summary.error_count).toBe(0)
      await settleApi(page, evidence)
    })

    test('test_relation_modes_polymorphic_via_and_exact_candidate_deletion', async ({
      signedIn: page,
      integration: c,
      identity,
      evidence,
    }) => {
      await captureMetadata(identity.api, c)
      await openMapping(page, c)
      const existing = page.locator('.editor-card').filter({ has: page.locator('.endpoint-grid') })
      await pick(
        page,
        existing.nth(0).getByRole('combobox', { name: '外键字段', exact: true }),
        'place_id',
      )
      const association = existing.nth(2)
      await pick(page, association.locator('.attribute-row').getByRole('combobox'), 'role')
      const via = existing.nth(1)
      await pick(page, via.getByRole('combobox', { name: '关系映射模式', exact: true }), '中间表')
      await pick(page, via.getByRole('combobox', { name: '源表', exact: true }), 'main.via_links')
      const source = via.locator('.endpoint-card').nth(0),
        target = via.locator('.endpoint-card').nth(1)
      await pick(
        page,
        source.getByRole('combobox', { name: '源字段', exact: true }).first(),
        'actor_id',
      )
      await pick(
        page,
        source.getByRole('combobox', { name: '引用表', exact: true }).first(),
        'main.people',
      )
      await source.getByRole('textbox', { name: '引用字段', exact: true }).fill('id')
      await pick(page, target.getByRole('combobox', { name: '源字段', exact: true }).first(), 'dst')
      await pick(
        page,
        target.getByRole('combobox', { name: '引用表', exact: true }).first(),
        'main.places',
      )
      await target.getByRole('textbox', { name: '引用字段', exact: true }).fill('id')
      await source.locator('summary').click()
      await source.getByRole('textbox', { name: '判别字段', exact: true }).fill('kind')
      await pick(
        page,
        source.getByRole('combobox', { name: '经由表（二跳）', exact: true }),
        'main.actors',
      )
      await source.getByRole('textbox', { name: '经由连接列', exact: true }).fill('actor_id')
      for (const when of ['unused', 'person']) {
        await source.getByRole('button', { name: '添加候选', exact: true }).click()
        const candidate = source.locator('.candidate-row').last()
        await pick(
          page,
          candidate.getByRole('combobox', { name: '源字段', exact: true }),
          'person_id',
        )
        await pick(
          page,
          candidate.getByRole('combobox', { name: '引用表', exact: true }),
          'main.people',
        )
        await candidate.getByRole('textbox', { name: '判别值 (when)', exact: true }).fill(when)
      }
      await source
        .locator('.candidate-row')
        .first()
        .getByRole('button', { name: '移除', exact: true })
        .click()
      await expect(source.locator('.candidate-row')).toHaveCount(1)
      await expect(source.locator('.candidate-row').getByRole('textbox')).toHaveValue('person')
      const saved = await saveUI(page, c)
      expect(saved.rel_maps[0]).toMatchObject(c.draft.rel_maps![0])
      expect(saved.rel_maps[2]).toMatchObject(c.draft.rel_maps![2])
      expect(saved.rel_maps[1]).toMatchObject({
        mode: 'JUNCTION',
        table: 'via_links',
        source: {
          type_field: 'kind',
          via: { table: 'actors', field: 'actor_id', ref_field: 'id' },
          candidates: [{ field: 'person_id', ref_table: 'people', when: 'person' }],
        },
        target: { field: 'dst', ref_table: 'places', ref_field: 'id' },
      })
      expect((await previewUI(page, c)).summary.error_count).toBe(0)
      await settleApi(page, evidence)
    })

    test('test_copy_frozen_mapping_independent_draft_and_precise_map_removal', async ({
      signedIn: page,
      integration: c,
      identity,
      evidence,
    }) => {
      const published = await auxiliaryPublish(identity.api, c)
      await openMapping(page, c)
      await expect(page.getByTestId('entity-mapping')).toHaveCount(0)
      const created = waitForApi(page, { path: '/mappings', method: 'POST' })
      await page.getByRole('button', { name: '复制为新草稿', exact: true }).click()
      const copied = await responseData<S['MappingBrief']>(await created)
      expect(copied).toMatchObject({
        status: 'DRAFT',
        current_revision: 0,
        ontology_id: c.ontology.id,
      })
      expect(copied.id).not.toBe(c.mapping.id)
      const copiedRevision = await getData<Revision>(identity.api, `/mappings/${copied.id}/draft`)
      expect(copiedRevision.entity_maps).toEqual(published.entity_maps)
      expect(copiedRevision.rel_maps).toEqual(published.rel_maps)
      const clone = { ...c, mapping: copied }
      await expect(page.getByTestId('entity-mapping')).toHaveCount(3)
      await previewUI(page, clone)
      await page.locator('.wizard-step').nth(2).click()
      await page
        .getByTestId('entity-mapping')
        .nth(1)
        .getByRole('button', { name: '删除', exact: true })
        .click()
      await page
        .locator('.editor-card')
        .filter({ has: page.locator('.endpoint-grid') })
        .nth(1)
        .getByRole('button', { name: '删除', exact: true })
        .click()
      await expect(page.getByTestId('entity-mapping')).toHaveCount(2)
      const saved = await saveUI(page, clone)
      expect(saved.entity_maps.map((m) => m.table)).toEqual(['people', 'places'])
      expect(saved.rel_maps.map((m) => m.table)).toEqual(['people', 'participations'])
      expect(
        (await getData<Revision>(identity.api, `/mappings/${c.mapping.id}/published`)).entity_maps,
      ).toEqual(published.entity_maps)
      await expect(page.locator('.mapping-inspector')).toContainText('未执行')
      await page.locator('.wizard-step').nth(4).click()
      await expect(page.getByRole('button', { name: '发布映射', exact: true })).toBeDisabled()
      await settleApi(page, evidence)
    })

    test('test_ui_publish_repeat_run_business_identity_relations_quarantine_and_failed_pointer', async ({
      signedIn: page,
      integration: c,
      identity,
      evidence,
    }, info) => {
      await captureMetadata(identity.api, c)
      await openMapping(page, c)
      const published = await publishUI(page, c)
      expect(published).not.toHaveProperty('datasource_id')
      mutateSource(c, 'UPDATE people SET place_id=NULL WHERE id=40;')
      const first = await runUI(page, c)
      const second = await runUI(page, c)
      expect(first.run.status).toBe('PARTIAL')
      expect(second.run.status).toBe('PARTIAL')
      expect(first.graph_revision?.run_id).toBe(first.run.id)
      expect(second.graph_revision?.run_id).toBe(second.run.id)
      expect(first.graph_revision!.id).not.toBe(second.graph_revision!.id)
      const one = await graphOracle(identity.api, first.graph_revision!.id)
      const two = await graphOracle(identity.api, second.graph_revision!.id)
      const expectedIris = [
        ...Array.from({ length: 40 }, (_, index) => c.iri('person', 'C' + (index + 1))),
        c.iri('place', 1),
      ].sort()
      expect(one.iris).toEqual(expectedIris)
      expect(two.iris).toEqual(expectedIris)
      expect(one.direct).toHaveLength(43)
      expect(two.direct).toHaveLength(43)
      expect(one.derived).toHaveLength(0)
      expect(two.derived).toHaveLength(0)
      expect(one.quarantine).toBe(1)
      expect(two.quarantine).toBe(1)
      expect(second.run.counts).toEqual(first.run.counts)
      const associations = two.direct.filter(
        (edge) => edge.predicate === c.relations.association.name,
      )
      expect(associations).toHaveLength(2)
      expect(new Set(associations.map((edge) => edge.id)).size).toBe(2)
      expect(associations.map((edge) => edge.props?.role).sort()).toEqual([
        'Synthetic audit',
        'Synthetic lead',
      ])
      expect(
        associations.every(
          (edge) => edge.subject === c.iri('person', 'C1') && edge.object_ === c.iri('place', 1),
        ),
      ).toBe(true)
      expect(two.entities.find((e) => e.iri === c.iri('person', 'C1'))?.attrs).toMatchObject({
        name: 'Synthetic person 01',
        amount: '0.00',
        moment: '2024-01-02',
      })
      expect(await currentGraphs(identity.api)).toEqual([second.graph_revision!.id])
      mutateSource(
        c,
        'DELETE FROM people; DELETE FROM partners; DELETE FROM places; DELETE FROM links; DELETE FROM participations;',
      )
      const failed = await runUI(page, c)
      expect(failed.run.status).toBe('FAILED')
      expect(failed.run.counts.entity_count).toBe(0)
      expect(failed.graph_revision!.id).toBe(second.graph_revision!.id)
      expect(failed.graph_revision!.run_id).not.toBe(failed.run.id)
      expect(await currentGraphs(identity.api)).toEqual([second.graph_revision!.id])
      const manifest = await getData<Manifest>(
        identity.api,
        `/extraction/runs/${failed.run.id}/export`,
      )
      expect(manifest.publication).toBeNull()
      const candidates = await getData<S['GraphRevisionOut'][]>(
        identity.api,
        '/extraction/graph/revisions?page=1&page_size=200',
      )
      expect(candidates.find((g) => g.run_id === failed.run.id)).toMatchObject({
        publishable: false,
        is_current: false,
      })
      await expect(page.getByRole('button', { name: '查看保留结果', exact: true })).toBeVisible()
      await page.getByRole('button', { name: '查看保留结果', exact: true }).click()
      await expect(page).toHaveURL(
        (url) => url.searchParams.get('graph') === String(second.graph_revision!.id),
      )
      await expect(page.locator(`.node[data-iri="${c.iri('person', 'C1')}"]`)).toBeAttached()
      const trace = await getData<S['EntityTraceOut']>(
        identity.api,
        `/extraction/evidence/trace/entity?graph_revision_id=${second.graph_revision!.id}&iri=${encodeURIComponent(c.iri('person', 'C1'))}`,
      )
      expect(trace.evidences).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            source_id: c.source.id,
            table_name: 'people',
            row_key: '1',
            run_id: second.run.id,
            mapping_revision_id: published.id,
            ontology_revision: 1,
          }),
        ]),
      )
      expect((await graphOracle(identity.api, first.graph_revision!.id)).iris).toEqual(expectedIris)
      await settleApi(page, evidence)
      await attachJson(info, 'independent-source-oracle', {
        role,
        expectedIris,
        direct: 43,
        derived: 0,
        quarantine: 1,
        first: first.run.id,
        second: second.run.id,
        failed: failed.run.id,
      })
    })

    test('test_scheduled_task_five_context_fields_cancel_before_start_and_frozen_scope', async ({
      signedIn: page,
      integration: c,
      identity,
      evidence,
    }) => {
      const published = await auxiliaryPublish(identity.api, c)
      const currentBefore = await currentGraphs(identity.api)
      await page.goto('/extraction/tasks')
      await page.getByRole('button', { name: '新建抽取任务', exact: true }).click()
      const form = page.locator('.task-form')
      await pick(
        page,
        form.getByRole('combobox', { name: '已发布映射', exact: true }),
        c.mapping.name,
      )
      await pick(page, form.getByRole('combobox', { name: '数据源', exact: true }), c.source.name)
      await form.getByRole('textbox', { name: '运行命名空间', exact: true }).fill(c.namespace)
      const future = new Date(Date.now() + 86_400_000)
      // datetime-local input uses the browser's local time; preserve that instant.
      const local = new Date(future.getTime() - future.getTimezoneOffset() * 60_000)
        .toISOString()
        .slice(0, 19)
      await form.locator('input[type="datetime-local"]').fill(local)
      await form.getByRole('checkbox').check()
      await expect(form.getByTestId('frozen-type-view')).toHaveCount(0)
      await expect(page.getByTestId('frozen-type-view')).toContainText(c.types.person.name)
      await expect(page.getByTestId('frozen-type-view').getByRole('checkbox')).toHaveCount(0)
      const created = waitForApi(page, { path: '/extraction/tasks', method: 'POST' })
      await page.getByRole('button', { name: '创建任务', exact: true }).click()
      const response = await created
      const payload = response.request().postDataJSON()
      expect(Object.keys(payload).sort()).toEqual([
        'datasource_id',
        'incremental',
        'mapping_revision_id',
        'namespace',
        'run_after',
      ])
      expect(payload).toMatchObject({
        mapping_revision_id: published.id,
        datasource_id: c.source.id,
        namespace: c.namespace,
        incremental: true,
      })
      expect(Date.parse(payload.run_after)).toBe(
        Date.parse(future.toISOString().slice(0, 19) + 'Z'),
      )
      const task = await responseData<Task>(response)
      expect(task).toMatchObject({ status: 'PENDING', run_id: null })
      const row = page
        .getByRole('row')
        .filter({ has: page.getByRole('cell', { name: String(task.id), exact: true }) })
      await row.getByRole('button', { name: '类型关系图', exact: true }).click()
      await expect(page.getByTestId('frozen-type-view')).toContainText('未运行')
      await page.getByRole('button', { name: '关闭', exact: true }).click()
      const cancelled = waitForApi(page, {
        path: `/extraction/tasks/${task.id}/cancel`,
        method: 'POST',
      })
      await row.getByRole('button', { name: '取消任务', exact: true }).click()
      expect(await responseData<Task>(await cancelled)).toMatchObject({
        status: 'CANCELLED',
        run_id: null,
      })
      await expect(row).toContainText('已取消')
      await expect(row.getByRole('button', { name: '取消任务', exact: true })).toHaveCount(0)
      expect((await getData<Task>(identity.api, `/extraction/tasks/${task.id}`)).run_id).toBeNull()
      expect(await currentGraphs(identity.api)).toEqual(currentBefore)
      await settleApi(page, evidence)
    })
  })
}

for (const role of ['ADMIN', 'EDITOR', 'VIEWER'] as const) {
  test.describe(`integration reads ${role}`, () => {
    test.use({ role })

    test('test_catalog_explicit_live_five_rows_column_selection_and_candidate_reference', async ({
      signedIn: page,
      integration: c,
      identity,
      evidence,
    }) => {
      const snapshot = await captureMetadata(identity.api, c)
      const before = evidence.responses.filter(
        (r) => r.path === '/api/v1/datasources/preview',
      ).length
      const digest = sourceDigest(c)
      await page.goto(
        `/datasources/catalog?datasourceId=${c.source.id}&snapshot=${snapshot.id}&schema=main&table=people`,
      )
      await expect(page.locator('.table-row.selected')).toContainText('people')
      const id = page
        .getByRole('row')
        .filter({ has: page.getByRole('cell', { name: 'id', exact: true }) })
      await id.getByRole('button', { name: 'id', exact: true }).click()
      await expect(page.locator('.catalog-inspector')).toContainText('当前字段')
      await expect(page.locator('.catalog-inspector')).toContainText('id')
      await settleApi(page, evidence)
      expect(
        evidence.responses.filter((r) => r.path === '/api/v1/datasources/preview').length,
      ).toBe(before)
      const preview = waitForApi(page, { path: '/datasources/preview', method: 'POST' })
      await page
        .locator('.catalog-samples')
        .getByRole('button', { name: '预览', exact: true })
        .click()
      const response = await preview
      expect(response.request().postDataJSON()).toMatchObject({
        datasource_id: c.source.id,
        schema: 'main',
        table: 'people',
        limit: 5,
      })
      const samples = await responseData<S['PreviewResponse']>(response)
      expect(samples.rows).toHaveLength(5)
      expect(samples.rows[0].name).toBe('Synthetic person 01')
      expect(sourceDigest(c)).toBe(digest)
      // Metadata freezes structure. Explicit sample reads reflect the live source.
      mutateSource(c, "UPDATE people SET name='Synthetic live change' WHERE id=1;")
      const again = waitForApi(page, { path: '/datasources/preview', method: 'POST' })
      await page
        .locator('.catalog-samples')
        .getByRole('button', { name: '预览', exact: true })
        .click()
      expect((await responseData<S['PreviewResponse']>(await again)).rows[0].name).toBe(
        'Synthetic live change',
      )
      expect(
        (await getData<Snapshot>(identity.api, `/datasources/metadata/${snapshot.id}`)).catalog,
      ).toEqual(snapshot.catalog)
      const references = page.locator('.reference-list')
      await expect(references).toContainText(c.mapping.name)
      await expect(page.locator('.reference-hint')).toContainText('候选不表示已绑定当前数据源')
      await page.locator('.table-row').filter({ hasText: 'partners' }).click()
      await expect(page.locator('.table-row.selected')).toContainText('partners')
      await expect(page.getByText('Synthetic live change', { exact: true })).toHaveCount(0)
      if (role === 'VIEWER') {
        await expect(
          page.getByRole('button', { name: '采集结构', exact: true }).first(),
        ).toBeDisabled()
      }
      await settleApi(page, evidence)
    })

    test('test_real_preview_exact_windows_zero_null_url_and_empty_tail_return', async ({
      signedIn: page,
      integration: c,
      identity,
      evidence,
    }) => {
      await captureMetadata(identity.api, c)
      await page.goto(
        `/datasources/preview?datasourceId=${c.source.id}&schema=main&table=people&page_size=20`,
      )
      const digest = sourceDigest(c)
      const firstResponse = waitForApi(page, { path: '/datasources/preview', method: 'POST' })
      await page.getByRole('button', { name: '预览', exact: true }).first().click()
      const first = await responseData<S['PreviewResponse']>(await firstResponse)
      expect(first.rows.map((r) => r.id)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1))
      expect(first.rows[0]).toMatchObject({ amount: '0', missing: null })
      expect(first).not.toHaveProperty('total')
      await expect(page.getByRole('row').filter({ hasText: 'Synthetic person 01' })).toContainText(
        '空',
      )
      const nextResponse = waitForApi(page, { path: '/datasources/preview', method: 'POST' })
      await page
        .locator('.result-footer')
        .getByRole('button', { name: '下一页', exact: true })
        .click()
      const next = await nextResponse
      expect(next.request().postDataJSON()).toMatchObject({
        schema: 'main',
        table: 'people',
        limit: 20,
        offset: 20,
      })
      expect((await responseData<S['PreviewResponse']>(next)).rows.map((r) => r.id)).toEqual(
        Array.from({ length: 20 }, (_, i) => i + 21),
      )
      await expect(page).toHaveURL(
        (url) =>
          url.searchParams.get('offset') === '20' && url.searchParams.get('table') === 'people',
      )
      const tailResponse = waitForApi(page, { path: '/datasources/preview', method: 'POST' })
      await page
        .locator('.result-footer')
        .getByRole('button', { name: '下一页', exact: true })
        .click()
      const tail = await tailResponse
      expect(tail.request().postDataJSON().offset).toBe(40)
      expect((await responseData<S['PreviewResponse']>(tail)).rows).toHaveLength(0)
      await expect(page).toHaveURL((url) => url.searchParams.get('offset') === '20')
      await expect(page.getByText(/已返回上一批/)).toBeVisible()
      await expect(page.getByRole('row').filter({ hasText: 'Synthetic person 21' })).toBeVisible()
      await expect(
        page.getByText('总数未知，取满本批不代表还有记录；可尝试下一批。', { exact: true }),
      ).toBeVisible()
      const previous = waitForApi(page, { path: '/datasources/preview', method: 'POST' })
      await page
        .locator('.result-footer')
        .getByRole('button', { name: '上一页', exact: true })
        .click()
      expect((await responseData<S['PreviewResponse']>(await previous)).rows[0].id).toBe(1)
      expect(sourceDigest(c)).toBe(digest)
      await settleApi(page, evidence)
    })

    test('test_fault_preview_single_pending_failure_and_real_retry', async ({
      signedIn: page,
      integration: c,
      identity,
      network,
      evidence,
    }) => {
      await captureMetadata(identity.api, c)
      await page.goto(
        `/datasources/preview?datasourceId=${c.source.id}&schema=main&table=people&page_size=20`,
      )
      const hold = await network.hold({ path: '/datasources/preview', method: 'POST' })
      const button = page.getByRole('button', { name: '预览', exact: true }).first()
      await button.click()
      await expect.poll(hold.hits).toBe(1)
      await expect(button).toBeDisabled()
      await page.keyboard.press('Enter')
      expect(hold.hits()).toBe(1)
      const real = waitForApi(page, { path: '/datasources/preview', method: 'POST' })
      hold.release()
      expect((await responseData<S['PreviewResponse']>(await real)).rows).toHaveLength(20)
      await network.failOnce(
        { path: '/datasources/preview', method: 'POST' },
        503,
        'KG.SOURCE_UNREACHABLE',
      )
      const failed = waitForApi(page, { path: '/datasources/preview', method: 'POST' })
      await button.click()
      expect((await failed).status()).toBe(503)
      await expect(page.getByRole('alert').filter({ hasText: /失败|连接|访问/ })).toBeVisible()
      await expect(page.getByRole('row').filter({ hasText: 'Synthetic person 01' })).toHaveCount(0)
      const retried = waitForApi(page, { path: '/datasources/preview', method: 'POST' })
      await page.getByRole('button', { name: '重试', exact: true }).click()
      expect((await responseData<S['PreviewResponse']>(await retried)).rows[0].id).toBe(1)
      await expect(page.getByRole('row').filter({ hasText: 'Synthetic person 01' })).toBeVisible()
      await settleApi(page, evidence)
    })

    test('test_run_manifest_frozen_chain_quarantine_scope_and_fault_download_retry', async ({
      signedIn: page,
      integration: c,
      identity,
      network,
      evidence,
    }) => {
      const published = await auxiliaryPublish(identity.api, c)
      mutateSource(c, 'UPDATE people SET place_id=NULL WHERE id=40;')
      const run = await post<Run>(identity.api, '/extraction/runs', {
        mapping_revision_id: published.id,
        datasource_id: c.source.id,
        namespace: c.namespace,
      })
      expect(run.run.status).toBe('PARTIAL')
      const inspector = await openRun(page, run.run.id)
      await expect(inspector.locator('.run-milestones')).toContainText(
        `结果集 #${run.graph_revision!.id}`,
      )
      await expect(
        inspector.locator('.publication').getByRole('link', { name: '图谱浏览', exact: true }),
      ).toHaveAttribute('href', `/graph/browse?graph=${run.graph_revision!.id}`)
      const downloaded = page.waitForEvent('download')
      await inspector.getByRole('button', { name: '下载报告与清单', exact: true }).click()
      const manifest = await downloadJSON<Manifest>(await downloaded)
      expect(manifest).toMatchObject({
        schema_version: 1,
        run_id: run.run.id,
        mapping_revision_id: published.id,
        datasource_id: c.source.id,
        ontology_revision: 1,
        status: 'PARTIAL',
        counts: { quarantine_count: 1 },
        publication: { graph_revision_id: run.graph_revision!.id },
      })
      expect(Object.keys(manifest).sort()).toEqual(
        [
          'schema_version',
          'run_id',
          'mapping_revision_id',
          'datasource_id',
          'ontology_revision',
          'status',
          'counts',
          'fingerprint',
          'started_at',
          'finished_at',
          'publication',
        ].sort(),
      )
      expect(JSON.stringify(manifest)).not.toContain(c.secret)
      expect(JSON.stringify(manifest)).not.toContain(c.sourcePath)
      const loaded = waitForApi(page, { path: `/extraction/runs/${run.run.id}/quarantine` })
      await inspector
        .locator('.quarantine-section')
        .getByRole('button', { name: '查看摘要', exact: true })
        .click()
      const quarantine = await responseData<S['QuarantineOut'][]>(await loaded)
      expect(quarantine).toHaveLength(1)
      expect(quarantine[0]).toMatchObject({
        run_id: run.run.id,
        table_name: 'people',
        row_key: '40',
        field: 'place_id',
      })
      expect(quarantine[0].rule_id).toBeTruthy()
      expect(quarantine[0].transform_chain.length).toBeGreaterThan(0)
      await expect(inspector.locator('.run-quarantine')).toContainText('people')
      await expect(inspector.locator('.run-quarantine')).toContainText('place_id')
      const exported = page.waitForEvent('download')
      await inspector
        .locator('.run-quarantine')
        .getByRole('button', { name: '导出', exact: true })
        .click()
      expect(await downloadJSON(await exported)).toEqual({ run_id: run.run.id, quarantine })
      // Failure injection is confined to the download endpoint; no successful blob is mocked.
      await network.failOnce({ path: `/extraction/runs/${run.run.id}/export` })
      const downloads: string[] = []
      page.on('download', (item) => downloads.push(item.suggestedFilename()))
      const failed = waitForApi(page, { path: `/extraction/runs/${run.run.id}/export` })
      await inspector.getByRole('button', { name: '下载报告与清单', exact: true }).click()
      expect((await failed).status()).toBe(503)
      await expect(page.getByRole('alert').filter({ hasText: '下载失败' })).toBeVisible()
      expect(downloads).toEqual([])
      const retry = page.waitForEvent('download')
      await inspector.getByRole('button', { name: '下载报告与清单', exact: true }).click()
      expect((await downloadJSON<Manifest>(await retry)).run_id).toBe(run.run.id)
      await settleApi(page, evidence)
    })

    test('test_viewer_write_boundaries_and_missing_metadata_prerequisite', async ({
      signedIn: page,
      integration: c,
      identity,
      evidence,
    }) => {
      // The UI role is always explicit; API preparation uses the fixture admin.
      evidence.allowedFailures.push({
        path: `/api/v1/datasources/${c.source.id}/metadata/latest`,
        method: 'GET',
        status: 404,
      })
      await page.goto(`/datasources/preview?datasourceId=${c.source.id}`)
      await expect(page.getByRole('button', { name: '预览', exact: true }).first()).toBeDisabled()
      const capture = page.getByRole('button', { name: '重新采集元数据', exact: true })
      if (role === 'VIEWER') {
        await expect(capture).toBeDisabled()
        await page.goto('/datasources')
        await expect(page.getByRole('button', { name: '新建数据源', exact: true })).toBeDisabled()
        await expect(
          page
            .getByRole('row')
            .filter({ hasText: c.source.name })
            .getByRole('button', { name: '编辑', exact: true }),
        ).toBeDisabled()
        await page.goto('/extraction/tasks')
        await expect(page.getByRole('button', { name: '新建抽取任务', exact: true })).toBeDisabled()
      } else {
        const captured = waitForApi(page, {
          path: `/datasources/${c.source.id}/metadata/capture`,
          method: 'POST',
        })
        await capture.click()
        expect((await responseData<Snapshot>(await captured)).datasource_id).toBe(c.source.id)
        await expect(page.getByRole('button', { name: '预览', exact: true }).first()).toBeEnabled()
      }
      expect(
        (await getData<S['MappingBrief']>(identity.api, `/mappings/${c.mapping.id}`)).status,
      ).toBe('DRAFT')
      await settleApi(page, evidence)
    })
  })
}
