import { Back } from '../components/Back.tsx'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { bankReady } from '../audio/bank.ts'
import { getAudio } from '../audio/context.ts'
import { Guide } from '../audio/guide.ts'
import { ask } from '../coach/feedback.ts'
import { fitOf } from '../coach/reach.ts'
import { ALONE, Ensemble, type Company } from '../components/Ensemble.tsx'
import { Icon } from '../components/Icon.tsx'
import { InstrumentView } from '../components/InstrumentView.tsx'
import { TabStrip } from '../components/TabStrip.tsx'
import { companions, roundOf, secondFor } from '../music/duet.ts'
import { voicesOf } from '../music/instrument.ts'
import { barsOf, type Song } from '../music/song.ts'
import { go } from '../router.ts'
import { useStore } from '../store/store.tsx'
import { useWakeLock } from './wakelock.ts'

const SPEEDS = [0.4, 0.6, 0.8, 1]
/** Compassos de uma repetição. */
const PART = 4
const NOTHING: never[] = []
/** Quanto antes da próxima nota, em tempos, as mãos começam a se ajeitar. */
const LEAD = 0.75

interface Change {
  speed?: number
  company?: Company
  loop?: number | null
}

/** O app toca a música inteira no instrumento 3D, com as mãos no lugar: ver antes de fazer. */
export function WatchStage({ song }: { song: Song }) {
  const { instrument: inst, settings: { mix }, set } = useStore()
  useWakeLock()
  const { arrangement } = useMemo(() => fitOf(song, inst), [song, inst])
  const { notes, beatsPerBar } = arrangement
  const total = barsOf(arrangement)
  const end = total * beatsPerBar
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState(0.6)
  const [company, setCompany] = useState<Company>(ALONE)
  const [loop, setLoop] = useState<number | null>(null)
  const [index, setIndex] = useState(0)
  const [on, setOn] = useState(false)
  const [bar, setBar] = useState(0)
  const [soon, setSoon] = useState(false)
  const guide = useRef<Guide | null>(null)
  const track = useRef<HTMLOListElement>(null)
  const slider = useRef<HTMLInputElement>(null)
  const stage = useRef<HTMLElement>(null)

  const span = useCallback((part: number | null): [number, number] => (part === null ? [0, end] : [part * PART * beatsPerBar, Math.min(end, (part + 1) * PART * beatsPerBar)]), [end, beatsPerBar])

  const steady = useMemo(() => matchMedia('(prefers-reduced-motion: reduce)').matches, [])
  const show = useCallback((at: number, sounding: boolean) => {
    let i = notes.findLastIndex((n) => n.start <= at + 0.02)
    if (i < 0) i = 0
    const n = notes[i]!
    const then = notes[i + 1]
    // Com movimento reduzido, a fita troca de nota em vez de correr.
    track.current?.style.setProperty('--at', (steady ? n.start : at).toFixed(3))
    if (slider.current) {
      slider.current.value = String(at)
      slider.current.parentElement!.style.setProperty('--done', (at / end).toFixed(4))
    }
    setSoon(sounding && then !== undefined && then.start - at < Math.min(LEAD, (then.start - n.start) * 0.45))
    setIndex(i)
    setBar(Math.min(total - 1, Math.floor(at / beatsPerBar + 0.01)))
    // Um respiro entre notas iguais: sem ele, duas pareceriam uma só.
    setOn(sounding && at >= n.start - 0.02 && at < n.start + n.beats - Math.min(0.12, n.beats * 0.2))
  }, [notes, beatsPerBar, total, end, steady])

  /** Cada pedido de tocar ou parar vale mais que o anterior: o som que ainda carregava não começa sozinho. */
  const asked = useRef(0)
  const start = useCallback(async (from: number, next: Change = {}) => {
    const mine = ++asked.current
    const context = await getAudio()
    if (mine !== asked.current) return
    const who = next.company ?? company
    if (next.company || !guide.current) {
      guide.current?.pause()
      // Se alguém pausar durante a espera, o próximo toque monta o grupo novo, e não o de antes.
      guide.current = null
      const voices = companions(inst.id, 'melody', { ...arrangement, melody: arrangement.notes, second: secondFor(song, arrangement) }, who)
      // Cada parceiro com a gravação do próprio instrumento.
      await Promise.all([...new Set(voices.map((v) => v.of))].map((id) => id && bankReady(id, 5000)))
      if (mine !== asked.current) return
      guide.current = new Guide(context, { ...arrangement, voices, ...(song.pulse ? { pulse: song.pulse } : {}) })
    }
    guide.current.mix(mix)
    const [a, b] = span(next.loop === undefined ? loop : next.loop)
    guide.current.play(from >= b - 0.05 || from < a ? a : from, b, song.bpm * (next.speed ?? speed), who.band)
    setPlaying(true)
  }, [arrangement, song, span, loop, speed, company, mix, inst])

  const pause = useCallback(() => {
    asked.current++
    guide.current?.pause()
    setPlaying(false)
    setOn(false)
  }, [])
  useEffect(() => () => {
    asked.current++
    guide.current?.pause()
    guide.current = null
  }, [arrangement])

  useEffect(() => {
    if (!playing) return
    let frame = 0
    const tick = () => {
      const g = guide.current
      if (g?.done) {
        if (loop !== null) void start(span(loop)[0])
        else {
          pause()
          show(end - 0.01, false)
          return
        }
      } else if (g) show(g.position, true)
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [playing, loop, start, span, pause, show, end])

  const place = () => Number(slider.current?.value ?? 0)
  const finish = () => {
    pause()
    if (loop !== null) setLoop(null)
    show(end - 0.01, false)
  }
  const jump = (to: number) => {
    if (playing && to >= end - 0.06) return finish()
    const at = Math.max(0, Math.min(end - 0.01, to))
    show(at, false)
    // O trecho repetido acompanha quem anda para fora dele.
    const part = loop === null ? null : Math.floor(at / beatsPerBar / PART + 0.001)
    if (part !== loop) setLoop(part)
    if (playing) void start(at, { loop: part })
  }
  /** Um compasso para trás ou para a frente. */
  const walk = (by: -1 | 1) => {
    // Do último compasso, avançar termina a música em vez de recomeçar.
    if (by > 0 && playing && Math.floor(place() / beatsPerBar + 0.05) + 1 >= total) return finish()
    jump((by < 0 ? Math.ceil(place() / beatsPerBar - 0.05) - 1 : Math.floor(place() / beatsPerBar + 0.05) + 1) * beatsPerBar)
  }
  const moves = useRef(walk)
  moves.current = walk
  const change = (next: Change) => {
    if (next.speed !== undefined) setSpeed(next.speed)
    if (next.company) {
      setCompany(next.company)
      // Parado, a próxima vez que tocar já monta o grupo novo.
      if (!playing) guide.current = null
    }
    if (next.loop !== undefined) setLoop(next.loop)
    if (next.loop != null && !playing) show(span(next.loop)[0], false)
    if (playing) void start(place(), next)
  }
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.target !== slider.current && e.target instanceof HTMLElement && e.target.closest('input, select, dialog')) return
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault()
        return moves.current(e.key === 'ArrowLeft' ? -1 : 1)
      }
      if (e.key !== ' ' || (e.target instanceof HTMLElement && e.target.closest('button, a'))) return
      e.preventDefault()
      if (playing) pause()
      else void start(place())
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  }, [playing, pause, start])

  const note = notes[index]!
  const lit = useMemo(() => (on ? voicesOf(note) : NOTHING), [on, note])
  const say = ask(inst, note)
  const [from, to] = span(loop)
  return (
    // Um clique do mouse não prende o espaço no botão: ele continua tocando e pausando.
    <main className="play watch" ref={stage} onClick={(e) => { if (e.detail > 0 && e.target instanceof Element) e.target.closest<HTMLElement>('button:not([aria-expanded])')?.blur() }}>
      <header className="bar">
        <Back />
        <span className="chip">{song.title}</span>
        <span className="grow" />
        <button className="primary" onClick={() => go(`musica/${song.id}/learn`)}>Agora eu toco</button>
      </header>
      <TabStrip notes={notes} index={index} beatsPerBar={beatsPerBar} bars={total} track={track} />
      <p className="say"><span key={index} data-tone={note.tone}>{say}</span></p>
      <div className="harp-big">
        <InstrumentView big player inst={inst} lit={lit} held={note} next={soon ? notes[index + 1] : undefined} say={playing ? '' : say} />
      </div>
      <footer className="transport">
        <div className="seek" style={{ '--bars': total, '--group': PART, '--from': from / end, '--to': to / end } as React.CSSProperties}>
          <i className={loop === null ? '' : 'looped'} aria-hidden="true" />
          <input ref={slider} type="range" min={0} max={end - 0.01} step={0.01} defaultValue={0} aria-label="Posição na música" aria-valuetext={`Compasso ${bar + 1} de ${total}`} onChange={(e) => jump(Number(e.target.value))} />
        </div>
        <div className="transport-row">
          <div className="transport-keys">
            <button className="round" aria-label="Um compasso para trás" onClick={() => walk(-1)}><Icon name="rewind" fill /></button>
            <button className="round big" aria-label={playing ? 'Pausar' : 'Tocar'} onClick={() => (playing ? pause() : void start(place()))}><Icon name={playing ? 'pause' : 'play'} fill /></button>
            <button className="round" aria-label="Um compasso para a frente" onClick={() => walk(1)}><Icon name="forward" fill /></button>
            <span className="transport-bar"><span>Compasso </span><b>{bar + 1}</b> de {total}</span>
          </div>
          <div className="transport-speed">
            <div className="segmented" role="group" aria-label="Velocidade">
              {SPEEDS.map((s) => <button key={s} aria-pressed={speed === s} onClick={() => change({ speed: s })}>{s * 100}%</button>)}
            </div>
            <span className="transport-bpm">{Math.round(song.bpm * speed)} por minuto</span>
          </div>
          <div className="transport-extra">
            <button className="chip-button" aria-pressed={loop !== null} onClick={() => change({ loop: loop === null ? Math.floor(bar / PART) : null })}><Icon name="repeat" /><span>Repetir trecho</span></button>
            <Ensemble
              inst={inst.id} value={company} mix={mix} chords={arrangement.chords.length > 0} round={roundOf(song.id) !== null}
              onChange={(next) => change({ company: next })} onMix={(next) => { set({ mix: next }); guide.current?.mix(next) }}
            />
          </div>
        </div>
      </footer>
    </main>
  )
}
