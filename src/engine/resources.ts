import { type Character, type GenerationLimits, generationLimitSchema } from '../database/model'
import { moralPaths } from '../data/moralPaths'
import { selectEffects } from './effects'
import { finishPeriod } from './combatEffects'

export const generationRules: Readonly<Record<string, GenerationLimits>> = {
  '3': { maxBlood: null, perTurn: null, maxTrait: 10 },
  '4': { maxBlood: 50, perTurn: 10, maxTrait: 9 },
  '5': { maxBlood: 40, perTurn: 8, maxTrait: 8 },
  '6': { maxBlood: 30, perTurn: 6, maxTrait: 7 },
  '7': { maxBlood: 20, perTurn: 4, maxTrait: 6 },
  '8': { maxBlood: 15, perTurn: 3, maxTrait: 5 },
  '9': { maxBlood: 14, perTurn: 2, maxTrait: 5 },
  '10': { maxBlood: 13, perTurn: 1, maxTrait: 5 },
  '11': { maxBlood: 12, perTurn: 1, maxTrait: 5 },
  '12': { maxBlood: 11, perTurn: 1, maxTrait: 5 },
  '13': { maxBlood: 10, perTurn: 1, maxTrait: 5 },
}
export function generationFor(
  generation: string,
  custom?: GenerationLimits,
): GenerationLimits | undefined {
  const key = generation.trim()
  return Object.hasOwn(generationRules, key)
    ? generationRules[key]
    : custom && generationLimitSchema.parse(custom)
}
export function requireLimits(c: Character): GenerationLimits {
  const limits = effectiveLimits(c)
  if (!limits) throw new Error('Укажите ограничения поколения.')
  return limits
}
export function effectiveLimits(c: Character): GenerationLimits | undefined {
  const base = generationFor(c.generation, c.customLimits)
  if (!base) return undefined
  const effects = selectEffects(c, ['maxBlood', 'bloodPerTurn'])
  const sum = (kind: 'maxBlood' | 'bloodPerTurn') =>
    effects
      .filter((effect) => effect.kind === kind)
      .reduce((total, effect) => total + effect.value, 0)
  return {
    ...base,
    maxBlood: base.maxBlood === null ? null : Math.max(0, base.maxBlood + sum('maxBlood')),
    perTurn: base.perTurn === null ? null : Math.max(0, base.perTurn + sum('bloodPerTurn')),
  }
}
function validateNumber(n: number, max: number | null) {
  if (!Number.isSafeInteger(n) || n < 0 || (max !== null && n > max))
    throw new Error('Недопустимое значение.')
}
export function toggleMarker(current: number, n: number, max: number): number {
  validateNumber(current, max)
  validateNumber(n, max)
  if (n === 0) throw new Error('Выберите маркер от 1.')
  return current === n ? n - 1 : n
}
function record(c: Character, detail: string, reason?: string): Character {
  return {
    ...c,
    journal: [
      ...c.journal,
      { at: new Date().toISOString(), detail, ...(reason ? { reason } : {}) },
    ],
  }
}
export function changeBlood(c: Character, n: number): Character {
  validateNumber(n, requireLimits(c).maxBlood)
  return { ...c, blood: { ...c.blood, current: n } }
}
export function spendBlood(c: Character): Character {
  requireLimits(c)
  if (c.blood.current <= 0) throw new Error('Запас крови исчерпан.')
  return record(
    { ...c, blood: { current: c.blood.current - 1, spentThisTurn: c.blood.spentThisTurn + 1 } },
    'Расход крови: −1',
  )
}
export function nextTurn(c: Character): Character {
  return record(
    finishPeriod({ ...c, blood: { ...c.blood, spentThisTurn: 0 } }, 'turn'),
    'Новый ход',
  )
}
export function generationConflicts(
  c: Character,
  gen: string,
  custom?: GenerationLimits,
): string[] {
  const limits = effectiveLimits({ ...c, generation: gen, customLimits: custom })
  if (!gen.trim() || !limits) throw new Error('Укажите ограничения поколения.')
  const result: string[] = []
  if (limits.maxBlood !== null && c.blood.current > limits.maxBlood)
    result.push('Кровь: ' + c.blood.current + ' → ' + limits.maxBlood)
  for (const [key, n] of Object.entries(c.traits))
    if (n > limits.maxTrait) result.push(key + ': ' + n + ' → ' + limits.maxTrait)
  for (const e of c.owned)
    if (
      ['discipline', 'background', 'skill', 'talent', 'knowledge'].includes(e.category) &&
      e.rating > limits.maxTrait
    )
      result.push(e.name + ': ' + e.rating + ' → ' + limits.maxTrait)
  return result
}
export function changeGeneration(
  c: Character,
  gen: string,
  custom?: GenerationLimits,
  confirm = false,
): Character {
  const conflicts = generationConflicts(c, gen, custom)
  if (conflicts.length && !confirm)
    throw new Error('Подтвердите изменение: ' + conflicts.join('; '))
  const limits = effectiveLimits({ ...c, generation: gen, customLimits: custom })!
  const next = {
    ...c,
    generation: gen.trim(),
    customLimits: Object.hasOwn(generationRules, gen.trim()) ? undefined : custom,
    blood: {
      ...c.blood,
      current:
        limits.maxBlood === null ? c.blood.current : Math.min(c.blood.current, limits.maxBlood),
    },
    traits: Object.fromEntries(
      Object.entries(c.traits).map(([k, v]) => [k, Math.min(v, limits.maxTrait)]),
    ),
    owned: c.owned.map((e) =>
      ['discipline', 'background', 'skill', 'talent', 'knowledge'].includes(e.category)
        ? { ...e, rating: Math.min(e.rating, limits.maxTrait) }
        : e,
    ),
  }
  return record(
    next,
    'Поколение: ' +
      c.generation +
      ' → ' +
      gen +
      (conflicts.length ? ' (' + conflicts.join('; ') + ')' : ''),
  )
}
export function pathFor(c: Character) {
  return [...moralPaths, ...c.customPaths].find((p) => p.id === c.morality.pathId)
}
export function selectPath(c: Character, id: string): Character {
  const path = [...moralPaths, ...c.customPaths].find((p) => p.id === id)
  if (!path) throw new Error('Путь не найден.')
  return { ...c, morality: { ...c.morality, pathId: id } }
}
export function suggestedHumanity(c: Character): number | null {
  return c.morality.pathId === 'chelovechnost'
    ? Math.min(10, c.virtues.conscience + c.virtues.selfcontrol)
    : null
}
export function suggestedWillpower(c: Character): number {
  return c.virtues.courage
}
