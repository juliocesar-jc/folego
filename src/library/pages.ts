import { plain } from '../text.ts'
import { fetchSaved, TABLE } from './saved.ts'

/** Página de outro site com a tablatura de uma música: guardamos só o nome e o endereço. */
export interface TabPage {
  title: string
  artist: string
  site: string
  url: string
}

export const parsePages = (file: string): TabPage[] => file.split('\n').filter(Boolean).map((l) => {
  const [title, artist, site, url] = l.split('\t') as [string, string, string, string]
  return { title, artist, site, url }
})

let pages: Promise<TabPage[]> | null = null
export function loadPages(read = () => fetchSaved('/tablaturas.tsv?v=1', 'folego-paginas', TABLE)): Promise<TabPage[]> {
  pages ??= read().then(parsePages).catch((e: unknown) => {
    pages = null
    throw e
  })
  return pages
}

const key = (s: string) => plain(s).replace(/\(.*?\)/g, '').replace(/\b(the|a|an|o|os|as)\b/g, '').replace(/[^a-z0-9]/g, '')

/** Páginas da mesma música. Quando o site diz o artista e ele não bate, é outra com o mesmo nome. */
export function pagesFor(all: TabPage[], title: string, artist = ''): TabPage[] {
  const [t, by] = [key(title), key(artist)]
  if (!t) return []
  return all.filter((p) => key(p.title) === t && (!p.artist || !by || key(p.artist).includes(by) || by.includes(key(p.artist))))
}

/** Páginas em que cada palavra buscada começa uma palavra do título ou do artista. */
export function searchPages(all: TabPage[], query: string, size: number): TabPage[] {
  const text = (s: string) => ` ${plain(s).replace(/[^\p{L}\p{N}]+/gu, ' ')}`
  const starts = text(query).trim().split(' ').filter(Boolean).map((w) => ` ${w}`)
  if (!starts.length) return []
  const found = all.filter((p) => starts.every((w) => text(`${p.title} ${p.artist}`).includes(w)))
  return [...new Map(found.map((p) => [key(p.title), p])).values()].slice(0, size)
}
