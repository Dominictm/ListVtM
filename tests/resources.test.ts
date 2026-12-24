import { describe, expect, test } from 'vitest'
import {
  generationRules,
  generationFor,
  toggleMarker,
  changeBlood,
  spendBlood,
  changeGeneration,
  nextTurn,
  suggestedHumanity,
  suggestedWillpower,
  selectPath,
} from '../src/engine/resources'
import { createCharacter } from '../src/database/model'
import { moralPaths } from '../src/data/moralPaths'

describe('Кровь и мораль', () => {
  test('BM01: таблица 4–13 и 3-е без потолка', () => {
    expect(Object.keys(generationRules)).toHaveLength(11)
    expect(generationFor('6')).toEqual({ maxBlood: 30, perTurn: 6, maxTrait: 7 })
    expect(generationFor('13')).toEqual({ maxBlood: 10, perTurn: 1, maxTrait: 5 })
    expect(generationFor('3')?.maxBlood).toBeNull()
  })
  test('BM02: пользовательские поколения явно определяются', () => {
    expect(generationFor('14')).toBeUndefined()
    expect(generationFor('15')).toBeUndefined()
    expect(generationFor('')).toBeUndefined()
    expect(generationFor('14', { maxBlood: 8, perTurn: 1, maxTrait: 5 })?.maxBlood).toBe(8)
  })
  test('BM03: кумулятивное заполнение и снятие', () => {
    expect(toggleMarker(24, 18, 30)).toBe(18)
    expect(toggleMarker(18, 18, 30)).toBe(17)
    expect(toggleMarker(1, 1, 30)).toBe(0)
    expect(toggleMarker(0, 30, 30)).toBe(30)
  })
  test('BM04/06: ручной расход сверх справочного лимита и сброс хода', () => {
    const c = createCharacter('Тест')
    c.blood.current = 2
    const first = spendBlood(c)
    expect(first.blood.current).toBe(1)
    expect(first.blood.spentThisTurn).toBe(1)
    const second = spendBlood(first)
    expect(second.blood.current).toBe(0)
    expect(second.blood.spentThisTurn).toBe(2)
    expect(() => spendBlood(second)).toThrow()
    expect(nextTurn(second).blood.spentThisTurn).toBe(0)
  })
  test('BM05: 6→3→6, запрет тихого обрезания', () => {
    let c = changeGeneration(createCharacter('Тест'), '6')
    c = changeBlood(c, 24)
    c = changeGeneration(c, '3')
    expect(c.blood.current).toBe(24)
    c = changeGeneration(c, '6')
    expect(c.blood.current).toBe(24)
    expect(() => changeGeneration(c, '13')).toThrow()
    c = changeGeneration(c, '13', undefined, true)
    expect(c.blood.current).toBe(10)
    expect(c.journal.at(-1)?.detail).toContain('24')
  })
  test('BM05: лимиты черт и подтверждение', () => {
    let c = changeGeneration(createCharacter('Тест'), '6')
    c.traits.strength = 7
    expect(() => changeGeneration(c, '13')).toThrow()
    c = changeGeneration(c, '13', undefined, true)
    expect(c.traits.strength).toBe(5)
  })
  test('BM08/09: подсказка и независимый рейтинг', () => {
    const c = createCharacter('Тест')
    c.virtues.conscience = 3
    c.virtues.selfcontrol = 4
    c.virtues.courage = 4
    c.morality.rating = 5
    expect(suggestedHumanity(c)).toBe(7)
    expect(suggestedWillpower(c)).toBe(4)
    const next = selectPath(c, 'kaina')
    expect(next.morality.rating).toBe(5)
    expect(next.virtues.conscience).toBe(3)
    expect(suggestedHumanity(next)).toBeNull()
  })
  test('BM10: 15 записей, уникальные идентификаторы, иерархия', () => {
    expect(moralPaths).toHaveLength(15)
    expect(new Set(moralPaths.map((p) => p.id)).size).toBe(15)
    expect(moralPaths.every((p) => p.sins.length === 10 && p.source)).toBe(true)
    expect(moralPaths.find((p) => p.id === 'kaina')?.virtues).toEqual(['conviction', 'instinct'])
  })
  test('BM11: невалидный ввод', () => {
    const c = createCharacter('Тест')
    for (const n of [-1, 1.5, NaN, Infinity, 11]) {
      expect(() => changeBlood(c, n)).toThrow()
    }
    expect(() => toggleMarker(0, 0, 10)).toThrow()
    expect(() => changeGeneration(c, '15')).toThrow()
    expect(() => selectPath(c, 'missing')).toThrow()
  })
})
