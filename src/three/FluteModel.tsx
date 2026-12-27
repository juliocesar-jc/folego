import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { Vector3 } from 'three'
import type { Fingering } from '../music/recorder.ts'
import { Air, AIR } from './air.tsx'
import { HoleGlow } from './glow.tsx'
import { free, useModel } from './load.ts'
import { newPlan, PlayerHand } from './PlayerHand.tsx'
import { HOLES, recorderBody, THUMB, tubeRadius } from './recorder.ts'
import { Stage3D, type Point, type View } from './stage.tsx'

export interface FluteProps {
  /** Dedilhado a mostrar; sem ele, os dedos esperam levantados. */
  shape: Fingering | null
  /** Próximo dedilhado: os dedos que vão fechar já se aproximam. */
  next?: Fingering | null
  sounding: boolean
  right: boolean
  label: string
  onSlow: () => void
}

const v = (x: number, y: number, z: number) => new Vector3(x, y, z)
/** 1 unidade da flauta são 2,48 cm. */
const SCALE = 0.4
const LEFT_HOLD = { at: v(-0.1, 0.4, -2.85), fingers: v(-0.1, 0.05, 1), back: v(0, 1, 0.1) }
const RIGHT_HOLD = { at: v(3.05, 0.45, 3.3), fingers: v(-0.1, 0.05, -1), back: v(0, 1, -0.1) }
const LEFT_ELBOW = v(0.6, -0.5, -1)
const RIGHT_ELBOW = v(0.6, -0.5, 1)
const surface = (x: number) => tubeRadius(x)
const at = (hole: number): Point => [HOLES[hole]!, surface(HOLES[hole]!), 0]
const LEFT_WISH = [
  { finger: 0, target: v(THUMB, -surface(THUMB), -0.05), middle: 0.3, root: 0.2, weight: 0.5 },
  ...[0, 1, 2].map((h) => ({ finger: h + 1, target: v(...at(h)), middle: 0.38, root: 0.15 })),
  { finger: 4, target: v(1.62, 0.9, -0.75), middle: 0.7, root: 0.3 },
]
const RIGHT_WISH = [
  { finger: 0, target: v(1.95, -surface(2) - 0.02, 0.2), middle: 0.3, root: 0.2, weight: 0.12 },
  ...[3, 4, 5, 6].map((h) => ({ finger: h - 2, target: v(HOLES[h]! - 0.15, surface(HOLES[h]!), 0.2), middle: 0.38, root: 0.1 })),
]

function Hands({ shape, next }: { shape: Fingering | null; next: Fingering | null }) {
  const left = useRef(newPlan(LEFT_WISH.map((w) => w.target.toArray())))
  const right = useRef(newPlan(RIGHT_WISH.map((w) => w.target.toArray())))
  useFrame(() => {
    HOLES.forEach((x, i) => {
      const upper = i < 3
      const plan = (upper ? left : right).current
      const f = upper ? i + 1 : i - 2
      const side = upper ? -1 : 1
      const closed = shape?.[i + 1] ?? 0
      const soon = next?.[i + 1] ?? 0
      const r = surface(x)
      const tip = plan.tips[f]!
      // Meio furo: a polpa escorrega e deixa livre o furinho menor.
      if (closed === 1) tip.set(upper ? x : x - 0.15, r, upper ? 0 : 0.2)
      else if (closed) tip.set(x - 0.02, r - 0.02, upper ? 0.15 : 0.02)
      // Aberto: levanta pouco, perto do furo, como manda a boa técnica.
      else tip.set(x + (upper ? 0 : 0.03), r + (soon ? 0.4 : 0.75), side * (soon ? 0.3 : upper ? 0.55 : 0.8))
      plan.haste[f] = closed ? 34 : 24
    })
    const thumb = left.current.tips[0]!
    const back = shape?.[0] ?? 0
    if (back === 1) thumb.set(THUMB, -surface(THUMB), -0.03)
    else if (back) thumb.set(THUMB + 0.04, -surface(THUMB) + 0.02, -0.2)
    else thumb.set(THUMB + 0.12, -surface(THUMB) - 0.5, -0.4)
    left.current.haste[0] = 28
  })
  return (
    <>
      <PlayerHand flat scale={SCALE} hold={LEFT_HOLD} wishes={LEFT_WISH} elbow={LEFT_ELBOW} plan={left} />
      <PlayerHand right flat scale={SCALE} hold={RIGHT_HOLD} wishes={RIGHT_WISH} elbow={RIGHT_ELBOW} plan={right} />
    </>
  )
}

const BODY: Point[] = [[-6.6, 0, 0], [6.7, 0.75, 0], [6.7, -0.75, 0], [0, 0, -1.4], [0, 0, 1.4]]
const view = (aspect: number): View => {
  if (aspect < 1.15) return { points: [...BODY, [-7.2, 0, 0]], rest: [1.12, 0.12, -0.98], sway: 0 }
  // Quase quadrado: na diagonal ele fica maior e os braços têm por onde entrar.
  if (aspect < 1.75) return { points: [...BODY, [-7.4, 0, 0]], rest: [1.1, 0.14, -0.5], sway: 0 }
  return { points: [...BODY, [-7.9, 0, 0], [0, 0, -1.75], [0, 0, 1.75]], rest: [1.08, 0.16, -0.06], sway: 0.05 }
}
const GOOD = '#1fbf7a'
const ASK = '#ff9a2e'

export function FluteModel({ shape, next = null, sounding, right, label, onSlow }: FluteProps) {
  const model = useModel('flauta')
  const body = useMemo(() => {
    const b = model ? model.clone() : recorderBody()
    b.traverse((o) => { o.castShadow = o.receiveShadow = true })
    return b
  }, [model])
  useEffect(() => () => free(body), [body])
  const focus = useRef<Vector3 | null>(v(1, 0, 0))
  return (
    <Stage3D label={label} view={view} focus={focus} light={0.9} reach={11} wall={5} moving={shape !== null || sounding} onSlow={onSlow}>
      <primitive object={body} />
      {HOLES.map((x, i) => (
        <HoleGlow key={x} x={x} radius={tubeRadius(x) + 0.012} ring={0.3} color={right ? GOOD : ASK} power={(shape?.[i + 1] ?? 0) > 0 ? (sounding || !right ? 1 : 0.65) : 0} />
      ))}
      <Hands shape={shape} next={next} />
      <Air near={[-6.45, 0.05, 0]} far={[-9.4, 0.3, 0.2]} sag={[0, 0, 0.5]} inward color={AIR.blow} on={sounding} spread={0.42} size={0.085} />
    </Stage3D>
  )
}
