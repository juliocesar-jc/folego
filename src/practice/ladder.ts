import { PASS } from '../coach/progress.ts'

/** Degraus da escada, em partes do andamento normal. */
export const STEPS = [0.5, 0.6, 0.7, 0.8, 0.9, 1]
const FIRST = 1
const TOP = STEPS.length - 1
/** Passadas seguidas abaixo do esperado que fazem descer um degrau. */
const PATIENCE = 2
/** Depois disto o cansaço ensina mais erro do que acerto. */
export const ENOUGH = 14

export interface Climb {
  step: number
  /** Passadas ruins em seguida neste degrau. */
  bad: number
  passes: { step: number; score: number }[]
  /** Passou no andamento normal. */
  done: boolean
}

export const startClimb = (): Climb => ({ step: FIRST, bad: 0, passes: [], done: false })

/** Uma passada boa sobe; duas ruins seguidas descem; uma ruim só pede para repetir. */
export function climb(c: Climb, score: number): Climb {
  const passes = [...c.passes, { step: c.step, score }]
  if (score >= PASS) return c.step === TOP ? { ...c, passes, bad: 0, done: true } : { ...c, passes, bad: 0, step: c.step + 1 }
  if (c.bad + 1 < PATIENCE) return { ...c, passes, bad: c.bad + 1 }
  return { ...c, passes, bad: 0, step: Math.max(0, c.step - 1) }
}

export const isOver = (c: Climb) => c.done || c.passes.length >= ENOUGH

/** O degrau mais alto em que uma passada foi boa. */
export const highest = (c: Climb): number | null => {
  const good = c.passes.filter((p) => p.score >= PASS).map((p) => p.step)
  return good.length ? Math.max(...good) : null
}

/** Melhor passada em cada degrau, para desenhar a escada. */
export const bestAt = (c: Climb, step: number): number | null => {
  const scores = c.passes.filter((p) => p.step === step).map((p) => p.score)
  return scores.length ? Math.max(...scores) : null
}
