import { execFileSync } from 'node:child_process'
import { join, resolve } from 'node:path'

import type { APIRequestContext, Page } from '@playwright/test'

import type { components } from '../web/src/api/schema'
import {
  expect,
  getData,
  matchesApi,
  responseData,
  settleApi,
  test,
  uniqueName,
  waitForApi,
} from './ui-redesign-fixtures'

type Domain = components['schemas']['DomainOut']
type DomainBrief = components['schemas']['DomainBrief']
type DomainMember = components['schemas']['DomainMemberOut']
type PublishResult = components['schemas']['DomainPublishResult']

async function createDomain(api: APIRequestContext, memberIds: number[] = []): Promise<Domain> {
  const name = uniqueName('MemberRevision')
  return responseData<Domain>(
    await api.post('/api/v1/domains', {
      data: {
        name,
        iri: `https://example.org/${name}/`,
        label_i18n: { 'zh-CN': name, 'en-US': name },
        definition_i18n: { 'zh-CN': '列表展示前的定义' },
        member_ids: memberIds,
      },
    }),
  )
}

async function waitForListedDomain(page: Page, domainId: number) {
  const response = await page.waitForResponse(async (response) => {
    if (!matchesApi(response.request(), { path: '/domains' })) return false
    const items = await responseData<DomainBrief[]>(response)
    return items.some((item) => item.id === domainId)
  })
  const items = await responseData<DomainBrief[]>(response)
  return items.find((item) => item.id === domainId)
}

async function selectDomain(page: Page, domain: Domain) {
  const detailResponse = waitForApi(page, { path: `/domains/${domain.id}` })
  const membersResponse = waitForApi(page, { path: `/domains/${domain.id}/members` })
  await page.getByRole('treeitem', { name: `${domain.name} 草稿`, exact: true }).click()
  const [detail, members] = await Promise.all([
    detailResponse.then((response) => responseData<Domain>(response)),
    membersResponse.then((response) => responseData<DomainMember[]>(response)),
  ])
  return { detail, members }
}

function domainRevisionCount(domainId: number): number {
  // The identity fixture has already checked that this is the isolated Playwright database.
  const directory = process.env.KG_E2E_TEMP_DIR
  expect(directory).toBeTruthy()
  const output = execFileSync(
    resolve('server/.venv/bin/python'),
    [
      '-c',
      `
import sqlite3, sys
from pathlib import Path

with sqlite3.connect(Path(sys.argv[1]).resolve().as_uri() + '?mode=ro', uri=True) as connection:
    count = connection.execute(
        'SELECT COUNT(*) FROM domain_revision WHERE domain_id = ?', (int(sys.argv[2]),)
    ).fetchone()[0]
    print(count)
`,
      join(directory!, 'metadata.sqlite'),
      String(domainId),
    ],
    { encoding: 'utf8', timeout: 10_000, stdio: 'pipe' },
  )
  return Number(output.trim())
}

test('API-02 a domain changed after list display supplies the fresh detail token to page member additions @real-api', async ({
  signedIn: page,
  identity,
  entityCatalog,
  evidence,
}) => {
  const domain = await createDomain(identity.api)
  const listedDomain = waitForListedDomain(page, domain.id)
  await page.goto('/ontology/domains')
  expect(await listedDomain).toMatchObject({
    edit_revision: domain.edit_revision,
  })
  const oldEntry = page.getByRole('treeitem', { name: `${domain.name} 草稿`, exact: true })
  await expect(oldEntry).toBeVisible()
  await settleApi(page, evidence)

  const label = `${domain.name} 已更新`
  const changed = await responseData<Domain>(
    await identity.api.put(`/api/v1/domains/${domain.id}`, {
      data: {
        if_match: domain.current_revision,
        if_edit_match: domain.edit_revision,
        label_i18n: { 'zh-CN': label, 'en-US': domain.name },
        definition_i18n: { 'zh-CN': '列表展示后的新定义' },
      },
    }),
  )
  expect(changed.edit_revision).toBe(domain.edit_revision + 1)
  await expect(oldEntry).toBeVisible()

  const selected = await selectDomain(page, domain)
  expect(selected.detail).toMatchObject({
    edit_revision: changed.edit_revision,
    definition_i18n: { 'zh-CN': '列表展示后的新定义' },
  })
  expect(selected.members).toEqual([])
  await settleApi(page, evidence)
  const panel = page.locator('.detail')
  await expect(panel.locator('.detail-head h3')).toHaveText(label)
  const add = panel.getByRole('button').filter({ hasText: /^添加成员$/ })
  await expect(add).toBeEnabled()
  await panel.locator('.member-select').getByRole('combobox').click()
  await page
    .getByRole('option', { name: entityCatalog.published.label_i18n['zh-CN'], exact: true })
    .click()

  const addedResponse = waitForApi(page, { path: `/domains/${domain.id}/members`, method: 'POST' })
  const refreshedDetail = waitForApi(page, { path: `/domains/${domain.id}` })
  await add.click()
  const added = await addedResponse
  expect(added.request().postDataJSON()).toMatchObject({
    resource_id: entityCatalog.published.id,
    if_edit_match: selected.detail.edit_revision,
  })
  const member = await responseData<DomainMember>(added)
  expect(member).toMatchObject({ domain_id: domain.id, resource_id: entityCatalog.published.id })
  const fresh = await responseData<Domain>(await refreshedDetail)
  expect(fresh.edit_revision).toBe(changed.edit_revision + 1)
  await settleApi(page, evidence)
  await expect(panel.locator(`tr[data-row-key="${member.id}"]`)).toContainText(
    entityCatalog.published.label_i18n['zh-CN'],
  )
  expect(await getData<DomainMember[]>(identity.api, `/domains/${domain.id}/members`)).toEqual([
    member,
  ])
  await expect(panel.getByRole('alert')).toHaveCount(0)
})

test('API-02 members added after list display are read with the fresh detail token before page publication @real-api', async ({
  signedIn: page,
  identity,
  entityCatalog,
  evidence,
}) => {
  const domain = await createDomain(identity.api)
  const listedDomain = waitForListedDomain(page, domain.id)
  await page.goto('/ontology/domains')
  expect(await listedDomain).toMatchObject({
    edit_revision: domain.edit_revision,
  })
  await expect(
    page.getByRole('treeitem', { name: `${domain.name} 草稿`, exact: true }),
  ).toBeVisible()
  await settleApi(page, evidence)

  const member = await responseData<DomainMember>(
    await identity.api.post(`/api/v1/domains/${domain.id}/members`, {
      data: { resource_id: entityCatalog.published.id, if_edit_match: domain.edit_revision },
    }),
  )
  const selected = await selectDomain(page, domain)
  expect(selected.detail.edit_revision).toBe(domain.edit_revision + 1)
  expect(selected.members).toEqual([member])
  await settleApi(page, evidence)
  await expect(page.locator(`.member-card tr[data-row-key="${member.id}"]`)).toContainText(
    entityCatalog.published.label_i18n['zh-CN'],
  )
  const publish = page.locator('.detail-actions').getByRole('button', { name: '发布', exact: true })
  await expect(publish).toBeEnabled()
  const publishedResponse = waitForApi(page, {
    path: `/domains/${domain.id}/publications`,
    method: 'POST',
  })
  await publish.click()
  const published = await publishedResponse
  expect(published.request().headers()['if-edit-match']).toBe(String(selected.detail.edit_revision))
  const result = await responseData<PublishResult>(published)
  expect(result).toEqual({ revision: 1, edit_revision: selected.detail.edit_revision + 1 })
  await settleApi(page, evidence)
  expect(await getData<Domain>(identity.api, `/domains/${domain.id}`)).toMatchObject({
    status: 'PUBLISHED',
    current_revision: result.revision,
    edit_revision: result.edit_revision,
  })
  expect(domainRevisionCount(domain.id)).toBe(1)
  await expect(
    page.getByRole('treeitem', { name: `${domain.name} 已发布`, exact: true }),
  ).toBeVisible()
})

test('API-02 another session changes displayed members, stale publication returns 409 without a version and requires refresh @real-api', async ({
  signedIn: page,
  identity,
  entityCatalog,
  evidence,
  playwright,
  baseURL,
}) => {
  const domain = await createDomain(identity.api, [entityCatalog.published.id])
  await page.goto('/ontology/domains')
  const selected = await selectDomain(page, domain)
  expect(selected.detail.edit_revision).toBe(domain.edit_revision)
  expect(selected.members).toHaveLength(1)
  await settleApi(page, evidence)
  const panel = page.locator('.detail')
  await expect(panel.locator(`tr[data-row-key="${selected.members[0].id}"]`)).toContainText(
    entityCatalog.published.label_i18n['zh-CN'],
  )
  expect(domainRevisionCount(domain.id)).toBe(0)

  const tokens = await responseData<components['schemas']['TokenPair']>(
    await identity.api.post('/api/v1/auth/login', { data: identity.credentials.EDITOR }),
  )
  const otherSession = await playwright.request.newContext({
    baseURL,
    extraHTTPHeaders: { Authorization: `Bearer ${tokens.access_token}` },
  })
  try {
    const name = uniqueName('ConcurrentMember')
    const resource = await responseData<components['schemas']['EntityTypeOut']>(
      await otherSession.post('/api/v1/entity-types', {
        data: {
          name,
          namespace_id: entityCatalog.namespace.id,
          label_i18n: { 'zh-CN': name, 'en-US': name },
        },
      }),
    )
    await responseData(await otherSession.post(`/api/v1/entity-types/${resource.id}/publish`))
    const added = await responseData<DomainMember>(
      await otherSession.post(`/api/v1/domains/${domain.id}/members`, {
        data: { resource_id: resource.id, if_edit_match: selected.detail.edit_revision },
      }),
    )
    const changed = await getData<Domain>(otherSession, `/domains/${domain.id}`)
    expect(changed.edit_revision).toBe(selected.detail.edit_revision + 1)
    await expect(panel.locator(`tr[data-row-key="${added.id}"]`)).toHaveCount(0)

    const publish = panel.getByRole('button', { name: '发布', exact: true })
    await expect(publish).toBeEnabled()
    const publishPath = `/domains/${domain.id}/publications`
    evidence.allowedFailures.push({ path: '/api/v1' + publishPath, method: 'POST', status: 409 })
    const rejectedResponse = waitForApi(page, { path: publishPath, method: 'POST' })
    await publish.click()
    const rejected = await rejectedResponse
    expect(rejected.request().headers()['if-edit-match']).toBe(
      String(selected.detail.edit_revision),
    )
    expect(rejected.status()).toBe(409)
    expect(await rejected.json()).toMatchObject({
      code: 'KG.REVISION_CONFLICT',
      data: null,
      params: { expected: selected.detail.edit_revision, actual: changed.edit_revision },
    })
    const alert = panel.getByRole('alert')
    await expect(alert).toContainText('版本冲突')
    await expect(alert.getByRole('button', { name: '刷新', exact: true })).toBeEnabled()
    await expect(publish).toBeDisabled()
    await expect(panel.getByRole('button').filter({ hasText: /^添加成员$/ })).toBeDisabled()
    await settleApi(page, evidence)
    expect(await getData<Domain>(otherSession, `/domains/${domain.id}`)).toEqual(changed)
    expect(await getData<DomainMember[]>(otherSession, `/domains/${domain.id}/members`)).toEqual([
      ...selected.members,
      added,
    ])
    expect(domainRevisionCount(domain.id)).toBe(0)
    expect(
      evidence.responses
        .filter(
          (response) => response.path === '/api/v1' + publishPath && response.method === 'POST',
        )
        .map((response) => response.status),
    ).toEqual([409])

    const detailResponse = waitForApi(page, { path: `/domains/${domain.id}` })
    const membersResponse = waitForApi(page, { path: `/domains/${domain.id}/members` })
    await alert.getByRole('button', { name: '刷新', exact: true }).click()
    const refreshed = await responseData<Domain>(await detailResponse)
    expect(refreshed.edit_revision).toBe(changed.edit_revision)
    expect(await responseData<DomainMember[]>(await membersResponse)).toEqual([
      ...selected.members,
      added,
    ])
    await settleApi(page, evidence)
    await expect(panel.locator(`tr[data-row-key="${added.id}"]`)).toContainText(name)
    await expect(alert).toHaveCount(0)
    await expect(publish).toBeEnabled()
    const publishedResponse = waitForApi(page, { path: publishPath, method: 'POST' })
    await publish.click()
    const published = await publishedResponse
    expect(published.request().headers()['if-edit-match']).toBe(String(refreshed.edit_revision))
    const result = await responseData<PublishResult>(published)
    expect(result).toEqual({ revision: 1, edit_revision: refreshed.edit_revision + 1 })
    await settleApi(page, evidence)
    expect(await getData<Domain>(otherSession, `/domains/${domain.id}`)).toMatchObject({
      status: 'PUBLISHED',
      current_revision: 1,
      edit_revision: result.edit_revision,
    })
    expect(domainRevisionCount(domain.id)).toBe(1)
    await expect(
      page.getByRole('treeitem', { name: `${domain.name} 已发布`, exact: true }),
    ).toBeVisible()
  } finally {
    await otherSession.dispose()
  }
})
