import { Matrix4, Quaternion, Vector3 } from 'three'
import { ballAt, type HandRig } from './hand.ts'

/** Onde a mão está no instrumento: centro dos nós dos dedos, para onde os dedos apontam e para onde o dorso olha. */
export interface Hold {
  at: Vector3
  fingers: Vector3
  back: Vector3
}

export interface Placed {
  position: Vector3
  quaternion: Quaternion
}

const KNUCKLES = new Vector3(-0.85, 2.9, -3.2)
const m = new Matrix4()

/** Converte a descrição em posição e giro. `right` indica a malha espelhada. */
export function place({ at, fingers, back }: Hold, scale: number, right: boolean): Placed {
  const z = fingers.clone().normalize().negate()
  const y = back.clone().addScaledVector(z, -back.dot(z)).normalize()
  const quaternion = new Quaternion().setFromRotationMatrix(m.makeBasis(new Vector3().crossVectors(y, z), y, z))
  const knuckles = KNUCKLES.clone().multiplyScalar(scale)
  if (right) knuckles.x *= -1
  return { position: at.clone().sub(knuckles.applyQuaternion(quaternion)), quaternion }
}

/** Ponto do instrumento visto no espaço da mão. */
export function toHand(p: Vector3, { position, quaternion }: Placed, scale: number, right: boolean, out = new Vector3()): Vector3 {
  out.copy(p).sub(position).applyQuaternion(inverse.copy(quaternion).invert()).divideScalar(scale)
  if (right) out.x *= -1
  return out
}
const inverse = new Quaternion()

export interface Wish {
  finger: number
  target: Vector3
  /** Dobra confortável da junta do meio e da raiz. */
  middle?: number
  root?: number
  roll?: number
  /** Para onde olha a superfície tocada. Com ela, a ponta do dedo encosta sem afundar. */
  normal?: Vector3
  /** Quanto este dedo pesa na escolha. */
  weight?: number
}

/**
 * Procura, perto de um palpite, a posição de mão em que todos os dedos alcançam seus alvos dobrados com naturalidade.
 * É assim que uma pessoa se ajeita no instrumento: a mão cede para os dedos ficarem à vontade.
 */
export function settle(rig: HandRig, guess: Placed, scale: number, right: boolean, wishes: Wish[], freedom = 1): Placed {
  const seen = new Vector3()
  const goals = wishes.map((w) => (w.normal ? ballAt(w.finger, w.target, w.normal, scale, new Vector3()) : w.target))
  const trial: Placed = { position: new Vector3(), quaternion: new Quaternion() }
  const axis = new Vector3()
  const twist = new Quaternion()
  const build = (x: number[]) => {
    trial.position.set(guess.position.x + x[0]! * scale, guess.position.y + x[1]! * scale, guess.position.z + x[2]! * scale)
    axis.set(x[3]!, x[4]!, x[5]!).multiplyScalar(0.12)
    const angle = axis.length()
    trial.quaternion.copy(guess.quaternion)
    if (angle > 1e-6) trial.quaternion.premultiply(twist.setFromAxisAngle(axis.divideScalar(angle), angle))
    return trial
  }
  const cost = (x: number[]) => {
    const placed = build(x)
    let sum = 0
    for (const [i, w] of wishes.entries()) {
      const b = rig.reach(w.finger, toHand(goals[i]!, placed, scale, right, seen), w.roll, false, !!w.normal)
      let own = 40 * b.miss ** 2 + (b.middle - (w.middle ?? 0.75)) ** 2 + 0.6 * (b.root - (w.root ?? 0.45)) ** 2 + 1.6 * b.aside ** 2
      // Fora do natural custa caro: dedo para trás ou aberto demais.
      own += 14 * Math.max(0, Math.abs(b.aside) - 0.22) ** 2 + 8 * Math.max(0, -b.root) ** 2
      sum += own * (w.weight ?? 1)
    }
    for (let i = 0; i < 6; i++) sum += ((i < 3 ? 0.012 : 0.03) / freedom) * x[i]! ** 2
    return sum
  }
  // Nelder-Mead: seis números, sem derivada, em poucos milissegundos.
  const n = 6
  let s = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: n }, (_, k): number => (k === i - 1 ? 0.7 : 0))).map((x) => ({ x, c: cost(x) }))
  const mix = (a: number[], b: number[], k: number) => a.map((v, i) => v + (b[i]! - v) * k)
  for (let step = 0; step < 420; step++) {
    s.sort((a, b) => a.c - b.c)
    const worst = s[n]!
    if (worst.c - s[0]!.c < 1e-6) break
    const mid = Array.from({ length: n }, (_, k) => s.slice(0, n).reduce((v, p) => v + p.x[k]!, 0) / n)
    const at = (k: number) => {
      const x = mix(mid, worst.x, k)
      return { x, c: cost(x) }
    }
    const flip = at(-1)
    if (flip.c < s[0]!.c) {
      const far = at(-2)
      s[n] = far.c < flip.c ? far : flip
    } else if (flip.c < s[n - 1]!.c) s[n] = flip
    else {
      const near = at(0.5)
      if (near.c < worst.c) s[n] = near
      else s = s.map((p, i) => (i === 0 ? p : ((x) => ({ x, c: cost(x) }))(mix(s[0]!.x, p.x, 0.5))))
    }
  }
  s.sort((a, b) => a.c - b.c)
  const best = build(s[0]!.x)
  return { position: best.position.clone(), quaternion: best.quaternion.clone() }
}
