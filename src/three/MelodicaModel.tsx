import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { CanvasTexture, Color, Group, Mesh, MeshPhysicalMaterial, SRGBColorSpace, Vector3, type MeshStandardMaterial, type Object3D } from 'three'
import type { Play } from '../music/instrument.ts'
import { Air, AIR } from './air.tsx'
import { free, useModel } from './load.ts'
import { keysOf, MELODICA, melodicaBody, type Key } from './melodica.ts'
import { slab } from './mesh.ts'
import { damp } from './motion.ts'
import { newPlan, PlayerHand } from './PlayerHand.tsx'
import { Stage3D, type Point, type View } from './stage.tsx'

export interface MelodicaProps {
  keys: number
  lit: Play[]
  targets: Play[]
  /** Próxima nota: a mão já se desloca para ela. */
  next?: Play[]
  /** Mostra também a mão que segura a alça. */
  player?: boolean
  label: string
  onSlow: () => void
}

const v = (x: number, y: number, z: number) => new Vector3(x, y, z)
/** 1 unidade da escaleta são 3,1 cm. */
const SCALE = 0.32
const { hinge, front, blackFront, white: WHITE, black: BLACK, press } = MELODICA

/** Teclas por código, enquanto o modelo pronto não existe. */
function plainKeys(keys: Key[]): Map<number, Object3D> {
  const w = slab(keys.find((k) => !k.black)!.width, front - hinge - 0.06, 0.2, 0.07, 0.03)
  const b = slab(keys.find((k) => k.black)!.width, blackFront - hinge - 0.08, 0.3, 0.07, 0.04)
  const ivory = new MeshPhysicalMaterial({ color: '#f1ede2', roughness: 0.32, clearcoat: 0.4 })
  const ebony = new MeshPhysicalMaterial({ color: '#0c0e0d', roughness: 0.3, clearcoat: 0.5 })
  return new Map(keys.map((k) => {
    const g = new Group()
    const m = new Mesh(k.black ? b : w, k.black ? ebony : ivory)
    m.position.set(0, k.black ? -0.34 : -0.23, ((k.black ? blackFront : front) - hinge) / 2)
    g.position.set(k.x, k.black ? BLACK : WHITE, hinge)
    g.add(m)
    return [k.midi, g]
  }))
}

/** Nome gravado nas teclas dó, para a pessoa se achar. */
function sign(): CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const c = canvas.getContext('2d')!
  const t = new CanvasTexture(canvas)
  const draw = () => {
    c.clearRect(0, 0, 128, 128)
    c.fillStyle = '#5c6a65'
    c.textAlign = 'center'
    c.font = '700 70px "Archivo Variable", sans-serif'
    c.fillText('Dó', 64, 88)
    t.needsUpdate = true
  }
  draw()
  void document.fonts.load('700 70px "Archivo Variable"').then(draw, () => {})
  t.colorSpace = SRGBColorSpace
  t.anisotropy = 4
  return t
}

const HOT = new Color(AIR.blow)
const WARM = new Color('#ffb648')

/** Teclado com vida: cada tecla gira no eixo de trás e guarda o quanto está afundada e acesa. */
function Keyboard({ keys, lit, targets }: { keys: Key[]; lit: Play[]; targets: Play[] }) {
  const model = useModel(keys.length === 37 ? 'escaleta-37' : 'escaleta')
  const { invalidate } = useThree()
  const { root, parts } = useMemo(() => {
    const root = new Group()
    const body = model ? model.clone() : melodicaBody()
    root.add(body)
    const made = model ? null : plainKeys(keys)
    const parts = keys.map((k) => {
      const node = made?.get(k.midi) ?? body.getObjectByName(`tecla-${k.midi}`)!
      if (made) root.add(node)
      const mats: MeshStandardMaterial[] = []
      node.traverse((o) => {
        if (!(o instanceof Mesh)) return
        // Cada tecla acende sozinha, então cada uma tem o seu material.
        o.material = (o.material as MeshStandardMaterial).clone()
        mats.push(o.material as MeshStandardMaterial)
      })
      return { midi: k.midi, node, mats, base: mats.map((m) => m.color.clone()), rest: node.rotation.x, down: 0, heat: 0, hot: false }
    })
    root.traverse((o) => {
      o.castShadow = o.receiveShadow = true
      // Superfícies vistas de quina erram a profundidade e furam a mão com pontinhos: recuam conforme a inclinação.
      if (o instanceof Mesh) Object.assign(o.material as MeshStandardMaterial, { polygonOffset: true, polygonOffsetFactor: 0.75, polygonOffsetUnits: 0 })
    })
    return { root, parts }
  }, [model, keys])
  useEffect(() => () => free(root), [root])
  useEffect(() => invalidate(), [lit, targets, invalidate])
  useFrame((_, dt) => {
    for (const p of parts) {
      const on = lit.some((n) => n.midi === p.midi)
      const want = !on && targets.some((n) => n.midi === p.midi)
      const heat = on ? 1 : want ? 0.55 : 0
      p.down = damp(p.down, on ? press : 0, on ? 42 : 26, dt)
      p.heat = damp(p.heat, heat, on ? 30 : 12, dt)
      if (on || want) p.hot = on
      p.node.rotation.x = p.rest + p.down
      p.mats.forEach((m, i) => {
        const tint = p.hot ? HOT : WARM
        m.color.copy(p.base[i]!).lerp(tint, p.heat * 0.75)
        m.emissive.copy(tint)
        m.emissiveIntensity = p.heat * 0.42
      })
      if (Math.abs(p.heat - heat) > 0.005) invalidate()
    }
  })
  return <primitive object={root} />
}

const REST = -MELODICA.depth / 2
const LEFT_TIPS: Point[] = [[-6.2, -0.2, 0.9], [-5.1, 0.05, REST - 0.05], [-4.45, 0.12, REST - 0.05], [-3.8, 0.05, REST - 0.05], [-3.2, -0.1, REST - 0.05]]
const LEFT_HOLD = { at: v(-4.2, -1.25, -0.6), fingers: v(0.05, 0, -1), back: v(0, -1, 0.1) }
const LEFT_WISH = LEFT_TIPS.map((p, finger) => ({ finger, target: v(...p), middle: finger ? 1.1 : 0.4, root: finger ? 0.7 : 0.2 }))
const LEFT_ELBOW = v(-0.35, -0.55, 0.9)
/** O polegar espera fora do teclado; para tocar, a mão entra `THUMB_IN`. */
const THUMB_REST = 2.25
const THUMB_IN = 0.8
const RIGHT_ELBOW = v(0.4, 0.05, 1)

function Fingers({ keys, lit, shown, next }: { keys: Key[]; lit: Play[]; shown: Play[]; next: Play[] }) {
  const step = keys.find((k) => k.white === 1)!.x - keys.find((k) => k.white === 0)!.x
  const zero = keys.find((k) => k.white === 0)!.x
  // A pose de base cobre cinco brancas a partir da tecla zero; o deslocamento leva a mão pelo teclado.
  const [hold, wishes] = useMemo(() => {
    const tips = [1, 2, 3, 4, 5].map((f) => v((f - 1) * step, WHITE, f === 1 ? THUMB_REST : f === 5 ? 1.14 : 1.02))
    return [
      { at: v(2.35 * step, 1.3, 3.5), fingers: v(-0.04, -0.1, -1), back: v(0.06, 1, -0.12) },
      tips.map((target, finger) => ({ finger, target, middle: finger ? 0.55 : 0.2, root: finger ? 0.45 : 0.15, weight: finger ? 1 : 0.2 })),
    ] as const
  }, [step])
  const plan = useRef(newPlan(wishes.map((w) => w.target.toArray())))
  const place = useRef(7)
  const find = (notes: Play[]) => notes.flatMap((p) => {
    const key = keys.find((k) => k.midi === p.midi)
    return key ? [{ key, finger: p.finger ?? 0, down: lit.some((l) => l.midi === p.midi) }] : []
  })
  const pressed = find(shown)
  // Antes da troca, a mão já anda para a próxima posição, mas só se nada estiver soando.
  const lead = lit.length ? pressed : next.length ? find(next) : pressed
  const guide = lead.find((p) => p.finger)
  const low = lead.length ? Math.min(...lead.map((p) => Math.floor(p.key.white))) : null
  if (guide) place.current = Math.floor(guide.key.white) - guide.finger + 1
  else if (low !== null && (low < place.current || Math.max(...lead.map((p) => p.key.white)) > place.current + 4)) place.current = lead.length > 1 ? low : low - 1
  const own = (list: typeof pressed, f: number) => list.find((p) => (p.finger || Math.max(1, Math.min(5, Math.floor(p.key.white) - place.current + 1))) === f)
  const soon = lit.length ? [] : find(next)
  const deep = pressed.some((p) => p.key.black)
  // Sem o polegar, a mão recua e os dedos entram compridos pela ponta das teclas, deixando a tecla acesa à vista.
  const thumb = own(pressed, 1) ?? own(soon, 1)
  const reach = Math.min(deep ? -0.3 : 0, thumb ? -THUMB_IN - (thumb.key.black ? 0.4 : 0) : 0)
  const aims = [1, 2, 3, 4, 5].map((f) => {
    const hit = own(pressed, f) ?? own(soon, f)
    const rest = wishes[f - 1]!.target
    if (!hit) return { p: v(zero + place.current * step + rest.x, WHITE + (f === 1 ? 0.2 : 0.3), rest.z + (f === 1 ? reach * 0.8 : reach * 0.3)), haste: 20 }
    const { key, down } = hit
    const z = key.black ? 0.5 : f === 1 ? 1.28 : deep ? 0.92 : rest.z
    const top = key.black ? BLACK : WHITE
    // A tecla desce girando: perto da frente, o dedo desce mais.
    return { p: v(key.x, top + (down ? -press * (z - hinge) : 0.16), z), haste: down ? 40 : 24 }
  })
  useFrame(() => {
    const p = plan.current
    p.shift.set(zero + place.current * step, 0, reach)
    p.pace = 13
    aims.forEach((a, i) => {
      p.tips[i]!.copy(a.p)
      p.haste[i] = a.haste
    })
  })
  return <PlayerHand right scale={SCALE} hold={hold} wishes={wishes as never} freedom={0.6} elbow={RIGHT_ELBOW} plan={plan} />
}

const W = MELODICA.width / 2
const D = MELODICA.depth / 2
const BODY: Point[] = [[-W, 0, D], [W, 0, D], [-W, 0.5, -D], [W, 0.5, -D]]
const view = (aspect: number): View => {
  if (aspect < 1.15) return { points: [...BODY, [0, 0, 3.6]], rest: [1.18, -0.1, 0.06], crop: 0.48 }
  return { points: [...BODY, [-W - 3, 0.5, -1.1], [0, 0.5, -2.3], [0, 0.5, 2.9]], rest: [1.2, -0.08, 0.02], sway: 0.05 }
}

export function MelodicaModel({ keys: count, lit, targets, next = [], player = false, label, onSlow }: MelodicaProps) {
  const keys = useMemo(() => keysOf(count), [count])
  const name = useMemo(sign, [])
  useEffect(() => () => name.dispose(), [name])
  const left = useRef(newPlan(LEFT_TIPS))
  const shown = targets.length ? targets : lit
  const focus = useRef<Vector3 | null>(null)
  const heard = shown.length ? shown : next
  const at = heard.map((p) => keys.find((k) => k.midi === p.midi)?.x ?? 0)
  if (at.length) (focus.current ??= v(0, 0.5, 0)).setX(at.reduce((a, b) => a + b) / at.length)
  return (
    <Stage3D label={label} view={view} focus={focus} light={0.8} reach={12} wall={6} moving={player || lit.length > 0 || targets.length > 0} onSlow={onSlow}>
      <Keyboard keys={keys} lit={lit} targets={targets} />
      {keys.filter((k) => k.midi % 12 === 0).map((k) => (
        <mesh key={k.midi} position={[k.x, WHITE + 0.006, 1.28]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[k.width * 0.72, k.width * 0.72]} />
          <meshBasicMaterial map={name} transparent polygonOffset polygonOffsetFactor={-2} />
        </mesh>
      ))}
      <Fingers keys={keys} lit={lit} shown={shown} next={next} />
      {player && <PlayerHand scale={SCALE} hold={LEFT_HOLD} wishes={LEFT_WISH} elbow={LEFT_ELBOW} plan={left} />}
      <Air near={[-9.05, 0.42, -1.12]} far={[-11, 0.95, -0.9]} sag={[0, -0.15, 0.2]} inward color={AIR.blow} on={lit.length > 0} spread={0.4} size={0.055} />
    </Stage3D>
  )
}
