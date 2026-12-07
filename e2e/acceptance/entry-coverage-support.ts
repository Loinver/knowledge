import { copyFileSync, realpathSync } from 'node:fs'
import { basename, join, resolve, sep } from 'node:path'
import { tmpdir } from 'node:os'

import type { APIRequestContext, Page, TestInfo } from '@playwright/test'

import {
  attachJson,
  expect,
  getData,
  loginThroughUI,
  responseData,
  settleApi,
  test,
  uniqueName,
  waitForApi,
} from '../ui-redesign-fixtures'
import type { Resource, Role } from '../ui-redesign-fixtures'

export type EntryRole = Role | 'ANONYMOUS'
type SeedKind =
  'none' | 'knowledge' | 'entity' | 'relation' | 'ontology' | 'source' | 'mapping' | 'graph'
type ApiTarget = { path: string; query?: Record<string, string> }
type BrowserEvidence = Parameters<typeof settleApi>[1]

export type EntryCase = {
  number: number
  route: string
  path: string
  heading: string
  seed: SeedKind
  roles: readonly EntryRole[]
  api?: string
}

const allRoles = ['ADMIN', 'EDITOR', 'VIEWER'] as const
const anonymous = ['ANONYMOUS'] as const
const admin = ['ADMIN'] as const

// Acceptance oracle copied from the frozen 1f91d90 route/page contract, not imported
// from the product. Object placeholders are resolved only from this test's seed.
export const ENTRY_CASES: readonly EntryCase[] = [
  { number: 33, route: 'login', path: '/login', heading: '登录', seed: 'none', roles: anonymous },
  {
    number: 34,
    route: 'register',
    path: '/register',
    heading: '注册账号',
    seed: 'none',
    roles: anonymous,
    api: '/auth/config',
  },
  {
    number: 35,
    route: 'identity-unavailable',
    path: '/identity-unavailable',
    heading: '暂时无法核验身份',
    seed: 'none',
    roles: anonymous,
  },
  {
    number: 36,
    route: 'forgot-password',
    path: '/forgot-password',
    heading: '找回密码',
    seed: 'none',
    roles: anonymous,
    api: '/auth/config',
  },
  {
    number: 37,
    route: 'reset-password',
    path: '/reset-password',
    heading: '重置密码',
    seed: 'none',
    roles: anonymous,
  },
  {
    number: 38,
    route: 'dashboard',
    path: '/',
    heading: '工作台',
    seed: 'none',
    roles: allRoles,
    api: '/dashboard/stats',
  },
  {
    number: 39,
    route: 'knowledge-bases',
    path: '/knowledge-bases',
    heading: '知识库',
    seed: 'none',
    roles: allRoles,
    api: '/knowledge-bases',
  },
  {
    number: 40,
    route: 'knowledge-base-detail',
    path: '/knowledge-bases/:id',
    heading: ':knowledge-name',
    seed: 'knowledge',
    roles: allRoles,
  },
  {
    number: 41,
    route: 'knowledge-base-search',
    path: '/knowledge-bases/:id/search',
    heading: '知识检索与证据',
    seed: 'knowledge',
    roles: allRoles,
  },
  {
    number: 42,
    route: 'ontologies',
    path: '/ontology/ontologies',
    heading: '本体库',
    seed: 'none',
    roles: allRoles,
    api: '/ontologies',
  },
  {
    number: 43,
    route: 'namespaces',
    path: '/ontology/namespaces',
    heading: '命名空间',
    seed: 'none',
    roles: allRoles,
    api: '/namespaces',
  },
  {
    number: 44,
    route: 'entity-types',
    path: '/ontology/entity-types',
    heading: '实体类型库',
    seed: 'none',
    roles: allRoles,
    api: '/entity-types/page',
  },
  {
    number: 45,
    route: 'entity-detail',
    path: '/ontology/entity-types/:id',
    heading: ':entity-label',
    seed: 'entity',
    roles: allRoles,
  },
  {
    number: 46,
    route: 'relation-types',
    path: '/ontology/relation-types',
    heading: '关系类型库',
    seed: 'none',
    roles: allRoles,
    api: '/relations',
  },
  {
    number: 47,
    route: 'relation-detail',
    path: '/ontology/relation-types/:id',
    heading: ':relation-label',
    seed: 'relation',
    roles: allRoles,
  },
  {
    number: 48,
    route: 'domains',
    path: '/ontology/domains',
    heading: '业务域',
    seed: 'none',
    roles: allRoles,
    api: '/domains',
  },
  {
    number: 49,
    route: 'designer',
    path: '/ontology/designer',
    heading: ':ontology-label',
    seed: 'ontology',
    roles: allRoles,
  },
  {
    number: 50,
    route: 'datasources',
    path: '/datasources',
    heading: '数据源',
    seed: 'none',
    roles: allRoles,
    api: '/datasources',
  },
  {
    number: 51,
    route: 'data-catalog',
    path: '/datasources/catalog',
    heading: '数据目录',
    seed: 'source',
    roles: allRoles,
  },
  {
    number: 52,
    route: 'sample-preview',
    path: '/datasources/preview',
    heading: '样例预览',
    seed: 'source',
    roles: allRoles,
  },
  {
    number: 53,
    route: 'mapping-wizard',
    path: '/extraction',
    heading: ':mapping-name',
    seed: 'mapping',
    roles: allRoles,
  },
  {
    number: 54,
    route: 'extraction-runs',
    path: '/extraction/runs',
    heading: '抽取运行',
    seed: 'none',
    roles: allRoles,
    api: '/extraction/runs',
  },
  {
    number: 55,
    route: 'extraction-tasks',
    path: '/extraction/tasks',
    heading: '抽取任务',
    seed: 'none',
    roles: allRoles,
    api: '/extraction/tasks/page',
  },
  {
    number: 56,
    route: 'ai-assist',
    path: '/extraction/ai-assist',
    heading: 'AI 抽取',
    seed: 'none',
    roles: allRoles,
  },
  {
    number: 57,
    route: 'graph-browse',
    path: '/graph',
    heading: '图谱浏览',
    seed: 'graph',
    roles: allRoles,
  },
  {
    number: 58,
    route: 'graph-entities',
    path: '/graph/entities',
    heading: '实体实例',
    seed: 'graph',
    roles: allRoles,
  },
  {
    number: 59,
    route: 'graph-entity-detail',
    path: '/graph/entities/:id',
    heading: ':instance-name',
    seed: 'graph',
    roles: allRoles,
  },
  {
    number: 60,
    route: 'graph-evidence',
    path: '/graph/evidence',
    heading: '证据追溯',
    seed: 'graph',
    roles: allRoles,
  },
  {
    number: 61,
    route: 'graph-reports',
    path: '/graph/reports',
    heading: '校验与质量',
    seed: 'none',
    roles: allRoles,
    api: '/extraction/graph/revisions',
  },
  {
    number: 62,
    route: 'governance-rules',
    path: '/governance/rules',
    heading: '规则库',
    seed: 'none',
    roles: allRoles,
    api: '/governance/rules',
  },
  {
    number: 63,
    route: 'governance-clauses',
    path: '/governance/clauses',
    heading: '标准条款',
    seed: 'none',
    roles: allRoles,
    api: '/governance/clauses',
  },
  {
    number: 64,
    route: 'enum-dictionaries',
    path: '/governance/enum-dictionaries',
    heading: '枚举词典',
    seed: 'none',
    roles: allRoles,
    api: '/governance/enum-dictionaries',
  },
  {
    number: 65,
    route: 'assembly-templates',
    path: '/governance/templates',
    heading: '装配模板',
    seed: 'none',
    roles: allRoles,
    api: '/governance/templates',
  },
  {
    number: 66,
    route: 'ontology-export',
    path: '/governance/export',
    heading: '版本与交换',
    seed: 'none',
    roles: allRoles,
  },
  {
    number: 67,
    route: 'account-profile',
    path: '/account/profile',
    heading: '个人中心',
    seed: 'none',
    roles: allRoles,
    api: '/auth/me',
  },
  {
    number: 68,
    route: 'account-security',
    path: '/account/security',
    heading: '账号安全',
    seed: 'none',
    roles: allRoles,
  },
  {
    number: 69,
    route: 'account-preferences',
    path: '/account/preferences',
    heading: '界面偏好',
    seed: 'none',
    roles: allRoles,
  },
  {
    number: 70,
    route: 'system-users',
    path: '/system/users',
    heading: '用户管理',
    seed: 'none',
    roles: admin,
    api: '/users',
  },
  {
    number: 71,
    route: 'system-roles',
    path: '/system/roles',
    heading: '角色与能力',
    seed: 'none',
    roles: admin,
    api: '/roles',
  },
  {
    number: 72,
    route: 'system-audit-logs',
    path: '/system/audit-logs',
    heading: '操作与资产审计',
    seed: 'none',
    roles: admin,
  },
  {
    number: 73,
    route: 'system-ai-models',
    path: '/system/ai-models',
    heading: 'AI 模型配置',
    seed: 'none',
    roles: admin,
    api: '/ai/model-configs',
  },
  {
    number: 74,
    route: 'forbidden',
    path: '/forbidden',
    heading: '无权访问',
    seed: 'none',
    roles: allRoles,
  },
  {
    number: 75,
    route: 'not-found',
    path: '/entry-coverage-unknown-route',
    heading: '页面不存在',
    seed: 'none',
    roles: allRoles,
  },
]

export function localId(entry: EntryCase): string {
  return `FE-AC-20261205-${String(entry.number).padStart(4, '0')}`
}

export function entryTitle(entry: EntryCase, role: EntryRole): string {
  return `test_fe_ac_20261205_${String(entry.number).padStart(4, '0')}_${role.toLowerCase()}_${entry.route.replaceAll('-', '_')}_deep_link_reload_return`
}

type User = { id: string; username: string; role: Role }
type Base = { id: number; name: string; revision: number; index_revision: number }
type Source = { id: number; name: string }
type Mapping = { id: number; name: string; current_revision: number }
type Instance = { iri: string; attrs: { name: string } }
export type EntrySeed = {
  knowledge?: Base
  entity?: Resource
  relation?: Resource
  ontology?: Resource
  source?: Source
  mapping?: Mapping
  graphId?: number
  runId?: number
  instance?: Instance
  sourcePath?: string
}
export type EntryTarget = { path: string; heading: string; api?: ApiTarget }

async function post<T>(api: APIRequestContext, path: string, data?: unknown): Promise<T> {
  return responseData<T>(await api.post('/api/v1' + path, { data }))
}

/** Each case owns its user and all required business objects; only bootstrap auth is shared. */
export async function prepareIdentity(
  api: APIRequestContext,
  page: Page,
  role: Role,
): Promise<User> {
  const account = uniqueName(`entry_${role.toLowerCase()}_`)
  const credentials = { account, password: 'Entry-Acceptance-2026!' }
  const created = await post<User>(api, '/users', {
    username: account,
    email: `${account}@example.org`,
    password: credentials.password,
    role,
  })
  expect(created).toMatchObject({ username: account, role })
  const identity = waitForApi(page, { path: '/auth/me' })
  await loginThroughUI(page, credentials)
  const actual = await responseData<User>(await identity)
  expect(actual).toMatchObject({ id: created.id, username: account, role })
  return { id: actual.id, username: actual.username, role: actual.role }
}

/** No seed at module import or --list time. No mock response or shared current graph is used. */
export async function prepareEntry(api: APIRequestContext, entry: EntryCase): Promise<EntrySeed> {
  const result: EntrySeed = {}
  if (entry.seed === 'none') return result
  const tag = uniqueName('Entry')
  if (entry.seed === 'knowledge') {
    result.knowledge = await post<Base>(api, '/knowledge-bases', {
      name: tag,
      description: `Isolated ${localId(entry)} entry precondition`,
    })
    return result
  }
  if (entry.seed !== 'source') {
    const prefix = uniqueName('entry')
    const namespace = await post<{ id: number }>(api, '/namespaces', {
      prefix,
      iri: `https://example.org/${prefix}/`,
      protected: false,
      label_i18n: { 'zh-CN': tag, 'en-US': tag },
    })
    const entity = await post<Resource>(api, '/entity-types', {
      namespace_id: namespace.id,
      name: tag,
      label_i18n: { 'zh-CN': `入口实体 ${tag}`, 'en-US': tag },
      data_props: [
        {
          name: 'name',
          datatype: 'string',
          nullable: false,
          label_i18n: { 'zh-CN': '名称', 'en-US': 'Name' },
        },
      ],
    })
    await post(api, `/entity-types/${entity.id}/publish`)
    result.entity = await getData<Resource>(api, `/entity-types/${entity.id}`)
    expect(result.entity.status).toBe('PUBLISHED')
    if (entry.seed === 'entity') return result
    if (entry.seed === 'relation') {
      const relation = await post<Resource>(api, '/relations', {
        name: uniqueName('EntryRelation'),
        namespace_id: namespace.id,
        label_i18n: { 'zh-CN': `入口关系 ${tag}`, 'en-US': `Relation ${tag}` },
        domain_spec: { type_id: entity.id },
        range_spec: { type_id: entity.id },
      })
      await post(api, `/relations/${relation.id}/publish`)
      result.relation = await getData<Resource>(api, `/relations/${relation.id}`)
      expect(result.relation.status).toBe('PUBLISHED')
      return result
    }
    const ontology = await post<Resource>(api, '/ontologies', {
      name: uniqueName('EntryOntology'),
      iri: `https://example.org/${uniqueName('entry-ontology')}/`,
      label_i18n: { 'zh-CN': `入口本体 ${tag}`, 'en-US': `Ontology ${tag}` },
      ref_resource_ids: [entity.id],
    })
    await post(api, `/ontologies/${ontology.id}/publish`)
    result.ontology = await getData<Resource>(api, `/ontologies/${ontology.id}`)
    expect(result.ontology.status).toBe('PUBLISHED')
    if (entry.seed === 'ontology') return result
  }
  // Reuse the repository's read-only sample, copying it into this isolated run.
  // The existing identity fixture already verifies baseURL and temporary metadata DB.
  const directory = realpathSync(process.env.KG_E2E_TEMP_DIR!)
  expect(directory.startsWith(realpathSync(tmpdir()) + sep)).toBe(true)
  expect(basename(directory)).toMatch(/^knowledge-e2e-/)
  result.sourcePath = join(directory, uniqueName('entry-source-') + '.sqlite')
  copyFileSync(resolve('samples/enterprise_demo.sqlite'), result.sourcePath)
  result.source = await post<Source>(api, '/datasources', {
    name: uniqueName('EntrySource'),
    kind: 'sqlite',
    params: { database: result.sourcePath },
  })
  await post(api, `/datasources/${result.source.id}/metadata/capture`)
  if (entry.seed === 'source') return result
  result.mapping = await post<Mapping>(api, '/mappings', {
    name: uniqueName('EntryMapping'),
    ontology_id: result.ontology!.id,
    draft: {
      entity_maps: [
        {
          entity_type: result.entity!.name,
          table: 'enterprise',
          schema: 'main',
          key_fields: ['id'],
          field_maps: [{ target_attr: 'name', source_field: 'name', null_policy: 'REQUIRED' }],
        },
      ],
      rel_maps: [],
    },
  })
  const published = await post<{ id: number }>(api, `/mappings/${result.mapping.id}/publish`, {
    if_match: result.mapping.current_revision,
  })
  if (entry.seed === 'mapping') return result
  const extracted = await post<{
    run: { id: number; status: string }
    graph_revision: { id: number }
  }>(api, '/extraction/runs', {
    mapping_revision_id: published.id,
    datasource_id: result.source.id,
    namespace: result.ontology!.iri,
  })
  expect(extracted.run.status, 'A failed real seed remains a failure, never a skipped entry').toBe(
    'SUCCESS',
  )
  result.runId = extracted.run.id
  result.graphId = extracted.graph_revision.id
  const instances = await getData<Instance[]>(
    api,
    `/extraction/graph/${result.graphId}/entities?page=1&page_size=20`,
  )
  expect(instances.length, 'The entry requires a real extracted object').toBeGreaterThan(0)
  result.instance = instances[0]
  expect(result.instance.iri).toContain(result.ontology!.iri)
  expect(typeof result.instance.attrs.name).toBe('string')
  expect(result.instance.attrs.name.length).toBeGreaterThan(0)
  return result
}

export function entryTarget(entry: EntryCase, seed: EntrySeed): EntryTarget {
  const target: EntryTarget = {
    path: entry.path,
    heading: entry.heading,
    api: entry.api ? { path: entry.api } : undefined,
  }
  if (seed.knowledge) {
    target.path = entry.path.replace(':id', String(seed.knowledge.id))
    target.heading = entry.number === 40 ? seed.knowledge.name : entry.heading
    target.api = { path: `/knowledge-bases/${seed.knowledge.id}` }
  }
  if (entry.number === 45 || entry.number === 47) {
    const object = entry.number === 45 ? seed.entity! : seed.relation!
    target.path = entry.path.replace(':id', String(object.id))
    target.heading = object.label_i18n['zh-CN']!
    target.api = { path: `/${entry.number === 45 ? 'entity-types' : 'relations'}/${object.id}` }
  }
  if (entry.number === 49) {
    target.path += `?ontology=${seed.ontology!.id}`
    target.heading = seed.ontology!.label_i18n['zh-CN']!
    target.api = { path: `/ontologies/${seed.ontology!.id}` }
  }
  if (entry.number === 51 || entry.number === 52) {
    target.path += `?datasourceId=${seed.source!.id}`
    if (entry.number === 52) target.path += '&schema=main&table=enterprise'
    target.api = { path: `/datasources/${seed.source!.id}/metadata/latest` }
  }
  if (entry.number === 53) {
    target.path += `?mapping=${seed.mapping!.id}`
    target.heading = seed.mapping!.name
    target.api = { path: `/mappings/${seed.mapping!.id}` }
  }
  if (entry.seed === 'graph') {
    target.path =
      entry.path.replace(':id', encodeURIComponent(seed.instance!.iri)) + `?graph=${seed.graphId}`
    const query = { graph_revision_id: String(seed.graphId) }
    if (entry.number === 57) {
      target.path += `&center=${encodeURIComponent(seed.instance!.iri)}`
      target.api = {
        path: '/extraction/graph-view',
        query: { ...query, center: seed.instance!.iri },
      }
    }
    if (entry.number === 58) {
      target.path += `&q=${encodeURIComponent(seed.instance!.iri)}`
      target.api = { path: '/extraction/entities', query: { ...query, q: seed.instance!.iri } }
    }
    if (entry.number === 59) {
      target.heading = seed.instance!.attrs.name
      target.api = {
        path: '/extraction/entity-detail',
        query: { ...query, iri: seed.instance!.iri },
      }
    }
    if (entry.number === 60) {
      target.path += `&mode=entity&iri=${encodeURIComponent(seed.instance!.iri)}`
      target.api = {
        path: '/extraction/evidence/trace/entity',
        query: { ...query, iri: seed.instance!.iri },
      }
    }
  }
  return target
}

export async function assertEntryUrl(page: Page, target: EntryTarget): Promise<void> {
  const expected = new URL(target.path, 'http://entry.invalid')
  await expect.poll(() => new URL(page.url()).pathname).toBe(expected.pathname)
  for (const [key, value] of expected.searchParams) {
    await expect
      .poll(() => new URL(page.url()).searchParams.get(key), {
        message: `Deep-link ${key} survives`,
      })
      .toBe(value)
  }
}

/** Compare route identity and accepted context, allowing extra defaults and query reordering. */
async function assertLocationContext(page: Page, acceptedUrl: string): Promise<void> {
  await assertEntryUrl(page, { path: acceptedUrl, heading: '' })
}

export async function assertEntryContent(
  page: Page,
  entry: EntryCase,
  seed: EntrySeed,
  target: EntryTarget,
  evidence: BrowserEvidence,
  actor?: User,
): Promise<void> {
  await assertEntryUrl(page, target)
  await expect(
    page.getByRole('heading', { level: 1, name: target.heading, exact: true }),
  ).toBeVisible()
  await settleApi(page, evidence)
  await expect(page).toHaveTitle(/知识中台$/)
  const alerts = page.locator('.ui-alert[role="alert"]:visible')
  if (entry.number === 37) {
    // This deep link intentionally has no reset token: the frozen page must explain it.
    await expect(alerts).toHaveCount(1)
    await expect(alerts).toHaveText('链接缺少重置凭据，请使用收到的完整重置链接进入。')
    await expect(page.getByRole('button', { name: '确认重置', exact: true })).toBeDisabled()
  } else {
    await expect(alerts).toHaveCount(0)
  }
  if (!actor) {
    // Read-only verification of the genuinely empty browser identity, never injected auth.
    expect(await page.evaluate(() => localStorage.getItem('kg-access-token'))).toBeNull()
  }
  if (entry.number === 35) {
    await expect(page.getByRole('button', { name: '重试', exact: true })).toBeVisible()
    await expect(
      page.getByRole('button', { name: '清理会话并重新登录', exact: true }),
    ).toBeVisible()
  }
  if (entry.number === 40 || entry.number === 41) {
    await expect(page.locator('.page-header .identity')).toContainText(`${seed.knowledge!.id} · r`)
    if (entry.number === 41)
      await expect(page.locator('.page-header')).toContainText(seed.knowledge!.name)
  }
  if (entry.number === 45 || entry.number === 47) {
    const object = entry.number === 45 ? seed.entity! : seed.relation!
    await expect(page.getByText(object.iri, { exact: true }).first()).toBeVisible()
  }
  if (entry.number === 49) {
    await expect(page.locator('.studio-identity h1')).toHaveAttribute('title', seed.ontology!.iri)
    await expect(
      page.locator('.designer .node').getByText(seed.entity!.label_i18n['zh-CN']!, { exact: true }),
    ).toBeVisible()
  }
  if (entry.number === 51 || entry.number === 52) {
    const selector = entry.number === 51 ? '#catalog-datasource' : '#preview-datasource'
    await expect(page.locator(selector)).toHaveValue(seed.source!.name)
    if (entry.number === 52) {
      await expect(page.locator('#preview-schema')).toHaveValue('main')
      await expect(page.locator('#preview-table')).toHaveValue('enterprise')
    }
  }
  if (entry.number === 53)
    await expect(page.locator('.page-header .identity')).toHaveText(String(seed.mapping!.id))
  if (entry.number === 57) {
    const instance = page.locator('svg .node[data-iri]')
    // Attribute matching avoids treating a translated label or a type node as the seeded instance.
    await expect
      .poll(() =>
        instance.evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-iri'))),
      )
      .toContain(seed.instance!.iri)
  }
  if (entry.number === 58) {
    await expect(
      page.locator('.entity-cell').getByText(seed.instance!.iri, { exact: true }),
    ).toBeVisible()
  }
  if (entry.number === 59)
    await expect(page.locator('.page-header .identity')).toHaveText(seed.instance!.iri)
  if (entry.number === 60) {
    await expect(page.locator('.evidence-ledger')).toBeVisible()
    await expect(page.locator('.evidence-ledger')).toContainText(seed.source!.name)
  }
  if (entry.number === 74) {
    await expect(page.locator('.error-code strong')).toHaveText('403')
    await expect(page.locator('.error-identity')).toContainText(actor!.username)
    await expect(page.locator('.error-identity')).toContainText(
      { ADMIN: '管理员', EDITOR: '编辑者', VIEWER: '只读' }[actor!.role],
    )
  }
  if (entry.number === 75) {
    await expect(page.locator('.error-code strong')).toHaveText('404')
    await expect(page.locator('.error-identity dd')).toHaveText(target.path)
  }
}

export async function readEntryDuringNavigation(
  page: Page,
  target: EntryTarget,
  navigate: () => Promise<unknown>,
): Promise<void> {
  if (!target.api) {
    await navigate()
    return
  }
  const pending = waitForApi(page, target.api).then((response) => responseData<unknown>(response))
  // Both promises are observed on failure; there is no orphaned response timeout.
  await Promise.all([pending, navigate()])
}

/** S3/S4/S5 use real browser navigation. Returning does not rely on a fresh API request (BFCache). */
export async function exerciseEntry(
  page: Page,
  entry: EntryCase,
  role: EntryRole,
  seed: EntrySeed,
  evidence: BrowserEvidence,
  info: TestInfo,
  actor?: User,
): Promise<void> {
  const target = entryTarget(entry, seed)
  // The fixed dashboard contract personalizes the page heading with this owned
  // account's username; the route/document title remains 工作台.
  if (entry.number === 38 && actor) target.heading = `欢迎回来，${actor.username}`
  const anchor =
    role === 'ANONYMOUS'
      ? {
          path: entry.number === 33 ? '/forgot-password' : '/login',
          heading: entry.number === 33 ? '找回密码' : '登录',
        }
      : {
          path: entry.number === 69 ? '/account/profile' : '/account/preferences',
          heading: entry.number === 69 ? '个人中心' : '界面偏好',
        }
  const origin = `${anchor.path}?entry_origin=${localId(entry)}-${role}`
  await page.goto(origin)
  await expect(
    page.getByRole('heading', { level: 1, name: anchor.heading, exact: true }),
  ).toBeVisible()
  await settleApi(page, evidence)
  const anchorUrl = page.url()
  const snapshots: Array<{ phase: string; url: string; heading: string }> = []
  const record = (phase: string, heading = target.heading) =>
    snapshots.push({ phase, url: page.url(), heading })
  await info.attach('scope', {
    body: 'PAGE_SMOKE_ONLY: E2 is a coverage-scope declaration; no CRUD, publication or other business operation is claimed.',
    contentType: 'text/plain',
  })
  await test.step('S3: open the exact deep link in the browser', async () => {
    await readEntryDuringNavigation(page, target, () => page.goto(target.path))
    await assertEntryUrl(page, target)
  })
  await test.step('S4/E1: verify the loaded page, identity and owned object', async () => {
    await assertEntryContent(page, entry, seed, target, evidence, actor)
    record('deep-link')
  })
  const acceptedUrl = page.url()
  await test.step('S5: reload and verify the same route, role and object', async () => {
    const me = actor
      ? waitForApi(page, { path: '/auth/me' }).then((response) => responseData<User>(response))
      : undefined
    await Promise.all([readEntryDuringNavigation(page, target, () => page.reload()), me])
    if (me) expect(await me).toMatchObject(actor!)
    await assertLocationContext(page, acceptedUrl)
    await assertEntryContent(page, entry, seed, target, evidence, actor)
    record('reload')
  })
  await test.step('S5: browser back to origin, then forward to the same entry', async () => {
    await page.goBack()
    await assertLocationContext(page, anchorUrl)
    await expect(
      page.getByRole('heading', { level: 1, name: anchor.heading, exact: true }),
    ).toBeVisible()
    await settleApi(page, evidence)
    record('back-to-origin', anchor.heading)
    await page.goForward()
    await assertLocationContext(page, acceptedUrl)
    await assertEntryContent(page, entry, seed, target, evidence, actor)
    record('forward-return')
  })
  const screenshot = info.outputPath(`${localId(entry)}-${role}-returned.png`)
  await page.screenshot({ path: screenshot, fullPage: true })
  await info.attach('returned-entry', { path: screenshot, contentType: 'image/png' })
  await attachJson(info, 'entry-coverage-witness', {
    local_id: localId(entry),
    role,
    route: entry.route,
    scope: 'PAGE_SMOKE_ONLY',
    required_steps: [3, 4, 5],
    behavioral_expected: [1],
    scope_declarations: [2],
    actor,
    seed,
    anchorUrl,
    acceptedUrl,
    snapshots,
    evidence_mode: 'REAL_SERVICE_NO_MOCKS',
  })
}
