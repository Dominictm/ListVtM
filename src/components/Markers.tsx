import { toggleMarker } from '../engine/resources'

type Props = {
  name: string
  value: number
  max: number
  kind?: 'dot' | 'blood' | 'will'
  onChange?: (n: number) => void
  onMarker?: (n: number) => void
  permanent?: number
}
export function Markers({ name, value, max, kind = 'dot', onChange, onMarker, permanent }: Props) {
  const squared = kind !== 'dot'
  return (
    <div
      className={'marker-set ' + (squared ? 'square-markers' : 'round-markers')}
      role="group"
      aria-label={name}
    >
      {Array.from({ length: max }, (_, i) => {
        const n = i + 1
        const filled = n <= value
        const over = permanent !== undefined && filled && n > permanent
        return (
          <button
            key={n}
            type="button"
            className={'marker-button' + (over ? ' over' : '')}
            disabled={!onChange && !onMarker}
            aria-label={name + ' ' + n}
            aria-pressed={filled}
            onClick={() =>
              onMarker ? onMarker(n) : onChange?.(toggleMarker(Math.min(value, max), n, max))
            }
          >
            <span
              aria-hidden="true"
              className={(squared ? 'slot ' + kind : 'dot') + (filled ? ' on' : '')}
            />
          </button>
        )
      })}
      <span className="number marker-count">
        {value}/{max}
      </span>
    </div>
  )
}
