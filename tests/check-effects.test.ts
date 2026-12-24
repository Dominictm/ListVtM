import { expect, test } from 'vitest'
import { createCharacter } from '../src/database/model'
import { calculateCheck, effectSchema, expireEffects } from '../src/engine/effects'

test.each([
  ['01', 4, 'athletics', 0, 6, 4, 6, false],
  ['02', 4, 'drive', 0, 6, 4, 7, false],
  ['03', 4, 'medicine', 0, 6, 4, 6, true],
  ['04', 4, 'athletics', 1, 6, 5, 6, false],
  ['05', 4, 'drive', 1, 6, 5, 6, false],
  ['06', 4, 'medicine', 1, 6, 5, 6, false],
  ['07', 4, 'drive', 0, 7, 4, 8, false],
  ['08', 4, 'drive', 0, 8, 4, 9, false],
  ['09', 0, 'athletics', 0, 6, 0, 6, true],
  ['10', 4, 'medicine', 0, 6, 4, 6, false],
  ['11', 4, 'custom_skill', 0, 6, 4, 7, false],
  ['15', 4, 'drive', 0, 9, 4, 10, false],
  ['16', 4, 'unknown_category', 0, 6, 4, 6, false],
] as const)('TC-%s', (id, attr, ability, rating, difficulty, pool, expectedDifficulty, blocked) => {
  const c = createCharacter()
  c.customAbilityCategories = { custom_skill: 'skill' }
  c.traits = { dexterity: attr, [ability]: rating }
  const result = calculateCheck(
    c,
    `dexterity + ${ability}`,
    0,
    difficulty,
    c.traits,
    'check',
    'any',
    [],
    'any',
    id === '10',
  )
  expect(result).toMatchObject({ pool, difficulty: expectedDifficulty, blocked })
  if (id === '03') expect(result.blockReasons[0]).toContain('познание')
  if (id === '09') expect(result.blockReasons[0]).toContain('итоговый пул равен 0')
})

test('TC-12–14: повторный расчёт и переходы 0 → 1 → 0', () => {
  const c = createCharacter()
  const traits = { dexterity: 4, drive: 0, etiquette: 0 }
  const run = () => calculateCheck(c, 'dexterity + drive', 0, 6, traits).difficulty
  expect(run()).toBe(7)
  expect(run()).toBe(7)
  expect(calculateCheck(c, 'dexterity + drive + etiquette', 0, 6, traits).difficulty).toBe(7)
  traits.drive = 1
  expect(run()).toBe(6)
  traits.drive = 0
  expect(run()).toBe(7)
})

const effect = (id: string, overrides: Partial<ReturnType<typeof effectSchema.parse>> = {}) =>
  effectSchema.parse({
    id,
    source: id,
    sourceType: 'author',
    active: true,
    duration: 'roll',
    remaining: 1,
    group: '',
    conditionTrait: '',
    checkType: 'any',
    kind: 'pool',
    trait: '',
    value: 1,
    ...overrides,
  })

test('условия, временные значения, несовместимость, автоуспехи и длительность', () => {
  const c = createCharacter()
  c.traits = { strength: 3, brawl: 4 }
  c.effects = [
    effect('temporary', { kind: 'trait', trait: 'strength', value: 2 }),
    effect('weak', { group: 'same' }),
    effect('strong', { group: 'same', value: 3 }),
    effect('wrong', { conditionTrait: 'perception' }),
    effect('inactive', { active: false }),
    effect('auto', { kind: 'automatic', value: 2 }),
    effect('difficulty', { kind: 'difficulty', value: -2 }),
  ]
  const result = calculateCheck(c, 'strength + brawl', 1, 6, c.traits)
  expect(result.pool).toBe(13)
  expect(result.effective.strength).toBe(5)
  expect(result.difficulty).toBe(4)
  expect(result.automaticSuccesses).toBe(2)
  expect(result.applied.map((e) => e.id).sort()).toEqual([
    'auto',
    'difficulty',
    'strong',
    'temporary',
  ])
  expect(c.traits.strength).toBe(3)
  expect(c.specializations).toEqual([])
  expect(
    expireEffects(c.effects, 'roll', new Set(result.applied.map((e) => e.id))).find(
      (e) => e.id === 'temporary',
    )?.active,
  ).toBe(false)
})

test('ранения влияют на физические проверки, полный урон блокирует их', () => {
  const c = createCharacter()
  c.traits = { strength: 5, perception: 4 }
  c.damages[0] = c.damages[1] = 'lethal'
  expect(calculateCheck(c, 'strength', 0, 6, c.traits).pool).toBe(4)
  expect(calculateCheck(c, 'perception', 0, 6, c.traits).pool).toBe(4)
  c.damages.fill('lethal')
  expect(calculateCheck(c, 'strength', 0, 6, c.traits).blocked).toBe(true)
  expect(calculateCheck(c, 'perception', 0, 6, c.traits).blocked).toBe(false)
})
