import {
  capture,
  expect,
  expectNoPageOverflow,
  responseData,
  settleApi,
  test,
  uniqueName,
} from './ui-redesign-fixtures'

test('asset selection uses an adjacent inspector on laptop and a focus-safe sheet on phone @studio @real-api', async ({
  signedIn: page,
  entityCatalog,
  evidence,
}, info) => {
  const { published } = entityCatalog
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/ontology/entity-types?q=' + published.name)
  const row = page.getByRole('row').filter({ hasText: published.name })
  const select = row.getByRole('button', { name: published.label_i18n['zh-CN'], exact: true })
  await select.click()
  const inspector = page.locator('.asset-inspector')
  await expect(inspector).toBeVisible()
  await expect(inspector).toContainText(published.iri)
  await expect(inspector.locator('.property-list')).toContainText('名称')
  await expect(inspector.locator('.property-list')).toContainText('string')
  await expect(inspector.locator('.property-list')).toContainText('必填')
  const [tableBox, inspectorBox] = await Promise.all([
    page.locator('.asset-catalog .list-panel').boundingBox(),
    inspector.boundingBox(),
  ])
  expect(inspectorBox!.x).toBeGreaterThanOrEqual(tableBox!.x + tableBox!.width)
  await expectNoPageOverflow(page)
  await capture(
    page,
    info,
    evidence,
    'studio-inspector-laptop',
    'real asset in an adjacent inspector',
  )
  await inspector.getByRole('button', { name: '关闭', exact: true }).click()
  await expect(inspector).toHaveCount(0)
  await expect(select).toBeFocused()
  await page.setViewportSize({ width: 375, height: 812 })
  await select.click()
  await expect(page.getByRole('dialog').and(inspector)).toBeVisible()
  await expect(inspector).toContainText(published.iri)
  await expectNoPageOverflow(page)
  await capture(
    page,
    info,
    evidence,
    'studio-inspector-phone',
    'real asset in a narrow-screen sheet',
  )
  await page.keyboard.press('Escape')
  await expect(inspector).toHaveCount(0)
  await expect(select).toBeFocused()
  await expect.poll(() => new URL(page.url()).searchParams.get('preview')).toBeNull()
})

test('relation domain filters retry the failed read and ignore an obsolete domain response @studio @real-api', async ({
  signedIn: page,
  identity,
  routeCatalog: data,
  network,
  evidence,
}) => {
  const name = uniqueName('EmptyStudioDomain')
  const empty = await responseData<{ id: number }>(
    await identity.api.post('/api/v1/domains', {
      data: { name, iri: 'https://example.org/' + name, label_i18n: { 'zh-CN': name } },
    }),
  )
  await page.goto('/ontology/relation-types?q=' + data.relation.name)
  const domainFilter = page.locator('.asset-domain-filter').getByRole('combobox')
  async function chooseDomain(label: string) {
    await domainFilter.click()
    await page.getByRole('option', { name: label, exact: true }).click()
  }
  await network.failOnce({ path: `/domains/${data.domain.id}/members` })
  const domainLabel = `${data.domain.label_i18n['zh-CN']} · ${data.domain.name}`
  await chooseDomain(domainLabel)
  const table = page.locator('.search-table')
  await expect(table.getByRole('alert')).toHaveCount(1)
  await expect(page.locator('.list-panel-summary')).toContainText('当前 未知 项')
  await expect(page.getByRole('button', { name: '重试', exact: true })).toHaveCount(1)
  await page.getByRole('button', { name: '重试', exact: true }).click()
  const row = page.getByRole('row').filter({ hasText: data.relation.name })
  await expect(row).toBeVisible()
  await expect(page.locator('.list-panel-summary')).toContainText('当前 1 项')
  await row.getByRole('button', { name: data.relation.label_i18n['zh-CN'], exact: true }).click()
  await expect(page.locator('.asset-inspector')).toContainText(data.relation.iri)
  const hold = await network.hold({ path: `/domains/${empty.id}/members` })
  try {
    await chooseDomain(`${name} · ${name}`)
    await expect.poll(hold.hits).toBe(1)
    await expect(page.locator('.list-panel-summary')).toContainText('当前 未知 项')
    await expect(page.locator('.asset-inspector')).toHaveCount(0)
    await chooseDomain(domainLabel)
    await expect(row).toBeVisible()
  } finally {
    hold.release()
  }
  await settleApi(page, evidence)
  await expect(row).toBeVisible()
  await expect(domainFilter).toHaveValue(domainLabel)
})

test('object inspector keeps current fields across selection races and retries usages independently @studio @real-api', async ({
  signedIn: page,
  identity,
  entityCatalog,
  network,
  evidence,
}) => {
  const prefix = uniqueName('Inspector')
  const create = async (suffix: string) =>
    responseData<{ id: number; name: string }>(
      await identity.api.post('/api/v1/entity-types', {
        data: {
          namespace_id: entityCatalog.namespace.id,
          name: prefix + suffix,
          label_i18n: { 'zh-CN': suffix, 'en-US': suffix },
          data_props: [
            {
              name: suffix,
              label_i18n: { 'zh-CN': suffix, 'en-US': suffix },
              datatype: 'string',
              nullable: false,
            },
          ],
        },
      }),
    )
  const first = await create('FirstField')
  const second = await create('SecondField')
  await page.goto('/ontology/entity-types?q=' + prefix)
  const hold = await network.hold({ path: `/entity-types/${first.id}` })
  await network.failOnce({ path: `/entity-types/${second.id}/usages` })
  try {
    await page
      .getByRole('row')
      .filter({ hasText: first.name })
      .getByRole('button', { name: 'FirstField', exact: true })
      .click()
    await expect.poll(hold.hits).toBe(1)
    await page
      .getByRole('row')
      .filter({ hasText: second.name })
      .getByRole('button', { name: 'SecondField', exact: true })
      .click()
    await expect(page.locator('.asset-inspector .property-list')).toContainText('SecondField')
  } finally {
    hold.release()
  }
  await settleApi(page, evidence)
  const inspector = page.locator('.asset-inspector')
  await expect(inspector.locator('.property-list')).not.toContainText('FirstField')
  await inspector.getByRole('tab', { name: '校验状态', exact: true }).click()
  await expect(inspector.getByRole('alert')).toHaveCount(1)
  await expect(inspector).not.toContainText('还没有该类型的资产层校验结果')
  await inspector.getByRole('button', { name: '重试', exact: true }).click()
  await expect(inspector.getByRole('alert')).toHaveCount(0)
  await expect(inspector).toContainText('还没有该类型的资产层校验结果')
  await inspector.getByRole('tab', { name: '数据属性', exact: true }).click()
  await expect(inspector.locator('.property-list')).toContainText('SecondField')
})

test('asset revision preserves the published ontology pin and exposes the working copy @studio @real-api', async ({
  signedIn: page,
  identity,
  entityCatalog,
}) => {
  const name = uniqueName('PinnedAsset')
  const asset = await responseData<{ id: number }>(
    await identity.api.post('/api/v1/entity-types', {
      data: {
        namespace_id: entityCatalog.namespace.id,
        name,
        label_i18n: { 'zh-CN': '固定引用验收对象', 'en-US': 'Pinned reference acceptance' },
      },
    }),
  )
  await responseData(await identity.api.post(`/api/v1/entity-types/${asset.id}/publish`))
  const ontologyName = uniqueName('PinnedOntology')
  const ontology = await responseData<{ id: number }>(
    await identity.api.post('/api/v1/ontologies', {
      data: {
        name: ontologyName,
        iri: `https://example.org/${ontologyName}/`,
        label_i18n: { 'zh-CN': '固定引用验收本体', 'en-US': 'Pinned reference ontology' },
        ref_resource_ids: [asset.id],
      },
    }),
  )
  await responseData(await identity.api.post(`/api/v1/ontologies/${ontology.id}/publish`))
  await page.goto(`/ontology/entity-types?q=${name}&preview=${asset.id}`)
  const inspector = page.locator('.asset-inspector')
  await inspector.getByRole('tab', { name: '引用与版本', exact: true }).click()
  await inspector.getByRole('button', { name: '核对固定引用', exact: true }).click()
  await expect(inspector).toContainText('此本体固定引用资产 r1')
  await inspector.getByRole('button', { name: '完整详情', exact: true }).click()
  await page.getByRole('button', { name: '修订下一版', exact: true }).click()
  await page.getByRole('button', { name: '确认', exact: true }).click()
  await expect(page.locator('.revision-context')).toContainText('基于已发布 r1 的工作副本')
  await page.getByRole('button', { name: '编辑', exact: true }).click()
  const editor = page.getByRole('dialog')
  await editor.getByRole('textbox', { name: /^中文标签/ }).fill('修订后的对象名称')
  await editor.getByRole('button', { name: '保存', exact: true }).click()
  await expect(editor).toHaveCount(0)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('修订后的对象名称')
  await page.getByRole('link', { name: '返回列表位置', exact: true }).click()
  await inspector.getByRole('tab', { name: '引用与版本', exact: true }).click()
  await inspector.getByRole('button', { name: '核对固定引用', exact: true }).click()
  await expect(inspector).toContainText('此本体固定引用资产 r1')
  const snapshot = await responseData<{
    resources: Array<{ resource_id: number; revision: number }>
  }>(await identity.api.get(`/api/v1/ontologies/${ontology.id}/revisions/1/contents`))
  expect(snapshot.resources.find((reference) => reference.resource_id === asset.id)?.revision).toBe(
    1,
  )
})
