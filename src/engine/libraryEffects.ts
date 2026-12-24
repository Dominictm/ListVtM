import type { Character, Entry } from '../database/model'
import type { Effect } from './effects'

export const verifiedPowers = {
  'discipline-fortitude': {
    page: 158,
    name: 'Fortitude',
    scope: 'Базовые точки 1–5: поглощение обычного и аггравированного урона.',
  },
  'discipline-potence': {
    page: 192,
    name: 'Potence',
    scope: 'Базовые точки 1–5: кубики Силы, преобразование в автоуспехи за кровь на ход.',
  },
  'discipline-celerity': {
    page: 142,
    name: 'Celerity',
    scope: 'Базовые точки 1–5: кубики Ловкости, дополнительные физические действия за кровь.',
  },
  'merit-prirozhdennyy-lider': {
    page: 487,
    name: 'Natural Leader',
    scope: '+2 кубика Лидерства при Харизме от 3.',
  },
  'merit-holodnoe-serdtse': {
    page: 485,
    name: 'Calm Heart',
    scope: '+2 кубика при сопротивлении безумию; недоступно Бруха.',
  },
  'merit-charuy-golos': {
    page: 480,
    name: 'Enchanting Voice',
    scope:
      '−2 к сложности убеждения, очарования или приказа голосом. Справочное описание карточки расходится с V20 Core.',
  },
  'merit-kosache-ravnoves': {
    page: 480,
    name: 'Catlike Balance',
    scope:
      '−2 к сложности проверок равновесия. Справочное описание карточки расходится с V20 Core.',
  },
  'flaw-vdn0000000001000': {
    page: 480,
    name: 'Hard of Hearing',
    scope: '+2 к сложности проверок со слухом.',
  },
  'flaw-vdn0000000005000': {
    page: 481,
    name: 'Bad Sight',
    scope: '+2 к сложности зрительных проверок при нескорректированном зрении.',
  },
  'flaw-vdn0000000011000': {
    page: 481,
    name: 'One Eye',
    scope: '+2 к сложности Восприятия со зрением, +1 при оценке глубины.',
  },
  'flaw-vdn0000000017000': {
    page: 482,
    name: 'Glowing Eyes',
    scope: '−1 к сложности Запугивания смертных; +1 зрение; +2 Скрытность в темноте.',
  },
  'flaw-vdn0000000030000': {
    page: 484,
    name: 'Blind',
    scope:
      '+2 к сложности проверок Ловкости. Прочие ситуационные последствия требуют разрешения ведущего.',
  },
  'flaw-vdn0000000031000': {
    page: 485,
    name: 'Deep Sleeper',
    scope: '+2 к сложности дневного пробуждения.',
  },
  'flaw-vdn0000000042000': {
    page: 486,
    name: 'Short Fuse',
    scope: '+2 к сложности сопротивления безумию; недоступно Бруха.',
  },
  'merit-holodnaya-logika': {
    page: 484,
    name: 'Coldly Logical',
    scope: '−1 к сложности проверки, когда эмоциями скрывают факты.',
  },
  'merit-poliglot': {
    page: 485,
    name: 'Natural Linguist',
    scope: '+3 кубика языковых проверок. Приобретение языков остаётся ручным.',
  },
} as const
export type VerifiedPower = keyof typeof verifiedPowers

const legacyLibraryKeys: Record<string, VerifiedPower> = {
  'discipline|Стойкость|V20, стр. 206': 'discipline-fortitude',
  'discipline|Могущество|V20, стр. 200': 'discipline-potence',
  'discipline|Стремительность|V20, стр. 207': 'discipline-celerity',
  'merit|Прирождённый лидер|Библиотека': 'merit-prirozhdennyy-lider',
  'merit|Спокойный|Библиотека': 'merit-holodnoe-serdtse',
  'merit|Чарующий голос|Библиотека': 'merit-charuy-golos',
  'merit|Кошачья грация|Библиотека': 'merit-kosache-ravnoves',
  'merit|Холодная логика|Библиотека': 'merit-holodnaya-logika',
  'merit|Полиглот|Библиотека': 'merit-poliglot',
  'flaw|Тугоухость|Библиотека': 'flaw-vdn0000000001000',
  'flaw|Плохое зрение|Библиотека': 'flaw-vdn0000000005000',
  'flaw|Одноглазый|Библиотека': 'flaw-vdn0000000011000',
  'flaw|Светящиеся глаза|Библиотека': 'flaw-vdn0000000017000',
  'flaw|Слепота|Библиотека': 'flaw-vdn0000000030000',
  'flaw|Глубокий сон|Библиотека': 'flaw-vdn0000000031000',
  'flaw|Вспыльчивость|Библиотека': 'flaw-vdn0000000042000',
}

const situationalRules: Partial<
  Record<
    VerifiedPower,
    { kind: 'difficulty' | 'pool'; value: number; tag?: string; trait?: string }[]
  >
> = {
  'merit-charuy-golos': [{ kind: 'difficulty', value: -2, tag: 'voice' }],
  'merit-kosache-ravnoves': [{ kind: 'difficulty', value: -2, tag: 'balance' }],
  'flaw-vdn0000000001000': [{ kind: 'difficulty', value: 2, tag: 'hearing' }],
  'flaw-vdn0000000005000': [{ kind: 'difficulty', value: 2, tag: 'uncorrectedSight' }],
  'flaw-vdn0000000011000': [
    { kind: 'difficulty', value: 2, tag: 'sight', trait: 'perception' },
    { kind: 'difficulty', value: 1, tag: 'depth' },
  ],
  'flaw-vdn0000000017000': [
    { kind: 'difficulty', value: -1, tag: 'mortal', trait: 'intimidation' },
    { kind: 'difficulty', value: 1, tag: 'sight' },
    { kind: 'difficulty', value: 2, tag: 'darkness', trait: 'stealth' },
  ],
  'flaw-vdn0000000030000': [{ kind: 'difficulty', value: 2, trait: 'dexterity' }],
  'flaw-vdn0000000031000': [{ kind: 'difficulty', value: 2, tag: 'dayAwakening' }],
  'merit-holodnaya-logika': [{ kind: 'difficulty', value: -1, tag: 'emotionalDeception' }],
  'merit-poliglot': [{ kind: 'pool', value: 3, tag: 'language' }],
}
export const situationLabels: Record<string, string> = {
  frenzy: 'Сопротивление безумию',
  voice: 'Убеждение, очарование или приказ голосом',
  balance: 'Проверка равновесия',
  hearing: 'Проверка со слухом',
  uncorrectedSight: 'Зрение без коррекции',
  sight: 'Проверка со зрением',
  depth: 'Оценка глубины или дистанции',
  mortal: 'Взаимодействие со смертным',
  darkness: 'Скрытность в темноте',
  dayAwakening: 'Пробуждение днём',
  emotionalDeception: 'Определение обмана эмоциями',
  language: 'Использование языка',
}

export function verifiedPower(entry: Entry): VerifiedPower | undefined {
  if (entry.author) return undefined
  const id = entry.libraryId ?? legacyLibraryKeys[`${entry.category}|${entry.name}|${entry.source}`]
  return id && Object.hasOwn(verifiedPowers, id) ? (id as VerifiedPower) : undefined
}

function makeEffect(
  entry: Entry,
  kind: Effect['kind'],
  value: number,
  conditionTrait = '',
): Effect {
  return {
    id: `library:${entry.id}:${kind}`,
    source: entry.name,
    sourceType: 'discipline',
    active: true,
    duration: 'permanent',
    remaining: 1,
    group: '',
    conditionTrait,
    checkType: 'any',
    ownedId: entry.id,
    minimumLevel: entry.category === 'discipline' ? 1 : 0,
    conditionState: 'any',
    kind,
    trait: '',
    value,
    damageType: 'any',
    template: false,
    conditionTag: '',
  }
}

export function verifiedLibraryEffects(c: Character): Effect[] {
  const effects: Effect[] = []
  const seen = new Set<VerifiedPower>()
  for (const entry of [...c.owned].sort(
    (a, b) => b.rating - a.rating || a.id.localeCompare(b.id),
  )) {
    const power = verifiedPower(entry)
    if (!power || seen.has(power) || (entry.category === 'discipline' && !entry.rating)) continue
    seen.add(power)
    const rating = Math.min(5, entry.rating)
    if (power === 'merit-prirozhdennyy-lider' && (c.traits.charisma ?? 0) >= 3)
      effects.push({ ...makeEffect(entry, 'pool', 2, 'leadership'), sourceType: 'merit' })
    if (power === 'merit-holodnoe-serdtse' && c.clan !== 'brujah')
      effects.push({ ...makeEffect(entry, 'pool', 2), sourceType: 'merit', conditionTag: 'frenzy' })
    if (power === 'flaw-vdn0000000042000' && c.clan !== 'brujah')
      effects.push({
        ...makeEffect(entry, 'difficulty', 2),
        sourceType: 'flaw',
        conditionTag: 'frenzy',
      })
    for (const [i, rule] of (situationalRules[power] ?? []).entries()) {
      const effect = makeEffect(entry, rule.kind, rule.value, rule.trait)
      effects.push({
        ...effect,
        id: `${effect.id}:${i}`,
        sourceType: entry.category === 'merit' ? 'merit' : 'flaw',
        conditionTag: rule.tag ?? '',
      })
    }
    if (power === 'discipline-fortitude') effects.push(makeEffect(entry, 'soak', rating))
    if (
      power === 'discipline-potence' &&
      !c.effects.some((effect) => effect.id === `library:${entry.id}:automatic` && effect.active)
    )
      effects.push(makeEffect(entry, 'pool', rating, 'strength'))
    if (power === 'discipline-celerity') {
      const allocated =
        c.effects.find(
          (effect) => effect.id === `library:${entry.id}:extraActions` && effect.active,
        )?.value ?? 0
      effects.push(makeEffect(entry, 'pool', Math.max(0, rating - allocated), 'dexterity'))
    }
  }
  return effects
}

export function libraryActivationEffect(entry: Entry, value: number): Effect {
  const power = verifiedPower(entry)
  if (power !== 'discipline-potence' && power !== 'discipline-celerity')
    throw new Error('Нет проверенного активируемого эффекта.')
  return {
    ...makeEffect(
      entry,
      power === 'discipline-potence' ? 'automatic' : 'extraActions',
      value,
      power === 'discipline-potence' ? 'strength' : '',
    ),
    duration: 'turn',
  }
}
