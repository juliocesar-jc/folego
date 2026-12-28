import { useRef, useState } from 'react'
import { cue } from '../audio/cues.ts'
import type { Microphone } from '../audio/microphone.ts'
import { INSTRUMENTS, range, type Instrument } from '../music/instrument.ts'
import { useStore } from '../store/store.tsx'
import { drawWaves, type PenState } from './draw.ts'
import { useMarks } from './useMarks.ts'
import { Paper } from './paper.ts'
import { Stepper } from './Stepper.tsx'
import { Breath, type Point } from './voice.ts'
import { useEar, useFrame } from './useEar.ts'
import { detailWaves, EVEN, measureWaves, sayWaves, type By, type Waves } from './vibrato.ts'

interface Props {
  mic: Microphone
  inst: Instrument
  onTry?: (w: Waves | null) => void
}

const SLOWEST = 1.5
const FASTEST = 8
/** De quanto em quanto tempo a onda é medida de novo, em segundos, e quanto dela entra. */
const EVERY = 0.12
const LOOK = 210
const digit = (n: number) => n.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

/** Quanto cada medida enche a sua barra. O fim da escala é um vibrato bem fundo. */
const FULL = { cents: 60, dip: 0.6 }

export function VibratoStage({ mic, inst, onTry }: Props) {
  const { settings: { headphones } } = useStore()
  const [marks, setMarks] = useMarks()
  const [guide, setGuide] = useState(marks.guide[inst.id] ?? 4)
  const [last, setLast] = useState<{ waves: Waves | null; seconds: number; record: boolean } | null>(null)
  const [live, setLive] = useState<Waves | null>(null)
  const [playing, setPlaying] = useState(false)
  /** A guia se desenha do jeito que a pessoa faz: engordando para a mão, serpenteando para o ar. */
  const [by, setBy] = useState<By>(inst.id === 'gaita' ? 'volume' : 'altura')

  const canvas = useRef<HTMLCanvasElement>(null)
  const paper = useRef(new Paper())
  const pen = useRef<PenState>({ value: null, heardAt: -9 })
  const trace = useRef<(Point & { good?: boolean })[]>([])
  const breath = useRef(new Breath())
  /** Acabou a nota, o papel para: o desenho fica ao lado da frase até a próxima. */
  const frozen = useRef<number | null>(null)
  const measured = useRef({ at: 0, good: false })
  const [low, high] = range(inst)

  const finish = (points: Point[]) => {
    setPlaying(false)
    setLive(null)
    measured.current.good = false
    const seconds = points.at(-1)!.at - points[0]!.at
    if (seconds < 0.5) return
    const waves = measureWaves(points, inst.id)
    const old = marks.waves[inst.id]
    const fine = !!waves && waves.even >= EVEN && waves.seconds >= 1.5
    const record = fine && (!old || waves.even > old.even + 0.02)
    if (record) {
      setMarks((m) => ({ ...m, waves: { ...m.waves, [inst.id]: { even: Math.round(waves.even * 100) / 100, rate: Math.round(waves.rate * 10) / 10 } } }))
      ear.mute(headphones ? 0 : 1200)
      void cue(old ? 'certo' : 'feito')
    }
    if (waves) setBy(waves.by)
    frozen.current = ear.now()
    setLast({ waves, seconds, record: record && !!old })
    onTry?.(waves)
  }

  const { ear, failed } = useEar(mic, [low - 3.5, high + 1], ({ points }) => {
    for (const p of points) {
      if (frozen.current === null) trace.current.push({ ...p, good: measured.current.good })
      const done = breath.current.push(p)
      if (done) finish(done)
    }
    const end = trace.current.at(-1)?.at ?? 0
    while (trace.current.length && trace.current[0]!.at < end - 5.5) trace.current.shift()
    const now = breath.current.points
    if (frozen.current !== null && now.length > 12) {
      frozen.current = null
      trace.current = [...now]
    }
    const long = now.length > 25
    if (long !== playing) setPlaying(long)
    if (long && end - measured.current.at > EVERY) {
      measured.current.at = end
      const w = now.length > 110 ? measureWaves(now.slice(-LOOK), inst.id) : null
      measured.current.good = !!w && w.even >= EVEN
      setLive(w)
    }
  })
  useFrame(() => drawWaves(paper.current, canvas.current, frozen.current ?? ear.now(), { points: trace.current, guide, by, pen: pen.current }))

  const shown = playing ? live : last?.waves ?? null
  const say = last && !playing ? sayWaves(last.waves, inst.id, last.seconds) : null
  const what = failed ? 'Este navegador não deixa medir o som. Atualize-o e tente de novo.'
    : playing ? (live ? (live.even >= EVEN ? 'Isso. Continue igual.' : 'Procure ondas do mesmo tamanho.') : 'Faça a nota ondular.')
      : say ? `${last!.record ? 'Seu melhor até agora! ' : ''}${say.what}`
        : `Segure uma nota ${INSTRUMENTS[inst.id].on} e acompanhe a guia.`
  const lead = shown?.by
  return (
    <div className="lab waves" data-good={!!shown && shown.even >= EVEN}>
      <div className="lab-paper"><canvas ref={canvas} role="img" aria-label="Uma fita ao vivo: ela sobe e desce com a altura da nota e engorda com o volume. A guia corre atrás dela." /></div>
      <div className="lab-side">
        <div className="lab-say"><p role={playing ? undefined : 'status'}>{what}</p>{say?.how && <p className="how">{say.how}</p>}</div>
        <p className="lab-number"><strong>{shown ? digit(shown.rate) : '0,0'}</strong><span>ondas por<br />segundo</span></p>
        <dl className="lab-both">
          <div data-lead={lead === 'altura' || lead === 'dois'} style={{ '--part': `${Math.min(1, (shown?.cents ?? 0) / FULL.cents) * 100}%` } as React.CSSProperties}>
            <dt>Altura</dt><dd>{shown?.cents ? `±${Math.round(shown.cents)}` : '0'}</dd>
          </div>
          <div data-lead={lead === 'volume' || lead === 'dois'} style={{ '--part': `${Math.min(1, (shown?.dip ?? 0) / FULL.dip) * 100}%` } as React.CSSProperties}>
            <dt>Volume</dt><dd>{shown?.dip ? `${Math.round(shown.dip * 100)}%` : '0'}</dd>
          </div>
        </dl>
        {last?.waves && !playing && <p className="unseen">{detailWaves(last.waves)}</p>}
        <Stepper label="ondas na guia" value={digit(guide)} less="Guia mais devagar" more="Guia mais rápida" atLeast={guide <= SLOWEST} atMost={guide >= FASTEST}
          onStep={(d) => {
            const next = Math.max(SLOWEST, Math.min(FASTEST, guide + d * 0.5))
            setGuide(next)
            frozen.current = null
            trace.current = []
            setMarks((m) => ({ ...m, guide: { ...m.guide, [inst.id]: next } }))
          }} />
      </div>
    </div>
  )
}
