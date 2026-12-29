// As correções de um toque. Funções puras: a tela só chama e guarda o resultado.
import { DOUBT, type Why } from '../audio/melody.ts'
import type { Item } from './draft.ts'

export const doubtful = (it: Item) => it.midi !== null && it.sure !== undefined && it.sure < DOUBT

export const WHY: Record<Why, string> = {
  pitch: 'Ficou entre duas notas',
  split: 'Pode ser duas notas juntas',
  short: 'Muito curta, pode ser sobra',
  weak: 'Trecho pouco claro',
}

/** A próxima dúvida depois de `at`, dando a volta. -1 quando não há nenhuma. */
export function nextDoubt(items: Item[], at: number): number {
  for (let step = 1; step <= items.length; step++) {
    const i = (at + step + items.length) % items.length
    if (doubtful(items[i]!)) return i
  }
  return -1
}

const settled = ({ sure: _, why: __, ...it }: Item): Item => it
const swap = (items: Item[], at: number, ...next: Item[]) => [...items.slice(0, at), ...next, ...items.slice(at + 1)]

export const LOWEST = 36
export const HIGHEST = 108

/** A pessoa disse que está certa. */
export const confirmNote = (items: Item[], at: number) => swap(items, at, settled(items[at]!))

/** Outra altura. A tablatura antiga deixa de valer, e a altura anterior vira a segunda opção. */
export function retune(items: Item[], at: number, midi: number): Item[] {
  const { tab: _, ...it } = settled(items[at]!)
  if (it.midi === null || midi < LOWEST || midi > HIGHEST || midi === it.midi) return items
  return swap(items, at, { ...it, midi, ...(it.other === undefined ? {} : { other: it.midi }) })
}

/** A nota com que esta se junta: a próxima que não é pausa. */
export const mergeable = (items: Item[], at: number) => (items[at]?.midi == null ? -1 : items.findIndex((it, i) => i > at && it.midi !== null))

/** Junta com a próxima, levando a pausa do meio. Fica a altura da mais longa. */
export function merge(items: Item[], at: number): Item[] {
  const j = mergeable(items, at)
  if (j < 0) return items
  const [a, b] = [items[at]!, items[j]!]
  const beats = items.slice(at, j + 1).reduce((n, it) => n + it.beats, 0)
  const long = b.beats > a.beats ? b : a
  const heard: Item['heard'] = a.heard && b.heard ? [a.heard[0], b.heard[1]] : undefined
  const { heard: _, ...kept } = settled(long)
  return [...items.slice(0, at), { ...kept, beats, ...(heard ? { heard } : {}) }, ...items.slice(j + 1)]
}

export const splittable = (items: Item[], at: number) => items[at]?.midi != null && items[at]!.beats >= 0.5

/** Duas notas iguais no lugar de uma, em quartos de tempo. */
export function split(items: Item[], at: number): Item[] {
  if (!splittable(items, at)) return items
  const it = settled(items[at]!)
  const first = Math.round(it.beats * 2) / 4
  const cut = it.heard && it.heard[0] + (it.heard[1] - it.heard[0]) * (first / it.beats)
  const part = (beats: number, heard: Item['heard']): Item => ({ ...it, beats, ...(heard ? { heard } : {}) })
  return swap(items, at, part(first, it.heard && [it.heard[0], cut!]), part(it.beats - first, it.heard && [cut!, it.heard[1]]))
}
