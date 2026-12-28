import { useState } from 'react'
import type { Microphone } from '../audio/microphone.ts'
import { Icon } from '../components/Icon.tsx'
import { Party } from '../components/Party.tsx'
import type { Instrument } from '../music/instrument.ts'
import { Choices, type Choice } from '../practice/Choices.tsx'
import { FollowStage } from '../practice/FollowStage.tsx'
import { missOf } from '../practice/task.ts'
import { useWakeLock } from '../practice/wakelock.ts'
import { usePracticeClock } from '../store/store.tsx'
import type { Line } from './notes.ts'
import { StaffLine } from './StaffLine.tsx'

interface Props {
  mic: Microphone
  inst: Instrument
  line: Line & { title: string }
  beat: number
  /** Outro exercício igual, em outro tom. */
  next?: Choice
  onLeave: () => void
}

const list = (items: string[]) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} e ${items.at(-1)}`)

/** A linha da prancha com o microfone. O tempo tocado conta como treino; a nota não entra no histórico, porque isto é consulta. */
export function Practice({ mic, inst, line, beat, next, onLeave }: Props) {
  useWakeLock()
  usePracticeClock(false)
  const [run, setRun] = useState(0)
  const [missed, setMissed] = useState<string[] | null>(null)
  const header = <><button className="round" aria-label="Voltar para a prancha" onClick={onLeave}><Icon name="close" /></button><h1 className="chip">{line.title}</h1></>
  const again = () => { setMissed(null); setRun(run + 1) }

  if (!missed) return (
    <FollowStage key={run} mic={mic} inst={inst} notes={line.notes} beat={beat} header={header}
      tip="No seu passo: cada nota espera por você." onDone={(o) => setMissed(o.misses)} />
  )
  const clean = line.notes.length - missed.length
  const slips = new Set(line.notes.flatMap((n, i) => (missed.includes(missOf(n)) ? [i] : [])))
  const stack = line.notes.at(-1)?.chord ? line.spelled : []
  const leave: Choice = { label: 'Voltar para a prancha', act: onLeave }
  const redo: Choice = { label: 'De novo', act: again }
  return (
    <main className="play result atlas-end">
      <header className="bar">{header}</header>
      {missed.length === 0 && <Party pieces={36} />}
      <section className="result-body">
        <StaffLine notes={line.spelled} stack={stack} slips={slips} flute={inst.id === 'flauta'} gap={30} label="O que você tocou, com as notas que pediram mais de uma tentativa circuladas" />
        <div className="result-text">
          <h1 role="status">{missed.length === 0 ? 'Limpa do começo ao fim' : `${clean} de ${line.notes.length} de primeira`}</h1>
          <p>{missed.length === 0 ? 'Todas as notas saíram na primeira tentativa.' : `Volte com calma em ${list([...new Set(missed)])}.`}</p>
          <Choices options={missed.length === 0 && next ? [next, leave, redo] : [redo, leave, ...(next ? [next] : [])]} mic={mic} inst={inst} />
        </div>
      </section>
    </main>
  )
}
