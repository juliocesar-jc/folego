import type { InstrumentId } from '../music/instrument.ts'
import { CLIMAS } from './climas.ts'
import { TOP, type Flavour } from './phrases.ts'

/** A última escolha, para a segunda visita já abrir pronta. */
export interface Choice {
  mode: 'livre' | 'eco'
  clima: string
  /** Tom por clima e instrumento: "blues/flauta" → 7. */
  keys: Record<string, number>
  tempos: Record<string, number>
  /** null até a pessoa mexer: vale o que ela já treinou. */
  bends: boolean | null
  flavour: Flavour
  own: boolean
  level: Partial<Record<InstrumentId, number>>
  best: Partial<Record<InstrumentId, number>>
}

const FIRST: Choice = { mode: 'livre', clima: CLIMAS[0]!.id, keys: {}, tempos: {}, bends: null, flavour: 'cinco', own: false, level: {}, best: {} }

/** Gravação estragada ou de outra versão: começa do padrão. */
export function parseChoice(saved: unknown): Choice {
  if (!saved || typeof saved !== 'object') return FIRST
  try {
    const c = { ...FIRST, ...(saved as Partial<Choice>) }
    const levels = [...Object.values(c.level), ...Object.values(c.best)]
    if (CLIMAS.some((x) => x.id === c.clima) && (c.mode === 'livre' || c.mode === 'eco') && (c.flavour === 'cinco' || c.flavour === 'blues')
      && levels.every((n) => Number.isInteger(n) && n >= 1 && n <= TOP) && Object.values(c.tempos).every(Number.isFinite)) return c
  } catch { /* Um campo com outro formato. */ }
  return FIRST
}
