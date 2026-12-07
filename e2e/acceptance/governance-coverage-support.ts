import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync, realpathSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join, resolve, sep } from 'node:path'

import type { APIRequestContext, Dialog, Locator, Page, Response } from '@playwright/test'

import {
  expect,
  getData,
  loginThroughUI,
  responseData,
  settleApi,
  test as base,
  uniqueName,
  waitForApi,
} from '../ui-redesign-fixtures'

export { expect, getData, responseData, settleApi, uniqueName, waitForApi }
export const ROOT = resolve(import.meta.dirname, '../..')
export const REVISION = '1f91d90e46a7d36f892184d8bce4d8c1a8241ee5'
type Credentials = { account: string; password: string }
export type Domain = {
  id: number
  name: string
  iri: string
  parent_id: number | null
  label_i18n: Record<string, string>
  definition_i18n: Record<string, string>
  status: string
  current_revision: number
  edit_revision: number
}
export type Member = { id: number; resource_id: number; as_ref: boolean }
export type Resource = {
  id: number
  name: string
  iri: string
  current_revision: number
  edit_revision: number
  label_i18n: Record<string, string>
}
export type DictionaryInput = {
  name: string
  label_i18n: Record<string, string>
  definition_i18n: Record<string, string>
  entries: Array<{ value: string; label_i18n: Record<string, string> }>
}
export type Dictionary = DictionaryInput & { id: number; revision: number }
export type Template = {
  id: number
  name: string
  label_i18n: Record<string, string>
  source: string
  basis: string
  revision: number
  builtin: boolean
  reference_count: number
  resources: Array<{ resource_id: number; pinned_revision: number }>
}
export type RuleInput = {
  identifier: string
  name_i18n: Record<string, string>
  category: string
  source_kind: 'STANDARD' | 'ENTERPRISE'
  source_reference: string
  target_iri: string
  severity: 'INFO' | 'WARNING' | 'VIOLATION'
  language: 'SHACL' | 'OWL' | 'DATA' | 'DERIVATION'
  expression: string
  execution: 'AUTO' | 'MANUAL'
  positive_example: string
  negative_example: string
}
export type Rule = RuleInput & { id: number; revision: number }
export type ClauseInput = {
  standard: string
  clause_number: string
  title_i18n: Record<string, string>
  self_authored_description: Record<string, string>
  appendix_nature: 'NORMATIVE' | 'INFORMATIVE'
  product_fallback: string
  date_lexicon: string
  clause_disambiguation: string
  example_domain: string
}
export type Clause = ClauseInput & { id: number; revision: number }
export type RemotePage<T> = { items: T[]; total: number; page: number; page_size: number }

// Lazy guard: --list must not seed data, read a developer database or start a service.
export const test = base.extend<{
  frozenGovernanceProduct: void
  governanceAccount: Credentials
}>({
  frozenGovernanceProduct: [
    async ({}, use) => {
      expect(
        realpathSync(resolve('.')),
        'Execute the overlay inside its owned product snapshot',
      ).toBe(realpathSync(ROOT))
      const manifest = JSON.parse(
        readFileSync(join(ROOT, '.knowledge-acceptance-owned'), 'utf8'),
      ) as { revision: string; product_file_sha256: Record<string, string> }
      expect(manifest.revision).toBe(REVISION)
      for (const path of [
        'web/src/locales/zh-CN.json',
        'web/src/views/semantic-assets/business-domains/BusinessDomainsPage.vue',
        'web/src/views/semantic-assets/configuration/enum-dictionaries/EnumDictionariesPage.vue',
        'web/src/views/semantic-assets/configuration/assembly-templates/AssemblyTemplatesPage.vue',
        'web/src/views/semantic-assets/configuration/assembly-templates/components/TemplateCoreCheck.vue',
        'web/src/views/governance/rules/GovernanceRulesPage.vue',
        'web/src/views/governance/clauses/StandardClausesPage.vue',
        'server/app/domain/domain_service.py',
        'server/app/domain/enum_dictionary_service.py',
        'server/app/domain/template_service.py',
        'server/app/domain/rule_service.py',
        'server/app/domain/clause_service.py',
        'server/app/domain/core_check_service.py',
      ]) {
        expect(manifest.product_file_sha256[path], path + ' is owned').toMatch(/^[a-f0-9]{64}$/)
        expect(
          createHash('sha256')
            .update(readFileSync(join(ROOT, path)))
            .digest('hex'),
          path,
        ).toBe(manifest.product_file_sha256[path])
      }
      await use()
    },
    { auto: true },
  ],
  governanceAccount: async ({ identity, role, frozenGovernanceProduct }, use) => {
    void frozenGovernanceProduct
    const credentials = { account: uniqueName('synthetic_gov_'), password: 'Synthetic-Gov-2026!' }
    const user = await post<{ role: string }>(identity.api, '/users', {
      username: credentials.account,
      email: credentials.account + '@example.org',
      password: credentials.password,
      role,
    })
    expect(user.role).toBe(role)
    await use(credentials)
  },
  signedIn: async ({ page, governanceAccount, evidence }, use) => {
    await loginThroughUI(page, governanceAccount)
    await settleApi(page, evidence)
    await use(page)
  },
})

let labels: Record<string, unknown> | undefined
export function t(key: string, params: Record<string, string | number> = {}): string {
  labels ??= JSON.parse(readFileSync(join(ROOT, 'web/src/locales/zh-CN.json'), 'utf8'))
  const value = key.split('.').reduce<unknown>((item, part) => {
    if (!item || typeof item !== 'object') throw new Error('Missing locale ' + key)
    return (item as Record<string, unknown>)[part]
  }, labels)
  if (typeof value !== 'string') throw new Error('Missing locale ' + key)
  return value.replace(/\{(\w+)\}/g, (_, name: string) => String(params[name] ?? `{${name}}`))
}

export function overlay(page: Page): Locator {
  return page.getByRole('dialog').and(page.locator('.ui-sheet, .ui-dialog')).last()
}
export function field(root: Locator, label: string): Locator {
  return root.locator('.ui-field').filter({
    has: root
      .page()
      .locator('.ui-field-label-text')
      .filter({ hasText: new RegExp('^' + escape(label) + '$') }),
  })
}
function escape(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}
export function input(root: Locator, label: string): Locator {
  return field(root, label).locator('input, textarea')
}
export function row(page: Page, id: number): Locator {
  return page.locator(`tr[data-row-key="${id}"]`)
}
export async function choose(page: Page, root: Locator, label: string, option: string) {
  await field(root, label).getByRole('combobox').click()
  await page.getByRole('option', { name: option, exact: true }).click()
}
export async function confirm(page: Page, accept = true) {
  const popover = page.getByRole('alertdialog')
  await expect(popover).toBeVisible()
  await popover
    .getByRole('button', { name: t(accept ? 'common.confirm' : 'common.cancel'), exact: true })
    .click()
  await expect(popover).toBeHidden()
}
export async function close(page: Page) {
  const accept = (dialog: Dialog) => dialog.accept()
  page.on('dialog', accept)
  try {
    await overlay(page)
      .getByRole('button', { name: t('common.cancel'), exact: true })
      .click()
    await expect(overlay(page)).toBeHidden()
  } finally {
    page.off('dialog', accept)
  }
}
export async function post<T>(api: APIRequestContext, path: string, data: unknown): Promise<T> {
  return responseData<T>(await api.post('/api/v1' + path, { data }))
}
export async function selectDomain(page: Page, domain: Domain) {
  const pending = waitForApi(page, { path: `/domains/${domain.id}/members` })
  await page
    .getByRole('treeitem', {
      name: domain.label_i18n['zh-CN'] + ' ' + t('resourceStatus.' + domain.status),
      exact: true,
    })
    .click()
  await responseData<Member[]>(await pending)
  await expect(page.locator('.detail-head h3')).toHaveText(domain.label_i18n['zh-CN'])
}
export async function domain(api: APIRequestContext, extra: Record<string, unknown> = {}) {
  const name = uniqueName('SyntheticDomain')
  return post<Domain>(api, '/domains', {
    name,
    iri: `https://example.org/${name}/`,
    label_i18n: { 'zh-CN': name, 'en-US': name },
    ...extra,
  })
}
export async function assets(api: APIRequestContext) {
  const prefix = uniqueName('synthetic')
  const ns = await post<{ id: number }>(api, '/namespaces', {
    prefix,
    iri: `https://example.org/${prefix}/`,
    protected: false,
    label_i18n: { 'zh-CN': prefix, 'en-US': prefix },
  })
  const entity = await post<Resource>(api, '/entity-types', {
    namespace_id: ns.id,
    name: uniqueName('SyntheticEntity'),
    label_i18n: { 'zh-CN': prefix + 'Entity', 'en-US': prefix + 'Entity' },
  })
  await responseData(await api.post(`/api/v1/entity-types/${entity.id}/publish`))
  const relation = await post<Resource>(api, '/relations', {
    namespace_id: ns.id,
    name: uniqueName('SyntheticRelation'),
    label_i18n: { 'zh-CN': prefix + 'Relation', 'en-US': prefix + 'Relation' },
    domain_spec: { type_id: entity.id },
    range_spec: { type_id: entity.id },
  })
  await responseData(await api.post(`/api/v1/relations/${relation.id}/publish`))
  return { ns, entity: await getData<Resource>(api, `/entity-types/${entity.id}`), relation }
}
export function dictionaryInput(name = uniqueName('SyntheticDictionary')): DictionaryInput {
  return {
    name,
    label_i18n: { 'zh-CN': name, 'en-US': name },
    definition_i18n: { 'zh-CN': 'Synthetic 自编定义', 'en-US': 'Synthetic definition' },
    entries: [
      { value: 'KEEP', label_i18n: { 'zh-CN': 'Synthetic 保留', 'en-US': 'Synthetic keep' } },
      { value: 'USED', label_i18n: { 'zh-CN': 'Synthetic 使用中', 'en-US': 'Synthetic used' } },
    ],
  }
}
export async function dictionary(api: APIRequestContext, data = dictionaryInput()) {
  return post<Dictionary>(api, '/governance/enum-dictionaries', data)
}
export async function bindDictionary(api: APIRequestContext, item: Dictionary) {
  const { ns } = await assets(api)
  return post<Resource>(api, '/entity-types', {
    namespace_id: ns.id,
    name: uniqueName('SyntheticEnumOwner'),
    label_i18n: { 'zh-CN': 'Synthetic 字典绑定', 'en-US': 'Synthetic enum owner' },
    data_props: [
      {
        name: 'State',
        datatype: 'enum',
        nullable: false,
        default_value: 'USED',
        enum_dict_id: item.id,
        enum_dict_revision: item.revision,
        label_i18n: { 'zh-CN': 'Synthetic 状态', 'en-US': 'Synthetic state' },
      },
    ],
  })
}
export async function template(
  api: APIRequestContext,
  resources: Template['resources'] = [],
  name = uniqueName('SyntheticTemplate'),
) {
  return post<Template>(api, '/governance/templates', {
    name,
    label_i18n: { 'zh-CN': name, 'en-US': name },
    source: 'Synthetic',
    basis: 'Synthetic self-authored acceptance requirements',
    resources,
  })
}
export function clauseInput(standard = uniqueName('SyntheticStandard')): ClauseInput {
  return {
    standard,
    clause_number: 'S.1',
    title_i18n: { 'zh-CN': standard, 'en-US': standard },
    self_authored_description: { 'zh-CN': 'Synthetic 自撰说明', 'en-US': 'Synthetic description' },
    appendix_nature: 'NORMATIVE',
    product_fallback: 'SyntheticTerm',
    date_lexicon: 'YYYY-MM-DD',
    clause_disambiguation: 'Synthetic context',
    example_domain: 'Synthetic domain',
  }
}
export async function clause(api: APIRequestContext, data = clauseInput()) {
  return post<Clause>(api, '/governance/clauses', data)
}
export const SHAPE = `@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix ex: <https://example.org/synthetic/> .
ex:Shape a sh:NodeShape; sh:targetClass ex:Person;
  sh:property [ sh:path ex:name; sh:minCount 1 ] .`
export const POSITIVE =
  '@prefix ex: <https://example.org/synthetic/> . ex:a a ex:Person; ex:name "Synthetic" .'
export const NEGATIVE = '@prefix ex: <https://example.org/synthetic/> . ex:a a ex:Person .'
export function ruleInput(extra: Partial<RuleInput> = {}): RuleInput {
  const name = uniqueName('SyntheticRule')
  return {
    identifier: name,
    name_i18n: { 'zh-CN': name, 'en-US': name },
    category: 'Synthetic',
    source_kind: 'ENTERPRISE',
    source_reference: 'Synthetic self-authored clause S.1',
    target_iri: 'https://example.org/synthetic/Person',
    severity: 'VIOLATION',
    language: 'SHACL',
    expression: SHAPE,
    execution: 'AUTO',
    positive_example: POSITIVE,
    negative_example: NEGATIVE,
    ...extra,
  }
}
export async function rule(api: APIRequestContext, data = ruleInput()) {
  return post<Rule>(api, '/governance/rules', data)
}
export async function openRow(page: Page, path: string, id: number, button: string) {
  const pending = waitForApi(page, { path: `${path}/${id}` })
  await row(page, id).getByRole('button', { name: button, exact: true }).click()
  await responseData(await pending)
  await expect(overlay(page)).toBeVisible()
}
export async function saveUI<T>(page: Page, path: string, method = 'PUT') {
  const pending = waitForApi(page, { path, method })
  await overlay(page)
    .getByRole('button', { name: t('common.save'), exact: true })
    .click()
  return responseData<T>(await pending)
}
export async function secondSession(page: Page, credentials: Credentials) {
  const other = await page
    .context()
    .browser()!
    .newPage({ baseURL: new URL(page.url()).origin })
  try {
    await loginThroughUI(other, credentials)
    return other
  } catch (error) {
    await other.close()
    throw error
  }
}

/** Domain publications have no read API. Read only the owned isolated database after a UI write. */
export function domainPublications(id: number): Array<{
  revision: number
  payload: { members: Array<{ resource_id: number; as_ref: boolean; pinned_revision: number }> }
}> {
  const directory = realpathSync(process.env.KG_E2E_TEMP_DIR!)
  expect(directory.startsWith(realpathSync(tmpdir()) + sep)).toBe(true)
  expect(basename(directory)).toMatch(/^knowledge-e2e-/)
  return JSON.parse(
    execFileSync(
      join(ROOT, 'server/.venv/bin/python'),
      [
        '-c',
        'import json,sqlite3,sys; from pathlib import Path; db=sqlite3.connect(Path(sys.argv[1]).as_uri()+"?mode=ro",uri=True); print(json.dumps([{"revision":r,"payload":json.loads(p)} for r,p in db.execute("SELECT revision,payload FROM domain_revision WHERE domain_id=? ORDER BY revision",(int(sys.argv[2]),))])); db.close()',
        join(directory, 'metadata.sqlite'),
        String(id),
      ],
      { encoding: 'utf8' },
    ),
  )
}

/** Controlled timing forwards an actual backend response; it never fabricates successful data. */
export async function holdResponse(page: Page, path: string, method = 'GET') {
  let release = () => {}
  let captured = false
  const gate = new Promise<void>((done) => {
    release = done
  })
  const match = (url: URL) => url.pathname === '/api/v1' + path
  await page.route(match, async (route) => {
    if (captured || route.request().method() !== method) return route.fallback()
    const response = await route.fetch()
    captured = true
    await gate
    try {
      await route.fulfill({ response })
    } catch (error) {
      if (!route.request().failure()?.errorText.includes('ERR_ABORTED')) throw error
    }
  })
  return {
    captured: () => captured,
    release,
    dispose: async () => {
      release()
      await page.unroute(match)
    },
  }
}
export async function rejected(response: Response, code: string) {
  expect(response.status()).toBeGreaterThanOrEqual(400)
  expect(await response.json()).toMatchObject({ code, data: null })
}
