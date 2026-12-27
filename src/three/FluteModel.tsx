import { useEffect, useMemo } from 'react'
import { Mesh } from 'three'
import type { Fingering } from '../music/recorder.ts'
import { HOLES, recorderBody, tubeRadius } from './recorder.ts'
import { Air, Finger, Stage3D, type Point } from './stage.tsx'

export interface FluteProps {
  /** Dedilhado a mostrar; sem ele, os dedos esperam levantados. */
  shape: Fingering | null
  sounding: boolean
  right: boolean
  label: string
  onSlow: () => void
}

/** Os dedos são grossos perto do tubo; as raízes se abrem em leque para fora da tela. */
const HAND = { 1: [-0.55, -0.1, 0.35], 4: [-0.5, -0.1, 0.3, 0.75] }

/** Flauta vista de frente, com o bico à esquerda: mão esquerda por cima, direita por baixo. */
export function FluteModel({ shape, sounding, right, label, onSlow }: FluteProps) {
  const body = useMemo(recorderBody, [])
  useEffect(() => () => body.traverse((o) => o instanceof Mesh && o.geometry.dispose()), [body])
  const glow = right ? '#6fd3a0' : '#ffb64a'
  return (
    <Stage3D label={label} box={[13, 3.9, 0]} rest={[1.36, 0, 0]} light={0.9} moving={shape !== null || sounding} onSlow={onSlow}>
      <primitive object={body} />
      {HOLES.map((x, i) => {
        const closed = shape?.[i + 1] ?? 0
        const left = i < 3
        const side = left ? -1 : 1
        const fan = left ? HAND[1][i]! : HAND[4][i - 3]!
        const y = tubeRadius(x) + 0.27
        // Meio furo: a ponta escorrega para um lado e deixa o furinho menor livre.
        const tip: Point = closed === 1 ? [x + 0.02, y, -side * 0.12] : closed ? [x - 0.13, y, side * 0.12] : [x, y + 0.85, side * 0.35]
        return (
          <group key={x}>
            {closed > 0 && (
              <mesh position={[x, tubeRadius(x) - 0.02, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[0.36, 0.045, 12, 48]} />
                <meshBasicMaterial color={glow} toneMapped={false} />
              </mesh>
            )}
            <Finger root={[x + fan, 1.75, side * 3.75]} tip={tip} />
          </group>
        )
      })}
      <Finger
        root={[-2.1, -1.9, -3.6]} bend={[0, -1, 0]} size={0.38}
        tip={!shape || shape[0] === 0 ? [-1.2, -1.75, -0.3] : shape[0] === 1 ? [-1.2, -0.98, 0.1] : [-1.2, -1, -0.24]}
      />
      {sounding && <Air near={[-6.7, 0, 0]} far={[-8.4, 0, 0]} inward color="#ff7a45" />}
    </Stage3D>
  )
}
