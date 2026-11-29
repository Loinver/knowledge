<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'

import Badge from '../components/Badge.vue'
import Icon from '../components/Icon.vue'
import type { DataMode } from '../data'

defineProps<{ canWrite: boolean; dataMode: DataMode }>()
const emit = defineEmits<{ notify: [message: string] }>()
const { t } = useI18n()
const query = ref('')
const selectedId = ref('validity')
const checked = ref(false)
const rules = [
  { key: 'validity', language: 'SHACL', mode: 'AUTO', revision: 2, source: 'ENTERPRISE' },
  { key: 'identifier', language: 'SHACL', mode: 'AUTO', revision: 3, source: 'ENTERPRISE' },
  { key: 'relationship', language: 'SPARQL', mode: 'AUTO', revision: 1, source: 'ENTERPRISE' },
  { key: 'definition', language: 'TEXT', mode: 'MANUAL', revision: 1, source: 'ENTERPRISE' },
  { key: 'inference', language: 'TEXT', mode: 'MANUAL', revision: 1, source: 'ENTERPRISE' },
]
const rule = computed(() => rules.find((item) => item.key === selectedId.value)!)
const visible = computed(() =>
  rules.filter((item) => t(`governance.rule${item.key}`).includes(query.value)),
)
const expressions = ref<Record<string, string>>({
  validity:
    'ex:SupplierReviewShape\n  a sh:NodeShape ;\n  sh:targetClass ex:SupplierQualificationReview ;\n  sh:property [\n    sh:path ex:validUntil ;\n    sh:datatype xsd:date ;\n    sh:greaterThanOrEquals ex:reviewDate\n  ] .',
  identifier:
    'ex:IdentifierShape\n  a sh:NodeShape ;\n  sh:targetClass ex:Company ;\n  sh:nodeKind sh:IRI ;\n  sh:pattern "^https://example[.]org/enterprise/" .',
  relationship:
    'SELECT ?participation\nWHERE {\n  ?participation a ex:ProjectParticipation .\n  FILTER NOT EXISTS {\n    ?participation ex:project ?project ;\n      ex:employee ?employee .\n  }\n}',
})
const expression = computed({
  get: () =>
    expressions.value[rule.value.key] ||
    t(
      rule.value.key === 'definition'
        ? 'governance.manualDefinition'
        : 'governance.manualInference',
    ),
  set: (value) => {
    expressions.value[rule.value.key] = value
  },
})
const examples = computed(() =>
  rule.value.key === 'validity'
    ? [
        { field: t('governance.reviewDate'), positive: '2026-11-27', negative: '2026-11-27' },
        { field: t('governance.validUntil'), positive: '2027-11-26', negative: '2026-10-01' },
      ]
    : rule.value.key === 'identifier'
      ? [
          {
            field: 'IRI',
            positive: 'https://example.org/enterprise/Company/1001',
            negative: 'enterprise/Company/1001',
          },
        ]
      : rule.value.key === 'relationship'
        ? [
            { field: 'project_id', positive: '401', negative: '401' },
            { field: 'employee_id', positive: '101', negative: 'NULL' },
          ]
        : [
            {
              field: t('asset.definition'),
              positive: t('governance.positiveDescription'),
              negative: t('governance.negativeDescription'),
            },
          ],
)
watch(selectedId, () => {
  checked.value = false
})
function checkExamples() {
  checked.value = true
  emit('notify', t('governance.exampleBoundary'))
}
</script>
<template>
  <section class="governance-page page-scroll">
    <header class="page-heading">
      <div>
        <div class="eyebrow">{{ t('governance.eyebrow') }}</div>
        <h1>{{ t('page.governance') }}</h1>
        <p>{{ t('governance.subtitle') }}</p>
      </div>
      <button
        class="button button-primary"
        :disabled="!canWrite"
        @click="$emit('notify', t('prototype.localOnly'))"
      >
        <Icon name="plus" :size="16" />{{ t('governance.create') }}
      </button>
    </header>
    <div v-if="dataMode === 'REFERENCE'" class="state-surface">
      <div class="state-icon"><Icon name="governance" :size="28" /></div>
      <h2>{{ t('governance.referenceEmpty') }}</h2>
      <p>{{ t('governance.referenceEmptyHint') }}</p>
    </div>
    <div v-else class="governance-workspace">
      <aside class="rule-index panel">
        <div class="asset-filters">
          <label class="search-input"
            ><Icon name="search" :size="16" /><span class="sr-only">{{
              t('governance.search')
            }}</span
            ><input v-model="query" :placeholder="t('governance.search')"
          /></label>
        </div>
        <div class="pool-section-label">
          <span>{{ t('governance.enterpriseRules') }}</span
          ><span class="mono">{{ rules.length }}</span>
        </div>
        <button
          v-for="item in visible"
          :key="item.key"
          class="rule-list-item"
          :class="{ selected: selectedId === item.key }"
          @click="selectedId = item.key"
        >
          <span class="rule-glyph"
            ><Icon :name="item.mode === 'AUTO' ? 'code' : 'book'" :size="18" /></span
          ><span
            ><strong>{{ t(`governance.rule${item.key}`) }}</strong
            ><small class="mono">{{ item.language }} · {{ `r${item.revision}` }}</small></span
          ><Badge :code="item.mode === 'AUTO' ? 'CONFIGURED' : 'MANUAL'" :dot="false" />
        </button>
        <p class="rule-index-note">{{ t('governance.sourceScope') }}</p>
      </aside>
      <div class="rule-detail panel">
        <header class="rule-detail-heading">
          <div>
            <div class="eyebrow">{{ t('governance.enterpriseRule') }}</div>
            <h2>{{ t(`governance.rule${rule.key}`) }}</h2>
            <div class="rule-identity-line">
              <code>{{ `RULE-${rule.key.toUpperCase()}` }}</code
              ><span>{{ t('governance.workingBasedOn', { revision: rule.revision }) }}</span
              ><Badge code="DRAFT" />
            </div>
          </div>
          <button
            class="button"
            :disabled="!canWrite"
            @click="$emit('notify', t('governance.savedBoundary'))"
          >
            {{ t('governance.save') }}
          </button>
        </header>
        <div class="rule-source-context">
          <Icon name="book" :size="19" /><span
            ><strong>{{ t('governance.basis') }}</strong
            ><small>{{ t('governance.basisHint') }}</small></span
          ><Badge code="ENTERPRISE" :dot="false" />
        </div>
        <div class="rule-editor-grid">
          <section class="rule-expression">
            <div class="section-title-line">
              <h3>{{ t('governance.expression') }}</h3>
              <span class="code-language mono">{{ rule.language }}</span>
            </div>
            <label class="sr-only" for="rule-expression">{{ t('governance.expression') }}</label
            ><textarea
              id="rule-expression"
              v-model="expression"
              class="expression-editor mono"
              spellcheck="false"
              :readonly="!canWrite || rule.mode !== 'AUTO'"
              @input="checked = false"
            ></textarea>
            <div class="rule-execution-note">
              <Icon :name="rule.mode === 'AUTO' ? 'code' : 'clock'" :size="17" /><span>{{
                t(rule.mode === 'AUTO' ? 'governance.executionHint' : 'governance.manualHint')
              }}</span>
            </div>
          </section>
          <section class="rule-examples">
            <header class="section-title-line">
              <h3>{{ t('governance.examples') }}</h3>
              <button class="text-button" :disabled="rule.mode !== 'AUTO'" @click="checkExamples">
                {{ t('governance.checkExamples') }}<Icon name="arrow" :size="14" />
              </button>
            </header>
            <div class="rule-example">
              <div>
                <strong>{{ t('governance.positive') }}</strong
                ><Badge :code="checked ? 'PASS' : 'NOT_RUN'" :dot="false" />
              </div>
              <dl>
                <template v-for="example in examples" :key="example.field"
                  ><dt class="mono">{{ example.field }}</dt>
                  <dd class="mono">{{ example.positive }}</dd></template
                >
              </dl>
            </div>
            <div class="rule-example negative-example">
              <div>
                <strong>{{ t('governance.negative') }}</strong
                ><Badge :code="checked ? 'VIOLATION' : 'NOT_RUN'" :dot="false" />
              </div>
              <dl>
                <template v-for="example in examples" :key="example.field"
                  ><dt class="mono">{{ example.field }}</dt>
                  <dd class="mono">{{ example.negative }}</dd></template
                >
              </dl>
            </div>
            <p class="inspector-note">{{ t('governance.exampleBoundary') }}</p>
          </section>
        </div>
        <div class="rule-usage">
          <Icon name="modeling" :size="19" /><span
            ><strong>{{ t('governance.references') }}</strong
            ><small>{{ t('governance.referencesHint') }}</small></span
          ><span class="mono">{{
            t('governance.referenceVersion', { revision: rule.revision })
          }}</span>
        </div>
      </div>
    </div>
  </section>
</template>
