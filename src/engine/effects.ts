import { z } from 'zod'
import { attributes } from '../data/traits'
import { calculatePool, formulaTraits } from './dice'
import type { Character } from '../database/model'
import {
  abilityCategory,
  resolveCustomFormula,
  traitChoices,
  traitName,
} from '../database/specializations'
import { verifiedLibraryEffects } from './libraryEffects'

export const effectSchema = z.object({
  id: z.string().min(1),
  source: z.string().min(1),
  sourceType: z.enum([
    'discipline',
    'ritual',
    'merit',
    'flaw',
    'background',
    'equipment',
    'state',
    'blood',
    'author',
  ]),
  active: z.boolean(),
  duration: z.enum(['roll', 'turn', 'scene', 'night', 'session', 'manual', 'permanent']),
  remaining: z.number().int().min(1).max(1000).default(1),
  group: z.string(),
  conditionTrait: z.string(),
  checkType: z.enum(['any', 'physical', 'other']),
  ownedId: z.string().default(''),
  minimumLevel: z.number().int().min(0).max(10).default(0),
  conditionState: z.enum(['any', 'injured', 'uninjured']).default('any'),
  kind: z.enum([
    'trait',
    'pool',
    'difficulty',
    'automatic',
    'block',
    'damage',
    'healing',
    'periodicDamage',
    'periodicHealing',
    'soak',
    'damagePool',
    'resistance',
    'immunity',
    'extraActions',
    'blood',
    'willpower',
    'maxBlood',
    'bloodPerTurn',
  ]),
  trait: z.string(),
  value: z.number().int().min(-50).max(50),
  damageType: z.enum(['any', 'bashing', 'lethal', 'aggravated']).default('any'),
  template: z.boolean().default(false),
  conditionTag: z.string().default(''),
})
export type Effect = z.infer<typeof effectSchema>
export type CheckEffectKind = 'trait' | 'pool' | 'difficulty' | 'automatic' | 'block'
export type CheckMode = 'check' | 'damage' | 'soak'
export type AppliedModifier = {
  id: string
  source: string
  sourceType: string
  kind: CheckEffectKind
  value: number
  trait: string
}
const physical = new Set(attributes[0].entries.map(([key]) => key))
const physicalSkills = new Set(['athletics', 'brawl', 'drive', 'firearms', 'melee', 'stealth'])

export function selectEffects(
  c: Character,
  kinds: Effect['kind'][],
  participants: string[] = [],
  checkType: Effect['checkType'] = 'any',
  damageType: Effect['damageType'] = 'any',
  tags: string[] = [],
) {
  const injuries = c.damages.filter(Boolean).length
  const eligible = [...c.effects, ...verifiedLibraryEffects(c)].filter(
    (e) =>
      kinds.includes(e.kind) &&
      e.active &&
      !e.template &&
      e.value !== 0 &&
      (!e.conditionTrait || participants.includes(e.conditionTrait)) &&
      (!e.conditionTag || tags.includes(e.conditionTag)) &&
      (e.checkType === 'any' || e.checkType === checkType) &&
      (damageType === 'any' || e.damageType === 'any' || e.damageType === damageType) &&
      (!e.ownedId ||
        c.owned.some((entry) => entry.id === e.ownedId && entry.rating >= e.minimumLevel)) &&
      (e.conditionState === 'any' ||
        (e.conditionState === 'injured' ? injuries > 0 : injuries === 0)) &&
      (e.kind !== 'trait' || participants.includes(e.trait)),
  )
  const seen = new Set<string>()
  const groups = new Set<string>()
  return eligible
    .sort((a, b) => Math.abs(b.value) - Math.abs(a.value) || a.id.localeCompare(b.id))
    .filter((e) => {
      if (seen.has(e.id) || (e.group && groups.has(e.group))) return false
      seen.add(e.id)
      if (e.group) groups.add(e.group)
      return true
    })
}

export function calculateCheck(
  c: Character,
  formula: string,
  manual: number,
  difficulty: number,
  traits: Record<string, number>,
  mode: CheckMode = 'check',
  damageType: Effect['damageType'] = 'any',
  tags: string[] = [],
  checkTypeOverride: Effect['checkType'] = 'any',
  allowUntrainedKnowledge = false,
) {
  if (
    !Number.isSafeInteger(manual) ||
    !Number.isInteger(difficulty) ||
    difficulty < 2 ||
    difficulty > 10
  )
    throw new Error('Проверьте модификатор и сложность.')
  formula = resolveCustomFormula(c, formula)
  traits = {
    ...Object.fromEntries(
      traitChoices(c)
        .filter((trait) => trait.id.startsWith('owned_'))
        .map((trait) => [trait.id, trait.rating]),
    ),
    ...traits,
  }
  const participants = formulaTraits(formula, traits)
  const hasAttribute = participants.some((key) =>
    attributes.some((group) => group.entries.some(([id]) => id === key)),
  )
  const checkType =
    mode !== 'check'
      ? 'physical'
      : checkTypeOverride !== 'any'
        ? checkTypeOverride
        : participants.some(
              (key) => physical.has(key) || (!hasAttribute && physicalSkills.has(key)),
            )
          ? 'physical'
          : 'other'
  const injuries = c.damages.filter(Boolean).length
  const kinds: Effect['kind'][] = ['trait', 'pool', 'difficulty', 'automatic', 'block']
  if (mode === 'soak') kinds.push('soak')
  if (mode === 'damage') kinds.push('damagePool')
  const selected = selectEffects(c, kinds, participants, checkType, damageType, tags)
  const effective = { ...traits }
  const applied: AppliedModifier[] = []
  let poolBonus = 0
  let difficultyBonus = 0
  let auto = 0
  let blocked = false
  for (const e of selected) {
    let value = e.value
    switch (e.kind) {
      case 'trait': {
        const old = effective[e.trait]
        effective[e.trait] = Math.max(0, Math.min(10, old + value))
        value = effective[e.trait] - old
        break
      }
      case 'pool':
      case 'soak':
      case 'damagePool':
        poolBonus += value
        break
      case 'difficulty':
        difficultyBonus += value
        break
      case 'automatic':
        auto += value
        break
      case 'block':
        blocked = true
        break
    }
    if (value)
      applied.push({
        id: e.id,
        source: e.source,
        sourceType: e.sourceType,
        kind: e.kind === 'soak' || e.kind === 'damagePool' ? 'pool' : (e.kind as CheckEffectKind),
        value,
        trait: e.trait,
      })
  }
  if (checkType === 'physical' && mode === 'check') {
    const penalty = [0, 0, -1, -1, -2, -2, -5, 0][injuries]
    if (injuries === 7) blocked = true
    if (penalty || injuries === 7)
      applied.push({
        id: 'health',
        source: 'Ранения',
        sourceType: 'state',
        kind: injuries === 7 ? 'block' : 'pool',
        value: injuries === 7 ? 1 : penalty,
        trait: '',
      })
    poolBonus += penalty
  }
  if (c.healthStatus === 'dead' || c.healthStatus === 'torpor') blocked = true
  const zeroAbilities = mode === 'check' ? participants.filter((key) => effective[key] === 0) : []
  const missingKnowledge = zeroAbilities.filter((key) => abilityCategory(c, key) === 'knowledge')
  const untrained = zeroAbilities.some((key) => abilityCategory(c, key) === 'skill')
  const basePool = calculatePool(formula, traits)
  const rawPool = calculatePool(formula, effective, false) + manual + poolBonus
  const finalPool = Math.max(0, Math.min(50, rawPool))
  const rawDifficulty = difficulty + difficultyBonus + Number(untrained)
  const finalDifficulty = Math.max(2, Math.min(10, rawDifficulty))
  const automaticSuccesses = Math.max(0, auto)
  const blockReasons = [
    ...(blocked ? ['Проверка недоступна из-за состояния персонажа или игрового эффекта.'] : []),
    ...(!allowUntrainedKnowledge && missingKnowledge.length
      ? [
          `Бросок недоступен: отсутствует необходимое познание (${missingKnowledge.map((key) => traitName(c, key)).join(', ')}).`,
        ]
      : []),
    ...(!finalPool && !automaticSuccesses ? ['Бросок недоступен: итоговый пул равен 0.'] : []),
  ]
  // Attribute the discarded part of a bounded total to the contributing effects.
  for (const [kind, excess] of [
    ['pool', rawPool - finalPool],
    ['difficulty', rawDifficulty - finalDifficulty],
    ['automatic', auto - automaticSuccesses],
  ] as const) {
    let remaining = excess
    for (const modifier of [...applied].reverse()) {
      if (modifier.kind !== kind || Math.sign(modifier.value) !== Math.sign(remaining)) continue
      const discarded =
        Math.sign(remaining) * Math.min(Math.abs(remaining), Math.abs(modifier.value))
      modifier.value -= discarded
      remaining -= discarded
      if (!remaining) break
    }
  }
  return {
    participants,
    effective,
    applied: applied.filter((modifier) => modifier.value !== 0),
    blocked: blockReasons.length > 0,
    blockReasons,
    missingKnowledge,
    basePool,
    pool: finalPool,
    difficulty: finalDifficulty,
    untrained,
    automaticSuccesses,
  }
}

export function expireEffects(
  effects: Effect[],
  duration: Effect['duration'],
  appliedIds?: Set<string>,
): Effect[] {
  return effects.map((effect) => {
    if (
      !effect.active ||
      effect.template ||
      effect.duration !== duration ||
      (appliedIds && !appliedIds.has(effect.id))
    )
      return effect
    return effect.remaining > 1
      ? { ...effect, remaining: effect.remaining - 1 }
      : { ...effect, active: false }
  })
}
