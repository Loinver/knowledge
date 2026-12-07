import type { Role } from '../ui-redesign-fixtures'
import type {
  Clause,
  Dictionary,
  Domain,
  Member,
  RemotePage,
  Rule,
  RuleInput,
  Template,
} from './governance-coverage-support'
import {
  assets,
  bindDictionary,
  choose,
  clause,
  clauseInput,
  close,
  confirm,
  dictionary,
  domain,
  domainPublications,
  expect,
  getData,
  holdResponse,
  input,
  NEGATIVE,
  openRow,
  overlay,
  POSITIVE,
  post,
  rejected,
  responseData,
  row,
  rule,
  ruleInput,
  saveUI,
  secondSession,
  selectDomain,
  settleApi,
  SHAPE,
  t,
  template,
  test,
  uniqueName,
  waitForApi,
} from './governance-coverage-support'

// Snapshot-only supplement; collected by acceptance/supplemental.config.ts, outside default matching.
// ASSERTION_VERIFIED in the companion mapping means source assertions reviewed, never E2E PASS.
// All mutation targets are unique Synthetic data. UI writes are observed before API reconciliation.
for (const role of ['ADMIN', 'EDITOR'] as const) {
  test.describe(role + ' writes', () => {
    test.use({ role })

    // coverage: {"ids":[96],"roles":["ADMIN","EDITOR"],"group":"writes","steps":[1,2,4,5],"expected":[1,2,3],"limit":"创建页无定义字段；S3仅创建子域，定义在编辑页补录。失败归属另留缺口。"}
    test('G0096 child domain identity, bilingual metadata and duplicate rejection @real-api', async ({
      signedIn: page,
      identity,
      evidence,
    }) => {
      const parent = await domain(identity.api)
      const name = uniqueName('SyntheticChild')
      await page.goto('/ontology/domains')
      await page
        .getByRole('button', { name: t('common.create'), exact: true })
        .first()
        .click()
      const panel = overlay(page)
      await panel.getByRole('button', { name: t('common.create'), exact: true }).click()
      await expect(panel.locator('[aria-invalid="true"]')).not.toHaveCount(0)
      await panel.getByPlaceholder('HumanResources', { exact: true }).fill(name)
      await panel
        .getByPlaceholder('urn:knowledge:domain:hr', { exact: true })
        .fill(`https://example.org/${name}/`)
      await input(panel, t('common.labelZh')).fill(name)
      await input(panel, t('common.labelEn')).fill('Synthetic child English')
      await choose(page, panel, t('domain.parent'), parent.name)
      const creation = waitForApi(page, { path: '/domains', method: 'POST' })
      await panel.getByRole('button', { name: t('common.create'), exact: true }).click()
      const child = await responseData<Domain>(await creation)
      expect(child).toMatchObject({
        name,
        parent_id: parent.id,
        label_i18n: { 'zh-CN': name, 'en-US': 'Synthetic child English' },
      })
      await expect(panel).toBeHidden()
      await selectDomain(page, child)
      await page
        .locator('.detail-actions')
        .getByRole('button', { name: t('common.edit'), exact: true })
        .click()
      await expect(input(panel, t('common.name'))).toBeDisabled()
      await expect(input(panel, t('common.iri'))).toBeDisabled()
      await input(panel, t('common.labelZh')).fill(name + ' Updated')
      await input(panel, t('common.definitionZh')).fill('Synthetic 中文定义')
      await input(panel, t('common.definitionEn')).fill('Synthetic English definition')
      const updated = await saveUI<Domain>(page, `/domains/${child.id}`)
      expect(updated).toMatchObject({
        name,
        parent_id: parent.id,
        definition_i18n: { 'zh-CN': 'Synthetic 中文定义', 'en-US': 'Synthetic English definition' },
      })
      await settleApi(page, evidence)
      expect(await getData<Domain>(identity.api, `/domains/${parent.id}`)).toEqual(parent)
      await expect(page.locator('.detail-head h3')).toHaveText(name + ' Updated')
      await page
        .getByRole('button', { name: t('common.create'), exact: true })
        .first()
        .click()
      await panel.getByPlaceholder('HumanResources', { exact: true }).fill(name)
      await panel
        .getByPlaceholder('urn:knowledge:domain:hr', { exact: true })
        .fill(`https://example.org/${name}/`)
      await input(panel, t('common.labelZh')).fill('Synthetic duplicate draft')
      evidence.allowedFailures.push({ path: '/api/v1/domains', method: 'POST', status: 409 })
      const duplicate = waitForApi(page, { path: '/domains', method: 'POST' })
      await panel.getByRole('button', { name: t('common.create'), exact: true }).click()
      await rejected(await duplicate, 'KG.ALREADY_EXISTS')
      await expect(input(panel, t('common.labelZh'))).toHaveValue('Synthetic duplicate draft')
      expect(await getData<Domain>(identity.api, `/domains/${child.id}`)).toEqual(updated)
    })

    // coverage: {"ids":[97,98],"roles":["ADMIN","EDITOR"],"group":"writes","steps_by_id":{"97":[1,2,3,4],"98":[1,2,5]},"expected_by_id":{"97":[1,2,4],"98":[]},"limit":"UI成员/引用标志/取消确认及发布冻结核对。空域ADMIN旧F04联合覆盖；缺并发冲突和旧列表token发布分支。"}
    test('G0097 G0098 member roles, cancelled removal and frozen publication @real-api', async ({
      signedIn: page,
      identity,
      evidence,
    }) => {
      const { entity, relation } = await assets(identity.api)
      const target = await domain(identity.api)
      await page.goto('/ontology/domains')
      await selectDomain(page, target)
      for (const [resource, asRef] of [
        [entity, false],
        [relation, true],
      ] as const) {
        const detail = await getData<Domain>(identity.api, `/domains/${target.id}`)
        await page.getByRole('combobox', { name: t('domain.memberResource'), exact: true }).click()
        await page.getByRole('option').filter({ hasText: resource.label_i18n['zh-CN'] }).click()
        await page.getByRole('checkbox', { name: t('domain.asRef'), exact: true }).setChecked(asRef)
        const pending = waitForApi(page, { path: `/domains/${target.id}/members`, method: 'POST' })
        await page
          .locator('.member-add')
          .getByRole('button', { name: t('domain.addMember'), exact: true })
          .click()
        const response = await pending
        expect(response.request().postDataJSON()).toMatchObject({
          resource_id: resource.id,
          as_ref: asRef,
          if_edit_match: detail.edit_revision,
        })
        const member = await responseData<Member>(response)
        expect(member).toMatchObject({ resource_id: resource.id, as_ref: asRef })
        await settleApi(page, evidence)
        await expect(row(page, member.id)).toContainText(
          t(asRef ? 'domain.refMember' : 'domain.coreMember'),
        )
      }
      const before = await getData<Member[]>(identity.api, `/domains/${target.id}/members`)
      await row(page, before[1].id)
        .getByRole('button', { name: t('common.delete'), exact: true })
        .click()
      await confirm(page, false)
      expect(await getData<Member[]>(identity.api, `/domains/${target.id}/members`)).toEqual(before)
      await row(page, before[1].id)
        .getByRole('button', { name: t('common.delete'), exact: true })
        .click()
      const removal = waitForApi(page, {
        path: `/domains/${target.id}/members/${before[1].id}`,
        method: 'DELETE',
      })
      await confirm(page)
      expect((await removal).ok()).toBe(true)
      await settleApi(page, evidence)
      expect(await getData<Member[]>(identity.api, `/domains/${target.id}/members`)).toEqual([
        before[0],
      ])
      const detail = await getData<Domain>(identity.api, `/domains/${target.id}`)
      const publication = waitForApi(page, {
        path: `/domains/${target.id}/publications`,
        method: 'POST',
      })
      await page
        .locator('.detail-actions')
        .getByRole('button', { name: t('common.publish'), exact: true })
        .click()
      const response = await publication
      expect(response.ok()).toBe(true)
      expect(response.request().headers()['if-edit-match']).toBe(String(detail.edit_revision))
      await settleApi(page, evidence)
      expect(domainPublications(target.id)).toEqual([
        {
          revision: 1,
          payload: expect.objectContaining({
            members: [{ resource_id: entity.id, as_ref: false, pinned_revision: 1 }],
          }),
        },
      ])
      expect(await getData<Domain>(identity.api, `/domains/${target.id}`)).toMatchObject({
        status: 'PUBLISHED',
        current_revision: 1,
      })
    })

    // coverage: {"ids":[99],"roles":["ADMIN","EDITOR"],"group":"writes","steps":[1,2],"expected":[3],"limit":"有子域拒绝删除和未引用域删除/清空选择；不把父子保护等同外部引用保护。"}
    test('G0099 domain child protection and selection after deletion @real-api', async ({
      signedIn: page,
      identity,
      evidence,
    }) => {
      const parent = await domain(identity.api)
      const child = await domain(identity.api, { parent_id: parent.id })
      await page.goto('/ontology/domains')
      await selectDomain(page, parent)
      evidence.allowedFailures.push({
        path: `/api/v1/domains/${parent.id}`,
        method: 'DELETE',
        status: 409,
      })
      const protectedDelete = waitForApi(page, { path: `/domains/${parent.id}`, method: 'DELETE' })
      await page
        .locator('.detail-actions')
        .getByRole('button', { name: t('common.delete'), exact: true })
        .click()
      await confirm(page)
      await rejected(await protectedDelete, 'KG.RESOURCE_IN_USE')
      await expect(page.locator('.detail').getByRole('alert')).toContainText(
        t('errors.KG.RESOURCE_IN_USE', { count: 1 }),
      )
      expect(await getData<Domain>(identity.api, `/domains/${parent.id}`)).toEqual(parent)
      await selectDomain(page, child)
      const deletion = waitForApi(page, { path: `/domains/${child.id}`, method: 'DELETE' })
      await page
        .locator('.detail-actions')
        .getByRole('button', { name: t('common.delete'), exact: true })
        .click()
      await confirm(page)
      expect((await deletion).ok()).toBe(true)
      await settleApi(page, evidence)
      await expect(page.locator('.detail')).toHaveCount(0)
      await expect(page.getByRole('treeitem').filter({ hasText: child.name })).toHaveCount(0)
      expect(await getData<Domain>(identity.api, `/domains/${parent.id}`)).toEqual(parent)
    })

    // coverage: {"ids":[100],"roles":["ADMIN","EDITOR"],"group":"writes","steps":[1,2,4],"expected":[3,5],"limit":"真实UI新增/删除动态行、不可改机器名和生成新版本；ADMIN原动态校验旧测试联合覆盖，缺EDITOR重复/必填与故障保存。"}
    test('G0100 dictionary UI edit generates a revision and keeps machine identity @real-api', async ({
      signedIn: page,
      identity,
      evidence,
    }) => {
      const item = await dictionary(identity.api)
      await page.goto(`/governance/enum-dictionaries?q=${item.name}`)
      await openRow(page, '/governance/enum-dictionaries', item.id, t('enumDictionaries.details'))
      const panel = overlay(page)
      await expect(input(panel, t('common.name'))).toBeDisabled()
      await input(panel, t('enumDictionaries.definitionEn')).fill(
        'Synthetic revised English definition',
      )
      await panel.getByRole('button', { name: t('enumDictionaries.addEntry'), exact: true }).click()
      const added = panel.locator('.entry-row').last()
      await input(added, t('enumDictionaries.value')).fill('NEW')
      await input(added, t('common.labelZh')).fill('Synthetic 新增')
      await input(added, t('common.labelEn')).fill('Synthetic new')
      await added
        .getByRole('button', { name: t('enumDictionaries.removeEntry', { index: 3 }), exact: true })
        .click()
      await expect(panel.locator('.entry-row')).toHaveCount(2)
      const updated = await saveUI<Dictionary>(page, `/governance/enum-dictionaries/${item.id}`)
      expect(updated).toMatchObject({
        id: item.id,
        name: item.name,
        revision: item.revision + 1,
        entries: item.entries,
        definition_i18n: { 'en-US': 'Synthetic revised English definition' },
      })
      await settleApi(page, evidence)
      expect(
        await getData<Dictionary[]>(
          identity.api,
          `/governance/enum-dictionaries/${item.id}/revisions`,
        ),
      ).toEqual([updated, item])
      await expect(row(page, item.id)).toContainText(String(updated.revision))
    })

    // coverage: {"ids":[102],"roles":["ADMIN","EDITOR"],"group":"writes","steps":[1,2,4,5],"expected":[2,3],"limit":"整体字典引用拒绝与独立字典UI删除已断言；在用词条删除保护未由快照update实现，S3/E1不计完整。"}
    test('G0102 referenced dictionary rejects UI deletion and unused deletion refreshes @real-api', async ({
      signedIn: page,
      identity,
      evidence,
    }) => {
      const used = await dictionary(identity.api)
      await bindDictionary(identity.api, used)
      const unused = await dictionary(identity.api)
      await page.goto(`/governance/enum-dictionaries?q=${used.name}`)
      evidence.allowedFailures.push({
        path: `/api/v1/governance/enum-dictionaries/${used.id}`,
        method: 'DELETE',
        status: 409,
      })
      const failure = waitForApi(page, {
        path: `/governance/enum-dictionaries/${used.id}`,
        method: 'DELETE',
      })
      await row(page, used.id)
        .getByRole('button', { name: t('common.delete'), exact: true })
        .click()
      await confirm(page)
      await rejected(await failure, 'KG.RESOURCE_IN_USE')
      await expect(page.locator('.enum-page .ui-alert')).toContainText(t('enumDictionaries.inUse'))
      expect(
        await getData<Dictionary>(identity.api, `/governance/enum-dictionaries/${used.id}`),
      ).toEqual(used)
      await page.goto(`/governance/enum-dictionaries?q=${unused.name}`)
      const deletion = waitForApi(page, {
        path: `/governance/enum-dictionaries/${unused.id}`,
        method: 'DELETE',
      })
      await row(page, unused.id)
        .getByRole('button', { name: t('common.delete'), exact: true })
        .click()
      await confirm(page)
      expect((await deletion).ok()).toBe(true)
      await settleApi(page, evidence)
      await page.reload()
      expect(
        (
          await getData<RemotePage<Dictionary>>(
            identity.api,
            `/governance/enum-dictionaries?q=${unused.name}&page=1&page_size=20`,
          )
        ).total,
      ).toBe(0)
      await expect(row(page, unused.id)).toHaveCount(0)
    })

    // coverage: {"ids":[104],"roles":["ADMIN","EDITOR"],"group":"writes","steps":[1,2,3,4],"expected":[4],"limit":"手工模板UI资源添加/移除/固定版与零自动装配；缺from-ontology及过期/未知资源纠正和失败草稿。"}
    test('G0104 manual template saves fixed resource versions without instantiation @real-api', async ({
      signedIn: page,
      identity,
      evidence,
    }) => {
      const { entity } = await assets(identity.api)
      const name = uniqueName('SyntheticManualTemplate')
      await page.goto('/governance/templates')
      await page.getByRole('button', { name: t('templates.create'), exact: true }).click()
      const panel = overlay(page)
      await input(panel, t('common.name')).fill(name)
      await input(panel, t('common.labelZh')).fill(name)
      await input(panel, t('common.labelEn')).fill('Synthetic English template')
      await input(panel, t('templates.source')).fill('Synthetic')
      await input(panel, t('templates.basis')).fill('Synthetic self-authored basis')
      for (let index = 0; index < 2; index++) {
        await choose(
          page,
          panel,
          t('templates.resource'),
          entity.label_i18n['zh-CN'] + ' · ' + entity.name,
        )
        await choose(page, panel, t('templates.pinnedRevision'), '1')
        await panel.getByRole('button', { name: t('templates.addResource'), exact: true }).click()
        await expect(panel.getByRole('row').filter({ hasText: entity.name })).toContainText('1')
        if (index === 0)
          await panel
            .getByRole('row')
            .filter({ hasText: entity.name })
            .getByRole('button', { name: t('common.delete'), exact: true })
            .click()
      }
      const created = await saveUI<Template>(page, '/governance/templates', 'POST')
      expect(created).toMatchObject({
        name,
        resources: [{ resource_id: entity.id, pinned_revision: 1 }],
        reference_count: 0,
        builtin: false,
      })
      await settleApi(page, evidence)
      expect(
        evidence.responses.filter(
          (item) => item.path.endsWith('/instantiate') && item.method === 'POST',
        ),
      ).toEqual([])
      expect(await getData<Template>(identity.api, `/governance/templates/${created.id}`)).toEqual(
        created,
      )
    })

    // coverage: {"ids":[105,107],"roles":["ADMIN","EDITOR"],"group":"writes","steps_by_id":{"105":[1,2,4],"107":[1,2,3]},"expected_by_id":{"105":[1,2],"107":[1,2]},"limit":"复制内置模板和显式预览/单次实例化。实例化无定义字段且成功无跳转；S4/S5及E3/E4保留缺口。"}
    test('G0105 G0107 built-in copy stays independent and explicit preview creates once @real-api', async ({
      signedIn: page,
      identity,
      evidence,
    }) => {
      const builtins = await getData<RemotePage<Template>>(
        identity.api,
        '/governance/templates?builtin=true&page=1&page_size=200',
      )
      expect(builtins.items.length).toBeGreaterThan(0)
      const original = builtins.items[0]
      await page.goto(`/governance/templates?q=${encodeURIComponent(original.name)}&kind=builtin`)
      await openRow(page, '/governance/templates', original.id, t('templates.details'))
      await expect(
        overlay(page).getByRole('button', { name: t('common.save'), exact: true }),
      ).toBeDisabled()
      await expect(
        overlay(page).getByRole('button', { name: t('common.delete'), exact: true }),
      ).toBeDisabled()
      await close(page)
      await openRow(page, '/governance/templates', original.id, t('templates.copy'))
      const name = uniqueName('SyntheticCopy')
      await input(overlay(page), t('common.name')).fill(name)
      await input(overlay(page), t('common.labelZh')).fill(name)
      const copy = await saveUI<Template>(page, `/governance/templates/${original.id}/copy`, 'POST')
      expect(copy).toMatchObject({ name, builtin: false, resources: original.resources })
      expect(copy.id).not.toBe(original.id)
      expect(await getData<Template>(identity.api, `/governance/templates/${original.id}`)).toEqual(
        original,
      )
      await close(page)
      // Use our own valid members for instance acceptance; missing built-in members cannot be guessed.
      const { entity } = await assets(identity.api)
      const fixed = await template(identity.api, [{ resource_id: entity.id, pinned_revision: 1 }])
      await page.goto(`/governance/templates?q=${fixed.name}`)
      await openRow(page, '/governance/templates', fixed.id, t('governanceUi.previewTemplate'))
      const panel = overlay(page)
      await expect(panel.getByRole('row').filter({ hasText: entity.name })).toContainText('1')
      expect(
        evidence.responses.filter(
          (item) => item.path.endsWith('/instantiate') && item.method === 'POST',
        ),
      ).toEqual([])
      await panel
        .getByRole('button', { name: t('governanceUi.configureInstance'), exact: true })
        .click()
      const ontologyName = uniqueName('SyntheticInstance')
      await input(panel, t('common.name')).fill(ontologyName)
      await input(panel, t('common.iri')).fill(`https://example.org/${ontologyName}/`)
      await input(panel, t('common.labelZh')).fill(ontologyName)
      await input(panel, t('common.labelEn')).fill('Synthetic instance English')
      const creation = waitForApi(page, {
        path: `/governance/templates/${fixed.id}/instantiate`,
        method: 'POST',
      })
      await panel.getByRole('button', { name: t('templates.instantiate'), exact: true }).click()
      const response = await creation
      expect(response.ok()).toBe(true)
      expect(response.request().headers()['if-match']).toBe(String(fixed.revision))
      const created = await response
        .json()
        .then((body) => body.data as { id: number; name: string })
      expect(created.name).toBe(ontologyName)
      await settleApi(page, evidence)
      await expect(panel).toBeHidden()
      expect(
        evidence.responses.filter(
          (item) =>
            item.path === `/api/v1/governance/templates/${fixed.id}/instantiate` &&
            item.method === 'POST',
        ),
      ).toHaveLength(1)
      expect(
        await getData<Template>(identity.api, `/governance/templates/${fixed.id}`),
      ).toMatchObject({ revision: fixed.revision, resources: fixed.resources, reference_count: 1 })
      await page.reload()
      await openRow(page, '/governance/templates', fixed.id, t('templates.details'))
      await expect(
        overlay(page).getByRole('button', { name: t('common.delete'), exact: true }),
      ).toBeDisabled()
    })

    // coverage: {"ids":[106],"roles":["ADMIN","EDITOR"],"group":"writes","steps":[1,2,3,4,5],"expected":[1,2,3],"limit":"仅REQUESTED_NAME_KIND_ONLY，名称匹配/缺项与NOT_RUN真实；不把名称覆盖当国标认证。VIEWER不能运行检查，单列合法只读。"}
    test('G0106 requested name-kind check reports missing members and NOT_RUN @real-api', async ({
      signedIn: page,
      identity,
    }) => {
      const { entity, relation } = await assets(identity.api)
      const item = await template(identity.api, [
        { resource_id: entity.id, pinned_revision: 1 },
        { resource_id: relation.id, pinned_revision: 1 },
      ])
      const reference = await clause(identity.api)
      await page.goto(`/governance/templates?q=${item.name}`)
      await row(page, item.id)
        .getByRole('button', { name: t('coreCheck.title'), exact: true })
        .click()
      const panel = overlay(page)
      for (const [index, resource, kind] of [
        [0, entity, 'ENTITY'],
        [1, relation, 'OBJECT_PROP'],
      ] as const) {
        if (index)
          await panel.getByRole('button', { name: t('coreCheck.add'), exact: true }).click()
        const requirement = panel.locator('.requirement-row').nth(index)
        await input(requirement, t('common.name')).fill(resource.name)
        await choose(page, requirement, t('coreCheck.kind'), t(`coreCheck.kinds.${kind}`))
        await choose(
          page,
          requirement,
          t('coreCheck.clause'),
          reference.standard + ' · ' + reference.clause_number,
        )
      }
      const request = waitForApi(page, {
        path: `/governance/templates/${item.id}/core-check`,
        method: 'POST',
      })
      await panel.getByRole('button', { name: t('coreCheck.run'), exact: true }).click()
      const result = await (await request).json().then((body) => body.data)
      expect(result).toMatchObject({
        template_id: item.id,
        template_revision: item.revision,
        coverage: 'REQUESTED_NAME_KIND_ONLY',
        all_core_present: true,
        standards_conformance: 'NOT_RUN',
      })
      expect(
        result.items.filter((entry: { state: string }) => entry.state !== 'ENTERPRISE_EXTENSION'),
      ).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ name: entity.name, state: 'PRESENT', pinned_revision: 1 }),
          expect.objectContaining({ name: relation.name, state: 'PRESENT', pinned_revision: 1 }),
        ]),
      )
      await expect(panel).toContainText(t('validation.NOT_RUN'))
      await input(panel.locator('.requirement-row').first(), t('common.name')).fill(
        'SyntheticMissing',
      )
      await expect(
        panel.locator('.ui-tag').filter({ hasText: t('validation.NOT_RUN') }),
      ).toHaveCount(0)
      const missingRequest = waitForApi(page, {
        path: `/governance/templates/${item.id}/core-check`,
        method: 'POST',
      })
      await panel.getByRole('button', { name: t('coreCheck.run'), exact: true }).click()
      const missing = await (await missingRequest).json().then((body) => body.data)
      expect(missing).toMatchObject({
        all_core_present: false,
        standards_conformance: 'NOT_RUN',
        coverage: 'REQUESTED_NAME_KIND_ONLY',
      })
      expect(missing.items).toContainEqual(
        expect.objectContaining({ name: 'SyntheticMissing', state: 'MISSING' }),
      )
      await expect(panel).toContainText(t('coreCheck.states.MISSING'))
    })

    // coverage: {"ids":[189],"roles":["ADMIN","EDITOR"],"group":"writes","steps":[1,2,3,4],"expected":[1,2],"limit":"UI双语/性质/术语保存、必填阻断和重复失败；S5还缺revision冲突，E3失败完整草稿/E4引用保护未完。"}
    test('G0189 clause bilingual fields, nature codes, terminology and duplicate rejection @real-api', async ({
      signedIn: page,
      identity,
      evidence,
    }) => {
      const data = clauseInput()
      await page.goto('/governance/clauses')
      await page.getByRole('button', { name: t('clauses.create'), exact: true }).click()
      const panel = overlay(page)
      await panel.getByRole('button', { name: t('common.save'), exact: true }).click()
      await expect(panel.locator('[aria-invalid="true"]')).not.toHaveCount(0)
      await input(panel, t('clauses.standard')).fill(data.standard)
      await input(panel, t('clauses.clauseNumber')).fill(data.clause_number)
      await input(panel, t('clauses.title') + ' (zh-CN)').fill(data.title_i18n['zh-CN'])
      await input(panel, t('clauses.title') + ' (en-US)').fill(data.title_i18n['en-US'])
      await input(panel, t('clauses.description') + ' (zh-CN)').fill(
        data.self_authored_description['zh-CN'],
      )
      await input(panel, t('clauses.description') + ' (en-US)').fill(
        data.self_authored_description['en-US'],
      )
      await panel.locator('.terminology summary').click()
      for (const [key, value] of [
        ['productFallback', data.product_fallback],
        ['dateLexicon', data.date_lexicon],
        ['disambiguation', data.clause_disambiguation],
        ['exampleDomain', data.example_domain],
      ])
        await input(panel, t('clauses.' + key)).fill(value)
      const created = await saveUI<Clause>(page, '/governance/clauses', 'POST')
      expect(created).toMatchObject(data)
      await expect(input(panel, t('clauses.standard'))).toBeDisabled()
      await choose(page, panel, t('clauses.natureLabel'), t('clauses.informative'))
      const updated = await saveUI<Clause>(page, `/governance/clauses/${created.id}`)
      expect(updated).toMatchObject({
        ...data,
        appendix_nature: 'INFORMATIVE',
        revision: created.revision + 1,
      })
      expect(await getData<Clause>(identity.api, `/governance/clauses/${created.id}`)).toEqual(
        updated,
      )
      await close(page)
      await page.getByRole('button', { name: t('clauses.create'), exact: true }).click()
      await input(panel, t('clauses.standard')).fill(data.standard)
      await input(panel, t('clauses.clauseNumber')).fill(data.clause_number)
      await input(panel, t('clauses.title') + ' (zh-CN)').fill('Synthetic duplicate title')
      await input(panel, t('clauses.description') + ' (zh-CN)').fill(
        'Synthetic duplicate description',
      )
      evidence.allowedFailures.push({
        path: '/api/v1/governance/clauses',
        method: 'POST',
        status: 409,
      })
      const duplicate = waitForApi(page, { path: '/governance/clauses', method: 'POST' })
      await panel.getByRole('button', { name: t('common.save'), exact: true }).click()
      await rejected(await duplicate, 'KG.ALREADY_EXISTS')
      await expect(input(panel, t('clauses.title') + ' (zh-CN)')).toHaveValue(
        'Synthetic duplicate title',
      )
    })

    // coverage: {"ids":[191],"roles":["ADMIN","EDITOR"],"group":"writes","steps":[1,2,3,4],"expected":[1,4],"limit":"四种language/AUTO与MANUAL和元数据/例子真实UI保存；缺保存失败、修订冲突及旧报告失效。DATA/DERIVATION示例测试为NOT_RUN。"}
    test('G0191 rule language and execution codes are saved through UI @real-api', async ({
      signedIn: page,
      identity,
    }) => {
      await page.goto('/governance/rules')
      for (const [language, execution, expression] of [
        ['SHACL', 'AUTO', SHAPE],
        ['OWL', 'MANUAL', SHAPE],
        ['DATA', 'AUTO', '{"op":"unique_attr"}'],
        ['DERIVATION', 'AUTO', '{"op":"transitive"}'],
      ] as const) {
        const data = ruleInput({ language, execution, expression })
        await page.getByRole('button', { name: t('rules.create'), exact: true }).click()
        const panel = overlay(page)
        for (const [label, value] of [
          ['rules.identifier', data.identifier],
          ['rules.category', data.category],
          ['common.labelZh', data.name_i18n['zh-CN']],
          ['common.labelEn', data.name_i18n['en-US']],
          ['rules.reference', data.source_reference],
          ['rules.target', data.target_iri],
        ])
          await input(panel, t(label)).fill(value)
        await choose(page, panel, t('rules.source'), t('rules.sources.ENTERPRISE'))
        await choose(page, panel, t('rules.severity'), t('rules.severities.VIOLATION'))
        await panel.getByRole('tab', { name: t('rules.expressionTab'), exact: true }).click()
        await choose(page, panel, t('rules.language'), t('rules.languages.' + language))
        await choose(page, panel, t('rules.execution'), t('rules.executions.' + execution))
        await input(panel, t('rules.expression')).fill(expression)
        await panel.getByRole('tab', { name: t('rules.examples'), exact: true }).click()
        await input(panel, t('rules.positive')).fill(POSITIVE)
        await input(panel, t('rules.negative')).fill(NEGATIVE)
        await expect(
          panel.getByRole('button', { name: t('rules.runTest'), exact: true }),
        ).toBeDisabled()
        const created = await saveUI<Rule>(page, '/governance/rules', 'POST')
        expect(created).toMatchObject(data)
        expect(await getData<Rule>(identity.api, `/governance/rules/${created.id}`)).toEqual(
          created,
        )
        await close(page)
      }
    })

    // coverage: {"ids":[193],"roles":["ADMIN","EDITOR"],"group":"writes","steps":[1,2,4,5],"expected":[4],"limit":"UI取消/引用拒绝/修订冲突/刷新后成功删除；列表查询另案。"}
    test('G0193 rule UI deletion rejects references and stale revisions then recovers @real-api', async ({
      signedIn: page,
      identity,
      evidence,
      governanceAccount,
    }) => {
      const used = await rule(identity.api)
      await post(identity.api, '/ontologies', {
        name: uniqueName('SyntheticRuleOwner'),
        iri: 'https://example.org/' + uniqueName('synthetic') + '/',
        label_i18n: { 'zh-CN': 'Synthetic owner', 'en-US': 'Synthetic owner' },
        rule_ids: [used.id],
      })
      await page.goto(`/governance/rules?q=${used.identifier}`)
      await openRow(page, '/governance/rules', used.id, t('common.edit'))
      await overlay(page)
        .getByRole('button', { name: t('common.delete'), exact: true })
        .click()
      await confirm(page, false)
      expect(await getData<Rule>(identity.api, `/governance/rules/${used.id}`)).toEqual(used)
      evidence.allowedFailures.push({
        path: `/api/v1/governance/rules/${used.id}`,
        method: 'DELETE',
        status: 409,
      })
      const refusal = waitForApi(page, { path: `/governance/rules/${used.id}`, method: 'DELETE' })
      await overlay(page)
        .getByRole('button', { name: t('common.delete'), exact: true })
        .click()
      await confirm(page)
      await rejected(await refusal, 'KG.RESOURCE_IN_USE')
      await expect(overlay(page).getByRole('alert')).toBeVisible()
      expect(await getData<Rule>(identity.api, `/governance/rules/${used.id}`)).toEqual(used)
      await close(page)
      const unused = await rule(identity.api)
      await page.goto(`/governance/rules?q=${unused.identifier}`)
      await openRow(page, '/governance/rules', unused.id, t('common.edit'))
      const other = await secondSession(page, governanceAccount)
      try {
        await other.goto(`/governance/rules?q=${unused.identifier}`)
        await openRow(other, '/governance/rules', unused.id, t('common.edit'))
        await input(overlay(other), t('rules.category')).fill('Synthetic concurrent revision')
        const fresh = await saveUI<Rule>(other, `/governance/rules/${unused.id}`)
        expect(fresh.revision).toBe(unused.revision + 1)
        evidence.allowedFailures.push({
          path: `/api/v1/governance/rules/${unused.id}`,
          method: 'DELETE',
          status: 409,
        })
        const conflict = waitForApi(page, {
          path: `/governance/rules/${unused.id}`,
          method: 'DELETE',
        })
        await overlay(page)
          .getByRole('button', { name: t('common.delete'), exact: true })
          .click()
        await confirm(page)
        await rejected(await conflict, 'KG.REVISION_CONFLICT')
        await expect(overlay(page).getByRole('alert')).toContainText(t('rules.conflict'))
        expect(await getData<Rule>(identity.api, `/governance/rules/${unused.id}`)).toEqual(fresh)
      } finally {
        await other.close()
      }
      await close(page)
      await page.reload()
      await openRow(page, '/governance/rules', unused.id, t('common.edit'))
      const deletion = waitForApi(page, {
        path: `/governance/rules/${unused.id}`,
        method: 'DELETE',
      })
      await overlay(page)
        .getByRole('button', { name: t('common.delete'), exact: true })
        .click()
      await confirm(page)
      expect((await deletion).ok()).toBe(true)
      await settleApi(page, evidence)
      await expect(row(page, unused.id)).toHaveCount(0)
    })
  })
}

for (const role of ['ADMIN', 'EDITOR', 'VIEWER'] as const) {
  test.describe(role + ' reads', () => {
    test.use({ role })

    // coverage: {"ids":[99],"roles":["ADMIN","EDITOR","VIEWER"],"group":"reads","steps":[1,2,3,5],"expected":[1,4],"limit":"真实响应仅延迟；旧详情释放不改当前域。VIEWER只检查禁写，删除仅writer场景。"}
    test('G0099 domain selection ignores delayed previous detail @controlled-delay', async ({
      signedIn: page,
      identity,
      evidence,
    }) => {
      const old = await domain(identity.api)
      const current = await domain(identity.api)
      await page.goto('/ontology/domains')
      const delay = await holdResponse(page, `/domains/${old.id}`)
      try {
        await page.getByRole('treeitem').filter({ hasText: old.name }).click()
        await expect.poll(delay.captured).toBe(true)
        await selectDomain(page, current)
        delay.release()
        await settleApi(page, evidence)
        await expect(page.locator('.detail-head h3')).toHaveText(current.name)
        await expect(page.locator('.detail-head')).toContainText(current.iri)
        await expect(page.locator('.detail-head')).not.toContainText(old.iri)
        if (role === 'VIEWER')
          await expect(
            page
              .locator('.detail-actions')
              .getByRole('button', { name: t('common.edit'), exact: true }),
          ).toBeDisabled()
        await page
          .getByRole('button', { name: t('graph.refresh'), exact: true })
          .first()
          .click()
        await settleApi(page, evidence)
        await expect(page.locator('.detail-head h3')).toHaveText(current.name)
      } finally {
        await delay.dispose()
      }
    })

    // coverage: {"ids":[101],"roles":["ADMIN","EDITOR","VIEWER"],"group":"reads","steps":[1,2,3,4,5],"expected":[1,2],"limit":"Synthetic历史数据前置；历史仅UI读取，固定属性版/最新差异核对。详情故障另列注入测试。"}
    test('G0101 frozen dictionary history and pinned property references @real-api', async ({
      signedIn: page,
      identity,
    }) => {
      const original = await dictionary(identity.api)
      const owner = await bindDictionary(identity.api, original)
      // Two revisions are a precondition; this test's target operation is history/reference reading.
      const latest = await identity.api
        .put(`/api/v1/governance/enum-dictionaries/${original.id}`, {
          headers: { 'If-Match': String(original.revision) },
          data: {
            name: original.name,
            label_i18n: original.label_i18n,
            definition_i18n: {
              'zh-CN': 'Synthetic current definition',
              'en-US': 'Synthetic current definition',
            },
            entries: original.entries,
          },
        })
        .then(async (response) => {
          expect(response.ok()).toBe(true)
          return (await response.json()).data as Dictionary
        })
      await page.goto(`/governance/enum-dictionaries?q=${original.name}`)
      await openRow(
        page,
        '/governance/enum-dictionaries',
        original.id,
        t('enumDictionaries.details'),
      )
      const panel = overlay(page)
      await panel.getByRole('tab', { name: t('enumDictionaries.history'), exact: true }).click()
      await panel.getByRole('combobox', { name: t('common.revision'), exact: true }).click()
      await page
        .getByRole('option', {
          name: t('enumDictionaries.revisionLabel', { revision: original.revision }),
          exact: true,
        })
        .click()
      await expect(panel.locator('.history-description')).toContainText(
        original.definition_i18n['zh-CN'],
      )
      await expect(panel.locator('.history-description')).not.toContainText(
        latest.definition_i18n['zh-CN'],
      )
      await expect(panel.getByRole('button', { name: t('common.save'), exact: true })).toHaveCount(
        0,
      )
      await panel.getByRole('tab', { name: t('enumDictionaries.references'), exact: true }).click()
      const reference = panel.getByRole('row').filter({ hasText: owner.name })
      await expect(reference).toContainText('State')
      const refs = await getData<
        Array<{
          resource_id: number
          property_name: string
          enum_dict_revision: number
          latest_revision: number
        }>
      >(identity.api, `/governance/enum-dictionaries/${original.id}/references`)
      expect(refs).toContainEqual(
        expect.objectContaining({
          resource_id: owner.id,
          property_name: 'State',
          enum_dict_revision: original.revision,
          latest_revision: latest.revision,
        }),
      )
      await expect(reference.getByRole('cell').nth(3)).toHaveText(String(original.revision))
      await expect(reference.getByRole('cell').nth(4)).toHaveText(String(latest.revision))
      await panel.getByRole('tab', { name: t('governanceUi.currentEntries'), exact: true }).click()
      await expect(input(panel, t('enumDictionaries.definitionZh'))).toHaveValue(
        latest.definition_i18n['zh-CN'],
      )
      if (role === 'VIEWER')
        await expect(
          panel.getByRole('button', { name: t('common.save'), exact: true }),
        ).toBeDisabled()
    })

    // coverage: {"ids":[192],"roles":["ADMIN","EDITOR","VIEWER"],"group":"reads","steps":[1,2,3,4],"expected":[1,2],"limit":"真实SHACL正反例PASS/VIOLATION及MANUAL NOT_RUN，绑定保存修订；NA无执行分支，迟到测试作废/改例子未补。"}
    test('G0192 saved rule examples preserve real states and revision binding @real-api', async ({
      signedIn: page,
      identity,
    }) => {
      for (const [state, extra] of [
        ['PASS', {}],
        ['VIOLATION', { negative_example: POSITIVE }],
        ['NOT_RUN', { execution: 'MANUAL' }],
      ] as const) {
        const saved = await rule(identity.api, ruleInput(extra as Partial<RuleInput>))
        await page.goto(`/governance/rules?q=${saved.identifier}`)
        await openRow(
          page,
          '/governance/rules',
          saved.id,
          t(role === 'VIEWER' ? 'governanceUi.details' : 'common.edit'),
        )
        const panel = overlay(page)
        await panel.getByRole('tab', { name: t('rules.examples'), exact: true }).click()
        const pending = waitForApi(page, {
          path: `/governance/rules/${saved.id}/test`,
          method: 'POST',
        })
        await panel.getByRole('button', { name: t('rules.runTest'), exact: true }).click()
        const response = await pending
        expect(response.ok()).toBe(true)
        expect(response.request().headers()['if-match']).toBe(String(saved.revision))
        const result = await response.json().then((body) => body.data)
        expect(result).toMatchObject({ rule_id: saved.id, revision: saved.revision, state })
        await expect(panel.locator('.test-summary')).toContainText(
          t('rules.testRevision', { revision: saved.revision }),
        )
        await expect(panel.locator('.test-summary')).toContainText(t('validation.' + state))
        if (state === 'PASS') {
          expect(result.positive).toMatchObject({ state: 'PASS', conforms: true })
          expect(result.negative).toMatchObject({ state: 'VIOLATION', conforms: false })
          await expect(panel.locator('.test-report:visible')).toHaveCount(2)
        } else if (state === 'NOT_RUN') {
          expect(result.positive).toBeNull()
          expect(result.negative).toBeNull()
          await expect(panel).toContainText(t('rules.notRunHint'))
          await expect(panel.locator('.test-report:visible')).toHaveCount(0)
        }
        if (role === 'VIEWER') {
          await expect(
            panel.getByRole('button', { name: t('common.save'), exact: true }),
          ).toBeDisabled()
          await expect(
            panel.getByRole('button', { name: t('common.delete'), exact: true }),
          ).toBeDisabled()
        }
        await close(page)
      }
    })

    // coverage: {"ids":[101],"roles":["ADMIN","EDITOR","VIEWER"],"group":"reads","steps":[1,2],"expected":[3],"limit":"故障注入单列：真实详情GET的一次503，显示重试且不以当前替历史；重试请求回真实后端。"}
    test('G0101 dictionary detail failure exposes retry without a substitute history @failure-injection', async ({
      signedIn: page,
      identity,
      network,
      evidence,
    }) => {
      const saved = await dictionary(identity.api)
      await page.goto(`/governance/enum-dictionaries?q=${saved.name}`)
      await network.failOnce({ path: `/governance/enum-dictionaries/${saved.id}` })
      await row(page, saved.id)
        .getByRole('button', { name: t('enumDictionaries.details'), exact: true })
        .click()
      const panel = overlay(page)
      await expect(
        panel.getByRole('button', { name: t('enumDictionaries.retry'), exact: true }),
      ).toBeVisible()
      await expect(panel.getByRole('tab')).toHaveCount(0)
      const retry = waitForApi(page, { path: `/governance/enum-dictionaries/${saved.id}` })
      await panel.getByRole('button', { name: t('enumDictionaries.retry'), exact: true }).click()
      expect((await retry).ok()).toBe(true)
      await settleApi(page, evidence)
      await expect(
        panel.getByRole('tab', { name: t('enumDictionaries.history'), exact: true }),
      ).toBeVisible()
      await expect(input(panel, t('common.name'))).toHaveValue(saved.name)
      expect(evidence.injections).toContainEqual(
        expect.objectContaining({
          path: `/governance/enum-dictionaries/${saved.id}`,
          kind: 'failure',
          hits: 1,
        }),
      )
    })
  })
}

// Each route test owns a 21-record Synthetic prefix; exact remote windows are independently seeded.
const lists = [
  { id: 103, path: '/governance/enum-dictionaries', kind: 'dictionary' },
  { id: 108, path: '/governance/templates', kind: 'template' },
  { id: 190, path: '/governance/clauses', kind: 'clause' },
  { id: 193, path: '/governance/rules', kind: 'rule' },
] as const
for (const role of ['ADMIN', 'EDITOR', 'VIEWER'] as Role[]) {
  test.describe(role + ' lists', () => {
    test.use({ role })
    for (const list of lists) {
      // coverage-list: {"roles":["ADMIN","EDITOR","VIEWER"],"group":"lists","steps":[1,2],"expected_by_id":{"103":[1],"108":[1],"190":[1,4],"193":[1,2,3]},"limit":"独立Synthetic多页、真实total/页窗口、容量切换与刷新恢复。条款无standard过滤；完整排序/kind/清空/history/非法URL与迟到读另留缺口。"}
      test(`G${String(list.id).padStart(4, '0')} remote window, capacity and reload @real-api`, async ({
        signedIn: page,
        identity,
        evidence,
      }) => {
        const prefix = uniqueName('SyntheticList')
        for (let index = 0; index < 21; index++) {
          const name = prefix + String(index).padStart(2, '0')
          if (list.kind === 'dictionary')
            await dictionary(identity.api, { ...dictionaryInputForList(name) })
          if (list.kind === 'template') await template(identity.api, [], name)
          if (list.kind === 'clause') await clause(identity.api, clauseInput(name))
          if (list.kind === 'rule')
            await rule(
              identity.api,
              ruleInput({ identifier: name, name_i18n: { 'zh-CN': name, 'en-US': name } }),
            )
        }
        const query = `q=${prefix}&page=2&page_size=20&acceptance_keep=${prefix}`
        const load = waitForApi(page, {
          path: list.path,
          query: { q: prefix, page: '2', page_size: '20' },
        })
        await page.goto(list.path + '?' + query)
        const response = await load
        expect(response.ok()).toBe(true)
        const window = await response.json().then((body) => body.data as RemotePage<{ id: number }>)
        expect(window).toMatchObject({ total: 21, page: 2, page_size: 20 })
        expect(window.items).toHaveLength(1)
        await settleApi(page, evidence)
        await expect(page.locator('tbody tr[data-row-key]')).toHaveCount(1)
        await expect(row(page, window.items[0].id)).toBeVisible()
        const resize = waitForApi(page, {
          path: list.path,
          query: { q: prefix, page: '1', page_size: '50' },
        })
        await page.locator('.ui-pagination select').selectOption('50')
        const resized = await (
          await resize
        )
          .json()
          .then((body) => body.data as RemotePage<{ id: number }>)
        expect(resized).toMatchObject({ total: 21, page: 1, page_size: 50 })
        expect(resized.items).toHaveLength(21)
        await settleApi(page, evidence)
        await expect(page.locator('tbody tr[data-row-key]')).toHaveCount(21)
        const accepted = new URL(page.url()).searchParams
        expect(accepted.get('q')).toBe(prefix)
        expect(accepted.get('page_size')).toBe('50')
        expect(accepted.get('acceptance_keep')).toBe(prefix)
        const reloaded = waitForApi(page, {
          path: list.path,
          query: { q: prefix, page: '1', page_size: '50' },
        })
        await page.reload()
        expect((await reloaded).ok()).toBe(true)
        await expect(page.locator('.ui-pagination select')).toHaveValue('50')
        if (role === 'VIEWER' && list.kind === 'clause') {
          await openRow(page, list.path, resized.items[0].id, t('governanceUi.details'))
          await expect(
            overlay(page).getByRole('button', { name: t('common.save'), exact: true }),
          ).toBeDisabled()
          await expect(input(overlay(page), t('clauses.standard'))).toBeDisabled()
        }
        if (role === 'VIEWER' && list.kind === 'rule')
          await expect(
            page.getByRole('button', { name: t('rules.create'), exact: true }),
          ).toBeDisabled()
      })
    }
  })
}

function dictionaryInputForList(name: string) {
  return {
    name,
    label_i18n: { 'zh-CN': name, 'en-US': name },
    definition_i18n: { 'zh-CN': 'Synthetic 定义', 'en-US': 'Synthetic definition' },
    entries: [{ value: 'ONE', label_i18n: { 'zh-CN': 'Synthetic 一', 'en-US': 'Synthetic one' } }],
  }
}
