import { expect, test } from 'vitest'
import {
  characterSchema,
  createCharacter,
  createSnapshot,
  snapshotSchema,
} from '../src/database/model'
import {
  addSpecialization,
  changeSpecialization,
  removeSpecialization,
  resolveCustomFormula,
  specializationLibraryFileSchema,
  traitName,
  libraryTraitId,
  ownedTraitId,
} from '../src/database/specializations'
import {
  importSpecializationLibrary,
  saveLibrarySpecialization,
  specializationCatalog,
} from '../src/data/specializationLibrary'
import { calculateCheck } from '../src/engine/effects'

test('миграция карты и свободного текста выполняется единожды и сохраняет остаток', () => {
  const input = {
    ...createCharacter(),
    traits: { brawl: 4, perception: 4, alertness: 3 },
    specializations: { brawl: 'Захваты' },
    specifications:
      'Бдительность — Подслушивание\nВосприятие: Острый слух\nДрака: Броски\nнеясная запись',
  }
  const migrated = characterSchema.parse(input)
  expect(migrated.specializations.map((row) => [row.traitId, row.name])).toEqual([
    ['brawl', 'Захваты'],
    ['alertness', 'Подслушивание'],
    ['perception', 'Острый слух'],
  ])
  expect(migrated.specializationNotes).toBe('Драка: Броски\nнеясная запись')
  expect(migrated.specifications).toBe(input.specifications)
  expect(characterSchema.parse(migrated)).toEqual(migrated)
  const deleted = characterSchema.parse(
    removeSpecialization(migrated, migrated.specializations[2].id),
  )
  expect(deleted.specializations.some((row) => row.traitId === 'perception')).toBe(false)
  expect(characterSchema.parse(deleted)).toEqual(deleted)
  const restored = characterSchema.parse(
    addSpecialization(deleted, { id: 'restored', traitId: 'perception', name: 'Ночное зрение' }),
  )
  expect(restored.specializations.find((row) => row.id === 'restored')?.name).toBe('Ночное зрение')
  expect(restored.dismissedSpecializations).not.toContain('perception')
  expect(() =>
    addSpecialization(restored, { id: 'duplicate', traitId: 'perception', name: 'Дубликат' }),
  ).toThrow()
  expect(() =>
    addSpecialization(restored, { id: 'low', traitId: 'alertness', name: 'Низкий' }),
  ).toThrow()
})

test('связь и формула авторской способности сохраняются при переименовании', () => {
  let c = characterSchema.parse({
    ...createCharacter(),
    traits: { custom_stable: 4, strength: 2 },
    customTraitNames: { custom_stable: 'Особая черта' },
  })
  c = changeSpecialization(c, c.specializations[0].id, 'Точность')
  const id = c.specializations[0].id
  c = characterSchema.parse({ ...c, customTraitNames: { custom_stable: 'Новая черта' } })
  expect(c.specializations[0]).toMatchObject({ id, traitId: 'custom_stable', name: 'Точность' })
  expect(traitName(c, 'custom_stable')).toBe('Новая черта')
  expect(resolveCustomFormula(c, 'strength + Новая черта')).toBe('strength + custom_stable')
  expect(calculateCheck(c, 'Новая черта', 0, 6, c.traits)).toMatchObject({
    pool: 4,
    participants: ['custom_stable'],
  })
  c.traits.custom_stable = 3
  expect(() => changeSpecialization(c, id, 'Другая')).toThrow()
})

test('библиотечные связи, архив, перенос и конфликт ID', () => {
  let s = createSnapshot()
  const builtIn = specializationCatalog(s).find(
    (item) => item.id === 'specialization-bditelnost-podslushivanie',
  )!
  expect(builtIn.traitIds).toEqual(['alertness'])
  const own = {
    ...builtIn,
    id: 'mine',
    name: 'Слух и зрение',
    traitIds: ['perception', 'alertness'],
    author: true,
  }
  s = saveLibrarySpecialization(s, own)
  s = snapshotSchema.parse(s)
  expect(specializationCatalog(s).find((row) => row.id === 'mine')).toEqual(own)
  s = saveLibrarySpecialization(s, { ...builtIn, archived: true })
  expect(specializationCatalog(s).find((row) => row.id === builtIn.id)?.archived).toBe(true)
  const parsed = specializationLibraryFileSchema.parse({
    schemaVersion: 1,
    specializations: [own, { ...own, name: 'Другая версия' }],
  })
  s = importSpecializationLibrary(s, parsed.specializations, () => 'clone')
  expect(s.specializationLibrary.find((row) => row.id === 'clone')?.name).toBe('Другая версия')
  expect(() =>
    specializationLibraryFileSchema.parse({ schemaVersion: 1, specializations: [{ id: 'bad' }] }),
  ).toThrow()
})

test('старые авторские ключи разных персонажей имеют самостоятельные библиотечные связи', () => {
  const a = { ...createCharacter('Первый'), traits: { Электроника: 4 } }
  const b = { ...createCharacter('Второй'), traits: { Электроника: 4 } }
  const first = libraryTraitId(a, 'Электроника')
  const second = libraryTraitId(b, 'Электроника')
  expect(first).not.toBe(second)
  const renamed = { ...a, customTraitNames: { Электроника: 'Новая электроника' } }
  expect(libraryTraitId(renamed, 'Электроника')).toBe(first)
})

test('вторичная способность создаёт специализацию и участвует в формуле', () => {
  const entry = {
    id: 'secondary-1',
    name: 'Электроника',
    category: 'knowledge',
    rating: 4,
    note: '',
    formula: '',
    difficulty: 6,
    bonus: 0,
  }
  const c = characterSchema.parse({
    ...createCharacter(),
    traits: { perception: 2 },
    owned: [entry],
  })
  const key = ownedTraitId(entry)
  expect(c.specializations[0].traitId).toBe(key)
  expect(calculateCheck(c, 'perception + Электроника', 0, 6, c.traits)).toMatchObject({
    pool: 6,
    participants: ['perception', key],
  })
})
