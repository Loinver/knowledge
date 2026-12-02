import { expect, test } from './component'

test('test_button_dom_props_slots_and_native_click', async ({ page, component }) => {
  await component.mount('button')
  const button = page.getByTestId('subject-button')
  await expect(button).toHaveAccessibleName('Save')
  await expect(button).toHaveAttribute('type', 'button')
  await expect(button).toHaveAttribute('data-variant', 'outline')
  await expect(button.getByTestId('icon')).toBeVisible()
  await button.click()
  await expect(page.getByTestId('clicks')).toHaveText('1')
  await expect(page.getByTestId('trusted')).toHaveText('true')
  await expect(page.getByTestId('submits')).toHaveText('0')
  await component.update({ attrType: 'submit', variant: 'destructive', size: 'large', block: true })
  await expect(button).toHaveAttribute('type', 'submit')
  await expect(button).toHaveAttribute('data-variant', 'destructive')
  await expect(button).toHaveAttribute('data-size', 'large')
  await expect(button).toHaveClass(/w-full/)
  await button.click()
  await expect(page.getByTestId('clicks')).toHaveText('2')
  await expect(page.getByTestId('submits')).toHaveText('1')
})

test('test_button_disabled_loading_block_native_activation_and_tab_focus', async ({
  page,
  component,
}) => {
  await component.mount('button')
  const button = page.getByTestId('subject-button')
  for (const props of [{ disabled: true }, { disabled: false, loading: true }]) {
    await component.update(props)
    await expect(button).toBeDisabled()
    await page.getByTestId('before').focus()
    await page.keyboard.press('Tab')
    await expect(page.getByTestId('after')).toBeFocused()
    // HTMLElement.click is a real DOM activation; native disabled buttons suppress it.
    await button.evaluate((element: HTMLButtonElement) => element.click())
    await expect(page.getByTestId('clicks')).toHaveText('0')
  }
  await expect(button).toHaveAttribute('aria-busy', 'true')
  await expect(button.locator('.ui-spinner')).toHaveAttribute('aria-hidden', 'true')
  await component.update({ loading: false })
  await expect(button).toBeEnabled()
  await expect(button).not.toHaveAttribute('aria-busy')
  await expect(button.locator('.ui-spinner')).toHaveCount(0)
  await page.getByTestId('before').focus()
  await page.keyboard.press('Tab')
  await expect(button).toBeFocused()
  await page.keyboard.press('Enter')
  await page.keyboard.press('Space')
  await expect(page.getByTestId('clicks')).toHaveText('2')
})

test('test_button_explicit_variant_overrides_legacy_aliases', async ({ page, component }) => {
  await component.mount('button')
  const button = page.getByTestId('subject-button')
  await component.update({ type: 'error' })
  await expect(button).toHaveAttribute('data-variant', 'destructive')
  await component.update({ text: true })
  await expect(button).toHaveAttribute('data-variant', 'link')
  await component.update({ variant: 'secondary' })
  await expect(button).toHaveAttribute('data-variant', 'secondary')
})
