import type { DieResult, rollPool } from '../../engine/dice'

function Dice({ dice }: { dice: DieResult[] }) {
  return (
    <div
      className="dice"
      role="group"
      aria-label={
        dice[0]?.type === 'extra'
          ? `Дополнительный бросок ${dice[0].iteration}`
          : 'Брошенные кубики'
      }
    >
      {dice.map((die) => {
        const state = die.cancelled
          ? 'отменённый успех'
          : die.ignoredOne
            ? 'единица без штрафа'
            : die.exploded
              ? 'активная десятка'
              : die.success
                ? 'успех'
                : die.value === 1
                  ? 'единица'
                  : 'неуспех'
        const color = die.cancelled
          ? 'd10-cancelled'
          : die.exploded
            ? 'd10-ten'
            : die.success
              ? 'd10-success'
              : die.value === 1 && !die.ignoredOne
                ? 'd10-one'
                : 'd10-failure'
        return (
          <span className={die.type === 'extra' ? 'extra-die' : undefined} key={die.id}>
            <span className={'d10 ' + color} role="img" aria-label={`${die.value} — ${state}`}>
              <span className="d10-faces" aria-hidden="true" />
              <span className="d10-value" aria-hidden="true">
                {die.value}
              </span>
            </span>
          </span>
        )
      })}
    </div>
  )
}
export function rollSummary(result: ReturnType<typeof rollPool>) {
  return result.botch ? 'Критический провал' : `${result.net} успехов`
}

export function RollResult({
  result,
  specializations = [],
  showSummary = true,
}: {
  result: ReturnType<typeof rollPool>
  specializations?: string[]
  showSummary?: boolean
}) {
  const iterations = [
    ...new Set(result.details.filter((die) => die.type === 'extra').map((die) => die.iteration)),
  ]
  const cancelled = result.details.filter((die) => die.cancelled)
  return (
    <div className="roll-outcome" aria-live="polite">
      <h4>Основной бросок</h4>
      <Dice dice={result.details.filter((die) => die.type === 'main')} />
      <p>
        Отменённые успехи: {cancelled.length ? cancelled.map((die) => die.value).join(', ') : 'нет'}
      </p>
      {!!specializations.length && <p>Применённые специализации: {specializations.join(', ')}</p>}
      {!!iterations.length && <h4>Дополнительные броски специализации</h4>}
      {iterations.map((iteration) => (
        <div key={iteration}>
          <small>Итерация {iteration}</small>
          <Dice dice={result.details.filter((die) => die.iteration === iteration)} />
        </div>
      ))}
      {!!result.automaticSuccesses && <p>Автоматические успехи: {result.automaticSuccesses}</p>}
      {showSummary && <strong>{rollSummary(result)}</strong>}
    </div>
  )
}
