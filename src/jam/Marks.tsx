import type { CSSProperties } from 'react'
import { InstrumentView } from '../components/InstrumentView.tsx'
import { KEYS_LOW, type Instrument, type Play } from '../music/instrument.ts'
import { fingering, type FluteSystem } from '../music/recorder.ts'
import type { Role } from './field.ts'

interface Props {
  inst: Instrument
  /** Notas que podem aparecer. O lugar de cada uma não muda com o acorde. */
  plays: Play[]
  role: (midi: number) => Role
  lit: Play[]
  /** A casa: onde a frase descansa. */
  home: number
  say: string
}

const STEP = 84
const holeX = (hole: number) => 122 + (hole - 1) * STEP
const TOP = 62
const BODY = 200

const stateOf = (role: Role, on: boolean) => `${role ?? 'out'} ${on ? 'on' : ''}`

/** Sopro em cima, aspiração embaixo, bends em degraus: a mão encontra a nota pelo lugar. */
function HarpMarks({ inst, plays, role, lit, home, say }: Props & { inst: { id: 'gaita' } }) {
  const down = Math.max(0, ...plays.map((p) => (p.tone === 'draw' ? p.spot!.bend ?? 0 : 0))) * 46
  const height = TOP + BODY + 66 + down
  return (
    <div className="marks harp-marks" style={{ aspectRatio: `1000 / ${height}`, '--wide': 1000 / height, '--shift': `${(TOP / height) * 100}%` } as CSSProperties}>
      <div className="marks-body"><InstrumentView inst={inst} lit={lit} say={say} /></div>
      <svg viewBox={`0 ${-TOP} 1000 ${height}`} aria-hidden="true">
        {plays.map((p) => {
          const { hole, bend = 0 } = p.spot!
          const on = lit.some((l) => l.label === p.label)
          const r = role(p.midi)
          if (!r && !on) return null
          const [w, h] = bend ? [58, 40] : [74, 56]
          const y = p.tone === 'blow' ? -h - 2 : bend ? BODY + 64 + (bend - 1) * 46 : BODY + 4
          return (
            <g key={p.label} className={`tile ${p.tone} ${stateOf(r, on)} ${p.midi % 12 === home % 12 ? 'root' : ''}`} transform={`translate(${holeX(hole)} ${y})`}>
              <rect x={-w / 2} width={w} height={h} rx={bend ? 10 : 13} />
              <text y={bend ? 28 : 40} fontSize={bend ? 25 : 37}>{p.label}</text>
            </g>
          )
        })}
      </svg>
    </div>
  )
}

const isBlack = (midi: number) => [1, 3, 6, 8, 10].includes(midi % 12)

function KeyMarks({ inst, plays, role, lit, home, say }: Props & { inst: { id: 'escaleta'; keys: number } }) {
  const whites = Array.from({ length: inst.keys }, (_, i) => KEYS_LOW + i).filter((m) => !isBlack(m))
  const w = 960 / whites.length
  const x = (midi: number) => 20 + whites.findIndex((m) => m >= midi) * w + (isBlack(midi) ? -1 : w / 2 - 1.5)
  return (
    <div className="marks key-marks">
      <InstrumentView inst={inst} lit={lit} say={say} />
      <svg viewBox="0 0 1000 256" aria-hidden="true">
        {plays.map((p) => {
          const r = role(p.midi)
          const on = lit.some((l) => l.midi === p.midi)
          if (!r && !on) return null
          const black = isBlack(p.midi)
          const cls = `tile note ${stateOf(r, on)} ${p.midi % 12 === home % 12 ? 'root' : ''}`
          if (r === 'scale' && !on) return <circle key={p.midi} className={cls} cx={x(p.midi)} cy={black ? 136 : 206} r={black ? 7 : 9} />
          return (
            <g key={p.midi} className={cls} transform={`translate(${x(p.midi)} ${black ? 98 : 172})`}>
              <rect x={-w * (black ? 0.24 : 0.43)} width={w * (black ? 0.48 : 0.86)} height={black ? 58 : 58} rx={black ? 6 : 9} />
              {!black && <text y="38" fontSize="23">{p.label}</text>}
            </g>
          )
        })}
      </svg>
    </div>
  )
}

const HOLES = [74, 100, 126, 158, 184, 212, 238]

/** Uma flauta em pé por nota: a fileira parece uma flauta de Pã, e cada uma já mostra os dedos. */
function Reed({ system, play, state, home }: { system: FluteSystem; play: Play; state: string; home: boolean }) {
  const f = fingering(system, play.midi)!
  return (
    <span className={`reed ${state} ${home ? 'root' : ''}`}>
      <strong>{play.label}</strong>
      <svg viewBox="0 0 44 262" preserveAspectRatio="xMidYMin meet">
        <path className="reed-body" d="M14 4q8-5 16 0l3 34q3 6 3 14v196q0 9-14 9t-14-9V52q0-8 3-14z" />
        <path className="reed-mouth" d="M16 26h12v9H16z" />
        {HOLES.map((y, i) => {
          const v = f[i + 1]!
          return <g key={y}><circle className="reed-hole" cx="22" cy={y} r="9" />{v === 1 && <circle className="reed-finger" cx="22" cy={y} r="9" />}{v === 0.5 && <path className="reed-finger" d={`M13 ${y}a9 9 0 0 0 18 0z`} />}</g>
        })}
        <circle className="reed-hole" cx="22" cy="50" r="6" />
        {f[0]! === 1 && <circle className="reed-finger" cx="22" cy="50" r="6" />}
        {f[0]! === 0.5 && <path className="reed-finger" d="M16 50a6 6 0 0 0 12 0z" />}
      </svg>
    </span>
  )
}

/** O instrumento com as notas que combinam agora. */
export function Marks(props: Props) {
  const { inst, plays, role, lit, home, say } = props
  if (inst.id === 'gaita') return <HarpMarks {...props} inst={inst} />
  if (inst.id === 'escaleta') return <KeyMarks {...props} inst={inst} />
  return (
    <div className="marks reeds" role="img" aria-label={`Flauta doce. ${say}`}>
      {plays.map((p) => <Reed key={p.midi} system={inst.system} play={p} home={p.midi % 12 === home % 12} state={stateOf(role(p.midi), lit.some((l) => l.midi === p.midi))} />)}
    </div>
  )
}
