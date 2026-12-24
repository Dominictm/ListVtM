import { z } from 'zod'
import { moralPathSchema } from '../data/moralPaths'
import legacyLibrary from '../data/legacyLibrary.json'
import { effectSchema } from '../engine/effects'
import { abilityCategories } from '../data/traits'
import {
  normalizeSpecializations,
  specializationSchema,
  specializationLibrarySchema,
} from './specializations'

const integer = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER)
const rating = z.number().int().min(0).max(10)
const virtue = z.number().int().min(0).max(5)
const localImage = z
  .string()
  .max(16 * 1024 * 1024 + 64)
  .refine(
    (value) =>
      value === '' || /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(value),
    'Допустимы только локальные изображения PNG, JPEG или WebP.',
  )
export const generationLimitSchema = z.object({
  maxBlood: integer.nullable(),
  perTurn: integer.nullable(),
  maxTrait: rating.min(1),
})
export type GenerationLimits = z.infer<typeof generationLimitSchema>
export const entrySchema = z
  .object({
    id: z.string().min(1),
    name: z.string().min(1),
    category: z.string(),
    rating: rating,
    note: z.string(),
    formula: z.string(),
    difficulty: z.number().int().min(2).max(10),
    bonus: z.number().int(),
    author: z.boolean().default(true),
    source: z.string().default(''),
    libraryId: z.string().optional(),
  })
  .passthrough()
export const characterSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().min(1),
    clan: z.string(),
    customClan: z.string(),
    generation: z.string().min(1),
    passport: z.record(z.string(), z.string()),
    dossier: z.record(z.string(), z.string()),
    portrait: localImage,
    customLimits: generationLimitSchema.optional(),
    traits: z.record(z.string(), rating),
    virtues: z.object({
      conscience: virtue,
      conviction: virtue,
      selfcontrol: virtue,
      instinct: virtue,
      courage: virtue,
    }),
    morality: z.object({
      pathId: z.string().min(1),
      rating,
      bearing: z.object({ name: z.string(), mod: z.string() }),
    }),
    customPaths: z.array(moralPathSchema),
    blood: z.object({ current: integer, spentThisTurn: integer }),
    willpower: z.object({ permanent: rating, current: rating }),
    damages: z.array(z.enum(['', 'bashing', 'lethal', 'aggravated'])).length(7),
    healthStatus: z.enum(['active', 'torpor', 'dead']).default('active'),
    owned: z.array(entrySchema),
    backgrounds: z.string(),
    specifications: z.string(),
    specializations: z
      .union([z.array(specializationSchema), z.record(z.string(), z.string())])
      .default([]),
    dismissedSpecializations: z.array(z.string()).default([]),
    customTraitNames: z.record(z.string(), z.string()).default({}),
    customAbilityCategories: z.record(z.string(), z.enum(abilityCategories)).default({}),
    specializationNotes: z.string().default(''),
    specializationMigrated: z.boolean().default(false),
    effects: z.array(effectSchema).default([]),
    flaw: z.string(),
    experience: integer,
    equipment: z.string(),
    journal: z.array(
      z.object({ at: z.string(), detail: z.string(), reason: z.string().optional() }),
    ),
    legacy: z.unknown().optional(),
  })
  .transform(normalizeSpecializations)
export type Character = z.infer<typeof characterSchema>
export type Entry = z.infer<typeof entrySchema>
export const settingsSchema = z.object({
  visibility: z.number().min(0).max(100),
  symbols: z.record(z.string(), localImage),
  difficulty: z.number().int().min(2).max(10),
  ones: z.enum(['cancel', 'ignore']),
})
export const snapshotSchema = z
  .object({
    schemaVersion: z.literal(1),
    characters: z.array(characterSchema).min(1),
    activeCharacterId: z.string(),
    library: z.array(entrySchema),
    specializationLibrary: z.array(specializationLibrarySchema).default([]),
    settings: settingsSchema,
    history: z.array(z.unknown()),
    imports: z.array(z.string()),
    legacy: z.array(z.unknown()),
  })
  .superRefine((data, ctx) => {
    if (!data.characters.some((c) => c.id === data.activeCharacterId))
      ctx.addIssue({ code: 'custom', message: 'Активный персонаж отсутствует' })
    if (new Set(data.characters.map((c) => c.id)).size !== data.characters.length)
      ctx.addIssue({ code: 'custom', message: 'Повторяющиеся идентификаторы персонажей' })
    if (
      new Set(data.specializationLibrary.map((item) => item.id)).size !==
      data.specializationLibrary.length
    )
      ctx.addIssue({
        code: 'custom',
        message: 'Повторяющиеся идентификаторы библиотечных специализаций',
      })
  })
export type Snapshot = z.infer<typeof snapshotSchema>

export function newId(): string {
  return (
    globalThis.crypto?.randomUUID?.() ??
    Array.from(globalThis.crypto.getRandomValues(new Uint32Array(4)), (x) => x.toString(16)).join(
      '-',
    )
  )
}
export function createCharacter(name = 'Новый персонаж'): Character {
  return {
    id: newId(),
    name,
    clan: 'toreador',
    customClan: '',
    generation: '13',
    passport: {},
    dossier: {},
    portrait: '',
    traits: {},
    virtues: { conscience: 1, conviction: 0, selfcontrol: 1, instinct: 0, courage: 1 },
    morality: { pathId: 'chelovechnost', rating: 2, bearing: { name: '', mod: '' } },
    customPaths: [],
    blood: { current: 0, spentThisTurn: 0 },
    willpower: { permanent: 1, current: 1 },
    damages: Array(7).fill(''),
    healthStatus: 'active',
    owned: [],
    backgrounds: '',
    specifications: '',
    specializations: [],
    dismissedSpecializations: [],
    customTraitNames: {},
    customAbilityCategories: {},
    specializationNotes: '',
    specializationMigrated: false,
    effects: [],
    flaw: '',
    experience: 0,
    equipment: '',
    journal: [],
  }
}
export function createSnapshot(): Snapshot {
  const c = createCharacter()
  return {
    schemaVersion: 1,
    characters: [c],
    activeCharacterId: c.id,
    library: legacyLibrary.map((e) =>
      entrySchema.parse({
        ...e,
        rating: e.level,
        note: e.description,
        bonus: e.bonus ?? 0,
        source: 'Прототип 0.1 · требует проверки',
      }),
    ),
    specializationLibrary: [],
    settings: { visibility: 58, symbols: {}, difficulty: 6, ones: 'cancel' },
    history: [],
    imports: [],
    legacy: [],
  }
}
