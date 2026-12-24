import { useEffect, useState, type CSSProperties } from 'react'
import { useCompanion, subscribeDatabase } from '../stores/companion'
import { createCharacter } from '../database/model'
import {
  Passport,
  Sheet,
  Dossier,
  OwnedEditor,
  getClanKey,
  clanImages,
} from '../features/character-sheet/Sheet'
import { Field } from '../components/Field'
import { Settings, downloadBackup } from '../features/settings/Settings'
import { Library } from '../features/library/Library'
import { CheckDialog } from '../features/dice/CheckDialog'
import '../styles/sheet.css'
import '../styles/app.css'

const tabs = [
  ['sheet', 'Лист персонажа'],
  ['notes', 'Досье'],
  ['powers', 'Дисциплины'],
  ['equipment', 'Снаряжение'],
  ['library', 'Библиотека'],
  ['settings', 'Настройки'],
] as const
type Tab = (typeof tabs)[number][0]

export function App() {
  const { snapshot: s, error, busy, load, update, edit: setCharacter, setError } = useCompanion()
  const [tab, setTab] = useState<Tab>('sheet')
  const [editing, setEditing] = useState(false)
  const [roll, setRoll] = useState<{ seed?: string } | null>(null)
  useEffect(() => {
    void load()
    return subscribeDatabase()
  }, [load])
  const c = s?.characters.find((v) => v.id === s.activeCharacterId)
  if (!s || !c)
    return (
      <main className="loading">
        <h1>VtM V20 Companion</h1>
        {error ? (
          <>
            <p role="alert">{error}</p>
            <button onClick={() => void load()}>Повторить загрузку</button>
          </>
        ) : (
          <p role="status">Загрузка персонажей…</p>
        )}
      </main>
    )
  const clan = getClanKey(c)
  const symbol = s.settings.symbols[clan] ?? clanImages[clan] ?? ''
  const style = {
    '--clan-symbol': symbol ? 'url("' + symbol + '")' : 'none',
    '--symbol-opacity': (0.003 * s.settings.visibility).toFixed(3),
    '--glass-alpha': (0.95 - 0.0015 * s.settings.visibility).toFixed(3),
  } as CSSProperties
  const edit = (fn: Parameters<typeof setCharacter>[1]) => setCharacter(c.id, fn)
  const add = async () => {
    const name = window.prompt('Имя нового персонажа', 'Новый персонаж')
    if (name === null) return
    const next = createCharacter(name.trim() || 'Без имени')
    if (
      await update((v) => ({
        ...v,
        characters: [...v.characters, next],
        activeCharacterId: next.id,
      }))
    ) {
      setEditing(true)
      setTab('sheet')
    }
  }
  return (
    <>
      <div id="clanBackdrop" />
      <header className="topbar">
        <div className="brand">
          <div className="mark">
            <span>V</span>
          </div>
          <div>
            <h1 className="brand-heading">VtM V20 Companion</h1>
            <small>V20 · ЛИСТ ПЕРСОНАЖА</small>
          </div>
        </div>
        <div className="top-actions">
          <button className="ghost" onClick={() => downloadBackup(s)}>
            Экспорт
          </button>
          <button className="ghost" aria-pressed={editing} onClick={() => setEditing(!editing)}>
            {editing ? 'Готово' : 'Редактировать'}
          </button>
          <button className="primary" onClick={() => setRoll({})}>
            Бросок d10
          </button>
        </div>
      </header>
      <div className="app">
        <div className="character-toolbar">
          <label>
            Персонаж{' '}
            <select
              aria-label="Активный персонаж"
              value={c.id}
              onChange={(e) => {
                const activeCharacterId = e.target.value
                setEditing(false)
                setRoll(null)
                void update((v) => ({ ...v, activeCharacterId }))
              }}
            >
              {s.characters.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </select>
          </label>
          <button onClick={() => void add()}>＋ Персонаж</button>
          <button
            disabled={s.characters.length < 2}
            onClick={() => {
              if (window.confirm('Удалить персонажа ' + c.name + '?'))
                void update((v) => {
                  const characters = v.characters.filter((x) => x.id !== c.id)
                  return { ...v, characters, activeCharacterId: characters[0].id }
                })
            }}
          >
            Удалить
          </button>
          <span aria-live="polite" className="save-status">
            {busy
              ? 'Сохранение…'
              : error
                ? 'Есть ошибка · проверьте сообщение'
                : 'Сохранено локально'}
          </span>
        </div>
        {error && (
          <div className="app-error" role="alert">
            <span>{error}</span>
            <button onClick={() => setError('')}>Закрыть</button>
          </div>
        )}
        <nav className="nav" aria-label="Разделы листа">
          {tabs.map(([id, label]) => (
            <button
              key={id}
              className={
                (id === tab ? 'active ' : '') +
                (id === 'library' ? 'nav-lib' : id === 'settings' ? 'nav-settings' : '')
              }
              aria-current={id === tab ? 'page' : undefined}
              onClick={() => setTab(id)}
            >
              {id === 'settings' ? '⚙ ' : ''}
              {label}
            </button>
          ))}
        </nav>
        <div className="folio" style={style} key={c.id}>
          {tab !== 'settings' && tab !== 'library' && (
            <Passport c={c} edit={edit} editing={editing} onError={setError} />
          )}
          {tab === 'sheet' && (
            <Sheet c={c} edit={edit} editing={editing} onRoll={(seed) => setRoll({ seed })} />
          )}
          {tab === 'notes' && <Dossier c={c} edit={edit} editing={editing} />}
          {tab === 'powers' && (
            <section>
              <header className="sectionhead">
                <h2>Дисциплины и способности</h2>
              </header>
              <OwnedEditor c={c} edit={edit} editing={editing} category="discipline" />
            </section>
          )}
          {tab === 'equipment' && (
            <section>
              <header className="sectionhead">
                <h2>Имущество и снаряжение</h2>
              </header>
              <Field
                label="Снаряжение"
                multiline
                disabled={!editing}
                value={c.equipment}
                onChange={(equipment) => void edit((v) => ({ ...v, equipment }))}
              />
              <Field
                label="Боевые столкновения"
                multiline
                disabled={!editing}
                value={c.dossier.combatText ?? ''}
                onChange={(combatText) =>
                  void edit((v) => ({ ...v, dossier: { ...v.dossier, combatText } }))
                }
              />
            </section>
          )}
          {tab === 'library' && <Library s={s} c={c} edit={edit} editing={editing} />}
          {tab === 'settings' && <Settings snapshot={s} c={c} />}
        </div>
        <footer className="footer">
          <span>Неофициальный companion V20 · режим совместимости, правила требуют проверки</span>
          <span>Версия 0.2 · локальное хранение</span>
        </footer>
      </div>
      {roll && <CheckDialog c={c} s={s} seed={roll.seed} close={() => setRoll(null)} />}
    </>
  )
}
