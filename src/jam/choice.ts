import type { InstrumentId } from '../music/instrument.ts'
import { CLIMAS } from './climas.ts'
import { TOP, type Flavour } from './phrases.ts'

/** A última escolha, para a segunda visita já abrir pronta. Fica só neste aparelho. */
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

const KEY = 'folego:improvisar'
const FIRST: Choice = { mode: 'livre', clima: CLIMAS[0]!.id, keys: {}, tempos: {}, bends: null, flavour: 'cinco', own: false, level: {}, best: {} }

export function readChoice(): Choice {
  try {
    const c = { ...FIRST, ...(JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Choice> | null) }
    const levels = [...Object.values(c.level), ...Object.values(c.best)]
    if (CLIMAS.some((x) => x.id === c.clima) && (c.mode === 'livre' || c.mode === 'eco') && (c.flavour === 'cinco' || c.flavour === 'blues')
      && levels.every((n) => Number.isInteger(n) && n >= 1 && n <= TOP) && Object.values(c.tempos).every(Number.isFinite)) return c
  } catch { /* Gravação estragada: começa do padrão. */ }
  return FIRST
}

export function keepChoice(c: Choice) {
  try { localStorage.setItem(KEY, JSON.stringify(c)) } catch { /* Sem espaço, só não lembra. */ }
}
