import { expect, test } from '@playwright/test'

test('открытие приложения', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'VtM V20 Companion' })).toBeVisible()
})
