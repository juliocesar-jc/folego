import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { InstrumentView } from '../components/InstrumentView.tsx'
import { Notation } from '../components/Notation.tsx'
import { noteAbc } from '../music/demo.ts'
import type { Instrument, Play } from '../music/instrument.ts'
import { playsOf } from '../music/plays.ts'
import type { Outcome } from './task.ts'

interface Props {
  inst: Instrument
  /** Notas que podem cair, como "G5 A5 B5". */
  notes: string
  header: ReactNode
  onDone: (o: Outcome) => void
}

const QUESTIONS = 10
const shuffle = <T,>(list: T[]) => list.map((x) => [Math.random(), x] as const).sort((a, b) => a[0] - b[0]).map(([, x]) => x)

/** Dez notas do grupo, sem repetir a mesma duas vezes seguidas. */
function questions(pool: Play[]): Play[] {
  const list: Play[] = []
  while (list.length < QUESTIONS) for (const p of shuffle(pool)) if (p.midi !== list.at(-1)?.midi || pool.length === 1) list.push(p)
  return list.slice(0, QUESTIONS)
}

/** Mostra a nota na pauta e pede o nome. Depois da resposta certa, o instrumento mostra onde ela fica. */
export function StaffStage({ inst, notes, header, onDone }: Props) {
  const pool = useMemo(() => playsOf(inst, notes), [inst, notes])
  const [asks] = useState(() => questions(pool))
  // Os nomes ficam sempre no mesmo lugar e em ordem: o que se procura é a nota, não o botão.
  const names = useMemo(() => [...new Map([...pool].sort((a, b) => a.midi % 12 - b.midi % 12).map((p) => [p.label, p])).keys()], [pool])
  const [index, setIndex] = useState(0)
  const [missed, setMissed] = useState<number[]>([])
  const [picked, setPicked] = useState<string | null>(null)
  const play = asks[index]!
  const right = picked === play.label
  const finish = useRef(onDone)
  finish.current = onDone
  useEffect(() => {
    if (!right) return
    const id = setTimeout(() => {
      if (index + 1 < asks.length) {
        setIndex(index + 1)
        setPicked(null)
      } else finish.current({ score: Math.round((100 * (asks.length - missed.length)) / asks.length), misses: [...new Set(missed.map((i) => asks[i]!.label))] })
    }, 950)
    return () => clearTimeout(id)
  }, [right, index, asks, missed])
  const pick = (name: string) => {
    if (right) return
    setPicked(name)
    if (name !== play.label && !missed.includes(index)) setMissed([...missed, index])
  }
  return (
    <main className="play quietstage">
      <header className="bar">{header}<span className="grow" /><span className="count">{index + 1} de {asks.length}</span></header>
      <section className="reading on-staff">
        <p role="status">{right ? `Isso! ${play.label} (${play.sub}).` : picked ? 'Não é essa. Conte as linhas a partir do Sol.' : 'Que nota é esta?'}</p>
        <Notation abc={noteAbc(inst, play)} label="Uma nota na pauta" at={right ? 0 : null} width={105} />
        <div className="names" role="group" aria-label="Nomes das notas">
          {names.map((o) => <button key={o} className={o === picked ? (right ? 'right' : 'nope') : ''} onClick={() => pick(o)}>{o}</button>)}
        </div>
        <div className="staff-place" aria-hidden={!right}><InstrumentView inst={inst} lit={right ? [play] : []} /></div>
      </section>
    </main>
  )
}
