import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { Group, Quaternion, Vector3 } from 'three'
import { dress, FINGERS, HandRig } from './hand.ts'
import { useHand } from './load.ts'
import { calm, Spring, turnTo } from './motion.ts'
import { place, settle, toHand, type Hold, type Wish } from './pose.ts'

/** O que a mão deve fazer agora, no espaço do instrumento. Quem desenha o instrumento altera; a mão persegue. */
export interface Plan {
  /** Deslocamento a partir da posição de base. */
  shift: Vector3
  /** Giro em torno de `pivot`, somado ao da base. */
  turn: Quaternion
  pivot: Vector3
  /** Ponto da polpa de cada dedo, do polegar ao mínimo. */
  tips: Vector3[]
  /** Pressa de cada dedo: para apertar é rápido, para se ajeitar é calmo. */
  haste: number[]
  /** Pressa do deslocamento da mão. */
  pace: number
}

export const newPlan = (tips: readonly (readonly [number, number, number])[]): Plan => ({
  shift: new Vector3(), turn: new Quaternion(), pivot: new Vector3(), tips: tips.map((p) => new Vector3(...p)), haste: Array<number>(FINGERS).fill(20), pace: 12,
})

interface Props {
  right?: boolean
  /** Dedos que tampam furos, com a polpa chapada. */
  flat?: boolean
  /** Tamanho da mão em relação ao centímetro do modelo. */
  scale: number
  /** Palpite de posição, refinado para os dedos ficarem à vontade. */
  hold: Hold
  wishes: Wish[]
  freedom?: number
  /** Direção do cotovelo. */
  elbow: Vector3
  /** Giro da polpa, por dedo. */
  roll?: readonly number[]
  plan: RefObject<Plan>
}

export function PlayerHand({ right = false, flat = false, scale, hold, wishes, freedom = 1, elbow, roll, plan }: Props) {
  const source = useHand()
  const group = useRef<Group>(null)
  const { invalidate } = useThree()
  const rig = useMemo(() => new HandRig(dress(source), right, flat), [source, right, flat])
  // Procurar a pose custa uns milissegundos: só quando o instrumento muda.
  const base = useMemo(() => settle(rig, place(hold, scale, right), scale, right, wishes, freedom), [rig, hold, scale, right, wishes, freedom])
  const state = useMemo(() => ({
    shift: new Spring(), turn: new Quaternion(), tips: Array.from({ length: FINGERS }, () => new Spring()), at: { position: new Vector3(), quaternion: new Quaternion() }, seen: new Vector3(), elbow: new Vector3(), time: 0, still: calm(),
  }), [base]) // eslint-disable-line
  useEffect(() => invalidate(), [base, invalidate])
  useFrame((_, dt) => {
    const p = plan.current
    const s = state
    if (!group.current) return
    let left = s.shift.to(p.shift, p.pace, dt)
    turnTo(s.turn, p.turn, p.pace * 0.7, dt)
    left += s.turn.angleTo(p.turn)
    s.time += dt
    s.at.position.copy(base.position).sub(p.pivot).applyQuaternion(s.turn).add(p.pivot).add(s.shift.at)
    s.at.quaternion.copy(s.turn).multiply(base.quaternion)
    // Respiração: a mão parada nunca fica congelada.
    if (!s.still) s.at.position.y += Math.sin(s.time * 1.7 + (right ? 1 : 0)) * 0.035 * scale
    for (let f = 0; f < FINGERS; f++) {
      left += s.tips[f]!.to(p.tips[f]!, p.haste[f]!, dt)
      rig.reach(f, toHand(s.tips[f]!.at, s.at, scale, right, s.seen), roll?.[f])
    }
    s.elbow.copy(elbow).applyQuaternion(s.at.quaternion.clone().invert())
    if (right) s.elbow.x *= -1
    rig.forearm(s.elbow)
    group.current.position.copy(s.at.position)
    group.current.quaternion.copy(s.at.quaternion)
    if (left > 0.002) invalidate()
  })
  return <group ref={group} scale={scale}><primitive object={rig.root} /></group>
}
