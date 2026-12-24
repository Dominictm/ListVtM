import { z } from 'zod'

// Контракт индекса библиотеки (§6.1 спеки library-vampire).
// JSON генерируется шагом `npm run library:index`; актуальность — тест F10.

export const libraryStatusSchema = z.enum(['Требует проверки', 'Авторское', 'Проверено'])
export type LibraryStatus = z.infer<typeof libraryStatusSchema>

export const libraryMetaFieldSchema = z.object({
  label: z.string().min(1),
  value: z.string(),
})

export const libraryLevelSchema = z.object({
  level: z.number().int().min(1),
  name: z.string(),
  nameEn: z.string().optional(),
  group: z.string().optional(),
  description: z.string(),
})

export const librarySectionSchema = z.object({
  title: z.string().min(1),
  text: z.string(),
})

export const libraryItemSchema = z.object({
  id: z.string().min(1),
  category: z.string().min(1),
  name: z.string().min(1),
  nameEn: z.string().optional(),
  level: z.number().int().min(1).optional(),
  description: z.string(),
  source: z.string(),
  status: libraryStatusSchema,
  meta: z.array(libraryMetaFieldSchema).optional(),
  levels: z.array(libraryLevelSchema).optional(),
  sections: z.array(librarySectionSchema).optional(),
})
export type LibraryItem = z.infer<typeof libraryItemSchema>

export const libraryCategoryRefSchema = z.object({
  kind: z.string().min(1),
  label: z.string().min(1),
  count: z.number().int().min(1),
})
export type LibraryCategoryRef = z.infer<typeof libraryCategoryRefSchema>

export const libraryIndexSchema = z.object({
  attribution: z.string(),
  categories: z.array(libraryCategoryRefSchema).min(1),
})
export type LibraryIndex = z.infer<typeof libraryIndexSchema>

export const libraryItemsSchema = z.array(libraryItemSchema)

/** Подписи категорий для фильтра (новые kind библиотеки + существующие). */
export const libraryKindLabels: Record<string, string> = {
  discipline: 'Дисциплины',
  'thaumaturgy-path': 'Пути тауматургии',
  ritual: 'Ритуалы',
  clan: 'Кланы',
  sect: 'Секты',
  title: 'Титулы',
  ghoul: 'Гули',
  revenant: 'Ревенанты',
  'sabbat-rite': 'Обряды шабаша',
  merit: 'Достоинства',
  flaw: 'Недостатки',
  background: 'Дополнения',
  'combo-discipline': 'Комбо-дисциплины',
  archetype: 'Архетипы',
  specialization: 'Специализации',
  biography: 'Биографии',
  morality: 'Человечность и Пути',
  path: 'Магические пути',
  skill: 'Навыки',
  talent: 'Таланты',
  knowledge: 'Знания',
  other: 'Другие',
}

/** Порядок опций фильтра: новые библиотечные категории, затем существующие. */
export const libraryKindOrder: string[] = [
  'discipline',
  'thaumaturgy-path',
  'ritual',
  'clan',
  'sect',
  'title',
  'ghoul',
  'revenant',
  'sabbat-rite',
  'merit',
  'flaw',
  'background',
  'combo-discipline',
  'archetype',
  'specialization',
  'biography',
  'morality',
  'path',
  'skill',
  'talent',
  'knowledge',
  'other',
]
