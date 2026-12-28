import type { Choice } from '../jam/choice.ts'
import { TOP } from '../jam/phrases.ts'
import { parseMarks, type Marks } from '../lab/marks.ts'
import { parseReading, type Reading } from '../reading/level.ts'
import { plain } from '../text.ts'
import type { Favorite, MyVideo } from './db.ts'

/**
 * Marcas pessoais crescem em cada aparelho. Quando duas versões se encontram, a mais nova manda nas escolhas,
 * e o recorde de cada lado fica.
 */
type Join = (older: unknown, newer: unknown) => unknown

export const object = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/** Soma as duas listas de recordes; onde as duas têm, fica o que `better` preferir. */
function best<T>(a: Record<string, T>, b: Record<string, T>, better: (x: T, y: T) => boolean): Record<string, T> {
  const all = { ...a, ...b }
  for (const k of Object.keys(all)) if (a[k] !== undefined && b[k] !== undefined && better(a[k], b[k])) all[k] = a[k]
  return all
}

export function joinMarks(older: unknown, newer: unknown): Marks {
  const [a, b] = [parseMarks(older), parseMarks(newer)]
  return {
    bends: best(a.bends, b.bends, (x, y) => x.held > y.held),
    waves: best(a.waves, b.waves, (x, y) => x!.even > y!.even),
    attacks: best(a.attacks, b.attacks, (x, y) => x! > y!),
    guide: { ...a.guide, ...b.guide },
    bpm: { ...a.bpm, ...b.bpm },
  }
}

export function joinReading(older: unknown, newer: unknown): Reading {
  // Sem a outra versão, o padrão não pode passar por escolha.
  if (!newer || !older) return parseReading(newer || older)
  const [a, b] = [parseReading(older), parseReading(newer)]
  const day = a.day.date === b.day.date
    ? { date: b.day.date, of: best(a.day.of, b.day.of, (x, y) => (x!.score ?? -1) > (y!.score ?? -1)) }
    : a.day.date > b.day.date ? a.day : b.day
  return { pace: b.pace, look: b.look, levels: { ...a.levels, ...b.levels }, day }
}

const kept = <T>(all: unknown, ok: (v: unknown) => boolean) => Object.fromEntries(Object.entries(object(all) ? all : {}).filter(([, v]) => ok(v))) as Record<string, T>
const isLevel = (v: unknown) => Number.isInteger(v) && (v as number) >= 1 && (v as number) <= TOP

/** Um número fora da faixa ficaria para sempre como recorde, e a tela recusaria todas as escolhas. */
export function joinChoice(older: unknown, newer: unknown): Partial<Choice> {
  const [a, b] = [object(older) ? older as Partial<Choice> : {}, object(newer) ? newer as Partial<Choice> : {}]
  return {
    ...a, ...b, keys: { ...a.keys, ...b.keys }, tempos: { ...kept(a.tempos, Number.isFinite), ...kept(b.tempos, Number.isFinite) },
    level: { ...kept(a.level, isLevel), ...kept(b.level, isLevel) }, best: best(kept<number>(a.best, isLevel), kept<number>(b.best, isLevel), (x, y) => x > y),
  }
}

/** Estas preferências se juntam sempre, também entre aparelhos da mesma conta. */
export const JOINED: Record<string, Join> = { lab: joinMarks, reading: joinReading, jam: joinChoice }

export const favoriteKey = ({ id, title, artist }: Pick<Favorite, 'id' | 'title' | 'artist'>) => id ?? plain(`${title}|${artist}`).replace(/[^\p{L}\p{N}|]/gu, '')
export const FAVORITES_LIMIT = 500

export const isFavorite = (f: unknown): f is Favorite => object(f) && typeof f.title === 'string' && typeof f.artist === 'string'
export const isVideo = (v: unknown): v is MyVideo => object(v) && typeof v.id === 'string' && /^[\w-]{11}$/.test(v.id) && typeof v.title === 'string'

/** Só ao restaurar um arquivo. Entre aparelhos, juntar traria de volta a favorita que a pessoa tirou. */
export const RESTORED: Record<string, Join> = {
  ...JOINED,
  favorites: (file, mine) => {
    const list = Array.isArray(mine) ? mine.filter(isFavorite) : []
    const have = new Set(list.map(favoriteKey))
    const more = Array.isArray(file) ? file.filter(isFavorite).filter((f) => !have.has(favoriteKey(f))) : []
    return list.length || more.length ? [...list, ...more].slice(0, FAVORITES_LIMIT) : null
  },
  videos: (file, mine) => ({ ...(object(file) ? Object.fromEntries(Object.entries(file).filter(([, v]) => isVideo(v))) : {}), ...(object(mine) ? mine : {}) }),
}

/** O mesmo conteúdo, sem ligar para a ordem dos campos. */
export function same(a: unknown, b: unknown): boolean {
  const flat = (v: unknown): unknown => Array.isArray(v) ? v.map(flat) : object(v) ? Object.keys(v).filter((k) => v[k] !== undefined).toSorted().map((k) => [k, flat(v[k])]) : v
  return JSON.stringify(flat(a)) === JSON.stringify(flat(b))
}
