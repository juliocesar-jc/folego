import type { InstrumentId } from '../music/instrument.ts'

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

const number = (v: unknown) => typeof v === 'number' && Number.isFinite(v)
const pair = (a: string, b: string) => (v: unknown) => typeof v === 'object' && v !== null && number((v as Record<string, unknown>)[a]) && number((v as Record<string, unknown>)[b])

/** Gravação estragada ou de outra versão: aproveita o que der. */
export function parseMarks(raw: unknown): Marks {
  const saved = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>
  const part = (key: keyof Marks, ok: (v: unknown) => boolean) =>
    Object.fromEntries(Object.entries(typeof saved[key] === 'object' && saved[key] !== null ? saved[key] : {}).filter(([, v]) => ok(v)))
  return { bends: part('bends', pair('held', 'off')), waves: part('waves', pair('even', 'rate')), attacks: part('attacks', number), guide: part('guide', number), bpm: part('bpm', number) } as Marks
}
