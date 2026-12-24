import type { Character } from '../database/model'
import { expireEffects, selectEffects, type Effect } from './effects'
import { effectiveLimits, requireLimits } from './resources'
import { libraryActivationEffect, verifiedPower } from './libraryEffects'

export type DamageType = Exclude<Effect['damageType'], 'any'>
const severity = { '': 0, bashing: 1, lethal: 2, aggravated: 3 }
const damageLabels = { bashing: 'ударный', lethal: 'летальный', aggravated: 'аггравированный' }
const healthLabels = { active: 'активен', torpor: 'торпор', dead: 'окончательная смерть' }
const directKinds: Effect['kind'][] = ['damage', 'healing', 'blood', 'willpower']
const periodicKinds: Effect['kind'][] = ['periodicDamage', 'periodicHealing']

function journal(c: Character, detail: string): Character {
  return { ...c, journal: [...c.journal, { at: new Date().toISOString(), detail }] }
}

export function combatModifiers(c: Character, damageType: DamageType) {
  const selected = selectEffects(
    c,
    ['immunity', 'resistance', 'soak', 'damagePool'],
    [],
    'physical',
    damageType,
  )
  const sum = (kind: Effect['kind']) =>
    selected
      .filter((effect) => effect.kind === kind)
      .reduce((total, effect) => total + effect.value, 0)
  return {
    immune: sum('immunity') > 0,
    resistance: Math.max(0, sum('resistance')),
    soak: sum('soak'),
    damagePool: sum('damagePool'),
    applied: selected,
  }
}

export function dealDamage(c: Character, type: DamageType, amount: number): Character {
  if (!Number.isSafeInteger(amount) || amount < 0 || amount > 50)
    throw new Error('Недопустимое число уровней урона.')
  if (c.healthStatus === 'dead') throw new Error('Окончательная смерть персонажа.')
  const modifiers = combatModifiers(c, type)
  const actual = modifiers.immune ? 0 : Math.max(0, amount - modifiers.resistance)
  const damages = [...c.damages]
  let healthStatus: Character['healthStatus'] = c.healthStatus
  for (let i = 0; i < actual; i++) {
    const free = damages.indexOf('')
    if (free >= 0) damages[free] = type
    else if (type === 'aggravated') {
      healthStatus = 'dead'
      break
    } else healthStatus = 'torpor'
  }
  damages.sort((a, b) => severity[b] - severity[a])
  const ids = new Set(
    modifiers.applied
      .filter(
        (effect) =>
          effect.kind === 'immunity' || (!modifiers.immune && effect.kind === 'resistance'),
      )
      .map((effect) => effect.id),
  )
  return journal(
    { ...c, damages, healthStatus, effects: expireEffects(c.effects, 'roll', ids) },
    `Урон (${damageLabels[type]}): ${actual} из ${amount}; состояние ${healthLabels[healthStatus]}`,
  )
}

export function healDamage(c: Character, type: Effect['damageType'], amount: number): Character {
  if (!Number.isSafeInteger(amount) || amount < 0 || amount > 50)
    throw new Error('Недопустимое число уровней лечения.')
  if (c.healthStatus === 'dead') throw new Error('Окончательная смерть персонажа.')
  const damages = [...c.damages].sort((a, b) => severity[b] - severity[a])
  let healed = 0
  for (let i = damages.length - 1; i >= 0 && healed < amount; i--) {
    if (damages[i] && (type === 'any' || damages[i] === type)) {
      damages[i] = ''
      healed++
    }
  }
  damages.sort((a, b) => severity[b] - severity[a])
  return journal({ ...c, damages }, `Лечение: ${healed} уровней`)
}

export function extraActions(c: Character): number {
  return Math.max(
    0,
    selectEffects(c, ['extraActions']).reduce((sum, effect) => sum + effect.value, 0),
  )
}

export function activateVerifiedPower(c: Character, entryId: string, count = 1): Character {
  const entry = c.owned.find((item) => item.id === entryId)
  if (!entry) throw new Error('Дисциплина не найдена.')
  const power = verifiedPower(entry)
  const rating = Math.min(5, entry.rating)
  if (power !== 'discipline-potence' && power !== 'discipline-celerity')
    throw new Error('Нет проверенного активируемого эффекта.')
  const canonical = c.owned
    .filter((item) => verifiedPower(item) === power)
    .sort((a, b) => b.rating - a.rating || a.id.localeCompare(b.id))[0]
  if (canonical.id !== entry.id)
    throw new Error('Используйте запись дисциплины с наибольшим рейтингом.')
  if (!Number.isInteger(count) || count < 1 || count > rating)
    throw new Error('Недопустимое число точек.')
  const activation = libraryActivationEffect(entry, power === 'discipline-potence' ? rating : count)
  if (c.effects.some((effect) => effect.id === activation.id && effect.active))
    throw new Error('Дисциплина уже активирована на этот ход.')
  const cost = power === 'discipline-potence' ? 1 : count
  const limits = requireLimits(c)
  if (
    c.blood.current < cost ||
    (power === 'discipline-potence' &&
      limits.perTurn !== null &&
      c.blood.spentThisTurn + cost > limits.perTurn)
  )
    throw new Error('Недостаточно крови или превышен лимит расхода.')
  return journal(
    {
      ...c,
      blood: { current: c.blood.current - cost, spentThisTurn: c.blood.spentThisTurn + cost },
      effects: [...c.effects.filter((effect) => effect.id !== activation.id), activation],
    },
    `${entry.name}: расход крови ${cost}, эффект на ход`,
  )
}

function applyDirect(c: Character, effect: Effect): Character {
  switch (effect.kind) {
    case 'damage':
    case 'periodicDamage':
      if (effect.damageType === 'any') throw new Error('Выберите тип урона.')
      return dealDamage(c, effect.damageType, effect.value)
    case 'healing':
    case 'periodicHealing':
      return healDamage(c, effect.damageType, effect.value)
    case 'blood': {
      const limits = requireLimits(c)
      const current = c.blood.current + effect.value
      const spentThisTurn = c.blood.spentThisTurn + Math.max(0, -effect.value)
      if (
        current < 0 ||
        (limits.maxBlood !== null && current > limits.maxBlood) ||
        (effect.value < 0 && limits.perTurn !== null && spentThisTurn > limits.perTurn)
      )
        throw new Error('Изменение крови выходит за допустимые пределы.')
      return journal(
        { ...c, blood: { current, spentThisTurn } },
        `${effect.source}: кровь ${effect.value}`,
      )
    }
    case 'willpower': {
      const current = c.willpower.current + effect.value
      if (current < 0 || current > 10)
        throw new Error('Изменение Воли выходит за допустимые пределы.')
      return journal(
        { ...c, willpower: { ...c.willpower, current } },
        `${effect.source}: Воля ${effect.value}`,
      )
    }
    default:
      return c
  }
}

export function reconcileBlood(c: Character): Character {
  const max = effectiveLimits(c)?.maxBlood
  if (max === undefined || max === null || c.blood.current <= max) return c
  return journal(
    { ...c, blood: { ...c.blood, current: max } },
    `Изменение максимума крови: ${c.blood.current} → ${max}`,
  )
}

export function applyEffect(
  source: Character,
  target: Character,
  effectId: string,
  confirmedContext = false,
): Character {
  const effect = source.effects.find((item) => item.id === effectId)
  if (!effect?.active) throw new Error('Эффект недоступен.')
  if (
    effect.id.startsWith('library:') &&
    source.owned.some((entry) => entry.id === effect.ownedId && verifiedPower(entry))
  )
    throw new Error('Эффект активированной дисциплины действует только на владельца.')
  if (
    effect.ownedId &&
    !source.owned.some(
      (entry) => entry.id === effect.ownedId && entry.rating >= effect.minimumLevel,
    )
  )
    throw new Error('Отсутствует требуемый источник эффекта.')
  if (target.healthStatus === 'dead') throw new Error('Окончательная смерть персонажа.')
  if (directKinds.includes(effect.kind)) {
    if (
      (effect.conditionTrait || effect.conditionTag || effect.checkType !== 'any') &&
      !confirmedContext
    )
      throw new Error('Подтвердите выполнение условия прямого эффекта.')
    const injured = target.damages.some(Boolean)
    if (effect.conditionState !== 'any' && (effect.conditionState === 'injured') !== injured)
      throw new Error('Состояние цели не соответствует условию эффекта.')
    return applyDirect(target, effect)
  }
  if (
    periodicKinds.includes(effect.kind) &&
    !['turn', 'scene', 'night', 'session'].includes(effect.duration)
  )
    throw new Error('Выберите период действия для периодического эффекта.')
  if (
    periodicKinds.includes(effect.kind) &&
    (effect.value < 0 || (effect.kind === 'periodicDamage' && effect.damageType === 'any'))
  )
    throw new Error('Проверьте величину и тип периодического эффекта.')
  const id = source.id === target.id ? effect.id : `${source.id}:${effect.id}`
  const copy = { ...effect, id, ownedId: '', minimumLevel: 0, template: false }
  return reconcileBlood(
    journal(
      { ...target, effects: [...target.effects.filter((item) => item.id !== id), copy] },
      `Эффект «${effect.source}» от ${source.name}`,
    ),
  )
}

export function finishPeriod(c: Character, duration: Effect['duration']): Character {
  let next = c
  if (c.healthStatus !== 'dead') {
    const periodic = selectEffects(
      { ...c, effects: c.effects.filter((effect) => effect.duration === duration) },
      periodicKinds,
    )
    for (const effect of periodic) {
      next = applyDirect(next, effect)
      if (next.healthStatus === 'dead') break
    }
  }
  return reconcileBlood({ ...next, effects: expireEffects(next.effects, duration) })
}
