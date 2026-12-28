import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { cue } from '../audio/cues.ts'
import type { Microphone } from '../audio/microphone.ts'
import { fadeOut, room } from '../audio/room.ts'
import { reedNote } from '../audio/synth.ts'
import { Icon } from '../components/Icon.tsx'
import { tab, type Harp } from '../music/harmonica.ts'
import { useStore } from '../store/store.tsx'
import { bendAt, detailBend, dropName, goalOf, holdOf, holeName, measureBend, noteOf, PATH, rangeOf, sayBend, type BendSpot, type BendTry } from './bend.ts'
import { drawBend, BEND_SPAN, type PenState } from './draw.ts'
import { HarpMap } from './HarpMap.tsx'
import { useMarks } from './useMarks.ts'
import { Paper } from './paper.ts'
import { Breath, type Point } from './voice.ts'
import { useEar, useFrame } from './useEar.ts'

interface Props {
  mic: Microphone
  harp: Harp
  /** Bend pedido de fora, na tablatura. Com ele, o mapa não aparece. */
  only?: string
  onTry?: (t: BendTry, spot: BendSpot) => void
}

/** Duração do exemplo: a nota nasce natural, cai e fica no alvo. */
const EXAMPLE = 2.4
export const seconds = (n: number) => n.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

export function BendStage({ mic, harp, only, onTry }: Props) {
  const { settings: { headphones } } = useStore()
  const [marks, setMarks] = useMarks()
  const [spot, setSpot] = useState<BendSpot>(() => bendAt(only ?? PATH.find((p) => !marks.bends[p]) ?? PATH[0]!) ?? bendAt(PATH[0]!)!)
  const [last, setLast] = useState<{ t: BendTry; first: boolean; record: boolean } | null>(null)
  const [playing, setPlaying] = useState(false)
  const [sounding, setSounding] = useState(false)
  const [mapped, setMapped] = useState(false)
  const goal = useMemo(() => goalOf(harp, spot), [harp, spot])
  const names = useMemo(() => Array.from({ length: spot.bend + 1 }, (_, i) => noteOf(harp, i ? { ...spot, bend: i } : { hole: spot.hole, dir: spot.dir })), [harp, spot])
  const mark = marks.bends[tab(spot)]

  const canvas = useRef<HTMLCanvasElement>(null)
  const counter = useRef<HTMLElement>(null)
  const paper = useRef(new Paper())
  const pen = useRef<PenState>({ value: null, heardAt: -9 })
  const trace = useRef<Point[]>([])
  const breath = useRef(new Breath())
  /** Acabou a nota, o papel para: a curva fica ao lado da frase até a próxima. */
  const frozen = useRef<number | null>(null)
  const example = useRef<{ node: GainNode; timer: ReturnType<typeof setTimeout> } | null>(null)

  const finish = (points: Point[]) => {
    const t = measureBend(points, goal)
    setPlaying(false)
    if (!t) return
    const name = tab(spot)
    const old = marks.bends[name]
    const won = t.verdict === 'chegou'
    // Meio décimo a mais não é recorde: é a mesma marca.
    const record = won && !!old && t.held >= old.held + 0.2
    if (won && (!old || t.held > old.held)) setMarks((m) => ({ ...m, bends: { ...m.bends, [name]: { held: Math.round(t.held * 10) / 10, off: Math.round(t.off) } } }))
    if (won && (!old || record)) {
      ear.mute(headphones ? 0 : 1200)
      void cue(old ? 'certo' : 'feito')
    }
    frozen.current = ear.now()
    setLast({ t, first: won && !old, record })
    onTry?.(t, spot)
  }

  const { ear, failed } = useEar(mic, rangeOf(goal), ({ points }) => {
    for (const p of points) {
      if (frozen.current === null) trace.current.push(p)
      const done = breath.current.push(p)
      if (done) finish(done)
    }
    while (trace.current.length && trace.current[0]!.at < trace.current.at(-1)!.at - BEND_SPAN - 1) trace.current.shift()
    const now = breath.current.points
    if (frozen.current !== null && now.length > 12) {
      frozen.current = null
      trace.current = [...now]
    }
    const long = now.length > 25
    if (long !== playing) setPlaying(long)
    if (long && counter.current) counter.current.textContent = seconds(holdOf(now, goal).best)
  })
  useFrame(() => drawBend(paper.current, canvas.current, frozen.current ?? ear.now(), { goal, names, points: trace.current, hint: !playing && !last, pen: pen.current }))

  const silence = useCallback(() => {
    if (!example.current) return
    clearTimeout(example.current.timer)
    fadeOut(mic.context, example.current.node)
    example.current = null
    ear.mute(headphones ? 0 : 350)
    setSounding(false)
  }, [mic, ear, headphones])
  useEffect(() => silence, [silence])
  const listen = () => {
    if (example.current) return silence()
    // Sem fone, a caixa de som entraria no microfone e a pena desenharia o app.
    if (!headphones) ear.mute(EXAMPLE * 1000 + 350)
    const node = mic.context.createGain()
    node.connect(room(mic.context))
    reedNote(mic.context, goal.target, { when: mic.context.currentTime + 0.05, seconds: EXAMPLE, gain: 0.32, to: node, of: 'gaita', bend: spot.bend })
    example.current = { node, timer: setTimeout(silence, EXAMPLE * 1000) }
    setSounding(true)
  }
  const choose = (next: BendSpot) => {
    silence()
    breath.current.clear()
    trace.current = []
    frozen.current = null
    pen.current = { value: null, heardAt: -9 }
    setSpot(next)
    setLast(null)
    setMapped(false)
  }

  const say = last && !playing ? sayBend(last.t, goal) : null
  const nextUp = PATH.map((p) => bendAt(p)!).find((b) => !marks.bends[tab(b)])
  const what = failed ? 'Este navegador não deixa medir o som. Atualize-o e tente de novo.'
    : sounding ? 'Escute onde ela para.'
      : playing ? 'Desça até a faixa e segure.'
        : say ? `${last!.first ? 'Seu primeiro! ' : last!.record ? 'Sua melhor marca! ' : ''}${say.what}`
          : `${spot.dir === 'draw' ? 'Aspire' : 'Sopre'} o ${spot.hole} limpo e desça ${dropName(spot.bend)}.`
  return (
    <div className="lab bend" data-mapped={mapped} data-good={last?.t.verdict === 'chegou' && !playing}>
      <div className="lab-paper"><canvas ref={canvas} role="img" aria-label={`Altura da nota ao vivo. O alvo é ${names.at(-1)}, ${dropName(spot.bend)} abaixo de ${names[0]}.`} /></div>
      <div className="lab-side">
        <div className="lab-aim"><strong>{tab(spot).replace('-', '−')}</strong><span>{names.at(-1)}, {dropName(spot.bend)} abaixo do {holeName(spot)}</span></div>
        <div className="lab-say" role="status"><p>{what}</p>{say?.how && <p className="how">{say.how}</p>}</div>
        <p className="lab-number"><strong ref={counter}>{playing ? '' : seconds(last?.t.held ?? 0)}</strong><span>segundos<br />na nota</span></p>
        <p className="lab-detail">{[last && !playing ? detailBend(last.t) : '', mark ? `Melhor: ${seconds(mark.held)} s` : ''].filter(Boolean).join('. ')}</p>
        <div className="lab-buttons">
          <button className="quiet hear-goal" aria-pressed={sounding} onClick={listen}><Icon name={sounding ? 'pause' : 'sound'} fill />{sounding ? 'Parar' : 'Ouvir o alvo'}</button>
          {!only && <button className="quiet map-door" aria-expanded={mapped} onClick={() => setMapped(!mapped)}>{mapped ? 'Fechar' : 'Mapa'}</button>}
          {!only && last?.t.verdict === 'chegou' && !playing && nextUp && <button className="quiet next-bend" onClick={() => choose(nextUp)}>Próximo: {tab(nextUp).replace('-', '−')}</button>}
        </div>
      </div>
      {!only && <HarpMap harp={harp} chosen={spot} marks={marks.bends} onChoose={choose} />}
    </div>
  )
}
