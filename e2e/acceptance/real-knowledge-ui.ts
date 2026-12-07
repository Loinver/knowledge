import { expect, type Locator, type Page } from '@playwright/test'

// Copied/adapted from m3-ui-modeling-flow: importing a spec registers its tests.
export function overlay(page: Page): Locator {
  return page.getByRole('dialog').and(page.locator('.ui-dialog, .ui-sheet')).last()
}

export function field(page: Page, scope: Locator, label: string): Locator {
  return scope
    .locator('.ui-field')
    .filter({ has: page.locator('label').filter({ hasText: label }) })
    .first()
}

export async function pick(page: Page, control: Locator, label: string): Promise<void> {
  // UiSelect forwards data-testid to its input; FormField supplies a container.
  const input = control.and(page.getByRole('combobox')).or(control.getByRole('combobox'))
  await input.click()
  if ((await input.getAttribute('readonly')) === null) await input.fill(label)
  const option = page.getByRole('option', { name: label, exact: true })
  await expect(option).toHaveCount(1)
  await option.click()
  await expect(input).toHaveValue(label)
}

async function fill(page: Page, label: string, value: string): Promise<void> {
  await field(page, overlay(page), label).locator('input').fill(value)
}

async function save(page: Page): Promise<void> {
  const panel = overlay(page)
  await panel.getByRole('button', { name: '保存', exact: true }).click()
  await expect(panel).not.toBeVisible()
}

export async function createNamespace(page: Page, prefix: string, iri: string): Promise<void> {
  await page.goto('/ontology/namespaces')
  await page.getByRole('button', { name: '登记命名空间', exact: true }).first().click()
  await overlay(page).getByPlaceholder('kg', { exact: true }).fill(prefix)
  await overlay(page).getByPlaceholder('https://example.org/kg#', { exact: true }).fill(iri)
  await fill(page, '中文标签', `NASA 资料 ${prefix}`)
  await save(page)
  await expect(page.getByText(iri, { exact: true }).first()).toBeVisible()
}

export async function openEntity(page: Page, name: string): Promise<number> {
  await page.goto('/ontology/entity-types')
  await page.getByRole('button', { name: '卡片', exact: true }).click()
  await page.getByRole('button', { name: name }).first().click()
  await page.locator('.asset-inspector').getByRole('button', { name: '完整详情' }).click()
  await expect(page).toHaveURL(/\/ontology\/entity-types\/\d+/)
  return Number(/entity-types\/(\d+)/.exec(page.url())![1])
}

export async function createEntity(
  page: Page,
  name: string,
  prefix: string,
  withOrder: boolean,
): Promise<number> {
  await page.goto('/ontology/entity-types')
  await page.getByRole('button', { name: '创建', exact: true }).first().click()
  await overlay(page).getByPlaceholder('Employee', { exact: true }).fill(name)
  await pick(page, field(page, overlay(page), '命名空间'), prefix)
  await fill(page, '中文标签', name)
  await save(page)
  const id = await openEntity(page, name)
  for (const [property, datatype] of [
    ['Name', '字符串'],
    ...(withOrder ? [['Order', '整数']] : []),
  ]) {
    await addProperty(page, property!, datatype!)
  }
  await page.getByRole('button', { name: '发布', exact: true }).first().click()
  await expect(page.getByText('已发布', { exact: true }).first()).toBeVisible()
  return id
}

export async function addProperty(page: Page, property: string, datatype: string): Promise<void> {
  await page.getByRole('tab', { name: '数据属性', exact: true }).click()
  await page.getByRole('button', { name: '添加属性', exact: true }).click()
  await fill(page, '机读名', property)
  await fill(page, '中文标签', property)
  await pick(page, field(page, overlay(page), '数据类型'), datatype)
  const nullable = overlay(page).getByRole('switch', { name: '可空', exact: true })
  await expect(nullable).toHaveAttribute('aria-checked', 'true')
  await nullable.click()
  await expect(nullable).toHaveAttribute('aria-checked', 'false')
  await save(page)
  await expect(page.getByRole('cell', { name: property, exact: true }).first()).toBeVisible()
}

export async function createRelation(
  page: Page,
  name: string,
  prefix: string,
  moon: string,
  planet: string,
): Promise<void> {
  await page.goto('/ontology/relation-types')
  await page.getByRole('button', { name: '创建', exact: true }).first().click()
  await overlay(page).getByPlaceholder('WorksIn', { exact: true }).fill(name)
  await pick(page, field(page, overlay(page), '命名空间'), prefix)
  await fill(page, '中文标签', name)
  await pick(page, field(page, overlay(page), '定义域'), moon)
  await pick(page, field(page, overlay(page), '值域'), planet)
  await expect(field(page, overlay(page), '定义域').getByRole('combobox')).toHaveValue(moon)
  await save(page)
  await page.goto(`/ontology/relation-types?q=${name}`)
  const row = page.locator('tr').filter({ hasText: name }).first()
  await row.getByRole('button', { name: '发布', exact: true }).click()
  await expect(row).toContainText('已发布')
}

export async function createDomain(page: Page, name: string, members: string[]): Promise<void> {
  await page.goto('/ontology/domains')
  await page.getByRole('button', { name: '创建', exact: true }).first().click()
  await overlay(page).getByPlaceholder('HumanResources', { exact: true }).fill(name)
  await overlay(page)
    .getByPlaceholder('urn:knowledge:domain:hr', { exact: true })
    .fill(`urn:nasa:${name}`)
  await fill(page, '中文标签', name)
  await save(page)
  await page.reload()
  await page.getByRole('treeitem').filter({ hasText: name }).first().click()
  const add = page
    .getByRole('button', { name: '添加成员', exact: true })
    .and(page.locator('.member-add > button'))
  for (const member of members) {
    await pick(page, page.locator('.member-select'), member)
    await add.click()
    await expect(
      page.locator('.member-card').getByRole('cell', { name: member, exact: true }),
    ).toBeVisible()
  }
  await page.getByRole('button', { name: '发布', exact: true }).first().click()
  await expect(page.getByText('已发布', { exact: true }).first()).toBeVisible()
}

export async function assembleOntology(
  page: Page,
  name: string,
  iri: string,
  domain: string,
): Promise<number> {
  await page.goto('/ontology/ontologies')
  await page.getByRole('button', { name: '新建本体', exact: true }).first().click()
  await fill(page, '机读名', name)
  await fill(page, 'IRI', iri)
  await fill(page, '中文标签', name)
  await save(page)
  await expect(page).toHaveURL(/\/ontology\/designer\?ontology=\d+/)
  const id = Number(new URL(page.url()).searchParams.get('ontology'))
  await page.locator('.pool-item.addable').filter({ hasText: domain }).click()
  await expect(page.locator('.node')).toHaveCount(2)
  await expect(page.locator('.edge-label')).toHaveCount(1)
  await page.getByRole('button', { name: '校验', exact: true }).click()
  await expect(page.locator('.validation-list li').first()).toBeVisible()
  await expect(page.locator('.validation-summary')).toContainText(/违反\s*0|0\s*违反/)
  // rdflib_backend.check_consistency provides local OWL 2 RL; this is independent
  // of the deliberately unconfigured LLM/embedding services.
  const consistency = page.locator('.validation-list li').filter({ hasText: 'OWL一致性' })
  await expect(consistency).toContainText('通过')
  await expect(consistency).toContainText('owlrl OWL 2 RL consistency: consistent')
  await page.getByRole('button', { name: '发布', exact: true }).first().click()
  await expect(page.locator('.status-tag')).toContainText('已发布')
  await page.reload()
  await expect(page.locator('.node')).toHaveCount(2)
  await expect(page.locator('.edge-label')).toHaveCount(1)
  await expect(page.locator('.status-tag')).toContainText('已发布')
  return id
}

export async function createSource(page: Page, name: string, path: string): Promise<void> {
  await page.goto('/datasources')
  await page.getByRole('button', { name: '新建数据源', exact: true }).click()
  const modal = page.locator('.source-modal')
  await modal.getByLabel('名称').fill(name)
  await modal.getByLabel('数据库').fill(path)
  await modal.getByRole('button', { name: '测试连接', exact: true }).click()
  await expect(modal.getByText(/发现 2 张表/)).toBeVisible()
  await modal.getByRole('button', { name: '保存', exact: true }).click()
  await expect(modal).not.toBeVisible()
  await expect(page.getByText(name, { exact: true })).toBeVisible()
}

export async function configureMapping(
  page: Page,
  mapping: string,
  ontology: string,
  source: string,
  planet: string,
  moon: string,
  relation: string,
): Promise<number> {
  await page.goto('/extraction')
  const content = page.locator('.step-content')
  await field(page, content, '映射名称').locator('input').fill(mapping)
  await pick(page, field(page, content, '选择本体'), `${ontology} · ${ontology}`)
  const next = page.locator('.wizard-footer').getByRole('button', { name: '下一步', exact: true })
  await next.click()
  await pick(page, page.locator('.datasource-form'), `${source} · sqlite`)
  await page.getByRole('button', { name: '采集元数据', exact: true }).click()
  await expect(page.locator('.catalog-summary')).toContainText('2 张表')
  for (const [table, values] of [
    ['planets', ['Earth', 'Mars']],
    ['moons', ['Moon', 'Phobos', 'Deimos']],
  ] as const) {
    await pick(page, page.locator('.sample-toolbar'), `main.${table}`)
    await page.getByRole('button', { name: '预览源数据', exact: true }).click()
    for (const value of values)
      await expect(
        page.locator('.sample-table').getByRole('cell', { name: value, exact: true }),
      ).toBeVisible()
    await expect(page.locator('.sample-table tbody tr')).toHaveCount(values.length)
  }
  await next.click()
  for (const [index, type, table] of [
    [0, planet, 'planets'],
    [1, moon, 'moons'],
  ] as const) {
    await page.getByTestId('add-entity-mapping').click()
    const editor = page.getByTestId('entity-mapping').nth(index)
    await pick(page, editor.getByTestId('entity-type'), type)
    await pick(page, editor.getByTestId('entity-source-table'), `main.${table}`)
    const nameRow = editor
      .locator('tbody tr')
      .filter({ has: page.locator('span.mono').filter({ hasText: /^Name$/ }) })
    await pick(page, nameRow.getByTestId('field-source'), 'name · TEXT')
    await pick(page, field(page, nameRow, '空值策略 Name'), '必填')
    if (table === 'planets') {
      const orderRow = editor
        .locator('tbody tr')
        .filter({ has: page.locator('span.mono').filter({ hasText: /^Order$/ }) })
      await pick(page, orderRow.getByTestId('field-source'), 'order_from_sun · INTEGER')
      await pick(page, field(page, orderRow, '空值策略 Order'), '必填')
    }
    for (const keyKind of ['entity-row-key', 'entity-match-key']) {
      const key = editor.getByTestId(keyKind).and(page.locator('[aria-label$=" id"]'))
      await key.check()
      await expect(key).toBeChecked()
      await expect(
        editor.getByTestId(keyKind).and(page.locator('[aria-checked="true"]')),
      ).toHaveCount(1)
    }
    // Business keys require an explicit fusion policy even with one table per
    // type. Planet and Moon remain distinct types, so no cross-type fusion occurs.
    await editor.getByTestId('fusion-priority').fill('1')
    await pick(page, editor.getByTestId('fusion-null-policy'), '忽略空值')
    await pick(page, editor.getByTestId('fusion-conflict-policy'), '按来源优先级选值')
  }
  await page.getByRole('button', { name: '添加关系映射', exact: true }).click()
  const relationEditor = page.locator('.relation-editor')
  await pick(page, field(page, relationEditor, '关系类型'), relation)
  await pick(page, field(page, relationEditor, '关系映射模式'), '外键')
  await pick(page, field(page, relationEditor, '源表'), 'main.moons')
  await pick(page, field(page, relationEditor, '外键字段'), 'planet_id')
  await page
    .locator('.wizard-footer')
    .getByRole('button', { name: '保存并预览', exact: true })
    .click()
  await expect(page.getByText('当前样例没有发现字段错误。', { exact: true })).toBeVisible()
  await expect(page.locator('.preview-card')).toHaveCount(3)
  await expect(
    page.locator('.preview-card').filter({ hasText: planet }).locator('tbody tr'),
  ).toHaveCount(2)
  await expect(
    page.locator('.preview-card').filter({ hasText: moon }).locator('tbody tr'),
  ).toHaveCount(3)
  await expect(page.locator('.preview-card').filter({ hasText: relation })).toContainText(
    '样例行 3',
  )
  await next.click()
  await page.getByRole('button', { name: '发布映射', exact: true }).click()
  await expect(page.getByText(/映射 rev\./)).toBeVisible()
  const id = Number(new URL(page.url()).searchParams.get('mapping'))
  expect(id).toBeGreaterThan(0)
  await page.reload()
  await expect(page.getByText(/映射 rev\./)).toBeVisible()
  return id
}

export async function createTask(
  page: Page,
  mapping: string,
  source: string,
  namespace: string,
  expectedStatus: 'SUCCESS' | 'FAILED' = 'SUCCESS',
): Promise<{ taskId: number; runId: number }> {
  await page.goto('/extraction/tasks')
  await page.getByRole('button', { name: '新建抽取任务', exact: true }).click()
  const form = page.locator('.task-form')
  await pick(page, field(page, form, '已发布映射'), mapping)
  await pick(page, field(page, form, '数据源'), `${source} · sqlite`)
  await field(page, form, '运行命名空间').locator('input').fill(namespace)
  await page.getByRole('button', { name: '创建任务', exact: true }).click()
  const notice = page.getByText(/任务 #\d+ 已创建。/)
  await expect(notice).toBeVisible()
  const taskId = Number(/#(\d+)/.exec(await notice.innerText())![1])
  const row = page
    .locator('tbody tr')
    .filter({ has: page.locator('td:first-child').filter({ hasText: new RegExp(`^${taskId}$`) }) })
  await expect(row).toHaveCount(1)
  await expect(
    row.getByText(expectedStatus === 'SUCCESS' ? '成功' : '失败', { exact: true }),
  ).toBeVisible({ timeout: 60_000 })
  await row.getByRole('button', { name: '查看运行', exact: true }).click()
  await expect(page).toHaveURL(/\/extraction\/runs\?run=\d+/)
  const runId = Number(new URL(page.url()).searchParams.get('run'))
  expect(runId).toBeGreaterThan(0)
  return { taskId, runId }
}

export function documentPanel(page: Page): Locator {
  return page.locator('.ui-sheet[role="dialog"], .kb-document-inspector').last()
}

export async function closeDocument(page: Page): Promise<void> {
  if (await page.locator('.kb-document-inspector').isVisible()) {
    await page
      .locator('.kb-document-inspector')
      .getByRole('button', { name: '关闭', exact: true })
      .click()
  } else await page.keyboard.press('Escape')
  await expect(documentPanel(page)).not.toBeVisible()
}

export async function confirm(page: Page): Promise<void> {
  await page
    .getByRole('alertdialog', { name: '确认', exact: true })
    .getByRole('button', { name: '确认', exact: true })
    .click()
}
