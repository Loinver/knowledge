import type { Component } from 'vue'
import { createRouter, createWebHashHistory, type RouteRecordRaw } from 'vue-router'

import { demo, requestLeave } from './state'

type LazyPage = () => Promise<{ default: Component }>
const assets = () => import('./pages/assets/AssetsPage.vue')
const assetDetail = () => import('./pages/assets/AssetDetailPage.vue')
const governance = () => import('./pages/assets/GovernancePage.vue')
const knowledge = () => import('./pages/workspaces/KnowledgePage.vue')
const system = () => import('./pages/workspaces/SystemPage.vue')
const account = () => import('./pages/workspaces/AccountPage.vue')
const auth = () => import('./pages/workspaces/AuthPage.vue')
const record = (path: string, name: string, component: LazyPage, meta = {}): RouteRecordRaw => ({
  path,
  name,
  component,
  meta: { prototype: true, ...meta },
})

export const prototypeRoutes: RouteRecordRaw[] = [
  record('/', 'dashboard', () => import('./pages/DashboardPage.vue')),
  record('/ontology/namespaces', 'namespaces', assets),
  record('/ontology/entity-types', 'entity-types', assets),
  record('/ontology/entity-types/:id', 'entity-detail', assetDetail),
  record('/ontology/relation-types', 'relation-types', assets),
  record('/ontology/relation-types/:id', 'relation-detail', assetDetail),
  record('/ontology/domains', 'domains', assets),
  record('/governance/enum-dictionaries', 'enum-dictionaries', assets),
  record('/governance/templates', 'assembly-templates', assets),
  record('/ontology/ontologies', 'ontologies', assets),
  record('/ontology/designer', 'designer', () => import('./pages/visual/DesignerPage.vue')),
  record('/graph/reports', 'graph-reports', () => import('./pages/visual/ValidationPage.vue')),
  record('/datasources', 'datasources', () => import('./pages/integration/SourcesPage.vue')),
  record(
    '/datasources/catalog',
    'data-catalog',
    () => import('./pages/integration/CatalogPage.vue'),
  ),
  record(
    '/datasources/preview',
    'sample-preview',
    () => import('./pages/integration/CatalogPage.vue'),
  ),
  record('/extraction', 'mapping-wizard', () => import('./pages/integration/MappingPage.vue')),
  record(
    '/extraction/tasks',
    'extraction-tasks',
    () => import('./pages/integration/TasksPage.vue'),
  ),
  record('/extraction/runs', 'extraction-runs', () => import('./pages/integration/RunsPage.vue')),
  record(
    '/extraction/ai-assist',
    'ai-assist',
    () => import('./pages/integration/AiAssistPage.vue'),
  ),
  record('/graph', 'graph-browse', () => import('./pages/visual/GraphPage.vue')),
  record('/graph/entities', 'graph-entities', () => import('./pages/visual/EntitiesPage.vue')),
  record(
    '/graph/entities/:id',
    'graph-entity-detail',
    () => import('./pages/visual/EntityPage.vue'),
  ),
  record('/graph/evidence', 'graph-evidence', () => import('./pages/visual/EvidencePage.vue')),
  record('/governance/clauses', 'governance-clauses', governance),
  record('/governance/rules', 'governance-rules', governance),
  record('/governance/export', 'ontology-export', governance),
  record('/knowledge-bases', 'knowledge-bases', knowledge),
  record('/knowledge-bases/:id', 'knowledge-base-detail', knowledge),
  record('/knowledge-bases/:id/search', 'knowledge-base-search', knowledge),
  record('/system/users', 'system-users', system, { adminOnly: true }),
  record('/system/roles', 'system-roles', system, { adminOnly: true }),
  record('/system/audit-logs', 'system-audit-logs', system, { adminOnly: true }),
  record('/system/ai-models', 'system-ai-models', system, { adminOnly: true }),
  record('/account/profile', 'account-profile', account),
  record('/account/security', 'account-security', account),
  record('/login', 'login', auth, { public: true }),
  record('/register', 'register', auth, { public: true }),
  record('/forgot-password', 'forgot-password', auth, { public: true }),
  record('/reset-password', 'reset-password', auth, { public: true }),
  record('/forbidden', 'forbidden', () => import('./pages/ErrorPage.vue')),
  record('/:pathMatch(.*)*', 'not-found', () => import('./pages/ErrorPage.vue')),
]

export const routePaths = Object.fromEntries(
  prototypeRoutes.filter((r) => !r.path.includes(':')).map((r) => [String(r.name), r.path]),
)
export const router = createRouter({
  history: createWebHashHistory(),
  routes: prototypeRoutes,
  scrollBehavior: (_to, _from, saved) => saved ?? { top: 0 },
})
router.beforeEach(async (to, from) => {
  if (to.fullPath !== from.fullPath && !(await requestLeave())) return false
  if (to.meta.adminOnly && demo.role !== 'admin') return { name: 'forbidden' }
  return true
})
