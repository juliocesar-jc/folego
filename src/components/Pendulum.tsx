import { useEffect, useRef } from 'react'
import body from '../assets/palco/metronomo-corpo.webp'
import rod from '../assets/palco/metronomo-haste.webp'
import weight from '../assets/palco/metronomo-peso.webp'
import { scaleAt } from '../practice/pulse.ts'

/** Medidas da foto, em partes da altura. Saem de scripts/arte/blender/objetos/palco.py, já com o recorte de revelar-palco.mjs. */
const LINE_40 = 0.2017
const LINE_208 = 0.6707
const WEIGHT_TOP = 0.2756
/** Abertura do pêndulo para cada lado, em graus: devagar, ele vai mais longe, como o de verdade. */
const swing = (bpm: number) => Math.max(9, 25 - bpm * 0.075)

interface Props {
  bpm: number
  /** Batidas desde o começo, com fração, pelo relógio do áudio. null com o metrônomo parado. */
  at: () => number | null
}

/** Metrônomo de corda, em três fotos: a caixa fica, a haste balança e o peso sobe ou desce até a marca do andamento. */
export function Pendulum({ bpm, at }: Props) {
  const arm = useRef<HTMLDivElement>(null)
  const latest = useRef({ bpm, at })
  latest.current = { bpm, at }
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let frame = 0
    let angle = 0
    const tick = () => {
      const { bpm, at } = latest.current
      const beat = at()
      // A batida soa quando a haste passa pelo meio. Parado, ela volta para o meio sozinha.
      if (beat === null) angle *= 0.9
      else angle = beat < 0 ? angle * 0.9 : swing(bpm) * Math.sin(Math.PI * beat)
      if (arm.current) arm.current.style.rotate = `${angle.toFixed(2)}deg`
      frame = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(frame)
  }, [])
  const line = LINE_40 + (LINE_208 - LINE_40) * scaleAt(bpm)
  return (
    <div className="pendulum" aria-hidden="true">
      <img src={body} alt="" draggable={false} />
      <div className="pendulum-arm" ref={arm}>
        <img src={rod} alt="" draggable={false} />
        <img className="pendulum-weight" src={weight} alt="" draggable={false} style={{ translate: `0 ${((line - WEIGHT_TOP) * 100).toFixed(2)}%` }} />
      </div>
    </div>
  )
}
