<script setup lang="ts">
import { onBeforeMount, onUnmounted, watch } from 'vue'
import { useI18n } from 'vue-i18n'

import { UiButton, UiDrawer } from '@/components/ui'
import { useUiStore } from '@/stores/ui'

import AssetIdentity from './AssetIdentity.vue'

const props = defineProps<{
  label: string
  name: string
  iri: string
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED'
  revision: number
}>()
defineEmits<{ close: []; open: [] }>()
const { t } = useI18n()
const ui = useUiStore()
let origin: HTMLElement | null = null
function rememberOrigin() {
  const active = document.activeElement
  if (
    active instanceof HTMLElement &&
    active !== document.body &&
    !active.closest('.asset-inspector')
  )
    origin = active
}
onBeforeMount(rememberOrigin)
watch(() => props.iri, rememberOrigin, { flush: 'sync' })
onUnmounted(() => {
  if (origin?.isConnected) origin.focus()
})
</script>

<template>
  <component
    :is="ui.narrow ? UiDrawer : 'aside'"
    :show="ui.narrow"
    width="min(420px, 100vw)"
    class="asset-inspector"
    :aria-label="t('assetWorkbench.inspector')"
    @update:show="!$event && $emit('close')"
  >
    <header class="inspector-heading">
      <span>{{ t('assetWorkbench.inspector') }}</span>
      <UiButton size="small" quaternary @click="$emit('close')">{{ t('common.close') }}</UiButton>
    </header>
    <div class="inspector-body">
      <div class="inspector-identity">
        <h2>{{ label }}</h2>
        <AssetIdentity :name="name" :iri="iri" :status="status" :revision="revision" />
        <p>
          {{
            t(
              status === 'PUBLISHED'
                ? 'assetStudio.publishedVersion'
                : status === 'DRAFT'
                  ? revision > 0
                    ? 'assetWorkbench.workingRevision'
                    : 'assetWorkbench.newDraft'
                  : 'resourceStatus.ARCHIVED',
              { revision },
            )
          }}
        </p>
      </div>
      <div class="inspector-content"><slot /></div>
    </div>
    <footer class="inspector-footer">
      <UiButton type="primary" @click="$emit('open')">{{
        t('assetWorkbench.fullDetail')
      }}</UiButton>
      <slot name="actions" />
    </footer>
  </component>
</template>

<style scoped>
.asset-inspector {
  display: flex;
  flex-direction: column;
  min-width: 0;
  border: 1px solid var(--border-muted);
  border-radius: var(--radius-panel);
  background: var(--surface-panel);
  align-self: start;
  overflow: hidden;
}
.inspector-body {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
}
.inspector-heading,
.inspector-footer {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 12px 16px;
}
.inspector-heading {
  border-bottom: 1px solid var(--border-muted);
  color: var(--foreground-muted);
  font-size: 12px;
}
.inspector-identity {
  flex: none;
  padding: 16px;
  border-bottom: 1px solid var(--border-muted);
  background: var(--surface-panel);
}
h2 {
  margin: 0 0 12px;
  font-size: var(--font-h2);
  overflow-wrap: anywhere;
}
p {
  margin: 12px 0 0;
  color: var(--foreground-muted);
  font-size: 12px;
  line-height: 1.7;
}
.inspector-content {
  min-height: 0;
  padding: 0 16px 12px;
  overflow-wrap: anywhere;
}
.inspector-footer {
  border-top: 1px solid var(--border-muted);
  flex-wrap: wrap;
}
</style>
