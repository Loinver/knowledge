import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'

import { compileStyle, parse } from '@vue/compiler-sfc'
import { renderToString } from '@vue/server-renderer'
import { createSSRApp, h } from 'vue'
import { createI18n } from 'vue-i18n'

import { load } from '../../../views/knowledge/__tests__/c4-render-harness.mjs'

async function fieldHtml(props) {
  const { default: Field } = await load('components/business/FormField.vue')
  const app = createSSRApp({
    render: () =>
      h(Field, props, {
        default: (attributes) =>
          h('input', {
            id: attributes.id,
            'aria-labelledby': attributes.ariaLabelledby,
            'aria-describedby': attributes.ariaDescribedby,
            'aria-invalid': attributes.ariaInvalid,
            disabled: attributes.disabled,
            value: '001',
          }),
      }),
  })
  app.use(
    createI18n({
      legacy: false,
      locale: 'en',
      messages: { en: { common: { required: 'Required' } } },
    }),
  )
  return renderToString(app)
}

test('long labels and feedback retain their full text and native control associations', async () => {
  const label = 'LongUnbrokenFieldLabel'.repeat(8)
  const help = 'https://example.org/field/'.repeat(10)
  const error = 'InvalidValue'.repeat(12)
  const helped = await fieldHtml({ label, help, labelFor: 'test-field', required: true })
  assert.ok(helped.includes(label))
  assert.ok(helped.includes(help))
  assert.match(helped, /for="test-field"/)
  assert.match(helped, /id="test-field"/)
  assert.match(helped, /value="001"/)
  const helpId = helped.match(/aria-describedby="([^"]+)"/)[1]
  assert.ok(helped.includes(`id="${helpId}"`))
  const failed = await fieldHtml({ label, help, error, showFeedback: false })
  assert.ok(failed.includes(error))
  assert.ok(!failed.includes(help))
  assert.match(failed, /role="alert"/)
  assert.match(failed, /aria-invalid="true"/)
  const errorId = failed.match(/aria-describedby="([^"]+)"/)[1]
  assert.ok(failed.includes(`id="${errorId}"`))
})

test('reserved feedback is opt-in and silent until real help or an error is available', async () => {
  const ordinary = await fieldHtml({ label: 'Name' })
  assert.doesNotMatch(ordinary, /ui-field-feedback-space/)
  const reserved = await fieldHtml({ label: 'Name', reserveFeedback: true })
  assert.match(reserved, /class="ui-field-feedback-space" aria-hidden="true"/)
  assert.doesNotMatch(reserved, /aria-describedby|role="alert"/)
  const error = await fieldHtml({ label: 'Name', reserveFeedback: true, error: 'Required' })
  assert.doesNotMatch(error, /ui-field-feedback-space/)
  assert.match(error, /role="alert"/)
  assert.match(error, /aria-describedby="error-/)
  const help = await fieldHtml({ label: 'Name', reserveFeedback: true, help: 'Guidance' })
  assert.doesNotMatch(help, /ui-field-feedback-space/)
  assert.match(help, /Guidance/)
  const hidden = await fieldHtml({ label: 'Name', reserveFeedback: true, showFeedback: false })
  assert.doesNotMatch(hidden, /ui-field-feedback-space/)
})

test('form actions preserve slot order, disabled buttons and external form submission', async () => {
  const { default: Actions } = await load('components/business/FormActions.vue')
  const html = await renderToString(
    createSSRApp({
      render: () =>
        h(Actions, { submitting: true }, () => [
          h('button', { type: 'button', disabled: true }, 'Cancel'),
          h('button', { type: 'submit', form: 'example-form' }, 'Save'),
        ]),
    }),
  )
  assert.match(html, /aria-busy="true"/)
  assert.match(html, /type="button" disabled/)
  assert.match(html, /type="submit" form="example-form"/)
  assert.ok(html.indexOf('Cancel') < html.indexOf('Save'))
})

test('all six form wrappers compile their actual imports and scoped or portal styles', async () => {
  for (const name of [
    'FormContainer',
    'FormField',
    'FormSection',
    'FormActions',
    'DialogForm',
    'SheetForm',
  ]) {
    const filename = new URL(`../${name}.vue`, import.meta.url).pathname
    const { descriptor, errors } = parse(await readFile(filename, 'utf8'), { filename })
    assert.deepEqual(errors, [], name)
    for (const style of descriptor.styles) {
      const result = compileStyle({
        filename,
        source: style.content,
        id: 'data-v-form-test',
        scoped: style.scoped,
      })
      assert.deepEqual(result.errors, [], name)
    }
    assert.ok((await load(`components/business/${name}.vue`)).default, name)
  }
})
