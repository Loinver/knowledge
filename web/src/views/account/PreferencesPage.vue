<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'

import PageHeader from '@/components/PageHeader.vue'
import { UiSwitch } from '@/components/ui'
import { useWorkspace } from '@/layout/workspace/useWorkspace'
import { useLocaleStore } from '@/stores/locale'
import { useUiStore } from '@/stores/ui'

const { t } = useI18n()
const ui = useUiStore()
const locale = useLocaleStore()
const workspace = useWorkspace()
</script>

<template>
  <section class="account-page">
    <PageHeader :title="t('account.preferences')" :description="t('preferences.description')" />
    <div class="account-workspace">
      <aside class="identity-panel">
        <div class="group-heading">
          <h2>{{ t('preferences.personal') }}</h2>
          <p>{{ t('preferences.localOnly') }}</p>
        </div>
        <nav class="account-nav" :aria-label="t('preferences.personal')">
          <RouterLink to="/account/profile">{{ t('account.profile') }}</RouterLink>
          <RouterLink to="/account/security">{{ t('account.security') }}</RouterLink>
          <RouterLink to="/account/preferences" aria-current="page">{{
            t('account.preferences')
          }}</RouterLink>
        </nav>
      </aside>
      <section class="settings-panel">
        <div class="group-heading">
          <h2>{{ t('preferences.workspace') }}</h2>
          <p>{{ t('preferences.immediate') }}</p>
        </div>
        <div class="preference-row">
          <div>
            <label for="multi-tabs">{{ t('preferences.multiTabs') }}</label>
            <p id="multi-tabs-help">{{ t('preferences.multiTabsHint') }}</p>
          </div>
          <UiSwitch
            id="multi-tabs"
            :value="ui.multiTabs"
            :aria-label="t('preferences.multiTabs')"
            :disabled="workspace?.pending.value"
            aria-describedby="multi-tabs-help"
            @update:value="workspace?.setEnabled($event)"
          />
        </div>
        <div class="preference-row">
          <div>
            <label for="table-density">{{ t('preferences.density') }}</label>
            <p>{{ t('preferences.densityHint') }}</p>
          </div>
          <select id="table-density" v-model="ui.tableDensity">
            <option value="comfortable">{{ t('preferences.comfortable') }}</option>
            <option value="compact">{{ t('preferences.compact') }}</option>
          </select>
        </div>
        <div class="preference-row">
          <div>
            <label for="default-page-size">{{ t('preferences.pageSize') }}</label>
            <p id="page-size-help">{{ t('preferences.pageSizeHint') }}</p>
          </div>
          <select
            id="default-page-size"
            v-model.number="ui.defaultPageSize"
            aria-describedby="page-size-help"
          >
            <option v-for="size in [10, 20, 50, 100]" :key="size" :value="size">{{ size }}</option>
          </select>
        </div>
        <div class="preference-row">
          <label for="theme-mode">{{ t('preferences.theme') }}</label
          ><select id="theme-mode" v-model="ui.themeMode">
            <option value="light">{{ t('preferences.light') }}</option>
            <option value="dark">{{ t('preferences.dark') }}</option>
          </select>
        </div>
        <div class="preference-row">
          <label for="locale-mode">{{ t('preferences.language') }}</label
          ><select
            id="locale-mode"
            :value="locale.current"
            @change="
              locale.change(
                ($event.target as HTMLSelectElement).value === 'en-US' ? 'en-US' : 'zh-CN',
              )
            "
          >
            <option value="zh-CN">{{ t('preferences.chinese') }}</option>
            <option value="en-US">{{ t('preferences.english') }}</option>
          </select>
        </div>
        <div class="preference-note">
          <p>{{ t('preferences.retention') }}</p>
          <p>{{ t('preferences.reload') }}</p>
        </div>
      </section>
    </div>
  </section>
</template>
<style scoped src="./AccountSettings.css"></style>
<style scoped>
.preference-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  margin: 0 20px;
  padding: 20px 0;
  border-bottom: 1px solid var(--border-muted);
}
.preference-row label {
  font-size: var(--font-body);
  font-weight: 500;
}
.preference-row p,
.preference-note {
  color: var(--foreground-muted);
  font-size: var(--font-small);
  line-height: 1.7;
}
.preference-row p {
  margin: 6px 0 0;
  max-width: 430px;
}
.preference-row select {
  width: 150px;
  flex: none;
  height: 36px;
  padding: 0 10px;
  background: var(--surface-panel);
  color: var(--foreground-primary);
  border: 1px solid var(--border-default);
  border-radius: var(--radius-control);
}
.preference-row input {
  width: 22px;
  height: 22px;
  flex: none;
  accent-color: var(--action-primary);
}
.preference-row :is(input, select):focus-visible {
  outline: 2px solid var(--action-primary);
  outline-offset: 3px;
}
.preference-note {
  padding: 12px 20px 20px;
}
@media (max-width: 600px) {
  .preference-row {
    gap: 12px;
    flex-wrap: wrap;
  }
}
</style>
