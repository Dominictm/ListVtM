import 'fake-indexeddb/auto'
import { render, screen, fireEvent, waitFor, cleanup, within } from '@testing-library/react'
import { beforeEach, afterEach, test, expect, vi } from 'vitest'
import { App } from '../src/app/App'
import { db } from '../src/database/repository'
import { useCompanion } from '../src/stores/companion'

beforeEach(async () => {
  if (!HTMLDialogElement.prototype.showModal)
    Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
      configurable: true,
      value: function (this: HTMLDialogElement) {
        this.setAttribute('open', '')
      },
    })
  if (!HTMLDialogElement.prototype.close)
    Object.defineProperty(HTMLDialogElement.prototype, 'close', {
      configurable: true,
      value: function (this: HTMLDialogElement) {
        this.removeAttribute('open')
        this.dispatchEvent(new Event('close'))
      },
    })
  await db.open()
  await db.records.clear()
  useCompanion.setState({ snapshot: null, error: '', busy: false })
  vi.spyOn(window, 'confirm').mockReturnValue(true)
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  localStorage.clear()
})

const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
const saved = () => waitFor(() => expect(useCompanion.getState().busy).toBe(false))
const badges = () => document.querySelectorAll('.lib-badge').length

async function openLibrary() {
  render(<App />)
  await screen.findByLabelText('Активный персонаж')
  click('Библиотека')
  await screen.findByRole('heading', { name: 'Справочник игровых записей' })
  await waitFor(() =>
    expect(screen.queryByRole('status', { name: /Загрузка библиотеки/ })).toBeNull(),
  )
  await waitFor(() => expect(badges()).toBeGreaterThan(0))
}

const setKind = (value: string) =>
  fireEvent.change(screen.getByLabelText('Категория библиотеки'), { target: { value } })
const setSearch = (value: string) =>
  fireEvent.change(screen.getByLabelText('Поиск библиотеки'), { target: { value } })

test('U1: выбор категории показывает только её записи', async () => {
  await openLibrary()
  setKind('clan')
  await waitFor(() => expect(screen.getByRole('button', { name: 'Аримейн' })).toBeTruthy())
  // запись другой категории не видна
  expect(screen.queryByRole('button', { name: 'Прорицание' })).toBeNull()
  setKind('discipline')
  await waitFor(() => expect(screen.getByRole('button', { name: 'Прорицание' })).toBeTruthy())
  expect(screen.queryByRole('button', { name: 'Аримейн' })).toBeNull()
})

test('U2: поиск по названию внутри категории', async () => {
  await openLibrary()
  setSearch('Прорицание')
  await waitFor(() => expect(badges()).toBe(1)) // только библиотечная «Прорицание»
  expect(screen.getByRole('button', { name: 'Прорицание' })).toBeTruthy()
  setSearch('странный-запрос-нет-такого')
  await screen.findByText('Ничего не найдено')
})

test('U3/U9: карточка открывается с описанием, уровнем, источником и бейджем статуса', async () => {
  await openLibrary()
  setSearch('Прорицание')
  await waitFor(() => expect(badges()).toBe(1))
  fireEvent.click(screen.getByRole('button', { name: 'Прорицание' }))
  // U9: бейдж статуса в сводной строке
  const badge = document.querySelector('.lib-badge')
  expect(badge).toBeTruthy()
  expect(['Требует проверки', 'Проверено', 'Авторское']).toContain(badge!.textContent)
  // U3: раскрытая карточка
  const card = document.querySelector('.lib-card')
  expect(card).toBeTruthy()
  expect(card!.textContent).toContain('V20') // источник
  expect(card!.textContent).toMatch(/Уровень 1/) // уровни
  expect(card!.textContent).toContain('Auspex') // EN отдельной строкой (§9)
})

test('U8/U4: библиотечная запись read-only, «На лист» копирует в owned; CRUD пользовательской записи', async () => {
  await openLibrary()
  setSearch('Прорицание')
  await waitFor(() => expect(badges()).toBe(1))
  fireEvent.click(screen.getByRole('button', { name: 'Прорицание' }))
  // read-only: у библиотечной карточки нет редактирования/удаления
  expect(screen.queryByRole('button', { name: 'Удалить запись' })).toBeNull()
  expect(screen.queryByLabelText('Формула')).toBeNull()
  // U8: «На лист» внутри конкретного элемента (в списке есть seed-запись с похожим именем)
  click('Редактировать')
  await saved()
  const libItem = screen.getByRole('button', { name: 'Прорицание' }).closest('.item') as HTMLElement
  fireEvent.click(within(libItem).getByRole('button', { name: 'На лист' }))
  await saved()
  const activeId = useCompanion.getState().snapshot!.activeCharacterId
  const owned = useCompanion.getState().snapshot!.characters.find((ch) => ch.id === activeId)!.owned
  expect(owned.some((e) => e.name === 'Прорицание')).toBe(true)
  click('Готово')
  // U4: пользовательская запись создаётся/редактируется/удаляется
  setSearch('')
  fireEvent.change(screen.getByLabelText('Новая запись'), { target: { value: 'Мой ритуал' } })
  click('Добавить запись')
  await saved()
  expect(useCompanion.getState().snapshot!.library.some((e) => e.name === 'Мой ритуал')).toBe(true)
  fireEvent.click(screen.getByRole('button', { name: 'Мой ритуал' }))
  const note = screen.getByLabelText('Описание')
  fireEvent.change(note, { target: { value: 'Авторское описание' } })
  fireEvent.blur(note)
  await saved()
  expect(useCompanion.getState().snapshot!.library.find((e) => e.name === 'Мой ритуал')?.note).toBe(
    'Авторское описание',
  )
  click('Удалить запись')
  await saved()
  expect(useCompanion.getState().snapshot!.library.some((e) => e.name === 'Мой ритуал')).toBe(false)
})

test('U7: default «Дисциплины»; «Все» с лимитом и «Показать ещё»', async () => {
  await openLibrary()
  expect((screen.getByLabelText('Категория библиотеки') as HTMLSelectElement).value).toBe(
    'discipline',
  )
  setKind('all')
  await waitFor(() => expect(badges()).toBe(100)) // лимит первой страницы (§6.3 п.3)
  const more = screen.getByRole('button', { name: /^Показать ещё/ })
  fireEvent.click(more)
  await waitFor(() => expect(badges()).toBeGreaterThan(100))
})

test('U11: карточка биографии — клан/секта/поколение/биография/внешность, без промтов и ссылок', async () => {
  await openLibrary()
  setKind('biography')
  setSearch('Филиппа')
  fireEvent.click(await screen.findByRole('button', { name: 'Филиппа де Россет' }))
  const card = document.querySelector('.lib-card')!
  expect(card.textContent).toContain('Клан:')
  expect(card.textContent).toContain('Тореадор')
  expect(card.textContent).toContain('Секта:')
  expect(card.textContent).toContain('Поколение:')
  expect(card.textContent).toContain('Биография')
  expect(card.textContent).toContain('Внешность')
  expect(card.textContent).not.toMatch(/Промт/i)
  expect(card.querySelector('a')).toBeNull() // внешних ссылок нет
})

test('U12: «Пути тауматургии» — отдельная категория со списком путей', async () => {
  await openLibrary()
  setKind('thaumaturgy-path')
  await waitFor(() => expect(screen.getByRole('button', { name: 'Путь Крови' })).toBeTruthy())
  fireEvent.click(screen.getByRole('button', { name: 'Путь Крови' }))
  const card = document.querySelector('.lib-card')!
  expect(card.textContent).toContain('Дисциплина:') // мета-поле пути
  expect(card.textContent).toContain('Тауматургия')
  setSearch('')
  // отдельность от «Дисциплины»: запись дисциплины в этой категории не видна
  expect(screen.queryByRole('button', { name: 'Прорицание' })).toBeNull()
})

test('U10: пустой поиск — состояние empty; неизвестная категория не роняет приложение', async () => {
  await openLibrary()
  setSearch('нет-такой-записи-вообще')
  await screen.findByText('Ничего не найдено')
  // неизвестный kind (расширение без записи в index.json) — приложение живо
  setKind('nonexistent-kind')
  expect(screen.queryByRole('alert')).toBeNull()
  expect(screen.getByRole('heading', { name: 'Библиотека' })).toBeTruthy()
})

test('F7: запись пользователя с именем как у библиотечной — обе сохранены', async () => {
  await openLibrary()
  // пользовательская запись с точным именем библиотечной «Прорицание»
  fireEvent.change(screen.getByLabelText('Новая запись'), { target: { value: 'Прорицание' } })
  click('Добавить запись')
  await saved()
  const userEntries = useCompanion
    .getState()
    .snapshot!.library.filter((e) => e.name === 'Прорицание')
  expect(userEntries.length).toBe(1) // пользовательская сохранена
  expect(userEntries[0].author).toBe(true)
  // библиотечная по-прежнему в списке: две кнопки с одинаковым именем
  expect(screen.getAllByRole('button', { name: 'Прорицание' }).length).toBe(2)
})

test('U14: вкладка «Библиотека» без шапки листа персонажа', async () => {
  render(<App />)
  await screen.findByLabelText('Активный персонаж')
  // на «Листе персонажа» шапка (Passport) видна
  expect(document.querySelector('.identity')).toBeTruthy()
  expect(screen.getByRole('heading', { name: /Лист персонажа/ })).toBeTruthy()
  click('Библиотека')
  await screen.findByRole('heading', { name: 'Справочник игровых записей' })
  // в «Библиотеке» шапка листа не рендерится
  expect(document.querySelector('.identity')).toBeNull()
  expect(screen.queryByRole('heading', { name: /Лист персонажа/ })).toBeNull()
  // возврат на лист — шапка снова на месте
  click('Лист персонажа')
  expect(document.querySelector('.identity')).toBeTruthy()
})
