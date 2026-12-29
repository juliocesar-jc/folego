import { useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { Color, Group, Matrix4, Quaternion, Vector3 } from 'three'
import { useTick } from './beat.tsx'
import { ballAt, dress, FINGERS, HandRig } from './hand.ts'
import { seeThrough, type Window } from './veil.ts'
import { lighten, useHand } from './load.ts'
import { calm, damp, Spring, turnTo } from './motion.ts'
import { place, settle, toHand, type Hold, type Wish } from './pose.ts'
import { useQuality } from './quality.ts'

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
  /** Dedos presos ao instrumento: ficam no lugar enquanto a mão anda. Os outros viajam com ela, sem se abrir. */
  grip: boolean[]
  /** Pressa do deslocamento da mão. */
  pace: number
  /** Quanto de luz cada dedo recebe da tecla ou do furo que toca, e a cor dela. */
  light: number[]
  tint: Color
  /** Tecla que precisa ser vista através da mão. Só vale para quem pediu `clear`. */
  window: Window | null
}

export const newPlan = (tips: readonly (readonly [number, number, number])[]): Plan => ({
  shift: new Vector3(), turn: new Quaternion(), pivot: new Vector3(), tips: tips.map((p) => new Vector3(...p)), haste: Array<number>(FINGERS).fill(20), grip: Array<boolean>(FINGERS).fill(false), pace: 12,
  light: Array<number>(FINGERS).fill(0), tint: new Color(), window: null,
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
  /** A mão fica translúcida onde cobre a tecla de `plan.window`. */
  clear?: boolean
}

const spot = new Vector3()
const turned = new Quaternion()
const unseat = new Matrix4()

export function PlayerHand({ right = false, flat = false, scale, hold, wishes, freedom = 1, elbow, roll, plan, clear = false }: Props) {
  const file = useHand()
  const quality = useQuality()
  const group = useRef<Group>(null)
  const { invalidate } = useThree()
  const { rig, lamp, veil } = useMemo(() => {
    const rig = new HandRig(file, right, flat)
    const lamp = dress(rig.root, quality)
    lighten(rig.root, quality.light)
    return { rig, lamp, veil: clear ? seeThrough(rig.root) : null }
  }, [file, quality, right, flat, clear])
  // Procurar a pose custa uns milissegundos: só quando o instrumento muda.
  const base = useMemo(() => settle(rig, place(hold, scale, right), scale, right, wishes, freedom), [rig, hold, scale, right, wishes, freedom])
  const normals = useMemo(() => Array.from({ length: FINGERS }, (_, f) => wishes.find((w) => w.finger === f)?.normal), [wishes])
  const state = useMemo(() => ({
    shift: new Spring(), turn: new Quaternion(), tips: Array.from({ length: FINGERS }, () => new Spring()), at: { position: new Vector3(), quaternion: new Quaternion() }, seen: new Vector3(), touch: new Vector3(), elbow: new Vector3(), still: calm(),
  }), [base]) // eslint-disable-line
  useEffect(() => invalidate(), [base, invalidate])
  useTick((dt, { time, live }, { camera }) => {
    const p = plan.current
    const s = state
    if (!group.current) return
    // Quanto mais longe, mais depressa: um salto de oitava leva quase o mesmo tempo de um passo.
    let left = s.shift.to(p.shift, p.pace * (1 + Math.min(1, s.shift.at.distanceTo(p.shift) / 3)), dt)
    turnTo(s.turn, p.turn, p.pace * 0.7, dt)
    left += s.turn.angleTo(p.turn)
    s.at.position.copy(base.position).sub(p.pivot).applyQuaternion(s.turn).add(p.pivot).add(s.shift.at)
    s.at.quaternion.copy(s.turn).multiply(base.quaternion)
    // Respiração: enquanto se toca, a mão nunca fica congelada.
    if (!s.still) s.at.position.y += Math.sin(time * 1.7 + (right ? 1 : 0)) * 0.035 * scale * live
    const world = group.current.parent!.matrixWorld
    for (let f = 0; f < FINGERS; f++) {
      // A mola guarda a ponta em relação à mão; somar o caminho da mão devolve o ponto no instrumento.
      const tip = s.tips[f]!
      left += tip.to(spot.subVectors(p.tips[f]!, p.grip[f] ? s.shift.at : p.shift), p.haste[f]!, dt)
      const at = s.touch.addVectors(tip.at, s.shift.at)
      const normal = normals[f]
      if (normal) ballAt(f, at, normal, scale, s.seen)
      else s.seen.copy(at)
      rig.reach(f, toHand(s.seen, s.at, scale, right, s.seen), roll?.[f], true, !!normal)
      const l = lamp.at[f]!
      const power = damp(l.w, p.light[f]!, 18, dt)
      left += Math.abs(power - p.light[f]!) * 0.1
      if (power > 0.004) spot.copy(at).applyMatrix4(world).applyMatrix4(camera.matrixWorldInverse)
      l.set(spot.x, spot.y, spot.z, power)
    }
    if (p.light.some(Boolean)) lamp.tint.copy(p.tint)
    if (veil) {
      camera.updateMatrixWorld()
      veil.set(p.window, unseat.copy(world).invert().multiply(camera.matrixWorld))
    }
    s.elbow.copy(elbow).applyQuaternion(turned.copy(s.at.quaternion).invert())
    if (right) s.elbow.x *= -1
    rig.forearm(s.elbow)
    group.current.position.copy(s.at.position)
    group.current.quaternion.copy(s.at.quaternion)
    if (left > 0.002) invalidate()
  })
  return <group ref={group} scale={scale}><primitive object={rig.root} /></group>
}
