import { useState } from 'react'
import { BookOpen, Copy, Archive, ArchiveRestore, Plus, Search } from 'lucide-react'
import { type Snapshot, type Character, newId } from '../../database/model'
import {
  libraryTraitChoices,
  libraryTraitId,
  traitChoices,
  specializationLibraryFileSchema,
  traitName,
  type SpecializationLibraryEntry,
} from '../../database/specializations'
import {
  importSpecializationLibrary,
  linkLibrarySpecialization,
  saveLibrarySpecialization,
  specializationCatalog,
  traitNamesFor,
} from '../../data/specializationLibrary'
import { useCompanion } from '../../stores/companion'

export const emptyLibrarySpecialization = (traitId?: string): SpecializationLibraryEntry => ({
  id: newId(),
  name: '',
  traitIds: traitId ? [traitId] : [],
  category: 'specialization',
  description: '',
  conditions: '',
  source: 'Авторское',
  author: true,
  archived: false,
})

export function LibrarySpecializationForm({
  initial,
  onSave,
  onCancel,
}: {
  initial: SpecializationLibraryEntry
  onSave: (entry: SpecializationLibraryEntry) => Promise<boolean>
  onCancel: () => void
}) {
  const { snapshot, busy } = useCompanion()
  const [draft, setDraft] = useState(initial)
  const choices = snapshot ? libraryTraitChoices(snapshot) : []
  for (const id of draft.traitIds)
    if (!choices.some((choice) => choice.id === id))
      choices.push({ id, name: `Недоступная связь: ${id}` })
  const change = <K extends keyof SpecializationLibraryEntry>(
    key: K,
    value: SpecializationLibraryEntry[K],
  ) => setDraft((v) => ({ ...v, [key]: value }))
  return (
    <div className="specialization-library-form flow">
      <label className="text-field">
        <span>Название библиотечной специализации</span>
        <input value={draft.name} onChange={(e) => change('name', e.target.value)} />
      </label>
      <fieldset className="specialization-traits">
        <legend>Связанные характеристики и способности</legend>
        {choices.map(({ id, name }) => (
          <label className="specialization-choice" key={id}>
            <input
              type="checkbox"
              checked={draft.traitIds.includes(id)}
              onChange={(e) => {
                const checked = e.target.checked
                setDraft((v) => ({
                  ...v,
                  traitIds: checked ? [...v.traitIds, id] : v.traitIds.filter((key) => key !== id),
                }))
              }}
            />
            {name}
          </label>
        ))}
      </fieldset>
      <label className="text-field">
        <span>Описание специализации</span>
        <textarea
          rows={2}
          value={draft.description}
          onChange={(e) => change('description', e.target.value)}
        />
      </label>
      <label className="text-field">
        <span>Условия применения</span>
        <textarea
          rows={2}
          value={draft.conditions}
          onChange={(e) => change('conditions', e.target.value)}
        />
      </label>
      <label className="text-field">
        <span>Источник специализации</span>
        <input value={draft.source} onChange={(e) => change('source', e.target.value)} />
      </label>
      <label className="specialization-choice">
        <input
          type="checkbox"
          checked={draft.author}
          onChange={(e) => change('author', e.target.checked)}
        />
        Авторская специализация
      </label>
      <div className="resource-controls">
        <button
          className="primary"
          disabled={busy || !draft.name.trim() || !draft.traitIds.length}
          onClick={() => void onSave({ ...draft, name: draft.name.trim() })}
        >
          Сохранить в библиотеке
        </button>
        <button onClick={onCancel}>Отмена</button>
      </div>
    </div>
  )
}

export function SpecializationLibrary({
  s,
  c,
  editing,
  query,
  limit,
}: {
  s: Snapshot
  c: Character
  editing: boolean
  query: string
  limit?: number
}) {
  const { update, setError, busy } = useCompanion()
  const [draft, setDraft] = useState<SpecializationLibraryEntry | null>(null)
  const [showArchived, setShowArchived] = useState(false)
  const [opened, setOpened] = useState<string | null>(null)
  const [chosenTraits, setChosenTraits] = useState<Record<string, string>>({})
  const catalog = specializationCatalog(s)
  const filtered = catalog.filter(
    (item) =>
      (showArchived || !item.archived) &&
      `${item.name} ${traitNamesFor(s, item.traitIds)}`
        .toLocaleLowerCase('ru')
        .includes(query.toLocaleLowerCase('ru')),
  )
  async function save(entry: SpecializationLibraryEntry) {
    const success = await update((v) => saveLibrarySpecialization(v, entry))
    if (success) setDraft(null)
    return success
  }
  function exportFile() {
    const blob = new Blob(
      [JSON.stringify({ schemaVersion: 1, specializations: catalog }, null, 2)],
      { type: 'application/json' },
    )
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'vtm-specializations.json'
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  async function importFile(file: File) {
    try {
      const data = specializationLibraryFileSchema.parse(JSON.parse(await file.text()))
      await update((v) => importSpecializationLibrary(v, data.specializations, newId))
    } catch (e) {
      setError('Импорт специализаций: ' + String(e))
    }
  }
  return (
    <section className="specialization-library">
      <h3>Специализации</h3>
      <div className="resource-controls">
        <button onClick={() => setDraft(emptyLibrarySpecialization())}>
          <Plus size={16} aria-hidden="true" /> Новая специализация
        </button>
        <button onClick={exportFile}>Экспорт специализаций</button>
        <label>
          Импорт специализаций
          <input
            type="file"
            accept=".json,application/json"
            onChange={(e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (file) void importFile(file)
            }}
          />
        </label>
        <label className="specialization-choice">
          <input
            type="checkbox"
            checked={showArchived}
            onChange={(e) => setShowArchived(e.target.checked)}
          />
          Показать архив
        </label>
      </div>
      {draft && (
        <LibrarySpecializationForm
          key={draft.id}
          initial={draft}
          onSave={save}
          onCancel={() => setDraft(null)}
        />
      )}
      {filtered.slice(0, limit).map((item) => {
        const choices = traitChoices(c)
          .filter(
            (trait) =>
              item.traitIds.includes(libraryTraitId(c, trait.id)) &&
              trait.rating >= 4 &&
              !c.specializations.some((row) => row.traitId === trait.id && row.name.trim()),
          )
          .map((trait) => trait.id)
        const target = choices.includes(chosenTraits[item.id]) ? chosenTraits[item.id] : choices[0]
        return (
          <div className="item" key={item.id}>
            <div>
              <button onClick={() => setOpened(opened === item.id ? null : item.id)}>
                {item.name}
              </button>
              <p className="rule-note">
                {traitNamesFor(s, item.traitIds) || 'Связь требует настройки'} ·{' '}
                {item.author ? 'Авторская' : 'Библиотечная'}
                {item.archived && ' · Архив'}
              </p>
              {opened === item.id && (
                <div className="flow">
                  <p>{item.description}</p>
                  {item.conditions && <p>Условия: {item.conditions}</p>}
                  <p>{item.source}</p>
                  <div className="resource-controls">
                    <button onClick={() => setDraft(item)}>Править специализацию</button>
                    <button
                      onClick={() =>
                        setDraft({ ...item, id: newId(), author: true, archived: false })
                      }
                    >
                      <Copy size={16} aria-hidden="true" /> Клонировать
                    </button>
                    <button
                      disabled={busy}
                      onClick={async () => {
                        if (
                          await update((v) => {
                            const latest = specializationCatalog(v).find(
                              (row) => row.id === item.id,
                            )
                            if (!latest) throw new Error('Специализация не найдена.')
                            return {
                              ...v,
                              specializationLibrary: [
                                ...v.specializationLibrary.filter((row) => row.id !== item.id),
                                { ...latest, archived: !item.archived },
                              ],
                            }
                          })
                        )
                          setOpened(null)
                      }}
                    >
                      {item.archived ? (
                        <ArchiveRestore size={16} aria-hidden="true" />
                      ) : (
                        <Archive size={16} aria-hidden="true" />
                      )}
                      {item.archived ? ' Восстановить' : ' Архивировать'}
                    </button>
                  </div>
                </div>
              )}
            </div>
            {editing && !item.archived && target && (
              <div>
                <select
                  aria-label={`Характеристика для ${item.name}`}
                  value={target}
                  onChange={(e) => setChosenTraits((v) => ({ ...v, [item.id]: e.target.value }))}
                >
                  {choices.map((id) => (
                    <option key={id} value={id}>
                      {traitName(c, id)}
                    </option>
                  ))}
                </select>
                <button
                  onClick={() =>
                    void update((v) => linkLibrarySpecialization(v, c.id, target, item.id, newId))
                  }
                >
                  На лист
                </button>
              </div>
            )}
          </div>
        )
      })}
      {!filtered.length && <p>Специализации не найдены.</p>}
    </section>
  )
}

export function LibraryPicker({
  traitId,
  onChoose,
}: {
  traitId: string
  onChoose: (entry: SpecializationLibraryEntry) => Promise<boolean>
}) {
  const { snapshot, update, busy } = useCompanion()
  const [query, setQuery] = useState('')
  const [draft, setDraft] = useState<SpecializationLibraryEntry | null>(null)
  if (!snapshot) return null
  const items = specializationCatalog(snapshot).filter(
    (item) =>
      !item.archived &&
      item.traitIds.includes(traitId) &&
      item.name.toLocaleLowerCase('ru').includes(query.toLocaleLowerCase('ru')),
  )
  return (
    <div className="specialization-picker">
      <div className="specialization-picker-controls">
        <label className="text-field">
          <span>
            <Search size={14} aria-hidden="true" /> Поиск специализации
          </span>
          <input value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <button disabled={!traitId} onClick={() => setDraft(emptyLibrarySpecialization(traitId))}>
          Создать
        </button>
      </div>
      {draft && (
        <LibrarySpecializationForm
          key={draft.id}
          initial={draft}
          onCancel={() => setDraft(null)}
          onSave={async (entry) => {
            const saved = await update((v) => saveLibrarySpecialization(v, entry))
            if (saved) {
              setDraft(null)
              if (entry.traitIds.includes(traitId)) await onChoose(entry)
            }
            return saved
          }}
        />
      )}
      <div className="specialization-picker-list">
        {items.map((item) => (
          <button
            className="specialization-option"
            disabled={busy}
            key={item.id}
            onClick={() => void onChoose(item)}
          >
            <BookOpen size={16} aria-hidden="true" />
            <span>
              <strong>{item.name}</strong>
              {item.description && <small>{item.description}</small>}
            </span>
          </button>
        ))}
      </div>
      {!items.length && <p className="rule-note">Подходящих специализаций нет.</p>}
    </div>
  )
}
