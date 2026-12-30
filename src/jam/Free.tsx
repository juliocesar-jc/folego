import { Back } from '../components/Back.tsx'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { getAudio, kick } from '../audio/context.ts'
import type { Heard } from '../audio/listener.ts'
import type { Microphone } from '../audio/microphone.ts'
import { Icon } from '../components/Icon.tsx'
import type { Instrument } from '../music/instrument.ts'
import { heardKey, heardPlays } from '../practice/heard.ts'
import { LATENCY } from '../practice/rhythm.ts'
import { useWakeLock } from '../practice/wakelock.ts'
import { usePracticeClock } from '../store/store.tsx'
import { chordsOf, homeOf, nameOf, pulsesOf, type Clima, type Key } from './climas.ts'
import { Drum } from './Drum.tsx'
import { midiOf, Notebook, type Played } from './events.ts'
import { playable, rolesFor } from './field.ts'
import { JamBand, PLAYERS, type Player } from './loop.ts'
import { Marks } from './Marks.tsx'
import { summarize, type Summary } from './summary.ts'
import { Tape } from './tape.ts'
import { Stopped } from './Stopped.tsx'
import { Tempo } from './Tempo.tsx'
import { Trail, type Lane } from './trail.ts'
import { Volumes } from '../components/Volumes.tsx'
import { useAway, watchCount } from './watch.ts'

/** Ligar o som e trazer a banda tem prazo próprio; além disto, algo ficou pelo caminho. Em milissegundos. */
const OPENING = 10_000

/** Sem fone, a banda fica atrás de quem toca, para o microfone ouvir a pessoa. */
export const VOLUME = { phones: 1, speaker: 0.34 }

export interface FreeResult {
  summary: Summary | null
  seconds: number
  recording: Blob | null
}

interface Props {
  /** Sem microfone também se toca: só não há o que mostrar da pessoa. */
  mic: Microphone | null
  inst: Instrument
  clima: Clima
  tuning: Key
  bpm: number
  bends: boolean
  phones: boolean
  lag: number
  onTempo: (bpm: number) => void
  onLeave: () => void
  onEnd: (r: FreeResult) => void
}

export const motionless = () => matchMedia('(prefers-reduced-motion: reduce)').matches

export function Free({ mic, inst, clima, tuning, bpm, bends, phones, lag, onTempo, onLeave, onEnd }: Props) {
  useWakeLock()
  usePracticeClock(false)
  const [bar, setBar] = useState(-1)
  const [count, setCount] = useState<number | null>(pulsesOf(clima))
  const [heard, setHeard] = useState<Heard>({ kind: 'silence' })
  const [muted, setMuted] = useState<Player[]>([])
  const [open, setOpen] = useState(false)
  const [taping, setTaping] = useState(false)
  const [take, setTake] = useState(0)
  const [failed, setFailed] = useState(false)
  const tries = useRef(0)
  const away = useAway()
  /** Saiu da tela durante a contagem: ela recomeça na volta. */
  const [held, setHeld] = useState(false)
  useEffect(() => setHeld(away && (band.current?.position ?? -1) < 0), [away])
  /** Pediu para gravar: a fita recomeça junto quando a contagem recomeça. */
  const wanted = useRef(false)
  const band = useRef<JamBand | null>(null)
  const book = useRef(new Notebook())
  const tape = useRef<Tape | null>(null)
  /** Notas de antes de uma mudança de andamento, já em semínimas. */
  const past = useRef<Played[]>([])
  const canvas = useRef<HTMLCanvasElement>(null)
  const drum = useRef<HTMLDivElement>(null)
  const stage = useRef<HTMLElement>(null)
  const { tonic } = tuning
  const home = useMemo(() => homeOf(inst, tonic), [inst, tonic])

  const plays = useMemo(() => {
    const roles = clima.bars.map((b) => rolesFor(clima, b, tonic))
    // Bend de sopro fica de fora: é de quem já passou muito dos primeiros.
    return playable(inst, bends).filter((p) => !(p.spot?.bend && p.tone === 'blow') && (inst.id === 'flauta' ? p.midi <= 93 && clima.scale.includes((p.midi - tonic + 120) % 12) : roles.some((r) => r(p.midi))))
  }, [inst, clima, tonic, bends])
  const names = useMemo(() => clima.bars.map((b) => nameOf(b, tonic, clima.bars[0]!)), [clima, tonic])
  const targets = useMemo(() => clima.bars.map((b) => {
    const role = rolesFor(clima, b, tonic)
    return [...new Set(plays.filter((p) => role(p.midi) === 'chord').map((p) => p.midi))]
  }), [clima, tonic, plays])

  const startTape = useRef(() => {})
  startTape.current = () => {
    if (!tape.current && mic && band.current) tape.current = new Tape(mic.context, mic.input, phones ? band.current.out : null, lag)
  }
  const start = useRef({ bpm, muted, phones, lag })
  start.current = { bpm, muted, phones, lag }
  useEffect(() => {
    if (failed || held) return
    let live = true
    let unwatch = () => {}
    let frame = 0
    let stopListening = () => {}
    const own = book.current = new Notebook()
    const trail = new Trail()
    const still = motionless()
    const { beatsPerBar } = clima
    const pulse = clima.pulse ?? 1
    let audio: AudioContext | null = null
    // Só a contagem é vigiada: no meio da música, recomeçar jogaria fora o que a pessoa já tocou.
    const stuck = () => {
      if (audio) kick(audio)
      if (tries.current++) return setFailed(true)
      setTake((n) => n + 1)
    }
    const opening = setTimeout(stuck, OPENING)
    void getAudio().then((context) => {
      clearTimeout(opening)
      if (!live) return
      audio = context
      const { bpm, muted, phones } = start.current
      const jam = new JamBand(context, { beats: clima.bars.length * beatsPerBar, beatsPerBar, pulse, chords: chordsOf(clima), style: clima.style }, tonic, bpm, { volume: phones ? VOLUME.phones : VOLUME.speaker, muted })
      band.current = jam
      if (wanted.current) startTape.current()
      let shownBar = -2
      let shownCount: number | null = 0
      let shownHeard = ''
      if (mic) {
        stopListening = mic.listen(inst, (r) => {
          const { lag } = start.current
          stage.current?.style.setProperty('--level', r.level.toFixed(2))
          const now = r.heard
          const at = jam.position - (LATENCY + lag) / jam.beat
          // As notas são guardadas em semínimas; o caderno mede silêncio em segundos.
          if (at > -0.5) own.push(at * jam.beat, midiOf(now), r.attack)
          const key = heardKey(now)
          if (key !== shownHeard) {
            shownHeard = key
            setHeard(now)
          }
        }, phones ? {} : { band: jam.out })
      }
      const tick = () => {
        frame = requestAnimationFrame(tick)
        const at = jam.position
        const now = at < 0 ? -1 : Math.floor(at / beatsPerBar + 0.0001)
        if (now !== shownBar) setBar(shownBar = now)
        const left = at < 0 ? Math.min(pulsesOf(clima), Math.ceil(-at / pulse)) : null
        if (left !== shownCount) setCount(shownCount = left)
        const cycle = clima.bars.length * beatsPerBar
        const hit = jam.hits.findLast((h) => h.who === 'batida' && h.when <= context.currentTime)
        drum.current?.style.setProperty('--turn', at < 0 ? '0' : ((at % cycle) / cycle).toFixed(4))
        if (!still) drum.current?.style.setProperty('--hit', hit ? (hit.gain * Math.exp(-(context.currentTime - hit.when) * 9)).toFixed(3) : '0')
        const first = Math.max(0, now - 2)
        const lanes: Lane[] = Array.from({ length: 6 }, (_, i) => first + i).map((b) => ({ from: b * beatsPerBar, to: (b + 1) * beatsPerBar, name: names[b % names.length]!, midis: targets[b % targets.length]! }))
        // O caderno guarda segundos no andamento de agora: mudar o andamento recomeça a contagem dele.
        const inBeats = (n: Played) => ({ midi: n.midi, from: n.from / jam.beat, to: n.to / jam.beat })
        if (canvas.current) trail.draw(canvas.current, { at, beatsPerBar, lanes, notes: [...past.current.slice(-40), ...own.notes.slice(-40).map(inBeats)], sounding: own.sounding && inBeats(own.sounding), hits: jam.hits, now: context.currentTime, judge: start.current.phones, still }, home.midi)
      }
      tick()
      // Acompanha quadro a quadro, como a tela: se os quadros param, o número também para.
      let drawn = jam.position
      const look = () => {
        drawn = jam.position
        if (drawn < 0) seen = requestAnimationFrame(look)
        else {
          tries.current = 0
          unwatch()
        }
      }
      let seen = requestAnimationFrame(look)
      const stopWatch = watchCount({ at: () => drawn, counting: () => drawn < 0, longest: beatsPerBar * jam.beat * 1000 + 3000, onStuck: stuck })
      unwatch = () => {
        cancelAnimationFrame(seen)
        stopWatch()
      }
    }).catch(() => {
      clearTimeout(opening)
      if (live) stuck()
    })
    return () => {
      live = false
      clearTimeout(opening)
      unwatch()
      cancelAnimationFrame(frame)
      stopListening()
      band.current?.stop()
      band.current = null
      void tape.current?.stop()
      tape.current = null
    }
  }, [mic, inst, clima, tonic, names, targets, home, take, failed, held])

  const retry = () => {
    tries.current = 0
    void getAudio().then(kick).catch(() => undefined)
    setFailed(false)
  }

  const turnPage = useCallback(() => {
    const long = band.current?.beat ?? 1
    book.current.close()
    past.current.push(...book.current.notes.map((n) => ({ midi: n.midi, from: n.from / long, to: n.to / long })))
    book.current.notes.length = 0
  }, [])
  const tempo = (next: number) => {
    turnPage()
    band.current?.setTempo(next)
    onTempo(next)
  }
  const toggle = (p: Player) => {
    const next = muted.includes(p) ? muted.filter((x) => x !== p) : [...muted, p]
    setMuted(next)
    const set = band.current?.muted
    set?.clear()
    next.forEach((x) => set?.add(x))
  }
  const record = () => {
    wanted.current = true
    setTaping(true)
    startTape.current()
  }
  const end = async () => {
    const jam = band.current
    if (!jam) return onLeave()
    const beats = Math.max(0, jam.position)
    turnPage()
    const summary = mic ? summarize(past.current, clima, tonic, beats) : null
    const recording = (await tape.current?.stop()) ?? null
    tape.current = null
    jam.close(clima.bars[0]!, tonic)
    band.current = null
    onEnd({ summary, seconds: beats * jam.beat, recording })
  }

  useEffect(() => {
    if (!open) return
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  }, [open])

  const at = Math.max(0, bar) % names.length
  const role = useMemo(() => rolesFor(clima, clima.bars[at]!, tonic), [clima, at, tonic])
  const lit = useMemo(() => heardPlays(inst, heard), [inst, heard])
  return (
    <main className="play jam-room free" ref={stage}>
      <header className="bar">
        <Back onClick={onLeave} />
        <h1 className="chip free-name">{clima.name} em {tuning.name}</h1>
        <span className="grow" />
        {mic && Tape.possible && !failed && (taping ? <span className="rec">Gravando</span> : <button className="quiet" onClick={record}><i className="rec-dot" aria-hidden="true" />Gravar</button>)}
        <button className="quiet" aria-expanded={open} onClick={() => setOpen(!open)}><Icon name="jam" />Banda</button>
        <button className="quiet" onClick={() => void end()}>Terminar</button>
      </header>
      {open && (
        <div className="band-panel" role="group" aria-label="Banda">
          <div className="band-who">
            {PLAYERS.map((p) => <button key={p.id} aria-pressed={!muted.includes(p.id)} onClick={() => toggle(p.id)}>{p.name}</button>)}
          </div>
          <Volumes />
          <Tempo bpm={bpm} pulse={clima.pulse ?? 1} onChange={tempo} />
        </div>
      )}
      <div className="jam-stage" onPointerDown={() => open && setOpen(false)}>
        <Drum surface={drum} marks={names} at={failed ? null : count === null ? at : -1} big={failed ? 'Parou' : count !== null ? String(count) : names[at]!}
          small={failed ? null : count !== null ? 'prepare-se' : names[(at + 1) % names.length] === names[at] ? 'continua' : `depois ${names[(at + 1) % names.length]}`} />
        <div className="jam-side">
          {failed && <Stopped onRetry={retry} />}
          <canvas ref={canvas} role="img" aria-label="As notas que você toca, passando sobre as notas de cada acorde" />
          {mic && !phones && count !== null && <p className="jam-tip" role="status">Sem fone, uso o primeiro segundo para separar a banda de você.</p>}
          <Marks inst={inst} plays={plays} role={role} lit={lit} home={home.midi} say={`Notas do acorde ${names[at]} acesas.`} />
        </div>
      </div>
    </main>
  )
}
