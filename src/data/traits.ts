export type TraitGroup = { name: string; entries: readonly (readonly [string, string])[] }
export const attributes: TraitGroup[] = [
  {
    name: 'Физические',
    entries: [
      ['strength', 'Сила'],
      ['dexterity', 'Ловкость'],
      ['stamina', 'Выносливость'],
    ],
  },
  {
    name: 'Социальные',
    entries: [
      ['charisma', 'Харизма'],
      ['manipulation', 'Манипулирование'],
      ['appearance', 'Внешность'],
    ],
  },
  {
    name: 'Ментальные',
    entries: [
      ['perception', 'Восприятие'],
      ['intelligence', 'Интеллект'],
      ['wits', 'Сообразительность'],
    ],
  },
]
export const abilities: TraitGroup[] = [
  {
    name: 'Таланты',
    entries: [
      ['alertness', 'Бдительность'],
      ['athletics', 'Атлетика'],
      ['awareness', 'Осведомлённость'],
      ['brawl', 'Драка'],
      ['empathy', 'Эмпатия'],
      ['expression', 'Экспрессия'],
      ['intimidation', 'Запугивание'],
      ['leadership', 'Лидерство'],
      ['streetwise', 'Уличное чутьё'],
      ['subterfuge', 'Хитрость'],
    ],
  },
  {
    name: 'Навыки',
    entries: [
      ['animal ken', 'Знание животных'],
      ['crafts', 'Ремесло'],
      ['drive', 'Вождение'],
      ['etiquette', 'Этикет'],
      ['firearms', 'Огнестрельное оружие'],
      ['melee', 'Холодное оружие'],
      ['performance', 'Исполнение'],
      ['security', 'Безопасность'],
      ['stealth', 'Скрытность'],
      ['survival', 'Выживание'],
    ],
  },
  {
    name: 'Знания',
    entries: [
      ['academics', 'Академические знания'],
      ['computer', 'Компьютеры'],
      ['finance', 'Финансы'],
      ['investigation', 'Расследование'],
      ['law', 'Закон'],
      ['medicine', 'Медицина'],
      ['occult', 'Оккультизм'],
      ['politics', 'Политика'],
      ['science', 'Наука'],
      ['technology', 'Технологии'],
    ],
  },
]
export const traitLabels = Object.fromEntries(
  [...attributes, ...abilities].flatMap((g) => g.entries),
)
export const abilityCategories = ['talent', 'skill', 'knowledge'] as const
export type AbilityCategory = (typeof abilityCategories)[number]
export const abilityCategoryLabels = { talent: 'Талант', skill: 'Навык', knowledge: 'Познание' }
export const standardAbilityCategories = new Map(
  abilities.flatMap((group, i) => group.entries.map(([id]) => [id, abilityCategories[i]] as const)),
)
export const passportFields = [
  ['player', 'Игрок'],
  ['nature', 'Натура'],
  ['sire', 'Сир'],
  ['demeanor', 'Маска'],
  ['concept', 'Амплуа'],
  ['sect', 'Секта'],
  ['chronicle', 'Хроника'],
] as const
export const dossierFields = [
  ['biography', 'Биография'],
  ['goals', 'Цели'],
  ['appearance', 'Описание внешности'],
  ['birthDate', 'Дата рождения'],
  ['embraceDate', 'Дата обращения'],
  ['apparentAge', 'Видимый возраст'],
  ['heightWeight', 'Рост и вес'],
  ['gender', 'Пол'],
  ['hairEyes', 'Цвет волос и глаз'],
  ['build', 'Телосложение'],
  ['allies', 'Союзники'],
  ['contacts', 'Контакты'],
  ['notes', 'Заметки'],
] as const
