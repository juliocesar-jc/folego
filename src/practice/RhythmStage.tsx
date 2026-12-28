import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Conductor, type Backing } from '../audio/conductor.ts'
import type { Heard } from '../audio/listener.ts'
import type { Microphone } from '../audio/microphone.ts'
import { markBars } from '../coach/bars.ts'
import { InstrumentView } from '../components/InstrumentView.tsx'
import { TabStrip } from '../components/TabStrip.tsx'
import type { Arrangement } from '../music/arrange.ts'
import type { Instrument } from '../music/instrument.ts'
import { barsOf, type Level } from '../music/song.ts'
import { heardKey, heardPlays } from './heard.ts'
import { hardestBars, pointsOf, RhythmGrader, rhythmScore, type Verdict } from './rhythm.ts'
import { missOf, type Outcome } from './task.ts'

interface Props {
  mic: Microphone
  inst: Instrument
  song: Arrangement
  bpm: number
  /** Semínimas por batida em compasso composto. */
  pulse?: number
  /** O rigor cresce com o nível. */
  level: Level
  backing: Backing
  record: boolean
  /** Atraso do som neste aparelho, em segundos, aprendido nas músicas anteriores. */
  lag: number
  onLag: (seconds: number) => void
  header: ReactNode
  onDone: (o: Outcome) => void
  /** O que dizer durante a contagem, no lugar da legenda. */
  cue?: ReactNode
  /** Recital: a plateia não aponta erro. A conta é feita, mas só aparece no fim. */
  recital?: boolean
  /** Folga para a entrada da nota, em segundos. Sem valor, a das músicas. */
  window?: number
  /** Desenho ao lado do instrumento. */
  side?: ReactNode
}

/** A música corre no tempo. Cada nota ganha um sinal logo depois de passar. */
export function RhythmStage({ mic, inst, song, bpm, pulse = 1, level, backing, record, lag, onLag, header, onDone, cue, side, window, recital = false }: Props) {
  const [heard, setHeard] = useState<Heard>({ kind: 'silence' })
  const [index, setIndex] = useState(0)
  const [verdicts, setVerdicts] = useState<(Verdict | null)[]>(() => song.notes.map(() => null))
  const [count, setCount] = useState<number | null>(song.beatsPerBar / pulse)
  const stage = useRef<HTMLElement>(null)
  const track = useRef<HTMLOListElement>(null)
  const finish = useRef(onDone)
  finish.current = onDone
  // Mudar o atraso aprendido não pode reiniciar a música.
  const delay = useRef({ lag, onLag })
  delay.current = { lag, onLag }
  const { notes } = song
  const lit = useMemo(() => heardPlays(inst, heard), [inst, heard])

  useEffect(() => {
    const beat = 60 / bpm
    const timed = notes.map((n) => ({ midi: n.midi, from: n.start * beat, to: (n.start + n.beats) * beat }))
    const grader = new RhythmGrader(timed, delay.current.lag, window)
    const conductor = new Conductor(mic.context, { ...song, pulse }, bpm, backing, song.chordShift)
    const recorder = record && typeof MediaRecorder !== 'undefined' ? new MediaRecorder(mic.input) : null
    const chunks: Blob[] = []
    recorder?.addEventListener('dataavailable', (e) => chunks.push(e.data))
    let lead = 0
    recorder?.addEventListener('start', () => { lead = -conductor.position })
    recorder?.start()

    let shown = ''
    let judged = 0
    let over = false
    const stopListening = mic.listen(inst, (r) => {
      if (over) return
      const now = conductor.position
      stage.current?.style.setProperty('--level', r.level.toFixed(2))
      track.current?.style.setProperty('--at', (now / beat).toFixed(3))
      const key = heardKey(r.heard)
      if (key !== shown) {
        shown = key
        setHeard(r.heard)
      }
      grader.push(now, r.heard, r.attack)
      const current = timed.findIndex((n) => now < n.to)
      setIndex(current < 0 ? timed.length : current)
      setCount(now < 0 ? Math.ceil(-now / (beat * pulse)) : null)
      const all = grader.verdicts
      const total = all.filter(Boolean).length
      if (total !== judged) {
        judged = total
        setVerdicts(all)
      }
      if (now < conductor.length + 0.4) return
      over = true
      conductor.stop()
      const result = grader.finish()
      if (grader.lag !== delay.current.lag) delay.current.onLag(grader.lag)
      const outcome: Outcome = {
        score: rhythmScore(result, level >= 2, level >= 4 ? grader.cleanliness : 1),
        misses: result.flatMap((v, i) => (v === 'wrong' || v === 'missed' ? [missOf(notes[i]!)] : [])),
        off: result.filter((v) => v === 'off').length,
        joined: grader.joined,
        hard: hardestBars(notes.map((n) => n.start), result, song.beatsPerBar, barsOf(song)),
        bars: markBars(notes.map((n) => n.start), result.map((v) => pointsOf(v, level >= 2)), song.beatsPerBar, barsOf(song)),
      }
      if (!recorder) return finish.current(outcome)
      recorder.addEventListener('stop', () => finish.current({ ...outcome, lead, recording: new Blob(chunks, { type: recorder.mimeType }) }))
      recorder.stop()
    })
    return () => {
      over = true
      stopListening()
      conductor.stop()
      if (recorder?.state === 'recording') recorder.stop()
    }
  }, [mic, inst, song, notes, bpm, pulse, level, backing, record, window])

  const now = notes[index]
  return (
    <main className={`play rhythm ${recital ? 'recital' : ''}`} ref={stage}>
      <header className="bar">
        {header}
        <span className="grow" />
        {record && <span className="rec">Gravando</span>}
        {!recital && <span className="count">{Math.round(bpm / pulse)} bpm</span>}
      </header>
      <TabStrip notes={notes} index={index} {...(recital ? {} : { verdicts })} beatsPerBar={song.beatsPerBar} bars={barsOf(song)} track={track} />
      <p className="say" role="status">
        {count !== null ? <><strong className="countin" key={count}>{count}</strong>{cue}</> : recital ? null : <span className="legend-line">✓ certa <i>~ fora do tempo</i> <i>× outra nota</i> <i>– não ouvi</i></span>}
      </p>
      <div className="harp-holder">
        <InstrumentView inst={inst} lit={lit} target={now} />
      </div>
      {side}
    </main>
  )
}
