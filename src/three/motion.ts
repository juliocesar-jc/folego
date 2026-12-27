import { Quaternion, Vector3 } from 'three'

/** Aproximação exponencial: dá o mesmo resultado em 30 ou em 120 quadros por segundo. */
export const damp = (now: number, goal: number, rate: number, dt: number) => goal + (now - goal) * Math.exp(-rate * dt)
export const clamp = (x: number, low = 0, high = 1) => Math.max(low, Math.min(high, x))
export const smooth = (x: number) => clamp(x) ** 2 * (3 - 2 * clamp(x))

/** Quem pede menos movimento continua vendo os dedos, mas sem balanço de câmera nem ar correndo. */
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

const d = new Vector3()
const push = new Vector3()

/** Mola com amortecimento crítico: chega rápido, sem passar do ponto, e não estoura com quadros lentos. */
export class Spring {
  readonly at = new Vector3()
  readonly speed = new Vector3()
  private fresh = true

  /** Devolve a distância que ainda falta. */
  to(goal: Vector3, stiffness: number, dt: number): number {
    if (this.fresh) {
      this.fresh = false
      this.at.copy(goal)
      return 0
    }
    const e = Math.exp(-stiffness * dt)
    d.subVectors(this.at, goal)
    push.copy(this.speed).addScaledVector(d, stiffness).multiplyScalar(dt)
    this.at.copy(goal).addScaledVector(d.add(push), e)
    this.speed.addScaledVector(push, -stiffness).multiplyScalar(e)
    return this.at.distanceTo(goal)
  }
}

export const turnTo = (now: Quaternion, goal: Quaternion, rate: number, dt: number) => now.slerp(goal, 1 - Math.exp(-rate * dt))
