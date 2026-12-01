import { expect, test } from './component'

const report = {
  report_id: 1,
  scope: 'ontology',
  target_id: 3,
  target_revision: 2,
  summary: { pass: 1, violation: 1, na: 1, not_run: 1 },
}
const results = ['PASS', 'VIOLATION', 'NA', 'NOT_RUN'].map((state, index) => ({
  check_code: `A0${index + 1}`,
  state,
  message: null,
}))

test('test_validation_dom_keeps_four_states_and_emits_keyboard_close', async ({
  page,
  component,
}) => {
  await component.mount('validation')
  await component.update({ report, results })
  await expect(page.locator('.check-tag')).toHaveText(['Pass', 'Violation', 'N/A', 'Not Run'])
  await expect(page.locator('.validation-summary')).toHaveText(
    'Pass 1 · Violation 1 · N/A 1 · Not run 1',
  )
  const close = page.getByRole('button', { name: 'Close', exact: true })
  await close.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByTestId('closed')).toHaveText('1')
  await expect(page.getByRole('listitem')).toHaveCount(4)

  await component.update({
    report: { ...report, report_id: 2, summary: { pass: 0, violation: 0, na: 0, not_run: 2 } },
    results: [
      { check_code: 'A99', state: 'NOT_RUN', message: 'unavailable' },
      { check_code: 'A99', state: 'NOT_RUN', message: 'pending' },
    ],
  })
  await expect(page.getByRole('listitem')).toHaveCount(2)
  await expect(page.locator('.check-tag')).toHaveText(['Not Run', 'Not Run'])
  await expect(page.locator('.check-name')).toHaveText(['A99', 'A99'])
  await expect(page.locator('.check-msg')).toHaveText(['unavailable', 'pending'])
})

test('test_validation_loading_error_and_clear_do_not_show_a_pass', async ({ page, component }) => {
  await component.mount('validation')
  await component.update({ loading: true })
  await expect(page.locator('.validation').getByRole('status')).toBeVisible()
  await expect(page.getByRole('listitem')).toHaveCount(0)
  await component.update({ report, results, error: 'binding mismatch' })
  await expect(page.getByRole('alert')).toHaveText('binding mismatch')
  await expect(page.getByRole('listitem')).toHaveCount(0)
  await component.update({ report: null, results: [], error: '', loading: false })
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect(page.locator('.validation-summary')).toHaveCount(0)
  await expect(page.getByRole('listitem')).toHaveCount(0)
})
