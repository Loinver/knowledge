<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'

import Icon from './components/Icon.vue'
import StateSurface from './components/StateSurface.vue'
import type { DataMode, PageId, ViewState } from './data'
import { modulePages } from './data'
import Assets from './pages/Assets.vue'
import Dashboard from './pages/Dashboard.vue'
import Designer from './pages/Designer.vue'
import Governance from './pages/Governance.vue'
import Knowledge from './pages/Knowledge.vue'
import Mapping from './pages/Mapping.vue'
import Operations from './pages/Operations.vue'

const { t, locale } = useI18n()
const params = new URLSearchParams(location.search)
const pages: PageId[] = [
  'dashboard',
  'assets',
  'designer',
  'sources',
  'mapping',
  'runs',
  'graph',
  'governance',
  'knowledge',
  'system',
]
const page = ref<PageId>(
  pages.includes(params.get('page') as PageId) ? (params.get('page') as PageId) : 'dashboard',
)
const direction = ref(params.get('direction') === 'a' ? 'a' : 'b')
const dataMode = ref<DataMode>(params.get('data') === 'reference' ? 'REFERENCE' : 'DENSE')
const states: ViewState[] = ['READY', 'LOADING', 'EMPTY', 'ERROR']
const viewState = ref<ViewState>(
  states.includes(params.get('state') as ViewState) ? (params.get('state') as ViewState) : 'READY',
)
const initialSelection = ref(Number(params.get('selected')) || 7)
const role = ref<'ADMIN' | 'EDITOR' | 'VIEWER'>('ADMIN')
const canWrite = computed(() => role.value !== 'VIEWER')
const workspace = computed(() => ['designer', 'graph'].includes(page.value))
const activeModule = computed(() => (page.value === 'runs' ? 'mapping' : page.value))
const navigation = computed(() =>
  modulePages.filter((module) => module.id !== 'system' || role.value === 'ADMIN'),
)
const navOpen = ref(false)
const main = ref<HTMLElement | null>(null)
const toast = ref('')
let toastTimer: ReturnType<typeof setTimeout> | undefined
function notify(message: string) {
  clearTimeout(toastTimer)
  toast.value = message
  toastTimer = setTimeout(() => {
    toast.value = ''
  }, 4800)
}
function syncUrl() {
  const query = new URLSearchParams({
    page: page.value,
    direction: direction.value,
    data: dataMode.value === 'REFERENCE' ? 'reference' : 'dense',
    state: viewState.value,
  })
  if (['assets', 'runs'].includes(page.value)) query.set('selected', String(initialSelection.value))
  history.replaceState(null, '', `${location.pathname}?${query}`)
  document.title = `${t(`page.${page.value}`)} · ${t('prototype.title')}`
  document.documentElement.lang = locale.value
}
watch([page, direction, dataMode, viewState, locale], syncUrl, { immediate: true })
watch(role, () => {
  if (role.value !== 'ADMIN' && page.value === 'system') go('dashboard')
})
async function go(target: PageId, selection?: number) {
  initialSelection.value =
    selection || (target === 'runs' ? (dataMode.value === 'REFERENCE' ? 1 : 11) : 7)
  page.value = target
  viewState.value = 'READY'
  navOpen.value = false
  if (direction.value === 'a' && target !== 'assets') direction.value = 'b'
  command.value?.close()
  await nextTick()
  main.value?.focus({ preventScroll: true })
}
function chooseDirection() {
  if (direction.value === 'a' && page.value !== 'assets') go('assets')
}
const childTargets: Record<string, PageId> = {
  entityTypes: 'assets',
  ontologyDesigner: 'designer',
  sourceLibrary: 'sources',
  mappingDesign: 'mapping',
  extractionRuns: 'runs',
  graphExplore: 'graph',
  ruleLibrary: 'governance',
  roles: 'system',
}
function goChild(child: string) {
  const target = childTargets[child]
  if (target) go(target)
  else notify(t('prototype.notDesigned', { page: t(`nav.${child}`) }))
}
const command = ref<HTMLDialogElement | null>(null)
const commandQuery = ref('')
const commandItems = computed(() =>
  navigation.value.filter((item) =>
    t(`page.${item.id}`).toLowerCase().includes(commandQuery.value.toLowerCase()),
  ),
)
async function openCommand() {
  commandQuery.value = ''
  command.value?.showModal()
  await nextTick()
  command.value?.querySelector<HTMLInputElement>('input')?.focus()
}
function keydown(event: KeyboardEvent) {
  const target = event.target as HTMLElement
  const tablist = target?.getAttribute('role') === 'tab' ? target.closest('[role="tablist"]') : null
  if (tablist && ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) {
    const tabs = [...tablist.querySelectorAll<HTMLButtonElement>('[role="tab"]')]
    const index = tabs.indexOf(target as HTMLButtonElement)
    const next =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? tabs.length - 1
          : (index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length
    event.preventDefault()
    tabs[next]?.focus()
    tabs[next]?.click()
    return
  }
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault()
    openCommand()
  }
}
onMounted(() => window.addEventListener('keydown', keydown))
onBeforeUnmount(() => {
  window.removeEventListener('keydown', keydown)
  clearTimeout(toastTimer)
})
</script>

<template>
  <div class="prototype-root">
    <a class="skip-link" href="#prototype-main">{{ t('action.skip') }}</a>
    <div
      class="application"
      :class="{
        'workspace-application': workspace,
        'direction-a': direction === 'a',
        'nav-open': navOpen,
      }"
    >
      <aside class="application-nav" :aria-label="t('nav.primary')">
        <button class="brand" :aria-label="t('page.dashboard')" @click="go('dashboard')">
          <span class="brand-mark" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
          <span class="brand-copy"
            ><strong>{{ t('app.title') }}</strong
            ><small>{{ t('app.subtitle') }}</small></span
          >
        </button>
        <nav class="primary-navigation">
          <span class="nav-caption">{{ t('nav.work') }}</span>
          <template
            v-for="item in navigation.filter((entry) => entry.id !== 'system')"
            :key="item.id"
          >
            <button
              class="module-button"
              :class="{ active: activeModule === item.id }"
              :aria-current="activeModule === item.id ? 'page' : undefined"
              :title="t(`module.${item.id}`)"
              @click="go(item.id)"
            >
              <Icon :name="item.icon" /><span>{{ t(`module.${item.id}`) }}</span
              ><Icon v-if="item.children.length" class="module-chevron" name="chevron" :size="13" />
            </button>
            <div
              v-if="activeModule === item.id && item.children.length && !workspace"
              class="module-children"
            >
              <button
                v-for="child in item.children"
                :key="child"
                :class="{ active: childTargets[child] === page }"
                :aria-current="childTargets[child] === page ? 'page' : undefined"
                @click="goChild(child)"
              >
                {{ t(`nav.${child}`) }}
              </button>
            </div>
          </template>
        </nav>
        <div class="nav-bottom">
          <button
            v-if="role === 'ADMIN'"
            class="module-button"
            :class="{ active: page === 'system' }"
            :aria-label="t('module.system')"
            @click="go('system')"
          >
            <Icon name="system" /><span>{{ t('module.system') }}</span>
          </button>
          <div class="user-identity">
            <span class="avatar">{{ t('app.avatar') }}</span
            ><span
              ><strong>{{ t('app.previewUser') }}</strong
              ><small>{{ t(`role.${role}`) }}</small></span
            >
          </div>
        </div>
      </aside>

      <div class="application-body">
        <header class="context-header">
          <div class="context-location">
            <button
              v-if="workspace"
              class="icon-button nav-expand"
              :aria-label="t('nav.expand')"
              @click="navOpen = !navOpen"
            >
              <Icon name="menu" />
            </button>
            <span class="context-module">{{ t(`module.${activeModule}`) }}</span>
            <span class="context-divider" aria-hidden="true"></span>
            <span class="shared-context"
              ><Icon name="globe" :size="14" />{{ t('app.shared') }}</span
            >
          </div>
          <div class="context-actions">
            <button class="command-trigger" @click="openCommand">
              <Icon name="search" :size="16" /><span>{{ t('nav.searchPages') }}</span
              ><kbd>{{ t('nav.shortcut') }}</kbd>
            </button>
            <button
              class="icon-button"
              :aria-label="t('action.locale')"
              @click="locale = locale === 'zh-CN' ? 'en-US' : 'zh-CN'"
            >
              <Icon name="globe" :size="17" />
            </button>
            <span class="preview-indicator"><span></span>{{ t('prototype.preview') }}</span>
          </div>
        </header>
        <main id="prototype-main" ref="main" tabindex="-1" class="application-main">
          <Dashboard
            v-if="page === 'dashboard'"
            :data-mode="dataMode"
            :state="viewState"
            @navigate="go"
            @retry="viewState = 'READY'"
            @notify="notify"
          />
          <Assets
            v-else-if="page === 'assets'"
            :data-mode="dataMode"
            :state="viewState"
            :direction="direction"
            :initial-selection="initialSelection"
            :can-write="canWrite"
            @retry="viewState = 'READY'"
            @notify="notify"
            @navigate="go"
          />
          <Designer
            v-else-if="workspace"
            :key="page"
            :mode="page === 'graph' ? 'graph' : 'designer'"
            :data-mode="dataMode"
            :state="viewState"
            :can-write="canWrite"
            @notify="notify"
            @navigate="go"
            @retry="viewState = 'READY'"
          />
          <div v-else-if="viewState !== 'READY'" class="page-scroll">
            <div class="page-heading">
              <h1>{{ t(`page.${page}`) }}</h1>
            </div>
            <StateSurface
              :state="viewState"
              @retry="viewState = 'READY'"
              @clear="viewState = 'READY'"
            />
          </div>
          <Mapping
            v-else-if="page === 'mapping'"
            :data-mode="dataMode"
            :can-write="canWrite"
            @notify="notify"
            @navigate="go"
          />
          <Knowledge
            v-else-if="page === 'knowledge'"
            :can-write="canWrite"
            :data-mode="dataMode"
            @notify="notify"
          />
          <Governance
            v-else-if="page === 'governance'"
            :data-mode="dataMode"
            :can-write="canWrite"
            @notify="notify"
          />
          <Operations
            v-else
            :kind="page"
            :data-mode="dataMode"
            :can-write="canWrite"
            :initial-selection="initialSelection"
            @notify="notify"
            @navigate="go"
          />
        </main>
      </div>
    </div>

    <footer class="prototype-toolbar" :aria-label="t('prototype.controls')">
      <strong><span class="prototype-dot"></span>{{ t('prototype.mock') }}</strong>
      <span class="prototype-boundary">{{ t('prototype.boundary') }}</span>
      <label
        >{{ t('prototype.direction')
        }}<select v-model="direction" @change="chooseDirection">
          <option value="a">{{ t('prototype.a') }}</option>
          <option value="b">{{ t('prototype.b') }}</option>
        </select></label
      >
      <label
        >{{ t('prototype.data')
        }}<select v-model="dataMode">
          <option value="REFERENCE">{{ t('prototype.reference') }}</option>
          <option value="DENSE">{{ t('prototype.dense') }}</option>
        </select></label
      >
      <label
        >{{ t('prototype.state')
        }}<select v-model="viewState">
          <option v-for="state in states" :key="state" :value="state">
            {{ t(`prototype.${state}`) }}
          </option>
        </select></label
      >
      <label class="role-control"
        >{{ t('prototype.role')
        }}<select v-model="role">
          <option value="ADMIN">{{ t('role.ADMIN') }}</option>
          <option value="EDITOR">{{ t('role.EDITOR') }}</option>
          <option value="VIEWER">{{ t('role.VIEWER') }}</option>
        </select></label
      >
    </footer>

    <div v-if="toast" class="prototype-toast" role="status" aria-live="polite">
      <Icon name="check" /><span>{{ toast }}</span
      ><button class="icon-button" :aria-label="t('action.close')" @click="toast = ''">
        <Icon name="close" :size="16" />
      </button>
    </div>
    <dialog
      ref="command"
      class="command-dialog"
      :aria-label="t('nav.searchPages')"
      @click="$event.target === command && command?.close()"
    >
      <div class="command-input">
        <Icon name="search" /><label class="sr-only" for="command-query">{{
          t('nav.searchPages')
        }}</label
        ><input
          id="command-query"
          v-model="commandQuery"
          :placeholder="t('nav.searchHint')"
        /><button class="icon-button" :aria-label="t('action.close')" @click="command?.close()">
          <Icon name="close" />
        </button>
      </div>
      <p class="command-hint">{{ t('nav.searchScope') }}</p>
      <button
        v-for="item in commandItems"
        :key="item.id"
        class="command-result"
        @click="go(item.id)"
      >
        <Icon :name="item.icon" /><span>{{ t(`page.${item.id}`) }}</span
        ><Icon name="arrow" :size="16" />
      </button>
      <p v-if="!commandItems.length" class="command-hint">{{ t('state.empty') }}</p>
    </dialog>
  </div>
</template>
