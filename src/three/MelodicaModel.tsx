import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { CanvasTexture, Group, Mesh, SRGBColorSpace } from 'three'
import type { Play } from '../music/instrument.ts'
import { keysOf, melodicaBody, type Key } from './melodica.ts'
import { slab } from './mesh.ts'
import { Air, Finger, Stage3D, type Point } from './stage.tsx'

export interface MelodicaProps {
  keys: number
  lit: Play[]
  targets: Play[]
  label: string
  onSlow: () => void
}

const BACK = -0.94

/** Tecla que gira no eixo de trás. */
function KeyMesh({ k, down, wanted, geometry }: { k: Key; down: boolean; wanted: boolean; geometry: ReturnType<typeof slab> }) {
  const group = useRef<Group>(null)
  const { invalidate } = useThree()
  useEffect(() => invalidate(), [down, wanted, invalidate])
  useFrame((_, dt) => {
    const r = group.current?.rotation
    if (!r) return
    const goal = down ? 0.075 : 0
    r.x += (goal - r.x) * (1 - Math.exp(-dt * 34))
    if (Math.abs(goal - r.x) > 0.001) invalidate()
  })
  const glow = down ? '#ff7a45' : '#ffb64a'
  return (
    <group ref={group} position={[k.x, k.black ? 0.74 : 0.56, BACK]}>
      <mesh geometry={geometry} position={[0, 0, k.black ? 0.82 : 1.38]}>
        <meshPhysicalMaterial color={down ? '#ff8a55' : wanted ? '#ffcf7a' : k.black ? '#0c0e0d' : '#f1ede2'} emissive={down || wanted ? glow : '#000000'} emissiveIntensity={down ? 0.9 : wanted ? 0.5 : 0} roughness={0.38} specularIntensity={0.4} />
      </mesh>
    </group>
  )
}

/** Nome gravado nas teclas dó, para a pessoa se achar. */
function sign(): CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const c = canvas.getContext('2d')!
  c.fillStyle = '#4b5a55'
  c.textAlign = 'center'
  c.font = '700 74px "Archivo Variable", sans-serif'
  c.fillText('Dó', 64, 88)
  const t = new CanvasTexture(canvas)
  t.colorSpace = SRGBColorSpace
  return t
}

export function MelodicaModel({ keys: count, lit, targets, label, onSlow }: MelodicaProps) {
  const body = useMemo(melodicaBody, [])
  const keys = useMemo(() => keysOf(count), [count])
  const [white, black, name] = useMemo(() => [
    slab(keys.find((k) => !k.black)!.width, 2.7, 0.2, 0.07, 0.03), slab(keys.find((k) => k.black)!.width, 1.62, 0.26, 0.07, 0.04), sign(),
  ] as const, [keys])
  useEffect(() => () => body.traverse((o) => o instanceof Mesh && o.geometry.dispose()), [body])
  useEffect(() => () => { white.dispose(); black.dispose(); name.dispose() }, [white, black, name])

  // A mão cobre cinco brancas seguidas e só anda quando a nota pede.
  const spread = keys.find((k) => k.white === 1)!.x - keys.find((k) => k.white === 0)!.x
  const zero = keys.find((k) => k.white === 0)!.x
  const place = useRef(7)
  const shown = targets.length ? targets : lit
  const pressed = shown.flatMap((p) => {
    const key = keys.find((k) => k.midi === p.midi)
    return key ? [{ key, finger: p.finger ?? 0, down: lit.some((l) => l.midi === p.midi) }] : []
  })
  const guide = pressed.find((p) => p.finger)
  if (guide) place.current = Math.floor(guide.key.white) - guide.finger + 1
  else if (pressed[0]) {
    const at = Math.floor(pressed[0].key.white)
    if (at < place.current || at > place.current + 4) place.current = at - 1
  }
  const fingers = [1, 2, 3, 4, 5].map((f) => {
    const own = pressed.find((p) => (p.finger || Math.floor(p.key.white) - place.current + 1) === f)
    const at = zero + (place.current + f - 1) * spread
    const root: Point = [zero + (place.current + 2) * spread + (f - 3) * 0.78, 1.5, f === 1 ? 5.2 : 5.75]
    if (!own) return { f, root, tip: [at, 1.5, f === 1 ? 1.95 : 1.65 - (f === 3 ? 0.12 : 0)] as Point }
    const { key, down } = own
    const y = (key.black ? 1.32 : 1.1) + (down ? -0.1 : 0.22)
    return { f, root, tip: [key.x, y, key.black ? 0.5 : f === 1 ? 1.75 : 1.5] as Point }
  })
  return (
    <Stage3D label={label} box={[14.6, 5.2, -0.2]} rest={[1.02, 0, 0]} light={0.62} moving={lit.length > 0 || targets.length > 0} onSlow={onSlow}>
      <group position={[0.5, 0, 0]}>
        <primitive object={body} />
        {keys.map((k) => (
          <KeyMesh key={k.midi} k={k} geometry={k.black ? black : white} down={lit.some((p) => p.midi === k.midi)} wanted={targets.some((p) => p.midi === k.midi)} />
        ))}
        {keys.filter((k) => k.midi % 12 === 0).map((k) => (
          <mesh key={k.midi} position={[k.x, 0.8, 1.5]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[k.width * 0.8, k.width * 0.8]} />
            <meshBasicMaterial map={name} transparent polygonOffset polygonOffsetFactor={-2} />
          </mesh>
        ))}
        {fingers.map(({ f, root, tip }) => <Finger key={f} root={root} tip={tip} size={f === 1 ? 0.3 : f === 5 ? 0.24 : 0.27} speed={30} />)}
        {lit.length > 0 && <Air near={[-9, 0.5, -0.5]} far={[-10.6, 0.9, -0.3]} inward color="#ff7a45" />}
      </group>
    </Stage3D>
  )
}
