import { useEffect, useRef, useState } from 'react'
import { type Character, type Snapshot } from '../../database/model'
import { abilityCategoryLabels, attributes, abilities, traitLabels } from '../../data/traits'
import {
  abilityCategory,
  traitChoices,
  traitName,
  traitRating,
} from '../../database/specializations'
import { rollPool } from '../../engine/dice'
import {
  calculateCheck,
  expireEffects,
  type AppliedModifier,
  type CheckMode,
  type Effect,
} from '../../engine/effects'
import { reconcileBlood } from '../../engine/combatEffects'
import { situationLabels, verifiedLibraryEffects } from '../../engine/libraryEffects'
import { RollResult, rollSummary } from './RollResult'
import { useCompanion } from '../../stores/companion'
export function CheckDialog({
  c,
  s,
  seed,
  close,
}: {
  c: Character
  s: Snapshot
  seed?: string
  close: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [attr, setAttr] = useState(
    attributes.flatMap((g) => g.entries).some(([k]) => k === seed) ? seed! : 'perception',
  )
  const [skill, setSkill] = useState(
    abilities.flatMap((g) => g.entries).some(([k]) => k === seed) ? seed! : 'alertness',
  )
  const customSeed = seed && !Object.hasOwn(traitLabels, seed) ? traitName(c, seed) : ''
  const [manual, setManual] = useState(customSeed)
  const [useManual, setUseManual] = useState(false)
  const [knowledgePermission, setKnowledgePermission] = useState('')
  const [selected, setSelected] = useState<string[]>([])
  const [used, setUsed] = useState<string[]>([])
  const [usedModifiers, setUsedModifiers] = useState<AppliedModifier[]>([])
  const [bonus, setBonus] = useState(0)
  const [difficulty, setDifficulty] = useState(s.settings.difficulty)
  const [mode, setMode] = useState<CheckMode>('check')
  const [damageType, setDamageType] = useState<Effect['damageType']>('lethal')
  const [tags, setTags] = useState<string[]>([])
  const [checkType, setCheckType] = useState<Effect['checkType']>('any')
  const [result, setResult] = useState<ReturnType<typeof rollPool> | null>(null)
  const [error, setError] = useState('')
  const { update, busy, error: storeError } = useCompanion()
  useEffect(() => {
    dialog.current?.showModal()
  }, [])
  const activeManual = useManual ? manual.trim() : ''
  const formula =
    activeManual ||
    (mode === 'check' ? customSeed : '') ||
    (mode === 'soak'
      ? damageType === 'aggravated'
        ? '0'
        : 'stamina'
      : mode === 'damage'
        ? 'strength'
        : attr + ' + ' + skill)
  const traits = {
    ...Object.fromEntries(Object.keys(traitLabels).map((key) => [key, 0])),
    ...c.traits,
  }
  const allowUntrainedKnowledge = knowledgePermission === formula && mode === 'check'
  let calculationError = ''
  let check: ReturnType<typeof calculateCheck> | undefined
  try {
    check = calculateCheck(
      c,
      formula,
      bonus,
      difficulty,
      traits,
      mode,
      mode === 'check' ? 'any' : damageType,
      tags,
      activeManual ? checkType : 'any',
      allowUntrainedKnowledge,
    )
    calculationError = check.blockReasons.join(' ')
  } catch (e) {
    calculationError = e instanceof Error ? e.message : String(e)
  }
  const pool = check?.pool ?? 0
  const eligible = c.specializations.filter(
    (row) =>
      (check?.participants ?? []).includes(row.traitId) &&
      traitRating(c, row.traitId) >= 4 &&
      row.name.trim(),
  )
  async function roll() {
    if (!check || calculationError || busy) return
    try {
      setError('')
      let savedResult: ReturnType<typeof rollPool> | null = null
      let names: string[] = []
      let modifiers: AppliedModifier[] = []
      if (
        await update((v) => {
          const current = v.characters.find((character) => character.id === c.id)
          if (!current) throw new Error('Персонаж не найден.')
          const calculation = calculateCheck(
            current,
            formula,
            bonus,
            difficulty,
            {
              ...Object.fromEntries(Object.keys(traitLabels).map((key) => [key, 0])),
              ...current.traits,
            },
            mode,
            mode === 'check' ? 'any' : damageType,
            tags,
            activeManual ? checkType : 'any',
            allowUntrainedKnowledge,
          )
          if (calculation.blocked) throw new Error(calculation.blockReasons.join(' '))
          names = current.specializations
            .filter(
              (row) =>
                calculation.participants.includes(row.traitId) &&
                selected.includes(row.id) &&
                traitRating(current, row.traitId) >= 4 &&
                row.name.trim(),
            )
            .map((row) => `${traitName(current, row.traitId)}: ${row.name}`)
          const r = rollPool(calculation.pool, calculation.difficulty, 'cancel', Math.random, {
            specialization: names.length > 0,
            automaticSuccesses: calculation.automaticSuccesses,
          })
          savedResult = r
          modifiers = calculation.applied
          return {
            ...v,
            characters: v.characters.map((character) =>
              character.id === c.id
                ? reconcileBlood({
                    ...character,
                    effects: expireEffects(
                      character.effects,
                      'roll',
                      new Set(calculation.applied.map((effect) => effect.id)),
                    ),
                  })
                : character,
            ),
            history: [
              {
                ...r,
                characterId: c.id,
                character: current.name,
                formula,
                pool: calculation.pool,
                difficulty: calculation.difficulty,
                time: new Date().toISOString(),
                specializations: names,
                mode,
                damageType: mode === 'check' ? undefined : damageType,
                appliedModifiers: calculation.applied,
                storytellerPermission:
                  allowUntrainedKnowledge && calculation.missingKnowledge.length > 0,
              },
              ...v.history,
            ],
          }
        })
      ) {
        setResult(savedResult)
        setUsed(names)
        setUsedModifiers(modifiers)
        setKnowledgePermission('')
      }
    } catch (e) {
      setError(String(e))
    }
  }
  return (
    <dialog ref={dialog} onCancel={close} onClose={close}>
      <div className="dialoghead">
        <h2>Игровая проверка</h2>
        <button onClick={close}>Закрыть</button>
      </div>
      <div className="dialogbody">
        <label className="text-field">
          <span>Режим броска</span>
          <select
            value={mode}
            onChange={(e) => {
              setMode(e.target.value as CheckMode)
              setResult(null)
              setSelected([])
            }}
          >
            <option value="check">Игровая проверка</option>
            <option value="damage">Урон</option>
            <option value="soak">Поглощение</option>
          </select>
        </label>
        {mode !== 'check' && (
          <label className="text-field">
            <span>Тип урона</span>
            <select
              value={damageType}
              onChange={(e) => {
                setDamageType(e.target.value as Effect['damageType'])
                setResult(null)
                setSelected([])
              }}
            >
              <option value="bashing">Ударный</option>
              <option value="lethal">Летальный</option>
              <option value="aggravated">Аггравированный</option>
            </select>
          </label>
        )}
        {mode === 'check' && activeManual && (
          <label className="text-field">
            <span>Тип ручной проверки</span>
            <select
              value={checkType}
              onChange={(e) => {
                setCheckType(e.target.value as Effect['checkType'])
                setResult(null)
              }}
            >
              <option value="any">Автоматически</option>
              <option value="physical">Физическая</option>
              <option value="other">Прочая</option>
            </select>
          </label>
        )}
        {[
          ...new Set(
            [...c.effects, ...verifiedLibraryEffects(c)]
              .filter((effect) => effect.active && !effect.template && effect.conditionTag)
              .map((effect) => effect.conditionTag),
          ),
        ].map((tag) => (
          <label className="specialization-choice" key={tag}>
            <input
              type="checkbox"
              checked={tags.includes(tag)}
              onChange={(event) => {
                const checked = event.target.checked
                setTags((previous) =>
                  checked ? [...previous, tag] : previous.filter((item) => item !== tag),
                )
                setResult(null)
              }}
            />
            {situationLabels[tag] ?? tag}
          </label>
        ))}
        <div className="flow check-fields">
          <label className="text-field">
            <span>Атрибут</span>
            <select
              value={attr}
              onChange={(e) => {
                setAttr(e.target.value)
                setKnowledgePermission('')
                setResult(null)
                setSelected([])
              }}
            >
              {attributes
                .flatMap((g) => g.entries)
                .map(([k, l]) => (
                  <option key={k} value={k}>
                    {l} · {c.traits[k] ?? 0}
                  </option>
                ))}
            </select>
          </label>
          <label className="text-field">
            <span>Способность</span>
            <select
              value={skill}
              onChange={(e) => {
                setSkill(e.target.value)
                setKnowledgePermission('')
                setResult(null)
                setSelected([])
              }}
            >
              {abilities
                .flatMap((g) => g.entries)
                .map(([k, l]) => (
                  <option key={k} value={k}>
                    {l} · {c.traits[k] ?? 0}
                  </option>
                ))}
              {traitChoices(c)
                .filter((trait) => trait.id.startsWith('owned_'))
                .map((trait) => (
                  <option key={trait.id} value={trait.id}>
                    {trait.name} · {trait.rating}
                  </option>
                ))}
            </select>
          </label>
          <label className="text-field">
            <span>Модификатор кубов</span>
            <input
              type="number"
              value={bonus}
              onChange={(e) => {
                setBonus(Number(e.target.value))
                setResult(null)
              }}
            />
          </label>
          <label className="text-field">
            <span>Сложность</span>
            <input
              type="number"
              min="2"
              max="10"
              value={difficulty}
              onChange={(e) => {
                setDifficulty(Number(e.target.value))
                setResult(null)
              }}
            />
          </label>
        </div>
        <label className="specialization-choice">
          <input
            type="checkbox"
            checked={useManual}
            onChange={(e) => {
              setUseManual(e.target.checked)
              setKnowledgePermission('')
              setResult(null)
              setSelected([])
            }}
          />
          Использовать ручную формулу
        </label>
        {useManual && (
          <label className="text-field">
            <span>Ручная формула или пул</span>
            <input
              value={manual}
              onChange={(e) => {
                setManual(e.target.value)
                setKnowledgePermission('')
                setResult(null)
                setSelected([])
              }}
              placeholder="strength + brawl"
            />
          </label>
        )}
        {eligible.map((row) => (
          <label className="specialization-choice" key={row.id}>
            <input
              type="checkbox"
              checked={selected.includes(row.id)}
              onChange={(e) => {
                setSelected((previous) =>
                  e.target.checked
                    ? [...previous, row.id]
                    : previous.filter((item) => item !== row.id),
                )
                setResult(null)
              }}
            />
            {traitName(c, row.traitId)} · Специализация: {row.name}
          </label>
        ))}
        {!!check?.missingKnowledge.length && (
          <label className="specialization-choice">
            <input
              type="checkbox"
              checked={allowUntrainedKnowledge}
              onChange={(e) => {
                setKnowledgePermission(e.target.checked ? formula : '')
                setResult(null)
              }}
            />
            Рассказчик разрешает бросок без познания
          </label>
        )}
        <div className="roll-action">
          {calculationError && <p role="alert">{calculationError}</p>}
          <div className="roll-action-row">
            <button
              disabled={busy || (!pool && !check?.automaticSuccesses) || !!calculationError}
              className="primary"
              onClick={() => void roll()}
            >
              Бросить {pool}d10
            </button>
            <strong className="roll-summary" role="status">
              {result && rollSummary(result)}
            </strong>
          </div>
          {(error || storeError) && <p role="alert">{error || storeError}</p>}
          {result && <RollResult result={result} specializations={used} showSummary={false} />}
        </div>
        <div className="calc">
          {check?.participants.map((key) => {
            const category = abilityCategory(c, key)
            const attribute = attributes.some((group) => group.entries.some(([id]) => id === key))
            return (
              <p className="rule-note" key={key}>
                {traitName(c, key)} · {check.effective[key]} ·{' '}
                {attribute
                  ? 'Атрибут'
                  : category
                    ? abilityCategoryLabels[category]
                    : 'Категория не указана'}
              </p>
            )
          })}
          <div className="modifier-breakdown">
            <h3>Применённые модификаторы</h3>
            {(result ? usedModifiers : check?.applied)?.length ? (
              (result ? usedModifiers : (check?.applied ?? [])).map((effect) => (
                <p key={effect.id}>
                  {effect.source} ·{' '}
                  {(
                    {
                      discipline: 'Дисциплина',
                      ritual: 'Ритуал',
                      merit: 'Достоинство',
                      flaw: 'Недостаток',
                      background: 'Дополнение',
                      equipment: 'Экипировка',
                      state: 'Состояние',
                      blood: 'Кровь',
                      author: 'Авторский эффект',
                    } as Record<string, string>
                  )[effect.sourceType] ?? effect.sourceType}{' '}
                  ·{' '}
                  {effect.kind === 'trait'
                    ? traitName(c, effect.trait)
                    : (
                        {
                          pool: 'Кубики',
                          difficulty: 'Сложность',
                          automatic: 'Автоматические успехи',
                          block: 'Ограничение',
                        } as const
                      )[effect.kind]}{' '}
                  · {effect.value > 0 ? '+' : ''}
                  {effect.value}
                </p>
              ))
            ) : (
              <p>Дополнительных эффектов нет.</p>
            )}
          </div>
          <div className="calc-total">
            <div>
              <small>Итоговый пул</small>
              <strong>{pool}d10</strong>
              {check && <small>Базовый пул · {check.basePool}d10</small>}
            </div>
            <div>
              <small>Итоговая сложность</small>
              <strong>{check?.difficulty ?? difficulty}</strong>
              <small>Базовая сложность · {difficulty}</small>
              {check?.untrained && <small>Отсутствие навыка · +1 к сложности</small>}
            </div>
          </div>
        </div>
      </div>
    </dialog>
  )
}
