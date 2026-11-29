<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { RouterView } from 'vue-router'

import AppIcon from '@/components/AppIcon.vue'
import StarMark from '@/components/StarMark.vue'
import { UiButton } from '@/components/ui'
import { useLocaleStore } from '@/stores/locale'
import { useUiStore } from '@/stores/ui'

const { t } = useI18n()
const ui = useUiStore()
const localeStore = useLocaleStore()
const workflow = [
  { title: 'appUi.model' },
  { title: 'menu.datasources' },
  { title: 'page.graphEvidence' },
] as const
</script>

<template>
  <div class="auth-layout">
    <div class="auth-shell">
      <aside class="auth-brand">
        <div class="brand-head">
          <span class="brand-symbol"><StarMark :size="26" /></span>
          <b>{{ t('app.title') }}</b>
        </div>

        <div class="brand-body">
          <span class="brand-kicker">{{ t('operationsUi.entry') }}</span>
          <p class="brand-tagline">{{ t('layout.authTagline') }}</p>
          <p class="brand-desc">{{ t('app.subtitle') }}</p>
        </div>

        <div class="brand-foot">
          <ol class="brand-workflow">
            <li v-for="(step, index) in workflow" :key="step.title">
              <span class="stage-no mono">{{ String(index + 1).padStart(2, '0') }}</span
              ><span>{{ t(step.title) }}</span
              ><svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path d="M3 8h10m-4-4 4 4-4 4" stroke="currentColor" />
              </svg>
            </li>
          </ol>
          <p>{{ t('layout.authFooter') }}</p>
        </div>
      </aside>

      <main class="auth-main">
        <div class="auth-toolbar">
          <UiButton
            quaternary
            size="small"
            :aria-label="t('layout.switchLocale')"
            @click="localeStore.change(localeStore.current === 'zh-CN' ? 'en-US' : 'zh-CN')"
            >{{ localeStore.label }}</UiButton
          >
          <UiButton
            quaternary
            size="small"
            circle
            :aria-label="ui.isDark ? t('layout.toLight') : t('layout.toDark')"
            @click="ui.toggleTheme()"
          >
            <AppIcon :name="ui.isDark ? 'sun' : 'moon'" :size="16" />
          </UiButton>
        </div>
        <div class="auth-form-area">
          <RouterView />
        </div>
      </main>
    </div>
  </div>
</template>

<style scoped>
.auth-layout {
  min-height: 100dvh;
  padding: 24px;
  box-sizing: border-box;
  background: var(--surface-background);
  color: var(--foreground-primary);
}
.auth-shell {
  display: grid;
  grid-template-columns: minmax(300px, 0.92fr) minmax(360px, 1.08fr);
  min-height: calc(100dvh - 48px);
  max-width: 1440px;
  margin: 0 auto;
  border: 1px solid var(--border-default);
  border-radius: var(--radius-panel);
  overflow: hidden;
  background: var(--surface-panel);
}
.auth-brand {
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: 36px clamp(24px, 4vw, 48px);
  border-right: 1px solid var(--border-default);
  background: var(--surface-background);
}
.brand-head {
  display: flex;
  align-items: center;
  gap: 12px;
}
.brand-head b {
  font-size: 20px;
  font-weight: 600;
  letter-spacing: -0.025em;
}
.brand-symbol {
  display: grid;
  place-items: center;
  width: 46px;
  height: 46px;
  border-radius: var(--radius-panel);
  background: var(--action-primary);
  color: var(--action-foreground);
  flex-shrink: 0;
}
.brand-body {
  margin: auto 0;
  padding: 64px 0;
}
.brand-kicker {
  color: var(--action-primary);
  font-size: 12px;
  font-weight: 600;
}
.brand-tagline {
  max-width: 480px;
  font-size: clamp(26px, 3vw, 36px);
  font-weight: 600;
  line-height: 1.35;
  letter-spacing: -0.035em;
  text-wrap: balance;
  margin: 16px 0 0;
}
.brand-desc {
  max-width: 360px;
  margin: 16px 0 32px;
  font-size: 14px;
  line-height: 1.8;
  color: var(--foreground-muted);
}
.brand-workflow {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-wrap: wrap;
  gap: 12px 20px;
  border-top: 1px solid var(--border-default);
  padding-top: 20px;
}
.brand-workflow li {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
}
.stage-no {
  font-size: 11px;
  color: var(--foreground-muted);
}
.brand-foot {
  color: var(--foreground-muted);
  font-size: 12px;
  line-height: 1.7;
}
.auth-main {
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  min-width: 0;
  padding: 88px clamp(24px, 4vw, 48px) 40px;
}
.auth-toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  position: absolute;
  top: 24px;
  right: 24px;
}
.auth-form-area {
  width: 100%;
  max-width: 420px;
  padding: 0;
  box-sizing: border-box;
  background: var(--surface-panel);
}
@media (max-width: 860px) {
  .auth-shell {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: auto minmax(0, 1fr);
  }
  .auth-brand {
    padding: 24px;
    border-right: 0;
    border-bottom: 1px solid var(--border-default);
  }
  .brand-body,
  .brand-foot {
    display: none;
  }
  .auth-main {
    justify-content: flex-start;
    padding-top: 76px;
  }
  .auth-toolbar {
    top: 16px;
  }
}
@media (max-width: 480px) {
  .auth-layout {
    padding: 16px;
  }
  .auth-shell {
    min-height: calc(100dvh - 32px);
  }
  .auth-brand {
    padding: 20px 16px;
  }
  .auth-main {
    padding: 72px 16px 32px;
  }
  .auth-toolbar {
    right: 16px;
  }
  .auth-toolbar :deep(.ui-button) {
    min-height: 44px;
    min-width: 44px;
  }
}
</style>
