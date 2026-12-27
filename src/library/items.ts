import { distance, fitOf, type Distance } from '../coach/reach.ts'
import type { CoverOf } from '../components/SongCover.tsx'
import type { SkillId } from '../content/lessons.ts'
import { allSongs, SONGS } from '../content/songs.ts'
import type { Instrument } from '../music/instrument.ts'
import { barsOf, type Level, type Style } from '../music/song.ts'
import { plain } from '../text.ts'
import { slotOf, type Listed } from './acervo.ts'
import { unpackNotes } from './pack.ts'

/** Uma música da biblioteca, venha do app, da pessoa ou do acervo: tudo o que a lista precisa. */
export interface Item {
  id: string
  title: string
  author: string
  origin: string
  style: Style
  bars: number
  level: Level
  needs: SkillId[]
  text: string
  own: boolean
  /** Notas que o instrumento não alcança. */
  lost: number
  /** Só é chamada para as linhas que aparecem. */
  cover: () => CoverOf
}

const words = (s: string) => ` ${plain(s).replace(/[^\p{L}\p{N}]+/gu, ' ')}`

export function readyItems(inst: Instrument): Item[] {
  return allSongs().map((s) => {
    const { needs, level, arrangement } = fitOf(s, inst)
    return {
      id: s.id, title: s.title, author: s.author, origin: s.origin, style: s.style, bars: barsOf(s), level, needs,
      text: words(`${s.title} ${s.author} ${s.origin}`), own: s.own ?? false, lost: arrangement.missing, cover: () => s,
    }
  })
}

export function packedItems(list: Listed[], inst: Instrument): Item[] {
  const slot = slotOf(inst.id) as 0 | 1 | 2
  // O acervo repete algumas que já vêm revisadas no app; fica a revisada.
  const own = new Set(SONGS.map((s) => words(s.title)))
  return list.filter((e) => !own.has(words(e.title))).map((e) => ({
    id: e.id, title: e.title, author: e.author, origin: e.origin, style: e.style, bars: e.bars, level: e.levels[slot], needs: e.needs[slot] as SkillId[],
    text: e.text, own: false, lost: 0, cover: () => ({ id: e.id, style: e.style, beatsPerBar: e.beatsPerBar, notes: unpackNotes(e.opening) }),
  }))
}

export type Sort = 'known' | 'easy' | 'title'
export interface Filter {
  query: string
  style: Style | null
  reach: Distance | null
  sort: Sort
}

/** Filtra e ordena. Sem outra ordem pedida, fica a do acervo: das mais conhecidas para as menos. */
export function pick(items: Item[], { query, style, reach, sort }: Filter, known: Set<SkillId>): Item[] {
  const whole = words(query.trim()).trimEnd()
  const starts = whole.trim() ? whole.trim().split(' ').map((w) => ` ${w}`) : []
  const out = items.filter((i) => (!style || i.style === style) && (!reach || (i.lost ? 'far' : distance(i.needs, known)) === reach) && starts.every((w) => i.text.includes(w)))
  if (starts.length) {
    const rank = new Map(out.map((i) => {
      const t = words(i.title)
      return [i, t === whole ? 0 : t.startsWith(whole) ? 1 : t.includes(whole) ? 2 : 3] as const
    }))
    out.sort((a, b) => rank.get(a)! - rank.get(b)!)
  }
  if (sort === 'easy') out.sort((a, b) => a.lost - b.lost || a.level - b.level || a.needs.length - b.needs.length || a.bars - b.bars)
  if (sort === 'title') out.sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'))
  return out
}
