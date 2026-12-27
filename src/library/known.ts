import { plain } from '../text.ts'
import { fetchSaved, TABLE } from './saved.ts'

/** Uma música que existe no mundo. Só o nome: as notas, quando protegidas, quem traz é a pessoa. */
export interface Known {
  title: string
  artist: string
  /** Quem compôs, quando não é quem canta. */
  author?: string
  year?: number
  /** Todos os autores morreram há mais de 70 anos. */
  free?: boolean
  brazilian?: boolean
}

/** Muda junto com o arquivo, para o aparelho baixar o novo. */
export const INDEX = '/catalogo.tsv?v=1'

interface Index {
  songs: string[]
  /** Título e resto de cada linha, só com letras e números, para achar começos de palavra. */
  titles: string[]
  rest: string[]
}

const words = (s: string) => plain(s).replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

let index: Promise<Index> | null = null

const download = () => fetchSaved(INDEX, 'folego-catalogo', TABLE)

export function loadIndex(read: () => Promise<string> = download): Promise<Index> {
  index ??= read().then((text) => {
    const songs = text.split('\n').filter(Boolean)
    return { songs, titles: songs.map((s) => ` ${words(s.slice(0, s.indexOf('\t')))}`), rest: songs.map((s) => ` ${words(s.slice(s.indexOf('\t') + 1))}`) }
  }).catch((e: unknown) => {
    index = null
    throw e
  })
  return index
}

function parse(line: string): Known {
  const [title = '', artist = '', author, year, flags = ''] = line.split('\t')
  return {
    title, artist, ...(author ? { author } : {}), ...(year ? { year: Number(year) } : {}),
    ...(flags.includes('L') ? { free: true } : {}), ...(flags.includes('B') ? { brazilian: true } : {}),
  }
}

/** A linha do índice com este nome e artista: devolve o compositor e a marca de livre, que o endereço da página não leva. */
export async function findKnown(title: string, artist: string, read: () => Promise<string> = download): Promise<Known | null> {
  const { songs } = await loadIndex(read)
  const start = `${title}\t${artist}\t`
  const line = songs.find((s) => s.startsWith(start))
  return line ? parse(line) : null
}

/** O começo de cada palavra precisa aparecer no título ou em quem toca. O arquivo já vem das mais conhecidas para as menos. */
export function searchIndex({ songs, titles, rest }: Index, query: string, { limit = 40, brazilian = false } = {}): Known[] {
  const whole = ` ${words(query)}`
  if (whole === ' ') return []
  const starts = whole.slice(1).split(' ').map((w) => ` ${w}`)
  const tiers: number[][] = [[], [], [], []]
  for (let i = 0; i < songs.length; i++) {
    const title = titles[i]!
    if (brazilian && !songs[i]!.endsWith('B')) continue
    if (!starts.every((w) => title.includes(w) || rest[i]!.includes(w))) continue
    tiers[title === whole ? 0 : title.startsWith(whole) ? 1 : starts.every((w) => title.includes(w)) ? 2 : 3]!.push(i)
  }
  return tiers.flat().slice(0, limit).map((i) => parse(songs[i]!))
}

interface Recording {
  title?: string
  'first-release-date'?: string
  'artist-credit'?: { name?: string; joinphrase?: string }[]
}

const wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms))

/**
 * Busca ao vivo no MusicBrainz, para o que não está no índice. O serviço é aberto,
 * aceita um pedido por segundo e recusa parte deles quando está cheio: por isso a insistência.
 */
export async function searchWorld(query: string, signal?: AbortSignal, pause = 1200): Promise<Known[]> {
  const url = `https://musicbrainz.org/ws/2/recording?${new URLSearchParams({ query: query.slice(0, 120), dismax: 'true', fmt: 'json', limit: '60' })}`
  for (let turn = 0; turn < 7; turn++) {
    if (turn) await wait(pause * Math.min(turn, 3))
    signal?.throwIfAborted()
    const r = await fetch(url, { signal: signal ?? null, referrerPolicy: 'no-referrer' }).catch((e: unknown) => {
      if (signal?.aborted) throw e
      return null
    })
    if (!r?.ok) continue
    const { recordings = [] } = (await r.json()) as { recordings?: Recording[] }
    const seen = new Map<string, Known>()
    for (const rec of recordings) {
      const title = rec.title?.trim()
      const artist = (rec['artist-credit'] ?? []).map((a) => `${a.name ?? ''}${a.joinphrase ?? ''}`).join('').trim()
      if (!title || !artist) continue
      const key = plain(`${title}|${artist}`)
      const year = Number(rec['first-release-date']?.slice(0, 4)) || undefined
      const old = seen.get(key)
      if (!old) seen.set(key, { title, artist, ...(year ? { year } : {}) })
      else if (year && year < (old.year ?? 9999)) old.year = year
    }
    return [...seen.values()].slice(0, 25)
  }
  throw new Error('MusicBrainz ocupado')
}

const enc = encodeURIComponent
export const knownPath = ({ title, artist, year, free }: Known) =>
  `conhecida/${enc(title)}/${enc(artist || '-')}/${year ?? 0}${free ? '/livre' : ''}`

export const sameSong = (a: string, b: string) => plain(a).replace(/[^\p{L}\p{N}]/gu, '') === plain(b).replace(/[^\p{L}\p{N}]/gu, '')
