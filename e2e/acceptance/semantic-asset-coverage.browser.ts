import {
  attachJson,
  beginRevision,
  capture,
  createEntity,
  createNamespace,
  createRelation,
  createRule,
  domain,
  draftOntology,
  en,
  endpoints,
  expect,
  field,
  frozenOntology,
  frozenResource,
  getData,
  input,
  inspectPin,
  observeWrites,
  openRelationEdit,
  overlay,
  property,
  publishEntity,
  publishThroughUI,
  responseData,
  row,
  save,
  select,
  settleApi,
  test,
  uniqueName,
  waitForApi,
  zh,
} from './semantic-asset-coverage-support'
import type { Entity, Relation, S } from './semantic-asset-coverage-support'

// All resource preparation belongs to the individual test. The worker's shared
// catalog and credentials are never edited. Success responses are never mocked.
for (const role of ['ADMIN', 'EDITOR'] as const) {
  test.describe(`semantic asset acceptance ${role}`, () => {
    test.use({ role })

    test('test_0076_inline_namespace_validation_preserves_parent_draft', async ({
      signedIn: page,
      identity,
      evidence,
    }, info) => {
      const duplicate = await createNamespace(identity.api)
      const parentName = uniqueName('SaParentDraft')
      const prefix = uniqueName('sa')
      await page.goto('/ontology/entity-types')
      await page
        .locator('.page-header')
        .getByRole('button', { name: zh.common.create, exact: true })
        .click()
      const parent = overlay(page)
      await input(parent, zh.common.name).fill(parentName)
      await input(parent, zh.common.labelZh).fill('内嵌创建保留草稿')
      await parent.getByRole('button', { name: zh.namespace.createShort, exact: true }).click()
      const child = page
        .locator('.ui-dialog')
        .filter({ has: page.locator('#namespace-create-form') })
      const writes = observeWrites(page, '/namespaces')
      await input(child, zh.namespace.prefix).fill('INVALID PREFIX')
      await input(child, zh.namespace.iri).fill('not-an-iri')
      await child.getByRole('button', { name: zh.common.save, exact: true }).click()
      await expect(input(child, zh.namespace.prefix)).toHaveAttribute('aria-invalid', 'true')
      await expect(input(child, zh.namespace.iri)).toHaveAttribute('aria-invalid', 'true')
      expect(writes).toEqual([])
      for (const bad of [
        { prefix: duplicate.prefix, iri: `https://example.org/${prefix}/` },
        { prefix, iri: duplicate.iri },
      ]) {
        await input(child, zh.namespace.prefix).fill(bad.prefix)
        await input(child, zh.namespace.iri).fill(bad.iri)
        for (const status of [400, 409, 422])
          evidence.allowedFailures.push({ path: '/api/v1/namespaces', method: 'POST', status })
        const rejected = waitForApi(page, { path: '/namespaces', method: 'POST' })
        await child.getByRole('button', { name: zh.common.save, exact: true }).click()
        expect((await rejected).status()).toBeGreaterThanOrEqual(400)
        expect((await (await rejected).json()).code).toBe('KG.ALREADY_EXISTS')
        await expect(child.getByRole('alert')).toBeVisible()
        await expect(child).toBeVisible()
      }
      await input(child, zh.namespace.prefix).fill(prefix)
      await input(child, zh.namespace.iri).fill(`https://example.org/${prefix}/`)
      const createdResponse = waitForApi(page, { path: '/namespaces', method: 'POST' })
      await child.getByRole('button', { name: zh.common.save, exact: true }).click()
      const created = await responseData<S['NamespaceOut']>(await createdResponse)
      await expect(child).toBeHidden()
      await expect(input(parent, zh.common.name)).toHaveValue(parentName)
      await expect(input(parent, zh.common.labelZh)).toHaveValue('内嵌创建保留草稿')
      await expect(field(parent, zh.common.namespace).getByRole('combobox')).toHaveValue(prefix)
      const type = (await save(page, '/entity-types', 'POST')) as Entity
      expect(type.namespace_id).toBe(created.id)
      expect(type.name).toBe(parentName)
      expect(type.status).toBe('DRAFT')
      await settleApi(page, evidence)
      await attachJson(info, 'inline-namespace', {
        role,
        namespaceId: created.id,
        entityId: type.id,
      })
    })

    test('test_0077_namespace_blockers_and_real_in_use_retry', async ({
      signedIn: page,
      identity,
      evidence,
    }) => {
      const protectedNs = await createNamespace(identity.api, true)
      const usedNs = await createNamespace(identity.api)
      await createEntity(identity.api, usedNs.id)
      const staleNs = await createNamespace(identity.api)
      const namespaces = await getData<S['NamespaceOut'][]>(identity.api, '/namespaces')
      const usedCount = namespaces.find((item) => item.id === usedNs.id)!.resource_count
      expect(usedCount).toBeGreaterThan(0)
      await page.goto('/ontology/namespaces')
      const writes = observeWrites(page)
      const protectedDelete = row(page, protectedNs.prefix).getByRole('button', {
        name: zh.common.delete,
        exact: true,
      })
      const usedDelete = row(page, usedNs.prefix).getByRole('button', {
        name: zh.common.delete,
        exact: true,
      })
      await expect(protectedDelete).toBeDisabled()
      await expect(protectedDelete).toHaveAttribute('title', zh.namespace.protectedHint)
      await expect(usedDelete).toBeDisabled()
      await expect(usedDelete).toHaveAttribute(
        'title',
        zh.namespace.inUseHint.replace('{count}', String(usedCount)),
      )
      expect(writes).toEqual([])
      // A real resource is added AFTER the accepted list, producing a genuine
      // backend in-use conflict rather than an injected successful response.
      const lateResource = await createEntity(identity.api, staleNs.id)
      const currentNamespaces = await getData<S['NamespaceOut'][]>(identity.api, '/namespaces')
      const staleCount = currentNamespaces.find((item) => item.id === staleNs.id)!.resource_count
      await row(page, staleNs.prefix)
        .getByRole('button', { name: zh.common.delete, exact: true })
        .click()
      const confirmation = page.getByRole('alertdialog')
      for (const status of [409, 422])
        evidence.allowedFailures.push({
          path: `/api/v1/namespaces/${staleNs.id}`,
          method: 'DELETE',
          status,
        })
      const rejection = waitForApi(page, { path: `/namespaces/${staleNs.id}`, method: 'DELETE' })
      await confirmation.getByRole('button', { name: zh.common.confirm, exact: true }).click()
      expect((await (await rejection).json()).code).toBe('KG.RESOURCE_IN_USE')
      await expect(confirmation).toBeVisible()
      await expect(row(page, staleNs.prefix)).toBeVisible()
      await expect(
        page
          .getByRole('alert')
          .filter({ hasText: zh.namespace.inUseHint.replace('{count}', String(staleCount)) }),
      ).toBeVisible()
      await responseData(await identity.api.delete(`/api/v1/entity-types/${lateResource.id}`))
      const deleted = waitForApi(page, { path: `/namespaces/${staleNs.id}`, method: 'DELETE' })
      await confirmation.getByRole('button', { name: zh.common.confirm, exact: true }).click()
      await responseData(await deleted)
      await expect(confirmation).toBeHidden()
      await expect(row(page, staleNs.prefix)).toHaveCount(0)
      expect(writes.map((item) => item.path)).toEqual([
        `/api/v1/namespaces/${staleNs.id}`,
        `/api/v1/namespaces/${staleNs.id}`,
      ])
      await expect(row(page, protectedNs.prefix)).toBeVisible()
      await expect(row(page, usedNs.prefix)).toBeVisible()
    })

    test('test_0078_entity_create_rejects_invalid_duplicate_and_missing_chinese', async ({
      signedIn: page,
      identity,
      evidence,
    }) => {
      const ns = await createNamespace(identity.api)
      const duplicate = await createEntity(identity.api, ns.id)
      await page.goto('/ontology/entity-types')
      await page
        .locator('.page-header')
        .getByRole('button', { name: zh.common.create, exact: true })
        .click()
      const editor = overlay(page)
      await select(page, editor, zh.common.namespace, ns.prefix)
      const writes = observeWrites(page, '/entity-types')
      await input(editor, zh.common.name).fill('9 invalid name')
      await input(editor, zh.common.labelZh).fill('')
      await editor.getByRole('button', { name: zh.common.save, exact: true }).click()
      await expect(input(editor, zh.common.name)).toHaveAttribute('aria-invalid', 'true')
      await expect(input(editor, zh.common.labelZh)).toHaveAttribute('aria-invalid', 'true')
      expect(writes).toEqual([])
      await input(editor, zh.common.name).fill(duplicate.name)
      await input(editor, zh.common.labelZh).fill('中文必填，英文留空')
      for (const status of [409, 422])
        evidence.allowedFailures.push({ path: '/api/v1/entity-types', method: 'POST', status })
      const rejected = waitForApi(page, { path: '/entity-types', method: 'POST' })
      await editor.getByRole('button', { name: zh.common.save, exact: true }).click()
      expect((await rejected).status()).toBeGreaterThanOrEqual(400)
      await expect(editor.getByRole('alert')).toBeVisible()
      const name = uniqueName('SaCreated')
      await input(editor, zh.common.name).fill(name)
      const created = (await save(page, '/entity-types', 'POST')) as Entity
      expect(created).toMatchObject({
        name,
        namespace_id: ns.id,
        status: 'DRAFT',
        current_revision: 0,
      })
      expect(created.label_i18n).toEqual({ 'zh-CN': '中文必填，英文留空' })
      await page.goto(`/ontology/entity-types?q=${name}`)
      await row(page, name).getByRole('button', { name: zh.common.view, exact: true }).click()
      await expect(page.locator('.page-header')).toContainText(name)
      await expect(
        page.locator('.page-header').getByRole('button', { name: zh.common.publish, exact: true }),
      ).toBeVisible()
      // Language is a browser-local preference, so another role or worker's
      // account is not changed by this missing-translation check.
      await page.goto('/account/preferences')
      await page.locator('#locale-mode').selectOption('en-US')
      await page.goto(`/ontology/entity-types?q=${name}`)
      await expect(row(page, name)).toContainText(en.enumDictionaries.untranslated)
      await expect(row(page, name)).toContainText(name)
      await page.goto('/account/preferences')
      await page.locator('#locale-mode').selectOption('zh-CN')
    })

    test('test_0081_entity_delete_cancel_wait_retry_and_last_page_recovery', async ({
      signedIn: page,
      identity,
      evidence,
      network,
    }, info) => {
      const ns = await createNamespace(identity.api)
      const prefix = uniqueName('SaDeletePage')
      const resources: Entity[] = []
      for (let i = 0; i < 21; i++)
        resources.push(
          await createEntity(identity.api, ns.id, {
            name: `${prefix}${String(i).padStart(2, '0')}`,
          }),
        )
      await page.goto(`/ontology/entity-types?q=${prefix}&page=2&page_size=20`)
      await expect(page.locator('tbody tr')).toHaveCount(1)
      const victim = resources[20]!
      // The API order is asserted against the visible row before any mutation.
      await expect(row(page, victim.name)).toBeVisible()
      const writes = observeWrites(page, `/entity-types/${victim.id}`)
      await row(page, victim.name)
        .getByRole('button', { name: zh.common.delete, exact: true })
        .click()
      await page
        .getByRole('alertdialog')
        .getByRole('button', { name: zh.common.cancel, exact: true })
        .click()
      await expect(page.getByRole('alertdialog')).toBeHidden()
      expect(writes).toEqual([])
      await row(page, victim.name)
        .getByRole('button', { name: zh.common.delete, exact: true })
        .click()
      await network.failOnce({ path: `/entity-types/${victim.id}`, method: 'DELETE' })
      const held = await network.hold({ path: `/entity-types/${victim.id}`, method: 'DELETE' })
      info.annotations.push({
        type: 'fault-injection',
        description: 'One DELETE 503 and delayed real transport; successful retry is real',
      })
      try {
        await page
          .getByRole('alertdialog')
          .getByRole('button', { name: zh.common.confirm, exact: true })
          .click()
        await expect.poll(held.hits).toBe(1)
        await expect(page.getByRole('alertdialog')).toBeVisible()
        await expect(
          page
            .getByRole('alertdialog')
            .getByRole('button', { name: zh.common.cancel, exact: true }),
        ).toBeDisabled()
        const failed = waitForApi(page, { path: `/entity-types/${victim.id}`, method: 'DELETE' })
        held.release()
        expect((await failed).status()).toBe(503)
        await expect(page.getByRole('alertdialog')).toBeVisible()
        await expect(row(page, victim.name)).toBeVisible()
        await expect(
          page.getByRole('alert').filter({ hasText: zh.errors.KG.INTERNAL_ERROR }),
        ).toBeVisible()
        const deleted = waitForApi(page, { path: `/entity-types/${victim.id}`, method: 'DELETE' })
        await page
          .getByRole('alertdialog')
          .getByRole('button', { name: zh.common.confirm, exact: true })
          .click()
        await responseData(await deleted)
        await expect(row(page, victim.name)).toHaveCount(0)
        await expect(page.locator('tbody tr')).toHaveCount(20)
        await expect.poll(() => new URL(page.url()).searchParams.get('page') ?? '1').toBe('1')
        const actual = await getData<S['EntityTypePage']>(
          identity.api,
          `/entity-types/page?q=${prefix}&page_size=20`,
        )
        expect(actual.total).toBe(20)
      } finally {
        held.release()
      }
      const used = await createEntity(identity.api, ns.id)
      await domain(identity.api, [used.id])
      await page.goto(`/ontology/entity-types?q=${used.name}`)
      await row(page, used.name)
        .getByRole('button', { name: zh.common.delete, exact: true })
        .click()
      evidence.allowedFailures.push({
        path: `/api/v1/entity-types/${used.id}`,
        method: 'DELETE',
        status: 409,
      })
      const blocked = waitForApi(page, { path: `/entity-types/${used.id}`, method: 'DELETE' })
      await page
        .getByRole('alertdialog')
        .getByRole('button', { name: zh.common.confirm, exact: true })
        .click()
      expect((await (await blocked).json()).code).toBe('KG.RESOURCE_IN_USE')
      await expect(row(page, used.name)).toBeVisible()
      await expect(page.getByRole('alertdialog')).toBeVisible()
    })

    test('test_0082_entity_basic_fields_parent_clear_and_real_revision_conflict', async ({
      signedIn: page,
      identity,
      evidence,
    }) => {
      const ns = await createNamespace(identity.api)
      const parent = await publishEntity(identity.api, await createEntity(identity.api, ns.id))
      const entity = await createEntity(identity.api, ns.id)
      await page.goto(`/ontology/entity-types/${entity.id}`)
      await page
        .locator('.page-header')
        .getByRole('button', { name: zh.common.edit, exact: true })
        .click()
      let editor = overlay(page)
      await input(editor, zh.common.labelZh).fill('更新中文标签')
      await input(editor, zh.common.labelEn).fill('Updated English label')
      await input(editor, zh.common.definitionZh).fill('更新中文定义')
      await input(editor, zh.common.definitionEn).fill('Updated English definition')
      await field(editor, zh.entityType.parentTypes).getByRole('combobox').click()
      await expect(
        page.getByRole('option', { name: `${entity.name} · ${entity.name}`, exact: true }),
      ).toHaveCount(0)
      await page
        .getByRole('option', { name: `${parent.name} · ${parent.name}`, exact: true })
        .click()
      await field(editor, zh.entityType.parentTypes).getByRole('combobox').press('Escape')
      const writes = observeWrites(page, `/entity-types/${entity.id}`)
      await save(page, `/entity-types/${entity.id}`)
      let actual = await getData<Entity>(identity.api, `/entity-types/${entity.id}`)
      expect(actual.label_i18n).toEqual({
        'zh-CN': '更新中文标签',
        'en-US': 'Updated English label',
      })
      expect(actual.definition_i18n).toEqual({
        'zh-CN': '更新中文定义',
        'en-US': 'Updated English definition',
      })
      expect(actual.parent_ids).toEqual([parent.id])
      expect(actual.data_props).toEqual(entity.data_props)
      expect(writes[0]!.body).not.toHaveProperty('data_props')
      await page
        .locator('.page-header')
        .getByRole('button', { name: zh.common.edit, exact: true })
        .click()
      editor = overlay(page)
      await field(editor, zh.entityType.parentTypes).locator('.select-clear').click()
      await save(page, `/entity-types/${entity.id}`)
      actual = await getData<Entity>(identity.api, `/entity-types/${entity.id}`)
      expect(actual.parent_ids).toEqual([])
      const cyclicParent = await createEntity(identity.api, ns.id, { parent_ids: [entity.id] })
      await page.reload()
      await page
        .locator('.page-header')
        .getByRole('button', { name: zh.common.edit, exact: true })
        .click()
      editor = overlay(page)
      await select(
        page,
        editor,
        zh.entityType.parentTypes,
        `${cyclicParent.name} · ${cyclicParent.name}`,
      )
      await field(editor, zh.entityType.parentTypes).getByRole('combobox').press('Escape')
      evidence.allowedFailures.push({
        path: `/api/v1/entity-types/${entity.id}`,
        method: 'PUT',
        status: 422,
      })
      const invalidDependency = waitForApi(page, {
        path: `/entity-types/${entity.id}`,
        method: 'PUT',
      })
      await editor.getByRole('button', { name: zh.common.save, exact: true }).click()
      expect((await invalidDependency).status()).toBe(422)
      expect((await (await invalidDependency).json()).params.reason).toBe('hierarchy_cycle')
      await expect(editor.getByRole('alert')).toBeVisible()
      expect(
        (await getData<Entity>(identity.api, `/entity-types/${entity.id}`)).parent_ids,
      ).toEqual([])
      await field(editor, zh.entityType.parentTypes).locator('.select-clear').click()
      await save(page, `/entity-types/${entity.id}`)
      actual = await getData<Entity>(identity.api, `/entity-types/${entity.id}`)
      await page
        .locator('.page-header')
        .getByRole('button', { name: zh.common.edit, exact: true })
        .click()
      editor = overlay(page)
      await input(editor, zh.common.labelZh).fill('冲突后保留本地草稿')
      await responseData(
        await identity.api.put(`/api/v1/entity-types/${entity.id}`, {
          data: {
            label_i18n: { 'zh-CN': '独立并发写入' },
            if_match: actual.current_revision,
            edit_revision: actual.edit_revision,
          },
        }),
      )
      evidence.allowedFailures.push({
        path: `/api/v1/entity-types/${entity.id}`,
        method: 'PUT',
        status: 409,
      })
      const rejected = waitForApi(page, { path: `/entity-types/${entity.id}`, method: 'PUT' })
      await editor.getByRole('button', { name: zh.common.save, exact: true }).click()
      expect((await rejected).status()).toBe(409)
      await expect(editor.getByRole('alert')).toBeVisible()
      await expect(input(editor, zh.common.labelZh)).toHaveValue('冲突后保留本地草稿')
      expect(
        (await getData<Entity>(identity.api, `/entity-types/${entity.id}`)).data_props,
      ).toEqual(entity.data_props)
      page.once('dialog', (dialog) => dialog.accept())
      await editor.getByRole('button', { name: zh.common.cancel, exact: true }).click()
      await page.reload()
      await page
        .locator('.page-header')
        .getByRole('button', { name: zh.common.edit, exact: true })
        .click()
      await input(overlay(page), zh.common.labelZh).fill('刷新版本后更正保存')
      await save(page, `/entity-types/${entity.id}`)
      expect(
        (await getData<Entity>(identity.api, `/entity-types/${entity.id}`)).label_i18n?.['zh-CN'],
      ).toBe('刷新版本后更正保存')
    })

    test('test_0083_entity_rename_identity_and_published_readonly', async ({
      signedIn: page,
      identity,
      evidence,
    }) => {
      const ns = await createNamespace(identity.api)
      const entity = await createEntity(identity.api, ns.id)
      const duplicate = await createEntity(identity.api, ns.id)
      await page.goto(`/ontology/entity-types/${entity.id}`)
      await page
        .locator('.page-header')
        .getByRole('button', { name: zh.common.rename, exact: true })
        .click()
      const dialog = overlay(page)
      for (const invalid of ['9 invalid name', duplicate.name]) {
        await dialog.getByRole('textbox').fill(invalid)
        for (const status of [400, 409, 422])
          evidence.allowedFailures.push({
            path: `/api/v1/entity-types/${entity.id}/rename`,
            method: 'PATCH',
            status,
          })
        const rejected = waitForApi(page, {
          path: `/entity-types/${entity.id}/rename`,
          method: 'PATCH',
        })
        await dialog.getByRole('button', { name: zh.common.save, exact: true }).click()
        expect((await rejected).status()).toBeGreaterThanOrEqual(400)
        await expect(dialog).toBeVisible()
        const unchanged = await getData<Entity>(identity.api, `/entity-types/${entity.id}`)
        expect(unchanged).toEqual(entity)
      }
      const name = uniqueName('SaRenamed')
      await dialog.getByRole('textbox').fill(name)
      await save(page, `/entity-types/${entity.id}/rename`, 'PATCH')
      const renamed = await getData<Entity>(identity.api, `/entity-types/${entity.id}`)
      expect(renamed.name).toBe(name)
      expect(renamed.iri).toBe(ns.iri + name)
      expect(renamed.data_props?.[0]?.iri).toContain(name)
      await expect(page.locator('.page-header')).toContainText(renamed.iri)
      await publishThroughUI(page, `/entity-types/${entity.id}`)
      const writes = observeWrites(page)
      await expect(
        page.locator('.page-header').getByRole('button', { name: zh.common.rename, exact: true }),
      ).toHaveCount(0)
      await expect(
        page.locator('.page-header').getByRole('button', { name: zh.common.edit, exact: true }),
      ).toHaveCount(0)
      expect(writes).toEqual([])
    })

    test('test_0084_property_crud_preserves_falsy_defaults_and_other_properties', async ({
      signedIn: page,
      identity,
    }) => {
      const ns = await createNamespace(identity.api)
      const defaults = [
        { ...property('Zero'), datatype: 'integer', default_value: '0' },
        { ...property('False'), datatype: 'boolean', default_value: 'false' },
        { ...property('Null'), default_value: null },
        { ...property('Decimal'), datatype: 'decimal', default_value: '001.2500' },
      ]
      const entity = await createEntity(identity.api, ns.id, { data_props: defaults })
      await page.goto(`/ontology/entity-types/${entity.id}`)
      await page.getByRole('tab', { name: zh.entityType.dataProps, exact: true }).click()
      await page.getByRole('button', { name: zh.entityType.addProp, exact: true }).click()
      let editor = overlay(page)
      await input(editor, zh.common.name).fill('9 invalid')
      await input(editor, zh.common.labelZh).fill('新增数据属性')
      await editor.getByRole('button', { name: zh.common.save, exact: true }).click()
      await expect(input(editor, zh.common.name)).toHaveAttribute('aria-invalid', 'true')
      await expect(input(editor, zh.common.name)).toBeFocused()
      await input(editor, zh.common.name).fill('Added')
      await input(editor, zh.common.labelZh).fill('新增数据属性')
      await input(editor, zh.common.labelEn).fill('Added property')
      await select(page, editor, zh.common.datatype, zh.entityProps.datatypes.decimal)
      await input(editor, zh.entityProps.defaultValue).fill('0002.5000')
      await input(editor, zh.entityProps.minCardinality).fill('0')
      await input(editor, zh.entityProps.maxCardinality).fill('2')
      await input(editor, zh.entityProps.minValue).fill('0')
      await input(editor, zh.entityProps.maxValue).fill('0009.5000')
      await input(editor, zh.entityProps.sourceClauseRef).fill('example.org/spec#clause-1')
      await save(page, `/entity-types/${entity.id}`)
      let actual = await getData<Entity>(identity.api, `/entity-types/${entity.id}`)
      expect(actual.data_props?.filter((item) => item.name !== 'Added')).toEqual(entity.data_props)
      expect(actual.data_props?.find((item) => item.name === 'Added')).toMatchObject({
        default_value: '0002.5000',
        min_cardinality: 0,
        max_cardinality: 2,
        min_value: '0',
        max_value: '0009.5000',
        source_clause_ref: 'example.org/spec#clause-1',
      })
      await row(page, 'Added').getByRole('button', { name: zh.common.edit, exact: true }).click()
      editor = overlay(page)
      await input(editor, zh.entityProps.defaultValue).fill('')
      await editor.getByRole('switch', { name: zh.common.nullable, exact: true }).uncheck()
      await input(editor, zh.entityProps.minCardinality).fill('1')
      await input(editor, zh.entityProps.maxCardinality).fill('3')
      await input(editor, zh.entityProps.minValue).fill('1.2500')
      await input(editor, zh.entityProps.maxValue).fill('0008.7500')
      await input(editor, zh.entityProps.sourceClauseRef).fill('example.org/spec#clause-2')
      await save(page, `/entity-types/${entity.id}`)
      actual = await getData<Entity>(identity.api, `/entity-types/${entity.id}`)
      expect(actual.data_props?.find((item) => item.name === 'Added')).toMatchObject({
        default_value: null,
        nullable: false,
        min_cardinality: 1,
        max_cardinality: 3,
        min_value: '1.2500',
        max_value: '0008.7500',
        source_clause_ref: 'example.org/spec#clause-2',
      })
      expect(actual.data_props?.filter((item) => item.name !== 'Added')).toEqual(entity.data_props)
      await page.reload()
      await page.getByRole('tab', { name: zh.entityType.dataProps, exact: true }).click()
      await row(page, 'Added').getByRole('button', { name: zh.common.edit, exact: true }).click()
      editor = overlay(page)
      await expect(input(editor, zh.entityProps.defaultValue)).toHaveValue('')
      await expect(
        editor.getByRole('switch', { name: zh.common.nullable, exact: true }),
      ).not.toBeChecked()
      await expect(input(editor, zh.entityProps.minCardinality)).toHaveValue('1')
      await expect(input(editor, zh.entityProps.maxCardinality)).toHaveValue('3')
      await expect(input(editor, zh.entityProps.minValue)).toHaveValue('1.2500')
      await expect(input(editor, zh.entityProps.maxValue)).toHaveValue('0008.7500')
      await expect(input(editor, zh.entityProps.sourceClauseRef)).toHaveValue(
        'example.org/spec#clause-2',
      )
      await editor.getByRole('button', { name: zh.common.cancel, exact: true }).click()
      await row(page, 'Added').getByRole('button', { name: zh.common.delete, exact: true }).click()
      const removed = waitForApi(page, { path: `/entity-types/${entity.id}`, method: 'PUT' })
      await page
        .getByRole('alertdialog')
        .getByRole('button', { name: zh.common.confirm, exact: true })
        .click()
      await responseData(await removed)
      await expect(row(page, 'Added')).toHaveCount(0)
      actual = await getData<Entity>(identity.api, `/entity-types/${entity.id}`)
      expect(actual.data_props).toEqual(entity.data_props)
      expect(actual.data_props?.map((item) => item.default_value)).toEqual([
        '0',
        'false',
        null,
        '001.2500',
      ])
    })
  })
}

for (const role of ['ADMIN', 'EDITOR'] as const) {
  test.describe(`semantic asset acceptance ${role}`, () => {
    test.use({ role })

    test('test_0085_enum_pin_default_validation_upgrade_and_read_retry', async ({
      signedIn: page,
      identity,
      network,
    }, info) => {
      const ns = await createNamespace(identity.api)
      const name = uniqueName('SaDictionary')
      const payload: S['EnumDictionaryInput'] = {
        name,
        label_i18n: { 'zh-CN': name },
        definition_i18n: { 'zh-CN': '验收枚举定义' },
        entries: [{ value: 'A', label_i18n: { 'zh-CN': '甲' } }],
      }
      const dictionary = await responseData<S['EnumDictionaryOut']>(
        await identity.api.post('/api/v1/governance/enum-dictionaries', { data: payload }),
      )
      const next = {
        ...payload,
        entries: [...payload.entries, { value: 'B', label_i18n: { 'zh-CN': '乙' } }],
      }
      await responseData(
        await identity.api.put(`/api/v1/governance/enum-dictionaries/${dictionary.id}`, {
          data: next,
          headers: { 'If-Match': '1' },
        }),
      )
      const entity = await createEntity(identity.api, ns.id)
      await page.goto(`/ontology/entity-types/${entity.id}`)
      await page.getByRole('tab', { name: zh.entityType.dataProps, exact: true }).click()
      await page.getByRole('button', { name: zh.entityType.addProp, exact: true }).click()
      let editor = overlay(page)
      await input(editor, zh.common.name).fill('EnumPinned')
      await input(editor, zh.common.labelZh).fill('固定枚举属性')
      await select(page, editor, zh.common.datatype, zh.entityProps.datatypes.enum)
      await field(editor, zh.entityProps.dictionary).getByRole('combobox').fill(name)
      await page.getByRole('option', { name: `${name} · ${name}`, exact: true }).click()
      await select(
        page,
        editor,
        zh.enumDictionaries.pinnedRevision,
        zh.enumDictionaries.revisionLabel.replace('{revision}', '2'),
      )
      await select(page, editor, zh.entityProps.defaultValue, 'B · 乙')
      await select(
        page,
        editor,
        zh.enumDictionaries.pinnedRevision,
        zh.enumDictionaries.revisionLabel.replace('{revision}', '1'),
      )
      const writes = observeWrites(page, `/entity-types/${entity.id}`)
      await editor.getByRole('button', { name: zh.common.save, exact: true }).click()
      await expect(
        field(editor, zh.entityProps.defaultValue).getByRole('combobox'),
      ).toHaveAttribute('aria-invalid', 'true')
      expect(writes).toEqual([])
      await select(page, editor, zh.entityProps.defaultValue, 'A · 甲')
      await save(page, `/entity-types/${entity.id}`)
      const before = await getData<Entity>(identity.api, `/entity-types/${entity.id}`)
      expect(before.data_props?.find((item) => item.name === 'EnumPinned')).toMatchObject({
        enum_dict_id: dictionary.id,
        enum_dict_revision: 1,
        default_value: 'A',
      })
      await responseData(
        await identity.api.put(`/api/v1/governance/enum-dictionaries/${dictionary.id}`, {
          data: {
            ...next,
            entries: [...next.entries, { value: 'C', label_i18n: { 'zh-CN': '丙' } }],
          },
          headers: { 'If-Match': '2' },
        }),
      )
      await network.failOnce({ path: `/governance/enum-dictionaries/${dictionary.id}/revisions` })
      info.annotations.push({
        type: 'fault-injection',
        description: 'One enum history GET 503; retry uses real service',
      })
      await row(page, 'EnumPinned')
        .getByRole('button', { name: zh.common.edit, exact: true })
        .click()
      editor = overlay(page)
      await expect(
        editor.getByRole('alert').filter({ hasText: zh.errors.KG.INTERNAL_ERROR }),
      ).toBeVisible()
      await expect(
        field(editor, zh.enumDictionaries.pinnedRevision).getByRole('combobox'),
      ).toHaveValue('1')
      await editor
        .getByRole('alert')
        .filter({ hasText: zh.errors.KG.INTERNAL_ERROR })
        .getByRole('button', { name: zh.enumDictionaries.retry, exact: true })
        .click()
      await expect(
        editor
          .getByRole('alert')
          .filter({ hasText: zh.entityProps.newerVersion.replace('{revision}', '3') }),
      ).toBeVisible()
      await expect(
        field(editor, zh.enumDictionaries.pinnedRevision).getByRole('combobox'),
      ).toHaveValue(zh.enumDictionaries.revisionLabel.replace('{revision}', '1'))
      await expect(field(editor, zh.entityProps.defaultValue).getByRole('combobox')).toHaveValue(
        'A · 甲',
      )
      const after = await getData<Entity>(identity.api, `/entity-types/${entity.id}`)
      expect(after.data_props).toEqual(before.data_props)
      expect(writes).toHaveLength(1)
    })

    test('test_0086_entity_publication_revision_and_frozen_ontology_conflict', async ({
      signedIn: page,
      identity,
      evidence,
    }) => {
      const ns = await createNamespace(identity.api)
      const entity = await createEntity(identity.api, ns.id)
      await page.goto(`/ontology/entity-types/${entity.id}`)
      await publishThroughUI(page, `/entity-types/${entity.id}`)
      const ontology = await frozenOntology(identity.api, [entity.id])
      const original = await frozenResource(identity.api, ontology.id, entity.id)
      expect(original.revision).toBe(1)
      await beginRevision(page, `/entity-types/${entity.id}`)
      await page.getByRole('tab', { name: zh.entityType.dataProps, exact: true }).click()
      await row(page, 'Kept').getByRole('button', { name: zh.common.edit, exact: true }).click()
      await input(overlay(page), zh.common.labelZh).fill('新工作稿属性')
      await save(page, `/entity-types/${entity.id}`)
      await publishThroughUI(page, `/entity-types/${entity.id}`)
      const current = await getData<Entity>(identity.api, `/entity-types/${entity.id}`)
      expect(current).toMatchObject({ status: 'PUBLISHED', current_revision: 2 })
      expect(current.data_props?.[0]?.label_i18n?.['zh-CN']).toBe('新工作稿属性')
      expect(await frozenResource(identity.api, ontology.id, entity.id)).toEqual(original)
      await page.getByRole('tab', { name: zh.entityType.references, exact: true }).click()
      await expect(page.locator('.revision-list li')).toHaveCount(2)
      await expect(page.locator('.inspection-main')).toContainText(ontology.label_i18n!['zh-CN']!)
      await page.goto(`/ontology/entity-types?q=${entity.name}&view=table`)
      await inspectPin(page, entity.name, ontology.name)
      await page.goto(`/ontology/entity-types/${entity.id}`)
      await beginRevision(page, `/entity-types/${entity.id}`)
      const accepted = await getData<Entity>(identity.api, `/entity-types/${entity.id}`)
      await responseData(
        await identity.api.put(`/api/v1/entity-types/${entity.id}`, {
          data: {
            label_i18n: { 'zh-CN': '并发更新后发布冲突' },
            if_match: accepted.current_revision,
            edit_revision: accepted.edit_revision,
          },
        }),
      )
      evidence.allowedFailures.push({
        path: `/api/v1/entity-types/${entity.id}/publish`,
        method: 'POST',
        status: 409,
      })
      const rejected = waitForApi(page, {
        path: `/entity-types/${entity.id}/publish`,
        method: 'POST',
      })
      await page
        .locator('.page-header')
        .getByRole('button', { name: zh.common.publish, exact: true })
        .click()
      expect((await rejected).status()).toBe(409)
      await expect(
        page.getByRole('alert').filter({ hasText: zh.assetsUx.publishConflict }),
      ).toBeVisible()
      expect((await getData<Entity>(identity.api, `/entity-types/${entity.id}`)).status).toBe(
        'DRAFT',
      )
      expect(await frozenResource(identity.api, ontology.id, entity.id)).toEqual(original)
    })

    test('test_0088_direct_and_attributed_relation_creation_validates_endpoints', async ({
      signedIn: page,
      identity,
    }) => {
      const catalog = await endpoints(identity.api)
      for (const attributed of [false, true]) {
        await page.goto('/ontology/relation-types')
        await page
          .locator('.page-header')
          .getByRole('button', { name: zh.common.create, exact: true })
          .click()
        const editor = overlay(page)
        const name = uniqueName(attributed ? 'SaAttributed' : 'SaDirect')
        await input(editor, zh.common.name).fill(name)
        await select(page, editor, zh.common.namespace, catalog.ns.prefix)
        const writes = observeWrites(page, '/relations')
        await editor.getByRole('button', { name: zh.common.save, exact: true }).click()
        await expect(field(editor, zh.relation.domain).getByRole('combobox')).toHaveAttribute(
          'aria-invalid',
          'true',
        )
        await expect(field(editor, zh.relation.range).getByRole('combobox')).toHaveAttribute(
          'aria-invalid',
          'true',
        )
        await expect(input(editor, zh.common.labelZh)).toHaveAttribute('aria-invalid', 'true')
        expect(writes).toEqual([])
        await input(editor, zh.common.labelZh).fill(name)
        await input(editor, zh.common.labelEn).fill(name + ' English')
        await select(page, editor, zh.relation.domain, catalog.source.name)
        await select(page, editor, zh.relation.range, catalog.target.name)
        await field(editor, zh.relation.enableAttributes)
          .getByRole('checkbox')
          .setChecked(attributed)
        const bounds = editor.getByRole('spinbutton')
        await bounds.nth(0).fill('3')
        await bounds.nth(1).fill('2')
        await bounds.nth(2).fill('4')
        await bounds.nth(3).fill('3')
        await editor.getByRole('button', { name: zh.common.save, exact: true }).click()
        for (let i = 0; i < 4; i++)
          await expect(bounds.nth(i)).toHaveAttribute('aria-invalid', 'true')
        expect(writes).toEqual([])
        await bounds.nth(1).fill('5')
        await bounds.nth(3).fill('6')
        const created = (await save(page, '/relations', 'POST')) as Relation
        expect(created).toMatchObject({
          name,
          status: 'DRAFT',
          current_revision: 0,
          enable_attributes: attributed,
        })
        expect(created.domain_spec).toMatchObject({
          type_id: catalog.source.id,
          cardinality: { min: 3, max: 5 },
        })
        expect(created.range_spec).toMatchObject({
          type_id: catalog.target.id,
          cardinality: { min: 4, max: 6 },
        })
        expect(created.assoc_resource_id === null).toBe(!attributed)
        expect(writes).toHaveLength(1)
      }
    })

    test('test_0089_relation_semantics_correct_both_bounds_and_single_save', async ({
      signedIn: page,
      identity,
    }) => {
      const catalog = await endpoints(identity.api)
      const inverse = await createRelation(identity.api, catalog, {
        domain_spec: { type_id: catalog.target.id },
        range_spec: { type_id: catalog.source.id },
      })
      const relation = await createRelation(identity.api, catalog, { enable_attributes: true })
      await openRelationEdit(page, relation)
      const editor = overlay(page)
      const writes = observeWrites(page, `/relations/${relation.id}`)
      await input(editor, zh.common.definitionZh).fill('保持基数与OWL独立')
      await input(editor, zh.common.definitionEn).fill('Cardinality is independent of OWL')
      await select(page, editor, zh.relation.inverseOf, `${inverse.name} · ${inverse.name}`)
      for (const label of [
        zh.relation.functional,
        zh.relation.inverseFunctional,
        zh.relation.symmetric,
      ])
        await editor.getByRole('checkbox', { name: label, exact: true }).check()
      await expect(field(editor, zh.relation.enableAttributes).getByRole('checkbox')).toBeDisabled()
      await expect(field(editor, zh.relation.enableAttributes).getByRole('checkbox')).toBeChecked()
      const bounds = editor.getByRole('spinbutton')
      for (const [index, value] of ['3', '2', '4', '3'].entries())
        await bounds.nth(index).fill(value)
      await editor.getByRole('button', { name: zh.common.save, exact: true }).click()
      for (let i = 0; i < 4; i++)
        await expect(bounds.nth(i)).toHaveAttribute('aria-invalid', 'true')
      expect(writes).toEqual([])
      await bounds.nth(1).fill('5')
      await bounds.nth(3).fill('6')
      await bounds.nth(3).press('Tab')
      for (let i = 0; i < 4; i++)
        await expect(bounds.nth(i)).not.toHaveAttribute('aria-invalid', 'true')
      await save(page, `/relations/${relation.id}`)
      expect(writes).toHaveLength(1)
      const actual = await getData<Relation>(identity.api, `/relations/${relation.id}`)
      expect(actual.domain_spec.cardinality).toMatchObject({ min: 3, max: 5 })
      expect(actual.range_spec.cardinality).toMatchObject({ min: 4, max: 6 })
      expect(actual.owl).toMatchObject({
        functional: true,
        inverse_functional: true,
        symmetric: true,
        transitive: false,
      })
      expect(actual.inverse_of).toBe(inverse.id)
      expect(actual.definition_i18n).toEqual({
        'zh-CN': '保持基数与OWL独立',
        'en-US': 'Cardinality is independent of OWL',
      })
      expect(actual.enable_attributes).toBe(true)
      expect(actual.assoc_resource_id).toBe(relation.assoc_resource_id)
      // The backend forbids transitive with (inverse) functional. Exercise the
      // transitive toggle in a second compatible state, retaining cardinalities.
      await openRelationEdit(page, actual)
      await overlay(page)
        .getByRole('checkbox', { name: zh.relation.functional, exact: true })
        .uncheck()
      await overlay(page)
        .getByRole('checkbox', { name: zh.relation.inverseFunctional, exact: true })
        .uncheck()
      await overlay(page)
        .getByRole('checkbox', { name: zh.relation.transitive, exact: true })
        .check()
      await save(page, `/relations/${relation.id}`)
      const transitive = await getData<Relation>(identity.api, `/relations/${relation.id}`)
      expect(transitive.owl).toMatchObject({
        functional: false,
        inverse_functional: false,
        symmetric: true,
        transitive: true,
      })
      expect(transitive.domain_spec.cardinality).toEqual(actual.domain_spec.cardinality)
      expect(transitive.range_spec.cardinality).toEqual(actual.range_spec.cardinality)
      expect(writes).toHaveLength(2)
    })

    test('test_0089_relation_failed_semantic_save_keeps_inputs_for_real_retry', async ({
      signedIn: page,
      identity,
      network,
    }, info) => {
      const catalog = await endpoints(identity.api)
      const relation = await createRelation(identity.api, catalog)
      await openRelationEdit(page, relation)
      await input(overlay(page), zh.common.definitionZh).fill('失败后仍在编辑器')
      await network.failOnce({ path: `/relations/${relation.id}`, method: 'PUT' })
      info.annotations.push({
        type: 'fault-injection',
        description: 'One semantic PUT 503; retry is a real write',
      })
      const failed = waitForApi(page, { path: `/relations/${relation.id}`, method: 'PUT' })
      await overlay(page).getByRole('button', { name: zh.common.save, exact: true }).click()
      expect((await failed).status()).toBe(503)
      await expect(input(overlay(page), zh.common.definitionZh)).toHaveValue('失败后仍在编辑器')
      await expect(overlay(page).getByRole('alert')).toBeVisible()
      expect(await getData<Relation>(identity.api, `/relations/${relation.id}`)).toEqual(relation)
      await save(page, `/relations/${relation.id}`)
      expect(
        (await getData<Relation>(identity.api, `/relations/${relation.id}`)).definition_i18n?.[
          'zh-CN'
        ],
      ).toBe('失败后仍在编辑器')
    })

    test('test_0090_late_relation_read_rename_transaction_and_busy_retry', async ({
      signedIn: page,
      identity,
      network,
      evidence,
    }, info) => {
      const catalog = await endpoints(identity.api)
      const prefix = uniqueName('SaLate')
      const first = await createRelation(identity.api, catalog, {
        name: prefix + 'A',
        label_i18n: { 'zh-CN': prefix + 'A' },
      })
      const second = await createRelation(identity.api, catalog, {
        name: prefix + 'B',
        label_i18n: { 'zh-CN': prefix + 'B' },
      })
      await page.goto(`/ontology/relation-types?q=${prefix}&view=table`)
      await settleApi(page, evidence)
      const late = await network.hold({ path: `/relations/${first.id}` })
      info.annotations.push({
        type: 'controlled-delay',
        description: 'Delayed GET A and PUT B retain real server responses',
      })
      try {
        await row(page, first.name)
          .getByRole('button', { name: zh.common.edit, exact: true })
          .click()
        await expect.poll(late.hits).toBe(1)
        if (await overlay(page).isVisible())
          await overlay(page).getByRole('button', { name: zh.common.cancel, exact: true }).click()
        await row(page, second.name)
          .getByRole('button', { name: zh.common.edit, exact: true })
          .click()
        await expect(input(overlay(page), zh.common.name)).toHaveValue(second.name)
        await input(overlay(page), zh.common.labelZh).fill('B原草稿保留')
        late.release()
        await settleApi(page, evidence)
        await expect(input(overlay(page), zh.common.labelZh)).toHaveValue('B原草稿保留')
      } finally {
        late.release()
      }
      const writes = observeWrites(page)
      await input(overlay(page), zh.common.name).fill(first.name)
      evidence.allowedFailures.push({
        path: `/api/v1/relations/${second.id}`,
        method: 'PUT',
        status: 422,
      })
      const rejected = waitForApi(page, { path: `/relations/${second.id}`, method: 'PUT' })
      await overlay(page).getByRole('button', { name: zh.common.save, exact: true }).click()
      expect((await rejected).status()).toBe(422)
      expect(await getData<Relation>(identity.api, `/relations/${second.id}`)).toEqual(second)
      await expect(input(overlay(page), zh.common.labelZh)).toHaveValue('B原草稿保留')
      const correctedName = uniqueName('SaCorrected')
      await input(overlay(page), zh.common.name).fill(correctedName)
      const pending = await network.hold({ path: `/relations/${second.id}`, method: 'PUT' })
      try {
        await overlay(page).getByRole('button', { name: zh.common.save, exact: true }).click()
        await expect.poll(pending.hits).toBe(1)
        await overlay(page).locator('.ui-overlay-close').click()
        await expect(overlay(page)).toBeVisible()
        await expect(input(overlay(page), zh.common.name)).toHaveValue(correctedName)
        const completed = waitForApi(page, { path: `/relations/${second.id}`, method: 'PUT' })
        pending.release()
        await responseData(await completed)
        await expect(overlay(page)).toBeHidden()
      } finally {
        pending.release()
      }
      const actual = await getData<Relation>(identity.api, `/relations/${second.id}`)
      expect(actual.name).toBe(correctedName)
      expect(actual.label_i18n?.['zh-CN']).toBe('B原草稿保留')
      expect(actual.edit_revision).toBe(second.edit_revision + 1)
      expect(await getData<Relation>(identity.api, `/relations/${first.id}`)).toEqual(first)
      expect(writes.map((item) => item.path)).toEqual([
        `/api/v1/relations/${second.id}`,
        `/api/v1/relations/${second.id}`,
      ])
      for (const item of writes)
        expect(item.body).toMatchObject({ edit_revision: second.edit_revision })
    })

    test('test_0092_relation_publication_frozen_semantics_and_referenced_delete', async ({
      signedIn: page,
      identity,
      evidence,
    }) => {
      const catalog = await endpoints(identity.api)
      const relation = await createRelation(identity.api, catalog, {
        owl: { functional: false, inverse_functional: false, symmetric: true, transitive: false },
        domain_spec: { type_id: catalog.source.id, cardinality: { min: 1, max: 3 } },
      })
      await page.goto(`/ontology/relation-types?q=${relation.name}`)
      const published = waitForApi(page, {
        path: `/relations/${relation.id}/publish`,
        method: 'POST',
      })
      await row(page, relation.name)
        .getByRole('button', { name: zh.common.publish, exact: true })
        .click()
      await responseData(await published)
      const ontology = await frozenOntology(identity.api, [
        catalog.source.id,
        catalog.target.id,
        relation.id,
      ])
      const frozen = await frozenResource(identity.api, ontology.id, relation.id)
      expect(frozen.revision).toBe(1)
      const accepted = await getData<Relation>(identity.api, `/relations/${relation.id}`)
      expect(accepted).toMatchObject({
        status: 'PUBLISHED',
        current_revision: 1,
        domain_spec: relation.domain_spec,
        range_spec: relation.range_spec,
        owl: relation.owl,
      })
      // Published rows expose a blocked delete. A fresh referenced draft tests
      // the actual RESOURCE_IN_USE rejection, distinct from ALREADY_PUBLISHED.
      await expect(
        row(page, relation.name).getByRole('button', { name: zh.common.delete, exact: true }),
      ).toHaveCount(0)
      const referenced = await createRelation(identity.api, catalog)
      await domain(identity.api, [referenced.id])
      await page.goto(`/ontology/relation-types?q=${referenced.name}`)
      await row(page, referenced.name)
        .getByRole('button', { name: zh.common.delete, exact: true })
        .click()
      evidence.allowedFailures.push({
        path: `/api/v1/relations/${referenced.id}`,
        method: 'DELETE',
        status: 409,
      })
      const rejected = waitForApi(page, { path: `/relations/${referenced.id}`, method: 'DELETE' })
      await page
        .getByRole('alertdialog')
        .getByRole('button', { name: zh.common.confirm, exact: true })
        .click()
      expect((await (await rejected).json()).code).toBe('KG.RESOURCE_IN_USE')
      await expect(page.getByRole('alert')).toContainText(
        zh.errors.KG.RESOURCE_IN_USE.replace('{count}', '1'),
      )
      await expect(row(page, referenced.name)).toBeVisible()
      await page
        .getByRole('alertdialog')
        .getByRole('button', { name: zh.common.cancel, exact: true })
        .click()
      const unused = await createRelation(identity.api, catalog)
      await page.goto(`/ontology/relation-types?q=${unused.name}`)
      await row(page, unused.name)
        .getByRole('button', { name: zh.common.delete, exact: true })
        .click()
      const deleted = waitForApi(page, { path: `/relations/${unused.id}`, method: 'DELETE' })
      await page
        .getByRole('alertdialog')
        .getByRole('button', { name: zh.common.confirm, exact: true })
        .click()
      await responseData(await deleted)
      await expect(row(page, unused.name)).toHaveCount(0)
      await page.reload()
      await expect(row(page, unused.name)).toHaveCount(0)
      expect(await frozenResource(identity.api, ontology.id, relation.id)).toEqual(frozen)
    })

    test('test_0094_detail_edit_command_consumption_and_return_context', async ({
      signedIn: page,
      identity,
    }) => {
      const catalog = await endpoints(identity.api)
      const prefix = uniqueName('SaReturn')
      const relations: Relation[] = []
      for (let i = 0; i < 21; i++)
        relations.push(
          await createRelation(identity.api, catalog, {
            name: `${prefix}${String(i).padStart(2, '0')}`,
          }),
        )
      const parentDomain = await domain(
        identity.api,
        relations.map((item) => item.id),
      )
      const target = relations[20]!
      const query = new URLSearchParams({
        q: prefix,
        status: 'DRAFT',
        domain: String(parentDomain.id),
        view: 'card',
        page: '2',
        page_size: '20',
      })
      await page.goto(`/ontology/relation-types/${target.id}?${query}`)
      const assertContext = () => {
        const current = new URL(page.url()).searchParams
        for (const [key, value] of query) expect(current.get(key), key).toBe(value)
        expect(current.has('edit')).toBe(false)
      }
      await page
        .locator('.page-header')
        .getByRole('button', { name: zh.common.edit, exact: true })
        .click()
      await expect(input(overlay(page), zh.common.name)).toHaveValue(target.name)
      await expect.poll(() => new URL(page.url()).searchParams.has('edit')).toBe(false)
      assertContext()
      await overlay(page).getByRole('button', { name: zh.common.cancel, exact: true }).click()
      await expect(overlay(page)).toBeHidden()
      await page.goBack()
      await expect(page).toHaveURL(
        (url) => url.pathname === `/ontology/relation-types/${target.id}`,
      )
      assertContext()
      await page
        .locator('.page-header')
        .getByRole('link', { name: zh.ui.backList, exact: true })
        .click()
      await expect(page).toHaveURL((url) => url.pathname === '/ontology/relation-types')
      assertContext()
      await expect(overlay(page)).toBeHidden()
      await page.reload()
      await expect(overlay(page)).toBeHidden()
      await expect(page.locator('.rel-card')).toHaveCount(1)
      assertContext()
    })

    test('test_0095_relation_revision_keeps_history_and_frozen_ontology', async ({
      signedIn: page,
      identity,
      evidence,
    }) => {
      const catalog = await endpoints(identity.api)
      const relation = await createRelation(identity.api, catalog)
      await page.goto(`/ontology/relation-types/${relation.id}`)
      await publishThroughUI(page, `/relations/${relation.id}`)
      const ontology = await frozenOntology(identity.api, [
        catalog.source.id,
        catalog.target.id,
        relation.id,
      ])
      const original = await frozenResource(identity.api, ontology.id, relation.id)
      await beginRevision(page, `/relations/${relation.id}`)
      await page
        .locator('.page-header')
        .getByRole('button', { name: zh.common.edit, exact: true })
        .click()
      await expect(input(overlay(page), zh.common.name)).toHaveValue(relation.name)
      await input(overlay(page), zh.common.definitionZh).fill('关系第二版工作定义')
      await save(page, `/relations/${relation.id}`)
      await page.goto(`/ontology/relation-types/${relation.id}`)
      await publishThroughUI(page, `/relations/${relation.id}`)
      const current = await getData<Relation>(identity.api, `/relations/${relation.id}`)
      expect(current).toMatchObject({ status: 'PUBLISHED', current_revision: 2 })
      expect(current.definition_i18n?.['zh-CN']).toBe('关系第二版工作定义')
      expect(await frozenResource(identity.api, ontology.id, relation.id)).toEqual(original)
      await page.getByRole('tab', { name: zh.relationDetail.references, exact: true }).click()
      await expect(page.locator('.revision-list li')).toHaveCount(2)
      await page.goto(`/ontology/relation-types?q=${relation.name}&view=table`)
      await inspectPin(page, relation.name, ontology.name)
      await page.goto(`/ontology/relation-types/${relation.id}`)
      await beginRevision(page, `/relations/${relation.id}`)
      const accepted = await getData<Relation>(identity.api, `/relations/${relation.id}`)
      await responseData(
        await identity.api.put(`/api/v1/relations/${relation.id}`, {
          data: {
            label_i18n: { 'zh-CN': '并发关系更新' },
            if_match: accepted.current_revision,
            edit_revision: accepted.edit_revision,
          },
        }),
      )
      evidence.allowedFailures.push({
        path: `/api/v1/relations/${relation.id}/publish`,
        method: 'POST',
        status: 409,
      })
      const rejected = waitForApi(page, {
        path: `/relations/${relation.id}/publish`,
        method: 'POST',
      })
      await page
        .locator('.page-header')
        .getByRole('button', { name: zh.common.publish, exact: true })
        .click()
      expect((await rejected).status()).toBe(409)
      await expect(
        page.getByRole('alert').filter({ hasText: zh.assetsUx.publishConflict }),
      ).toBeVisible()
      expect((await getData<Relation>(identity.api, `/relations/${relation.id}`)).status).toBe(
        'DRAFT',
      )
      expect(await frozenResource(identity.api, ontology.id, relation.id)).toEqual(original)
    })
  })
}

for (const role of ['ADMIN', 'EDITOR', 'VIEWER'] as const) {
  test.describe(`semantic asset acceptance ${role}`, () => {
    test.use({ role })

    test('test_0079_entity_real_page_totals_filters_capacity_and_return_url', async ({
      signedIn: page,
      identity,
      evidence,
    }, info) => {
      const ns = await createNamespace(identity.api)
      const prefix = uniqueName('SaEntityWindow')
      const resources: Entity[] = []
      for (let i = 0; i < 45; i++)
        resources.push(
          await createEntity(identity.api, ns.id, {
            name: `${prefix}${String(i).padStart(2, '0')}`,
            ...(i === 1 ? { label_i18n: { 'en-US': `${prefix}Violation` } } : {}),
          }),
        )
      const scoped = await domain(
        identity.api,
        resources.slice(0, 23).map((item) => item.id),
      )
      const published = await publishEntity(identity.api, resources[0]!)
      const invalidOntology = await draftOntology(identity.api, [resources[1]!.id])
      const report = await responseData<S['ValidationReportOut']>(
        await identity.api.post(
          `/api/v1/validation/ontologies/${invalidOntology.id}?target=WORKING`,
        ),
      )
      const findings = await getData<S['ValidationResultOut'][]>(
        identity.api,
        `/validation/reports/${report.report_id}/results`,
      )
      expect(findings).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            check_code: 'A02',
            state: 'VIOLATION',
            focus_node: resources[1]!.iri,
          }),
        ]),
      )
      await page.goto(`/ontology/entity-types?q=${prefix}&page_size=20`)
      await expect(page.locator('tbody tr')).toHaveCount(20)
      const stats = await getData<S['EntityTypeStatsOut']>(identity.api, '/entity-types/stats')
      await expect(
        page
          .locator('.asset-status-filter button')
          .filter({ hasText: zh.entityType.total })
          .locator('strong'),
      ).toHaveText(new Intl.NumberFormat('zh-CN').format(stats.total))
      await expect(page.locator('.ui-pagination')).toContainText('45')
      await page
        .locator('.ui-pagination')
        .getByRole('button', { name: '下一页', exact: true })
        .click()
      await expect(page.locator('tbody tr')).toHaveCount(20)
      await page
        .locator('.ui-pagination')
        .getByRole('button', { name: '下一页', exact: true })
        .click()
      await expect(page.locator('tbody tr')).toHaveCount(5)
      await page
        .locator('.view-switcher')
        .getByRole('button', { name: zh.common.viewCard, exact: true })
        .click()
      await expect(page.locator('.type-card')).toHaveCount(5)
      await page.locator('.ui-pagination select').selectOption('50')
      await expect(page.locator('.type-card')).toHaveCount(45)
      await page
        .locator('.view-switcher')
        .getByRole('button', { name: zh.common.viewTable, exact: true })
        .click()
      await expect(page.locator('tbody tr')).toHaveCount(45)
      await page.locator('.asset-domain-filter').getByRole('combobox').click()
      await page
        .getByRole('option', { name: `${scoped.name} · ${scoped.name}`, exact: true })
        .click()
      await page
        .locator('.asset-status-filter button')
        .filter({ hasText: zh.resourceStatus.PUBLISHED })
        .click()
      await expect(page.locator('tbody tr')).toHaveCount(1)
      await expect(row(page, published.name)).toBeVisible()
      await expect
        .poll(() => new URL(page.url()).searchParams.get('domain'))
        .toBe(String(scoped.id))
      await page.getByRole('searchbox').fill('')
      await page
        .locator('.search-panel')
        .getByRole('button', { name: zh.common.search, exact: true })
        .click()
      await expect.poll(() => new URL(page.url()).searchParams.has('q')).toBe(false)
      expect(new URL(page.url()).searchParams.get('domain')).toBe(String(scoped.id))
      expect(new URL(page.url()).searchParams.get('status')).toBe('PUBLISHED')
      await page
        .locator('.search-panel')
        .getByRole('button', { name: zh.ui.clearFilters, exact: true })
        .click()
      await expect.poll(() => new URL(page.url()).searchParams.has('domain')).toBe(false)
      expect(new URL(page.url()).searchParams.has('status')).toBe(false)
      expect(new URL(page.url()).searchParams.has('q')).toBe(false)
      await page.getByRole('searchbox').fill(prefix)
      await page
        .locator('.search-panel')
        .getByRole('button', { name: zh.common.search, exact: true })
        .click()
      await page.locator('.asset-domain-filter').getByRole('combobox').click()
      await page
        .getByRole('option', { name: `${scoped.name} · ${scoped.name}`, exact: true })
        .click()
      await page
        .locator('.asset-status-filter button')
        .filter({ hasText: zh.entityType.violation })
        .click()
      const violation = await getData<S['EntityTypePage']>(
        identity.api,
        `/entity-types/page?q=${prefix}&domain_id=${scoped.id}&violation_only=true&page_size=50`,
      )
      await expect.poll(() => new URL(page.url()).searchParams.get('violation')).toBe('1')
      expect(violation.total).toBe(1)
      expect(violation.items.map((item) => item.id)).toEqual([resources[1]!.id])
      await expect(page.locator('tbody tr')).toHaveCount(1)
      await expect(row(page, resources[1]!.name)).toContainText(zh.entityType.violation)
      await page
        .locator('.search-panel')
        .getByRole('button', { name: zh.ui.clearFilters, exact: true })
        .click()
      await settleApi(page, evidence)
      await page.goto(
        `/ontology/entity-types?q=${prefix}&domain=${scoped.id}&status=DRAFT&view=card&page=2&page_size=20`,
      )
      await expect(page.locator('.type-card')).toHaveCount(2)
      const expectedQuery = Object.fromEntries(new URL(page.url()).searchParams)
      await page.locator('.type-card').first().click()
      await page
        .locator('.asset-inspector')
        .getByRole('button', { name: zh.assetWorkbench.fullDetail, exact: true })
        .click()
      await expect(page).toHaveURL(/\/ontology\/entity-types\/\d+/)
      await page
        .locator('.page-header')
        .getByRole('link', { name: zh.ui.backList, exact: true })
        .click()
      await settleApi(page, evidence)
      await page.reload()
      await expect(page.locator('.type-card')).toHaveCount(2)
      for (const [key, value] of Object.entries(expectedQuery))
        expect(new URL(page.url()).searchParams.get(key), key).toBe(value)
      if (role === 'VIEWER')
        await expect(
          page.locator('.page-header').getByRole('button', { name: zh.common.create, exact: true }),
        ).toBeDisabled()
      await settleApi(page, evidence)
      await capture(
        page,
        info,
        evidence,
        'entity-window-context',
        'Real filtered second page with persisted list context',
      )
    })

    test('test_0080_inspector_usage_retry_pin_identity_and_full_detail_return', async ({
      signedIn: page,
      identity,
      network,
      evidence,
    }, info) => {
      const catalog = await endpoints(identity.api)
      const relation = await createRelation(identity.api, catalog)
      const parentDomain = await domain(identity.api, [catalog.source.id, relation.id])
      const ontology = await frozenOntology(identity.api, [catalog.source.id])
      await page.goto(
        `/ontology/entity-types?q=${catalog.source.name}&status=PUBLISHED&domain=${parentDomain.id}&page_size=20`,
      )
      const writes = observeWrites(page)
      await network.failOnce({ path: `/entity-types/${catalog.source.id}/usages` })
      info.annotations.push({
        type: 'fault-injection',
        description: 'One inspector usage GET 503; property response is real and remains visible',
      })
      await row(page, catalog.source.name).click()
      const inspector = page.locator('.asset-inspector')
      await expect(inspector.getByText('Kept', { exact: true }).first()).toBeVisible()
      await inspector.getByRole('tab', { name: zh.entityType.relations, exact: true }).click()
      await expect(inspector.getByRole('alert')).toBeVisible()
      await inspector
        .getByRole('alert')
        .getByRole('button', { name: zh.ui.retry, exact: true })
        .click()
      await expect(inspector.getByRole('link', { name: relation.name, exact: true })).toBeVisible()
      await inspector.getByRole('tab', { name: zh.entityType.dataProps, exact: true }).click()
      await expect(inspector.getByText('Kept', { exact: true }).first()).toBeVisible()
      await inspectPin(page, catalog.source.name, ontology.name)
      await expect(
        inspector.locator('.inspection-list code').filter({ hasText: /^r1$/ }),
      ).toBeVisible()
      await inspector
        .getByRole('button', { name: zh.assetWorkbench.fullDetail, exact: true })
        .click()
      await expect(page).toHaveURL(
        (url) => url.pathname === `/ontology/entity-types/${catalog.source.id}`,
      )
      await expect(page.locator('.page-header')).toContainText(catalog.source.iri)
      await page
        .locator('.page-header')
        .getByRole('link', { name: zh.ui.backList, exact: true })
        .click()
      await expect.poll(() => new URL(page.url()).searchParams.get('q')).toBe(catalog.source.name)
      expect(new URL(page.url()).searchParams.get('domain')).toBe(String(parentDomain.id))
      expect(new URL(page.url()).searchParams.get('status')).toBe('PUBLISHED')
      expect(new URL(page.url()).searchParams.get('page_size')).toBe('20')
      await settleApi(page, evidence)
      await page.goto(
        `/ontology/entity-types?q=${catalog.source.name.slice(0, -'Source'.length)}&page_size=20`,
      )
      await expect(page.locator('tbody tr')).toHaveCount(2)
      await row(page, catalog.source.name).click()
      await expect(inspector).toContainText(catalog.source.name)
      await row(page, catalog.target.name).click()
      await expect(inspector).toContainText(catalog.target.name)
      await expect(inspector).not.toContainText(catalog.source.iri)
      await expect(
        inspector.getByRole('button', { name: zh.common.edit, exact: true }),
      ).toHaveCount(0)
      await settleApi(page, evidence)
      expect(writes).toEqual([])
    })

    test('test_0087_entity_readonly_sections_relation_navigation_and_usage_retry', async ({
      signedIn: page,
      identity,
      network,
      evidence,
    }, info) => {
      const ns = await createNamespace(identity.api)
      const parent = await publishEntity(identity.api, await createEntity(identity.api, ns.id))
      const entity = await publishEntity(
        identity.api,
        await createEntity(identity.api, ns.id, {
          parent_ids: [parent.id],
          data_props: Array.from({ length: 45 }, (_, i) =>
            property(`LongProperty${String(i).padStart(2, '0')}`),
          ),
        }),
      )
      const other = await publishEntity(identity.api, await createEntity(identity.api, ns.id))
      const relation = await createRelation(identity.api, { ns, source: entity, target: other })
      const rule = await createRule(identity.api, entity.iri)
      const parentDomain = await domain(identity.api, [entity.id, relation.id])
      const ontology = await frozenOntology(identity.api, [entity.id, parent.id])
      const workingOntology = await draftOntology(identity.api, [entity.id])
      await network.failOnce({ path: `/entity-types/${entity.id}/usages` })
      info.annotations.push({
        type: 'fault-injection',
        description: 'One entity detail usage GET 503; real property/hierarchy remains readable',
      })
      await page.goto(`/ontology/entity-types/${entity.id}`)
      const writes = observeWrites(page)
      await expect(page.locator('.page-header')).toContainText(entity.name)
      await expect(page.locator('.page-header')).toContainText(entity.iri)
      if (role === 'VIEWER')
        await expect(
          page
            .locator('.page-header')
            .getByRole('button', { name: zh.common.startRevision, exact: true }),
        ).toBeDisabled()
      await expect(page.locator('.inspection-rail').getByRole('alert')).toBeVisible()
      await page.getByRole('tab', { name: zh.entityType.dataProps, exact: true }).click()
      await expect(page.locator('tbody tr')).toHaveCount(45)
      await row(page, 'LongProperty44').scrollIntoViewIfNeeded()
      await expect(row(page, 'LongProperty44')).toBeVisible()
      await expect(
        page.getByRole('button', { name: zh.entityType.addProp, exact: true }),
      ).toHaveCount(0)
      await page.getByRole('tab', { name: zh.entityType.hierarchy, exact: true }).click()
      await expect(page.locator('.chain')).toContainText(parent.name)
      await page
        .locator('.inspection-rail')
        .getByRole('alert')
        .getByRole('button', { name: zh.ui.retry, exact: true })
        .click()
      await page.getByRole('tab', { name: zh.entityType.relations, exact: true }).click()
      await expect(row(page, relation.name)).toBeVisible()
      await page.getByRole('tab', { name: zh.entityType.rules, exact: true }).click()
      await expect(row(page, rule.identifier)).toBeVisible()
      await page.getByRole('tab', { name: zh.entityType.references, exact: true }).click()
      await expect(page.locator('.ref-group').filter({ hasText: parentDomain.name })).toBeVisible()
      await expect(page.locator('.ref-group').filter({ hasText: ontology.name })).toBeVisible()
      await expect(page.locator('.revision-list li')).toHaveCount(1)
      await expect(page.locator('.revision-list')).toContainText(
        zh.entityType.revisionValue.replace('{revision}', '1'),
      )
      await page.getByRole('tab', { name: zh.entityType.basic, exact: true }).click()
      await expect(page.locator('.inspection-main')).toContainText(entity.iri)
      await page.getByRole('tab', { name: zh.entityType.relations, exact: true }).click()
      // The frozen detail table is informational; its related-object link is
      // exposed by the list inspector, which is exercised through real UI.
      await page
        .locator('.page-header')
        .getByRole('link', { name: zh.ui.backList, exact: true })
        .click()
      await page.getByRole('searchbox').fill(entity.name)
      await page
        .locator('.search-panel')
        .getByRole('button', { name: zh.common.search, exact: true })
        .click()
      await row(page, entity.name).click()
      const inspector = page.locator('.asset-inspector')
      await inspector.getByRole('tab', { name: zh.entityType.references, exact: true }).click()
      const staleReference = inspector
        .locator('.ontology-reference')
        .filter({ hasText: workingOntology.name })
      await expect(staleReference.getByRole('link')).toBeVisible()
      // Remove only this test's fresh draft reference after the inspector has
      // accepted its usage. The next pin lookup really returns an empty list.
      const references = await getData<S['OntologyRefOut'][]>(
        identity.api,
        `/ontologies/${workingOntology.id}/refs`,
      )
      const ownReference = references.find((item) => item.resource_id === entity.id)!
      const acceptedDraft = await getData<S['OntologyOut']>(
        identity.api,
        `/ontologies/${workingOntology.id}`,
      )
      await responseData(
        await identity.api.delete(
          `/api/v1/ontologies/${workingOntology.id}/refs/${ownReference.id}`,
          {
            headers: { 'If-Edit-Match': String(acceptedDraft.edit_revision) },
          },
        ),
      )
      const missingRead = waitForApi(page, { path: `/ontologies/${workingOntology.id}/refs` })
      await staleReference
        .getByRole('button', { name: zh.assetWorkbench.checkPin, exact: true })
        .click()
      expect(await responseData<S['OntologyRefOut'][]>(await missingRead)).toEqual([])
      await expect(staleReference.locator('.pin-result')).toHaveText(
        zh.assetWorkbench.referenceMissing,
      )
      await inspectPin(page, entity.name, ontology.name)
      await page
        .locator('.asset-inspector')
        .getByRole('tab', { name: zh.entityType.relations, exact: true })
        .click()
      await page
        .locator('.asset-inspector')
        .getByRole('link', { name: relation.name, exact: true })
        .click()
      await expect(page).toHaveURL(
        (url) => url.pathname === `/ontology/relation-types/${relation.id}`,
      )
      await settleApi(page, evidence)
      expect(writes).toEqual([])
    })

    test('test_0091_relation_current_window_retry_domain_race_and_context', async ({
      signedIn: page,
      identity,
      network,
      evidence,
    }, info) => {
      const catalog = await endpoints(identity.api)
      const prefix = uniqueName('SaRelationWindow')
      const resources: Relation[] = []
      for (let i = 0; i < 45; i++)
        resources.push(
          await createRelation(identity.api, catalog, {
            name: `${prefix}${String(i).padStart(2, '0')}`,
          }),
        )
      const firstDomain = await domain(
        identity.api,
        resources.slice(0, 23).map((item) => item.id),
      )
      const secondDomain = await domain(
        identity.api,
        resources.slice(23).map((item) => item.id),
      )
      const requested: number[] = []
      page.on('request', (request) => {
        const match = new URL(request.url()).pathname.match(/^\/api\/v1\/relations\/(\d+)$/)
        if (match && request.method() === 'GET') requested.push(Number(match[1]))
      })
      const expectWindow = (items: Relation[]) =>
        expect([...new Set(requested)].sort((a, b) => a - b)).toEqual(
          items.map((item) => item.id).sort((a, b) => a - b),
        )
      await page.goto(`/ontology/relation-types?q=${prefix}&view=card&page_size=20`)
      await expect(page.locator('.rel-card')).toHaveCount(20)
      await settleApi(page, evidence)
      expectWindow(resources.slice(0, 20))
      requested.length = 0
      await page
        .locator('.ui-pagination')
        .getByRole('button', { name: '下一页', exact: true })
        .click()
      await expect.poll(() => new URL(page.url()).searchParams.get('page')).toBe('2')
      await settleApi(page, evidence)
      expectWindow(resources.slice(20, 40))
      requested.length = 0
      await network.failOnce({ path: `/relations/${resources[40]!.id}` })
      info.annotations.push({
        type: 'fault-injection',
        description:
          'One current card detail GET 503; real retry; domain race delays real GET only',
      })
      await page
        .locator('.ui-pagination')
        .getByRole('button', { name: '下一页', exact: true })
        .click()
      await expect(page.locator('.rel-card')).toHaveCount(5)
      await settleApi(page, evidence)
      expectWindow(resources.slice(40))
      const failedCard = page
        .locator('.rel-card')
        .filter({ hasText: resources[40]!.label_i18n!['zh-CN']! })
      await expect(failedCard.getByRole('alert')).toBeVisible()
      await expect(failedCard.locator('svg.rel-graph')).toHaveCount(0)
      requested.length = 0
      await failedCard.getByRole('button', { name: zh.ui.retry, exact: true }).click()
      await settleApi(page, evidence)
      expectWindow([resources[40]!])
      await expect(failedCard.locator('.graph-node')).toHaveCount(2)
      await expect(failedCard.getByRole('alert')).toHaveCount(0)
      await page.locator('.ui-pagination select').selectOption('50')
      await expect(page.locator('.rel-card')).toHaveCount(45)
      await page
        .locator('.view-switcher')
        .getByRole('button', { name: zh.common.viewTable, exact: true })
        .click()
      await expect(page.locator('tbody tr')).toHaveCount(45)
      await page.locator('.ui-pagination select').selectOption('20')
      const delayed = await network.hold({ path: `/domains/${firstDomain.id}/members` })
      try {
        await page.locator('.asset-domain-filter').getByRole('combobox').click()
        await page
          .getByRole('option', { name: `${firstDomain.name} · ${firstDomain.name}`, exact: true })
          .click()
        await expect.poll(delayed.hits).toBe(1)
        await page.locator('.asset-domain-filter').getByRole('combobox').click()
        await page
          .getByRole('option', { name: `${secondDomain.name} · ${secondDomain.name}`, exact: true })
          .click()
        await expect(page.locator('tbody tr')).toHaveCount(20)
        delayed.release()
        await settleApi(page, evidence)
        expect(new URL(page.url()).searchParams.get('domain')).toBe(String(secondDomain.id))
        await expect(row(page, resources[0]!.name)).toHaveCount(0)
        await expect(row(page, resources[23]!.name)).toBeVisible()
      } finally {
        delayed.release()
      }
      await page
        .locator('.asset-status-filter button')
        .filter({ hasText: zh.resourceStatus.DRAFT })
        .click()
      await page.getByRole('searchbox').fill('')
      await page
        .locator('.search-panel')
        .getByRole('button', { name: zh.common.search, exact: true })
        .click()
      await expect.poll(() => new URL(page.url()).searchParams.has('q')).toBe(false)
      expect(new URL(page.url()).searchParams.get('domain')).toBe(String(secondDomain.id))
      expect(new URL(page.url()).searchParams.get('status')).toBe('DRAFT')
      await page
        .locator('.search-panel')
        .getByRole('button', { name: zh.ui.clearFilters, exact: true })
        .click()
      await expect.poll(() => new URL(page.url()).searchParams.has('domain')).toBe(false)
      expect(new URL(page.url()).searchParams.has('status')).toBe(false)
      await page.goto(
        `/ontology/relation-types?q=${prefix}&domain=${secondDomain.id}&status=DRAFT&view=card&page=2&page_size=20`,
      )
      await expect(page.locator('.rel-card')).toHaveCount(2)
      const query = Object.fromEntries(new URL(page.url()).searchParams)
      await page.reload()
      await expect(page.locator('.rel-card')).toHaveCount(2)
      for (const [key, value] of Object.entries(query))
        expect(new URL(page.url()).searchParams.get(key), key).toBe(value)
      // An auxiliary publication of this test's own row simulates an upstream
      // change. Refreshing and reading its new state still happen through UI.
      await responseData(await identity.api.post(`/api/v1/relations/${resources[44]!.id}/publish`))
      await page.reload()
      await expect(page.locator('.rel-card')).toHaveCount(1)
      await page
        .locator('.asset-status-filter button')
        .filter({ hasText: zh.resourceStatus.PUBLISHED })
        .click()
      await expect(page.locator('.rel-card')).toHaveCount(1)
      await expect(page.locator('.rel-card')).toContainText(resources[44]!.label_i18n!['zh-CN']!)
      await expect(page.locator('.rel-card')).toContainText(zh.resourceStatus.PUBLISHED)
      if (role === 'VIEWER')
        await expect(
          page.locator('.page-header').getByRole('button', { name: zh.common.create, exact: true }),
        ).toBeDisabled()
    })

    test('test_0093_relation_detail_real_fields_readonly_and_independent_retries', async ({
      signedIn: page,
      identity,
      network,
      evidence,
    }, info) => {
      const catalog = await endpoints(identity.api)
      for (const attributed of [false, true]) {
        const relation = await createRelation(identity.api, catalog, {
          enable_attributes: attributed,
          attribute_defs: attributed
            ? [{ name: 'Score', datatype: 'decimal', nullable: false }]
            : [],
          owl: {
            functional: !attributed,
            inverse_functional: !attributed,
            symmetric: true,
            transitive: attributed,
          },
          domain_spec: { type_id: catalog.source.id, cardinality: { min: 0, max: -1 } },
          range_spec: { type_id: catalog.target.id, cardinality: { min: 0, max: -1 } },
        })
        await responseData(await identity.api.post(`/api/v1/relations/${relation.id}/publish`))
        const rule = await createRule(identity.api, relation.iri, 'ObjectProperty')
        const parentDomain = await domain(identity.api, [relation.id])
        const ontology = await frozenOntology(identity.api, [
          catalog.source.id,
          catalog.target.id,
          relation.id,
        ])
        await network.failOnce({ path: '/entity-types' })
        await network.failOnce({ path: `/relations/${relation.id}/usages` })
        info.annotations.push({
          type: 'fault-injection',
          description: 'Independent endpoint-label and usage GET 503; each retry is real',
        })
        await page.goto(`/ontology/relation-types/${relation.id}`)
        const writes = observeWrites(page)
        await expect(page.locator('.inspection-rail').getByRole('alert')).toBeVisible()
        await expect(page.locator('.inspection-main')).toContainText(relation.iri)
        await expect(page.locator('.inspection-main')).toContainText(relation.label_i18n!['zh-CN']!)
        await expect(page.locator('.inspection-main')).toContainText(relation.label_i18n!['en-US']!)
        await expect(page.locator('.inspection-main')).toContainText('关系中文定义')
        await expect(page.locator('.inspection-main')).toContainText('Relation definition')
        await expect(
          page.locator('.page-header').getByRole('button', { name: zh.common.edit, exact: true }),
        ).toHaveCount(0)
        await expect(
          page
            .locator('.page-header')
            .getByRole('button', { name: zh.common.publish, exact: true }),
        ).toHaveCount(0)
        if (role === 'VIEWER')
          await expect(
            page
              .locator('.page-header')
              .getByRole('button', { name: zh.common.startRevision, exact: true }),
          ).toBeDisabled()
        await page.getByRole('tab', { name: zh.relationDetail.endpoints, exact: true }).click()
        if (attributed)
          await expect(page.locator('.inspection-main')).toContainText('Score · decimal')
        else
          await expect(
            page.getByText(zh.relationDetail.noAttributes, { exact: true }),
          ).toBeVisible()
        await expect(page.locator('.endpoint-path .mono')).toHaveText([
          `0 / ${zh.relationDetail.unbounded}`,
          `0 / ${zh.relationDetail.unbounded}`,
        ])
        for (const label of attributed
          ? [zh.relation.symmetric, zh.relation.transitive]
          : [zh.relation.functional, zh.relation.inverseFunctional, zh.relation.symmetric])
          await expect(
            page.locator('.inspection-main').getByText(label, { exact: true }),
          ).toBeVisible()
        await page
          .locator('.inspection-rail')
          .getByRole('alert')
          .getByRole('button', { name: zh.ui.retry, exact: true })
          .click()
        await expect(page.locator('.inspection-rail').getByRole('alert')).toHaveCount(0)
        await expect(page.locator('.endpoint-path')).toContainText(catalog.source.name)
        await expect(page.locator('.endpoint-path')).toContainText(catalog.target.name)
        await page.getByRole('tab', { name: zh.relationDetail.rules, exact: true }).click()
        const usageWarning = page
          .locator('.inspection-main .ui-alert')
          .filter({ hasText: zh.errors.KG.INTERNAL_ERROR })
        await expect(usageWarning).toBeVisible()
        await page
          .locator('.inspection-main .ui-alert')
          .filter({ hasText: zh.errors.KG.INTERNAL_ERROR })
          .getByRole('button', { name: zh.ui.retry, exact: true })
          .click()
        await expect(row(page, rule.identifier)).toBeVisible()
        await page.getByRole('tab', { name: zh.relationDetail.references, exact: true }).click()
        await expect(
          page.locator('.ref-group').filter({ hasText: parentDomain.name }),
        ).toBeVisible()
        await expect(page.locator('.ref-group').filter({ hasText: ontology.name })).toBeVisible()
        await expect(page.locator('.revision-list li')).toHaveCount(1)
        await page.goto(`/ontology/relation-types?q=${relation.name}&view=table`)
        await inspectPin(page, relation.name, ontology.name)
        await settleApi(page, evidence)
        expect(writes).toEqual([])
      }
    })
  })
}
