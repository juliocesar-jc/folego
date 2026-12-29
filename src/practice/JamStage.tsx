import { useEffect, useMemo, useRef, useState } from 'react'
import { chordNotes } from '../audio/band.ts'
import { Conductor } from '../audio/conductor.ts'
import { getAudio } from '../audio/context.ts'
import { InstrumentView } from '../components/InstrumentView.tsx'
import type { Jam } from '../content/lessons.ts'
import { playOf, type Instrument, type Play } from '../music/instrument.ts'
import { playsOf } from '../music/plays.ts'
import { chordName, flatsInKey } from '../music/song.ts'
import { Stopped } from '../jam/Stopped.tsx'
import { watchCount } from '../jam/watch.ts'
import type { Outcome } from './task.ts'

interface Props {
  inst: Instrument
  jam: Jam
  seconds: number
  header: React.ReactNode
  onDone: (o: Outcome) => void
}

const PER_BAR = 4

/** Base tocando em volta, com o acorde na tela. Aqui não tem nota certa nem errada. */
export function JamStage({ inst, jam, seconds, header, onDone }: Props) {
  const names = useMemo(() => jam.chords.split(' '), [jam])
  const [bar, setBar] = useState(-1)
  /** Muda para recomeçar a base do zero. */
  const [attempt, setAttempt] = useState(0)
  const [failed, setFailed] = useState(false)
  const shift = inst.id === 'gaita' ? inst.harp.notes[0]!.midi - 60 : 0
  const finish = useRef(onDone)
  finish.current = onDone

  useEffect(() => {
    let live = true
    let conductor: Conductor | null = null
    let timer: ReturnType<typeof setInterval> | undefined
    let drawn = -PER_BAR
    const stuck = () => {
      clearInterval(timer)
      conductor?.stop()
      // A primeira parada recomeça sozinha; se repetir, a pessoa decide.
      if (attempt === 0) setAttempt(1)
      else setFailed(true)
    }
    let unwatch = () => {}
    const barSeconds = (60 / jam.bpm) * PER_BAR
    const loops = Math.max(1, Math.round(seconds / (names.length * barSeconds)))
    const total = names.length * loops
    const chords = Array.from({ length: total }, (_, i) => ({ name: names[i % names.length]!, start: i * PER_BAR, beats: PER_BAR }))
    void getAudio().then((context) => {
      if (!live) return
      const clock = new Conductor(context, { beats: total * PER_BAR, beatsPerBar: PER_BAR, chords, style: names.every((n) => n.endsWith('7')) ? 'blues' : 'folk' }, jam.bpm, 'band', shift)
      conductor = clock
      timer = setInterval(() => {
        const now = clock.position
        drawn = now / (60 / jam.bpm)
        setBar(now < 0 ? -1 : Math.floor(now / barSeconds))
        if (now > clock.length + 0.3) finish.current({ score: 100, misses: [] })
      }, 60)
      // Só vigia depois que o som abriu: baixar os sons na primeira vez pode demorar.
      unwatch = watchCount({ at: () => drawn, counting: () => drawn < 0, longest: PER_BAR * (60 / jam.bpm) * 1000 + 3000, onStuck: stuck })
    })
    return () => {
      live = false
      unwatch()
      clearInterval(timer)
      conductor?.stop()
    }
  }, [names, jam, seconds, shift, attempt])

  const at = Math.max(0, bar) % names.length
  const chord = names[at]!
  const name = (i: number) => chordName(names[i % names.length]!, shift, flatsInKey(names[0]!, shift))
  const lit = useMemo<Play[]>(() => {
    if (jam.notes) return playsOf(inst, jam.notes)
    // Sem escala sugerida, acende o próprio acorde na região do meio do teclado.
    return chordNotes(chord).tones.slice(0, 3).flatMap((t) => playOf(inst, t < 60 ? t + 12 : t) ?? [])
  }, [jam, inst, chord])

  return (
    <main className="play jam">
      <header className="bar">
        {header}
        <span className="grow" />
        <button className="quiet" onClick={() => onDone({ score: 100, misses: [] })}>Terminar</button>
      </header>
      <section className="jam-body">
        <div className="jam-now">
          <p className="hint">{bar < 0 ? 'Prepare-se' : `Compasso ${at + 1} de ${names.length}`}</p>
          <strong key={bar}>{name(at)}</strong>
          <span>depois, {name(at + 1)}</span>
        </div>
        <ol className="jam-bars" aria-hidden="true">
          {names.map((_, i) => <li key={i} className={i === at && bar >= 0 ? 'now' : ''}>{name(i)}</li>)}
        </ol>
      </section>
      {failed
        ? <div className="say"><Stopped onRetry={() => { setFailed(false); setAttempt((n) => n + 1) }} /></div>
        : <p className="say">{jam.tip}{jam.notes && <span className="jam-notes"> {lit.map((p) => p.label).join('  ')}</span>}</p>}
      <div className="harp-holder"><InstrumentView inst={inst} lit={lit} /></div>
    </main>
  )
}
