import { useCallback, useEffect, useRef, useState } from 'react'
import type { Microphone } from '../audio/microphone.ts'
import { fadeOut, room } from '../audio/room.ts'
import { Icon } from '../components/Icon.tsx'
import { Prop } from '../components/Prop.tsx'
import { INSTRUMENTS, playOf, range, usesFlats, type Instrument } from '../music/instrument.ts'
import { midiToFreq, noteName } from '../music/notes.ts'
import { MicGate } from '../practice/mic.tsx'
import { advice, centreOf, centsFrom, hold, IN_TUNE, lengthOf, Needle, pitchOf, refine, SPAN, verdictOf, wobble, type LongNote } from '../practice/tuning.ts'
import { useWakeLock } from '../practice/wakelock.ts'
import { back } from '../router.ts'
import { usePracticeClock, useStore } from '../store/store.tsx'
import './tools.css'

const KEY = 'folego:afinador'
const LOWEST_A = 436
const HIGHEST_A = 446
/** De quanto em quanto tempo a altura é medida de novo. */
const EVERY_MS = 45
/** Depois do silêncio, a última leitura fica na tela: dá tempo de tirar o instrumento da boca e olhar. */
const KEEP_MS = 1800
const FORK_SECONDS = 3.4

interface Saved { a4: number; best: Partial<Record<Instrument['id'], number>> }

function readSaved(): Saved {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Saved | null
    if (s && s.a4 >= LOWEST_A && s.a4 <= HIGHEST_A && typeof s.best === 'object') return s
  } catch { /* Gravação estragada: começa do padrão. */ }
  return { a4: 440, best: {} }
}

/** O som de um diapasão: quase puro, com um fio de harmônicos para sair no alto-falante do celular. */
function fork(context: AudioContext, hz: number): GainNode {
  const all = context.createGain()
  all.connect(room(context))
  const now = context.currentTime + 0.03
  for (const [times, level, long] of [[1, 0.26, FORK_SECONDS], [2, 0.075, 2], [3, 0.035, 1.2]] as const) {
    const osc = context.createOscillator()
    osc.frequency.value = hz * times
    const amp = context.createGain()
    amp.gain.setValueAtTime(0, now)
    amp.gain.linearRampToValueAtTime(level, now + 0.012)
    amp.gain.setTargetAtTime(0, now + 0.05, long / 3.4)
    osc.connect(amp).connect(all)
    osc.start(now)
    osc.stop(now + FORK_SECONDS + 0.4)
  }
  return all
}

/** Ângulo do ponteiro: meio semitom de cada lado ocupa quase todo o arco. */
const OPEN = 58
const turn = (cents: number) => (Math.max(-50, Math.min(50, cents)) / 50) * OPEN
const point = (degrees: number, r: number) => {
  const a = ((degrees - 90) * Math.PI) / 180
  return `${(500 + r * Math.cos(a)).toFixed(1)} ${(500 + r * Math.sin(a)).toFixed(1)}`
}
const arc = (from: number, to: number, r: number) => `M${point(turn(from), r)}A${r} ${r} 0 0 1 ${point(turn(to), r)}`
const TICKS = Array.from({ length: 21 }, (_, i) => i * 5 - 50)

type Shown = { midi: number; cents: number; live: boolean } | null

export function Tuner() {
  return <MicGate>{(mic) => <Open mic={mic} />}</MicGate>
}

function Open({ mic }: { mic: Microphone }) {
  useWakeLock()
  const { instrument: inst, settings } = useStore()
  const [mode, setMode] = useState<'afinar' | 'longa'>('afinar')
  const [saved, setSaved] = useState(readSaved)
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(saved)) } catch { /* Sem espaço, só não lembra. */ } }, [saved])
  const tuning = mode === 'afinar'
  return (
    <main className="play tool tuner">
      <header className="bar">
        <button className="round" aria-label="Voltar" onClick={back}><Icon name="close" /></button>
        <h1 className="chip">Afinador</h1>
        <span className="grow" />
        <div className="segmented" role="group" aria-label="O que treinar">
          <button aria-pressed={tuning} onClick={() => setMode('afinar')}>Afinar</button>
          <button aria-pressed={!tuning} onClick={() => setMode('longa')}>Nota longa</button>
        </div>
      </header>
      {tuning
        ? <Dial mic={mic} inst={inst} a4={saved.a4} phones={settings.headphones} onA4={(a4) => setSaved({ ...saved, a4 })} />
        : <Long mic={mic} inst={inst} a4={saved.a4} best={saved.best[inst.id] ?? 0} onBest={(n) => setSaved((s) => ({ ...s, best: { ...s.best, [inst.id]: n } }))} />}
    </main>
  )
}

/** Ouve sem parar e devolve a altura exata, com a leitura que o resto do app já usa para saber a nota. */
function usePitch(mic: Microphone, inst: Instrument, a4: number, each: (midi: number | null, cents: number, level: number, now: number) => void) {
  const latest = useRef(each)
  latest.current = each
  useEffect(() => {
    let measured = 0
    let last: { midi: number; cents: number } | null = null
    return mic.listen(inst, (r) => {
      const now = performance.now()
      const h = r.heard
      const midi = h.kind === 'note' || h.kind === 'bend' || h.kind === 'over' ? h.midi : null
      if (midi === null) last = null
      else if (now - measured > EVERY_MS || last?.midi !== midi) {
        measured = now
        const rough = midiToFreq(midi + (h as { cents: number }).cents / 100)
        const hz = refine(mic.snapshot().subarray(-SPAN), mic.sampleRate, rough)
        // Medida que discorda da leitura grossa pegou o fim da nota anterior.
        if (hz && Math.abs(1200 * Math.log2(hz / rough)) < 60) last = { midi, cents: centsFrom(hz, midi, a4) }
      }
      latest.current(last ? midi : null, last?.cents ?? 0, r.level, now)
    })
  }, [mic, inst, a4])
}

/** Como achar a nota no instrumento: o furo na gaita, a letra nos outros. */
function where(inst: Instrument, midi: number): string {
  const play = playOf(inst, midi)
  const { letter } = noteName(midi, usesFlats(inst))
  const octave = `${letter}${Math.floor(midi / 12) - 1}`
  return inst.id === 'gaita' && play?.spot ? `furo ${play.spot.hole} ${play.spot.dir === 'blow' ? 'soprado' : 'aspirado'}` : octave
}

function Dial({ mic, inst, a4, phones, onA4 }: { mic: Microphone; inst: Instrument; a4: number; phones: boolean; onA4: (a4: number) => void }) {
  const stage = useRef<HTMLDivElement>(null)
  const hand = useRef<SVGGElement>(null)
  const needle = useRef(new Needle())
  const heardAt = useRef(0)
  const drawn = useRef({ at: 0, written: 0 })
  const [shown, setShown] = useState<Shown>(null)
  const flats = usesFlats(inst)
  const [low, high] = range(inst)
  const [ref, setRef] = useState(() => (inst.id === 'flauta' ? 81 : inst.id === 'gaita' ? inst.harp.notes.find((n) => n.hole === 4 && n.dir === 'blow')!.midi : 69))
  const [sounding, setSounding] = useState(false)
  const tone = useRef<{ node: GainNode; timer: ReturnType<typeof setTimeout> } | null>(null)

  usePitch(mic, inst, a4, (midi, cents, level, now) => {
    const n = needle.current
    if (midi !== null) {
      n.push(midi, cents)
      heardAt.current = now
    }
    const quiet = now - heardAt.current
    const gone = heardAt.current === 0 || quiet > KEEP_MS
    const angle = n.step((now - drawn.current.at) / 1000, gone ? 0 : n.reading ?? 0)
    drawn.current.at = now
    stage.current?.style.setProperty('--level', level.toFixed(2))
    hand.current?.setAttribute('transform', `rotate(${turn(angle).toFixed(2)} 500 500)`)
    // O número muda no máximo oito vezes por segundo: mais do que isso não se lê.
    if (now - drawn.current.written < 125) return
    drawn.current.written = now
    const live = quiet < 250
    setShown((old) => {
      if (gone) return null
      const next = { midi: midi ?? old?.midi ?? 0, cents: Math.round(n.reading ?? 0), live }
      if (!next.midi) return null
      return old && old.midi === next.midi && old.cents === next.cents && old.live === live ? old : next
    })
  })

  const silence = useCallback(() => {
    if (!tone.current) return
    clearTimeout(tone.current.timer)
    fadeOut(mic.context, tone.current.node)
    tone.current = null
    mic.mute(phones ? 0 : 350)
    setSounding(false)
  }, [mic, phones])
  useEffect(() => silence, [silence])
  const sound = (midi: number) => {
    silence()
    // Sem fone, o alto-falante entraria no microfone e a agulha mostraria o app, não a pessoa.
    if (!phones) mic.mute(FORK_SECONDS * 1000 + 350)
    const node = fork(mic.context, (midiToFreq(midi) * a4) / 440)
    tone.current = { node, timer: setTimeout(silence, FORK_SECONDS * 1000) }
    setSounding(true)
  }
  const move = (by: number) => {
    const next = Math.max(low, Math.min(high, ref + by))
    setRef(next)
    if (sounding) sound(next)
  }

  const pitch = shown && pitchOf(shown.cents)
  const name = shown && noteName(shown.midi, flats).name
  const said = useSteady(shown?.live && pitch ? `${name}, ${advice(inst.id, pitch)}` : '')
  return (
    <div className={`dial-room ${shown && !shown.live ? 'fading' : ''}`} data-pitch={pitch ?? 'none'} ref={stage}>
      <div className="dial">
        <svg viewBox="100 40 800 520" aria-hidden="true">
          <path className="dial-arc" d={arc(-50, 50, 440)} />
          <path className="dial-good" d={arc(-IN_TUNE, IN_TUNE, 440)} />
          {TICKS.map((t) => <path key={t} className={t === 0 ? 'zero' : t % 10 === 0 ? 'long' : ''} d={`M${point(turn(t), t === 0 ? 392 : t % 10 === 0 ? 404 : 412)}L${point(turn(t), 424)}`} />)}
          <text x={point(turn(-50), 352).split(' ')[0]} y={point(turn(-50), 352).split(' ')[1]}>−50</text>
          <text x={point(turn(50), 352).split(' ')[0]} y={point(turn(50), 352).split(' ')[1]}>+50</text>
          <g ref={hand} className="dial-hand"><path d="M491 226L497.5 74Q500 68 502.5 74L509 226A9 9 0 0 1 491 226Z" /></g>
        </svg>
        <div className="dial-note">
          {shown ? <><strong>{name!.replace(/[♯♭]/, '')}{/[♯♭]/.test(name!) && <sup>{name!.at(-1)}</sup>}</strong><small>{where(inst, shown.midi)}</small></>
            : <Prop of="limpa" />}
        </div>
      </div>
      <div className="dial-side">
        <div className="dial-say" aria-hidden="true">
          {shown ? <><b>{shown.cents > 0 ? '+' : shown.cents < 0 ? '−' : ''}{Math.abs(shown.cents)}</b><p>{advice(inst.id, pitch!)}</p></>
            : <p>{sounding ? 'Escute e procure a mesma altura.' : `Toque uma nota longa ${INSTRUMENTS[inst.id].on}.`}</p>}
        </div>
        <p className="unseen" role="status">{said}</p>
        <div className="reference" role="group" aria-label="Nota de referência">
          <button className="round" aria-label="Nota mais grave" disabled={ref <= low} onClick={() => move(-1)}><Icon name="next" /></button>
          <button className="quiet big" aria-pressed={sounding} aria-label={`${sounding ? 'Parar' : 'Ouvir'} ${noteName(ref, flats).name} ${Math.floor(ref / 12) - 1}${inst.id === 'gaita' && playOf(inst, ref) ? `, ${where(inst, ref)}` : ''}`} onClick={() => (sounding ? silence() : sound(ref))}>
            <Icon name={sounding ? 'pause' : 'sound'} fill />{noteName(ref, flats).name} <small>{Math.floor(ref / 12) - 1}</small>
          </button>
          <button className="round" aria-label="Nota mais aguda" disabled={ref >= high} onClick={() => move(1)}><Icon name="next" /></button>
        </div>
        <label className="a4"><span>Lá em</span>
          <select value={a4} onChange={(e) => onA4(Number(e.target.value))}>
            {Array.from({ length: HIGHEST_A - LOWEST_A + 1 }, (_, i) => LOWEST_A + i).map((n) => <option key={n} value={n}>{n} Hz</option>)}
          </select>
        </label>
      </div>
    </div>
  )
}

/** O leitor de tela só fala o que ficou parado por um segundo; cada tremida da agulha viraria uma frase. */
function useSteady(text: string): string {
  const [said, setSaid] = useState('')
  useEffect(() => {
    if (!text) return
    const id = setTimeout(() => setSaid(text), 1000)
    return () => clearTimeout(id)
  }, [text])
  return said
}

/** Segundos de traço visíveis. */
const WINDOW = 10
/** Nota mais curta que isto é um esbarrão: não vira tentativa. */
const TRY = 1
const STEADY = 12
const seconds = (n: number) => n.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

function Long({ mic, inst, a4, best, onBest }: { mic: Microphone; inst: Instrument; a4: number; best: number; onBest: (seconds: number) => void }) {
  usePracticeClock(false)
  const canvas = useRef<HTMLCanvasElement>(null)
  const counter = useRef<HTMLElement>(null)
  const note = useRef<LongNote | null>(null)
  /** Tudo o que soou nos últimos segundos, uma lista por nota. */
  const past = useRef<LongNote[]>([])
  const [last, setLast] = useState<{ midi: number; long: number; swing: number | null; record: boolean } | null>(null)
  const [playing, setPlaying] = useState<number | null>(null)

  usePitch(mic, inst, a4, (midi, cents, _, ms) => {
    const now = ms / 1000
    const { note: next, ended } = hold(note.current, now, midi, cents)
    if (next !== note.current && next && next.from !== note.current?.from) past.current.push(next)
    else if (next) past.current[past.current.length - 1] = next
    note.current = next
    past.current = past.current.filter((n) => now - n.to < WINDOW)
    if (ended && lengthOf(ended) >= TRY) {
      const [long, swing] = [lengthOf(ended), wobble(ended)]
      const record = swing !== null && swing <= STEADY && long > best
      if (record) onBest(Math.floor(long * 10) / 10)
      setLast({ midi: ended.midi, long, swing, record })
    }
    const held = next && lengthOf(next) > 0.3 ? next : null
    setPlaying(held?.midi ?? null)
    if (held && counter.current) counter.current.textContent = seconds(lengthOf(held))
    draw(canvas.current!, past.current, now)
  })

  const midi = playing ?? last?.midi
  const swing = last?.swing
  return (
    <div className="long-room">
      <div className="long-top">
        <p className="long-note" data-live={playing !== null}>{midi === undefined ? '' : noteName(midi, usesFlats(inst)).name}</p>
        <p className="long-count"><strong ref={counter}>{playing === null ? seconds(last?.long ?? 0) : ''}</strong><span>segundos</span></p>
        <p className="long-best">{best ? <><strong>{seconds(best)}</strong><span>sua melhor nota firme</span></> : ''}</p>
      </div>
      <canvas ref={canvas} role="img" aria-label="Traço da altura da nota nos últimos dez segundos" />
      <p className="long-say" role="status">
        {playing !== null ? 'Segure sem deixar o traço sair da faixa.'
          : last ? `${last.record ? 'Sua melhor até agora! ' : ''}${verdictOf(last.long, last.swing)}${swing != null && last.long >= 2 ? ` Variou ${swing} ${swing === 1 ? 'cent' : 'cents'} para cada lado.` : ''}`
            : `Encha a barriga de ar e segure uma nota ${INSTRUMENTS[inst.id].on}.`}
      </p>
    </div>
  )
}

/** Papel que corre: o agora fica na direita. A faixa do meio é onde a nota soa firme. */
function draw(canvas: HTMLCanvasElement, notes: LongNote[], now: number) {
  const { clientWidth: w, clientHeight: h } = canvas
  const scale = devicePixelRatio || 1
  if (canvas.width !== Math.round(w * scale) || canvas.height !== Math.round(h * scale)) {
    canvas.width = Math.round(w * scale)
    canvas.height = Math.round(h * scale)
  }
  const g = canvas.getContext('2d')!
  const css = getComputedStyle(canvas)
  const [ink, ok, line] = ['--ink', '--ok', '--fill-2'].map((v) => css.getPropertyValue(v))
  g.setTransform(scale, 0, 0, scale, 0, 0)
  g.clearRect(0, 0, w, h)
  const y = (cents: number) => h / 2 - (Math.max(-50, Math.min(50, cents)) / 50) * (h / 2 - 6)
  const right = w - 18
  const x = (at: number) => right - ((now - at) / WINDOW) * right
  g.globalAlpha = 0.16
  g.fillStyle = ok!
  g.fillRect(0, y(IN_TUNE), w, y(-IN_TUNE) - y(IN_TUNE))
  g.globalAlpha = 1
  g.fillStyle = line!
  for (let s = Math.ceil(now - WINDOW); s <= now; s++) g.fillRect(Math.round(x(s)), 0, 1, h)
  g.lineWidth = Math.min(9, Math.max(4, h * 0.022))
  g.lineJoin = g.lineCap = 'round'
  for (const n of notes) {
    // Média de poucos pontos: o traço mostra o sopro, não o erro da medida.
    const centre = centreOf(n)
    const smooth = n.trace.map((p, i) => {
      const near = n.trace.slice(Math.max(0, i - 2), i + 3)
      return { at: p.at, cents: near.reduce((sum, q) => sum + q.cents, 0) / near.length - centre }
    })
    for (let i = 1; i < smooth.length; i++) {
      const [a, b] = [smooth[i - 1]!, smooth[i]!]
      if (x(b.at) < 0) continue
      g.strokeStyle = Math.abs(b.cents) <= IN_TUNE ? ok! : ink!
      g.beginPath()
      g.moveTo(x(a.at), y(a.cents))
      g.lineTo(x(b.at), y(b.cents))
      g.stroke()
    }
    const tip = smooth.at(-1)
    if (tip && now - n.to < 0.12) {
      g.fillStyle = ink!
      g.beginPath()
      g.arc(x(tip.at), y(tip.cents), g.lineWidth * 1.7, 0, 7)
      g.fill()
    }
  }
}
