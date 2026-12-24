import { useState } from 'react'
import { type Character, type GenerationLimits, newId } from '../../database/model'
import { moralPaths, virtueNames, type MoralPath } from '../../data/moralPaths'
import {
  changeBlood,
  changeGeneration,
  generationConflicts,
  effectiveLimits,
  generationRules,
  nextTurn,
  pathFor,
  selectPath,
  spendBlood,
  suggestedHumanity,
  suggestedWillpower,
  toggleMarker,
} from '../../engine/resources'
import { Markers } from '../../components/Markers'
import { Field } from '../../components/Field'

export type Edit = (fn: (c: Character) => Character) => Promise<boolean>

export function GenerationEditor({ c, edit }: { c: Character; edit: Edit }) {
  const [generation, setGeneration] = useState(c.generation)
  const [max, setMax] = useState(String(c.customLimits?.maxBlood ?? ''))
  const [perTurn, setPerTurn] = useState(String(c.customLimits?.perTurn ?? ''))
  const [maxTrait, setMaxTrait] = useState(String(c.customLimits?.maxTrait ?? 5))
  const [message, setMessage] = useState('')
  // Выпадающее меню 15 → 1; текущее значение не из списка (авторское) добавляем опцией
  const options = Array.from({ length: 15 }, (_, i) => String(15 - i))
  if (generation && !options.includes(generation)) options.unshift(generation)
  const known = Object.hasOwn(generationRules, generation.trim())
  async function save() {
    try {
      const custom: GenerationLimits | undefined = known
        ? undefined
        : {
            maxBlood: max.trim() === '' ? null : Number(max),
            perTurn: perTurn.trim() === '' ? null : Number(perTurn),
            maxTrait: Number(maxTrait),
          }
      if (!known && (!generation.trim() || !max.trim() || !perTurn.trim()))
        throw new Error('Для авторского поколения укажите числовые пределы крови и расхода.')
      const conflicts = generationConflicts(c, generation, custom)
      if (
        conflicts.length &&
        !window.confirm(
          'При смене поколения следующие значения будут уменьшены:\n' +
            conflicts.join('\n') +
            '\nПодтвердить?',
        )
      )
        return
      const ok = await edit((v) => changeGeneration(v, generation, custom, conflicts.length > 0))
      if (ok) setMessage('Поколение сохранено.')
    } catch (e) {
      setMessage(e instanceof Error ? e.message : String(e))
    }
  }
  return (
    <div className="generation-editor">
      <div className="generation-row">
        <label>
          Поколение{' '}
          <select
            aria-label="Новое поколение"
            value={generation}
            onChange={(e) => {
              setGeneration(e.target.value)
              setMessage('')
            }}
          >
            {options.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        </label>
        <button type="button" onClick={() => void save()}>
          Сохранить поколение
        </button>
      </div>
      {!known && (
        <div className="flow">
          <label>
            Максимум крови
            <input type="number" min="0" value={max} onChange={(e) => setMax(e.target.value)} />
          </label>
          <label>
            Кровь за ход
            <input
              type="number"
              min="0"
              value={perTurn}
              onChange={(e) => setPerTurn(e.target.value)}
            />
          </label>
          <label>
            Максимум черт
            <input
              type="number"
              min="1"
              max="10"
              value={maxTrait}
              onChange={(e) => setMaxTrait(e.target.value)}
            />
          </label>
        </div>
      )}
      {message && <p role="status">{message}</p>}
    </div>
  )
}

export function BloodPanel({ c, edit }: { c: Character; edit: Edit }) {
  const limits = effectiveLimits(c)
  const max = limits?.maxBlood
  const canMark = typeof max === 'number' && max <= 100
  return (
    <section className="paper-resource" aria-label="Запас крови">
      <h3 className="paper-subhead">Запас крови</h3>
      <div className="res-value">
        <strong>{c.blood.current}</strong> /{' '}
        {limits ? (max === null ? 'без потолка' : max) : 'не определён'}
      </div>
      {!limits ? (
        <p role="alert" className="notice">
          Для этого поколения необходимо указать ограничения в паспорте.
        </p>
      ) : (
        <>
          {canMark ? (
            <Markers
              name="Кровь"
              kind="blood"
              max={max}
              value={c.blood.current}
              onMarker={(n) =>
                void edit((v) =>
                  changeBlood(v, toggleMarker(Math.min(v.blood.current, max), n, max)),
                )
              }
            />
          ) : (
            <Field
              label="Текущий запас крови"
              type="number"
              value={String(c.blood.current)}
              onChange={(n) => void edit((v) => changeBlood(v, Number(n)))}
            />
          )}
          {max !== null && max !== undefined && c.blood.current > max && (
            <p role="alert">Запас превышает ограничение. Выберите допустимое значение.</p>
          )}
          <div className="resource-controls">
            <button
              onClick={() =>
                void edit((v) =>
                  changeBlood(v, Math.min(max ?? Number.MAX_SAFE_INTEGER, v.blood.current + 1)),
                )
              }
              disabled={max !== null && max !== undefined && c.blood.current >= max}
            >
              +1
            </button>
            <button disabled={c.blood.current === 0} onClick={() => void edit(spendBlood)}>
              −1 кровь
            </button>
            <button onClick={() => void edit(nextTurn)}>Новый ход</button>
          </div>
          <p className="rule-note">
            {limits.perTurn === null
              ? `Лимит на ход не задан. Очков крови в запасе: ${c.blood.current}.`
              : `По лимиту на этот ход осталось очков крови: ${Math.min(c.blood.current, Math.max(0, limits.perTurn - c.blood.spentThisTurn))} из ${limits.perTurn}.`}
          </p>
        </>
      )}
      <p className="rule-note">Таблица Sanguine · требует проверки по V20</p>
    </section>
  )
}

export function MoralityPanel({
  c,
  edit,
  editing,
}: {
  c: Character
  edit: Edit
  editing: boolean
}) {
  const path = pathFor(c)
  const [details, setDetails] = useState(false)
  const [newPath, setNewPath] = useState('')
  const [first, setFirst] = useState<'conscience' | 'conviction'>('conscience')
  const [second, setSecond] = useState<'selfcontrol' | 'instinct'>('selfcontrol')
  const hint = suggestedHumanity(c)
  const willHint = suggestedWillpower(c)
  const addCustom = async () => {
    const p: MoralPath = {
      id: newId(),
      name: newPath.trim(),
      virtues: [first, second],
      pillar: '',
      source: 'Авторское правило',
      description: '',
      sins: [],
      status: 'Авторское',
    }
    if (await edit((v) => selectPath({ ...v, customPaths: [...v.customPaths, p] }, p.id)))
      setNewPath('')
  }
  return (
    <>
      <section className="paper-resource" aria-label="Человечность или Путь">
        <h3 className="paper-subhead">{path?.name ?? 'Человечность / Путь'}</h3>
        {editing && (
          <label className="text-field">
            <span>Моральный путь</span>
            <select
              value={c.morality.pathId}
              onChange={(e) => {
                const pathId = e.target.value
                void edit((v) => selectPath(v, pathId))
              }}
            >
              {[...moralPaths, ...c.customPaths].map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
        )}
        {editing && (
          <details>
            <summary>Авторский путь</summary>
            <label>
              Название
              <input value={newPath} onChange={(e) => setNewPath(e.target.value)} />
            </label>
            <label>
              Первая добродетель
              <select value={first} onChange={(e) => setFirst(e.target.value as typeof first)}>
                <option value="conscience">Совесть</option>
                <option value="conviction">Убеждённость</option>
              </select>
            </label>
            <label>
              Вторая добродетель
              <select value={second} onChange={(e) => setSecond(e.target.value as typeof second)}>
                <option value="selfcontrol">Самоконтроль</option>
                <option value="instinct">Инстинкты</option>
              </select>
            </label>
            <button disabled={!newPath.trim()} onClick={() => void addCustom()}>
              Добавить путь
            </button>
          </details>
        )}
        <Markers
          name="Рейтинг морали"
          value={c.morality.rating}
          max={10}
          onMarker={
            editing
              ? (n) =>
                  void edit((v) => ({
                    ...v,
                    morality: { ...v.morality, rating: toggleMarker(v.morality.rating, n, 10) },
                  }))
              : undefined
          }
        />
        {hint !== null && editing && (
          <button
            className="small"
            onClick={() =>
              void edit((v) => ({
                ...v,
                morality: { ...v.morality, rating: suggestedHumanity(v) ?? v.morality.rating },
              }))
            }
          >
            Принять подсказку: {hint}
          </button>
        )}
        {path && (
          <p className="rule-note">
            {path.virtues.map((k) => virtueNames[k]).join(' и ')} · {path.status}
          </p>
        )}
        <div className="flow">
          <Field
            label="Столп"
            disabled={!editing}
            value={c.morality.bearing.name}
            onChange={(name) =>
              void edit((v) => ({
                ...v,
                morality: { ...v.morality, bearing: { ...v.morality.bearing, name } },
              }))
            }
          />
          <Field
            label="Модификатор Столпа"
            disabled={!editing}
            value={c.morality.bearing.mod}
            onChange={(mod) =>
              void edit((v) => ({
                ...v,
                morality: { ...v.morality, bearing: { ...v.morality.bearing, mod } },
              }))
            }
          />
        </div>
        {path?.pillar && editing && (
          <button
            onClick={() =>
              void edit((v) => ({
                ...v,
                morality: { ...v.morality, bearing: { ...v.morality.bearing, name: path.pillar } },
              }))
            }
          >
            Столп из карточки: {path.pillar}
          </button>
        )}
        {path && (
          <>
            <button onClick={() => setDetails(!details)}>
              {details ? 'Скрыть карточку' : 'Карточка пути'}
            </button>
            {details && (
              <div className="path-card">
                <p>{path.description}</p>
                <ol reversed>
                  {path.sins.map((s) => (
                    <li key={s.rating} value={s.rating}>
                      {s.sin}
                      {s.reason && <small> — {s.reason}</small>}
                    </li>
                  ))}
                </ol>
                <p className="rule-note">
                  {path.source} · {path.status}
                </p>
              </div>
            )}
          </>
        )}
      </section>
      <section className="paper-resource" aria-label="Сила воли">
        <h3 className="paper-subhead">Сила воли</h3>
        <label>Постоянная</label>
        <Markers
          name="Постоянная Воля"
          value={c.willpower.permanent}
          max={10}
          onMarker={
            editing
              ? (n) =>
                  void edit((v) => ({
                    ...v,
                    willpower: {
                      ...v.willpower,
                      permanent: toggleMarker(v.willpower.permanent, n, 10),
                    },
                  }))
              : undefined
          }
        />
        {editing && (
          <button
            onClick={() =>
              void edit((v) => ({
                ...v,
                willpower: { ...v.willpower, permanent: suggestedWillpower(v) },
              }))
            }
          >
            Подсказка: {willHint}
          </button>
        )}
        <label>Текущая</label>
        <Markers
          name="Текущая Воля"
          kind="will"
          value={c.willpower.current}
          max={10}
          permanent={c.willpower.permanent}
          onMarker={(n) =>
            void edit((v) => ({
              ...v,
              willpower: { ...v.willpower, current: toggleMarker(v.willpower.current, n, 10) },
            }))
          }
        />
        <button
          disabled={c.willpower.current === 0}
          onClick={() =>
            void edit((v) => ({
              ...v,
              willpower: { ...v.willpower, current: Math.max(0, v.willpower.current - 1) },
            }))
          }
        >
          −1 воля
        </button>
        {c.willpower.current > c.willpower.permanent && (
          <p role="status" className="notice">
            Текущая Воля выше постоянной.
          </p>
        )}
      </section>
    </>
  )
}
