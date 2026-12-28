import { fingering, type Fingering, type FluteSystem } from '../music/recorder.ts'
import { toneOf, type PlateProps } from './plate.ts'

/** Altura de cada furo na flauta em pé, de cima para baixo. */
const HOLES = [62, 82, 102, 128, 148, 168, 190]

/** A flauta em pé, com o bico em cima. Cheio é fechado; o polegar fica atrás e por isso aparece ao lado. */
export function Pipe({ shape, long = 1 }: { shape: Fingering; /** Estica o corpo sem deformar os furos. */ long?: number }) {
  const y = (cy: number) => Math.round(cy * long * 10) / 10
  return (
    <svg className="pipe" viewBox={`2 0 44 ${220 * long}`} aria-hidden="true">
      <g transform={`scale(1 ${long})`}>
      <path className="wood" d="M17 2h14q3 0 3 4l1 20H13l1-20q0-4 3-4z" />
      <path className="wood" d="M13 28h22v176q4 4 5 12H8q1-8 5-12z" />
      <path className="window" d="M20 32h8v8h-8z" />
      <path className="joint" d="M12 46h24M12 180h24" />
      </g>
      <g className={`thumb-hole v${shape[0]! * 2}`}>
        <circle cx="5" cy={y(62)} r="4.4" />
        {shape[0] === 0.5 && <path d={`M.6 ${y(62)}a4.4 4.4 0 0 0 8.8 0z`} />}
      </g>
      {HOLES.map((cy, i) => {
        const v = shape[i + 1]!
        // Os dois últimos são furos duplos: meio fechado é tapar só o maior.
        return i < 5 ? <circle key={cy} className={`v${v * 2}`} cx="24" cy={y(cy)} r="6" />
          : <g key={cy}><circle className={v ? 'v2' : 'v0'} cx="20" cy={y(cy)} r="5" /><circle className={v === 1 ? 'v2' : 'v0'} cx="30.5" cy={y(cy)} r="3.6" /></g>
      })}
    </svg>
  )
}

export function FlutePlate({ notes, at, lit, path, names, onPick, tab, system }: PlateProps & { system: FluteSystem }) {
  return (
    <div className="flute-plate" role="group" aria-label="Digitação de cada nota">
      {notes.map((n, i) => {
        const name = names?.get(n.play.midi % 12) ?? n.spelled
        return (
          <button key={n.play.midi} id={`nota-${i}`} tabIndex={i === tab ? 0 : -1} aria-pressed={i === at} aria-label={name.name}
            className={`specimen ${n.spelled.sign ? 'altered' : ''} ${toneOf(i, { lit, path })}`} onClick={() => onPick(i)}>
            <Pipe shape={fingering(system, n.play.midi)!} />
            <strong>{name.name}</strong>
          </button>
        )
      })}
    </div>
  )
}
