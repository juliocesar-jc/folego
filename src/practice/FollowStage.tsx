import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { chordKey } from '../audio/chord.ts'
import type { Heard, Wanted } from '../audio/listener.ts'
import type { Microphone } from '../audio/microphone.ts'
import { playNotes, type Player } from '../audio/synth.ts'
import { markBars } from '../coach/bars.ts'
import { ask, correct } from '../coach/feedback.ts'
import { Icon } from '../components/Icon.tsx'
import { InstrumentView } from '../components/InstrumentView.tsx'
import { TabStrip } from '../components/TabStrip.tsx'
import type { PlayNote } from '../music/arrange.ts'
import type { Instrument, Play } from '../music/instrument.ts'
import { heardKey, heardPlays } from './heard.ts'
import { follow, followPoints, followScore, holdProgress, isDone, skipStep, startFollow } from './follow.ts'
import { keepMidway, readMidway } from './midway.ts'
import { missOf, type Outcome } from './task.ts'

const QUIET_MS = 7000

interface Props {
  mic: Microphone
  inst: Instrument
  notes: (PlayNote & { hold?: number })[]
  /** Desvio máximo de afinação aceito. */
  tolerance?: number
  /** Segundos por tempo, para ouvir o exemplo. */
  beat: number
  beatsPerBar?: number
  bars?: number
  tip: string
  /** Nome para lembrar onde parou. Sem ele, sempre recomeça. */
  keep?: string
  header: ReactNode
  onDone: (o: Outcome) => void
}

const midisOf = (p: Play) => (p.chord ?? [p]).map((v) => v.midi)

/** A tablatura espera a nota certa. O desenho grande mostra onde e como tocar. */
export function FollowStage({ mic, inst, notes, tolerance, beat, beatsPerBar, bars, tip, keep, header, onDone }: Props) {
  const [fresh] = useState(() => startFollow(notes.map((n) => ({ midi: n.chord ? chordKey(midisOf(n)) : n.midi, hold: n.hold, tolerance }))))
  const [midway] = useState(() => readMidway(keep, notes.length))
  const [state, setState] = useState(() => (midway ? { ...fresh, index: midway.index, wrong: midway.wrong } : fresh))
  const [heard, setHeard] = useState<Heard>({ kind: 'silence' })
  const [quiet, setQuiet] = useState(false)
  const [demo, setDemo] = useState<number | null>(null)
  const player = useRef<Player | null>(null)
  const stage = useRef<HTMLElement>(null)
  const latest = useRef(state)
  latest.current = state

  const wanted = useMemo(() => notes.map((n): Wanted | null => n.chord
    ? { chord: midisOf(n), others: notes.filter((o) => o.chord && o.label !== n.label).map(midisOf) } : null), [notes])

  useEffect(() => {
    let shown = ''
    return mic.listen(inst, (r) => {
      const now = performance.now()
      stage.current?.style.setProperty('--level', r.level.toFixed(2))
      stage.current?.style.setProperty('--hold', holdProgress(latest.current, now).toFixed(3))
      const key = heardKey(r.heard)
      if (key !== shown) {
        shown = key
        setHeard(r.heard)
      }
      setState((s) => follow(s, { now, heard: r.heard, steady: r.steady, attack: r.attack }))
    }, { wanted: () => wanted[latest.current.index] ?? null })
  }, [mic, inst, wanted])

  const done = isDone(state)
  useEffect(() => keepMidway(keep, done ? null : { index: state.index, wrong: latest.current.wrong }), [keep, done, state.index])
  const finish = useRef(onDone)
  finish.current = onDone
  useEffect(() => {
    if (!done) return
    const s = latest.current
    // Deixa a última nota aparecer acesa antes de trocar de tela.
    const id = setTimeout(() => finish.current({
      score: followScore(s),
      played: notes.length - s.skipped,
      misses: s.wrong.flatMap((w, i) => (w.length ? [missOf(notes[i]!)] : [])),
      ...(beatsPerBar && bars ? { bars: markBars(notes.map((n) => n.start), followPoints(s), beatsPerBar, bars) } : {}),
    }), 500)
    return () => clearTimeout(id)
  }, [done, notes, beatsPerBar, bars])

  const silent = heard.kind === 'silence'
  useEffect(() => {
    setQuiet(false)
    if (!silent) return
    const id = setTimeout(() => setQuiet(true), QUIET_MS)
    return () => clearTimeout(id)
  }, [silent, state.index])

  const stop = useCallback(() => {
    player.current?.stop()
    player.current = null
    mic.mute(0)
  }, [mic])
  useEffect(() => stop, [stop])

  const listen = () => {
    if (player.current) return stop()
    const from = Math.min(state.index, notes.length - 1)
    const part = notes.slice(from, from + 8)
    const zero = part[0]!.start
    player.current = playNotes(
      mic.context,
      part.map((n) => ({ midi: n.midi, also: midisOf(n).slice(1), from: (n.start - zero) * beat, seconds: n.beats * beat })),
      (i) => {
        setDemo(i < 0 ? null : from + i)
        if (i < 0) player.current = null
      },
    )
    mic.mute(player.current.length + 350)
  }

  const want = notes[state.index]
  const shownNote = demo !== null ? notes[demo] : want
  const lit = useMemo(() => (demo !== null ? (notes[demo]!.chord ?? [notes[demo]!]) : heardPlays(inst, heard, want ? [want, ...notes] : notes)), [demo, heard, notes, inst, want])
  const say = demo !== null
    ? 'Ouça e acompanhe no desenho.'
    : !want
      ? 'Isso!'
      : state.last
        ? correct(inst, state.last, want)
        : quiet
          ? state.index ? 'Não estou ouvindo agora. Chegue mais perto do microfone.' : 'Ainda não ouvi nada. Chegue mais perto do microfone.'
          : midway?.index === state.index ? `Você parou aqui. ${ask(inst, want)}` : state.index === 0
            ? tip
            : want.hold
              ? `${ask(inst, want).slice(0, -1)} e segure.`
              : ask(inst, want)

  return (
    <main className="play follow" ref={stage}>
      <header className="bar">
        {header}
        <span className="grow" />
        <button className="quiet" onClick={listen}><Icon name={demo !== null ? 'close' : 'sound'} />{demo !== null ? 'Parar' : 'Ouvir'}</button>
        <button className="quiet" onClick={() => setState(skipStep)}>Pular nota</button>
        <span className="count">{Math.min(state.index + 1, notes.length)} de {notes.length}</span>
      </header>
      <TabStrip notes={notes} index={demo ?? state.index} beatsPerBar={beatsPerBar} bars={bars} />
      <p className={`say ${state.last && demo === null ? 'fix' : ''}`} role="status">
        {want?.hold && <span className="hold" aria-hidden="true"><i /></span>}
        {say}
      </p>
      {midway?.index === state.index && <button className="quiet resume" onClick={() => setState(fresh)}>Voltar ao começo</button>}
      <div className="harp-big">
        <InstrumentView big inst={inst} lit={lit} target={demo !== null ? undefined : shownNote} say={want ? ask(inst, want) : ''} />
      </div>
    </main>
  )
}
