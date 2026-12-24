import suggestions from './library/specialization.json'
import { traitLabels } from './traits'
import {
  libraryTraitChoices,
  libraryTraitId,
  addSpecialization,
  changeSpecialization,
  resolveTraitName,
  type SpecializationLibraryEntry,
  specializationLibrarySchema,
} from '../database/specializations'
import type { Snapshot } from '../database/model'

export function specializationCatalog(s: Snapshot): SpecializationLibraryEntry[] {
  const catalog = new Map<string, SpecializationLibraryEntry>()
  for (const item of suggestions) {
    const related = item.meta
      .filter((meta) => meta.label === 'Способность')
      .map((meta) => meta.value)
    const traitIds = [
      ...new Set(
        related.flatMap((name) =>
          s.characters
            .map((c) => {
              const id = resolveTraitName(c, name)
              return id && libraryTraitId(c, id)
            })
            .filter((id): id is string => !!id),
        ),
      ),
    ]
    const name = item.name.includes(': ') ? item.name.split(': ').slice(1).join(': ') : item.name
    catalog.set(item.id, {
      id: item.id,
      name,
      traitIds,
      category: 'specialization',
      description: item.description,
      conditions: traitIds.length ? '' : related.join(', '),
      source: item.source || 'Librari · требует проверки',
      author: false,
      archived: false,
    })
  }
  for (const entry of s.library.filter((item) => item.category === 'specialization')) {
    const parts = entry.name.match(/^(.+?):\s*(.+)$/)
    const traitIds = parts
      ? [
          ...new Set(
            s.characters
              .map((c) => {
                const id = resolveTraitName(c, parts[1])
                return id && libraryTraitId(c, id)
              })
              .filter((id): id is string => !!id),
          ),
        ]
      : []
    catalog.set(entry.id, {
      id: entry.id,
      name: parts?.[2] ?? entry.name,
      traitIds,
      category: 'specialization',
      description: entry.note,
      conditions: '',
      source: entry.source,
      author: entry.author,
      archived: false,
    })
  }
  for (const item of s.specializationLibrary) catalog.set(item.id, item)
  return [...catalog.values()]
}

export function traitNamesFor(s: Snapshot, ids: string[]): string {
  const labels = new Map(libraryTraitChoices(s).map((choice) => [choice.id, choice.name]))
  return ids.map((id) => labels.get(id) ?? id).join(', ')
}

export function linkLibrarySpecialization(
  s: Snapshot,
  characterId: string,
  traitId: string,
  entryId: string,
  makeId: () => string,
  rowId?: string,
): Snapshot {
  const c = s.characters.find((character) => character.id === characterId)
  if (!c) throw new Error('Персонаж не найден.')
  const entry = specializationCatalog(s).find(
    (item) =>
      item.id === entryId && !item.archived && item.traitIds.includes(libraryTraitId(c, traitId)),
  )
  if (!entry) throw new Error('Библиотечная специализация недоступна для этой характеристики.')
  const existing = c.specializations.find((row) => row.traitId === traitId)
  if (rowId && existing?.id !== rowId) throw new Error('Специализация не найдена.')
  if (!rowId && existing?.name.trim()) throw new Error('Специализация уже заполнена.')
  const next = existing
    ? changeSpecialization(c, existing.id, entry.name, entry.id)
    : addSpecialization(c, { id: makeId(), traitId, name: entry.name, libraryId: entry.id })
  const result = {
    ...s,
    characters: s.characters.map((character) => (character.id === c.id ? next : character)),
  }
  return Object.hasOwn(traitLabels, traitId) ? result : saveLibrarySpecialization(result, entry)
}

export function saveLibrarySpecialization(s: Snapshot, raw: SpecializationLibraryEntry): Snapshot {
  const entry = specializationLibrarySchema.parse(raw)
  if (!entry.traitIds.length)
    throw new Error('Выберите хотя бы одну характеристику или способность.')
  return {
    ...s,
    specializationLibrary: [
      ...s.specializationLibrary.filter((item) => item.id !== entry.id),
      entry,
    ],
  }
}

export function importSpecializationLibrary(
  s: Snapshot,
  entries: SpecializationLibraryEntry[],
  makeId: () => string,
): Snapshot {
  const merged = new Map(s.specializationLibrary.map((item) => [item.id, item]))
  for (const entry of entries) {
    const existing = merged.get(entry.id)
    if (existing && JSON.stringify(existing) === JSON.stringify(entry)) continue
    if (existing) {
      const id = makeId()
      merged.set(id, { ...entry, id, author: true })
    } else merged.set(entry.id, entry)
  }
  return { ...s, specializationLibrary: [...merged.values()] }
}
