<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'

import { extractionApi } from '@/api/extraction'
import AppIcon from '@/components/AppIcon.vue'
import { UiAlert, UiButton, UiTag } from '@/components/ui'
import { useAsyncData } from '@/composables/useAsyncData'

const props = defineProps<{ total: number }>()
const { t, locale } = useI18n()
const { data, loading, error, reload } = useAsyncData((signal) =>
  props.total ? extractionApi.list(1, signal) : Promise.resolve([]),
)
const date = (value: string) =>
  new Intl.DateTimeFormat(locale.value, { dateStyle: 'medium', timeStyle: 'short' }).format(
    new Date(value),
  )
</script>

<template>
  <section class="recent-runs panel" :aria-busy="loading">
    <header class="panel-heading">
      <h2>{{ t('workbenchDashboard.activity') }}</h2>
      <RouterLink :to="{ name: 'extraction-runs' }">{{
        t('dashboard.goExtractionRuns')
      }}</RouterLink>
    </header>
    <UiAlert v-if="error" type="error" :title="error"
      ><UiButton size="small" @click="reload">{{ t('dashboard.retry') }}</UiButton></UiAlert
    >
    <p v-else-if="loading" class="inline-state" role="status">{{ t('common.loading') }}</p>
    <div v-else-if="data?.length" class="run-list">
      <RouterLink
        v-for="run in data.slice(0, 3)"
        :key="run.id"
        :to="{ name: 'extraction-runs', query: { run: run.id } }"
        class="dashboard-run-row"
      >
        <span class="run-marker"><AppIcon name="extraction" :size="15" /></span>
        <span class="run-copy"
          ><strong>{{ t('extractionUi.runTitle', { id: run.id }) }}</strong
          ><small>{{ t('runs.mappingRevision') }} · {{ run.mapping_revision_id }}</small>
          <time :datetime="run.started_at">{{ date(run.started_at) }}</time>
        </span>
        <UiTag
          :type="
            !run.finished_at
              ? 'info'
              : run.status === 'SUCCESS'
                ? 'success'
                : run.status === 'FAILED'
                  ? 'error'
                  : 'warning'
          "
          >{{ run.finished_at ? t(`runs.statuses.${run.status}`) : t('runs.unfinished') }}</UiTag
        >
      </RouterLink>
    </div>
    <p v-else class="inline-state">{{ t('runs.empty') }}</p>
  </section>
</template>
