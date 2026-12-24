import { expect, test } from '@playwright/test'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'

test('Standalone HTML открывается из файла, без сети, с повторным сохранением', async ({
  page,
  context,
}) => {
  const external: string[] = []
  page.on('request', (r) => {
    if (/^https?:/.test(r.url())) external.push(r.url())
  })
  await context.setOffline(true)
  await page.goto(pathToFileURL(resolve('dist/standalone/index.html')).href)
  const blood = page.getByRole('group', { name: 'Кровь', exact: true })
  await expect(blood.getByRole('button')).toHaveCount(10)
  await blood.getByRole('button', { name: 'Кровь 5', exact: true }).click()
  await expect(blood.getByRole('button', { pressed: true })).toHaveCount(5)
  await page.reload()
  await expect(blood.getByRole('button', { pressed: true })).toHaveCount(5)
  expect(external).toEqual([])
})

test('PWA кеширует приложение для перезапуска без сети', async ({ page, context }) => {
  await page.goto('http://127.0.0.1:4174/')
  const blood = page.getByRole('group', { name: 'Кровь', exact: true })
  await expect(blood.getByRole('button')).toHaveCount(10)
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await page.reload()
  await expect(blood.getByRole('button')).toHaveCount(10)
  await expect
    .poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller)))
    .toBe(true)
  await context.setOffline(true)
  await page.reload()
  await expect(blood.getByRole('button')).toHaveCount(10)
  await blood.getByRole('button', { name: 'Кровь 3', exact: true }).click()
  await expect(blood.getByRole('button', { pressed: true })).toHaveCount(3)
})

// U13 (library-vampire): библиотека в standalone работает без сети.
test('Библиотека доступна в standalone офлайн: категория и карточка без сети', async ({
  page,
  context,
}) => {
  const external: string[] = []
  page.on('request', (r) => {
    if (/^https?:/.test(r.url())) external.push(r.url())
  })
  await context.setOffline(true)
  await page.goto(pathToFileURL(resolve('dist/standalone/index.html')).href)
  await page.getByRole('button', { name: 'Библиотека' }).click()
  await expect(page.getByRole('heading', { name: 'Справочник игровых записей' })).toBeVisible()
  // категория по умолчанию — Дисциплины (U7), записи загрузились без сети
  await expect(page.getByRole('button', { name: 'Прорицание', exact: true })).toBeVisible()
  // переключение категории подгружает её чанк лениво
  await page.getByLabel('Категория библиотеки').selectOption('ritual')
  await expect(page.getByRole('button', { name: 'Подступиться к Завесе' })).toBeVisible()
  await page.getByRole('button', { name: 'Подступиться к Завесе' }).click()
  await expect(page.locator('.lib-card')).toBeVisible()
  await expect(page.locator('.lib-card')).toContainText('Blood Magic')
  expect(external).toEqual([])
})

// U6 (library-vampire): touch-цели ≥44px при pointer: coarse.
test.describe('touch-цели', () => {
  test.use({ hasTouch: true, viewport: { width: 375, height: 812 } })
  test('Touch-цели библиотеки ≥44px в мобильной ориентации', async ({ page }) => {
    await page.goto('/')
    const coarse = await page.evaluate(() => matchMedia('(pointer: coarse)').matches)
    expect(coarse).toBe(true)
    await page.getByRole('button', { name: 'Библиотека' }).click()
    await expect(page.getByRole('heading', { name: 'Справочник игровых записей' })).toBeVisible()
    await expect(page.locator('.lib-badge').first()).toBeVisible()
    const sizes = await page
      .locator('.item > div > button, .resource-controls select, .resource-controls button')
      .evaluateAll((els) =>
        els.map((el) => {
          const r = el.getBoundingClientRect()
          return { w: r.width, h: r.height }
        }),
      )
    expect(sizes.length).toBeGreaterThan(0)
    expect(sizes.every((s) => s.h >= 44)).toBe(true)
  })
})
