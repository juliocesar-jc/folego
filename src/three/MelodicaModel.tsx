import { useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { CanvasTexture, Color, Group, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, PlaneGeometry, SRGBColorSpace, Vector3, type MeshStandardMaterial, type Object3D, type ShaderMaterial } from 'three'
import type { Play } from '../music/instrument.ts'
import { Air, AIR, haloMaterial } from './air.tsx'
import { useTick } from './beat.tsx'
import { fit, free, useModel } from './load.ts'
import { keysOf, MELODICA, melodicaBody, type Key } from './melodica.ts'
import { slab } from './mesh.ts'
import { damp } from './motion.ts'
import { newPlan, PlayerHand } from './PlayerHand.tsx'
import { useQuality } from './quality.ts'
import { Stage3D, type Point, type View } from './stage.tsx'

export interface MelodicaProps {
  keys: number
  lit: Play[]
  targets: Play[]
  /** Próxima nota: a mão já se desloca para ela. */
  next?: Play[]
  /** Mostra também a mão que segura a alça. */
  player?: boolean
  /** Nota que se espera da pessoa. */
  asking?: string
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

/** Nome da nota impresso na tecla, como o adesivo de quem está aprendendo. */
function sign(name: string, outline = true): CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const c = canvas.getContext('2d')!
  const t = new CanvasTexture(canvas)
  const draw = () => {
    c.clearRect(0, 0, 128, 128)
    // Letra clara com contorno escuro: lê-se na branca, na preta e por cima do dedo.
    c.fillStyle = outline ? '#fffaf2' : '#fff'
    c.strokeStyle = INK
    c.lineWidth = 20
    c.lineJoin = 'round'
    c.textAlign = 'center'
    c.font = '750 78px "Archivo Variable", sans-serif'
    if (outline) c.strokeText(name, 64, 91, 106)
    c.fillText(name, 64, 91, 106)
    t.needsUpdate = true
  }
  draw()
  void document.fonts.load('750 78px "Archivo Variable"').then(draw, () => {})
  t.colorSpace = SRGBColorSpace
  t.anisotropy = 4
  return t
}

/** Cor do plástico aceso e da luz que ele solta: soando e esperando. */
const HOT = { skin: new Color('#e23c08'), light: new Color('#ff5a14') }
const WARM = { skin: new Color('#f2a024'), light: new Color('#ff9c1a') }
const PLATE = new PlaneGeometry(1, 1)
/** Na branca, o nome fica na frente das pretas, onde a tecla é larga; o dedo por cima é translúcido. */
const NAME = { white: 0.95, black: -0.28 }

interface Lamp {
  glow: Mesh<PlaneGeometry, ShaderMaterial>
  name: Mesh<PlaneGeometry, MeshBasicMaterial>
}

/** Luz que escapa pelas frestas da tecla acesa e cai nas vizinhas, e o nome dela. Só existe para as teclas já usadas. */
function lampOf(key: Key, node: Object3D, root: Object3D): Lamp {
  const m = haloMaterial()
  const [back, end] = [hinge + 0.06, key.black ? blackFront : front]
  m.uniforms.box!.value.set(key.width / 2, (end - back) / 2)
  m.uniforms.round!.value = 0.05
  m.uniforms.line!.value = 0
  m.uniforms.glow!.value = 0.34
  const glow = new Mesh(PLATE, m)
  glow.position.set(key.x, WHITE + 0.012, (back + end) / 2)
  glow.scale.set(key.width + 0.9, end - back + 0.9, 1)
  glow.renderOrder = 2
  glow.rotation.x = -Math.PI / 2
  // Sem teste de profundidade e depois da mão: o nome nunca fica atrás da preta vizinha nem do dedo.
  const print = new MeshBasicMaterial({ transparent: true, depthWrite: false, depthTest: false, toneMapped: false })
  const name = new Mesh(PLATE, print)
  // Grande o bastante para se ler no celular, mesmo sobrando um fio para fora da tecla.
  const side = key.black ? 0.5 : 0.46
  name.scale.set(side, side, 1)
  name.position.set(0, (key.black ? BLACK : WHITE) - node.position.y + 0.008, (key.black ? NAME.black : NAME.white) - hinge)
  name.renderOrder = 5
  name.rotation.x = -Math.PI / 2
  root.add(glow)
  node.add(name)
  return { glow, name }
}

/** Teclado com vida: cada tecla gira no eixo de trás e guarda o quanto está afundada e acesa. */
function Keyboard({ keys, lit, targets, player }: { keys: Key[]; lit: Play[]; targets: Play[]; player: boolean }) {
  const model = useModel(keys.length === 37 ? 'escaleta-37' : 'escaleta')
  const quality = useQuality()
  const { invalidate } = useThree()
  const { root, parts } = useMemo(() => {
    const root = new Group()
    const body = model ? fit(model.clone(), quality) : melodicaBody()
    root.add(body)
    const made = model ? null : plainKeys(keys)
    root.traverse((o) => { o.castShadow = o.receiveShadow = true })
    const parts = keys.map((k) => {
      const node = made?.get(k.midi) ?? body.getObjectByName(`tecla-${k.midi}`)!
      if (made) root.add(node)
      const mats: MeshStandardMaterial[] = []
      node.traverse((o) => {
        if (!(o instanceof Mesh)) return
        o.receiveShadow = true
        // As brancas são um plano só: a sombra delas não cai em lugar nenhum que se veja.
        o.castShadow = k.black
        // Cada tecla acende sozinha, então cada uma tem o seu material.
        o.material = (o.material as MeshStandardMaterial).clone()
        mats.push(o.material as MeshStandardMaterial)
      })
      return { key: k, node, mats, base: mats.map((m) => m.color.clone()), rest: node.rotation.x, down: 0, heat: 0, hot: false, quiet: 0, lamp: null as Lamp | null, label: '' }
    })
    root.traverse((o) => {
      // Superfícies vistas de quina erram a profundidade e furam a mão com pontinhos: recuam conforme a inclinação.
      if (o instanceof Mesh) Object.assign(o.material as MeshStandardMaterial, { polygonOffset: true, polygonOffsetFactor: 0.75, polygonOffsetUnits: 0 })
    })
    return { root, parts }
  }, [model, keys, quality])
  const signs = useMemo(() => new Map<string, CanvasTexture>(), [])
  useEffect(() => () => signs.forEach((t) => t.dispose()), [signs])
  useEffect(() => () => free(root), [root])
  useEffect(() => invalidate(), [lit, targets, invalidate])
  useTick((dt) => {
    for (const p of parts) {
      const on = lit.find((n) => n.midi === p.key.midi)
      const due = on ? undefined : targets.find((n) => n.midi === p.key.midi)
      p.quiet = on ? 0 : p.quiet + dt
      // Vendo tocar, a tecla que acabou de soar só apaga: virar amarela no respiro entre as notas parecia outra ordem.
      // Passado um tempo a música está parada, e a tecla volta a mostrar onde a pessoa está.
      if (!on && p.heat < 0.01 && (!due || p.quiet > PAUSED)) p.hot = false
      const want = player && p.hot ? undefined : due
      const heat = on ? 1 : want ? 0.8 : 0
      if (!heat && p.heat < 0.002 && p.down < 0.0005) {
        if (p.lamp?.glow.visible) p.lamp.glow.visible = p.lamp.name.visible = false
        continue
      }
      p.down = damp(p.down, on ? press : 0, on ? 42 : 26, dt)
      // Apaga mais depressa do que se vê: a nota anterior não pode disputar com a nova.
      p.heat = damp(p.heat, heat, on ? 34 : 22, dt)
      if (on || want) {
        p.hot = !!on
        p.lamp ??= lampOf(p.key, p.node, root)
        p.label = (on ?? want)!.label
        if (!signs.has(p.label)) signs.set(p.label, sign(p.label))
        p.lamp.name.material.map = signs.get(p.label)!
      }
      p.node.rotation.x = p.rest + p.down
      const tint = p.hot ? HOT : WARM
      p.mats.forEach((m, i) => {
        m.color.copy(p.base[i]!).lerp(tint.skin, p.heat * 0.92)
        m.emissive.copy(tint.light)
        m.emissiveIntensity = p.heat * (p.hot ? 0.6 : 0.4)
      })
      if (p.lamp) {
        const u = p.lamp.glow.material.uniforms
        p.lamp.glow.visible = p.lamp.name.visible = true
        u.tint!.value.copy(tint.light)
        u.power!.value = p.heat * (p.hot ? 1 : 0.6)
        p.lamp.name.material.opacity = p.heat
      }
      if (Math.abs(p.heat - heat) > 0.002 || Math.abs(p.down - (on ? press : 0)) > 0.0005) invalidate()
    }
  })
  return <primitive object={root} />
}
const INK = '#3a0f02'
/** Silêncio, em segundos, depois do qual já não é um respiro entre notas. */
const PAUSED = 1.1

const REST = -MELODICA.depth / 2
const LEFT_TIPS: Point[] = [[-6.2, -0.2, 0.9], [-5.1, 0.05, REST - 0.05], [-4.45, 0.12, REST - 0.05], [-3.8, 0.05, REST - 0.05], [-3.2, -0.1, REST - 0.05]]
const LEFT_HOLD = { at: v(-4.2, -1.25, -0.6), fingers: v(0.05, 0, -1), back: v(0, -1, 0.1) }
const LEFT_WISH = LEFT_TIPS.map((p, finger) => ({ finger, target: v(...p), middle: finger ? 1.1 : 0.4, root: finger ? 0.7 : 0.2 }))
const LEFT_ELBOW = v(-0.35, -0.55, 0.9)
/**
 * Onde cada dedo toca a tecla branca, do polegar ao mínimo: perto da borda, no arco natural da mão.
 * Assim quase toda a tecla acesa fica à vista, atrás da ponta do dedo.
 */
const TOUCH = [1.4, 1.3, 1.22, 1.27, 1.36]
/** O polegar espera fora do teclado; para tocar, a mão entra `THUMB_IN`. */
const THUMB_REST = 2.05
const THUMB_IN = 0.55
/** Dedo parado: acima da tecla e um pouco recolhido, para o que toca ser o mais comprido. */
const IDLE = { up: 0.42, back: 0.16 }
const RIGHT_ELBOW = v(0.4, 0.05, 1)
const UP = v(0, 1, 0)
/** A polpa amassa um pouco ao apertar. */
const SOFT = 0.02

function Fingers({ keys, lit, shown, next }: { keys: Key[]; lit: Play[]; shown: Play[]; next: Play[] }) {
  const step = keys.find((k) => k.white === 1)!.x - keys.find((k) => k.white === 0)!.x
  const zero = keys.find((k) => k.white === 0)!.x
  // A pose de base cobre cinco brancas a partir da tecla zero; o deslocamento leva a mão pelo teclado.
  const [hold, wishes] = useMemo(() => {
    const tips = [1, 2, 3, 4, 5].map((f) => v((f - 1) * step, WHITE, f === 1 ? THUMB_REST : TOUCH[f - 1]!))
    return [
      { at: v(2.35 * step, 1.3, 3.7), fingers: v(-0.04, -0.1, -1), back: v(0.06, 1, -0.12) },
      tips.map((target, finger) => ({ finger, target, normal: UP, middle: finger ? 0.55 : 0.2, root: finger ? 0.45 : 0.15, weight: finger ? 1 : 0.2 })),
    ] as const
  }, [step])
  const plan = useRef(newPlan(wishes.map((w) => w.target.toArray())))
  const place = useRef(7)
  /** Depois que o polegar entra, a mão fica até mudar de posição: entrar e sair a cada nota parecia um soco. */
  const inside = useRef(false)
  const find = (notes: Play[]) => notes.flatMap((p) => {
    const key = keys.find((k) => k.midi === p.midi)
    return key ? [{ key, finger: p.finger ?? 0, down: lit.some((l) => l.midi === p.midi) }] : []
  })
  const pressed = find(shown)
  // Antes da troca, a mão já anda para a próxima posição, mas só se nada estiver soando.
  const lead = lit.length ? pressed : next.length ? find(next) : pressed
  const guide = lead.find((p) => p.finger)
  const low = lead.length ? Math.min(...lead.map((p) => Math.floor(p.key.white))) : null
  const was = place.current
  if (guide) place.current = Math.floor(guide.key.white) - guide.finger + 1
  else if (low !== null && (low < place.current || Math.max(...lead.map((p) => p.key.white)) > place.current + 4)) place.current = lead.length > 1 ? low : low - 1
  const own = (list: typeof pressed, f: number) => list.find((p) => (p.finger || Math.max(1, Math.min(5, Math.floor(p.key.white) - place.current + 1))) === f)
  const soon = lit.length ? [] : find(next)
  const deep = pressed.some((p) => p.key.black)
  const thumb = own(pressed, 1) ?? own(soon, 1)
  if (thumb) inside.current = true
  else if (place.current !== was) inside.current = false
  // Salto grande: com a nota ainda soando, a mão já se inclina para a próxima, presa pelo dedo que toca.
  const ahead = lit.length ? find(next).find((p) => p.finger) : undefined
  const far = ahead ? Math.floor(ahead.key.white) - ahead.finger + 1 - place.current : 0
  const lean = Math.abs(far) > 1 ? Math.max(-1.2, Math.min(1.2, far * 0.35)) : 0
  const reach = Math.min(deep ? -0.3 : 0, inside.current ? -THUMB_IN - (thumb?.key.black ? 0.4 : 0) : 0)
  const aims = [1, 2, 3, 4, 5].map((f) => {
    const hit = own(pressed, f) ?? own(soon, f)
    const touch = TOUCH[f - 1]!
    if (!hit) {
      const z = f === 1 ? THUMB_REST + reach * 0.8 : touch + IDLE.back + reach * 0.3
      return { p: v(zero + place.current * step + (f - 1) * step, WHITE + (f === 1 ? 0.2 : IDLE.up), z), haste: 18, light: 0, grip: false }
    }
    const { key, down } = hit
    const z = key.black ? 0.46 : touch
    const top = key.black ? BLACK : WHITE
    // A tecla desce girando: perto da frente, o dedo desce mais.
    return { p: v(key.x, top + (down ? -press * (z - hinge) - SOFT : 0.16), z), haste: down ? 40 : 24, light: down ? 1 : 0, grip: down }
  })
  // A tecla pedida ou soando aparece através da mão, inteira: a ponta do dedo vira um contorno sobre ela.
  const seen = pressed[0]
  const open = seen && {
    x: seen.key.x, half: seen.key.width / 2, back: hinge,
    front: seen.key.black ? blackFront : front,
    top: seen.key.black ? BLACK : WHITE,
  }
  useTick(() => {
    const p = plan.current
    p.window = open ?? null
    p.shift.set(zero + (place.current + lean) * step, 0, reach)
    p.pace = 13
    p.tint.copy(HOT.light).multiplyScalar(2.6)
    aims.forEach((a, i) => {
      p.tips[i]!.copy(a.p)
      p.haste[i] = a.haste
      p.light[i] = a.light
      p.grip[i] = a.grip
    })
  })
  return <PlayerHand right scale={SCALE} hold={hold} wishes={wishes as never} freedom={0.6} elbow={RIGHT_ELBOW} plan={plan} clear />
}

const W = MELODICA.width / 2
const D = MELODICA.depth / 2
const BODY: Point[] = [[-W, 0, D], [W, 0, D], [-W, 0.5, -D], [W, 0.5, -D]]
const view = (aspect: number): View => {
  if (aspect < 1.15) return { points: [...BODY, [0, 0, 3.6]], rest: [1.28, -0.09, 0.06], crop: 0.48 }
  return { points: [...BODY, [-W - 3, 0.5, -1.1], [0, 0.5, -2.3], [0, 0.5, 2.9]], rest: [1.29, -0.07, 0.02], sway: 0.05 }
}

export function MelodicaModel({ keys: count, lit, targets, next = [], player = false, asking, label, onSlow }: MelodicaProps) {
  const keys = useMemo(() => keysOf(count), [count])
  const name = useMemo(() => sign('Dó', false), [])
  useEffect(() => () => name.dispose(), [name])
  const left = useRef(newPlan(LEFT_TIPS))
  const shown = targets.length ? targets : lit
  const focus = useRef<Vector3 | null>(null)
  const heard = shown.length ? shown : next
  const at = heard.map((p) => keys.find((k) => k.midi === p.midi)?.x ?? 0)
  if (at.length) (focus.current ??= v(0, 0.5, 0)).setX(at.reduce((a, b) => a + b) / at.length)
  return (
    <Stage3D label={label} view={view} focus={focus} light={0.8} reach={12} wall={6} playing={lit.length > 0} asking={asking} onSlow={onSlow}>
      <Keyboard keys={keys} lit={lit} targets={targets} player={player} />
      {keys.filter((k) => k.midi % 12 === 0).map((k) => (
        <mesh key={k.midi} visible={!shown.some((p) => p.midi === k.midi)} position={[k.x, WHITE + 0.006, 1.28]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[k.width * 0.72, k.width * 0.72]} />
          <meshBasicMaterial map={name} color="#5c6a65" transparent polygonOffset polygonOffsetFactor={-2} />
        </mesh>
      ))}
      <Fingers keys={keys} lit={lit} shown={shown} next={next} />
      {player && <PlayerHand scale={SCALE} hold={LEFT_HOLD} wishes={LEFT_WISH} elbow={LEFT_ELBOW} plan={left} />}
      <Air near={[-9.05, 0.42, -1.12]} far={[-11, 0.95, -0.9]} sag={[0, -0.15, 0.2]} inward color={AIR.blow} on={lit.length > 0} spread={0.4} size={0.055} />
    </Stage3D>
  )
}
