import { z } from 'zod'
import {
  abilityCategories,
  standardAbilityCategories,
  traitLabels,
  type AbilityCategory,
} from '../data/traits'
import type { Character, Snapshot } from './model'

export const specializationSchema = z.object({
  id: z.string().min(1),
  traitId: z.string().min(1),
  name: z.string(),
  libraryId: z.string().min(1).optional(),
})
export type Specialization = z.infer<typeof specializationSchema>
export const specializationLibrarySchema = z
  .object({
    id: z.string().min(1),
    name: z.string().trim().min(1),
    traitIds: z.array(z.string().min(1)),
    category: z.literal('specialization'),
    description: z.string(),
    conditions: z.string(),
    source: z.string(),
    author: z.boolean(),
    archived: z.boolean(),
  })
  .transform((row) => ({ ...row, traitIds: [...new Set(row.traitIds)] }))
export type SpecializationLibraryEntry = z.infer<typeof specializationLibrarySchema>
export const specializationLibraryFileSchema = z.object({
  schemaVersion: z.literal(1),
  specializations: z.array(specializationLibrarySchema),
})

type RatedAbility = { id: string; name: string; category: string; rating: number }
type TraitData = {
  traits: Record<string, number>
  customTraitNames: Record<string, string>
  owned?: RatedAbility[]
}
export const isSecondaryAbility = (entry: RatedAbility) =>
  ['skill', 'talent', 'knowledge'].includes(entry.category)
export const ownedTraitId = (entry: RatedAbility) =>
  `owned_${encodeURIComponent(entry.id).replaceAll('-', '%2D')}`
function ownedAbility(c: TraitData, key: string) {
  return c.owned?.find((entry) => isSecondaryAbility(entry) && ownedTraitId(entry) === key)
}
export function abilityCategory(c: Character, key: string): AbilityCategory | undefined {
  const category =
    standardAbilityCategories.get(key) ??
    ownedAbility(c, key)?.category ??
    (Object.hasOwn(c.customAbilityCategories, key) ? c.customAbilityCategories[key] : undefined)
  return abilityCategories.find((value) => value === category)
}
export function traitRating(c: TraitData, key: string): number {
  return c.traits[key] ?? ownedAbility(c, key)?.rating ?? 0
}
export function traitName(c: TraitData, key: string): string {
  return Object.hasOwn(traitLabels, key)
    ? traitLabels[key]
    : Object.hasOwn(c.customTraitNames, key)
      ? c.customTraitNames[key]
      : (ownedAbility(c, key)?.name ?? key)
}
export function libraryTraitId(c: Pick<Character, 'id'>, traitId: string): string {
  return Object.hasOwn(traitLabels, traitId) || /^custom_[a-f0-9]+$/i.test(traitId)
    ? traitId
    : `legacy:${encodeURIComponent(c.id)}:${encodeURIComponent(traitId)}`
}
export function traitChoices(c: TraitData) {
  return [
    ...new Set([
      ...Object.keys(traitLabels),
      ...Object.keys(c.traits),
      ...(c.owned ?? []).filter(isSecondaryAbility).map(ownedTraitId),
    ]),
  ].map((id) => ({
    id,
    name: traitName(c, id),
    rating: traitRating(c, id),
  }))
}
export function libraryTraitChoices(s: Snapshot) {
  const choices = new Map(Object.entries(traitLabels).map(([id, name]) => [id, { id, name }]))
  for (const c of s.characters)
    for (const trait of traitChoices(c)) {
      const id = libraryTraitId(c, trait.id)
      if (!choices.has(id))
        choices.set(id, {
          id,
          name: Object.hasOwn(traitLabels, id) ? trait.name : `${trait.name} (${c.name})`,
        })
    }
  return [...choices.values()]
}
const normal = (value: string) => value.trim().toLocaleLowerCase('ru').replaceAll('ё', 'е')
const aliases: Record<string, string> = {
  'обращение с животными': 'animal ken',
  стрельба: 'firearms',
  законы: 'law',
}
export function resolveTraitName(c: TraitData, name: string): string | undefined {
  const normalized = normal(name)
  const matches = traitChoices(c).filter(
    (choice) => normal(choice.name) === normalized || normal(choice.id) === normalized,
  )
  return matches.length === 1
    ? matches[0].id
    : matches.length === 0 && Object.hasOwn(aliases, normalized)
      ? aliases[normalized]
      : undefined
}

type SpecializationData = TraitData & {
  specializations: Specialization[] | Record<string, string>
  dismissedSpecializations: string[]
  specifications: string
  specializationNotes: string
  specializationMigrated: boolean
}
export function normalizeSpecializations<T extends SpecializationData>(
  c: T,
): Omit<T, 'specializations'> & { specializations: Specialization[] } {
  const rows = Array.isArray(c.specializations)
    ? [...c.specializations]
    : Object.entries(c.specializations).map(([traitId, name]) => ({
        id: `auto:${traitId}`,
        traitId,
        name,
      }))
  const notes = c.specializationNotes ? [c.specializationNotes] : []
  const entries: Specialization[] = []
  const seen = new Set<string>()
  const ids = new Set<string>()
  function append(row: Specialization) {
    let id = row.id
    let suffix = 1
    while (ids.has(id)) id = `${row.id}:${suffix++}`
    ids.add(id)
    seen.add(row.traitId)
    entries.push({ ...row, id })
  }
  for (const row of rows) {
    if (seen.has(row.traitId)) {
      if (row.name && entries.find((entry) => entry.traitId === row.traitId)?.name !== row.name)
        notes.push(`${traitName(c, row.traitId)}: ${row.name}`)
      continue
    }
    append(row)
  }
  if (!c.specializationMigrated) {
    for (const line of c.specifications.split(/\r?\n|;/)) {
      if (!line.trim()) continue
      const parts = line.match(/^\s*(.+?)(?:\s*[:—–]\s*|\s+-\s+)(.+?)\s*$/)
      const traitId = parts && resolveTraitName(c, parts[1])
      if (!parts || !traitId || !parts[2].trim()) {
        notes.push(line)
        continue
      }
      const existing = entries.find((entry) => entry.traitId === traitId)
      if (existing && existing.name.trim() && normal(existing.name) !== normal(parts[2]))
        notes.push(line)
      else if (existing) existing.name = parts[2].trim()
      else {
        append({ id: `auto:${traitId}`, traitId, name: parts[2].trim() })
      }
    }
  }
  for (const { id: traitId, rating } of traitChoices(c)) {
    if (rating >= 4 && !seen.has(traitId) && !c.dismissedSpecializations.includes(traitId))
      append({ id: `auto:${traitId}`, traitId, name: '' })
  }
  return {
    ...c,
    specializations: entries,
    specializationNotes: notes.join('\n'),
    specializationMigrated: true,
  }
}

export function addSpecialization(c: Character, entry: Specialization): Character {
  if (traitRating(c, entry.traitId) < 4)
    throw new Error('Специализация доступна с 4 постоянных точек.')
  if (c.specializations.some((row) => row.traitId === entry.traitId))
    throw new Error('Специализация этой характеристики уже существует.')
  return {
    ...c,
    specializations: [...c.specializations, entry],
    dismissedSpecializations: c.dismissedSpecializations.filter((id) => id !== entry.traitId),
  }
}
export function removeSpecialization(c: Character, id: string): Character {
  const row = c.specializations.find((item) => item.id === id)
  if (!row) return c
  return {
    ...c,
    specializations: c.specializations.filter((item) => item.id !== id),
    dismissedSpecializations: [...new Set([...c.dismissedSpecializations, row.traitId])],
  }
}
export function changeSpecialization(
  c: Character,
  id: string,
  name: string,
  libraryId?: string,
): Character {
  const row = c.specializations.find((item) => item.id === id)
  if (!row || traitRating(c, row.traitId) < 4) throw new Error('Специализация недоступна.')
  return {
    ...c,
    specializations: c.specializations.map((item) =>
      item.id === id ? { ...item, name, libraryId } : item,
    ),
  }
}

export function resolveCustomFormula(c: TraitData, formula: string): string {
  const resolve = (token: string) => {
    if (Object.hasOwn(c.traits, token) || Object.hasOwn(traitLabels, token) || /^\d+$/.test(token))
      return token
    return resolveTraitName(c, token) ?? token
  }
  const exact = resolve(formula.trim())
  if (Object.hasOwn(c.traits, exact) || Object.hasOwn(traitLabels, exact) || ownedAbility(c, exact))
    return exact
  return formula
    .split(/([+-])/)
    .map((token) => resolve(token.trim()))
    .join(' ')
}
