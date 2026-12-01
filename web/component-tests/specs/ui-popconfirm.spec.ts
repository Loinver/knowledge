import { expect, test } from './component'

test('test_popconfirm_props_cancel_escape_and_focus_restoration', async ({ page, component }) => {
  await component.mount('popconfirm')
  await component.update({ positiveText: 'Proceed', negativeText: 'Dismiss' })
  const trigger = page.getByTestId('trigger')
  const dialog = page.getByRole('alertdialog', { name: 'Confirm' })
  await trigger.focus()
  await page.keyboard.press('Enter')
  await expect(dialog).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Dismiss' })).toBeFocused()
  await expect(dialog.getByRole('button', { name: 'Proceed' })).toBeVisible()
  await dialog.getByRole('button', { name: 'Dismiss' }).click()
  await expect(dialog).toHaveCount(0)
  await expect(page.getByTestId('negative')).toHaveText('1')
  await expect(page.getByTestId('positive')).toHaveText('0')
  await expect(trigger).toBeFocused()
  await trigger.click()
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(trigger).toBeFocused()
})

test('test_popconfirm_disabled_prevents_open_and_actions', async ({ page, component }) => {
  await component.mount('popconfirm')
  await component.update({ disabled: true })
  await page.getByTestId('trigger').click()
  await expect(page.getByRole('alertdialog')).toHaveCount(0)
  await expect(page.getByTestId('positive')).toHaveText('0')
  await component.update({ disabled: false })
  await page.getByTestId('trigger').click()
  const dialog = page.getByRole('alertdialog')
  await expect(dialog).toBeVisible()
  await component.update({ disabled: true })
  await dialog.getByRole('button', { name: 'Confirm', exact: true }).click()
  await expect(page.getByTestId('positive')).toHaveText('0')
  await expect(dialog).toBeVisible()
})

test('test_popconfirm_async_confirm_busy_duplicate_guard_and_success', async ({
  page,
  component,
}) => {
  await component.mount('popconfirm')
  await page.getByTestId('trigger').click()
  const dialog = page.getByRole('alertdialog')
  const confirm = dialog.getByRole('button', { name: 'Confirm', exact: true })
  await confirm.click()
  await expect(confirm).toBeDisabled()
  await expect(confirm).toHaveAttribute('aria-busy', 'true')
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeDisabled()
  await confirm.evaluate((element: HTMLButtonElement) => element.click())
  await expect(page.getByTestId('positive')).toHaveText('1')
  await expect(page.getByTestId('trusted')).toHaveText('true')
  await expect(dialog).toBeVisible()
  await component.settle(0, 'resolve', true)
  await expect(dialog).toHaveCount(0)
  await expect(page.getByTestId('trigger')).toBeFocused()
})

test('test_popconfirm_false_rejection_and_retry_keep_dialog_available', async ({
  page,
  component,
}) => {
  await component.mount('popconfirm')
  await page.getByTestId('trigger').click()
  const dialog = page.getByRole('alertdialog')
  const confirm = dialog.getByRole('button', { name: 'Confirm', exact: true })
  await confirm.click()
  await component.settle(0, 'resolve', false)
  await expect(dialog).toBeVisible()
  await expect(confirm).toBeEnabled()
  await expect(dialog.getByRole('alert')).toHaveCount(0)
  await confirm.click()
  await component.settle(1, 'reject', 'fixture rejection')
  await expect(dialog.getByRole('alert')).toHaveText('The action failed. Please try again.')
  await expect(confirm).toBeEnabled()
  await confirm.click()
  await expect(dialog.getByRole('alert')).toHaveCount(0)
  await component.settle(2, 'resolve', true)
  await expect(dialog).toHaveCount(0)
})

test('test_popconfirm_async_cancel_false_and_success', async ({ page, component }) => {
  await component.mount('popconfirm')
  await component.update({ negativePending: true })
  await page.getByTestId('trigger').click()
  const dialog = page.getByRole('alertdialog')
  const cancel = dialog.getByRole('button', { name: 'Cancel' })
  await cancel.click()
  await expect(cancel).toBeDisabled()
  await component.settle(0, 'resolve', false)
  await expect(dialog).toBeVisible()
  await expect(cancel).toBeEnabled()
  await cancel.click()
  await component.settle(1, 'resolve', true)
  await expect(dialog).toHaveCount(0)
  await expect(page.getByTestId('negative')).toHaveText('2')
  await expect(page.getByTestId('positive')).toHaveText('0')
})

test('test_popconfirm_old_callback_cannot_close_reopened_dialog_or_clear_busy', async ({
  page,
  component,
}) => {
  await component.mount('popconfirm')
  const dialog = page.getByRole('alertdialog')
  const confirm = dialog.getByRole('button', { name: 'Confirm', exact: true })
  await page.getByTestId('trigger').click()
  await confirm.click()
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await page.getByTestId('trigger').click()
  await confirm.click()
  await component.settle(0, 'resolve', true)
  await expect(dialog).toBeVisible()
  await expect(confirm).toBeDisabled()
  await expect(confirm).toHaveAttribute('aria-busy', 'true')
  await component.settle(1, 'resolve', true)
  await expect(dialog).toHaveCount(0)
})

test('test_popconfirm_unmount_removes_portal_and_late_rejection_is_handled', async ({
  page,
  component,
}) => {
  await component.mount('popconfirm')
  await page.getByTestId('trigger').click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Confirm', exact: true }).click()
  await component.unmount()
  await expect(page.getByRole('alertdialog')).toHaveCount(0)
  await component.settle(0, 'reject', 'after unmount')
  await expect(page.locator('#app')).toBeEmpty()
})
