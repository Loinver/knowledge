import { defineStore } from 'pinia'
import { computed, onScopeDispose, ref, watch } from 'vue'

const SIDER_KEY = 'kg-sider-collapsed'
const THEME_KEY = 'kg-theme-mode'
const TABS_KEY = 'kg-workspace-tabs'
const DENSITY_KEY = 'kg-table-density'
const PAGE_SIZE_KEY = 'kg-default-page-size'
const LIST_PAGE_SIZES_KEY = 'kg-list-page-sizes'

function readListPageSizes(): Record<string, number> {
  try {
    const value: unknown = JSON.parse(read(LIST_PAGE_SIZES_KEY) ?? '{}')
    if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
    return Object.fromEntries(
      Object.entries(value).filter(
        ([key, size]) =>
          /^[a-z][a-z0-9-]{0,79}$/.test(key) &&
          Number.isSafeInteger(size) &&
          size > 0 &&
          size <= 200,
      ),
    )
  } catch {
    return {}
  }
}

export type ThemeMode = 'light' | 'dark'

function read(key: string): string | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage.getItem(key)
  } catch {
    return null
  }
}
function persist(key: string, value: string) {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(key, value)
  } catch {
    /* Preferences remain usable in memory. */
  }
}

/**
 * 界面偏好：侧栏、主题、多标签和表格密度。只持久化显示偏好，不存表单或业务数据。
 *
 * 主题在 store 创建时立刻应用到 `<html>`，
 * 避免刷新后先渲染浅色再跳暗色的闪烁。
 *
 * 首次使用默认知识工作室浅色；已有 light/dark 偏好保持不变。
 */
export const useUiStore = defineStore('ui', () => {
  const savedPageSize = Number(read(PAGE_SIZE_KEY))
  const defaultPageSize = ref([10, 20, 50, 100].includes(savedPageSize) ? savedPageSize : 20)
  const listPageSizes = ref<Record<string, number>>(readListPageSizes())
  watch(defaultPageSize, (value) => {
    if ([10, 20, 50, 100].includes(value)) persist(PAGE_SIZE_KEY, String(value))
  })
  function setListPageSize(key: string, size: number) {
    if (
      !/^[a-z][a-z0-9-]{0,79}$/.test(key) ||
      !Number.isSafeInteger(size) ||
      size < 1 ||
      size > 200
    )
      return
    listPageSizes.value = { ...listPageSizes.value, [key]: size }
    persist(LIST_PAGE_SIZES_KEY, JSON.stringify(listPageSizes.value))
  }
  const multiTabs = ref(read(TABS_KEY) !== '0')
  const tableDensity = ref<'comfortable' | 'compact'>(
    read(DENSITY_KEY) === 'comfortable' ? 'comfortable' : 'compact',
  )
  watch(multiTabs, (value) => persist(TABS_KEY, value ? '1' : '0'))
  watch(tableDensity, (value) => persist(DENSITY_KEY, value))
  const desktopCollapsed = ref(read(SIDER_KEY) === '1')
  const media =
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(max-width: 767px)')
      : null
  const narrow = ref(media?.matches ?? false)
  const narrowCollapsed = ref(true)
  const collapsed = computed(() => (narrow.value ? narrowCollapsed.value : desktopCollapsed.value))
  function updateViewport(event: MediaQueryListEvent): void {
    narrow.value = event.matches
    if (event.matches) narrowCollapsed.value = true
  }
  media?.addEventListener('change', updateViewport)
  onScopeDispose(() => media?.removeEventListener('change', updateViewport))
  const themeMode = ref<ThemeMode>(read(THEME_KEY) === 'dark' ? 'dark' : 'light')

  const isDark = computed(() => themeMode.value === 'dark')

  function applyTheme(mode: ThemeMode): void {
    if (typeof document === 'undefined') return
    if (mode === 'dark') document.documentElement.dataset.theme = 'dark'
    else delete document.documentElement.dataset.theme
  }

  function toggleSider(): void {
    if (narrow.value) narrowCollapsed.value = !narrowCollapsed.value
    else desktopCollapsed.value = !desktopCollapsed.value
  }

  function closeMobileSider(): void {
    if (narrow.value) narrowCollapsed.value = true
  }

  function toggleTheme(): void {
    themeMode.value = isDark.value ? 'light' : 'dark'
  }

  watch(desktopCollapsed, (value) => {
    persist(SIDER_KEY, value ? '1' : '0')
  })

  watch(
    themeMode,
    (value) => {
      applyTheme(value)
      persist(THEME_KEY, value)
    },
    { immediate: true, flush: 'sync' },
  )

  return {
    defaultPageSize,
    listPageSizes,
    setListPageSize,
    multiTabs,
    tableDensity,
    collapsed,
    narrow,
    themeMode,
    isDark,
    toggleSider,
    closeMobileSider,
    toggleTheme,
    applyTheme,
  }
})
