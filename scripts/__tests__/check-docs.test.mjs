import assert from 'node:assert/strict'
import test from 'node:test'
import { execFileSync, spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

import { changeImpact, linkErrors, routePaths, validateRegistry } from '../check-docs.mjs'

function fixture(extra = {}) {
  const content = {
    'web/src/router/index.ts': "authRoute('login', 'login', x); { path: 'objects/:id' }",
    'web/src/views/objects.vue': '<template />',
    'server/app/api/v1/objects.py': '@router.get(\"/objects\")',
    'docs/user-guide/objects.md': '# 对象\n\n## 如何使用\n',
    ...extra,
  }
  const snapshot = {
    files: Object.keys(content),
    exists: (path) => Object.hasOwn(content, path),
    read: (path) => content[path],
  }
  const feature = {
    id: 'OBJ-001',
    title: '对象',
    routes: ['/', '/login', '/objects/:id'],
    sources: ['web/src/views/objects.vue'],
    tests: [],
    docs: ['docs/user-guide/objects.md'],
    apiModules: ['server/app/api/v1/objects.py'],
  }
  return {
    snapshot,
    registry: { reviewedAt: '2026-11-26', baseline: 'working-tree', features: [feature] },
  }
}

function gitFixture(t) {
  const repo = mkdtempSync(join(tmpdir(), 'knowledge-docs-index-'))
  t.after(() => rmSync(repo, { recursive: true, force: true }))
  const put = (path, content) => {
    mkdirSync(dirname(join(repo, path)), { recursive: true })
    writeFileSync(join(repo, path), content)
  }
  const git = (...args) => execFileSync('git', args, { cwd: repo, stdio: 'pipe' })
  git('init', '-q')
  put('scripts/check-docs.mjs', '')
  copyFileSync(new URL('../check-docs.mjs', import.meta.url), join(repo, 'scripts/check-docs.mjs'))
  const run = (...args) =>
    spawnSync(process.execPath, ['scripts/check-docs.mjs', ...args], {
      cwd: repo,
      encoding: 'utf8',
    })
  return { put, git, run }
}

test('新增页面与API模块必须有功能登记', () => {
  const { registry, snapshot } = fixture({ 'server/app/api/v1/new.py': '@router.post("/new")' })
  snapshot.read = ((read) => (path) =>
    path.endsWith('index.ts') ? `${read(path)}; { path: 'new' }` : read(path))(snapshot.read)
  assert.deepEqual(validateRegistry(registry, snapshot), [
    '未登记页面/重定向: /new',
    '未登记API模块: server/app/api/v1/new.py',
  ])
})

test('删除实现或重复编号会拒绝过时台账', () => {
  const { registry, snapshot } = fixture()
  registry.features.push({ ...registry.features[0], sources: ['removed.vue'] })
  const errors = validateRegistry(registry, snapshot)
  assert(errors.some((value) => value.includes('编号无效或重复')))
  assert(errors.some((value) => value.includes('removed.vue')))
})

test('相对链接和中文锚点可核验，缺失文件及锚点被报告', () => {
  const { snapshot } = fixture()
  assert.deepEqual(
    linkErrors('docs/README.md', '[使用](user-guide/objects.md#如何使用)', snapshot),
    [],
  )
  assert.equal(
    linkErrors(
      'docs/README.md',
      '[缺失](user-guide/no.md) [错锚点](user-guide/objects.md#缺失)',
      snapshot,
    ).length,
    2,
  )
})

test('无关Markdown不算受影响功能文档，未映射代码仍需人工核对', () => {
  const { registry } = fixture()
  const result = changeImpact(registry.features, [
    'web/src/views/objects.vue',
    'README.md',
    'server/app/new.py',
  ])
  assert.deepEqual(result.affected[0].touchedDocs, [])
  assert.deepEqual(result.unmapped, ['server/app/new.py'])
})

test('公共认证、动态详情和重定向都计入路由，不重复计算根路径', () => {
  assert.deepEqual(
    [
      ...routePaths(
        "authRoute(\n 'reset-password', x); {path: '/', children:[{path: ''},{path:'objects/:id'},{path:'old',redirect:'/'}]}",
      ),
    ],
    ['/', '/objects/:id', '/old', '/reset-password'],
  )
})

test('支持引用式链接与标题，代码示例不参与链接检查', () => {
  const { snapshot } = fixture()
  const valid =
    '[使用](<user-guide/objects.md> "Title")\n`[示例](missing.md)`\n~~~md\n[示例](missing.md)\n~~~'
  assert.deepEqual(linkErrors('docs/README.md', valid, snapshot), [])
  assert.equal(linkErrors('docs/README.md', '[缺失][ref]\n\n[ref]: missing.md', snapshot).length, 1)
  assert.equal(linkErrors('docs/README.md', '[缺失][ref]', snapshot).length, 1)
})

test('任意命名APIRouter的api_route及HTTP方法都必须登记', () => {
  for (const method of ['api_route', 'head', 'options', 'get', 'websocket']) {
    const { registry, snapshot } = fixture({
      'server/app/api/v1/new.py': `endpoints = APIRouter()\n@endpoints.${method}("/new")`,
    })
    assert(validateRegistry(registry, snapshot).some((value) => value.includes('未登记API模块')))
  }
})

test('无registry仍检查所有维护文档的链接，并明确报告覆盖未运行', (t) => {
  const { put, run } = gitFixture(t)
  put('docs/target.md', '# 目标\n\n## 使用\n')
  put('web/src/views/new.vue', '<template />')
  put('package.json', '{"private":true}')
  const docs = [
    ['docs/adr/history.md', '../target.md'],
    ['docs/new-area/guide.md', '../target.md'],
    ['README.md', 'docs/target.md'],
    ['SECURITY.md', 'docs/target.md'],
    ['.agents/conventions/custom.md', '../../docs/target.md'],
    ['.agents/skills/custom/SKILL.md', '../../../docs/target.md'],
    ['web/src/components/ui/THIRD_PARTY_LICENSES.md', '../../../../docs/target.md'],
  ]
  for (const [path, target] of docs) put(path, `[目标](${target}#使用)`)
  for (const args of [[], ['--impact']]) {
    const valid = run(...args)
    assert.equal(valid.status, 0, valid.stderr)
    assert.match(valid.stdout, /NOT_RUN：功能登记\/路由API覆盖未验证/)
    assert.match(valid.stdout, /文档链接检查通过：8 份维护文档/)
    assert.doesNotMatch(valid.stdout, /功能登记\/路由API覆盖检查通过/)
    if (args.includes('--impact')) {
      assert.match(valid.stdout, /REVIEW_REQUIRED 未映射共享\/新增实现: .*web\/src\/views\/new.vue/)
      assert.match(valid.stdout, /REVIEW_REQUIRED 启动\/部署\/契约影响: package.json/)
    }
  }
  for (const [path, target] of docs) {
    put(path, '[坏链接](missing.md)')
    const invalid = run()
    assert.equal(invalid.status, 1, path)
    assert.match(invalid.stdout, /NOT_RUN：功能登记\/路由API覆盖未验证/)
    assert(invalid.stderr.includes(`${path}:`), invalid.stderr)
    assert.doesNotMatch(invalid.stdout, /检查通过/)
    put(path, `[目标](${target}#使用)`)
  }
})

test('无registry的暂存检查只使用索引，工作区文件、修复及登记均不能遮盖缺口', (t) => {
  const { put, git, run } = gitFixture(t)
  put('docs/adr/current.md', '[目标](target.md#索引标题)')
  put('docs/adr/target.md', '# 索引标题')
  git('add', 'scripts', 'docs/adr/current.md')
  assert.equal(run().status, 0)
  put('docs/product/features.json', '{损坏的未暂存登记')
  const missing = run('--staged')
  assert.equal(missing.status, 1)
  assert.match(missing.stdout, /NOT_RUN：功能登记\/路由API覆盖未验证（暂存区/)
  assert.match(missing.stderr, /目标不存在.*target.md/)
  assert.doesNotMatch(missing.stderr, /features.json/)
  git('add', 'docs/adr/target.md')
  put('docs/adr/target.md', '# 工作区不同标题\n[未暂存坏链接](missing.md)')
  assert.equal(run('--staged').status, 0, '锚点与目标内容也必须取自索引')
  put('docs/adr/current.md', '[坏链接](missing.md)')
  git('add', 'docs/adr/current.md')
  put('docs/adr/current.md', '# 未暂存的修复')
  const unfixed = run('--staged')
  assert.equal(unfixed.status, 1)
  assert.match(unfixed.stderr, /current.md:.*missing.md/)
  put('docs/adr/current.md', '[目标](target.md)')
  git('add', 'docs/adr/current.md')
  put('docs/adr/target.md', '# 索引标题')
  git('rm', '--cached', 'docs/adr/target.md')
  const deleted = run('--staged')
  assert.equal(deleted.status, 1, '工作区保留的文件不能遮盖索引删除')
  assert.match(deleted.stderr, /目标不存在.*target.md/)
})

test('存在registry时继续严格校验，损坏、无效及未登记路由API仍失败', (t) => {
  const { put, run } = gitFixture(t)
  const { registry, snapshot } = fixture()
  for (const path of snapshot.files) put(path, snapshot.read(path))
  put('docs/product/features.json', JSON.stringify(registry))
  const valid = run('--impact')
  assert.equal(valid.status, 0, valid.stderr)
  assert.match(valid.stdout, /功能登记\/路由API覆盖检查通过/)
  assert.doesNotMatch(valid.stdout, /NOT_RUN/)
  for (const content of ['{broken', 'null', JSON.stringify({ features: [] })]) {
    put('docs/product/features.json', content)
    const invalid = run('--impact')
    assert.equal(invalid.status, 1, content)
    assert.match(invalid.stderr, /ERROR/)
    assert.doesNotMatch(invalid.stdout, /NOT_RUN|检查通过/)
  }
  registry.features.push({ ...registry.features[0], sources: ['removed.vue'] })
  put('docs/product/features.json', JSON.stringify(registry))
  put('web/src/router/index.ts', `${snapshot.read('web/src/router/index.ts')}; { path: 'new' }`)
  put('server/app/api/v1/new.py', '@router.post("/new")')
  put('docs/user-guide/objects.md', '[坏链接](missing.md)')
  const invalid = run('--impact')
  assert.equal(invalid.status, 1)
  for (const pattern of [
    /编号无效或重复/,
    /removed.vue/,
    /未登记页面/,
    /未登记API模块/,
    /missing.md/,
  ])
    assert.match(invalid.stderr, pattern)
  assert.doesNotMatch(invalid.stdout, /NOT_RUN|检查通过/)
})

test('真实Git索引与工作区分离：新文件与未暂存修复不会掩盖提交缺口', (t) => {
  const { put, git, run } = gitFixture(t)
  put('web/src/router/index.ts', "{path:'/'}")
  put('web/src/views/new.vue', '<template />')
  put('docs/user-guide/new.md', '# 功能\n')
  put(
    'docs/product/features.json',
    JSON.stringify({
      reviewedAt: '2026-11-26',
      baseline: 'fixture',
      features: [
        {
          id: 'NEW-001',
          title: '新功能',
          routes: ['/'],
          sources: ['web/src/views/new.vue'],
          tests: [],
          docs: ['docs/user-guide/new.md'],
          apiModules: [],
        },
      ],
    }),
  )
  assert.equal(run().status, 0, '工作区必须接受存在的未跟踪实现')
  const workingImpact = run('--impact')
  assert.equal(workingImpact.status, 0, workingImpact.stderr)
  assert.match(workingImpact.stdout, /相关文档已变更/)
  git('add', 'scripts', 'web/src/router', 'docs')
  const missing = run('--staged')
  assert.equal(missing.status, 1)
  assert.match(missing.stderr, /new.vue/)
  git('add', 'web/src/views')
  assert.equal(run('--staged').status, 0)
  put('docs/user-guide/new.md', '[坏链接](missing.md)')
  git('add', 'docs/user-guide/new.md')
  put('docs/user-guide/new.md', '# 未暂存的修复')
  assert.equal(run().status, 0)
  assert.equal(run('--staged').status, 1, '暂存模式必须仍看到坏链接')
})
