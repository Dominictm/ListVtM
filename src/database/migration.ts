import { z } from 'zod'
import {
  createCharacter,
  createSnapshot,
  entrySchema,
  newId,
  snapshotSchema,
  type Snapshot,
  type Character,
  type Entry,
} from './model'
import { moralPaths, moralPathSchema } from '../data/moralPaths'

const nonnegative = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER)
const legacyCharacter = z
  .object({
    id: z.string().min(1),
    name: z.string(),
    generation: z.union([z.string(), z.number()]).optional(),
    traits: z.record(z.string(), z.number().int().min(0).max(10)),
    virtues: z.record(z.string(), z.number().int().min(0).max(5)),
    owned: z.array(z.record(z.string(), z.unknown())),
    resources: z.object({
      blood: nonnegative,
      will: nonnegative.max(10),
      health: nonnegative.max(7),
    }),
  })
  .passthrough()
const legacySchema = z
  .object({
    characters: z.array(legacyCharacter).min(1),
    currentId: z.string(),
    library: z.array(z.record(z.string(), z.unknown())),
    history: z.array(z.unknown()),
    settings: z
      .object({ difficulty: z.number().int().min(2).max(10), ones: z.enum(['cancel', 'ignore']) })
      .passthrough(),
  })
  .passthrough()
const profileSchema = z
  .object({
    name: z.string(),
    clan: z.string(),
    customClan: z.string().optional(),
    fields: z.record(z.string(), z.string()),
  })
  .passthrough()
export const designKeys = [
  'vtm-sheet-design.profile.v2',
  'vtm-sheet-design.portrait.v2',
  'vtm-sheet-design.classic-notes.v3',
  'vtm-sheet-design.background.v4',
] as const
export type DesignData = Partial<Record<(typeof designKeys)[number], string>>
const normalize = (s: string) =>
  s
    .toLowerCase()
    .replace(/\s*\([^)]*\)/g, '')
    .replace(/ё/g, 'е')
    .trim()
const str = (v: unknown) => (typeof v === 'string' ? v : '')
const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isSafeInteger(v) ? v : d)
function convertEntry(raw: Record<string, unknown>, i: number): Entry {
  return entrySchema.parse({
    ...raw,
    id: str(raw.id) || 'legacy-' + i + '-' + newId(),
    name: str(raw.name) || 'Запись без названия',
    category: str(raw.category) || 'other',
    rating: num(raw.rating ?? raw.level, 0),
    note: str(raw.note ?? raw.description),
    formula: str(raw.formula),
    difficulty: num(raw.difficulty, 6),
    bonus: num(raw.bonus, 0),
    author: raw.author !== false,
    source: str(raw.source),
  })
}
function convertPath(c: Character, name: string) {
  const matched = moralPaths.find((p) => normalize(p.name) === normalize(name))
  if (matched) c.morality.pathId = matched.id
  else if (name.trim()) {
    const path = moralPathSchema.parse({
      id: newId(),
      name,
      virtues: ['conscience', 'selfcontrol'],
      pillar: '',
      source: 'Импорт 0.1: типы добродетелей требуют проверки',
      description: '',
      sins: [],
      status: 'Авторское',
    })
    c.customPaths.push(path)
    c.morality.pathId = path.id
  }
}
export function migrateLegacy(raw: unknown): Snapshot {
  const base = legacySchema.parse(raw)
  const characters = base.characters.map((row) => {
    const c = createCharacter(row.name || 'Без имени')
    c.id = row.id
    c.generation = String(row.generation ?? '13')
    c.clan = str(row.clan) || 'custom'
    c.customClan = str(row.clan)
    c.passport = Object.fromEntries(
      ['player', 'chronicle', 'sire', 'nature', 'demeanor', 'concept', 'sect'].map((k) => [
        k,
        str(row[k]),
      ]),
    )
    c.dossier = { notes: str(row.notes) }
    c.traits = row.traits
    c.owned = row.owned.map(convertEntry)
    c.backgrounds = str(row.backgrounds)
    c.specifications = str(row.specifications) || str(row.specializationText)
    c.blood.current = row.resources.blood
    c.willpower.current = row.resources.will
    // Legacy only stored the current pool. Keep the unknown permanent rating at 0 for manual review.
    c.willpower.permanent = 0
    c.dossier.importNotice =
      'Импорт 0.1: постоянная Воля не сохранена в старом формате; укажите её вручную. Исходное здоровье: ' +
      row.resources.health +
      '. Типы повреждений требуют уточнения. Исходный снимок сохранён.'
    c.morality.rating = num(row.pathRating, 0)
    convertPath(c, str(row.pathName) || 'Человечность')
    for (const key of ['conscience', 'conviction', 'selfcontrol', 'instinct', 'courage'] as const)
      if (row.virtues[key] !== undefined) c.virtues[key] = row.virtues[key]
    // Legacy HP was a scalar, so damage type cannot be inferred. Preserve it in the imported snapshot.
    c.legacy = row
    return c
  })
  const result = {
    ...createSnapshot(),
    characters,
    activeCharacterId: base.currentId,
    library: base.library.map(convertEntry),
    history: base.history,
    settings: { ...createSnapshot().settings, ...base.settings },
    legacy: [raw],
  }
  return snapshotSchema.parse(result)
}
export function parseBackup(raw: unknown): Snapshot {
  if (typeof raw === 'object' && raw !== null && 'schemaVersion' in raw)
    return snapshotSchema.parse(raw)
  return migrateLegacy(raw)
}
export function migrateDesign(data: DesignData): {
  character: Character
  visibility?: number
  fingerprint: string
} {
  const c = createCharacter('Персонаж из макета')
  const profile = data[designKeys[0]]
  if (profile) {
    const p = profileSchema.parse(JSON.parse(profile))
    c.name = p.name || c.name
    c.clan = p.clan
    c.customClan = p.customClan ?? ''
    const fields: Record<string, string> = {
      passportPlayer: 'player',
      passportNature: 'nature',
      passportSire: 'sire',
      passportDemeanor: 'demeanor',
      passportConcept: 'concept',
      sect: 'sect',
      chronicle: 'chronicle',
      passportGeneration: 'generation',
    }
    for (const [key, value] of Object.entries(p.fields)) {
      if (fields[key] === 'generation') c.generation = value || '13'
      else
        c.passport[fields[key] ?? key] = value.replace(
          key === 'chronicle' ? /^Хроника ·\s*/ : /^$/,
          '',
        )
    }
  }
  const portrait = data[designKeys[1]]
  if (portrait) {
    if (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(portrait))
      throw new Error('Некорректный портрет макета.')
    c.portrait = portrait
  }
  const notes = data[designKeys[2]]
  if (notes) {
    const parsed = z.record(z.string(), z.string()).parse(JSON.parse(notes))
    const map: Record<string, string> = {
      historyText: 'biography',
      biographyText: 'biography',
      goalsText: 'goals',
      appearanceText: 'appearance',
      descriptionText: 'appearance',
      birthDate: 'birthDate',
      embraceDate: 'embraceDate',
      apparentAge: 'apparentAge',
      alliesText: 'allies',
      notesText: 'notes',
      physique: 'build',
      hair: 'hair',
      eyes: 'eyes',
    }
    for (const [k, v] of Object.entries(parsed)) {
      if (k === 'pathName') convertPath(c, v)
      else if (k === 'pathTenet') c.morality.bearing.name = v
      else if (k === 'specializationText') c.specifications = v
      else if (k === 'clanFlaw') c.flaw = v
      else if (k === 'equipmentText') c.equipment = v
      else c.dossier[map[k] ?? k] = v
    }
  }
  const background = data[designKeys[3]]
  const visibility = background
    ? z.object({ visibility: z.number().min(0).max(100) }).parse(JSON.parse(background)).visibility
    : undefined
  if (!Object.values(data).some(Boolean)) throw new Error('Данные макета не найдены.')
  c.legacy = data
  return {
    character: c,
    visibility,
    fingerprint: JSON.stringify(designKeys.map((k) => data[k] ?? null)),
  }
}
