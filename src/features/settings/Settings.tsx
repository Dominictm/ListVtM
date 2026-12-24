import { useState } from 'react'
import { RollResult } from '../dice/RollResult'
import type { rollPool } from '../../engine/dice'
import { type Snapshot, type Character } from '../../database/model'
import { parseBackup, migrateDesign, designKeys, type DesignData } from '../../database/migration'
import { getClanKey, toImage, clanThemes, clanImages } from '../character-sheet/Sheet'
import { useCompanion } from '../../stores/companion'

export function downloadBackup(s: Snapshot) {
  const blob = new Blob([JSON.stringify(s, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = 'vtm-v20-' + new Date().toISOString().slice(0, 10) + '.json'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
export function Settings({ snapshot: s, c }: { snapshot: Snapshot; c: Character }) {
  const { update, setError } = useCompanion()
  const clan = getClanKey(c)
  const [candidate, setCandidate] = useState<Snapshot | null>(null)
  const [design, setDesign] = useState<ReturnType<typeof migrateDesign> | null>(null)
  const [message, setMessage] = useState('')
  async function readFile(file: File) {
    try {
      const raw: unknown = JSON.parse(await file.text())
      if (
        typeof raw === 'object' &&
        raw !== null &&
        designKeys.some((k) => Object.hasOwn(raw, k))
      ) {
        setDesign(migrateDesign(raw as DesignData))
        setCandidate(null)
      } else {
        setCandidate(parseBackup(raw))
        setDesign(null)
      }
    } catch (e) {
      setError('Импорт: ' + String(e))
    }
  }
  async function readDesign() {
    try {
      const source: DesignData = {}
      for (const key of designKeys) {
        const value = localStorage.getItem(key)
        if (value !== null) source[key] = value
      }
      setDesign(migrateDesign(source))
      setCandidate(null)
    } catch (e) {
      setError(String(e) + ' Если макет открыт в другом origin, необходим JSON его ключей.')
    }
  }
  return (
    <section className="settings-card">
      <header className="sectionhead">
        <h2>Настройки</h2>
      </header>
      <h3>Фон листа</h3>
      <p>
        {clanThemes[clan]} · {s.settings.visibility}%
      </p>
      <div
        className="bg-preview"
        style={{
          backgroundImage: 'url("' + (s.settings.symbols[clan] ?? clanImages[clan] ?? '') + '")',
        }}
      />
      <label>
        Прозрачность эмблемы{' '}
        <input
          aria-label="Прозрачность эмблемы"
          type="range"
          min="0"
          max="100"
          value={s.settings.visibility}
          onChange={(e) => {
            const visibility = Number(e.target.value)
            void update((v) => ({
              ...v,
              settings: { ...v.settings, visibility },
            }))
          }}
        />
      </label>
      <label>
        Собственный символ{' '}
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={async (e) => {
            const f = e.target.files?.[0]
            if (!f) return
            try {
              const image = await toImage(f)
              await update((v) => ({
                ...v,
                settings: { ...v.settings, symbols: { ...v.settings.symbols, [clan]: image } },
              }))
            } catch (err) {
              setError(String(err))
            }
          }}
        />
      </label>
      <button
        onClick={() =>
          void update((v) => {
            const symbols = { ...v.settings.symbols }
            delete symbols[clan]
            return { ...v, settings: { ...v.settings, symbols } }
          })
        }
      >
        Восстановить символ
      </button>
      <p className="rule-note">
        Источник встроенных эмблем: архив KRCG (атрибуция исходного макета).
      </p>
      <h3>Броски</h3>
      <label>
        Сложность по умолчанию{' '}
        <input
          type="number"
          min="2"
          max="10"
          defaultValue={s.settings.difficulty}
          onBlur={(e) => {
            const difficulty = Number(e.target.value)
            void update((v) => ({
              ...v,
              settings: { ...v.settings, difficulty },
            }))
          }}
        />
      </label>
      <h3>Данные</h3>
      <div className="resource-controls">
        <button onClick={() => downloadBackup(s)}>Экспорт резервной копии</button>
        <button onClick={() => void readDesign()}>Прочитать данные макета из этого браузера</button>
      </div>
      <label>
        Импорт JSON (резервная копия или 0.1){' '}
        <input
          type="file"
          accept=".json,application/json"
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) void readFile(f)
            e.target.value = ''
          }}
        />
      </label>
      {candidate && (
        <div className="notice">
          <p>
            Проверено: {candidate.characters.length} персонажей, {candidate.library.length} записей
            библиотеки. Импорт заменит набор данных. Неоднозначные значения старого формата
            сохраняются в исходном снимке; проверьте досье и постоянную Волю.
          </p>
          <button
            onClick={async () => {
              if (!window.confirm('Скачать резервную копию и заменить текущую базу?')) return
              downloadBackup(s)
              if (await update(() => candidate)) {
                setCandidate(null)
                setMessage('Импорт завершён. Исходные данные сохранены в резервной копии.')
              }
            }}
          >
            Подтвердить импорт
          </button>
          <button onClick={() => setCandidate(null)}>Отмена</button>
        </div>
      )}
      {design && (
        <div className="notice">
          <p>
            Найдены паспорт/текстовые поля макета: {design.character.name}. Будет создан отдельный
            персонаж. Несохранённые значения макета не импортируются.
          </p>
          <button
            onClick={async () => {
              if (
                await update((v) => {
                  if (v.imports.includes(design.fingerprint))
                    throw new Error('Этот снимок уже импортирован.')
                  return {
                    ...v,
                    characters: [...v.characters, design.character],
                    activeCharacterId: design.character.id,
                    imports: [...v.imports, design.fingerprint],
                    settings: {
                      ...v.settings,
                      visibility: design.visibility ?? v.settings.visibility,
                    },
                  }
                })
              ) {
                setMessage('Данные макета импортированы.')
                setDesign(null)
              }
            }}
          >
            Создать персонажа из макета
          </button>
          <button onClick={() => setDesign(null)}>Отмена</button>
        </div>
      )}
      {message && <p role="status">{message}</p>}
      <h3>История бросков</h3>
      {s.history.length === 0 ? (
        <p>Бросков пока нет.</p>
      ) : (
        <div className="list">
          {s.history.slice(0, 100).map((item, i) => {
            const row = item && typeof item === 'object' ? (item as Record<string, unknown>) : {}
            const value = (name: string) =>
              typeof row[name] === 'string' || typeof row[name] === 'number'
                ? String(row[name])
                : '—'
            return (
              <div key={i}>
                <p>
                  {value('character')} · {value('formula')} · {value('pool')}d10 · {value('net')}{' '}
                  успехов
                </p>
                {Array.isArray(row.details) &&
                  row.details.every(
                    (die) =>
                      die &&
                      typeof die === 'object' &&
                      typeof die.value === 'number' &&
                      typeof die.iteration === 'number',
                  ) && (
                    <RollResult
                      result={row as unknown as ReturnType<typeof rollPool>}
                      specializations={
                        Array.isArray(row.specializations)
                          ? row.specializations.filter(
                              (name): name is string => typeof name === 'string',
                            )
                          : []
                      }
                    />
                  )}
              </div>
            )
          })}
        </div>
      )}
      <p className="rule-note">
        Прямой импорт Sanguine vampire-1 отложен. Для переноса между локальным HTML и браузерной
        сборкой используйте JSON.
      </p>
    </section>
  )
}
