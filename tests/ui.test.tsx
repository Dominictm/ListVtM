import 'fake-indexeddb/auto'
import { render, screen, within, fireEvent, waitFor, cleanup } from '@testing-library/react'
import { beforeEach, afterEach, test, expect, vi } from 'vitest'
import { App } from '../src/app/App'
import { db } from '../src/database/repository'
import { useCompanion } from '../src/stores/companion'
import { createCharacter, createSnapshot, entrySchema } from '../src/database/model'
import {
  BloodPanel,
  GenerationEditor,
  MoralityPanel,
} from '../src/features/character-sheet/Resources'
import { useState } from 'react'
import { changeGeneration, changeBlood } from '../src/engine/resources'
import { calculatePool, rollPool } from '../src/engine/dice'
import { toImage } from '../src/features/character-sheet/Sheet'
import { effectSchema } from '../src/engine/effects'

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
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  localStorage.clear()
})
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
const field = (name: string, value: string) => {
  const el = screen.getByLabelText(name)
  fireEvent.change(el, { target: { value } })
  fireEvent.blur(el)
}
const saved = () => waitFor(() => expect(useCompanion.getState().busy).toBe(false))
async function openApp() {
  render(<App />)
  await screen.findByLabelText('Активный персонаж')
}
function Harness() {
  const [c, setC] = useState(changeBlood(changeGeneration(createCharacter('Тест'), '6'), 24))
  return (
    <>
      <GenerationEditor
        key={c.generation}
        c={c}
        edit={async (fn) => {
          setC(fn(c))
          return true
        }}
      />
      <BloodPanel
        c={c}
        edit={async (fn) => {
          setC(fn(c))
          return true
        }}
      />
      <MoralityPanel
        c={c}
        editing
        edit={async (fn) => {
          setC(fn(c))
          return true
        }}
      />
    </>
  )
}

test('редактор поколения, кровь, ручной путь и Воля', async () => {
  render(<Harness />)
  expect(within(screen.getByRole('group', { name: 'Кровь' })).getAllByRole('button')).toHaveLength(
    30,
  )
  click('Кровь 18')
  click('Кровь 18')
  expect(
    within(screen.getByRole('group', { name: 'Кровь' })).getAllByRole('button', {
      pressed: true,
    }),
  ).toHaveLength(17)
  for (let i = 0; i < 6; i++) click('−1 кровь')
  click('−1 кровь')
  await screen.findByText('По лимиту на этот ход осталось очков крови: 0 из 6.')
  expect(screen.queryByLabelText('Причина')).toBeNull()
  click('Новый ход')
  fireEvent.change(screen.getByLabelText('Новое поколение'), { target: { value: '14' } })
  click('Сохранить поколение')
  expect(screen.getByRole('status').textContent).toContain('укажите')
  fireEvent.change(screen.getByLabelText('Максимум крови'), { target: { value: '12' } })
  fireEvent.change(screen.getByLabelText('Кровь за ход'), { target: { value: '1' } })
  fireEvent.change(screen.getByLabelText('Максимум черт'), { target: { value: '5' } })
  click('Сохранить поколение')
  await waitFor(() =>
    expect(
      within(screen.getByRole('group', { name: 'Кровь' })).getAllByRole('button'),
    ).toHaveLength(12),
  )
  click('Карточка пути')
  await screen.findByText('Скрыть карточку')
  click('Скрыть карточку')
  fireEvent.change(screen.getByLabelText('Моральный путь'), { target: { value: 'kaina' } })
  click('Столп из карточки: Вера')
  expect((screen.getByLabelText('Столп') as HTMLInputElement).value).toBe('Вера')
  click('Рейтинг морали 5')
  click('Постоянная Воля 3')
  click('Текущая Воля 6')
  expect(screen.getByText('Текущая Воля выше постоянной.')).toBeTruthy()
  click('−1 воля')
  fireEvent.click(screen.getByText('Авторский путь'))
  fireEvent.change(screen.getByLabelText('Название'), { target: { value: 'Путь хроники' } })
  fireEvent.change(screen.getByLabelText('Первая добродетель'), { target: { value: 'conviction' } })
  fireEvent.change(screen.getByLabelText('Вторая добродетель'), { target: { value: 'instinct' } })
  click('Добавить путь')
  expect(screen.getByRole('heading', { name: 'Путь хроники' })).toBeTruthy()
})

test('персонажи, досье, библиотека, настройки и импорт', async () => {
  vi.spyOn(window, 'confirm').mockReturnValue(true)
  vi.spyOn(window, 'prompt').mockReturnValue('Второй')
  Object.defineProperty(URL, 'createObjectURL', {
    configurable: true,
    value: vi.fn(() => 'blob:backup'),
  })
  Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() })
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  await openApp()
  click('Редактировать')
  field('Имя персонажа', 'Первый')
  await saved()
  field('Игрок', 'Игрок 1')
  await saved()
  fireEvent.change(screen.getByLabelText('Клан'), { target: { value: 'brujah' } })
  await saved()
  click('Сила 3')
  await saved()
  click('Совесть 3')
  await saved()
  click('Принять подсказку: 4')
  await saved()
  click('Досье')
  field('Биография', 'История персонажа')
  await saved()
  click('Снаряжение')
  field('Снаряжение', 'Кинжал')
  await saved()
  click('Дисциплины')
  fireEvent.change(screen.getByLabelText('Название записи'), {
    target: { value: 'Авторская способность' },
  })
  click('Добавить')
  await saved()
  expect(screen.getByText('Авторская способность')).toBeTruthy()
  click('Авторская способность 2')
  await saved()
  field('Заметка', 'Описание')
  await saved()
  click('Библиотека')
  fireEvent.change(screen.getByLabelText('Категория библиотеки'), {
    target: { value: 'discipline' },
  })
  fireEvent.change(screen.getByLabelText('Новая запись'), { target: { value: 'Новая дисциплина' } })
  click('Добавить запись')
  await saved()
  fireEvent.change(screen.getByLabelText('Поиск библиотеки'), {
    target: { value: 'Новая дисциплина' },
  })
  click('Новая дисциплина')
  field('Описание', 'Правило хроники')
  await saved()
  field('Формула', 'strength + brawl')
  await saved()
  click('На лист')
  await saved()
  click('⚙ Настройки')
  fireEvent.change(screen.getByLabelText('Прозрачность эмблемы'), { target: { value: '0' } })
  await saved()
  field('Сложность по умолчанию', '7')
  await saved()
  expect(screen.queryByLabelText('Единицы')).toBeNull()
  click('Восстановить символ')
  await saved()
  localStorage.setItem(
    'vtm-sheet-design.profile.v2',
    '{"name":"Импортированный","clan":"brujah","fields":{}}',
  )
  click('Прочитать данные макета из этого браузера')
  click('Создать персонажа из макета')
  await saved()
  expect(useCompanion.getState().snapshot?.characters).toHaveLength(2)
  click('Прочитать данные макета из этого браузера')
  click('Создать персонажа из макета')
  await saved()
  expect(screen.getByRole('alert').textContent).toContain('уже импортирован')
  click('Закрыть')
  click('Экспорт резервной копии')
  click('＋ Персонаж')
  await saved()
  expect(useCompanion.getState().snapshot?.characters).toHaveLength(3)
  click('Удалить')
  await saved()
  expect(useCompanion.getState().snapshot?.characters).toHaveLength(2)
  expect(useCompanion.getState().snapshot?.characters[0].dossier.biography).toBe(
    'История персонажа',
  )
})

test('бросок и валидация формул', async () => {
  expect(calculatePool('strength + brawl - 1', { strength: 4, brawl: 3 })).toBe(6)
  for (const form of ['', 'strength * brawl', 'strength +', 'constructor', '1e999'])
    expect(() => calculatePool(form, { strength: 2 })).toThrow()
  expect(rollPool(2, 6, 'cancel', () => 0.9).net).toBe(2)
  expect(rollPool(2, 6, 'cancel', () => 0).botch).toBe(true)
  expect(() => rollPool(51, 6, 'ignore')).toThrow()
  await db.update(() => {
    const c = createCharacter('Тест')
    c.traits.perception = 4
    c.traits.alertness = 3
    return { ...createSnapshot(), characters: [c], activeCharacterId: c.id }
  })
  await openApp()
  if (!HTMLDialogElement.prototype.showModal)
    Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
      value: function (this: HTMLDialogElement) {
        this.setAttribute('open', '')
      },
      configurable: true,
    })
  click('Бросок d10')
  fireEvent.change(screen.getByLabelText('Атрибут'), { target: { value: 'dexterity' } })
  fireEvent.change(screen.getByLabelText('Способность'), { target: { value: 'athletics' } })
  fireEvent.change(screen.getByLabelText('Атрибут'), { target: { value: 'perception' } })
  fireEvent.change(screen.getByLabelText('Способность'), { target: { value: 'alertness' } })
  expect(screen.queryByLabelText('Ручная формула или пул')).toBeNull()
  fireEvent.click(screen.getByRole('checkbox', { name: 'Использовать ручную формулу' }))
  fireEvent.change(screen.getByLabelText('Ручная формула или пул'), { target: { value: 'bad' } })
  expect(screen.getByRole('alert').textContent).toContain('Неизвестная характеристика')
  fireEvent.change(screen.getByLabelText('Ручная формула или пул'), { target: { value: '' } })
  fireEvent.change(screen.getByLabelText('Сложность'), { target: { value: '6' } })
  fireEvent.change(screen.getByLabelText('Модификатор кубов'), { target: { value: '2' } })
  click('Бросить 9d10')
  await saved()
  expect(useCompanion.getState().snapshot?.history).toHaveLength(1)
  click('Закрыть')
  click('⚙ Настройки')
  expect(screen.getByText(/perception \+ alertness.*9d10/)).toBeTruthy()
  fireEvent.change(screen.getByLabelText('Импорт JSON (резервная копия или 0.1)'), {
    target: { files: [new File(['bad json'], 'bad.json', { type: 'application/json' })] },
  })
  await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('Импорт'))
  click('Закрыть')
  fireEvent.change(screen.getByLabelText('Собственный символ'), {
    target: { files: [new File(['bad'], 'bad.txt', { type: 'text/plain' })] },
  })
  await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('PNG'))
})

test('две специализации активируют одну цепочку и сохраняют историю', async () => {
  await db.update(() => {
    const c = createCharacter('Специалист')
    c.traits = { perception: 4, alertness: 4 }
    c.specializations = [
      { id: 'perception-specialization', traitId: 'perception', name: 'Острый слух' },
      { id: 'alertness-specialization', traitId: 'alertness', name: 'Подслушивание' },
    ]
    return { ...createSnapshot(), characters: [c], activeCharacterId: c.id }
  })
  await openApp()
  click('Бросок d10')
  const first = screen.getByRole('checkbox', { name: /Острый слух/ }) as HTMLInputElement
  const second = screen.getByRole('checkbox', { name: /Подслушивание/ }) as HTMLInputElement
  expect(first.checked).toBe(false)
  expect(second.checked).toBe(false)
  fireEvent.click(first)
  fireEvent.click(second)
  const sequence = [0.99, 0.01, 0.99, 0.59, 0.59, 0.59, 0.59, 0.59, 0.01]
  const random = vi.spyOn(Math, 'random').mockImplementation(() => sequence.shift() ?? 0.01)
  click('Бросить 8d10')
  await saved()
  random.mockRestore()
  expect(screen.getByRole('img', { name: '10 — отменённый успех' })).toBeTruthy()
  expect(screen.getByRole('img', { name: '1 — единица без штрафа' })).toBeTruthy()
  expect(screen.getByRole('img', { name: '10 — активная десятка' })).toBeTruthy()
  expect(useCompanion.getState().snapshot?.history[0]).toMatchObject({
    net: 6,
    specializations: ['Восприятие: Острый слух', 'Бдительность: Подслушивание'],
  })
})

test('редактор эффекта и постоянная специализация в листе', async () => {
  await db.update(() => {
    const c = createCharacter('Эффекты')
    c.traits = { perception: 4, alertness: 4 }
    c.owned = [
      {
        id: 'source',
        name: 'Авторский источник',
        category: 'other',
        rating: 2,
        note: '',
        formula: '',
        difficulty: 6,
        bonus: 0,
        author: true,
        source: '',
      },
    ]
    return { ...createSnapshot(), characters: [c], activeCharacterId: c.id }
  })
  await openApp()
  click('Редактировать')
  field('Специализация: Восприятие', 'Острый слух')
  await saved()
  expect(
    useCompanion
      .getState()
      .snapshot?.characters[0].specializations.find((row) => row.traitId === 'perception')?.name,
  ).toBe('Острый слух')
  click('Досье')
  click('Сохранить эффект')
  expect(screen.getByRole('alert').textContent).toContain('Заполните источник')
  field('Название источника', 'Авторское усиление')
  field('Тип источника', 'author')
  field('Операция', 'trait')
  field('Целевая характеристика', 'perception')
  field('Значение', '2')
  field('Участвующая характеристика', 'perception')
  field('Тип проверки', 'other')
  field('Состояние', 'uninjured')
  field('Требуемая запись персонажа', 'source')
  field('Минимальный уровень', '2')
  field('Группа несовместимости', 'perception')
  field('Длительность', 'scene')
  field('Количество периодов', '1')
  click('Сохранить эффект')
  await saved()
  expect(useCompanion.getState().snapshot?.characters[0].effects[0]).toMatchObject({
    kind: 'trait',
    value: 2,
    active: true,
  })
  fireEvent.click(screen.getByRole('checkbox', { name: /Авторское усиление/ }))
  await saved()
  click('Править эффект')
  fireEvent.click(screen.getByRole('checkbox', { name: /Авторское усиление/ }))
  await saved()
  click('Завершить сцену')
  await saved()
  expect(useCompanion.getState().snapshot?.characters[0].effects[0].active).toBe(false)
})

test('окно применения эффекта изменяет выбранную цель и сохраняет журнал', async () => {
  await db.update(() => {
    const source = createCharacter('Источник')
    const target = createCharacter('Цель')
    source.effects = [
      effectSchema.parse({
        id: 'damage',
        source: 'Авторский урон',
        sourceType: 'author',
        active: true,
        duration: 'manual',
        group: '',
        conditionTrait: '',
        checkType: 'any',
        kind: 'damage',
        trait: '',
        value: 3,
        damageType: 'lethal',
      }),
    ]
    return { ...createSnapshot(), characters: [source, target], activeCharacterId: source.id }
  })
  await openApp()
  click('Досье')
  click('Применить Авторский урон')
  const targetId = useCompanion.getState().snapshot!.characters[1].id
  field('Цель эффекта', targetId)
  expect(useCompanion.getState().snapshot?.characters[1].damages.filter(Boolean)).toHaveLength(0)
  click('Подтвердить применение')
  await saved()
  expect(screen.getByText('Эффект применён.')).toBeTruthy()
  expect(useCompanion.getState().snapshot?.characters[1].damages.filter(Boolean)).toHaveLength(3)
  expect(useCompanion.getState().snapshot?.characters[0].damages.filter(Boolean)).toHaveLength(0)
  expect(useCompanion.getState().snapshot?.characters[1].journal).toHaveLength(1)
  click('Закрыть эффект')
})

test('активация проверенных дисциплин и изменение статуса здоровья', async () => {
  await db.update(() => {
    const c = createCharacter('Сородич')
    c.generation = '8'
    c.blood.current = 8
    c.owned = ['potence', 'celerity'].map((id) =>
      entrySchema.parse({
        id,
        libraryId: `discipline-${id}`,
        name: id,
        category: 'discipline',
        rating: 3,
        note: '',
        formula: '',
        difficulty: 6,
        bonus: 0,
        author: false,
      }),
    )
    return { ...createSnapshot(), characters: [c], activeCharacterId: c.id }
  })
  await openApp()
  click('Могущество: автоуспехи на ход (1 кровь)')
  await saved()
  field('Дополнительные действия', '2')
  click('Активировать Стремительность')
  await saved()
  expect(useCompanion.getState().snapshot?.characters[0].blood.current).toBe(5)
  click('Редактировать')
  field('Состояние здоровья', 'torpor')
  await saved()
  expect(screen.getByText('Торпор', { selector: 'p' })).toBeTruthy()
  field('Состояние здоровья', 'active')
  await saved()
  expect(useCompanion.getState().snapshot?.characters[0].healthStatus).toBe('active')
})

test('режимы урона и поглощения, ситуационные условия проверки', async () => {
  await db.update(() => {
    const c = createCharacter('Проверка условий')
    c.traits = { perception: 4, alertness: 3, stamina: 3, strength: 4 }
    c.owned = [
      entrySchema.parse({
        id: 'fortitude',
        libraryId: 'discipline-fortitude',
        name: 'Стойкость',
        category: 'discipline',
        rating: 2,
        note: '',
        formula: '',
        difficulty: 6,
        bonus: 0,
        author: false,
      }),
      entrySchema.parse({
        id: 'voice',
        libraryId: 'merit-charuy-golos',
        name: 'Чарующий голос',
        category: 'merit',
        rating: 0,
        note: '',
        formula: '',
        difficulty: 6,
        bonus: 0,
        author: false,
      }),
    ]
    return { ...createSnapshot(), characters: [c], activeCharacterId: c.id }
  })
  await openApp()
  click('Бросок d10')
  const voice = screen.getByRole('checkbox', { name: /Убеждение, очарование/ })
  fireEvent.click(voice)
  expect(screen.getByText('Чарующий голос', { exact: false })).toBeTruthy()
  fireEvent.click(voice)
  field('Режим броска', 'soak')
  expect(screen.getByRole('button', { name: 'Бросить 5d10' })).toBeTruthy()
  field('Тип урона', 'aggravated')
  expect(screen.getByRole('button', { name: 'Бросить 2d10' })).toBeTruthy()
  field('Режим броска', 'damage')
  expect(screen.getByRole('button', { name: 'Бросить 4d10' })).toBeTruthy()
  field('Режим броска', 'check')
  fireEvent.click(screen.getByRole('checkbox', { name: 'Использовать ручную формулу' }))
  field('Ручная формула или пул', '4')
  field('Тип ручной проверки', 'physical')
  expect(screen.getByRole('button', { name: 'Бросить 4d10' })).toBeTruthy()
})

test('список специализаций: фильтр библиотеки, удаление, повторное добавление и переименование', async () => {
  await db.update(() => {
    const c = createCharacter('Список')
    c.traits = { perception: 4, alertness: 4, custom_stable: 4 }
    c.customTraitNames = { custom_stable: 'Особая черта' }
    return {
      ...createSnapshot(),
      characters: [c, createCharacter('Второй')],
      activeCharacterId: c.id,
    }
  })
  await openApp()
  expect(screen.queryByRole('button', { name: 'Добавить специализацию' })).toBeNull()
  click('Редактировать')
  field('Специализация: Восприятие', 'Острый слух')
  await saved()
  click('Выбрать из библиотеки: Бдительность')
  const dialog = screen.getByRole('dialog', { name: 'Выбор специализации' })
  expect(within(dialog).queryByRole('button', { name: /броски/i })).toBeNull()
  field('Поиск специализации', 'подслушивание')
  fireEvent.click(within(dialog).getByRole('button', { name: /подслушивание/i }))
  await saved()
  expect((screen.getByLabelText('Специализация: Бдительность') as HTMLTextAreaElement).value).toBe(
    'подслушивание',
  )
  expect(
    useCompanion
      .getState()
      .snapshot?.characters[0].specializations.find((row) => row.traitId === 'alertness')
      ?.libraryId,
  ).toBe('specialization-bditelnost-podslushivanie')
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
  click('Удалить специализацию: Бдительность')
  expect(screen.getByLabelText('Специализация: Бдительность')).toBeTruthy()
  confirm.mockReturnValue(true)
  click('Удалить специализацию: Бдительность')
  await saved()
  expect(screen.queryByLabelText('Специализация: Бдительность')).toBeNull()
  expect(
    (await db.load()).characters[0].specializations.some((row) => row.traitId === 'alertness'),
  ).toBe(false)
  click('Добавить специализацию')
  field('Характеристика или способность', 'alertness')
  field('Название специализации', 'Шумы')
  fireEvent.click(
    within(screen.getByRole('dialog', { name: 'Добавление специализации' })).getByRole('button', {
      name: 'Добавить',
    }),
  )
  await saved()
  expect((screen.getByLabelText('Специализация: Бдительность') as HTMLTextAreaElement).value).toBe(
    'Шумы',
  )
  field('Специализация: Особая черта', 'Точность')
  await saved()
  field('Переименовать: Особая черта', 'Новая черта')
  await saved()
  expect((screen.getByLabelText('Специализация: Новая черта') as HTMLTextAreaElement).value).toBe(
    'Точность',
  )
  expect(useCompanion.getState().snapshot?.characters[1].specializations).toEqual([])
  click('Готово')
  click('Новая черта')
  expect(screen.getByRole('checkbox', { name: /Новая черта.*Точность/ })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Бросить 4d10' })).toBeTruthy()
})

test('категория специализаций: создание, редактирование, клонирование и архив', async () => {
  await openApp()
  click('Библиотека')
  field('Категория библиотеки', 'specialization')
  click('Новая специализация')
  field('Название библиотечной специализации', 'Авторский слух')
  fireEvent.click(screen.getByRole('checkbox', { name: 'Бдительность' }))
  fireEvent.click(screen.getByRole('checkbox', { name: 'Восприятие' }))
  field('Описание специализации', 'Описание')
  field('Условия применения', 'Условие')
  field('Источник специализации', 'Хроника')
  click('Сохранить в библиотеке')
  await saved()
  field('Поиск библиотеки', 'Авторский слух')
  click('Авторский слух')
  click('Править специализацию')
  field('Название библиотечной специализации', 'Авторский слух 2')
  click('Сохранить в библиотеке')
  await saved()
  click('Клонировать')
  field('Название библиотечной специализации', 'Авторский слух 3')
  click('Сохранить в библиотеке')
  await saved()
  expect(useCompanion.getState().snapshot?.specializationLibrary).toHaveLength(2)
  click('Архивировать')
  await saved()
  expect(screen.queryByRole('button', { name: 'Авторский слух 2' })).toBeNull()
  fireEvent.click(screen.getByRole('checkbox', { name: 'Показать архив' }))
  click('Авторский слух 2')
  click('Восстановить')
  await saved()
  expect(
    useCompanion.getState().snapshot?.specializationLibrary.every((row) => !row.archived),
  ).toBe(true)
})

test('создание специализации из окна выбора, импорт и назначение библиотечной карточки', async () => {
  await db.update(() => {
    const c = createCharacter('Библиотека')
    c.traits = { perception: 4, alertness: 4, brawl: 4 }
    return { ...createSnapshot(), characters: [c], activeCharacterId: c.id }
  })
  await openApp()
  click('Редактировать')
  click('Выбрать из библиотеки: Восприятие')
  click('Создать')
  field('Название библиотечной специализации', 'Новый слух')
  expect((screen.getByRole('checkbox', { name: 'Восприятие' }) as HTMLInputElement).checked).toBe(
    true,
  )
  click('Сохранить в библиотеке')
  await saved()
  expect((screen.getByLabelText('Специализация: Восприятие') as HTMLTextAreaElement).value).toBe(
    'Новый слух',
  )
  click('Библиотека')
  field('Категория библиотеки', 'specialization')
  const entry = {
    id: 'imported-specialization',
    name: 'Импортированная',
    traitIds: ['alertness', 'brawl'],
    category: 'specialization',
    description: '',
    conditions: '',
    source: 'Авторское',
    author: true,
    archived: false,
  }
  const file = new File([''], 'specializations.json', { type: 'application/json' })
  Object.defineProperty(file, 'text', {
    value: async () => JSON.stringify({ schemaVersion: 1, specializations: [entry] }),
  })
  fireEvent.change(screen.getByLabelText('Импорт специализаций'), { target: { files: [file] } })
  field('Поиск библиотеки', 'Импортированная')
  await screen.findByRole('button', { name: 'Импортированная' })
  field('Характеристика для Импортированная', 'brawl')
  click('На лист')
  await saved()
  expect(
    useCompanion
      .getState()
      .snapshot?.characters[0].specializations.find((row) => row.traitId === 'brawl')?.libraryId,
  ).toBe(entry.id)
  Object.defineProperty(URL, 'createObjectURL', {
    configurable: true,
    value: vi.fn(() => 'blob:specializations'),
  })
  Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() })
  const download = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  click('Экспорт специализаций')
  expect(download).toHaveBeenCalledOnce()
  const invalid = new File([''], 'invalid.json')
  Object.defineProperty(invalid, 'text', { value: async () => '{invalid' })
  fireEvent.change(screen.getByLabelText('Импорт специализаций'), { target: { files: [invalid] } })
  await waitFor(() =>
    expect(screen.getByRole('alert').textContent).toContain('Импорт специализаций'),
  )
  field('Поиск библиотеки', 'нет такой записи')
  expect(screen.getByText('Специализации не найдены.')).toBeTruthy()
})

test('редактирование ресурсов, справочных карточек и восстановление из JSON', async () => {
  vi.spyOn(window, 'confirm').mockReturnValue(true)
  Object.defineProperty(URL, 'createObjectURL', {
    configurable: true,
    value: vi.fn(() => 'blob:backup'),
  })
  Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() })
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  await openApp()
  click('Редактировать')
  fireEvent.change(screen.getByLabelText('Клан'), { target: { value: 'custom' } })
  await saved()
  field('Авторский клан', 'Авторский клан')
  await saved()
  click('Драка 4')
  await saved()
  field('Специализация: Драка', 'ближний бой')
  await saved()
  field('Клановый изъян', 'Условие')
  await saved()
  field('Опыт', '5')
  await saved()
  field('Дополнения', 'Ресурсы')
  await saved()
  click('Помят: нет урона')
  await saved()
  fireEvent.change(screen.getByLabelText('Авторская характеристика'), {
    target: { value: 'Особая черта' },
  })
  click('Добавить характеристику')
  await saved()
  click('Особая черта 2')
  await saved()
  expect(useCompanion.getState().snapshot?.characters[0].damages[0]).toBe('bashing')
  click('Готово')
  click('Ловкость')
  click('Закрыть')
  click('Редактировать')
  click('Библиотека')
  // U7: по умолчанию категория «Дисциплины» — пути морали открываются отдельным фильтром
  fireEvent.change(screen.getByLabelText('Категория библиотеки'), {
    target: { value: 'morality' },
  })
  click('Человечность')
  const paths = screen.getAllByRole('button', { name: 'Выбрать путь' })
  fireEvent.click(paths[0])
  await saved()
  fireEvent.change(screen.getByLabelText('Категория библиотеки'), {
    target: { value: 'discipline' },
  })
  fireEvent.change(screen.getByLabelText('Поиск библиотеки'), { target: { value: 'Auspex' } })
  const card = screen.getByRole('button', { name: 'Прорицание (Auspex)' })
  fireEvent.click(card)
  click('На лист')
  await saved()
  click('Удалить запись')
  await saved()
  click('Дисциплины')
  click('Удалить с листа')
  await saved()
  click('⚙ Настройки')
  const data = useCompanion.getState().snapshot!
  const raw = JSON.stringify(data)
  const file = new File([raw], 'backup.json', { type: 'application/json' })
  fireEvent.change(screen.getByLabelText('Импорт JSON (резервная копия или 0.1)'), {
    target: { files: [file] },
  })
  await screen.findByRole('button', { name: 'Подтвердить импорт' })
  click('Подтвердить импорт')
  await saved()
  expect(useCompanion.getState().snapshot?.characters[0].experience).toBe(5)
})

test('локальный портрет и отклонение неподдерживаемого типа', async () => {
  await expect(toImage(new File(['bad'], 'bad.txt', { type: 'text/plain' }))).rejects.toThrow()
  const c = createCharacter('Портрет')
  c.portrait = 'data:image/png;base64,AAAA'
  await db.update(() => ({ ...createSnapshot(), characters: [c], activeCharacterId: c.id }))
  await openApp()
  click('Посмотреть портрет')
  expect(screen.getByRole('dialog', { name: 'Просмотр портрета' })).toBeTruthy()
  click('Закрыть портрет')
  click('Редактировать')
  vi.spyOn(window, 'confirm').mockReturnValue(true)
  click('Удалить портрет')
  await saved()
  expect(useCompanion.getState().snapshot?.characters[0].portrait).toBe('')
  fireEvent.change(screen.getByLabelText('Загрузить портрет'), {
    target: { files: [new File(['bad'], 'bad.txt', { type: 'text/plain' })] },
  })
  await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('PNG'))
})
