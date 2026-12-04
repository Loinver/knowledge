<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { onBeforeRouteUpdate } from 'vue-router'

import { knowledgeApi, type KnowledgeBase } from '@/api/knowledge'
import type { FormInst, FormRules } from '@/components/ui'
import {
  FormActions,
  FormContainer,
  FormField,
  FormSection,
  SheetForm,
  UiAlert,
  UiButton,
  UiInput,
} from '@/components/ui'
import { useDraftGuard } from '@/composables/useDraftGuard'
import { useOwnedMutation } from '@/composables/useOwnedMutation'
import { useAuthStore } from '@/stores/auth'

import { useKnowledgeMessage } from '../composables/useKnowledge'

const props = defineProps<{ show: boolean; base?: KnowledgeBase | null }>()
const emit = defineEmits<{ 'update:show': [value: boolean]; saved: [value: KnowledgeBase] }>()
const { t } = useI18n()
const auth = useAuthStore()
const canWrite = computed(() => ['ADMIN', 'EDITOR'].includes(auth.user?.role ?? ''))
const { message } = useKnowledgeMessage()
const open = ref(false)
const form = ref({ name: '', description: '' })
const formRef = ref<FormInst | null>(null)
const target = shallowRef<KnowledgeBase | null>(null)
const conflict = ref(false)
const latest = shallowRef<KnowledgeBase | null>(null)
const session = ref(0)
watch(
  () => [props.show, props.base?.id ?? null] as const,
  ([show, id], previous) => {
    if (previous && previous[0] === show && previous[1] === id) return
    session.value++
    conflict.value = false
    latest.value = null
    if (show) {
      target.value = props.base ? { ...props.base } : null
      form.value = { name: target.value?.name ?? '', description: target.value?.description ?? '' }
    }
    open.value = show
  },
  { immediate: true, flush: 'sync' },
)
watch(open, (show) => emit('update:show', show))
const guarded = useDraftGuard(
  open,
  () => form.value,
  () => true,
  () => session.value,
  { busy: () => busy.value || refreshing.value },
)
const { busy, error, run } = useOwnedMutation(
  () => [open.value, session.value, target.value?.id, target.value?.revision, canWrite.value],
  (error) =>
    error instanceof Error && ['FORM_INVALID', 'FORM_CONTEXT_CHANGED'].includes(error.message)
      ? ''
      : message(error),
)
const {
  busy: refreshing,
  error: refreshError,
  run: readLatest,
} = useOwnedMutation(() => [open.value, session.value, target.value?.id, canWrite.value], message)
async function refreshLatest() {
  const current = target.value
  if (!current || !open.value || busy.value || refreshing.value) return
  conflict.value = true
  latest.value = null
  const result = await readLatest((signal) => knowledgeApi.get(current.id, signal))
  if (result?.id === current.id) latest.value = result
}
function confirmLatest() {
  if (!latest.value || latest.value.archived || refreshing.value || !canWrite.value) return
  target.value = { ...latest.value }
  latest.value = null
  conflict.value = false
}
const visible = computed({
  get: () => guarded.value,
  set: (value: boolean) => {
    if (!busy.value) guarded.value = value
  },
})
const rules = computed<FormRules>(() => ({
  name: [
    { required: true, message: t('common.required') },
    { max: 200, message: t('ds.form.maxLength', { max: 200 }) },
  ],
  description: { max: 4000, message: t('ds.form.maxLength', { max: 4000 }) },
}))
onBeforeRouteUpdate((to, from) => {
  if (to.params.id !== from.params.id) {
    visible.value = false
    return !open.value
  }
  return true
})
async function save() {
  if (
    !canWrite.value ||
    busy.value ||
    refreshing.value ||
    conflict.value ||
    target.value?.archived ||
    !open.value ||
    !formRef.value
  )
    return
  const payload = { name: form.value.name.trim(), description: form.value.description }
  const current = target.value
  const result = await run(async (signal) => {
    await formRef.value!.validate()
    if (signal.aborted || !canWrite.value) throw new Error('FORM_CONTEXT_CHANGED')
    try {
      return await (current
        ? knowledgeApi.update(current.id, payload, current.revision, signal)
        : knowledgeApi.create(payload, signal))
    } catch (cause) {
      if (!signal.aborted && (cause as { code?: string })?.code === 'KG.REVISION_CONFLICT')
        conflict.value = true
      throw cause
    }
  })
  if (result) {
    open.value = false
    emit('saved', result)
  }
}
</script>
<template>
  <SheetForm
    v-model:show="visible"
    width="min(480px,100vw)"
    :title="t(target ? 'kb.edit' : 'kb.create')"
    :submitting="busy"
  >
    <div class="kb-stack kb-inspector-content">
      <UiAlert type="info">{{ t('kb.globalAccess') }}</UiAlert>
      <UiAlert v-if="error" type="error" role="alert">{{ error }}</UiAlert>
      <UiButton v-if="conflict" :loading="refreshing" :disabled="busy" @click="refreshLatest">{{
        t('kb.readLatestKeepDraft')
      }}</UiButton>
      <UiAlert v-if="refreshError" type="error" role="alert">{{ refreshError }}</UiAlert>
      <div v-if="latest" class="kb-panel kb-stack">
        <UiAlert type="warning">{{ t('kb.reviewLatest', { revision: latest.revision }) }}</UiAlert>
        <dl>
          <dt>{{ t('kb.name') }}</dt>
          <dd>{{ latest.name }}</dd>
          <dt>{{ t('kb.description') }}</dt>
          <dd>{{ latest.description || t('common.noneValue') }}</dd>
        </dl>
        <UiAlert v-if="latest.archived" type="warning">{{ t('kb.archivedNotice') }}</UiAlert>
        <UiButton :disabled="latest.archived || !canWrite || refreshing" @click="confirmLatest">{{
          t('kb.confirmLatest')
        }}</UiButton>
      </div>
      <FormContainer
        id="kb-editor-form"
        ref="formRef"
        :model="form"
        :rules="rules"
        :disabled="busy || refreshing || !canWrite || target?.archived"
        @submit="save"
      >
        <FormSection :title="t('kb.detail')">
          <FormField path="name" :label="t('kb.name')" required>
            <UiInput v-model:value="form.name" :maxlength="200" />
          </FormField>
          <FormField path="description" :label="t('kb.description')">
            <UiInput
              v-model:value="form.description"
              type="textarea"
              :maxlength="4000"
              :autosize="{ minRows: 4, maxRows: 10 }"
            />
          </FormField>
        </FormSection>
      </FormContainer>
    </div>
    <template #actions
      ><FormActions :submitting="busy">
        <UiButton :disabled="busy" @click="visible = false">{{ t('common.cancel') }}</UiButton>
        <UiButton
          type="primary"
          attr-type="submit"
          form="kb-editor-form"
          :disabled="!canWrite || conflict || refreshing || target?.archived"
          :loading="busy"
          >{{ t('common.save') }}</UiButton
        >
      </FormActions></template
    >
  </SheetForm>
</template>
