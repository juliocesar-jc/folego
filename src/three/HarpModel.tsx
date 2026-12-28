import { useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { Group, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, Vector3 } from 'three'
import type { Direction, Spot } from '../music/harmonica.ts'
import { Air, AIR, haloMaterial } from './air.tsx'
import { useTick } from './beat.tsx'
import { engraving } from './engrave.ts'
import { combGeometry, coverGeometry, HARP, holeX as x } from './harp.ts'
import { fit, free, useModel } from './load.ts'
import { damp } from './motion.ts'
import { newPlan, PlayerHand } from './PlayerHand.tsx'
import { useQuality } from './quality.ts'
import { Stage3D, type Point, type View } from './stage.tsx'

export interface HarpProps {
  letter: string
  lit: Spot[]
  targets?: Spot[]
  /** Próximo movimento, para a boca já ir chegando. */
  next?: Spot[]
  label: string
  /** Mostra as mãos de quem toca. */
  player?: boolean
  onSlow: () => void
}

const FACE = HARP.depth / 2
const LID = HARP.comb / 2 + HARP.plate
const TOP = LID + HARP.cover
const TEN = Array.from({ length: 10 }, (_, i) => i + 1)

/** Corpo por código, enquanto o modelo pronto não existe. */
function plain(): Group {
  const g = new Group()
  const add = (o: Mesh, name: string) => {
    o.name = name
    g.add(o)
    return o
  }
  add(new Mesh(combGeometry(), new MeshPhysicalMaterial({ color: '#141a18', roughness: 0.34 })), 'corpo')
  for (const s of [1, -1]) {
    const cover = add(new Mesh(coverGeometry(), new MeshStandardMaterial({ color: '#dfe3e6', metalness: 1, roughness: 0.2, side: 2 })), s > 0 ? 'tampa-cima' : 'tampa-baixo')
    cover.position.y = s * LID
    cover.scale.y = s
  }
  return g
}

function Body({ letter }: { letter: string }) {
  const model = useModel('gaita')
  const { invalidate } = useThree()
  const quality = useQuality()
  const body = useMemo(() => fit((model ?? plain()).clone(), quality), [model, quality])
  const print = useMemo(() => engraving(letter, quality.texture < 1024), [letter, quality])
  useEffect(() => {
    let lid: MeshStandardMaterial | null = null
    body.traverse((o) => {
      if (!(o instanceof Mesh)) return
      o.castShadow = o.receiveShadow = true
      let up: typeof o.parent | typeof o = o
      while (up && up !== body && up.name !== 'tampa-cima') up = up.parent
      if (up?.name !== 'tampa-cima') return
      lid = (o.material as MeshStandardMaterial).clone()
      // A tinta da gravação não reflete como metal, e o relevo pega a luz nas bordas das letras.
      Object.assign(lid, { map: print.color, metalnessMap: print.metal, roughnessMap: print.metal, normalMap: print.relief, metalness: 1, roughness: 1 })
      lid.color.set('#ffffff')
      o.material = lid
    })
    print.ready.then(() => invalidate(), () => {})
    invalidate()
    return () => lid?.dispose()
  }, [body, print, invalidate])
  useEffect(() => () => print.dispose(), [print])
  useEffect(() => () => free(body), [body])
  return (
    <>
      <primitive object={body} />
      {/* Fundo das câmaras: sem ele, pelo furo se vê a mão do outro lado. */}
      <mesh position={[0, 0, FACE - 0.72]}>
        <planeGeometry args={[HARP.width - 0.5, HARP.comb - 0.02]} />
        <meshBasicMaterial color="#060403" />
      </mesh>
    </>
  )
}

/** Luz dentro de cada furo: acende devagar o bastante para se ver a passagem de um para o outro. */
function Holes({ lit, targets }: { lit: Spot[]; targets: Spot[] }) {
  const { invalidate } = useThree()
  const state = useRef(TEN.map(() => 0))
  const parts = useRef<(Mesh | null)[]>([])
  const mats = useMemo(() => TEN.map(() => {
    const m = haloMaterial()
    m.uniforms.box!.value.set(HARP.hole / 2 - 0.01, HARP.mouth / 2 - 0.01)
    m.uniforms.round!.value = 0.06
    m.uniforms.line!.value = 0
    m.uniforms.glow!.value = 0.12
    m.uniforms.fill!.value = 1
    return m
  }), [])
  useEffect(() => () => mats.forEach((m) => m.dispose()), [mats])
  useEffect(() => invalidate(), [lit, targets, invalidate])
  useTick((dt, { time, live }) => {
    TEN.forEach((hole, i) => {
      const on = lit.find((s) => s.hole === hole)
      const want = targets.find((s) => s.hole === hole)
      const goal = on ? 0.95 : want ? 0.6 + 0.12 * Math.sin(time * 4) * live : 0
      const now = (state.current[i] = damp(state.current[i]!, goal, on ? 30 : 12, dt))
      const mesh = parts.current[i]
      if (mesh) mesh.visible = now > 0.01
      const color = on ?? want
      if (color) mats[i]!.uniforms.tint!.value.set(AIR[color.dir])
      mats[i]!.uniforms.power!.value = now
      if (Math.abs(now - goal) > 0.01) invalidate()
    })
  })
  return (
    <>
      {TEN.map((hole, i) => (
        <mesh key={hole} ref={(m) => { parts.current[i] = m }} position={[x(hole), 0, FACE - 0.03]} material={mats[i]} scale={[1.3, 1.3, 1]} renderOrder={2}>
          <planeGeometry args={[1, 1]} />
        </mesh>
      ))}
    </>
  )
}

/** Onde a boca está: uma moldura de luz que desliza pelos furos e abre quando a nota pede mais de um. */
function Mouth({ spots, sounding, soft }: { spots: Spot[]; sounding: boolean; soft: boolean }) {
  const mesh = useRef<Mesh>(null)
  const { invalidate } = useThree()
  const m = useMemo(haloMaterial, [])
  useEffect(() => () => m.dispose(), [m])
  useEffect(() => invalidate(), [spots, sounding, invalidate])
  const now = useRef({ x: 0, half: 0.4, power: 0, fresh: true })
  useTick((dt, { time, live }) => {
    const s = now.current
    const holes = spots.map((p) => p.hole)
    const goal = spots.length ? (sounding ? 1 : soft ? 0.75 + 0.15 * Math.sin(time * 4) * live : 0.4) : 0
    s.power = damp(s.power, goal, 14, dt)
    if (holes.length) {
      const [first, last] = [Math.min(...holes), Math.max(...holes)]
      const [at, half] = [(x(first) + x(last)) / 2, (x(last) - x(first)) / 2 + HARP.hole / 2 + 0.1]
      if (s.fresh) Object.assign(s, { x: at, half, fresh: false })
      s.x = damp(s.x, at, 17, dt)
      s.half = damp(s.half, half, 17, dt)
      m.uniforms.tint!.value.set(AIR[spots[0]!.dir])
      if (Math.abs(s.x - at) + Math.abs(s.half - half) > 0.003) invalidate()
    }
    m.uniforms.box!.value.set(s.half, HARP.mouth / 2 + 0.1)
    m.uniforms.power!.value = s.power
    if (Math.abs(s.power - goal) > 0.01) invalidate()
    if (mesh.current) {
      mesh.current.position.x = s.x
      mesh.current.scale.set(s.half * 2 + 1.6, 2.2, 1)
      mesh.current.visible = s.power > 0.01
    }
  })
  m.uniforms.round!.value = 0.16
  m.uniforms.line!.value = 0.028
  m.uniforms.glow!.value = 0.42
  return <mesh ref={mesh} position={[0, 0, FACE + 0.06]} material={m} renderOrder={4}><planeGeometry args={[1, 1]} /></mesh>
}

const v = (px: number, py: number, pz: number) => new Vector3(px, py, pz)
const SCALE = 0.7

/** Esquerda: indicador por cima, polegar por baixo, os outros fecham atrás. */
const LEFT = {
  tips: [[-2.75, -TOP - 0.36, 0.05], [-1.5, TOP - 0.02, -0.75], [-1.2, 0.7, -1.75], [-1.8, 0.05, -1.95], [-2.7, -0.55, -1.95]] as Point[],
  hold: { at: v(-5.75, 0.5, -1.6), fingers: v(1, 0.32, -0.05), back: v(-0.2, 0.95, -0.2) }, elbow: v(-0.7, -0.75, 0.55),
}
/** Direita: polegar no canto, os dedos dão a volta por trás e formam a concha. */
const RIGHT = {
  tips: [[4.7, 0.62, -1.15], [0.3, 0.75, -2.75], [-0.2, -0.1, -3.1], [0.2, -0.95, -3.1], [1.0, -1.7, -2.8]] as Point[],
  hold: { at: v(4.6, -0.5, -3.7), fingers: v(-0.95, 0.3, -0.05), back: v(0.4, 0.1, -0.9) }, elbow: v(0.6, -0.85, 0.5),
}
const wish = (tips: Point[], middle: number[]) => tips.map((p, finger) => ({ finger, target: v(...p), middle: middle[finger], root: finger ? 0.5 : 0.2 }))
const LEFT_WISH = wish(LEFT.tips, [0.35, 0.35, 0.8, 1, 1.1])
const RIGHT_WISH = wish(RIGHT.tips, [0.5, 0.7, 0.75, 0.8, 0.85])

function Hands({ lit }: { lit: Spot[] }) {
  const left = useRef(newPlan(LEFT.tips))
  const right = useRef(newPlan(RIGHT.tips))
  useTick((_, { time, live }) => {
    // A concha abre um pouco enquanto a nota soa e fecha no silêncio, como quem dá cor ao som.
    const open = lit.length ? 0.16 + 0.05 * Math.sin(time * 2.6) * live : 0.03
    const p = right.current
    p.pivot.set(5.2, -1.6, -1)
    p.turn.setFromAxisAngle(HINGE, open)
    p.pace = 5
    p.tips.forEach((t, i) => {
      t.set(...RIGHT.tips[i]!)
      // O polegar fica no canto; os outros vão com a palma.
      if (i) t.sub(p.pivot).applyQuaternion(p.turn).add(p.pivot)
      p.haste[i] = 7
    })
  })
  return (
    <>
      <PlayerHand scale={SCALE} hold={LEFT.hold} wishes={LEFT_WISH} elbow={LEFT.elbow} plan={left} />
      <PlayerHand right scale={SCALE} hold={RIGHT.hold} wishes={RIGHT_WISH} elbow={RIGHT.elbow} plan={right} />
    </>
  )
}
const HINGE = v(-0.25, -1, 0.1).normalize()

const [W, D] = [HARP.width / 2, HARP.depth / 2]
const CORNERS: Point[] = [[-W, -0.4, D], [W, -0.4, D], [-W, 0.4, D], [W, 0.4, D], [-W, TOP, -D], [W, TOP, -D], [0, -TOP, D]]
const view = (player: boolean) => (aspect: number): View => {
  const tall = aspect < 1.15
  const side = player ? (tall ? 0.2 : 1.6) : 0.3
  const points: Point[] = [...CORNERS, [-W - side, 0, 0], [W + side, 0, 0], [0, player ? 2.5 : 1.4, -D], [0, player ? -2.1 : -1.2, D]]
  return { points, rest: tall ? [0.66, -0.18, 0.12] : [0.56, -0.16, 0.03], crop: tall ? 0.6 : 1 }
}
const [ALONE, HELD] = [view(false), view(true)]

export function HarpModel({ letter, lit, targets = [], next = [], label, player = false, onSlow }: HarpProps) {
  const focus = useRef<Vector3 | null>(null)
  const mouth = lit.length ? lit : targets.length ? targets : next
  const center = mouth.length ? mouth.reduce((sum, s) => sum + x(s.hole), 0) / mouth.length : null
  if (center !== null) (focus.current ??= v(0, 0, FACE)).set(center, 0, FACE)
  const flow = (hole: number, dir: Direction) => {
    const on = lit.some((s) => s.hole === hole && s.dir === dir)
    const want = !on && targets.some((s) => s.hole === hole && s.dir === dir)
    return <Air key={`${dir}${hole}`} near={[x(hole), 0, FACE - 0.1]} far={[x(hole), -0.5, FACE + 3.4]} sag={[0, -0.9, 0]} inward={dir === 'blow'} color={AIR[dir]} on={on || want} faint={want} spread={0.7} size={0.13} />
  }
  return (
    <Stage3D label={label} view={player ? HELD : ALONE} focus={focus} light={0.95} reach={13} wall={7} playing={lit.length > 0} asking={targets.map((s) => `${s.dir}${s.hole}`).join()} onSlow={onSlow}>
      <Body letter={letter} />
      <Holes lit={lit} targets={targets} />
      <Mouth spots={mouth} sounding={lit.length > 0} soft={targets.length > 0} />
      {player && <Hands lit={lit} />}
      {TEN.flatMap((hole) => [flow(hole, 'blow'), flow(hole, 'draw')])}
    </Stage3D>
  )
}
