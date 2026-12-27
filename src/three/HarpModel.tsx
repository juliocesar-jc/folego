import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { Color, Group, MeshStandardMaterial } from 'three'
import type { Direction, Spot } from '../music/harmonica.ts'
import { combGeometry, coverGeometry, engraving, HARP, holeX as x } from './harp.ts'
import { Air, Finger, Stage3D } from './stage.tsx'

export interface HarpProps {
  letter: string
  lit: Spot[]
  targets?: Spot[]
  label: string
  /** Mostra as mãos e a boca de quem toca. */
  player?: boolean
  onSlow: () => void
}

const HOLE = HARP.hole
const FACE = HARP.depth / 2
const LID = HARP.comb / 2 + 0.075
const COLORS = { blow: '#ff7a45', draw: '#4fb0ff' }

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
        <meshStandardMaterial color={on ? COLORS[on] : '#030504'} emissive={new Color(on ? COLORS[on] : '#000000')} emissiveIntensity={on ? 1.6 : 0} roughness={1} />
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

function Body({ letter, lit, targets }: Pick<HarpProps, 'letter' | 'lit'> & { targets: Spot[] }) {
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
        <Hole key={hole} hole={hole} on={lit.find((s) => s.hole === hole)?.dir} wanted={targets.find((t) => t.hole === hole)?.dir} />
      ))}
    </>
  )
}

/** Lábios em volta do furo: deslizam de um para o outro, como a boca faz. */
function Mouth({ spots }: { spots: Spot[] }) {
  const group = useRef<Group>(null)
  const [first, last] = [spots[0], spots.at(-1)]
  const aim = useRef({ x: x(4), wide: 1 })
  if (first && last) aim.current = { x: (x(first.hole) + x(last.hole)) / 2, wide: 1 + Math.abs(last.hole - first.hole) * 0.9 }
  useFrame((_, dt) => {
    const g = group.current
    if (!g) return
    const ease = 1 - Math.exp(-dt * 20)
    g.position.x += (aim.current.x - g.position.x) * ease
    g.scale.x += (aim.current.wide - g.scale.x) * ease
  })
  const color = first ? COLORS[first.dir] : '#8a5a2e'
  return (
    <group ref={group} position={[aim.current.x, 0, FACE + 0.12]}>
      <mesh scale={[1.05, 0.8, 1.3]}>
        <torusGeometry args={[0.47, 0.13, 18, 48]} />
        <meshPhysicalMaterial color="#c98f55" roughness={0.42} clearcoat={0.4} emissive={color} emissiveIntensity={first ? 0.35 : 0} />
      </mesh>
    </group>
  )
}

export function HarpModel({ letter, lit, targets = [], label, player = false, onSlow }: HarpProps) {
  const waiting = targets.filter((t) => !lit.some((s) => s.hole === t.hole && s.dir === t.dir))
  const air = (s: Spot, faint: boolean) => (
    <Air key={`${faint}${s.dir}${s.hole}`} near={[x(s.hole), 0, FACE + 0.15]} far={[x(s.hole), 0, FACE + 2.15]} inward={s.dir === 'blow'} color={COLORS[s.dir]} faint={faint} />
  )
  return (
    <Stage3D label={label} box={[HARP.width + (player ? 2.6 : 0.7), player ? 3.5 : 2.9, -0.1]} rest={[0.5, -0.1, 0]} moving={player || lit.length > 0 || targets.length > 0} onSlow={onSlow}>
      <Body letter={letter} lit={lit} targets={targets} />
      {player && (
        <>
          <Mouth spots={lit} />
          {[-1, 1].map((s) => (
            <group key={s}>
              <Finger root={[s * 7.75, 1.3, -1.7]} tip={[s * 3.5, 1.2, -0.85]} />
              <Finger root={[s * 7.8, 0.5, -2.2]} tip={[s * 4.3, 0.62, -1.7]} />
              <Finger root={[s * 7.7, -1.5, -0.9]} tip={[s * 3.7, -1.15, 0]} bend={[0, -1, -0.4]} size={0.37} />
            </group>
          ))}
        </>
      )}
      {lit.map((s) => air(s, false))}
      {waiting.map((s) => air(s, true))}
    </Stage3D>
  )
}
