import { isBlock } from '../coach/blocks.ts'
import type { Block, Plan } from '../coach/plan.ts'
import type { InstrumentId } from '../music/instrument.ts'

export interface Done {
  block: Block
  score: number | null
}

/** Treino que parou no meio: dá para voltar ao mesmo bloco no mesmo dia. */
export interface Unfinished {
  day: string
  inst: InstrumentId
  plan: Plan
  index: number
  done: Done[]
  /** Quando começou, e quantos segundos já foram de treino. */
  since: number
  spent: number
}

const KEY = 'folego:treino-aberto'

export function readUnfinished(day: string, inst: InstrumentId): Unfinished | null {
  try {
    const u = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Unfinished | null
    // Uma música apagada no meio do caminho deixaria o treino sem saída.
    return u && u.day === day && u.inst === inst && u.index < u.plan.blocks.length && u.plan.blocks.every((b) => isBlock(b, inst)) ? u : null
  } catch {
    return null
  }
}

export function saveUnfinished(u: Unfinished | null) {
  try {
    if (u) localStorage.setItem(KEY, JSON.stringify(u))
    else localStorage.removeItem(KEY)
  } catch { /* Sem espaço, só se perde o atalho de continuar. */ }
}
