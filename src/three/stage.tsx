import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { CapsuleGeometry, Group, InstancedMesh, Mesh, MeshPhysicalMaterial, Object3D, SphereGeometry, Vector3 } from 'three'
import { studio } from './harp.ts'

export type Point = readonly [number, number, number]

/** Reflexos do estúdio, gerados no aparelho, sem baixar imagem. */
function Reflections({ power }: { power: number }) {
  const { gl, scene, invalidate } = useThree()
  useEffect(() => {
    const map = studio(gl)
    scene.environment = map
    scene.environmentIntensity = power
    invalidate()
    return () => {
      scene.environment = null
      map.dispose()
    }
  }, [gl, scene, power, invalidate])
  return null
}

/** Gira com o dedo e volta devagar à posição de tocar. */
function Turntable({ rest, children }: { rest: Point; children: ReactNode }) {
  const group = useRef<Group>(null)
  const [x, y, z] = rest
  const goal = useRef({ x, y })
  const { gl, invalidate } = useThree()
  useEffect(() => {
    const el = gl.domElement
    let from: { x: number; y: number } | null = null
    const down = (e: PointerEvent) => {
      from = { x: e.clientX, y: e.clientY }
      el.setPointerCapture(e.pointerId)
    }
    const move = (e: PointerEvent) => {
      if (!from) return
      goal.current.y = Math.max(y - 0.8, Math.min(y + 0.8, goal.current.y + (e.clientX - from.x) * 0.006))
      goal.current.x = Math.max(x - 1, Math.min(x + 0.7, goal.current.x + (e.clientY - from.y) * 0.006))
      from = { x: e.clientX, y: e.clientY }
      invalidate()
    }
    const up = () => {
      from = null
      goal.current = { x, y }
      invalidate()
    }
    const events = { pointerdown: down, pointermove: move, pointerup: up, pointercancel: up }
    for (const [name, act] of Object.entries(events)) el.addEventListener(name, act as EventListener)
    return () => {
      for (const [name, act] of Object.entries(events)) el.removeEventListener(name, act as EventListener)
    }
  }, [gl, invalidate, x, y])
  useFrame((_, dt) => {
    const r = group.current?.rotation
    if (!r) return
    const ease = 1 - Math.exp(-dt * 7)
    r.x += (goal.current.x - r.x) * ease
    r.y += (goal.current.y - r.y) * ease
    if (Math.abs(goal.current.x - r.x) + Math.abs(goal.current.y - r.y) > 0.002) invalidate()
  })
  return <group ref={group} rotation={[x, y, z]}>{children}</group>
}

/** Afasta a câmera até o instrumento caber na largura e na altura. */
function Fit({ box: [width, height, middle] }: { box: Point }) {
  const { camera, size, invalidate } = useThree()
  useEffect(() => {
    const half = Math.tan((('fov' in camera ? camera.fov : 30) * Math.PI) / 360) * 2
    camera.position.set(0, middle + 0.1, Math.max(height / half, width / half / (size.width / size.height)) + 1)
    camera.lookAt(0, middle, 0)
    camera.updateProjectionMatrix()
    invalidate()
  }, [camera, size, width, height, middle, invalidate])
  return null
}

/** Mede os quadros enquanto algo se mexe. O reconhecimento da nota tem prioridade. */
function Watch({ onSlow }: { onSlow: () => void }) {
  const seen = useRef({ frames: 0, time: 0 })
  useFrame((_, dt) => {
    const s = seen.current
    if (dt > 0.5) return
    s.frames++
    s.time += dt
    if (s.frames < 90) return
    if (s.time / s.frames > 0.045) onSlow()
    seen.current = { frames: 0, time: 0 }
  })
  return null
}

interface StageProps {
  label: string
  /** Largura, altura e centro vertical do que precisa caber. */
  box: Point
  rest: Point
  light?: number
  moving: boolean
  /** O aparelho não deu conta: trocar pelo desenho simples. */
  onSlow: () => void
  children: ReactNode
}

export function Stage3D({ label, box, rest, light = 1, moving, onSlow, children }: StageProps) {
  const [visible, setVisible] = useState(true)
  useEffect(() => {
    const check = () => setVisible(document.visibilityState === 'visible')
    document.addEventListener('visibilitychange', check)
    return () => document.removeEventListener('visibilitychange', check)
  }, [])
  return (
    <div className="stage3d" role="img" aria-label={label}>
      <Canvas dpr={[1, 1.75]} camera={{ fov: 30, position: [0, 0.1, 12] }} frameloop={visible && moving ? 'always' : 'demand'} gl={{ antialias: true, alpha: true, powerPreference: 'low-power' }}>
        <Reflections power={0.95 * light} />
        <Fit box={box} />
        <Watch onSlow={onSlow} />
        <directionalLight position={[-5, 9, 7]} intensity={2.1 * light} color="#fff0d6" />
        <Turntable rest={rest}>{children}</Turntable>
      </Canvas>
    </div>
  )
}

const DOTS = 14

/** Ar correndo de um ponto a outro. Abre em leque longe do instrumento. */
export function Air({ near, far, inward, color, faint = false }: { near: Point; far: Point; inward: boolean; color: string; faint?: boolean }) {
  const mesh = useRef<InstancedMesh>(null)
  const dummy = useMemo(() => new Object3D(), [])
  useFrame(({ clock }) => {
    if (!mesh.current) return
    for (let i = 0; i < DOTS; i++) {
      const phase = (clock.elapsedTime * (faint ? 0.55 : 1.15) + i / DOTS) % 1
      const away = inward ? 1 - phase : phase
      const spread = 0.05 + away * 0.3
      const turn = i * 2.4
      dummy.position.set(
        near[0] + (far[0] - near[0]) * away + Math.cos(turn) * spread,
        near[1] + (far[1] - near[1]) * away + Math.sin(turn) * spread * 0.7,
        near[2] + (far[2] - near[2]) * away,
      )
      dummy.scale.setScalar((faint ? 0.6 : 1) * (0.35 + 0.65 * Math.sin(Math.PI * phase)))
      dummy.updateMatrix()
      mesh.current.setMatrixAt(i, dummy.matrix)
    }
    mesh.current.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, DOTS]} frustumCulled={false}>
      <sphereGeometry args={[0.085, 12, 10]} />
      <meshBasicMaterial color={color} transparent opacity={faint ? 0.55 : 0.95} toneMapped={false} />
    </instancedMesh>
  )
}

const UP = new Vector3(0, 1, 0)
const [NEAR, FAR] = [1.75, 2.75]
const wood = new MeshPhysicalMaterial({ color: '#c98f55', roughness: 0.46, clearcoat: 0.35, clearcoatRoughness: 0.35, specularIntensity: 0.4 })
const ball = new MeshPhysicalMaterial({ color: '#8a5a2e', roughness: 0.5, clearcoat: 0.3, specularIntensity: 0.3 })
const parts = new Map<string, CapsuleGeometry>()
const segment = (r: number, length: number) => {
  const key = `${r}/${length}`
  if (!parts.has(key)) parts.set(key, new CapsuleGeometry(r, length - r * 1.5, 8, 20))
  return parts.get(key)!
}
const joint = new SphereGeometry(1, 20, 16)

interface FingerProps {
  /** De onde o dedo vem e onde a ponta encosta. */
  root: Point
  tip: Point
  /** Para onde a junta dobra. */
  bend?: Point
  size?: number
  speed?: number
}

/** Dedo articulado de madeira, como o das mãos de manequim: a ponta vai ao alvo e a junta acompanha. */
export function Finger({ root, tip, bend = [0, 1, 0], size = 0.33, speed = 26 }: FingerProps) {
  const [near, far, mid] = [useRef<Mesh>(null), useRef<Mesh>(null), useRef<Mesh>(null)]
  const { invalidate } = useThree()
  const now = useMemo(() => ({ tip: new Vector3(...tip), root: new Vector3(...root), a: new Vector3(), b: new Vector3(), dir: new Vector3() }), []) // eslint-disable-line
  useEffect(() => invalidate(), [tip, root, invalidate])
  useFrame((_, dt) => {
    if (!near.current || !far.current || !mid.current) return
    const ease = 1 - Math.exp(-dt * speed)
    now.a.set(...tip)
    now.b.set(...root)
    if (now.tip.distanceTo(now.a) + now.root.distanceTo(now.b) > 0.005) invalidate()
    now.tip.lerp(now.a, ease)
    now.root.lerp(now.b, ease)
    // Dois ossos de tamanho fixo: a junta sai da linha entre a raiz e a ponta.
    now.dir.subVectors(now.root, now.tip)
    const reach = Math.min(now.dir.length(), NEAR + FAR - 0.02)
    now.dir.normalize()
    const along = (NEAR ** 2 - FAR ** 2 + reach ** 2) / (2 * reach)
    const off = Math.sqrt(Math.max(0, NEAR ** 2 - along ** 2))
    const side = now.a.set(...bend).addScaledVector(now.dir, -now.dir.dot(now.a.set(...bend))).normalize()
    const knee = now.b.copy(now.tip).addScaledVector(now.dir, along).addScaledVector(side, off)
    mid.current.position.copy(knee)
    near.current.position.lerpVectors(now.tip, knee, 0.5)
    near.current.quaternion.setFromUnitVectors(UP, now.dir.subVectors(knee, now.tip).normalize())
    far.current.position.lerpVectors(knee, now.root, 0.5)
    far.current.quaternion.setFromUnitVectors(UP, now.dir.subVectors(now.root, knee).normalize())
  })
  return (
    <>
      <mesh ref={near} geometry={segment(size, NEAR)} material={wood} />
      <mesh ref={far} geometry={segment(size * 1.1, FAR)} material={wood} />
      <mesh ref={mid} geometry={joint} material={ball} scale={size * 1.12} />
    </>
  )
}
