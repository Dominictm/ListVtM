import { expect, test } from '@playwright/test'

test('кровь, мораль, поколение и сохранение на планшете', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 })
  await page.goto('/')
  await expect(page.getByLabel('Активный персонаж')).toBeVisible()
  await page.getByRole('button', { name: 'Редактировать', exact: true }).click()
  await page.getByLabel('Новое поколение').selectOption('6')
  await page.getByRole('button', { name: 'Сохранить поколение' }).click()
  const blood = page.getByRole('group', { name: 'Кровь', exact: true })
  await expect(blood.getByRole('button')).toHaveCount(30)
  await blood.getByRole('button', { name: 'Кровь 24', exact: true }).click()
  await expect(blood.getByRole('button', { pressed: true })).toHaveCount(24)
  await blood.getByRole('button', { name: 'Кровь 18', exact: true }).click()
  await expect(blood.getByRole('button', { pressed: true })).toHaveCount(18)
  await blood.getByRole('button', { name: 'Кровь 18', exact: true }).click()
  await expect(blood.getByRole('button', { pressed: true })).toHaveCount(17)
  await page.getByRole('button', { name: '−1 кровь', exact: true }).click()
  await expect(blood.getByRole('button', { pressed: true })).toHaveCount(16)
  await page.getByLabel('Новое поколение').selectOption('3')
  await page.getByRole('button', { name: 'Сохранить поколение' }).click()
  await expect(page.getByLabel('Текущий запас крови')).toHaveValue('16')
  await page.getByLabel('Новое поколение').selectOption('6')
  await page.getByRole('button', { name: 'Сохранить поколение' }).click()
  await expect(blood.getByRole('button', { pressed: true })).toHaveCount(16)
  const moral = page.getByRole('group', { name: 'Рейтинг морали' })
  await moral.getByRole('button', { name: 'Рейтинг морали 5', exact: true }).click()
  await expect(moral.getByRole('button', { pressed: true })).toHaveCount(5)
  await page.getByLabel('Моральный путь').selectOption('kaina')
  await expect(page.getByRole('group', { name: 'Убеждённость' })).toBeVisible()
  await expect(moral.getByRole('button', { pressed: true })).toHaveCount(5)
  await page.getByLabel('Модификатор Столпа').fill('-1')
  await page.getByLabel('Модификатор Столпа').press('Tab')
  await expect(page.getByText('Сохранено локально')).toBeVisible()
  await page.reload()
  await expect(blood.getByRole('button', { pressed: true })).toHaveCount(16)
  await expect(moral.getByRole('button', { pressed: true })).toHaveCount(5)
  await expect(page.getByRole('heading', { name: 'Путь Каина', exact: true })).toBeVisible()
  await expect(page.getByLabel('Модификатор Столпа')).toHaveValue('-1')
  await page.setViewportSize({ width: 768, height: 1024 })
  await expect(blood.getByRole('button')).toHaveCount(30)
  await page.screenshot({ path: 'test-results/tablet-portrait.png', fullPage: true })
})

test('изолированные персонажи и временная Воля', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByLabel('Активный персонаж')).toBeVisible()
  const original = await page.getByLabel('Активный персонаж').inputValue()
  await page
    .getByRole('group', { name: 'Кровь', exact: true })
    .getByRole('button', { name: 'Кровь 4', exact: true })
    .click()
  await expect(
    page.getByRole('group', { name: 'Кровь', exact: true }).getByRole('button', { pressed: true }),
  ).toHaveCount(4)
  page.once('dialog', (d) => d.accept('Другой персонаж'))
  await page.getByRole('button', { name: '＋ Персонаж', exact: true }).click()
  await expect(page.getByLabel('Имя персонажа')).toHaveValue('Другой персонаж')
  await expect(
    page.getByRole('group', { name: 'Кровь', exact: true }).getByRole('button', { pressed: true }),
  ).toHaveCount(0)
  await page
    .getByRole('group', { name: 'Текущая Воля', exact: true })
    .getByRole('button', { name: 'Текущая Воля 6', exact: true })
    .click()
  await expect(page.getByText('Текущая Воля выше постоянной.')).toBeVisible()
  await page.getByLabel('Активный персонаж').selectOption(original)
  await expect(
    page.getByRole('group', { name: 'Кровь', exact: true }).getByRole('button', { pressed: true }),
  ).toHaveCount(4)
  await page.reload()
  await expect(
    page.getByRole('group', { name: 'Кровь', exact: true }).getByRole('button', { pressed: true }),
  ).toHaveCount(4)
})

test('портрет, эмблема, сенсорные цели и перезапуск', async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 820, height: 1180 },
    hasTouch: true,
    isMobile: true,
  })
  const page = await context.newPage()
  try {
    await page.goto('http://127.0.0.1:4173/')
    await expect(page.getByLabel('Активный персонаж')).toBeVisible()
    await page.getByRole('button', { name: 'Редактировать', exact: true }).click()
    await page.getByLabel('Загрузить портрет').setInputFiles('public/icon-192.png')
    await expect(page.getByRole('button', { name: 'Посмотреть портрет' })).toBeVisible()
    await page.getByRole('button', { name: 'Посмотреть портрет' }).click()
    await expect(page.getByRole('dialog', { name: 'Просмотр портрета' })).toBeVisible()
    await page.getByRole('button', { name: 'Закрыть портрет' }).click()
    await page.getByRole('combobox', { name: 'Клан', exact: true }).selectOption('brujah')
    await expect(page.getByRole('combobox', { name: 'Клан', exact: true })).toHaveValue('brujah')
    const marker = page.getByRole('button', { name: 'Кровь 1', exact: true })
    const box = await marker.boundingBox()
    expect(box!.width).toBeGreaterThanOrEqual(44)
    expect(box!.height).toBeGreaterThanOrEqual(44)
    await page.getByRole('button', { name: '⚙ Настройки', exact: true }).click()
    await page.getByLabel('Прозрачность эмблемы').fill('0')
    await expect(page.locator('.folio')).toHaveCSS('--symbol-opacity', '0.000')
    await page.reload()
    await expect(page.getByRole('button', { name: 'Посмотреть портрет' })).toBeVisible()
    await expect(page.getByRole('combobox', { name: 'Клан', exact: true })).toHaveValue('brujah')
    await expect(page.locator('.folio')).toHaveCSS('--symbol-opacity', '0.000')
  } finally {
    await context.close()
  }
})
