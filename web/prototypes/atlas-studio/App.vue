<script setup lang="ts">
import {
  ArrowUpRight,
  Bell,
  BookOpen,
  Boxes,
  Braces,
  ChevronDown,
  ChevronRight,
  CircleCheck,
  Database,
  FlaskConical,
  GitBranch,
  Globe2,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Network,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings2,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
  UserRound,
  X,
} from '@lucide/vue'
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'

import { Button } from '@/components/ui/primitives/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/primitives/dropdown-menu'
import { Input } from '@/components/ui/primitives/input'
import { TooltipProvider } from '@/components/ui/primitives/tooltip'
import { menuLeaves, menuTrail, visibleMenu } from '@/layout/navigation/menuConfig'

import Modal from './components/Modal.vue'
import { currentResult } from './pages/integration/integrationState'
import { routePaths } from './routes'
import {
  activeDraft,
  demo,
  leavePrompt,
  notify,
  requestLeave,
  resolveLeave,
  type Scenario,
} from './state'

const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()
const mobileNav = ref(false)
const reviewOpen = ref(false)
const searchOpen = ref(false)
const search = ref('')
const notifications = ref(false)
const expanded = reactive(new Set(['group:semantic-assets']))
const nav = computed(() => visibleMenu(demo.role === 'admin'))
const parents: Record<string, string> = {
  'entity-detail': 'entity-types',
  'relation-detail': 'relation-types',
  'sample-preview': 'data-catalog',
  'ai-assist': 'mapping-wizard',
  'graph-entity-detail': 'graph-entities',
  'knowledge-base-detail': 'knowledge-bases',
  'knowledge-base-search': 'knowledge-bases',
}
const navKey = computed(() => parents[String(route.name)] ?? String(route.name))
const trail = computed(() => menuTrail(navKey.value))
const pageTitle = computed(() =>
  trail.value.at(-1) ? t(trail.value.at(-1)!.labelKey) : t(`p.route.${String(route.name)}`),
)
const icons: Record<string, unknown> = {
  dashboard: LayoutDashboard,
  ontology: Boxes,
  modeling: GitBranch,
  datasource: Database,
  extraction: Braces,
  graph: Network,
  governance: ShieldCheck,
  book: BookOpen,
  system: Settings2,
}
const searchResults = computed(() =>
  menuLeaves(nav.value).filter((item) =>
    t(item.labelKey).toLocaleLowerCase().includes(search.value.toLocaleLowerCase()),
  ),
)
const scenarios: Scenario[] = [
  'data',
  'empty',
  'no-results',
  'loading',
  'partial',
  'error',
  'forbidden',
  'long',
  'many',
]
const reviewPages = [
  'login',
  'register',
  'forgot-password',
  'reset-password',
  'account-profile',
  'account-security',
  'forbidden',
  'not-found',
]
const selectedScenario = ref<Scenario>('data')
const selectedRole = ref<'admin' | 'viewer'>('admin')
const leaveBusy = ref(false)
async function decideLeave(action: 'save' | 'discard' | 'stay') {
  leaveBusy.value = true
  try {
    await resolveLeave(action)
  } catch {
    notify(t('p.common.saveFailed'), 'error')
  } finally {
    leaveBusy.value = false
  }
}
async function applyReview() {
  reviewOpen.value = false
  if (!(await requestLeave())) return
  demo.scenario = selectedScenario.value
  demo.role = selectedRole.value
  if (route.meta.adminOnly && demo.role !== 'admin') await router.push('/forbidden')
}
function openReview() {
  selectedScenario.value = demo.scenario
  selectedRole.value = demo.role
  reviewOpen.value = true
}
function go(name: string) {
  searchOpen.value = false
  notifications.value = false
  reviewOpen.value = false
  void router.push(name === 'not-found' ? '/missing-prototype-page' : routePaths[name] || '/')
}
function shortcut(event: KeyboardEvent) {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault()
    searchOpen.value = !searchOpen.value
  }
  if (event.key === 'Escape') mobileNav.value = false
}
function beforeUnload(event: BeforeUnloadEvent) {
  if (activeDraft.value?.dirty.value) {
    event.preventDefault()
    event.returnValue = ''
  }
}
onMounted(() => {
  window.addEventListener('keydown', shortcut)
  window.addEventListener('beforeunload', beforeUnload)
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', shortcut)
  window.removeEventListener('beforeunload', beforeUnload)
})
watch(
  () => demo.theme,
  (value) => {
    document.documentElement.dataset.theme = value
  },
  { immediate: true },
)
watch(locale, (value) => {
  document.documentElement.lang = value
})
watch(
  () => route.fullPath,
  async () => {
    mobileNav.value = false
    trail.value.forEach((item) => {
      if (item.children) expanded.add(item.key)
    })
    await nextTick()
    document.title = `${pageTitle.value} · ${t('p.brand.name')}`
  },
)
const content = ref<HTMLElement>()
const scrollPositions = new Map<string, number>()
router.beforeEach((_to, from) => {
  if (content.value) scrollPositions.set(from.fullPath, content.value.scrollTop)
})
watch(
  () => route.fullPath,
  async (path) => {
    await nextTick()
    content.value?.scrollTo({ top: scrollPositions.get(path) ?? 0 })
  },
  { flush: 'post' },
)
</script>

<template>
  <TooltipProvider :delay-duration="250">
    <a class="skip-link" href="#main-content" @click.prevent="content?.focus()">{{
      t('p.shell.skip')
    }}</a>
    <div class="studio" :class="{ collapsed: demo.collapsed, 'is-auth': route.meta.public }">
      <button
        v-if="mobileNav"
        class="nav-backdrop"
        :aria-label="t('p.common.close')"
        @click="mobileNav = false"
      />
      <aside
        v-if="!route.meta.public"
        class="sidebar"
        :class="{ 'mobile-open': mobileNav }"
        :aria-label="t('p.shell.navigation')"
      >
        <RouterLink to="/" class="brand"
          ><span class="brand-symbol"><Boxes :size="23" /></span
          ><span class="brand-text"
            ><strong>{{ t('p.brand.name') }}</strong
            ><small>{{ t('p.brand.subtitle') }}</small></span
          ></RouterLink
        >
        <div class="workspace-label">
          <span class="workspace-monogram">{{ t('p.brand.initial') }}</span
          ><span>{{ t('p.brand.workspace') }}</span
          ><span class="workspace-tag">{{ t('p.brand.sample') }}</span>
        </div>
        <nav class="navigation">
          <p class="nav-caption">{{ t('p.shell.workspace') }}</p>
          <template v-for="node in nav" :key="node.key">
            <RouterLink
              v-if="!node.children"
              :to="routePaths[node.key] || '/'"
              class="nav-item"
              :class="{ selected: navKey === node.key }"
              :title="t(node.labelKey)"
              :aria-label="t(node.labelKey)"
              ><component :is="icons[node.icon || ''] || Boxes" :size="18" /><span>{{
                t(node.labelKey)
              }}</span></RouterLink
            >
            <div v-else class="nav-group">
              <button
                class="nav-item"
                :class="{ 'group-active': trail.some((n) => n.key === node.key) }"
                :title="t(node.labelKey)"
                :aria-expanded="expanded.has(node.key)"
                :aria-label="t(node.labelKey)"
                @click="
                  demo.collapsed
                    ? go(node.defaultRoute || node.children[0]!.key)
                    : expanded.has(node.key)
                      ? expanded.delete(node.key)
                      : expanded.add(node.key)
                "
              >
                <component :is="icons[node.icon || ''] || Boxes" :size="18" /><span>{{
                  t(node.labelKey)
                }}</span
                ><ChevronDown
                  :size="14"
                  class="group-chevron"
                  :class="{ rotated: expanded.has(node.key) }"
                />
              </button>
              <div v-if="expanded.has(node.key) && !demo.collapsed" class="nav-children">
                <template v-for="child in node.children" :key="child.key">
                  <RouterLink
                    v-if="!child.children"
                    :to="routePaths[child.key] || '/'"
                    class="nav-child"
                    :class="{ selected: navKey === child.key }"
                    ><span class="nav-dot" />{{ t(child.labelKey) }}</RouterLink
                  >
                  <template v-else
                    ><p class="subgroup-label">{{ t(child.labelKey) }}</p>
                    <RouterLink
                      v-for="leaf in child.children"
                      :key="leaf.key"
                      :to="routePaths[leaf.key] || '/'"
                      class="nav-child"
                      :class="{ selected: navKey === leaf.key }"
                      ><span class="nav-dot" />{{ t(leaf.labelKey) }}</RouterLink
                    ></template
                  >
                </template>
              </div>
            </div>
          </template>
        </nav>
        <div class="sidebar-footer">
          <span class="connection-dot" /><span>{{ t('p.shell.localSession') }}</span
          ><span class="mono">{{ t('p.brand.version') }}</span>
        </div>
        <button
          class="collapse-button"
          :aria-label="t(demo.collapsed ? 'p.shell.expand' : 'p.shell.collapse')"
          :title="t(demo.collapsed ? 'p.shell.expand' : 'p.shell.collapse')"
          @click="demo.collapsed = !demo.collapsed"
        >
          <PanelLeftOpen v-if="demo.collapsed" :size="18" /><PanelLeftClose
            v-else
            :size="18"
          /><span>{{ t('p.shell.collapse') }}</span>
        </button>
      </aside>

      <div class="main-shell">
        <header class="topbar">
          <div class="breadcrumb">
            <Button
              v-if="!route.meta.public"
              class="mobile-menu-button"
              variant="ghost"
              size="icon"
              :aria-label="t('p.shell.navigation')"
              @click="mobileNav = !mobileNav"
              ><Menu /></Button
            ><span class="breadcrumb-home">{{ t('p.brand.name') }}</span
            ><ChevronRight :size="14" /><span class="breadcrumb-current">{{ pageTitle }}</span>
          </div>
          <div class="topbar-actions">
            <button
              class="global-search"
              :aria-label="t('p.shell.search')"
              @click="searchOpen = true"
            >
              <Search :size="16" /><span>{{ t('p.shell.search') }}</span
              ><kbd>{{ t('p.shell.shortcut') }}</kbd>
            </button>
            <Button
              variant="ghost"
              size="icon"
              :title="t('p.shell.language')"
              :aria-label="t('p.shell.language')"
              @click="locale = locale === 'zh-CN' ? 'en-US' : 'zh-CN'"
              ><Globe2
            /></Button>
            <Button
              variant="ghost"
              size="icon"
              :title="t('p.shell.theme')"
              :aria-label="t('p.shell.theme')"
              @click="demo.theme = demo.theme === 'light' ? 'dark' : 'light'"
              ><Moon v-if="demo.theme === 'light'" /><Sun v-else
            /></Button>
            <Button
              variant="ghost"
              size="icon"
              :title="t('p.shell.notifications')"
              :aria-label="t('p.shell.notifications')"
              @click="notifications = true"
              ><Bell
            /></Button>
            <span class="topbar-divider" />
            <DropdownMenu
              ><DropdownMenuTrigger as-child
                ><button class="avatar" :aria-label="t('p.shell.userMenu')">
                  {{ t('p.brand.userInitial') }}
                </button></DropdownMenuTrigger
              ><DropdownMenuContent align="end"
                ><DropdownMenuLabel
                  >{{ t('p.brand.user') }} · {{ t(`p.review.${demo.role}`) }}</DropdownMenuLabel
                ><DropdownMenuSeparator /><DropdownMenuGroup
                  ><DropdownMenuItem @select="go('account-profile')"
                    ><UserRound />{{ t('p.route.account-profile') }}</DropdownMenuItem
                  ><DropdownMenuItem @select="go('account-security')"
                    ><ShieldCheck />{{ t('p.route.account-security') }}</DropdownMenuItem
                  ><DropdownMenuItem @select="go('login')"
                    ><LogOut />{{ t('p.shell.logout') }}</DropdownMenuItem
                  ></DropdownMenuGroup
                ></DropdownMenuContent
              ></DropdownMenu
            >
          </div>
        </header>
        <main id="main-content" ref="content" tabindex="-1" class="main-content">
          <RouterView :key="route.name" />
        </main>
      </div>
      <button class="review-trigger" :aria-label="t('p.review.title')" @click="openReview">
        <FlaskConical :size="15" /><span>{{ t('p.review.title') }}</span
        ><i />
      </button>
    </div>

    <div v-if="demo.notice" class="feedback-toast" :class="demo.noticeKind" role="status">
      <CircleCheck :size="18" /><span>{{ demo.notice }}</span
      ><Button
        size="icon-sm"
        variant="ghost"
        :aria-label="t('p.common.close')"
        @click="demo.notice = ''"
        ><X
      /></Button>
    </div>

    <Modal
      :open="leavePrompt.open"
      :title="t('p.leave.title')"
      :description="t('p.leave.description')"
      @update:open="
        (value) => {
          if (!value && !leaveBusy) decideLeave('stay')
        }
      "
      ><template #footer
        ><Button variant="ghost" :disabled="leaveBusy" @click="decideLeave('stay')">{{
          t('p.leave.stay')
        }}</Button
        ><Button variant="outline" :disabled="leaveBusy" @click="decideLeave('discard')">{{
          t('p.leave.discard')
        }}</Button
        ><Button :disabled="leaveBusy" @click="decideLeave('save')">{{
          t('p.leave.save')
        }}</Button></template
      ></Modal
    >

    <Modal
      v-model:open="searchOpen"
      :title="t('p.shell.search')"
      :description="t('p.shell.searchHint')"
      ><div class="search-field">
        <Search :size="18" /><Input
          v-model="search"
          autofocus
          :aria-label="t('p.shell.search')"
          :placeholder="t('p.shell.searchPlaceholder')"
        />
      </div>
      <div class="command-results">
        <button v-for="item in searchResults" :key="item.key" @click="go(item.key)">
          <span>{{ t(item.labelKey) }}</span
          ><ArrowUpRight :size="16" />
        </button>
        <p v-if="!searchResults.length" class="muted">{{ t('p.state.no-results') }}</p>
      </div></Modal
    >

    <Modal
      v-model:open="notifications"
      :title="t('p.shell.notifications')"
      :description="t('p.shell.notificationHint')"
      ><div class="notification-item">
        <span class="issue-dot warning" />
        <div>
          <strong>{{ t('p.dashboard.reviewChecks') }}</strong>
          <p class="muted">{{ t('p.dashboard.issueOneHint') }}</p>
          <Button variant="link" @click="go('graph-reports')">{{
            t('p.dashboard.viewIssues')
          }}</Button>
        </div>
      </div>
      <div class="notification-item">
        <span class="issue-dot success" />
        <div>
          <strong>{{ t('p.dashboard.runComplete') }}</strong>
          <p class="muted">
            {{
              t('p.dashboard.runHint', {
                accepted: currentResult?.accepted ?? 0,
                failed: currentResult?.failed ?? 0,
                run: currentResult?.id ?? '',
              })
            }}
          </p>
          <Button variant="link" @click="go('extraction-runs')">{{
            t('p.dashboard.viewRun')
          }}</Button>
        </div>
      </div></Modal
    >

    <Modal
      v-model:open="reviewOpen"
      :title="t('p.review.title')"
      :description="t('p.review.description')"
      wide
    >
      <div class="review-note">
        <FlaskConical :size="19" /><span>{{ t('p.review.memoryOnly') }}</span>
      </div>
      <fieldset class="review-scenarios">
        <legend>{{ t('p.review.scenario') }}</legend>
        <label
          v-for="scenario in scenarios"
          :key="scenario"
          :class="{ active: selectedScenario === scenario }"
          ><input
            v-model="selectedScenario"
            type="radio"
            name="review-scenario"
            :value="scenario"
          /><span>{{ t(`p.review.${scenario}`) }}</span></label
        >
      </fieldset>
      <fieldset class="review-roles">
        <legend>{{ t('p.review.role') }}</legend>
        <label v-for="role in ['admin', 'viewer']" :key="role"
          ><input v-model="selectedRole" type="radio" name="review-role" :value="role" />{{
            t(`p.review.${role}`)
          }}</label
        >
      </fieldset>
      <div class="review-foundation">
        <h3>{{ t('p.review.foundation') }}</h3>
        <div>
          <Button
            v-for="name in reviewPages"
            :key="name"
            variant="outline"
            size="sm"
            @click="go(name)"
            >{{ t(`p.route.${name}`) }}</Button
          >
        </div>
      </div>
      <template #footer
        ><Button variant="ghost" @click="reviewOpen = false">{{ t('p.common.cancel') }}</Button
        ><Button @click="applyReview"
          ><SlidersHorizontal />{{ t('p.review.apply') }}</Button
        ></template
      >
    </Modal>
  </TooltipProvider>
</template>
