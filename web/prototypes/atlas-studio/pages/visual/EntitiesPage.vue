<script setup lang="ts">
import { ArrowDownUp, ChevronLeft, ChevronRight, Network, Search } from '@lucide/vue'
import { computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'

import { Button } from '@/components/ui/primitives/button'
import { Input } from '@/components/ui/primitives/input'

import PageHeader from '../../components/PageHeader.vue'
import StateSurface from '../../components/StateSurface.vue'
import StatusBadge from '../../components/StatusBadge.vue'
import { demo, SAMPLE } from '../../state'
import type { Entity } from './model'
import {
  additionalEntities,
  entities,
  resultEntities,
  resultForRun,
  typeLabel,
  visual,
} from './model'

const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()
const pageSize = 10
const run = computed(() =>
  resultForRun(typeof route.query.run === 'string' ? route.query.run : undefined),
)
const name = (entity: Entity) =>
  t(
    `p.visual.names.${entity.nameKey}${demo.scenario === 'long' && entity.nameKey === 'engineering' ? 'Long' : ''}`,
    { id: entity.id },
  )
const rows = computed(() =>
  (demo.scenario === 'many'
    ? [
        ...resultEntities(run.value),
        ...additionalEntities.filter(
          (entity) => !resultEntities(run.value).some((row) => row.id === entity.id),
        ),
      ]
    : resultEntities(run.value)
  )
    .filter(
      (entity) =>
        (visual.list.type === 'all' || entity.type === visual.list.type) &&
        `${entity.id} ${name(entity)} ${entity.type}`
          .toLowerCase()
          .includes(visual.list.query.toLowerCase()),
    )
    .sort((a, b) =>
      visual.list.sort === 'name'
        ? name(a).localeCompare(name(b), locale.value)
        : a.id.localeCompare(b.id),
    ),
)
const pages = computed(() => Math.max(1, Math.ceil(rows.value.length / pageSize)))
const visible = computed(() =>
  rows.value.slice((visual.list.page - 1) * pageSize, visual.list.page * pageSize),
)
function detail(entity: Entity) {
  router.push({
    path: `/graph/entities/${entity.id}`,
    query: { return: route.fullPath, run: run.value?.id },
  })
}
function browse(entity: Entity) {
  visual.selectedId = entity.id
  router.push({ path: '/graph', query: { entity: entity.id, run: run.value?.id } })
}
watch([() => visual.list.query, () => visual.list.type, () => demo.scenario], () => {
  visual.list.page = 1
})
watch(
  () => route.query,
  (query) => {
    if (typeof query.q === 'string') visual.list.query = query.q
    if (typeof query.type === 'string') visual.list.type = query.type
    if (typeof query.page === 'string') visual.list.page = Math.max(1, Number(query.page) || 1)
  },
  { immediate: true },
)
watch(pages, (count) => {
  visual.list.page = Math.min(visual.list.page, count)
})
</script>

<template>
  <div class="page">
    <PageHeader
      :title="t('p.visual.entities.title')"
      :description="t('p.visual.entities.description')"
      :eyebrow="t('p.visual.graph.eyebrow')"
      ><Button variant="outline" @click="router.push('/graph')"
        ><Network />{{ t('p.visual.entities.openGraph') }}</Button
      ></PageHeader
    >
    <section class="panel entity-list">
      <div class="toolbar list-toolbar">
        <div class="search-field">
          <Search :size="16" /><Input
            v-model="visual.list.query"
            :placeholder="t('p.visual.entities.search')"
            :aria-label="t('p.visual.entities.search')"
          />
        </div>
        <select v-model="visual.list.type" :aria-label="t('p.visual.entities.type')">
          <option value="all">{{ t('p.visual.entities.allTypes') }}</option>
          <option
            v-for="type in [...new Set(entities.map((entity) => entity.type))]"
            :key="type"
            :value="type"
          >
            {{ typeLabel(type, locale) }}
          </option></select
        ><Button
          variant="ghost"
          @click="visual.list.sort = visual.list.sort === 'id' ? 'name' : 'id'"
          ><ArrowDownUp />{{
            t(`p.visual.entities.sort${visual.list.sort === 'id' ? 'Id' : 'Name'}`)
          }}</Button
        ><span class="spacer" /><span class="mono muted">{{ run?.id ?? SAMPLE.runId }}</span>
      </div>
      <StateSurface :empty="rows.length === 0"
        ><div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>{{ t('p.visual.entities.name') }}</th>
                <th>{{ t('p.visual.entities.type') }}</th>
                <th>{{ t('p.visual.entities.identity') }}</th>
                <th>{{ t('p.visual.entities.source') }}</th>
                <th>{{ t('p.visual.entities.status') }}</th>
                <th>{{ t('p.visual.entities.actions') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="entity in visible" :key="entity.id">
                <td>
                  <button class="link-button entity-name" @click="detail(entity)">
                    {{ name(entity) }}</button
                  ><small class="mono muted">{{ entity.iri }}</small>
                </td>
                <td>
                  <span class="type-pill">{{ typeLabel(entity.type, locale) }}</span>
                </td>
                <td class="mono">{{ entity.id }}</td>
                <td>
                  {{ t('p.visual.names.erp')
                  }}<small class="mono muted">{{ SAMPLE.sourceId }}</small>
                </td>
                <td><StatusBadge :status="entity.id === 'EMP-001' ? 'VIOLATION' : 'PASS'" /></td>
                <td>
                  <div class="row">
                    <Button variant="ghost" size="sm" @click="detail(entity)">{{
                      t('p.visual.entities.view')
                    }}</Button
                    ><Button
                      variant="ghost"
                      size="sm"
                      :aria-label="t('p.visual.entities.graphFor', { name: name(entity) })"
                      @click="browse(entity)"
                      ><Network
                    /></Button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <footer class="list-footer">
          <p class="muted">{{ t('p.visual.entities.count', { count: rows.length }) }}</p>
          <div class="row">
            <Button
              variant="outline"
              size="sm"
              :disabled="visual.list.page <= 1"
              :aria-label="t('p.visual.entities.previous')"
              @click="visual.list.page--"
              ><ChevronLeft /></Button
            ><span class="mono">{{
              t('p.visual.entities.page', { current: visual.list.page, total: pages })
            }}</span
            ><Button
              variant="outline"
              size="sm"
              :disabled="visual.list.page >= pages"
              :aria-label="t('p.visual.entities.next')"
              @click="visual.list.page++"
              ><ChevronRight
            /></Button>
          </div></footer
      ></StateSurface>
    </section>
  </div>
</template>

<style scoped>
.entity-list {
  padding: 0;
}
.list-toolbar {
  padding: 16px 20px;
  flex-wrap: wrap;
  gap: 12px;
}
.search-field {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 320px;
  max-width: 100%;
}
.spacer {
  flex: 1;
}
select {
  padding: 9px 12px;
  color: var(--foreground-primary);
  background: var(--surface-panel);
  border: 1px solid var(--border-default);
  border-radius: 6px;
}
.data-table {
  min-width: 840px;
}
td small {
  display: block;
  font-size: 12px;
  margin-top: 5px;
}
.entity-name {
  text-align: left;
  max-width: 400px;
  white-space: normal;
}
.type-pill {
  font-size: 12px;
  background: var(--action-soft);
  color: var(--action-primary);
  border-radius: 5px;
  padding: 4px 8px;
}
.list-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 16px 20px;
  border-top: 1px solid var(--border-default);
}
</style>
