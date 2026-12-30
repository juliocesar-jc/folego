import { useCallback, useEffect, useRef, useState } from 'react'
import { latencyOf } from '../audio/context.ts'
import { cue } from '../audio/cues.ts'
import { gateFor } from '../audio/listener.ts'
import type { Microphone } from '../audio/microphone.ts'
import { fadeOut, room } from '../audio/room.ts'
import { click } from '../audio/synth.ts'
import { Icon } from '../components/Icon.tsx'
import { range, type Instrument } from '../music/instrument.ts'
import { useStore } from '../store/store.tsx'
import { detailAttacks, findAttacks, measureAttacks, sayAttacks, SYLLABLE, verdictOf, type Articulation, type Attack, type Grid } from './attacks.ts'
import { drawAttacks } from './draw.ts'
import { useMarks } from './useMarks.ts'
import { Paper } from './paper.ts'
import { Stepper } from './Stepper.tsx'
import type { Point, Puff } from './voice.ts'
import { useEar, useFrame } from './useEar.ts'

interface Props {
  mic: Microphone
  inst: Instrument
  onTry?: (a: Articulation | null) => void
}

const BEATS = 8
const LEAD = 4
const SLOWEST = 50
const FASTEST = 160
/** O clique durante as notas, sem fone: o bastante para seguir, pouco para o microfone. */
const LOW = 0.4
/** Quanto esperar pela última nota chegar ao microfone, em segundos. */
const TAIL = 0.3

interface Take {
  grid: Grid
  puffs: Puff[]
  points: Point[]
  clicks: GainNode
}

export function AttackStage({ mic, inst, onTry }: Props) {
  const { settings: { headphones } } = useStore()
  const [marks, setMarks] = useMarks()
  const [bpm, setBpm] = useState(marks.bpm[inst.id] ?? 72)
  const [running, setRunning] = useState(false)
  const [heard, setHeard] = useState(0)
  const [last, setLast] = useState<{ take: Articulation | null; record: boolean } | null>(null)

  const canvas = useRef<HTMLCanvasElement>(null)
  const paper = useRef(new Paper())
  const take = useRef<Take | null>(null)
  const drawn = useRef<{ attacks: Attack[]; result: Articulation | null; at: number }>({ attacks: [], result: null, at: 0 })
  const [low, high] = range(inst)
  const gate = gateFor(mic.noise)

  const stop = useCallback(() => {
    if (take.current) fadeOut(mic.context, take.current.clicks)
    setRunning(false)
  }, [mic])
  useEffect(() => stop, [stop])

  const { ear, failed } = useEar(mic, [low - 1, high + 1], ({ points, puffs }) => {
    const t = take.current
    if (!t || !running) return
    const from = t.grid.zero - t.grid.beat
    t.points.push(...points.filter((p) => p.at > from))
    t.puffs.push(...puffs.filter((p) => p.at > from))
    const now = t.puffs.at(-1)?.at ?? 0
    if (now - drawn.current.at < 0.04) return
    drawn.current.at = now
    drawn.current.attacks = findAttacks(t.puffs, t.points, gate)
    setHeard(Math.min(BEATS, drawn.current.attacks.filter((a) => a.from > t.grid.zero - t.grid.beat / 2).length))
    if (now < t.grid.zero + BEATS * t.grid.beat + TAIL) return
    const result = measureAttacks(drawn.current.attacks, t.grid)
    drawn.current.result = result
    stop()
    const good = !!result && verdictOf(result) === 'iguais'
    const old = marks.attacks[inst.id]
    const record = good && (!old || bpm > old)
    if (record) {
      setMarks((m) => ({ ...m, attacks: { ...m.attacks, [inst.id]: bpm } }))
      void cue(old ? 'certo' : 'feito')
    }
    setLast({ take: result, record: record && !!old })
    onTry?.(result)
  })

  const start = () => {
    const { context } = mic
    ear.mute(0)
    const beat = 60 / bpm
    const first = context.currentTime + 0.2
    const clicks = context.createGain()
    clicks.connect(room(context))
    const soft = context.createGain()
    soft.gain.value = headphones ? 1 : LOW
    soft.connect(clicks)
    // Tudo marcado de uma vez no relógio do áudio: a tela pode engasgar que o clique não atrasa.
    for (let i = 0; i < LEAD + BEATS; i++) click(context, first + i * beat, i % 4 === 0, i < LEAD ? clicks : soft)
    // O que a pessoa ouve sai um pouco depois do que foi marcado.
    take.current = { grid: { zero: first + LEAD * beat + latencyOf(context), beat, count: BEATS }, puffs: [], points: [], clicks }
    drawn.current = { attacks: [], result: null, at: 0 }
    setHeard(0)
    setLast(null)
    setRunning(true)
  }
  const toggle = () => {
    if (!running) return start()
    stop()
    take.current = null
    drawn.current = { attacks: [], result: null, at: 0 }
  }
  const key = useRef(toggle)
  key.current = toggle
  useEffect(() => {
    const press = (e: KeyboardEvent) => {
      // Num botão focado, o espaço é do botão.
      if (e.key !== ' ' || e.repeat || (e.target as HTMLElement).matches('button, a, input, select')) return
      e.preventDefault()
      key.current()
    }
    addEventListener('keydown', press)
    return () => removeEventListener('keydown', press)
  }, [])

  const [count, setCount] = useState<number | null>(null)
  useFrame(() => {
    const now = ear.now()
    const grid = take.current?.grid ?? { zero: 0, beat: 1, count: BEATS }
    // A contagem segue o som, não a medida: por isso desconta o atraso do desenho.
    const left = running ? Math.ceil((grid.zero - mic.context.currentTime) / grid.beat - 0.001) : 0
    const next = running && left > 0 ? Math.min(LEAD, left) : null
    if (next !== count) setCount(next)
    drawAttacks(paper.current, canvas.current, now, {
      grid, puffs: take.current?.puffs ?? [], attacks: drawn.current.attacks, result: drawn.current.result,
      count: next === null ? null : LEAD + 1 - next, running,
    })
  })

  const s = SYLLABLE[inst.id]
  const say = last ? sayAttacks(last.take, inst.id) : null
  const best = marks.attacks[inst.id]
  const what = failed ? 'Este navegador não deixa medir o som. Atualize-o e tente de novo.'
    : running ? (count !== null ? 'Escute o clique e entre no um.' : `Uma nota por clique: ${s}, ${s}, ${s}.`)
      : say ? `${last!.record ? 'Seu mais rápido até agora! ' : ''}${say.what}`
        : `Repita uma nota só, com a língua: "${s} ${s} ${s}". Uma por clique.`
  return (
    <div className="lab attacks" data-good={!!last?.take && verdictOf(last.take) === 'iguais'}>
      <div className="lab-paper"><canvas ref={canvas} role="img" aria-label="Oito espaços, um por batida. Cada nota enche o seu com o comprimento e a força que teve." /></div>
      <div className="lab-side">
        <div className="lab-say" role="status"><p>{what}</p>{say?.how && <p className="how">{say.how}</p>}</div>
        <p className="lab-number"><strong>{Math.min(BEATS, last?.take?.attacks.length ?? heard)}</strong><span>de {BEATS}<br />notas</span></p>
        <p className="lab-detail">{[last?.take ? detailAttacks(last.take) : '', best ? `Melhor: ${best} bpm` : ''].filter(Boolean).join('. ')}</p>
        <Stepper label="batidas por minuto" value={String(bpm)} less="Mais devagar" more="Mais rápido" atLeast={running || bpm <= SLOWEST} atMost={running || bpm >= FASTEST}
          onStep={(d) => {
            const next = Math.max(SLOWEST, Math.min(FASTEST, bpm + d * 4))
            setBpm(next)
            setMarks((m) => ({ ...m, bpm: { ...m.bpm, [inst.id]: next } }))
          }} />
        <button className="primary lab-go" onClick={toggle}><Icon name={running ? 'pause' : 'play'} fill />{running ? 'Parar' : last ? 'De novo' : 'Começar'}</button>
      </div>
    </div>
  )
}
