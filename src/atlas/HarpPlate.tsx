import type { AtlasNote } from './notes.ts'
import { toneOf, type PlateProps } from './plate.ts'

const HOLES = Array.from({ length: 10 }, (_, i) => i + 1)

/** Distância até o pente: a nota natural encosta nele, e cada técnica fica um passo mais longe. Bend e overblow nunca dividem o mesmo lado de um furo. */
const depth = ({ play: { spot } }: AtlasNote) => (spot!.over ? 1 : spot!.bend ?? 0)

/** Os dez furos em corte: o que sai soprando sobe do pente, o que sai aspirando desce. */
export function HarpPlate({ notes, at, lit, path, names, onPick, tab }: PlateProps) {
  return (
    <div className="harp-plate" role="group" aria-label="Notas por furo">
      <span className="way blow">soprar</span>
      <span className="way draw">aspirar</span>
      {HOLES.map((h) => <b key={h} className="hole-tag" style={{ gridColumn: h + 1 }}>{h}</b>)}
      {notes.map((n, i) => {
        const spot = n.play.spot!
        const step = depth(n)
        const row = spot.dir === 'blow' ? 3 - step : 5 + step
        const name = names?.get(n.play.midi % 12) ?? n.spelled
        return (
          <button
            key={n.play.label} id={`nota-${i}`} style={{ gridColumn: spot.hole + 1, gridRow: row }} tabIndex={i === tab ? 0 : -1} aria-pressed={i === at}
            className={`cell-note ${spot.dir} ${step ? 'far' : ''} ${toneOf(i, { lit, path })}`} onClick={() => onPick(i)}
            aria-label={`${name.name} ${n.play.label}`}
          >
            <strong>{name.name}</strong>{' '}<small>{n.play.label}</small>
          </button>
        )
      })}
    </div>
  )
}
