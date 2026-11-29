<script setup lang="ts">
import { ArrowUpRight, FileSearch, Network } from '@lucide/vue'
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'

import { Button } from '@/components/ui/primitives/button'

import PageHeader from '../../components/PageHeader.vue'
import StateSurface from '../../components/StateSurface.vue'
import StatusBadge from '../../components/StatusBadge.vue'
import { demo, SAMPLE } from '../../state'
import { entityById, factsForRun, resultForRun, typeLabel, visual } from './model'

const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()
const tab = ref('properties')
const run = computed(() =>
  resultForRun(typeof route.query.run === 'string' ? route.query.run : undefined),
)
const entity = computed(() =>
  entityById(String(route.params.id ?? route.query.entity ?? SAMPLE.employeeId), run.value),
)
const name = computed(() =>
  entity.value
    ? t(`p.visual.names.${entity.value.nameKey}`, { id: entity.value.id })
    : t('p.visual.entity.missing'),
)
const back = computed(() =>
  typeof route.query.return === 'string' && route.query.return.startsWith('/graph')
    ? route.query.return
    : '/graph/entities',
)
const linked = computed(() =>
  factsForRun(run.value).filter(
    (fact) => fact.source === entity.value?.id || fact.target === entity.value?.id,
  ),
)
const properties = computed(() => {
  if (!entity.value) return []
  const asset = demo.assets.find((entry) => entry.name === entity.value!.type)
  return [
    ...new Set([
      ...(asset?.properties.map((property) => property.name) ?? []),
      ...Object.keys(entity.value.attrs),
    ]),
  ].map((key) => ({
    key,
    value: key === 'name' ? name.value : entity.value!.attrs[key],
    type: asset?.properties.find((property) => property.name === key)?.type ?? 'string',
  }))
})
function value(value: unknown) {
  return typeof value === 'boolean'
    ? t(`p.visual.common.${value ? 'yes' : 'no'}`)
    : value == null || value === ''
      ? t('p.visual.common.dash')
      : String(value)
}
function evidence(factId?: number) {
  router.push({
    path: '/graph/evidence',
    query: {
      entity: entity.value!.id,
      fact: String(factId ?? linked.value[0]?.id ?? ''),
      run: run.value?.id,
      return: route.fullPath,
    },
  })
}
function browse() {
  if (entity.value) {
    visual.selectedId = entity.value.id
    router.push({ path: '/graph', query: { entity: entity.value.id, run: run.value?.id } })
  }
}
watch(
  () => route.params.id,
  () => {
    tab.value = 'properties'
  },
)
</script>

<template>
  <div class="page">
    <PageHeader
      :title="name"
      :description="entity?.iri"
      :back="back"
      :eyebrow="entity ? typeLabel(entity.type, locale) : t('p.visual.entities.title')"
      ><template v-if="entity"
        ><Button variant="outline" @click="browse"
          ><Network />{{ t('p.visual.entity.graph') }}</Button
        ><Button @click="evidence()"
          ><FileSearch />{{ t('p.visual.entity.evidence') }}</Button
        ></template
      ></PageHeader
    >
    <StateSurface :empty="!entity"
      ><template v-if="entity"
        ><div class="entity-summary">
          <div class="icon-box"><Network :size="24" /></div>
          <div>
            <strong class="mono">{{ entity.id }}</strong>
            <p class="muted">{{ t('p.visual.entity.identityHint') }}</p>
          </div>
          <span class="spacer" /><StatusBadge
            :status="entity.id === 'EMP-001' ? 'VIOLATION' : 'PASS'"
          />
        </div>
        <div v-if="entity.id === 'EMP-001'" class="callout warning">
          {{ t('p.visual.entity.qualityHint')
          }}<button
            class="link-button"
            @click="router.push({ path: '/graph/reports', query: { entity: entity.id } })"
          >
            {{ t('p.visual.entity.viewQuality') }}
          </button>
        </div>
        <nav class="tabs">
          <button
            v-for="key in ['properties', 'relations', 'provenance']"
            :key="key"
            class="tab"
            :class="{ active: tab === key }"
            @click="tab = key"
          >
            {{ t(`p.visual.entity.${key}`) }}
          </button>
        </nav>
        <div v-if="tab === 'properties'" class="panel">
          <h2 class="section-title">{{ t('p.visual.entity.properties') }}</h2>
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>{{ t('p.visual.entity.property') }}</th>
                  <th>{{ t('p.visual.entity.value') }}</th>
                  <th>{{ t('p.visual.entity.datatype') }}</th>
                  <th>{{ t('p.visual.entity.trace') }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="property in properties" :key="property.key">
                  <td class="mono">{{ property.key }}</td>
                  <td :class="{ mono: property.key !== 'name' }">{{ value(property.value) }}</td>
                  <td class="mono muted">{{ property.type }}</td>
                  <td>
                    <Button
                      v-if="
                        entity.id === SAMPLE.employeeId &&
                        [
                          'employee_id',
                          'name',
                          'email',
                          'department_id',
                          'hire_date',
                          'active',
                        ].includes(property.key)
                      "
                      variant="link"
                      size="sm"
                      @click="
                        router.push({
                          path: '/graph/evidence',
                          query: {
                            entity: entity.id,
                            field: property.key,
                            return: route.fullPath,
                            run: run?.id,
                          },
                        })
                      "
                      >{{ t('p.visual.entity.viewSource') }}<ArrowUpRight /></Button
                    ><span v-else class="muted">{{ t('p.visual.entity.noFieldTrace') }}</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
        <div v-else-if="tab === 'relations'" class="panel">
          <h2 class="section-title">{{ t('p.visual.entity.relations') }}</h2>
          <div v-if="!linked.length" class="empty-surface">
            {{ t('p.visual.entity.noRelations') }}
          </div>
          <div v-for="fact in linked" :key="fact.id" class="relation-row">
            <span class="mono muted">{{ t('p.visual.graph.factId', { id: fact.id }) }}</span
            ><strong>{{ t(`p.visual.relations.${fact.relation}`) }}</strong
            ><button
              class="link-button"
              @click="
                router.push({
                  path: `/graph/entities/${fact.source === entity.id ? fact.target : fact.source}`,
                  query: { return: route.fullPath },
                })
              "
            >
              {{
                t(
                  `p.visual.names.${entityById(fact.source === entity.id ? fact.target : fact.source)!.nameKey}`,
                )
              }}</button
            ><Button variant="outline" size="sm" @click="evidence(fact.id)">{{
              t('p.visual.entity.evidence')
            }}</Button>
          </div>
        </div>
        <div v-else class="provenance-grid">
          <section class="panel">
            <h2 class="section-title">{{ t('p.visual.entity.provenance') }}</h2>
            <dl class="detail-grid">
              <div class="detail-item">
                <dt>{{ t('p.visual.entity.run') }}</dt>
                <dd>
                  <button
                    class="link-button mono"
                    @click="
                      router.push({
                        path: '/extraction/runs',
                        query: { run: run?.id ?? SAMPLE.runId },
                      })
                    "
                  >
                    {{ run?.id ?? SAMPLE.runId }}
                  </button>
                </dd>
              </div>
              <div class="detail-item">
                <dt>{{ t('p.visual.entity.source') }}</dt>
                <dd class="mono">{{ SAMPLE.sourceId }}</dd>
              </div>
              <div class="detail-item">
                <dt>{{ t('p.visual.entity.rowKey') }}</dt>
                <dd class="mono">{{ entity.id }}</dd>
              </div>
            </dl>
            <Button variant="link" @click="evidence()"
              >{{ t('p.visual.entity.fullTrace') }}<ArrowUpRight
            /></Button>
          </section>
          <section class="panel">
            <h2 class="section-title">{{ t('p.visual.entity.frozenVersions') }}</h2>
            <p class="muted">{{ t('p.visual.entity.frozenHint') }}</p>
            <dl class="detail-grid">
              <div class="detail-item">
                <dt>{{ t('p.visual.entity.ontology') }}</dt>
                <dd>
                  <button
                    class="link-button mono"
                    @click="
                      router.push({
                        path: '/ontology/designer',
                        query: {
                          id: run?.revision.ontologyId ?? SAMPLE.ontologyId,
                          version: run?.revision.ontologyVersion ?? SAMPLE.ontologyVersion,
                        },
                      })
                    "
                  >
                    {{ run?.revision.ontologyId ?? SAMPLE.ontologyId }} ·
                    {{ run?.revision.ontologyVersion ?? SAMPLE.ontologyVersion }}
                  </button>
                </dd>
              </div>
              <div class="detail-item">
                <dt>{{ t('p.visual.entity.mapping') }}</dt>
                <dd>
                  <button
                    class="link-button mono"
                    @click="
                      router.push({
                        path: '/extraction',
                        query: {
                          mapping: run?.revision.id ?? SAMPLE.mappingId,
                          version: run?.revision.version ?? SAMPLE.mappingVersion,
                        },
                      })
                    "
                  >
                    {{ run?.revision.id ?? SAMPLE.mappingId }} ·
                    {{ run?.revision.version ?? SAMPLE.mappingVersion }}
                  </button>
                </dd>
              </div>
            </dl>
          </section>
        </div>
      </template></StateSurface
    >
  </div>
</template>

<style scoped>
.entity-summary {
  display: flex;
  gap: 16px;
  align-items: center;
  margin: 8px 0 24px;
}
.entity-summary p {
  margin: 5px 0 0;
}
.spacer {
  flex: 1;
}
.relation-row {
  display: flex;
  align-items: center;
  gap: 18px;
  padding: 18px 0;
  border-bottom: 1px solid var(--border-default);
  flex-wrap: wrap;
}
.relation-row .link-button {
  flex: 1;
  text-align: left;
}
.provenance-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 20px;
}
.data-table {
  min-width: 650px;
}
.data-table td {
  overflow-wrap: anywhere;
}
.detail-item dd {
  overflow-wrap: anywhere;
}
@media (max-width: 800px) {
  .provenance-grid {
    grid-template-columns: 1fr;
  }
}
</style>
