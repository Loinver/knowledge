import { expect, test } from './component'

test('test_owned_mutation_real_dom_busy_duplicate_error_and_recovery', async ({
  page,
  component,
}) => {
  await component.mount('owned-mutation')
  const run = page.getByTestId('run')
  await run.click()
  await run.click()
  await expect(page.getByTestId('calls')).toHaveText('1')
  await expect(page.getByTestId('busy')).toHaveText('true')
  await component.settle(0, 'reject', 'fixture failure')
  await expect(page.getByTestId('error')).toHaveText('fixture failure')
  await expect(page.getByTestId('busy')).toHaveText('false')
  await run.click()
  await expect(page.getByTestId('error')).toBeEmpty()
  await component.settle(1, 'resolve', 'accepted')
  await expect(page.getByTestId('result')).toHaveText('accepted')
  await expect(page.getByTestId('busy')).toHaveText('false')
})

test('test_owned_mutation_owner_change_ignores_old_success_failure_and_cleanup', async ({
  page,
  component,
}) => {
  await component.mount('owned-mutation')
  const run = page.getByTestId('run')
  await run.click()
  await component.update({ owner: 'session-b' })
  await expect(page.getByTestId('aborted')).toHaveText('1')
  await run.click()
  await component.settle(0, 'resolve', 'obsolete')
  await expect(page.getByTestId('result')).toBeEmpty()
  await expect(page.getByTestId('busy')).toHaveText('true')
  await component.update({ owner: 'session-c' })
  await run.click()
  await component.settle(1, 'reject', 'obsolete error')
  await expect(page.getByTestId('error')).toBeEmpty()
  await expect(page.getByTestId('busy')).toHaveText('true')
  await component.settle(2, 'resolve', 'current')
  await expect(page.getByTestId('result')).toHaveText('current')
  await expect(page.getByTestId('busy')).toHaveText('false')
})

test('test_owned_mutation_unmount_aborts_callback_and_accepts_no_late_result', async ({
  page,
  component,
}) => {
  await component.mount('owned-mutation')
  await page.getByTestId('run').click()
  await component.unmount()
  await component.settle(0, 'resolve', 'late')
  await expect(page.locator('#app')).toBeEmpty()
})
