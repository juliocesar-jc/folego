import { useEffect, useMemo, useRef, useState } from 'react'
import { chordNotes } from '../audio/band.ts'
import { Conductor } from '../audio/conductor.ts'
import { getAudio } from '../audio/context.ts'
import type { Microphone } from '../audio/microphone.ts'
import { InstrumentView } from '../components/InstrumentView.tsx'
import type { Jam } from '../content/lessons.ts'
import { playOf, type Instrument, type Play } from '../music/instrument.ts'
import { playsOf } from '../music/plays.ts'
import { chordName, flatsInKey } from '../music/song.ts'
import { Stopped } from '../jam/Stopped.tsx'
import { watchCount } from '../jam/watch.ts'
import { VOLUME } from '../jam/Free.tsx'
import { Tally } from './tally.ts'
import type { Outcome } from './task.ts'

interface Props {
  inst: Instrument
  /** Sem microfone também se toca: aí vale só o tempo. */
  mic: Microphone | null
  phones: boolean
  jam: Jam
  seconds: number
  header: React.ReactNode
  onDone: (o: Outcome) => void
}

const PER_BAR = 4
/** O que faz uma sessão valer como feita: não precisa acertar nada, só tocar. */
const [ENOUGH_NOTES, ENOUGH_SECONDS] = [12, 60]
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

/** Base tocando em volta, com o acorde na tela. Aqui não tem nota certa nem errada. */
export function JamStage({ inst, mic, phones, jam, seconds, header, onDone }: Props) {
  const names = useMemo(() => jam.chords.split(' '), [jam])
  const [bar, setBar] = useState(-1)
  /** Muda para recomeçar a base do zero. */
  const [attempt, setAttempt] = useState(0)
  const [failed, setFailed] = useState(false)
  const shift = inst.id === 'gaita' ? inst.harp.notes[0]!.midi - 60 : 0
  const finish = useRef(onDone)
  finish.current = onDone
  const need = Math.min(ENOUGH_SECONDS, Math.floor(seconds / 2))
  const [played, setPlayed] = useState(0)
  const [notes, setNotes] = useState(0)
  const tally = useRef(new Tally())
  const end = useRef(() => {})
  end.current = () => {
    const short = played < need ? 'time' : mic && notes < ENOUGH_NOTES ? 'quiet' : null
    finish.current({ score: short ? 0 : 100, misses: [], ...(short ? { short } : {}) })
  }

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
    let deaf = () => {}
    tally.current = new Tally()
    setPlayed(0)
    setNotes(0)
    const barSeconds = (60 / jam.bpm) * PER_BAR
    const loops = Math.max(1, Math.round(seconds / (names.length * barSeconds)))
    const total = names.length * loops
    const chords = Array.from({ length: total }, (_, i) => ({ name: names[i % names.length]!, start: i * PER_BAR, beats: PER_BAR }))
    void getAudio().then((context) => {
      if (!live) return
      const base = new Conductor(context, { beats: total * PER_BAR, beatsPerBar: PER_BAR, chords, style: names.every((n) => n.endsWith('7')) ? 'blues' : 'folk' }, jam.bpm, 'band', shift, phones || !mic ? VOLUME.phones : VOLUME.speaker)
      conductor = base
      if (mic) deaf = mic.listen(inst, (r) => { if (base.position > 0) tally.current.push(r.heard, performance.now()) }, phones ? {} : { band: base.out })
      timer = setInterval(() => {
        const now = base.position
        setPlayed(Math.max(0, Math.floor(now)))
        setNotes(tally.current.notes)
        drawn = now / (60 / jam.bpm)
        setBar(now < 0 ? -1 : Math.floor(now / barSeconds))
        if (now > base.length + 0.3) end.current()
      }, 60)
      // Só vigia depois que o som abriu: baixar os sons na primeira vez pode demorar.
      unwatch = watchCount({ at: () => drawn, counting: () => drawn < 0, longest: PER_BAR * (60 / jam.bpm) * 1000 + 3000, onStuck: stuck })
    })
    return () => {
      live = false
      unwatch()
      deaf()
      clearInterval(timer)
      conductor?.stop()
    }
  }, [names, jam, seconds, shift, attempt, inst, mic, phones])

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
        <button className="quiet" onClick={() => end.current()}>Terminar</button>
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
      <p className="hint jam-count">{played >= need && (!mic || notes >= ENOUGH_NOTES) ? 'Já vale. Toque até quando quiser.' : `Para valer: ${clock(Math.min(played, need))} de ${clock(need)}${mic ? ` e ${Math.min(notes, ENOUGH_NOTES)} de ${ENOUGH_NOTES} notas` : ''}`}</p>
      <div className="harp-holder"><InstrumentView inst={inst} lit={lit} /></div>
    </main>
  )
}
