import { expect, test } from '@playwright/test'

test('результат перед модификаторами и окраска гранёных d10', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Бросок d10' }).click()
  await page.getByRole('checkbox', { name: 'Использовать ручную формулу' }).check()
  await page.getByLabel('Ручная формула или пул').fill('4')
  await page.getByLabel('Сложность').fill('6')
  await page.evaluate(() => {
    const values = [0.01, 0.21, 0.61, 0.99]
    let index = 0
    Math.random = () => values[index++ % values.length]
  })
  await page.getByRole('button', { name: 'Бросить 4d10' }).click()
  const dice = page.getByRole('group', { name: 'Брошенные кубики' })
  await expect(dice.getByRole('img')).toHaveCount(4)
  await expect(dice.getByRole('img', { name: '1 — единица' })).toHaveClass(/d10-one/)
  await expect(dice.getByRole('img', { name: '3 — неуспех' })).toHaveClass(/d10-failure/)
  await expect(dice.getByRole('img', { name: '7 — успех' })).toHaveClass(/d10-success/)
  await expect(dice.getByRole('img', { name: '10 — отменённый успех' })).toHaveClass(
    /d10-cancelled/,
  )
  await expect(
    dice.getByRole('img', { name: '10 — отменённый успех' }).locator('.d10-value'),
  ).toHaveCSS('text-decoration-line', 'line-through')
  await expect(page.locator('.roll-action')).toContainText('1 успехов')
  const summary = page.locator('.roll-action-row .roll-summary')
  await expect(summary).toHaveText('1 успехов')
  expect(
    await summary.evaluate((el) => {
      const row = el.parentElement!
      const button = row.querySelector('button')!
      return (
        el.getBoundingClientRect().left >= button.getBoundingClientRect().right &&
        parseFloat(getComputedStyle(el).fontSize) === 2 * parseFloat(getComputedStyle(row).fontSize)
      )
    }),
  ).toBe(true)
  expect(
    await page.locator('.roll-action').evaluate((el) => el.getBoundingClientRect().bottom),
  ).toBeLessThanOrEqual(
    await page.locator('.calc').evaluate((el) => el.getBoundingClientRect().top),
  )
  await page.locator('dialog').screenshot({ path: 'test-results/dice-display.png' })
})

test('специализации, отмена десятки и дополнительная единица на мобильном экране', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await page.getByRole('button', { name: 'Редактировать', exact: true }).click()
  await page.getByRole('button', { name: 'Восприятие 4', exact: true }).click()
  await page.getByRole('button', { name: 'Бдительность 4', exact: true }).click()
  await page.getByLabel('Специализация: Восприятие', { exact: true }).fill('Острый слух')
  await page.getByLabel('Специализация: Бдительность', { exact: true }).fill('Подслушивание')
  await expect(page.getByText('Сохранено локально')).toBeVisible()
  await page.getByRole('button', { name: 'Готово', exact: true }).click()
  await page.getByRole('button', { name: 'Бросок d10' }).click()
  const first = page.getByRole('checkbox', { name: /Острый слух/ })
  const second = page.getByRole('checkbox', { name: /Подслушивание/ })
  await expect(first).not.toBeChecked()
  await expect(second).not.toBeChecked()
  await first.check()
  await second.check()
  await page.evaluate(() => {
    const values = [0.99, 0.01, 0.99, 0.59, 0.59, 0.59, 0.59, 0.59, 0.01]
    Math.random = () => values.shift() ?? 0.01
  })
  await page.getByRole('button', { name: 'Бросить 8d10' }).click()
  await expect(page.getByRole('img', { name: '10 — отменённый успех' })).toBeVisible()
  await expect(page.getByRole('img', { name: '10 — активная десятка' })).toBeVisible()
  await expect(page.getByRole('img', { name: '1 — единица без штрафа' })).toBeVisible()
  await expect(page.locator('.roll-summary')).toHaveText('6 успехов')
  await page.getByRole('button', { name: 'Закрыть', exact: true }).click()
  await page.getByRole('button', { name: '⚙ Настройки' }).click()
  await expect(page.getByRole('img', { name: '10 — отменённый успех' })).toBeVisible()
  await expect(page.getByRole('img', { name: '1 — единица без штрафа' })).toBeVisible()
})
