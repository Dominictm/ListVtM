import { expect, test } from 'vitest'
import { createCharacter, entrySchema } from '../src/database/model'
import { effectSchema, calculateCheck } from '../src/engine/effects'
import {
  activateVerifiedPower,
  applyEffect,
  combatModifiers,
  dealDamage,
  finishPeriod,
  healDamage,
  extraActions,
} from '../src/engine/combatEffects'
import { changeBlood, nextTurn, requireLimits } from '../src/engine/resources'
import { verifiedPowers } from '../src/engine/libraryEffects'
import audit from '../doc/specs/combat-resource-effects/library-source-audit.json'

const effect = (id: string, overrides: Partial<ReturnType<typeof effectSchema.parse>>) =>
  effectSchema.parse({
    id,
    source: id,
    sourceType: 'author',
    active: true,
    duration: 'manual',
    remaining: 1,
    group: '',
    conditionTrait: '',
    checkType: 'any',
    kind: 'damage',
    trait: '',
    value: 2,
    damageType: 'lethal',
    ...overrides,
  })

test('урон, сопротивление, иммунитет и отдельные состояния здоровья', () => {
  let c = createCharacter()
  c.effects = [
    effect('resistance', { kind: 'resistance', value: 1 }),
    effect('immunity', { kind: 'immunity', damageType: 'bashing' }),
  ]
  c = dealDamage(c, 'bashing', 5)
  expect(c.damages.filter(Boolean)).toHaveLength(0)
  c = dealDamage(c, 'lethal', 3)
  expect(c.damages.filter(Boolean)).toHaveLength(2)
  c = dealDamage(c, 'aggravated', 2)
  expect(c.damages.slice(0, 4)).toEqual(['aggravated', 'aggravated', 'lethal', 'lethal'])
  c = healDamage(c, 'any', 1)
  expect(c.damages.filter(Boolean)).toHaveLength(3)
  c = dealDamage(c, 'lethal', 7)
  expect(c.healthStatus).toBe('torpor')
  c = dealDamage(c, 'aggravated', 1)
  expect(c.healthStatus).toBe('dead')
  expect(() => healDamage(c, 'any', 1)).toThrow()
})

test('применение к цели, периодический эффект, ресурс и предел', () => {
  const source = createCharacter()
  let target = createCharacter()
  source.effects = [
    effect('periodic', { kind: 'periodicDamage', duration: 'turn', remaining: 2, template: true }),
    effect('max', { kind: 'maxBlood', value: 2, duration: 'scene', damageType: 'any' }),
    effect('blood', { kind: 'blood', value: 2, damageType: 'any' }),
  ]
  target = applyEffect(source, target, 'periodic')
  target = applyEffect(source, target, 'periodic')
  expect(target.effects).toHaveLength(1)
  target = nextTurn(target)
  expect(target.damages.filter(Boolean)).toHaveLength(2)
  target = nextTurn(target)
  expect(target.damages.filter(Boolean)).toHaveLength(4)
  expect(target.effects[0].active).toBe(false)
  target = applyEffect(source, target, 'max')
  expect(requireLimits(target).maxBlood).toBe(12)
  target = changeBlood(target, 10)
  target = applyEffect(source, target, 'blood')
  expect(target.blood.current).toBe(12)
  target = finishPeriod(target, 'scene')
  expect(target.blood.current).toBe(10)
  expect(() => applyEffect(source, target, 'blood')).toThrow()
})

test('подтверждённые основные точки дисциплин, расход и истечение хода', () => {
  let c = createCharacter()
  c.blood.current = 7
  c.generation = '8'
  c.traits = { strength: 3, dexterity: 4, stamina: 3 }
  c.owned = ['potence', 'fortitude', 'celerity'].map((name) =>
    entrySchema.parse({
      id: name,
      libraryId: `discipline-${name}`,
      name,
      category: 'discipline',
      rating: 3,
      note: '',
      formula: '',
      difficulty: 6,
      bonus: 0,
      author: false,
    }),
  )
  expect(calculateCheck(c, 'strength', 0, 6, c.traits).pool).toBe(6)
  expect(calculateCheck(c, 'dexterity', 0, 6, c.traits).pool).toBe(7)
  expect(calculateCheck(c, 'stamina', 0, 6, c.traits, 'soak', 'lethal').pool).toBe(6)
  expect(calculateCheck(c, '0', 0, 6, c.traits, 'soak', 'aggravated').pool).toBe(3)
  expect(combatModifiers(c, 'aggravated').soak).toBe(3)
  c = activateVerifiedPower(c, 'potence')
  expect(calculateCheck(c, 'strength', 0, 6, c.traits)).toMatchObject({
    pool: 3,
    automaticSuccesses: 3,
  })
  c = activateVerifiedPower(c, 'celerity', 3)
  expect(c.blood.current).toBe(3)
  expect(extraActions(c)).toBe(3)
  expect(calculateCheck(c, 'dexterity', 0, 6, c.traits).pool).toBe(4)
  expect(() => activateVerifiedPower(c, 'celerity', 1)).toThrow()
  c = nextTurn(c)
  expect(extraActions(c)).toBe(0)
  expect(calculateCheck(c, 'strength', 0, 6, c.traits).pool).toBe(6)
})

test('проверенные достоинства и недостатки требуют подходящих условий', () => {
  const c = createCharacter()
  c.traits = { charisma: 3, leadership: 3, perception: 4 }
  c.owned = ['merit-prirozhdennyy-lider', 'merit-charuy-golos', 'flaw-vdn0000000001000'].map((id) =>
    entrySchema.parse({
      id,
      libraryId: id,
      name: id,
      category: id.startsWith('merit') ? 'merit' : 'flaw',
      rating: 0,
      note: '',
      formula: '',
      difficulty: 6,
      bonus: 0,
      author: false,
    }),
  )
  expect(calculateCheck(c, 'charisma + leadership', 0, 6, c.traits)).toMatchObject({
    pool: 8,
    difficulty: 6,
  })
  expect(
    calculateCheck(c, 'charisma + leadership', 0, 6, c.traits, 'check', 'any', ['voice'])
      .difficulty,
  ).toBe(4)
  expect(
    calculateCheck(c, 'perception', 0, 6, c.traits, 'check', 'any', ['hearing']).difficulty,
  ).toBe(8)
  expect(calculateCheck(c, 'perception', 0, 6, c.traits).difficulty).toBe(6)
})

test('аудит содержит все карточки, автоматизированные правила имеют подтверждённую страницу', () => {
  expect(audit.cards).toHaveLength(984)
  expect(new Set(audit.cards.map((card) => card.id)).size).toBe(984)
  expect(
    audit.cards
      .filter((card) => card.status === 'verified-mechanics-scope')
      .map((card) => card.id)
      .sort(),
  ).toEqual(Object.keys(verifiedPowers).sort())
  for (const [id, source] of Object.entries(verifiedPowers)) {
    expect(audit.cards.find((card) => card.id === id)?.verifiedSource?.printedPage).toBe(
      source.page,
    )
  }
})
