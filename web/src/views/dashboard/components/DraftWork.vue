<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'

import { entityTypesApi } from '@/api/entity-types'
import { ontologyApi } from '@/api/ontology'
import { relationsApi } from '@/api/relations'
import AppIcon from '@/components/AppIcon.vue'
import { UiAlert, UiButton, UiTag } from '@/components/ui'
import { useAsyncData } from '@/composables/useAsyncData'

const props = withDefaults(defineProps<{ total: number; assetCount?: number }>(), { assetCount: 0 })
const { t, locale } = useI18n()
const targets = [
  { route: 'entity-types', title: 'page.entityTypes' },
  { route: 'relation-types', title: 'page.relationTypes' },
  { route: 'domains', title: 'page.domains' },
  { route: 'ontologies', title: 'page.ontologies' },
]
const { data, loading, error, reload } = useAsyncData(async (signal) => {
  if (props.total === 0 && props.assetCount === 0) return []
  const page = { page: 1, page_size: 20 }
  const groups = await Promise.all([
    entityTypesApi.list(page, signal),
    relationsApi.list(page, signal),
    ontologyApi.list(page, signal),
  ])
  return groups.flatMap((rows, index) =>
    rows.map((row) => ({
      ...row,
      editRevision: 'edit_revision' in row ? row.edit_revision : null,
      updatedAt: 'updated_at' in row ? row.updated_at : null,
      target: targets[index === 2 ? 3 : index],
      to:
        index === 2
          ? { name: 'designer', query: { ontology: row.id } }
          : {
              name: index === 0 ? 'entity-detail' : 'relation-detail',
              params: { id: row.id },
            },
    })),
  )
})
const drafts = computed(() => data.value?.filter((row) => row.status === 'DRAFT').slice(0, 2) ?? [])
// 名称排序的首页摘要不是全库最近编辑记录，不补造缺失的时间或版本。
const content = computed(() => data.value?.slice(0, 5) ?? [])
const version = (revision: number) =>
  revision > 0 ? t('assetWorkbench.publishedRevision', { revision }) : t('assetWorkbench.newDraft')
const date = (value: string | null | undefined) => {
  if (!value || !Number.isFinite(Date.parse(value))) return t('extractionUi.notRecorded')
  return new Intl.DateTimeFormat(locale.value, { dateStyle: 'medium' }).format(new Date(value))
}
</script>

<template>
  <div class="dashboard-work">
    <section class="continue-panel" :aria-busy="loading">
      <header class="panel-heading">
        <h2>{{ t('appUi.continueWork') }}</h2>
        <span class="scope-note">{{
          t('dashboard.draftResources', { count: new Intl.NumberFormat(locale).format(total) })
        }}</span>
      </header>
      <UiAlert v-if="error" type="error" :title="error"
        ><UiButton size="small" @click="reload">{{ t('dashboard.retry') }}</UiButton></UiAlert
      >
      <p v-else-if="loading" class="inline-state" role="status">{{ t('common.loading') }}</p>
      <div v-else-if="drafts.length" class="work-items">
        <RouterLink
          v-for="item in drafts"
          :key="`${item.target.route}:${item.id}`"
          :to="item.to"
          class="work-item"
        >
          <div class="work-top">
            <span class="work-icon"><AppIcon name="ontology" /></span>
            <UiTag type="warning">{{ t('resourceStatus.DRAFT') }}</UiTag>
          </div>
          <div class="work-copy">
            <strong>{{
              item.label_i18n?.[locale]?.trim() || t('enumDictionaries.untranslated')
            }}</strong
            ><small>{{ item.name }} · {{ t(item.target.title) }}</small>
          </div>
          <p class="work-version">
            {{
              item.current_revision > 0
                ? t('assetWorkbench.workingRevision', { revision: item.current_revision })
                : t('assetWorkbench.newDraft')
            }}
          </p>
          <div class="work-footer">
            <span v-if="item.editRevision !== null" class="scope-note"
              >{{ t('assetAudit.versions.edit_revision') }} · {{ item.editRevision }}</span
            >
            <span class="work-cta"
              >{{ t('dashboard.open') }}<AppIcon name="chevron" :size="15"
            /></span>
          </div>
        </RouterLink>
      </div>
      <p v-else class="inline-state">
        {{
          total ? t('workbenchDashboard.draftsOutsidePreview') : t('workbenchDashboard.noDrafts')
        }}
      </p>
      <nav class="draft-links" :aria-label="t('workbenchDashboard.allDrafts')">
        <RouterLink
          v-for="target in targets"
          :key="target.route"
          :to="{ name: target.route, query: { status: 'DRAFT' } }"
          >{{ t(target.title) }}</RouterLink
        >
      </nav>
    </section>
    <section class="content-panel panel" :aria-busy="loading">
      <header class="panel-heading">
        <h2>{{ t('workbenchDashboard.content') }}</h2>
        <span class="scope-note">{{ t('workbenchDashboard.contentHint') }}</span>
      </header>
      <p v-if="error" class="inline-state" role="status">
        {{ t('workbenchDashboard.contentUnavailable') }}
      </p>
      <p v-else-if="loading" class="inline-state" role="status">{{ t('common.loading') }}</p>
      <div v-else-if="content.length" class="content-table-wrap">
        <table class="content-table">
          <thead>
            <tr>
              <th scope="col">{{ t('common.displayName') }}</th>
              <th scope="col">{{ t('common.status') }}</th>
              <th scope="col">{{ t('assetAudit.versions.current_revision') }}</th>
              <th scope="col">{{ t('kb.updatedAt') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in content" :key="`${item.target.route}:${item.id}`">
              <td>
                <RouterLink :to="item.to" class="content-name">
                  <AppIcon name="ontology" :size="16" />
                  <span
                    ><strong>{{
                      item.label_i18n?.[locale]?.trim() || t('enumDictionaries.untranslated')
                    }}</strong>
                    <small>{{ item.name }} · {{ t(item.target.title) }}</small></span
                  >
                </RouterLink>
              </td>
              <td>
                <UiTag
                  :type="
                    item.status === 'PUBLISHED'
                      ? 'success'
                      : item.status === 'DRAFT'
                        ? 'warning'
                        : 'default'
                  "
                  >{{ t(`resourceStatus.${item.status}`) }}</UiTag
                >
              </td>
              <td class="content-version">{{ version(item.current_revision) }}</td>
              <td class="content-date">{{ date(item.updatedAt) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p v-else class="inline-state">{{ t('common.empty') }}</p>
    </section>
  </div>
</template>
