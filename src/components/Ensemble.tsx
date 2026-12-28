import { useEffect, useRef, useState } from 'react'
import type { Mix } from '../audio/guide.ts'
import { partnersOf } from '../music/duet.ts'
import { INSTRUMENTS, type InstrumentId } from '../music/instrument.ts'
import { Icon } from './Icon.tsx'
import { Photo } from './Photo.tsx'
import { Prop } from './Prop.tsx'
import './ensemble.css'

/** Quem toca junto com a melodia. */
export interface Company {
  band: boolean
  second: boolean
  third: boolean
}
export const ALONE: Company = { band: false, second: false, third: false }

interface Props {
  inst: InstrumentId
  value: Company
  mix: Mix
  /** Sem harmonia não há banda nem notas longas. */
  chords: boolean
  round: boolean
  onChange: (c: Company) => void
  onMix: (m: Mix) => void
}

/** Painel que sobe dos controles: acende quem acompanha e acerta o volume de cada lado. */
export function Ensemble({ inst, value, mix, chords, round, onChange, onMix }: Props) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const opener = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!open) return
    const away = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false)
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setOpen(false)
      opener.current?.focus()
    }
    addEventListener('pointerdown', away)
    addEventListener('keydown', key)
    return () => {
      removeEventListener('pointerdown', away)
      removeEventListener('keydown', key)
    }
  }, [open])
  const [second, third] = partnersOf(inst)
  const seats: { key: keyof Company; name: string; role: string; art: React.ReactNode; off?: boolean }[] = [
    { key: 'band', name: 'Banda', role: chords ? 'Violão, baixo e percussão' : 'Esta música não tem acordes', art: <Prop of="banda" size="mini" />, off: !chords },
    { key: 'second', name: INSTRUMENTS[second].name, role: round ? 'Entra depois, em cânone' : 'Segunda voz', art: <Photo of={second} /> },
    { key: 'third', name: INSTRUMENTS[third].name, role: chords ? 'Notas longas' : 'Esta música não tem acordes', art: <Photo of={third} />, off: !chords },
  ]
  const count = seats.filter((s) => value[s.key]).length
  return (
    <div className="ensemble" ref={box}>
      <button ref={opener} className="chip-button" aria-expanded={open} aria-pressed={count > 0} onClick={() => setOpen(!open)}><Icon name="jam" /><span>Quem toca junto</span>{count > 0 && <b className="ensemble-count" aria-hidden="true">{count}</b>}</button>
      {open && (
        <div className="ensemble-panel" role="group" aria-label="Quem toca junto">
          <div className="seats">
            {seats.map((s) => (
              <button key={s.key} className="seat" aria-pressed={value[s.key]} disabled={s.off} onClick={() => onChange({ ...value, [s.key]: !value[s.key] })}>
                <span className="seat-art" aria-hidden="true">{s.art}</span><strong>{s.name}</strong><small>{s.role}</small>
              </button>
            ))}
          </div>
          <Fader label="Melodia" value={mix.melody} onChange={(melody) => onMix({ ...mix, melody })} />
          <Fader label="Grupo" value={mix.band} onChange={(band) => onMix({ ...mix, band })} />
        </div>
      )}
    </div>
  )
}

function Fader({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <label className="fader">
      <span>{label}</span>
      <span className="fader-track" style={{ '--part': value } as React.CSSProperties}>
        <input type="range" min={0} max={1} step={0.05} value={value} aria-valuetext={`${Math.round(value * 100)}%`} onChange={(e) => onChange(Number(e.target.value))} />
      </span>
    </label>
  )
}
