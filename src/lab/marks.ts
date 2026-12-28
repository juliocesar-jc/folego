import { useCallback, useState } from 'react'
import type { InstrumentId } from '../music/instrument.ts'

const KEY = 'folego:laboratorio'

/** Melhores marcas e a última regulagem de cada medida. */
export interface Marks {
  /** Por furo, na tablatura: "-3''". */
  bends: Record<string, { held: number; off: number }>
  waves: Partial<Record<InstrumentId, { even: number; rate: number }>>
  /** O andamento mais rápido com todas as notas iguais e no tempo. */
  attacks: Partial<Record<InstrumentId, number>>
  guide: Partial<Record<InstrumentId, number>>
  bpm: Partial<Record<InstrumentId, number>>
}

const EMPTY: Marks = { bends: {}, waves: {}, attacks: {}, guide: {}, bpm: {} }

export function readMarks(): Marks {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Marks> | null
    if (saved && typeof saved === 'object') {
      const part = (k: keyof Marks) => (saved[k] && typeof saved[k] === 'object' ? saved[k] : {})
      return { bends: part('bends'), waves: part('waves'), attacks: part('attacks'), guide: part('guide'), bpm: part('bpm') } as Marks
    }
  } catch { /* Gravação estragada: começa do zero. */ }
  return EMPTY
}

export function useMarks(): [Marks, (change: (m: Marks) => Marks) => void] {
  const [marks, setMarks] = useState(readMarks)
  const change = useCallback((by: (m: Marks) => Marks) => {
    // Lê de novo: a mesma medida pode estar aberta dentro de uma lição.
    const next = by(readMarks())
    try { localStorage.setItem(KEY, JSON.stringify(next)) } catch { /* Sem espaço, só não lembra. */ }
    setMarks(next)
  }, [])
  return [marks, change]
}
