import type { InstrumentId } from '../music/instrument.ts'
import type { ReadingLevel } from './phrase.ts'

export type Pace = 'livre' | 'tempo'
/** Na gaita: só os furos, só a pauta, ou a pauta com os furos embaixo. */
export type Look = 'tab' | 'pauta' | 'ambos'

export interface Standing {
  level: ReadingLevel
  /** Frases seguidas muito boas (positivo) ou muito difíceis (negativo). */
  run: number
}

export interface Reading {
  pace: Pace
  look: Look
  levels: Partial<Record<InstrumentId, Standing>>
  /** A frase do dia guarda o nível em que foi aberta: subir de nível à tarde não troca a frase da manhã. */
  day: { date: string; of: Partial<Record<InstrumentId, { level: ReadingLevel; score: number | null }>> }
}

/** Duas frases seguidas bastam: uma só pode ser sorte, três demoram demais. */
const STREAK = 2
export const GOOD = 90
export const HARD = 60

/** O nível depois de uma frase lida pela primeira vez. */
export function climb({ level, run }: Standing, score: number): Standing {
  if (score >= GOOD) run = Math.max(0, run) + 1
  else if (score < HARD) run = Math.min(0, run) - 1
  else run = 0
  if (run >= STREAK) return { level: Math.min(5, level + 1) as ReadingLevel, run: 0 }
  if (run <= -STREAK) return { level: Math.max(1, level - 1) as ReadingLevel, run: 0 }
  return { level, run }
}

const KEY = 'folego:leitura'
export const FRESH: Reading = { pace: 'livre', look: 'tab', levels: {}, day: { date: '', of: {} } }

const isLevel = (n: unknown): n is ReadingLevel => typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= 5
const ids = ['gaita', 'flauta', 'escaleta'] as const

/** Gravação estragada ou de outra versão: aproveita o que der. */
export function parseReading(text: string | null): Reading {
  let raw: Partial<Reading> | null = null
  try { raw = JSON.parse(text ?? 'null') as Partial<Reading> | null } catch { /* Começa do padrão. */ }
  if (!raw || typeof raw !== 'object') return FRESH
  const levels: Reading['levels'] = {}
  const of: Reading['day']['of'] = {}
  for (const id of ids) {
    const s = raw.levels?.[id]
    if (s && isLevel(s.level)) levels[id] = { level: s.level, run: Number.isInteger(s.run) ? s.run : 0 }
    const d = raw.day?.of?.[id]
    if (d && isLevel(d.level)) of[id] = { level: d.level, score: typeof d.score === 'number' ? d.score : null }
  }
  return {
    pace: raw.pace === 'tempo' ? 'tempo' : 'livre',
    look: raw.look === 'pauta' || raw.look === 'ambos' ? raw.look : 'tab',
    levels,
    day: { date: typeof raw.day?.date === 'string' ? raw.day.date : '', of },
  }
}

export const readReading = (): Reading => {
  try { return parseReading(localStorage.getItem(KEY)) } catch { return FRESH }
}
export const writeReading = (r: Reading) => {
  try { localStorage.setItem(KEY, JSON.stringify(r)) } catch { /* Sem espaço, só não lembra. */ }
}
