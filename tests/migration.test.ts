import 'fake-indexeddb/auto'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { CompanionDatabase } from '../src/database/repository'
import { createCharacter } from '../src/database/model'
import { migrateLegacy, migrateDesign, designKeys, parseBackup } from '../src/database/migration'

let db: CompanionDatabase
beforeEach(() => {
  db = new CompanionDatabase('audit-test-db')
})
afterEach(async () => {
  await db.delete()
})
const old = {
  characters: [
    {
      id: 'a',
      name: 'Вампир',
      generation: '6',
      pathName: 'Человечность',
      pathRating: 5,
      traits: { strength: 4 },
      virtues: { conscience: 3, selfcontrol: 4 },
      owned: [],
      resources: { blood: 24, will: 5, health: 7 },
      unknownData: 'retained',
    },
  ],
  currentId: 'a',
  library: [],
  history: [],
  settings: { difficulty: 6, ones: 'cancel' },
}

test('BM07: перенос старого JSON, неизвестные поля в исходном снимке', () => {
  const result = migrateLegacy(old)
  const c = result.characters[0]
  expect(c.blood.current).toBe(24)
  expect(c.morality.rating).toBe(5)
  expect(c.morality.pathId).toBe('chelovechnost')
  expect(c.legacy).toEqual(old.characters[0])
  expect(parseBackup(result)).toEqual(result)
})
test('невалидные файлы и ссылки отклоняются', () => {
  expect(() => migrateLegacy({ ...old, currentId: 'unknown' })).toThrow()
  expect(() => migrateLegacy({ ...old, characters: [] })).toThrow()
  expect(() => parseBackup({ schemaVersion: 99 })).toThrow()
  const snapshot = migrateLegacy(old)
  snapshot.characters[0].portrait = 'https://example.com/portrait.png'
  expect(() => parseBackup(snapshot)).toThrow()
})
test('макет: отдельные паспорт, портрет, заметки и прозрачность', () => {
  const data = {
    [designKeys[0]]: JSON.stringify({
      name: 'Тест',
      clan: 'brujah',
      fields: { passportPlayer: 'Игрок' },
    }),
    [designKeys[1]]: 'data:image/png;base64,AAAA',
    [designKeys[2]]: '{"notesText":"Запись"}',
    [designKeys[3]]: '{"visibility":0}',
  }
  const imported = migrateDesign(data)
  expect(imported.character.name).toBe('Тест')
  expect(imported.character.passport.player).toBe('Игрок')
  expect(imported.character.dossier.notes).toBe('Запись')
  expect(imported.visibility).toBe(0)
  expect(migrateDesign(data).fingerprint).toBe(imported.fingerprint)
  expect(() => migrateDesign({ [designKeys[1]]: 'javascript:bad' })).toThrow()
})
// F8 (library-vampire): библиотека пользователя переживает миграцию и импорт.
test('F8: миграция и импорт сохраняют пользовательские записи library', () => {
  const userLibrary = [
    {
      id: 'lib-1',
      name: 'Мой ритуал',
      category: 'ritual',
      rating: 2,
      note: 'Описание',
      formula: '',
      difficulty: 6,
      bonus: 0,
      author: true,
      source: 'Авторское',
    },
  ]
  const migrated = migrateLegacy({ ...old, library: userLibrary })
  expect(migrated.library).toEqual(userLibrary)
  // импорт: parseBackup принимает снапшот с непустой библиотекой и не меняет её
  expect(parseBackup(migrated).library).toEqual(userLibrary)
})

test('изолированное хранение двух персонажей, атомарность и повторное чтение', async () => {
  const s = await db.load()
  await db.update((v) => ({ ...v, characters: [...v.characters, createCharacter('Второй')] }))
  await Promise.all([
    db.update((v) => ({
      ...v,
      characters: v.characters.map((c, i) =>
        i === 0 ? { ...c, blood: { ...c.blood, current: 4 } } : c,
      ),
    })),
    db.update((v) => ({
      ...v,
      characters: v.characters.map((c, i) =>
        i === 1 ? { ...c, blood: { ...c.blood, current: 2 } } : c,
      ),
    })),
  ])
  const before = await db.load()
  expect(before.characters.map((c) => c.blood.current)).toEqual([4, 2])
  await expect(db.update((v) => ({ ...v, activeCharacterId: 'missing' }))).rejects.toThrow()
  expect(await db.load()).toEqual(before)
  expect(s.characters).toHaveLength(1)
})
