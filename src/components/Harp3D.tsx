import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Color, Group, InstancedMesh, MeshStandardMaterial, Object3D } from 'three'
import { combGeometry, coverGeometry, engraving, HARP, holeX as x, studio } from '../three/harp.ts'
import type { Direction, Spot } from '../music/harmonica.ts'

export interface Harp3DProps {
  letter: string
  lit: Spot[]
  targets?: Spot[]
  label: string
  /** O aparelho não deu conta: trocar pelo desenho simples. */
  onSlow: () => void
}

const HOLE = HARP.hole
const FACE = HARP.depth / 2
const LID = HARP.comb / 2 + 0.075
const COLORS = { blow: '#ff7a45', draw: '#4fb0ff' }

/** Reflexos do estúdio para o metal, gerados no aparelho, sem baixar imagem. */
function Reflections() {
  const { gl, scene, invalidate } = useThree()
  useEffect(() => {
    const map = studio(gl)
    scene.environment = map
    scene.environmentIntensity = 0.95
    invalidate()
    return () => {
      scene.environment = null
      map.dispose()
    }
  }, [gl, scene, invalidate])
  return null
}

const DOTS = 14

/** Ar entrando (soprar) ou saindo (aspirar) pelo furo. */
function Air({ spot, faint }: { spot: Spot; faint: boolean }) {
  const mesh = useRef<InstancedMesh>(null)
  const dummy = useMemo(() => new Object3D(), [])
  useFrame(({ clock }) => {
    if (!mesh.current) return
    for (let i = 0; i < DOTS; i++) {
      const phase = (clock.elapsedTime * (faint ? 0.55 : 1.15) + i / DOTS) % 1
      const near = spot.dir === 'blow' ? 1 - phase : phase
      const spread = 0.05 + near * 0.3
      const turn = i * 2.4
      dummy.position.set(x(spot.hole) + Math.cos(turn) * spread, Math.sin(turn) * spread * 0.7, FACE + 0.15 + near * 2)
      dummy.scale.setScalar((faint ? 0.6 : 1) * (0.35 + 0.65 * Math.sin(Math.PI * phase)))
      dummy.updateMatrix()
      mesh.current.setMatrixAt(i, dummy.matrix)
    }
    mesh.current.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, DOTS]} frustumCulled={false}>
      <sphereGeometry args={[0.085, 12, 10]} />
      <meshBasicMaterial color={COLORS[spot.dir]} transparent opacity={faint ? 0.55 : 0.95} toneMapped={false} />
    </instancedMesh>
  )
}

function Hole({ hole, on, wanted }: { hole: number; on?: Direction; wanted?: Direction }) {
  const frame = useRef<MeshStandardMaterial>(null)
  useFrame(({ clock }) => {
    if (frame.current && wanted) frame.current.emissiveIntensity = 1.1 + 0.7 * Math.sin(clock.elapsedTime * 5)
  })
  const half = HOLE / 2 + 0.05
  return (
    <group position={[x(hole), 0, FACE]}>
      <mesh position={[0, 0, -0.5]}>
        <boxGeometry args={[HOLE, 0.44, 0.05]} />
        <meshStandardMaterial
          color={on ? COLORS[on] : '#030504'}
          emissive={new Color(on ? COLORS[on] : '#000000')}
          emissiveIntensity={on ? 1.6 : 0}
          roughness={1}
        />
      </mesh>
      {on && <pointLight color={COLORS[on]} intensity={3} distance={2.4} position={[0, 0, 0.5]} />}
      {wanted && [
        [0, 0.27, HOLE + 0.17, 0.07], [0, -0.27, HOLE + 0.17, 0.07], [half, 0, 0.07, 0.5], [-half, 0, 0.07, 0.5],
      ].map(([px, py, w, h], i) => (
        <mesh key={i} position={[px!, py!, 0.03]}>
          <boxGeometry args={[w!, h!, 0.06]} />
          <meshStandardMaterial ref={i === 0 ? frame : undefined} color={COLORS[wanted]} emissive={COLORS[wanted]} emissiveIntensity={1.2} />
        </mesh>
      ))}
    </group>
  )
}

function Body({ letter, lit, targets }: Pick<Harp3DProps, 'letter' | 'lit'> & { targets: Spot[] }) {
  const { invalidate } = useThree()
  const comb = useMemo(combGeometry, [])
  const cover = useMemo(coverGeometry, [])
  const print = useMemo(() => engraving(letter), [letter])
  useEffect(() => () => print.dispose(), [print])
  useEffect(() => {
    // A fonte da gravação pode chegar depois do primeiro quadro.
    void document.fonts.ready.then(() => invalidate())
    return () => {
      comb.dispose()
      cover.dispose()
    }
  }, [comb, cover, invalidate])
  const brass = <meshStandardMaterial color="#efb345" metalness={1} roughness={0.34} emissive="#8a5205" emissiveIntensity={0.55} />
  return (
    <>
      <mesh geometry={comb}><meshPhysicalMaterial color="#141a18" roughness={0.34} specularIntensity={0.35} /></mesh>
      {[1, -1].map((s) => (
        <group key={s}>
          <mesh position={[0, s * (HARP.comb / 2 + 0.035), 0]}><boxGeometry args={[HARP.width - 0.16, 0.07, HARP.depth - 0.14]} />{brass}</mesh>
          <mesh geometry={cover} position={[0, s * LID, 0]} scale={[1, s, 1]}>
            <meshPhysicalMaterial key={letter} specularIntensity={0} color="#ffffff" map={s > 0 ? print : null} metalnessMap={s > 0 ? print : null} metalness={1} roughness={0.2} side={2} />
          </mesh>
          {[-1, 1].map((e) => <mesh key={e} position={[e * (HARP.width / 2 - 0.32), s * (HARP.comb / 2 + 0.12), 0.1]}><cylinderGeometry args={[0.1, 0.12, 0.05, 20]} />{brass}</mesh>)}
        </group>
      ))}
      {Array.from({ length: 10 }, (_, i) => i + 1).map((hole) => (
        <Hole
          key={hole}
          hole={hole}
          on={lit.find((s) => s.hole === hole)?.dir}
          wanted={targets.find((t) => t.hole === hole)?.dir}
        />
      ))}
    </>
  )
}

const REST = { x: 0.5, y: -0.1 }

/** Gira com o dedo e volta devagar à posição de tocar. */
function Turntable({ children }: { children: React.ReactNode }) {
  const group = useRef<Group>(null)
  const goal = useRef({ ...REST })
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
      goal.current.y = Math.max(-0.9, Math.min(0.9, goal.current.y + (e.clientX - from.x) * 0.006))
      goal.current.x = Math.max(-0.5, Math.min(1.1, goal.current.x + (e.clientY - from.y) * 0.006))
      from = { x: e.clientX, y: e.clientY }
      invalidate()
    }
    const up = () => {
      from = null
      goal.current = { ...REST }
      invalidate()
    }
    el.addEventListener('pointerdown', down)
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', up)
    return () => {
      el.removeEventListener('pointerdown', down)
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up)
      el.removeEventListener('pointercancel', up)
    }
  }, [gl, invalidate])
  useFrame((_, dt) => {
    const r = group.current?.rotation
    if (!r) return
    const ease = 1 - Math.exp(-dt * 7)
    r.x += (goal.current.x - r.x) * ease
    r.y += (goal.current.y - r.y) * ease
    if (Math.abs(goal.current.x - r.x) + Math.abs(goal.current.y - r.y) > 0.002) invalidate()
  })
  return <group ref={group} rotation={[REST.x, REST.y, 0]}>{children}</group>
}

/** Afasta a câmera até a gaita caber na largura e na altura. */
function Fit() {
  const { camera, size, invalidate } = useThree()
  useEffect(() => {
    const fov = (('fov' in camera ? camera.fov : 30) * Math.PI) / 180
    const tall = 2.9 / (2 * Math.tan(fov / 2))
    const wide = (HARP.width + 0.7) / (2 * Math.tan(fov / 2) * (size.width / size.height))
    camera.position.set(0, 0.1, Math.max(tall, wide) + 1)
    camera.lookAt(0, -0.1, 0)
    camera.updateProjectionMatrix()
    invalidate()
  }, [camera, size, invalidate])
  return null
}

/** Mede os quadros enquanto o ar anima. O reconhecimento da nota tem prioridade. */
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

export default function Harp3D({ letter, lit, targets = [], label, onSlow }: Harp3DProps) {
  const [visible, setVisible] = useState(true)
  useEffect(() => {
    const check = () => setVisible(document.visibilityState === 'visible')
    document.addEventListener('visibilitychange', check)
    return () => document.removeEventListener('visibilitychange', check)
  }, [])
  const waiting = targets.filter((t) => !lit.some((s) => s.hole === t.hole && s.dir === t.dir))
  const moving = lit.length > 0 || targets.length > 0
  return (
    <div className="harp3d" role="img" aria-label={label}>
      <Canvas
        dpr={[1, 1.75]}
        camera={{ fov: 30, position: [0, 0.1, 12] }}
        frameloop={visible && moving ? 'always' : 'demand'}
        gl={{ antialias: true, alpha: true, powerPreference: 'low-power' }}
      >
        <Reflections />
        <Fit />
        <Watch onSlow={onSlow} />
        <directionalLight position={[-5, 9, 7]} intensity={2.1} color="#fff0d6" />
        <Turntable>
          <Body letter={letter} lit={lit} targets={targets} />
          {lit.map((s) => <Air key={`${s.dir}${s.hole}`} spot={s} faint={false} />)}
          {waiting.map((s) => <Air key={`w${s.dir}${s.hole}`} spot={s} faint />)}
        </Turntable>
      </Canvas>
    </div>
  )
}
