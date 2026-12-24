import { useEffect, useRef, useState } from 'react'
import { BookOpen, Plus, X } from 'lucide-react'
import { newId, type Character } from '../../database/model'
import {
  addSpecialization,
  changeSpecialization,
  removeSpecialization,
  traitChoices,
  traitName,
  traitRating,
  libraryTraitId,
  type SpecializationLibraryEntry,
} from '../../database/specializations'
import { linkLibrarySpecialization } from '../../data/specializationLibrary'
import { useCompanion } from '../../stores/companion'
import { LibraryPicker } from '../library/SpecializationLibrary'
import type { Edit } from './Resources'

function SpecializationDialog({
  c,
  rowId,
  close,
}: {
  c: Character
  rowId?: string
  close: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const { update, busy, error } = useCompanion()
  const row = c.specializations.find((item) => item.id === rowId)
  const choices = traitChoices(c).filter(
    (trait) => trait.rating >= 4 && !c.specializations.some((item) => item.traitId === trait.id),
  )
  const [selected, setSelected] = useState(row?.traitId ?? choices[0]?.id ?? '')
  const [name, setName] = useState('')
  useEffect(() => {
    ref.current?.showModal()
  }, [])
  async function save(value: string, library?: SpecializationLibraryEntry) {
    const saved = await update((s) => {
      const current = s.characters.find((item) => item.id === c.id)
      if (!current) throw new Error('Персонаж не найден.')
      if (library) return linkLibrarySpecialization(s, c.id, selected, library.id, newId, rowId)
      const next = rowId
        ? changeSpecialization(current, rowId, value)
        : addSpecialization(current, {
            id: newId(),
            traitId: selected,
            name: value.trim(),
          })
      return {
        ...s,
        characters: s.characters.map((item) => (item.id === c.id ? next : item)),
      }
    })
    if (saved) close()
    return saved
  }
  return (
    <dialog
      className="specialization-dialog"
      ref={ref}
      onCancel={close}
      onClose={close}
      aria-label={rowId ? 'Выбор специализации' : 'Добавление специализации'}
    >
      <div className="dialoghead">
        <h2>{rowId ? 'Выбор специализации' : 'Добавить специализацию'}</h2>
        <div className="specialization-dialog-actions">
          {!rowId && selected && (
            <button className="primary" disabled={busy} onClick={() => void save(name)}>
              Добавить
            </button>
          )}
          <button onClick={close}>Закрыть</button>
        </div>
      </div>
      <div className="dialogbody flow">
        {rowId ? (
          <p>{traitName(c, selected)}</p>
        ) : (
          <>
            <label className="text-field">
              <span>Характеристика или способность</span>
              <select value={selected} onChange={(e) => setSelected(e.target.value)}>
                <option value="" disabled>
                  Выберите характеристику
                </option>
                {choices.map((trait) => (
                  <option key={trait.id} value={trait.id}>
                    {trait.name} · {trait.rating}
                  </option>
                ))}
              </select>
            </label>
            {selected && (
              <>
                <label className="text-field">
                  <span>Название специализации</span>
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Выбрать специализацию"
                  />
                </label>
              </>
            )}
            {!choices.length && <p>Все доступные характеристики уже имеют запись специализации.</p>}
          </>
        )}
        {selected && (
          <LibraryPicker
            key={selected}
            traitId={libraryTraitId(c, selected)}
            onChoose={(entry) => save(entry.name, entry)}
          />
        )}
        {error && <p role="alert">{error}</p>}
      </div>
    </dialog>
  )
}

export function Specializations({
  c,
  edit,
  editing,
}: {
  c: Character
  edit: Edit
  editing: boolean
}) {
  const [dialog, setDialog] = useState<{ rowId?: string } | null>(null)
  return (
    <section className="specializations" aria-label="Специализации">
      <header className="specializations-header paper-subhead">
        <h3>Специализации</h3>
        {editing && (
          <button
            className="specialization-icon"
            type="button"
            aria-label="Добавить специализацию"
            title="Добавить специализацию"
            onClick={() => setDialog({})}
          >
            <Plus size={16} aria-hidden="true" />
          </button>
        )}
      </header>
      <div className="specialization-table" role="table" aria-label="Список специализаций">
        <div className="specialization-table-head" role="row">
          <span role="columnheader">Способность</span>
          <span role="columnheader">Специализация</span>
        </div>
        {c.specializations.map((row) => {
          const label = traitName(c, row.traitId)
          const available = traitRating(c, row.traitId) >= 4
          return (
            <div
              className={'specialization-row' + (!available ? ' specialization-unavailable' : '')}
              key={row.id}
              role="row"
            >
              <div role="cell" className="specialization-ability">
                {editing && (
                  <button
                    className="specialization-icon specialization-delete"
                    aria-label={`Удалить специализацию: ${label}`}
                    title="Удалить специализацию"
                    onClick={() => {
                      if (
                        !row.name.trim() ||
                        window.confirm(`Удалить специализацию «${row.name}»?`)
                      )
                        void edit((v) => removeSpecialization(v, row.id))
                    }}
                  >
                    <X size={13} aria-hidden="true" />
                  </button>
                )}
                <span>
                  {label}
                  {!available && <small>Недоступна</small>}
                </span>
              </div>
              <div role="cell" className="specialization-value">
                {editing && available ? (
                  <textarea
                    className="specialization-name lined-field"
                    rows={1}
                    aria-label={`Специализация: ${label}`}
                    value={row.name}
                    placeholder="Выбрать специализацию"
                    onChange={(e) => {
                      const value = e.target.value
                      void edit((v) => changeSpecialization(v, row.id, value))
                    }}
                  />
                ) : (
                  <span
                    className={row.name ? '' : 'specialization-placeholder'}
                    title={
                      row.name
                        ? row.libraryId
                          ? 'Специализация из библиотеки'
                          : 'Авторская специализация'
                        : undefined
                    }
                  >
                    {row.name || 'Выбрать специализацию'}
                  </span>
                )}
                {editing && (
                  <button
                    className={
                      'specialization-icon specialization-book' +
                      (row.libraryId ? ' specialization-linked' : '')
                    }
                    aria-label={`Выбрать из библиотеки: ${label}`}
                    title={row.libraryId ? 'Специализация из библиотеки' : 'Выбрать из библиотеки'}
                    disabled={!available}
                    onClick={() => setDialog({ rowId: row.id })}
                  >
                    <BookOpen size={17} aria-hidden="true" />
                  </button>
                )}
                {!editing && row.libraryId && (
                  <BookOpen
                    className="specialization-library-mark"
                    size={14}
                    aria-label="Специализация из библиотеки"
                    role="img"
                  />
                )}
              </div>
            </div>
          )
        })}
      </div>
      {!c.specializations.length && (
        <p className="rule-note">Специализации доступны с 4 постоянных точек.</p>
      )}
      {c.specializationNotes && (
        <details className="specialization-notes">
          <summary>Резервные заметки</summary>
          <p>{c.specializationNotes}</p>
        </details>
      )}
      {editing && dialog && (
        <SpecializationDialog c={c} rowId={dialog.rowId} close={() => setDialog(null)} />
      )}
    </section>
  )
}
