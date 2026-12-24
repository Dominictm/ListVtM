import { expect, test } from '@playwright/test'

test('таблица специализаций, выбор, удаление и повторное добавление на планшете', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto('/')
  await page.getByRole('button', { name: 'Редактировать', exact: true }).click()
  for (const label of ['Бдительность', 'Запугивание', 'Драка'])
    await page.getByRole('button', { name: `${label} 4`, exact: true }).click()
  await page.getByLabel('Специализация: Драка', { exact: true }).fill('Броски')
  await page
    .getByLabel('Специализация: Запугивание', { exact: true })
    .fill('Физическое принуждение и длинное название')
  await page.getByRole('button', { name: 'Выбрать из библиотеки: Бдительность' }).click()
  const picker = page.getByRole('dialog', { name: 'Выбор специализации' })
  const searchBox = await picker.getByRole('textbox', { name: 'Поиск специализации' }).boundingBox()
  const createBox = await picker.getByRole('button', { name: 'Создать', exact: true }).boundingBox()
  expect(createBox!.x).toBeGreaterThanOrEqual(searchBox!.x + searchBox!.width)
  const results = picker.locator('.specialization-option')
  const first = await results.nth(0).boundingBox()
  const second = await results.nth(1).boundingBox()
  expect(second!.x).toBeGreaterThan(first!.x)
  expect(second!.y).toBe(first!.y)
  await expect(picker.getByRole('button', { name: /Броски/i })).toHaveCount(0)
  await picker.getByRole('textbox', { name: 'Поиск специализации' }).fill('подслушивание')
  await picker.getByRole('button', { name: /подслушивание/i }).click()
  await expect(page.getByLabel('Специализация: Бдительность')).toHaveValue('подслушивание')
  const section = page.locator('.specializations')
  await section.screenshot({ path: 'test-results/specializations-desktop.png' })
  page.once('dialog', (dialog) => dialog.accept())
  await section.getByRole('button', { name: 'Удалить специализацию: Бдительность' }).click()
  await expect(section.getByLabel('Специализация: Бдительность')).toHaveCount(0)
  await page.reload()
  await page.getByRole('button', { name: 'Редактировать', exact: true }).click()
  await expect(section.getByLabel('Специализация: Бдительность')).toHaveCount(0)
  await section.getByRole('button', { name: 'Добавить специализацию' }).click()
  const add = page.getByRole('dialog', { name: 'Добавление специализации' })
  await add
    .getByRole('combobox', { name: 'Характеристика или способность' })
    .selectOption('alertness')
  await add.getByRole('textbox', { name: 'Название специализации' }).fill('Шумы')
  await expect(add.locator('.dialoghead').getByRole('button', { name: 'Закрыть' })).toBeVisible()
  await add.locator('.dialoghead').getByRole('button', { name: 'Добавить', exact: true }).click()
  await expect(section.getByLabel('Специализация: Бдительность')).toHaveValue('Шумы')
  await page.setViewportSize({ width: 768, height: 1024 })
  await expect(section.getByRole('row')).toHaveCount(4)
  await section.screenshot({ path: 'test-results/specializations-tablet.png' })
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(section.getByLabel('Специализация: Запугивание')).toHaveValue(
    'Физическое принуждение и длинное название',
  )
  const bounded = await section.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)
  expect(bounded).toBe(true)
  await section.screenshot({ path: 'test-results/specializations-mobile.png' })
})

test('категория специализаций импортирует и экспортирует структурированную запись', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Библиотека', exact: true }).click()
  await page.getByLabel('Категория библиотеки').selectOption('specialization')
  const payload = {
    schemaVersion: 1,
    specializations: [
      {
        id: 'e2e-specialization',
        name: 'Импортированный слух',
        traitIds: ['alertness', 'perception'],
        category: 'specialization',
        description: 'Описание',
        conditions: 'Условие',
        source: 'Авторское',
        author: true,
        archived: false,
      },
    ],
  }
  await page.getByLabel('Импорт специализаций').setInputFiles({
    name: 'specializations.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(payload)),
  })
  await page.getByLabel('Поиск библиотеки').fill('Импортированный слух')
  await expect(page.getByRole('button', { name: 'Импортированный слух' })).toBeVisible()
  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Экспорт специализаций' }).click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toBe('vtm-specializations.json')
})

test('сенсорные цели списка специализаций не меньше 44 пикселей', async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 820, height: 1180 },
    hasTouch: true,
    isMobile: true,
  })
  const page = await context.newPage()
  try {
    await page.goto('http://127.0.0.1:4173/')
    await page.getByRole('button', { name: 'Редактировать', exact: true }).click()
    await page.getByRole('button', { name: 'Бдительность 4', exact: true }).click()
    const section = page.locator('.specializations')
    for (const name of [
      'Добавить специализацию',
      'Удалить специализацию: Бдительность',
      'Выбрать из библиотеки: Бдительность',
    ]) {
      const box = await section.getByRole('button', { name, exact: true }).boundingBox()
      expect(box!.width).toBeGreaterThanOrEqual(44)
      expect(box!.height).toBeGreaterThanOrEqual(44)
    }
  } finally {
    await context.close()
  }
})
