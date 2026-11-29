<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'

import { entityTypesApi } from '@/api/entity-types'
import { ontologyApi } from '@/api/ontology'
import { relationsApi } from '@/api/relations'
import AppIcon from '@/components/AppIcon.vue'
import { UiAlert, UiButton } from '@/components/ui'
import { useAsyncData } from '@/composables/useAsyncData'

const props = defineProps<{ total: number }>()
const { t, locale } = useI18n()
const targets = [
  { route: 'entity-types', title: 'page.entityTypes' },
  { route: 'relation-types', title: 'page.relationTypes' },
  { route: 'domains', title: 'page.domains' },
  { route: 'ontologies', title: 'page.ontologies' },
]
const { data, loading, error, reload } = useAsyncData(async (signal) => {
  if (props.total === 0) return []
  const page = { page: 1, page_size: 20 }
  const groups = await Promise.all([
    entityTypesApi.list(page, signal),
    relationsApi.list(page, signal),
    ontologyApi.list(page, signal),
  ])
  return groups
    .flatMap((rows, index) =>
      rows
        .filter((row) => row.status === 'DRAFT')
        .map((row) => ({
          ...row,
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
    .slice(0, 2)
})
</script>

<template>
  <section class="continue-panel panel" :aria-busy="loading">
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
    <div v-else-if="data?.length" class="work-items">
      <RouterLink
        v-for="item in data"
        :key="`${item.target.route}:${item.id}`"
        :to="item.to"
        class="work-item"
      >
        <AppIcon name="ontology" /><span
          ><strong>{{
            item.label_i18n?.[locale]?.trim() || t('enumDictionaries.untranslated')
          }}</strong
          ><small>{{ item.name }} · {{ t(item.target.title) }}</small></span
        ><AppIcon name="chevron" />
      </RouterLink>
    </div>
    <p v-else class="inline-state">
      {{ total ? t('workbenchDashboard.draftsOutsidePreview') : t('workbenchDashboard.noDrafts') }}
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
</template>
