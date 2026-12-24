import { expect, test } from '@playwright/test'

test('подписи над полями, одинаковые размеры и адаптивная сетка броска', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 })
  await page.goto('/')
  await page.getByRole('button', { name: 'Бросок d10' }).click()
  const fields = page.locator('.check-fields')
  const measure = () =>
    fields.locator('label').evaluateAll((labels) =>
      labels.map((label) => {
        const caption = label.querySelector('span')!.getBoundingClientRect()
        const input = label.querySelector('input, select')!.getBoundingClientRect()
        return {
          captionBottom: caption.bottom,
          top: input.top,
          x: input.x,
          width: input.width,
          height: input.height,
        }
      }),
    )
  await expect(fields.locator('label')).toHaveCount(4)
  const manual = page.getByRole('checkbox', { name: 'Использовать ручную формулу' })
  await expect(page.getByLabel('Ручная формула или пул')).toHaveCount(0)
  await expect(page.locator('.calc-total')).not.toContainText('Отсутствие навыка')
  await page.getByRole('combobox', { name: 'Способность', exact: true }).selectOption('etiquette')
  await expect(page.locator('.calc-total')).toContainText('Отсутствие навыка · +1 к сложности')
  await manual.check()
  await page.getByLabel('Ручная формула или пул').fill('4')
  await expect(page.locator('.calc-total')).not.toContainText('Отсутствие навыка')
  await manual.uncheck()
  await expect(page.getByLabel('Ручная формула или пул')).toHaveCount(0)
  const desktop = await measure()
  expect(desktop.every((f) => f.captionBottom <= f.top && f.height === 44)).toBe(true)
  expect(desktop[0].top).toBe(desktop[1].top)
  expect(desktop[2].top).toBe(desktop[3].top)
  expect(desktop[0].x).toBe(desktop[2].x)
  expect(desktop[1].x).toBe(desktop[3].x)
  expect(desktop[0].width).toBeCloseTo(desktop[1].width, 0)
  await page.setViewportSize({ width: 375, height: 812 })
  const mobile = await measure()
  expect(
    mobile.every(
      (f, i) =>
        f.captionBottom <= f.top && f.x === mobile[0].x && (i === 0 || f.top > mobile[i - 1].top),
    ),
  ).toBe(true)
  await page.getByRole('combobox', { name: 'Способность', exact: true }).selectOption('medicine')
  await page.getByLabel('Модификатор кубов').fill('1')
  await expect(page.getByRole('alert')).toContainText('отсутствует необходимое познание')
  await expect(page.getByRole('button', { name: 'Бросить 1d10' })).toBeDisabled()
  await page.getByRole('checkbox', { name: 'Рассказчик разрешает бросок без познания' }).check()
  await expect(page.getByRole('button', { name: 'Бросить 1d10' })).toBeEnabled()
})
