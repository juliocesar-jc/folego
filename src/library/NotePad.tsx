import { useState } from 'react'
import { KeyboardView } from '../components/KeyboardView.tsx'
import { bendsOf, buildHarp, midiOn, tab, type Direction, type Spot } from '../music/harmonica.ts'
import { FLUTE_HIGH, FLUTE_LOW } from '../music/recorder.ts'
import { playOf, type Instrument } from '../music/instrument.ts'

const MODEL = buildHarp('C')
const HOLES = Array.from({ length: 10 }, (_, i) => i + 1)

interface Props {
  inst: Instrument
  onPick: (note: { midi: number; tab?: string }) => void
}

/** Teclado de notas do editor, com a cara do instrumento em uso. */
export function NotePad({ inst, onPick }: Props) {
  const [bend, setBend] = useState(0)
  if (inst.id === 'escaleta') return <div className="keys-pad"><KeyboardView keys={inst.keys} lit={[]} label="Teclado para escolher a nota." onPick={(midi) => onPick({ midi })} /></div>
  if (inst.id === 'flauta') {
    const notes = Array.from({ length: FLUTE_HIGH - FLUTE_LOW + 1 }, (_, i) => playOf(inst, FLUTE_LOW + i)).filter((p) => p !== null)
    return (
      <div className="flute-pad" role="group" aria-label="Notas da flauta, da mais grave à mais aguda">
        {(['Graves', 'Agudas', 'Topo'] as const).map((name, i) => (
          <div key={name}>
            <span>{name}</span>
            <div>{notes.slice(i * 12, i * 12 + 12).map((p) => <button key={p.midi} onClick={() => onPick({ midi: p.midi })}>{p.label}</button>)}</div>
          </div>
        ))}
      </div>
    )
  }
  const row = (dir: Direction) => (
    <div className={`grid-row ${dir}`}>
      <span>{dir === 'blow' ? 'Soprar' : 'Aspirar'}</span>
      {HOLES.map((hole) => {
        const spot: Spot = bend ? { hole, dir, bend } : { hole, dir }
        return (
          <button key={hole} disabled={bend > bendsOf(hole, dir)} aria-label={`${dir === 'blow' ? 'Soprar' : 'Aspirar'} no furo ${hole}${bend ? ` com bend de ${bend}` : ''}`} onClick={() => {
            // A gaita do editor é sempre a em Dó: a tablatura vale para todas.
            onPick({ midi: midiOn(MODEL, spot), tab: tab(spot) })
            setBend(0)
          }}>{tab(spot).replace('-', '−')}</button>
        )
      })}
    </div>
  )
  return (
    <div className="harp-pad">
      <div className="grid ten" role="group" aria-label="Furos da gaita">{row('blow')}{row('draw')}</div>
      <div className="chips wrap" role="group" aria-label="Bend da próxima nota">
        {['Sem bend', 'Meio tom', 'Um tom', 'Um tom e meio'].map((name, i) => <button key={name} className="chip-button" aria-pressed={bend === i} onClick={() => setBend(i)}>{name}</button>)}
      </div>
    </div>
  )
}
