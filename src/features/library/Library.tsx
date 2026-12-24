import { useEffect, useState } from 'react'
import { verifiedPowers } from '../../engine/libraryEffects'
import { moralPaths, virtueNames } from '../../data/moralPaths'
import { type Snapshot, type Character, type Entry, newId } from '../../database/model'
import {
  libraryIndexSchema,
  libraryItemsSchema,
  libraryKindLabels,
  libraryKindOrder,
  type LibraryIndex,
  type LibraryItem,
} from '../../data/library/schema'
import { type Edit } from '../character-sheet/Resources'
import { selectPath } from '../../engine/resources'
import { useCompanion } from '../../stores/companion'
import { Field } from '../../components/Field'
import { SpecializationLibrary } from './SpecializationLibrary'
import { specializationCatalog, traitNamesFor } from '../../data/specializationLibrary'

/** Ленивая загрузка оглавления и категорий (D2: стартовый чанк не растёт). */
const INDEX_LOADER = () => import('../../data/library/index.json')
const CATEGORY_LOADERS: Record<string, () => Promise<{ default: unknown }>> = {
  discipline: () => import('../../data/library/discipline.json'),
  'thaumaturgy-path': () => import('../../data/library/thaumaturgy-path.json'),
  ritual: () => import('../../data/library/ritual.json'),
  clan: () => import('../../data/library/clan.json'),
  sect: () => import('../../data/library/sect.json'),
  title: () => import('../../data/library/title.json'),
  ghoul: () => import('../../data/library/ghoul.json'),
  revenant: () => import('../../data/library/revenant.json'),
  'sabbat-rite': () => import('../../data/library/sabbat-rite.json'),
  merit: () => import('../../data/library/merit.json'),
  flaw: () => import('../../data/library/flaw.json'),
  background: () => import('../../data/library/background.json'),
  'combo-discipline': () => import('../../data/library/combo-discipline.json'),
  archetype: () => import('../../data/library/archetype.json'),
  specialization: () => import('../../data/library/specialization.json'),
  biography: () => import('../../data/library/biography.json'),
}

/** Штучная отрисовка: «Все» (~1100+ записей) подгружается кнопкой (§6.3 п.3). */
const PAGE = 100

function loadErrorText(e: unknown): string {
  return e instanceof Error ? e.message : String(e)
}

function toEntry(item: LibraryItem): Entry {
  return {
    id: newId(),
    name: item.name,
    category: item.category,
    rating: Math.min(10, item.level ?? 0),
    note: item.description || item.sections?.[0]?.text.slice(0, 1000) || '',
    formula: '',
    difficulty: 6,
    bonus: 0,
    author: false,
    source: item.source || 'Библиотека',
    libraryId: item.id,
  }
}

function LibraryCard({
  item,
  opened,
  toggle,
  editing,
  onTake,
}: {
  item: LibraryItem
  opened: boolean
  toggle: () => void
  editing: boolean
  onTake: () => void
}) {
  return (
    <div className="item">
      <div>
        <button aria-expanded={opened} onClick={toggle}>
          {item.name}
        </button>
        <p className="rule-note">
          <span
            className={
              item.status === 'Требует проверки' ? 'lib-badge lib-badge-warn' : 'lib-badge'
            }
          >
            {item.status}
          </span>
          {item.source ? ` · ${item.source}` : ''}
          {item.level !== undefined ? ` · уровень ${item.level}` : ''}
        </p>
        {opened && (
          <div className="lib-card">
            {Object.hasOwn(verifiedPowers, item.id) ? (
              <p className="rule-note">
                Проверено для автоматизации: V20 Core EN, стр.{' '}
                {verifiedPowers[item.id as keyof typeof verifiedPowers].page}.{' '}
                {verifiedPowers[item.id as keyof typeof verifiedPowers].scope}
              </p>
            ) : (
              <p className="rule-note">Автоматизация: ожидает сверки источника.</p>
            )}
            {item.nameEn && <p className="lib-name-en">{item.nameEn}</p>}
            {item.meta?.map((m) => (
              <p className="lib-meta" key={m.label}>
                <b>{m.label}:</b> {m.value}
              </p>
            ))}
            {item.description && <p className="lib-text">{item.description}</p>}
            {item.levels?.map((l, i) => (
              <div className="lib-level" key={`${l.level}-${l.name}-${i}`}>
                <h4>
                  Уровень {l.level}
                  {l.name ? ` — ${l.name}` : ''}
                  {l.nameEn ? ` (${l.nameEn})` : ''}
                  {l.group ? ` · ${l.group}` : ''}
                </h4>
                {l.description && <p className="lib-text">{l.description}</p>}
              </div>
            ))}
            {item.sections?.map((s) => (
              <div key={s.title}>
                <h4>{s.title}</h4>
                <p className="lib-text">{s.text}</p>
              </div>
            ))}
            {item.source && <p className="rule-note">Источник: {item.source}</p>}
          </div>
        )}
      </div>
      {editing && <button onClick={onTake}>На лист</button>}
    </div>
  )
}

export function Library({
  s,
  c,
  edit,
  editing,
}: {
  s: Snapshot
  c: Character
  edit: Edit
  editing: boolean
}) {
  const { update } = useCompanion()
  const [query, setQuery] = useState('')
  const [kind, setKind] = useState('discipline')
  const [entryName, setEntryName] = useState('')
  const [entryCategory, setEntryCategory] = useState('discipline')
  const [opened, setOpened] = useState<string | null>(null)
  const [shown, setShown] = useState(PAGE)
  const [index, setIndex] = useState<LibraryIndex | null>(null)
  const [items, setItems] = useState<LibraryItem[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  useEffect(() => {
    let cancelled = false
    INDEX_LOADER()
      .then((mod) => {
        const parsed = libraryIndexSchema.parse((mod as { default: unknown }).default)
        if (!cancelled) setIndex(parsed)
      })
      .catch((e) => {
        if (!cancelled) setLoadError(loadErrorText(e))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!index) return
    // «Все»: слияние всех категорий (§6.3 п.3 — лениво, только по выбору).
    const kinds = kind === 'all' ? index.categories.map((category) => category.kind) : [kind]
    const loaders = kinds
      .map((k) => CATEGORY_LOADERS[k])
      .filter((loader): loader is () => Promise<{ default: unknown }> => Boolean(loader))
    if (!loaders.length) {
      setItems([])
      return
    }
    let cancelled = false
    Promise.all(loaders.map((loader) => loader().then((mod) => mod.default)))
      .then((chunks) => {
        const parsed = libraryItemsSchema.parse(chunks.flat())
        if (!cancelled) setItems(parsed)
      })
      .catch((e) => {
        if (!cancelled) setLoadError(loadErrorText(e))
      })
    return () => {
      cancelled = true
    }
  }, [index, kind])

  useEffect(() => {
    setShown(PAGE)
    setOpened(null)
  }, [kind, query])

  const matches = (name: string) => name.toLowerCase().includes(query.toLowerCase())
  const change = (id: string, fn: (e: Entry) => Entry) =>
    update((v) => ({ ...v, library: v.library.map((e) => (e.id === id ? fn(e) : e)) }))
  const filtered = items.filter((item) => item.category !== 'specialization' && matches(item.name))
  const visible = filtered.slice(0, shown)
  const specializationCount =
    kind === 'all'
      ? specializationCatalog(s).filter(
          (item) => !item.archived && matches(`${item.name} ${traitNamesFor(s, item.traitIds)}`),
        ).length
      : 0
  const specializationLimit = Math.max(0, shown - filtered.length)
  const userEntries =
    kind === 'morality'
      ? []
      : s.library.filter(
          (e) =>
            e.category !== 'specialization' &&
            matches(e.name) &&
            (kind === 'all' || e.category === kind),
        )
  const hasMore = filtered.length + specializationCount > shown

  return (
    <section>
      <header className="sectionhead">
        <h2>Библиотека</h2>
      </header>
      <div className="resource-controls">
        <input
          aria-label="Поиск библиотеки"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <select
          aria-label="Категория библиотеки"
          value={kind}
          onChange={(e) => setKind(e.target.value)}
        >
          <option value="all">Все</option>
          {libraryKindOrder.map((k) => (
            <option key={k} value={k}>
              {libraryKindLabels[k]}
            </option>
          ))}
        </select>
      </div>
      {loading && (
        <p role="status" className="rule-note">
          Загрузка библиотеки…
        </p>
      )}
      {loadError && (
        <p role="alert" className="rule-note">
          Не удалось загрузить библиотеку: {loadError}
        </p>
      )}
      {(kind === 'all' || kind === 'morality') && (
        <>
          <h3>Пути морали</h3>
          {[...moralPaths, ...c.customPaths]
            .filter((p) => matches(p.name))
            .map((path) => (
              <div className="item" key={path.id}>
                <div>
                  <button onClick={() => setOpened(opened === path.id ? null : path.id)}>
                    {path.name}
                  </button>
                  <p className="rule-note">
                    {path.virtues.map((k) => virtueNames[k]).join(' и ')} · {path.status}
                  </p>
                  {opened === path.id && (
                    <div>
                      <p>{path.description}</p>
                      <ol reversed>
                        {path.sins.map((s) => (
                          <li key={s.rating} value={s.rating}>
                            {s.sin}
                          </li>
                        ))}
                      </ol>
                      <p>
                        {path.pillar} · {path.source}
                      </p>
                    </div>
                  )}
                </div>
                {editing && (
                  <button onClick={() => void edit((v) => selectPath(v, path.id))}>
                    Выбрать путь
                  </button>
                )}
              </div>
            ))}
        </>
      )}
      {kind !== 'morality' && kind !== 'specialization' && (
        <>
          <h3>Справочник игровых записей</h3>
          {visible.map((item) => (
            <LibraryCard
              key={item.id}
              item={item}
              opened={opened === item.id}
              toggle={() => setOpened(opened === item.id ? null : item.id)}
              editing={editing}
              onTake={() => void edit((v) => ({ ...v, owned: [...v.owned, toEntry(item)] }))}
            />
          ))}
          {userEntries.map((e) => (
            <div className="item" key={e.id}>
              <div>
                <button onClick={() => setOpened(opened === e.id ? null : e.id)}>{e.name}</button>
                <p className="rule-note">{e.source || 'Авторское'}</p>
                {opened === e.id && (
                  <div>
                    <Field
                      label="Название"
                      value={e.name}
                      onChange={(name) => void change(e.id, (v) => ({ ...v, name }))}
                    />
                    <Field
                      label="Описание"
                      multiline
                      value={e.note}
                      onChange={(note) => void change(e.id, (v) => ({ ...v, note }))}
                    />
                    <Field
                      label="Формула"
                      value={e.formula}
                      onChange={(formula) => void change(e.id, (v) => ({ ...v, formula }))}
                    />
                    <Field
                      label="Сложность"
                      type="number"
                      value={String(e.difficulty)}
                      onChange={(n) => void change(e.id, (v) => ({ ...v, difficulty: Number(n) }))}
                    />
                    <Field
                      label="Бонус кубов"
                      type="number"
                      value={String(e.bonus)}
                      onChange={(n) => void change(e.id, (v) => ({ ...v, bonus: Number(n) }))}
                    />
                    <button
                      onClick={() => {
                        if (window.confirm('Удалить запись библиотеки?'))
                          void update((v) => ({
                            ...v,
                            library: v.library.filter((x) => x.id !== e.id),
                          }))
                      }}
                    >
                      Удалить запись
                    </button>
                  </div>
                )}
              </div>
              {editing && (
                <button
                  onClick={() =>
                    void edit((v) => ({ ...v, owned: [...v.owned, { ...e, id: newId() }] }))
                  }
                >
                  На лист
                </button>
              )}
            </div>
          ))}
          {!loading && !filtered.length && !userEntries.length && !specializationCount && (
            <p role="status" className="rule-note">
              Ничего не найдено
            </p>
          )}
          {hasMore && (
            <div className="resource-controls">
              <button onClick={() => setShown(shown + PAGE)}>
                Показать ещё ({filtered.length + specializationCount - shown})
              </button>
            </div>
          )}
          <div className="resource-controls">
            <label>
              Новая запись
              <input value={entryName} onChange={(e) => setEntryName(e.target.value)} />
            </label>
            <select
              aria-label="Тип новой записи"
              value={entryCategory}
              onChange={(e) => setEntryCategory(e.target.value)}
            >
              {[
                'discipline',
                'ritual',
                'path',
                'merit',
                'flaw',
                'background',
                'skill',
                'talent',
                'knowledge',
                'other',
              ].map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>
            <button
              disabled={!entryName.trim()}
              onClick={async () => {
                if (
                  await update((v) => ({
                    ...v,
                    library: [
                      ...v.library,
                      {
                        id: newId(),
                        name: entryName.trim(),
                        category: entryCategory,
                        rating: 0,
                        note: '',
                        formula: '',
                        difficulty: 6,
                        bonus: 0,
                        author: true,
                        source: 'Авторское',
                      },
                    ],
                  }))
                )
                  setEntryName('')
              }}
            >
              Добавить запись
            </button>
          </div>
        </>
      )}
      {(kind === 'specialization' ||
        (kind === 'all' && specializationLimit > 0 && specializationCount > 0)) && (
        <SpecializationLibrary
          s={s}
          c={c}
          editing={editing}
          query={query}
          limit={kind === 'all' ? specializationLimit : undefined}
        />
      )}
    </section>
  )
}
