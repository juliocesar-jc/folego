import type { Doubt } from '../audio/melody.ts'
import type { Written } from '../audio/written.ts'
import type { SongNote } from '../music/song.ts'
import { blankDraft, itemsOf, type About, type Draft } from './draft.ts'

/** Abaixo disto, entregar as notas seria enganar. */
export const TRUSTED = 0.5
/** Entre os dois, a melodia sai, com um aviso para conferir. */
export const SURE = 0.75
const FEWEST = 3

export const reliable = (w: Written) => w.trust >= TRUSTED && w.notes.length >= FEWEST

export const doubtOf = (w: Written): Doubt => w.doubt ?? 'short'

/** A melodia escutada vira um rascunho igual ao de qualquer outro caminho. */
export function draftFrom({ notes, beats: { spots, bpm, beatsPerBar } }: Written, origin: string, about: About): Draft {
  const written: SongNote[] = notes.map((n, i) => ({ midi: n.midi, ...spots[i]! }))
  let next = 0
  // As pausas entram no meio; as notas continuam na ordem em que foram escutadas.
  const items = itemsOf(written).map((item) => {
    if (item.midi === null) return item
    const { sure, other, why, from, to } = notes[next++]!
    return { ...item, sure, other, why, heard: [from, to] as [number, number] }
  })
  return { ...blankDraft(origin, items, bpm, about), beatsPerBar }
}
