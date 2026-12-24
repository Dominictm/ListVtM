import { describe, expect, test } from 'vitest'
import { calculatePool, formulaTraits, rollPool } from '../src/engine/dice'
import { characterSchema, createCharacter } from '../src/database/model'

describe('утверждённый алгоритм броска', () => {
  const cases: [number[], number[], boolean, number, number][] = [
    [[10, 1, 6, 10, 6], [], false, 6, 3],
    [[10, 1, 6, 10, 6], [8], true, 6, 4],
    [[6, 10, 10], [1, 10, 6], true, 6, 5],
    [[10, 1, 8, 1, 10, 6], [], true, 6, 2],
    [[10, 9, 8, 6, 1, 1, 3], [], true, 6, 2],
    [[10, 8, 6], [1], true, 6, 3],
    [[10, 10, 10], [1, 1, 1], true, 6, 3],
    [[10, 1], [], true, 6, 0],
    [[10, 9, 1], [], true, 6, 1],
    [[10, 10], [10, 10, 10, 6, 1], true, 6, 6],
    [[10, 10], [], false, 6, 2],
    [[10, 8, 7, 6, 1], [], true, 8, 1],
    [[10, 1, 1, 1], [], true, 6, 0],
  ]
  test.each(cases)(
    '%j + %j, specialization %s, difficulty %s → %s',
    (main, extra, specialization, difficulty, expected) => {
      const sequence = [...main, ...extra]
      let index = 0
      const result = rollPool(
        main.length,
        difficulty,
        'cancel',
        () => (sequence[index++] - 0.5) / 10,
        { specialization },
      )
      expect(result.net).toBe(expected)
      expect(result.dice).toEqual(main)
      expect(result.details.map((die) => die.value)).toEqual(sequence)
      expect(index).toBe(sequence.length)
      expect(
        result.details.filter((die) => die.cancelled).every((die) => !die.exploded && !die.success),
      ).toBe(true)
      expect(
        result.details
          .filter((die) => die.type === 'extra' && die.value === 1)
          .every((die) => die.ignoredOne),
      ).toBe(true)
    },
  )
  test('автоуспехи и защита от бесконечной цепочки', () => {
    const result = rollPool(1, 6, 'ignore', () => 0, { automaticSuccesses: 2 })
    expect(result.net).toBe(2)
    expect(result.botch).toBe(false)
    expect(() => rollPool(1, 6, 'cancel', () => 0.99, { specialization: true })).toThrow(/цепочк/)
  })
  test('отмена по убыванию сохраняет исходный порядок и идентификаторы', () => {
    const sequence = [6, 10, 1, 9, 1]
    const result = rollPool(5, 6, 'cancel', () => (sequence.shift()! - 0.5) / 10)
    expect(result.details.filter((die) => die.cancelled).map((die) => die.value)).toEqual([10, 9])
    expect(new Set(result.details.map((die) => die.id)).size).toBe(5)
  })
})

test('порог специализации и сохранение имени', () => {
  const c = createCharacter()
  c.traits = { strength: 3, brawl: 4, Авторская: 5 }
  let parsed = characterSchema.parse(c)
  expect(parsed.specializations).toEqual([
    { id: 'auto:brawl', traitId: 'brawl', name: '' },
    { id: 'auto:Авторская', traitId: 'Авторская', name: '' },
  ])
  parsed.specializations[0].name = 'Захваты'
  parsed.traits.brawl = 3
  parsed = characterSchema.parse(parsed)
  expect(parsed.specializations[0].name).toBe('Захваты')
  parsed.traits.brawl = 5
  parsed = characterSchema.parse(parsed)
  expect(parsed.specializations).toEqual([
    { id: 'auto:brawl', traitId: 'brawl', name: 'Захваты' },
    { id: 'auto:Авторская', traitId: 'Авторская', name: '' },
  ])
})

test('авторская характеристика с дефисом доступна в проверке', () => {
  const traits = { 'Сверх-слух': 4 }
  expect(calculatePool('Сверх-слух', traits)).toBe(4)
  expect(formulaTraits('Сверх-слух', traits)).toEqual(['Сверх-слух'])
})
