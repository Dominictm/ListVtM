// Типы для scripts/library-parsers.mjs (импорт из tests/*.test.ts).
export interface LibraryMetaField {
  label: string
  value: string
}
export interface LibraryLevel {
  level: number
  name: string
  nameEn?: string
  group?: string
  description: string
}
export interface LibrarySection {
  title: string
  text: string
}
export interface LibraryItem {
  id: string
  category: string
  name: string
  nameEn?: string
  level?: number
  description: string
  source: string
  status: 'Требует проверки' | 'Авторское' | 'Проверено'
  meta?: LibraryMetaField[]
  levels?: LibraryLevel[]
  sections?: LibrarySection[]
}
export interface ParsedHeading {
  name: string
  nameEn: string
}
export interface ParsedLevelHeading {
  level: number
  name: string
  nameEn: string
}

export function slugify(text: string): string
export function stripEmoji(text: string): string
export function cleanBody(text: string): string
export function splitHeading(heading: string): ParsedHeading
export function parseListFields(text: string): Map<string, string>
export function parseQuote(text: string): string
export function splitSections(
  text: string,
  level?: number,
): Array<{ title: string; body: string }>
export function splitHeadings(
  text: string,
): Array<{ level: 2 | 3; title: string; start: number; end: number }>
export function parseLevelHeading(title: string): ParsedLevelHeading | null
export function statusFromSource(
  source: string,
  opts?: { status?: LibraryItem['status'] },
): LibraryItem['status']
export function makeItem(
  category: string,
  slug: string,
  data: {
    name: string
    nameEn?: string
    level?: number | null
    description?: string
    source?: string
    status?: LibraryItem['status']
    meta?: LibraryMetaField[]
    levels?: LibraryLevel[]
    sections?: LibrarySection[]
  },
): LibraryItem
export function metaFromHeader(fields: Map<string, string>, exclude?: string[]): LibraryMetaField[]
export function parseSimpleCard(category: string, slug: string, text: string): LibraryItem | null
export function parseRitual(slug: string, text: string): LibraryItem | null
export function parseDiscipline(slug: string, text: string): LibraryItem | null
export function parseThaumaturgyPaths(fileSlug: string, text: string): LibraryItem[]
export function parseJsonItem(
  category: string,
  raw: Record<string, unknown>,
  kind: string,
): LibraryItem
export function parseBiography(slug: string, text: string): LibraryItem | null
