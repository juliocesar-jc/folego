import { useEffect, useMemo, useRef, useState } from 'react'
import { Conductor } from '../audio/conductor.ts'
import type { Heard } from '../audio/listener.ts'
import type { Microphone } from '../audio/microphone.ts'
import { ask, correct } from '../coach/feedback.ts'
import type { Instrument } from '../music/instrument.ts'
import { follow, followPoints, followScore, isDone, skipStep, startFollow, type Follow } from '../practice/follow.ts'
import { RhythmGrader, rhythmScore, tightFor, type Verdict } from '../practice/rhythm.ts'
import { markOf, type Mark } from './marks.ts'
import { BPM, type Phrase } from './phrase.ts'

export interface Read {
  score: number
  marks: Mark[]
}

interface Props {
  mic: Microphone
  inst: Instrument
  phrase: Phrase
  onAt: (index: number | null) => void
  onDone: (r: Read) => void
}

/** Conta um compasso em voz de metrônomo: dá o andamento e o tempo de pôr o instrumento na boca. */
function useCount(mic: Microphone, phrase: Phrase, beats: number) {
  const conductor = useRef<Conductor | null>(null)
  const [count, setCount] = useState<number | null>(phrase.beatsPerBar)
  useEffect(() => {
    const c = new Conductor(mic.context, { beats, beatsPerBar: phrase.beatsPerBar, chords: [] }, BPM[phrase.level], 'metronome')
    conductor.current = c
    const id = setInterval(() => setCount(c.position < 0 ? Math.min(phrase.beatsPerBar, Math.ceil(-c.position / c.beat)) : null), 40)
    return () => {
      clearInterval(id)
      c.stop()
    }
  }, [mic, phrase, beats])
  return { conductor, count }
}

const Count = ({ n }: { n: number }) => <strong className="read-count" key={n} aria-hidden="true">{n}</strong>

/** Sem pressa: cada nota espera por quem lê. */
export function Untimed({ mic, inst, phrase, onAt, onDone }: Props) {
  const { conductor, count } = useCount(mic, phrase, 0)
  const { notes } = phrase
  const [state, setState] = useState<Follow>(() => startFollow(notes.map((n) => ({ midi: n.midi }))))
  const report = useRef({ onAt, onDone })
  report.current = { onAt, onDone }
  useEffect(() => mic.listen(inst, (r) => {
    // Quem entra um tiquinho antes do fim da contagem também vale.
    if ((conductor.current?.position ?? -1) < -0.25) return
    setState((s) => follow(s, { now: performance.now(), heard: r.heard, steady: r.steady, attack: r.attack }))
  }), [mic, inst, conductor])

  const over = isDone(state)
  useEffect(() => report.current.onAt(over || count !== null ? null : state.index), [state.index, over, count])
  const latest = useRef(state)
  latest.current = state
  useEffect(() => {
    if (!over) return
    // A última nota aparece acesa antes de a tela mudar.
    const id = setTimeout(() => report.current.onDone({ score: followScore(latest.current), marks: followPoints(latest.current).map(markOf) }), 500)
    return () => clearTimeout(id)
  }, [over])

  const want = notes[state.index]
  const tries = state.wrong[state.index]?.length ?? 0
  return (
    <>
      {count !== null && <Count n={count} />}
      <p className={`read-say ${state.last ? 'fix' : ''}`} role="status">
        {count !== null || !want ? '' : state.last ? (tries > 1 ? ask(inst, want) : correct(inst, state.last, want)) : ''}
      </p>
      {count === null && want && <button className="quiet big" onClick={() => setState(skipStep)}>Pular nota</button>}
    </>
  )
}

/** No tempo: o metrônomo anda e a frase não espera, como numa roda. */
export function InTime({ mic, inst, phrase, onAt, onDone, lag, onLag }: Props & { lag: number; onLag: (seconds: number) => void }) {
  const { conductor, count } = useCount(mic, phrase, phrase.beats)
  const report = useRef({ onAt, onDone, onLag, lag })
  report.current = { onAt, onDone, onLag, lag }
  const timed = useMemo(() => {
    const beat = 60 / BPM[phrase.level]
    return phrase.notes.map((n) => ({ midi: n.midi, from: n.start * beat, to: (n.start + n.beats) * beat }))
  }, [phrase])
  useEffect(() => {
    const grader = new RhythmGrader(timed, report.current.lag, tightFor(60 / BPM[phrase.level]))
    let shown: number | null = null
    let over = false
    const silence: Heard = { kind: 'silence' }
    return mic.listen(inst, (r) => {
      const c = conductor.current
      if (over || !c) return
      const now = c.position
      // Durante a contagem, quem está experimentando a primeira nota não pode já ter tocado a frase.
      grader.push(now, now < -0.3 ? silence : r.heard, r.attack)
      const i = now < 0 ? -1 : timed.findIndex((n) => now < n.to)
      const at = i < 0 ? null : i
      if (at !== shown) report.current.onAt(shown = at)
      if (now < c.length + 0.4) return
      over = true
      const marks: Verdict[] = grader.finish()
      if (grader.lag !== report.current.lag) report.current.onLag(grader.lag)
      report.current.onDone({ score: rhythmScore(marks, true), marks })
    })
  }, [mic, inst, conductor, timed, phrase.level])
  return count !== null ? <Count n={count} /> : null
}
