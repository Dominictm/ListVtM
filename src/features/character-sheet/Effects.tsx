import { useState } from 'react'
import { newId, type Character } from '../../database/model'
import { effectSchema, type Effect } from '../../engine/effects'
import { finishPeriod, reconcileBlood, extraActions } from '../../engine/combatEffects'
import { ApplyEffectDialog } from './ApplyEffectDialog'
import { verifiedPower } from '../../engine/libraryEffects'
import { traitLabels } from '../../data/traits'
import { traitName } from '../../database/specializations'
import type { Edit } from './Resources'

const kinds = {
  trait: 'Временная характеристика',
  pool: 'Пул',
  difficulty: 'Сложность',
  automatic: 'Автоматические успехи',
  block: 'Запрет проверки',
  damage: 'Урон (уровни)',
  healing: 'Лечение (уровни)',
  periodicDamage: 'Периодический урон',
  periodicHealing: 'Периодическое лечение',
  soak: 'Пул поглощения',
  damagePool: 'Пул урона',
  resistance: 'Сопротивление урону',
  immunity: 'Иммунитет к урону',
  extraActions: 'Дополнительные действия',
  blood: 'Изменение крови',
  willpower: 'Изменение Воли',
  maxBlood: 'Максимум крови',
  bloodPerTurn: 'Лимит крови за ход',
}
const damageTypes = {
  any: 'Любой',
  bashing: 'Ударный',
  lethal: 'Летальный',
  aggravated: 'Аггравированный',
}
const sources = {
  discipline: 'Дисциплина',
  ritual: 'Ритуал',
  merit: 'Достоинство',
  flaw: 'Недостаток',
  background: 'Дополнение',
  equipment: 'Экипировка',
  state: 'Состояние',
  blood: 'Кровь',
  author: 'Авторский',
}
const durations = {
  roll: 'Бросок',
  turn: 'Ход',
  scene: 'Сцена',
  night: 'Ночь',
  session: 'Сессия',
  manual: 'До отключения',
  permanent: 'Постоянно',
}
const checks = { any: 'Любая', physical: 'Физическая', other: 'Прочая' }
const states = { any: 'Любое', injured: 'Ранен', uninjured: 'Без ранений' }
const fresh = (): Effect => ({
  id: newId(),
  source: '',
  sourceType: 'author',
  active: true,
  duration: 'manual',
  remaining: 1,
  group: '',
  conditionTrait: '',
  checkType: 'any',
  ownedId: '',
  minimumLevel: 0,
  conditionState: 'any',
  kind: 'pool',
  trait: '',
  value: 1,
  damageType: 'any',
  template: false,
  conditionTag: '',
})

export function Effects({ c, edit, editing }: { c: Character; edit: Edit; editing: boolean }) {
  const [draft, setDraft] = useState<Effect>(fresh)
  const [error, setError] = useState('')
  const [applying, setApplying] = useState<Effect | null>(null)
  const traits = {
    ...traitLabels,
    ...Object.fromEntries(
      Object.keys(c.traits)
        .filter((key) => !Object.hasOwn(traitLabels, key))
        .map((key) => [key, traitName(c, key)]),
    ),
  }
  const change = <K extends keyof Effect>(key: K, value: Effect[K]) =>
    setDraft((v) => ({ ...v, [key]: value }))
  const options = (values: Record<string, string>) =>
    Object.entries(values).map(([key, label]) => (
      <option key={key} value={key}>
        {label}
      </option>
    ))
  return (
    <section className="subblock">
      <h3 className="paper-subhead">Активные эффекты</h3>
      {extraActions(c) > 0 && <p>Дополнительные действия за ход: {extraActions(c)}</p>}
      {c.effects.map((effect) => {
        const locked =
          effect.id.startsWith('library:') &&
          c.owned.some((entry) => entry.id === effect.ownedId && verifiedPower(entry))
        return (
          <div key={effect.id} className="notice">
            <label className="specialization-choice">
              <input
                type="checkbox"
                checked={effect.active}
                disabled={locked}
                onChange={(e) => {
                  const active = e.target.checked
                  void edit((v) =>
                    reconcileBlood({
                      ...v,
                      effects: v.effects.map((item) =>
                        item.id === effect.id ? { ...item, active } : item,
                      ),
                    }),
                  )
                }}
              />
              {effect.source} · {kinds[effect.kind]} {effect.value}
            </label>
            <small>
              {sources[effect.sourceType]} · {durations[effect.duration]} · {effect.remaining}
              {effect.template && ' · шаблон'}
            </small>
            <button disabled={!effect.active || locked} onClick={() => setApplying(effect)}>
              Применить {effect.source}
            </button>
            {editing && !locked && (
              <button
                onClick={() => {
                  setDraft(effect)
                  setError('')
                }}
              >
                Править эффект
              </button>
            )}
          </div>
        )
      })}
      {!c.effects.length && <p>Эффектов нет.</p>}
      <div className="resource-controls">
        {(['scene', 'night', 'session'] as const).map((duration) => (
          <button key={duration} onClick={() => void edit((v) => finishPeriod(v, duration))}>
            Завершить {duration === 'scene' ? 'сцену' : duration === 'night' ? 'ночь' : 'сессию'}
          </button>
        ))}
      </div>
      {editing && (
        <details open>
          <summary>Редактор эффекта</summary>
          <div className="flow">
            <label>
              Название источника
              <input value={draft.source} onChange={(e) => change('source', e.target.value)} />
            </label>
            <label>
              Тип источника
              <select
                value={draft.sourceType}
                onChange={(e) => change('sourceType', e.target.value as Effect['sourceType'])}
              >
                {options(sources)}
              </select>
            </label>
            <label>
              Операция
              <select
                value={draft.kind}
                onChange={(e) => change('kind', e.target.value as Effect['kind'])}
              >
                {options(kinds)}
              </select>
            </label>
            <label>
              Значение
              <input
                type="number"
                value={draft.value}
                onChange={(e) => change('value', Number(e.target.value))}
              />
            </label>
            {[
              'damage',
              'healing',
              'periodicDamage',
              'periodicHealing',
              'soak',
              'damagePool',
              'resistance',
              'immunity',
            ].includes(draft.kind) && (
              <label>
                Тип урона
                <select
                  value={draft.damageType}
                  onChange={(e) => change('damageType', e.target.value as Effect['damageType'])}
                >
                  {options(damageTypes)}
                </select>
              </label>
            )}
            <label className="specialization-choice">
              <input
                type="checkbox"
                checked={draft.template}
                onChange={(e) => change('template', e.target.checked)}
              />
              Только шаблон для применения
            </label>
            {draft.kind === 'trait' && (
              <label>
                Целевая характеристика
                <select value={draft.trait} onChange={(e) => change('trait', e.target.value)}>
                  <option value="">Выберите</option>
                  {options(traits)}
                </select>
              </label>
            )}
            <label>
              Участвующая характеристика
              <select
                value={draft.conditionTrait}
                onChange={(e) => change('conditionTrait', e.target.value)}
              >
                <option value="">Любая</option>
                {options(traits)}
              </select>
            </label>
            <label>
              Тип проверки
              <select
                value={draft.checkType}
                onChange={(e) => change('checkType', e.target.value as Effect['checkType'])}
              >
                {options(checks)}
              </select>
            </label>
            <label>
              Условие ситуации
              <input
                value={draft.conditionTag}
                onChange={(e) => change('conditionTag', e.target.value)}
              />
            </label>
            <label>
              Состояние
              <select
                value={draft.conditionState}
                onChange={(e) =>
                  change('conditionState', e.target.value as Effect['conditionState'])
                }
              >
                {options(states)}
              </select>
            </label>
            <label>
              Требуемая запись персонажа
              <select value={draft.ownedId} onChange={(e) => change('ownedId', e.target.value)}>
                <option value="">Нет</option>
                {c.owned.map((item) => (
                  <option value={item.id} key={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
            {!!draft.ownedId && (
              <label>
                Минимальный уровень
                <input
                  type="number"
                  min="0"
                  max="10"
                  value={draft.minimumLevel}
                  onChange={(e) => change('minimumLevel', Number(e.target.value))}
                />
              </label>
            )}
            <label>
              Группа несовместимости
              <input value={draft.group} onChange={(e) => change('group', e.target.value)} />
            </label>
            <label>
              Длительность
              <select
                value={draft.duration}
                onChange={(e) => change('duration', e.target.value as Effect['duration'])}
              >
                {options(durations)}
              </select>
            </label>
            <label>
              Количество периодов
              <input
                type="number"
                min="1"
                max="1000"
                value={draft.remaining}
                onChange={(e) => change('remaining', Number(e.target.value))}
              />
            </label>
            {error && <p role="alert">{error}</p>}
            <button
              onClick={async () => {
                try {
                  if (!draft.source.trim() || (draft.kind === 'trait' && !draft.trait))
                    throw new Error('Заполните источник и целевую характеристику.')
                  if (
                    ['damage', 'periodicDamage'].includes(draft.kind) &&
                    draft.damageType === 'any'
                  )
                    throw new Error('Выберите тип урона.')
                  const effect = effectSchema.parse({
                    ...draft,
                    source: draft.source.trim(),
                    template:
                      draft.template || ['periodicDamage', 'periodicHealing'].includes(draft.kind),
                  })
                  if (
                    await edit((v) =>
                      reconcileBlood({
                        ...v,
                        effects: [...v.effects.filter((item) => item.id !== effect.id), effect],
                      }),
                    )
                  ) {
                    setDraft(fresh())
                    setError('')
                  }
                } catch (e) {
                  setError(String(e))
                }
              }}
            >
              Сохранить эффект
            </button>
          </div>
        </details>
      )}
      {applying && (
        <ApplyEffectDialog source={c} effect={applying} close={() => setApplying(null)} />
      )}
    </section>
  )
}
