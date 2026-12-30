import { Back } from '../components/Back.tsx'
import { Volumes } from '../components/Volumes.tsx'
import { useCallback, useEffect, useRef, useState } from 'react'
import { getAudio } from '../audio/context.ts'
import { fadeOut, room } from '../audio/room.ts'
import { click } from '../audio/synth.ts'
import { Icon } from '../components/Icon.tsx'
import { Pendulum } from '../components/Pendulum.tsx'
import { Tip } from '../components/Tip.tsx'
import { clampTempo, FASTEST, Pulse, SLOWEST, tapTempo, TAP_GAP_MS, tempoName, type Accent } from '../practice/pulse.ts'
import { useWakeLock } from '../practice/wakelock.ts'
import './tools.css'

interface Setup {
  bpm: number
  accents: Accent[]
  parts: number
}

const KEY = 'folego:metronomo'
const METERS = [1, 2, 3, 4, 5, 6, 7]
const PARTS = [
  { parts: 1, name: 'Só a batida' },
  { parts: 2, name: '2 por batida, colcheias' },
  { parts: 3, name: '3 por batida, tercinas' },
  { parts: 4, name: '4 por batida, semicolcheias' },
]
const NEXT: Record<Accent, Accent> = { strong: 'normal', normal: 'mute', mute: 'strong' }
const ACCENT_NAME: Record<Accent, string> = { strong: 'forte', normal: 'normal', mute: 'muda' }
/** Volume de cada subdivisão, em relação à batida. */
const SOFT = 0.34

const accentsFor = (beats: number): Accent[] => Array.from({ length: beats }, (_, i) => (i === 0 && beats > 1 ? 'strong' : 'normal'))

function readSetup(): Setup {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Setup | null
    if (s && Number.isFinite(s.bpm) && METERS.includes(s.accents?.length) && s.accents.every((a) => a in NEXT) && PARTS.some((p) => p.parts === s.parts)) return { ...s, bpm: clampTempo(s.bpm) }
  } catch { /* Gravação estragada: começa do padrão. */ }
  return { bpm: 80, accents: accentsFor(4), parts: 1 }
}

/** Uma figura por parte, ligadas pelas barras: é assim que a subdivisão aparece na partitura. */
function Figure({ parts }: { parts: number }) {
  const xs = Array.from({ length: parts }, (_, i) => 24 - (parts - 1) * 6 + i * 12)
  const [first, last] = [xs[0]! + 3.6, xs.at(-1)! + 3.6]
  return (
    <svg className="figure" viewBox="0 0 48 34" aria-hidden="true">
      {xs.map((x) => <g key={x}><ellipse cx={x} cy="28" rx="4.4" ry="3.3" transform={`rotate(-20 ${x} 28)`} /><path d={`M${x + 3.6} 27V8`} /></g>)}
      {parts > 1 && <path className="beam" d={`M${first - 0.8} 9H${last + 0.8}`} />}
      {parts === 4 && <path className="beam" d={`M${first - 0.8} 15H${last + 0.8}`} />}
      {parts === 3 && <text x="27.6" y="5.6">3</text>}
    </svg>
  )
}

/** Segurar o botão anda sozinho, cada vez mais depressa. */
function Step({ by, name, onStep, children }: { by: number; name: string; onStep: (by: number) => void; children: React.ReactNode }) {
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const held = useRef(false)
  const stop = () => clearTimeout(timer.current)
  useEffect(() => stop, [])
  const down = () => {
    held.current = false
    const repeat = (wait: number) => {
      timer.current = setTimeout(() => {
        held.current = true
        onStep(by)
        repeat(Math.max(38, wait * 0.86))
      }, wait)
    }
    stop()
    timer.current = setTimeout(() => repeat(120), 350)
  }
  return (
    <button className="round step" aria-label={name} onPointerDown={down} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop}
      onClick={() => { if (!held.current) onStep(by); held.current = false }}>{children}</button>
  )
}

export function Metronome() {
  const [setup, setSetup] = useState(readSetup)
  const [running, setRunning] = useState(false)
  const { bpm, accents, parts } = setup
  const latest = useRef(setup)
  latest.current = setup
  const pulse = useRef<Pulse | null>(null)
  const out = useRef<{ all: GainNode; soft: GainNode; context: AudioContext } | null>(null)
  const beats = useRef<HTMLOListElement>(null)
  const wanted = useRef(false)
  const taps = useRef<number[]>([])
  const [tapped, setTapped] = useState(0)
  useWakeLock(running)

  useEffect(() => {
    pulse.current?.set(setup)
    try { localStorage.setItem(KEY, JSON.stringify(setup)) } catch { /* Sem espaço, só não lembra. */ }
  }, [setup])

  const stop = useCallback(() => {
    wanted.current = false
    pulse.current?.stop()
    pulse.current = null
    // Os cliques já marcados não podem soar depois da parada.
    if (out.current) fadeOut(out.current.context, out.current.all)
    out.current = null
    setRunning(false)
  }, [])
  const start = useCallback(async () => {
    wanted.current = true
    setRunning(true)
    const context = await getAudio()
    if (!wanted.current || pulse.current) return
    const all = context.createGain()
    all.connect(room(context))
    const soft = context.createGain()
    soft.gain.value = SOFT
    soft.connect(all)
    out.current = { all, soft, context }
    pulse.current = new Pulse(context, latest.current, (when, sound) => click(context, when, sound === 'strong', sound === 'soft' ? soft : all))
    pulse.current.start()
  }, [])
  useEffect(() => stop, [stop])
  const toggle = useCallback(() => (wanted.current ? stop() : void start()), [start, stop])

  const step = useCallback((by: number) => setSetup((s) => ({ ...s, bpm: clampTempo(s.bpm + by) })), [])
  const tap = useCallback(() => {
    const now = performance.now()
    if (now - (taps.current.at(-1) ?? 0) > TAP_GAP_MS) taps.current = []
    taps.current = [...taps.current.slice(-8), now]
    setTapped(taps.current.length)
    const found = tapTempo(taps.current)
    if (found) setSetup((s) => ({ ...s, bpm: found }))
  }, [])
  // A contagem de toques some quando a pessoa para de bater.
  useEffect(() => {
    if (!tapped) return
    const id = setTimeout(() => setTapped(0), TAP_GAP_MS)
    return () => clearTimeout(id)
  }, [tapped])

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      const on = e.target as HTMLElement
      if (e.key.toLowerCase() === 't' && !e.repeat) tap()
      else if (on.matches('input')) return
      else if (e.key === 'ArrowUp' || e.key === 'ArrowRight') step(e.shiftKey ? 10 : 1)
      else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') step(e.shiftKey ? -10 : -1)
      // Num botão focado, o espaço é do botão.
      else if (e.key === ' ' && !on.matches('button, a') && !e.repeat) toggle()
      else return
      e.preventDefault()
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  }, [step, tap, toggle])

  // As luzes leem a mesma hora que o som, a cada quadro.
  useEffect(() => {
    if (!running) return
    const list = beats.current!
    let frame = 0
    let shown = -1
    const tick = () => {
      const at = pulse.current?.at ?? -1
      const beat = Math.floor(at + 0.001)
      if (beat >= 0) {
        if (beat !== shown) {
          shown = beat
          const now = beat % list.children.length
          ;[...list.children].forEach((li, i) => li.classList.toggle('now', i === now))
        }
        list.style.setProperty('--glow', Math.max(0, 1 - (at - beat) * 1.6).toFixed(2))
      }
      frame = requestAnimationFrame(tick)
    }
    tick()
    return () => {
      cancelAnimationFrame(frame)
      for (const li of list.children) li.classList.remove('now')
    }
  }, [running])
  const at = useCallback(() => pulse.current?.at ?? null, [])

  return (
    <main className="play tool metronome" data-on={running}>
      <header className="bar">
        <Back />
        <h1 className="chip">Metrônomo</h1>
      </header>
      <div className="metro">
        <Pendulum bpm={bpm} at={at} />
        <div className="metro-face">
          <div className="metro-bpm">
            <Step by={-1} name="Mais devagar" onStep={step}><i className="minus" aria-hidden="true" /></Step>
            <p><strong>{bpm}</strong><span>bpm, {tempoName(bpm)}</span></p>
            <Step by={1} name="Mais rápido" onStep={step}><Icon name="plus" /></Step>
          </div>
          <div className="metro-seek" style={{ '--part': (bpm - SLOWEST) / (FASTEST - SLOWEST) } as React.CSSProperties}>
            <input type="range" min={SLOWEST} max={FASTEST} value={bpm} aria-label="Andamento" aria-valuetext={`${bpm} batidas por minuto, ${tempoName(bpm)}`}
              onChange={(e) => setSetup({ ...setup, bpm: Number(e.target.value) })} />
          </div>
          <ol className="metro-beats" ref={beats} aria-label="Batidas do compasso">
            {accents.map((a, i) => (
              <li key={i}><button className={a} aria-label={`Batida ${i + 1}, ${ACCENT_NAME[a]}. Trocar.`}
                onClick={() => setSetup({ ...setup, accents: accents.map((b, k) => (k === i ? NEXT[b] : b)) })}><i /></button></li>
            ))}
          </ol>
          <p className="metro-hint">Toque em uma batida para deixar forte, normal ou muda.</p>
          <div className="metro-go">
            <button className="primary" onClick={toggle}><Icon name={running ? 'pause' : 'play'} fill />{running ? 'Parar' : 'Começar'}</button>
            <Tip text="Bata no ritmo da música"><button className="quiet big" onPointerDown={(e) => { if (e.button === 0) tap() }} onKeyDown={(e) => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); tap() } }}>
              <Icon name="tap" />{tapped === 1 ? 'De novo' : tapped > 1 ? `${tapped} toques` : 'Achar batendo'}</button></Tip>
          </div>
          <Volumes only="click" />
          <div className="metro-set">
            <div role="group" aria-label="Compasso"><span aria-hidden="true">Compasso</span><div className="segmented">
              {METERS.map((n) => <button key={n} aria-pressed={n === accents.length} aria-label={n === 1 ? '1 tempo, sem acento' : `${n} tempos`} onClick={() => setSetup({ ...setup, accents: accentsFor(n) })}>{n}</button>)}
            </div></div>
            <div role="group" aria-label="Subdivisão"><span aria-hidden="true">Subdivisão</span><div className="segmented">
              {PARTS.map((p) => <button key={p.parts} aria-pressed={p.parts === parts} aria-label={p.name} onClick={() => setSetup({ ...setup, parts: p.parts })}><Figure parts={p.parts} /></button>)}
            </div></div>
          </div>
        </div>
      </div>
    </main>
  )
}
