import { useEffect, useRef, useState } from 'react'
import type { Character } from '../../database/model'
import type { Effect } from '../../engine/effects'
import { applyEffect, combatModifiers, extraActions } from '../../engine/combatEffects'
import { useCompanion } from '../../stores/companion'

export function ApplyEffectDialog({
  source,
  effect,
  close,
}: {
  source: Character
  effect: Effect
  close: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const [targetId, setTargetId] = useState(source.id)
  const { snapshot, update, busy, error } = useCompanion()
  const target = snapshot?.characters.find((character) => character.id === targetId)
  const [done, setDone] = useState(false)
  const [confirmedContext, setConfirmedContext] = useState(false)
  const requiresContext =
    ['damage', 'healing', 'blood', 'willpower'].includes(effect.kind) &&
    !!(effect.conditionTrait || effect.conditionTag || effect.checkType !== 'any')
  useEffect(() => {
    ref.current?.showModal()
  }, [])
  const damageType = effect.damageType === 'any' ? 'lethal' : effect.damageType
  const modifiers = target && combatModifiers(target, damageType)
  async function apply() {
    if (done || busy) return
    const saved = await update((snapshot) => {
      const actualSource = snapshot.characters.find((character) => character.id === source.id)
      const actualTarget = snapshot.characters.find((character) => character.id === targetId)
      if (!actualSource || !actualTarget) throw new Error('Источник или цель отсутствуют.')
      const next = applyEffect(actualSource, actualTarget, effect.id, confirmedContext)
      return {
        ...snapshot,
        characters: snapshot.characters.map((character) =>
          character.id === targetId ? next : character,
        ),
      }
    })
    if (saved) setDone(true)
  }
  return (
    <dialog ref={ref} onCancel={close} onClose={close} aria-label="Применить эффект">
      <div className="dialoghead">
        <h2>Применить эффект</h2>
        <button onClick={close}>Закрыть эффект</button>
      </div>
      <div className="dialogbody flow">
        <p>
          {source.name} · {effect.source} · {effect.value > 0 ? '+' : ''}
          {effect.value}
        </p>
        <label className="text-field">
          <span>Цель эффекта</span>
          <select
            value={targetId}
            disabled={done || busy}
            onChange={(e) => setTargetId(e.target.value)}
          >
            {snapshot?.characters.map((character) => (
              <option key={character.id} value={character.id}>
                {character.name}
              </option>
            ))}
          </select>
        </label>
        {target && modifiers && (
          <div className="notice">
            <p>
              Кровь: {target.blood.current} · Воля: {target.willpower.current}
            </p>
            <p>
              Повреждения: {target.damages.filter(Boolean).length}/7 ·{' '}
              {target.healthStatus === 'dead'
                ? 'Окончательная смерть'
                : target.healthStatus === 'torpor'
                  ? 'Торпор'
                  : 'Активен'}
            </p>
            <p>
              Модификатор поглощения: {modifiers.soak} · модификатор пула урона:{' '}
              {modifiers.damagePool}
            </p>
            <p>
              Сопротивление: {modifiers.resistance} · иммунитет: {modifiers.immune ? 'да' : 'нет'} ·
              дополнительные действия: {extraActions(target)}
            </p>
          </div>
        )}
        {requiresContext && (
          <label className="specialization-choice">
            <input
              type="checkbox"
              checked={confirmedContext}
              disabled={done}
              onChange={(e) => setConfirmedContext(e.target.checked)}
            />
            Условия выполнены: {effect.conditionTrait} {effect.conditionTag}{' '}
            {effect.checkType !== 'any' &&
              (effect.checkType === 'physical' ? 'физическая проверка' : 'прочая проверка')}
          </label>
        )}
        {error && <p role="alert">{error}</p>}
        {done ? (
          <p role="status">Эффект применён.</p>
        ) : (
          <button
            className="primary"
            disabled={!target || busy || (requiresContext && !confirmedContext)}
            onClick={() => void apply()}
          >
            Подтвердить применение
          </button>
        )}
      </div>
    </dialog>
  )
}
