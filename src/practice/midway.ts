/** Onde a pessoa parou no modo Aprender. Uma música longa não cabe sempre de uma vez. */
export interface Midway { index: number; wrong: string[][]; at: number }

const KEY = 'folego:no-meio'
const DAY = 86_400_000
/** Antes disto, recomeçar não custa nada. */
const WORTH = 4

const all = (): Record<string, Midway> => {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, Midway>
    return Object.fromEntries(Object.entries(saved).filter(([, m]) => Date.now() - m.at < 7 * DAY))
  } catch {
    return {}
  }
}

export function readMidway(id: string | undefined, length: number): Midway | null {
  const m = id ? all()[id] : undefined
  return m && m.index >= WORTH && m.index < length && Array.isArray(m.wrong) && m.wrong.length === length ? m : null
}

export function keepMidway(id: string | undefined, m: { index: number; wrong: string[][] } | null) {
  if (!id) return
  try {
    const { [id]: _, ...rest } = all()
    localStorage.setItem(KEY, JSON.stringify(m && m.index >= WORTH ? { ...rest, [id]: { ...m, at: Date.now() } } : rest))
  } catch { /* Sem espaço, recomeça do início. */ }
}
