import { useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react'
import { bank, bankReady } from '../audio/bank.ts'
import { hold, kick } from '../audio/context.ts'
import { Conductor, type Backing } from '../audio/conductor.ts'
import type { Heard } from '../audio/listener.ts'
import type { Microphone } from '../audio/microphone.ts'
import { markBars } from '../coach/bars.ts'
import { Icon } from '../components/Icon.tsx'
import { InstrumentView } from '../components/InstrumentView.tsx'
import { Stopped } from '../jam/Stopped.tsx'
import { useAway, watchCount } from '../jam/watch.ts'
import { Volumes } from '../components/Volumes.tsx'
import { TabStrip } from '../components/TabStrip.tsx'
import type { Arrangement } from '../music/arrange.ts'
import type { Instrument } from '../music/instrument.ts'
import { barsOf, type Level } from '../music/song.ts'
import { heardKey, heardPlays } from './heard.ts'
import { hardestBars, pointsOf, RhythmGrader, rhythmScore, type Detail, type Verdict } from './rhythm.ts'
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
  /** O exercício é de ritmo: o silêncio das pausas também conta. */
  rests?: boolean
  /** Desenho ao lado do instrumento. */
  side?: ReactNode
}

/** A música corre no tempo. Dá para pausar e recomeçar sem sair dela. */
export function RhythmStage(props: Props) {
  const [take, setTake] = useState(0)
  /** Contagens que recomeçaram sozinhas. */
  const tries = useRef(0)
  // Num dueto, cada parceiro entra com a gravação do próprio instrumento: vale esperar por ela.
  const { voices } = props.song
  const [ready, setReady] = useState(() => !voices?.some((v) => v.of && !bank(v.of)))
  useEffect(() => {
    if (ready) return
    let live = true
    void Promise.all((voices ?? []).map((v) => v.of && bankReady(v.of, 5000))).then(() => live && setReady(true))
    return () => { live = false }
  }, [ready, voices])
  if (!ready) return <main className="play rhythm"><header className="bar">{props.header}</header><p className="say" role="status">Afinando o grupo…</p></main>
  return <Take key={take} {...props} tries={tries} onRestart={() => setTake((n) => n + 1)} />
}

/** Cada nota ganha um sinal logo depois de passar. */
function Take({ onRestart, tries, mic, inst, song, bpm, pulse = 1, level, backing, record, lag, onLag, header, onDone, cue, side, window, rests = false, recital = false }: Props & { onRestart: () => void; tries: RefObject<number> }) {
  const [heard, setHeard] = useState<Heard>({ kind: 'silence' })
  const [index, setIndex] = useState(0)
  const [verdicts, setVerdicts] = useState<(Verdict | null)[]>(() => song.notes.map(() => null))
  const [details, setDetails] = useState<(Detail | null)[]>([])
  const [count, setCount] = useState<number | null>(song.beatsPerBar / pulse)
  /** Tocando, em pausa, ou os tempos que faltam para voltar. */
  const [still, setStill] = useState<'pause' | number | null>(null)
  const stopped = useRef(false)
  const [failed, setFailed] = useState(false)
  const away = useAway()
  /** A música ainda não começou: é a única hora em que recomeçar não custa nada à pessoa. */
  const entering = useRef(true)
  const restart = useRef(onRestart)
  restart.current = onRestart
  const wasAway = useRef(false)
  // Uma gravação ou um recital não para no meio: só recomeça.
  const canPause = !record && !recital
  const toggle = () => {
    if (still === null) {
      stopped.current = true
      hold(true)
      setStill('pause')
    } else if (still === 'pause') setStill(3)
    else setStill('pause')
  }
  useEffect(() => {
    if (typeof still !== 'number') return
    const id = setTimeout(() => {
      if (still > 1) return setStill(still - 1)
      stopped.current = false
      hold(false)
      setStill(null)
    }, (60_000 / bpm) * pulse)
    return () => clearTimeout(id)
  }, [still, bpm, pulse])
  useEffect(() => () => { if (stopped.current) hold(false) }, [])
  const press = useRef(toggle)
  press.current = toggle
  // Tela escondida: a contagem recomeça na volta, e a música espera em pausa. Quem já tinha pausado continua em pausa.
  const leaving = useRef(() => {})
  leaving.current = () => {
    wasAway.current = entering.current && !stopped.current
    if (typeof still === 'number') setStill('pause')
    else if (!entering.current && still === null && canPause) toggle()
  }
  useEffect(() => {
    if (away) leaving.current()
    else if (wasAway.current) restart.current()
  }, [away])
  useEffect(() => {
    if (!canPause) return
    const key = (e: KeyboardEvent) => {
      if (e.key !== ' ' || (e.target instanceof HTMLElement && e.target.closest('button, input, a')) || document.querySelector('dialog[open]')) return
      e.preventDefault()
      press.current()
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  }, [canPause])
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
    if (failed) return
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
    let judged = ''
    let over = false
    let drawn = conductor.position
    let frameAt = performance.now()
    let unwatch = () => {}
    const stuck = () => {
      if (over) return
      over = true
      conductor.stop()
      kick(mic.context)
      if (tries.current++) setFailed(true)
      else restart.current()
    }
    const stopListening = mic.listen(inst, (r) => {
      // Voltando de uma tela escondida, a contagem vai recomeçar: este quadro não vale.
      if (over || stopped.current || (entering.current && wasAway.current)) return
      const now = conductor.position
      // A tela travou e a entrada passou sem ninguém ver: a contagem começa de novo.
      const skipped = drawn < 0 && now > 0 && performance.now() - frameAt > 1000
      frameAt = performance.now()
      if (skipped) return stuck()
      drawn = now
      if (now >= 0 && entering.current) {
        entering.current = false
        tries.current = 0
        unwatch()
      }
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
      let ways = grader.details(rests)
      // Uma nota já conferida ainda pode invadir a pausa: por isso não basta contar quantas saíram.
      const state = `${all.filter(Boolean).length} ${ways.filter(Boolean).length}`
      if (state !== judged) {
        judged = state
        setVerdicts(all)
        setDetails(ways)
      }
      if (now < conductor.length + 0.4) return
      over = true
      conductor.stop()
      const result = grader.finish()
      ways = grader.details(rests, true)
      const of = (d: Detail) => ways.filter((w) => w === d).length
      if (grader.lag !== delay.current.lag) delay.current.onLag(grader.lag)
      const outcome: Outcome = {
        score: rhythmScore(result, level >= 2, level >= 4 ? grader.cleanliness : 1, ways),
        misses: result.flatMap((v, i) => (v === 'wrong' || v === 'missed' ? [missOf(notes[i]!)] : [])),
        off: result.filter((v) => v === 'off').length,
        early: of('early'), late: of('late'), joined: grader.joined, cut: of('cut'), over: of('over'),
        hard: hardestBars(notes.map((n) => n.start), result, song.beatsPerBar, barsOf(song)),
        bars: markBars(notes.map((n) => n.start), result.map((v, i) => pointsOf(v, level >= 2, ways[i])), song.beatsPerBar, barsOf(song)),
      }
      if (!recorder) return finish.current(outcome)
      recorder.addEventListener('stop', () => finish.current({ ...outcome, lead, recording: new Blob(chunks, { type: recorder.mimeType }) }))
      recorder.stop()
    })
    if (entering.current) unwatch = watchCount({ at: () => drawn / beat, counting: () => true, longest: song.beatsPerBar * beat * 1000 + 3000, onStuck: stuck, visible: () => document.visibilityState === 'visible' && !stopped.current })
    return () => {
      over = true
      unwatch()
      stopListening()
      conductor.stop()
      if (recorder?.state === 'recording') recorder.stop()
    }
  }, [mic, inst, song, notes, bpm, pulse, level, backing, record, window, rests, tries, failed])

  const retry = () => {
    tries.current = 0
    kick(mic.context)
    onRestart()
  }

  const now = notes[index]
  return (
    <main className={`play rhythm ${recital ? 'recital' : ''}`} ref={stage}>
      <header className="bar">
        {header}
        <span className="grow" />
        <button className="round" aria-label="Recomeçar" onClick={retry}><Icon name="rewind" fill /></button>
        {canPause && !failed && <button className="round" aria-label={still === 'pause' ? 'Continuar' : 'Pausar'} onClick={toggle}><Icon name={still === 'pause' ? 'play' : 'pause'} fill /></button>}
        {record && <span className="rec">Gravando</span>}
        {!recital && <span className="count">{Math.round(bpm / pulse)} bpm</span>}
      </header>
      <TabStrip notes={notes} index={index} {...(recital ? {} : { verdicts, details })} beatsPerBar={song.beatsPerBar} bars={barsOf(song)} track={track} />
      {failed ? <div className="say"><Stopped onRetry={retry} /></div> : <p className="say" role="status">
        {still === 'pause' ? 'Pausado. Quando voltar, conto três tempos antes.' : still !== null ? <strong className="countin" key={`v${still}`}>{still}</strong> : count !== null ? <><strong className="countin" key={count}>{count}</strong>{cue}</> : recital ? null : <span className="legend-line">✓ certa <i>← adiantou</i> <i>→ atrasou</i> <i>× outra nota</i> <i>– não ouvi</i></span>}
      </p>}
      {still === 'pause' && <div className="pause-sound"><Volumes /></div>}
      <div className="harp-holder">
        <InstrumentView inst={inst} lit={lit} target={now} />
      </div>
      {side}
    </main>
  )
}
