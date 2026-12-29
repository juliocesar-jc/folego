import { useEffect, useSyncExternalStore } from 'react'
import type { VideoAnswer, VideoWant } from '../../shared/videos.ts'
import type { InstrumentId } from '../music/instrument.ts'
import type { MyVideo } from '../store/db.ts'
import { plain } from '../text.ts'
import { fetchSaved, TABLE } from './saved.ts'

export interface VideoSong {
  title: string
  artist: string
}

export interface Video {
  id: string
  /** `original` é a gravação de quem lançou; `recording`, uma boa gravação de música sem dono, como as tradicionais. */
  kind: 'original' | 'recording' | InstrumentId
  title: string
  channel: string
  channelUrl: string
  /** Aula ou tablatura, e não só a música tocada. */
  lesson?: boolean
}

/** Muda junto com o arquivo, para o aparelho baixar o novo. */
export const VIDEOS = '/videos.tsv?v=6'

const KINDS: Record<string, Video['kind']> = { o: 'original', r: 'recording', g: 'gaita', f: 'flauta', e: 'escaleta' }

interface Entry extends Video {
  artist: string
}
type Index = Map<string, Entry[]>

const squash = (s: string) => plain(s).replace(/&/g, 'e').replace(/[^\p{L}\p{N}]+/gu, '')
/** "(canção)", "(canção de Fulano)" e semelhantes só separam páginas de enciclopédia: não fazem parte do nome. */
const NOTE = /\s*\((?:canç|música|single|song|álbum|faixa|hino)[^)]*\)/gi

/** Os nomes pelos quais a mesma música pode ser procurada: inteiro, sem os parênteses e o que está dentro deles. */
export function namesOf(title: string): string[] {
  const clean = title.replace(NOTE, '')
  const inside = [...clean.matchAll(/\(([^)]+)\)/g)].map((m) => m[1]!)
  return [...new Set([clean, clean.replace(/\([^)]*\)/g, ' '), ...inside].map(squash))].filter(Boolean)
}

const people = (artist: string) => plain(artist).replace(/\(.*?\)/g, ' ').split(/\s*(?:,|;|&|\/|\bfeat\b\.?|\be\b|\band\b)\s*/)
  .map((p) => p.replace(/[^\p{L}\p{N} ]+/gu, '').replace(/^the /, '').trim()).filter(Boolean)

/** "Tom Jobim" e "Antônio Carlos Jobim" são a mesma pessoa; "João Gilberto" e "João Gomes", não. */
function sameArtist(a: string, b: string): boolean {
  const theirs = people(b)
  return people(a).some((x) => theirs.some((y) => {
    if (x === y) return true
    const [last, other] = [x.split(' ').at(-1)!, y.split(' ').at(-1)!]
    return last === other && last.length > 4 && (x.includes(' ') || y.includes(' '))
  }))
}
const FOLK = /^$|^-$|tradi[ct]ional|folclor|anônimo|anonymous|popular|autor não informado/i

/**
 * O arquivo tem duas partes, separadas por uma linha vazia: os canais (endereço e nome) e os vídeos.
 * Vídeo: tipo, música, artista, código, número do canal, título. Tipo em maiúscula é aula.
 * Artista `*`: melodia de todos, vale com qualquer intérprete. Título vazio: é "Artista - Música".
 */
export function parseVideos(file: string): Index {
  const [head = '', body = ''] = file.split('\n\n')
  const channels = head.split('\n').map((l) => l.split('\t') as [string, string])
  const index: Index = new Map()
  for (const line of body.split('\n')) {
    const [kind = '', song = '', artist = '', id = '', channel = '', title = ''] = line.split('\t')
    if (!id) continue
    const [path = '', name = ''] = channels[Number(channel)] ?? []
    const [first = '', ...aliases] = song.split('|')
    const entry: Entry = {
      id, artist, kind: KINDS[kind.toLowerCase()]!, title: title || `${artist} - ${first}`,
      channel: name || artist, channelUrl: `https://www.youtube.com/${path}`, ...(kind < 'a' ? { lesson: true } : {}),
    }
    for (const key of new Set([first, ...aliases].flatMap(namesOf))) {
      const list = index.get(key)
      if (list) list.push(entry)
      else index.set(key, [entry])
    }
  }
  return index
}

let index: Index | null = null
let asked: Promise<void> | null = null
const listeners = new Set<() => void>()

export function loadVideos(read: () => Promise<string> = () => fetchSaved(VIDEOS, 'folego-videos', TABLE)): Promise<void> {
  asked ??= read().then((text) => {
    index = parseVideos(text)
    listeners.forEach((l) => l())
  }).catch((e: unknown) => {
    asked = null
    throw e
  })
  return asked
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => { listeners.delete(l) }
}

/** Pede o arquivo e redesenha quando ele chega. Enquanto isso, `hasVideo` diz que não há. */
export function useVideos(): boolean {
  useEffect(() => void loadVideos().catch(() => undefined), [])
  return useSyncExternalStore(subscribe, () => index !== null)
}

/**
 * Os vídeos de uma música: primeiro o original, depois o do instrumento. No máximo um de cada.
 * `hidden`: os que a pessoa marcou como errados; no lugar de cada um entra o próximo do mesmo tipo, se houver.
 */
export function videosOf(song: VideoSong, instrument: InstrumentId, hidden?: ReadonlySet<string>): Video[] {
  const all = everyVideo(song).filter((v) => !hidden?.has(v.id))
  const first = (...kinds: Video['kind'][]) => kinds.flatMap((k) => all.find((v) => v.kind === k) ?? []).slice(0, 1)
  return [...first('original', 'recording'), ...first(instrument)]
}

function everyVideo({ title, artist }: VideoSong): Video[] {
  if (!index) return []
  const found = new Set(namesOf(title).flatMap((n) => index!.get(n) ?? []))
  return [...found].filter((v) => (v.artist === '*' || (v.artist ? sameArtist(v.artist, artist) : FOLK.test(artist))))
}

/** Os escondidos que apareceriam nesta tela. Os de outro instrumento ficam como estão. */
export const hiddenHere = (song: VideoSong, instrument: InstrumentId, hidden: ReadonlySet<string>): string[] =>
  everyVideo(song).filter((v) => hidden.has(v.id) && (v.kind === 'original' || v.kind === 'recording' || v.kind === instrument)).map((v) => v.id)

/** Barato: uma consulta por nome. Serve para o selo nas listas. */
export const hasVideo = (song: VideoSong, instrument: InstrumentId): boolean => videosOf(song, instrument).length > 0

const CODE = /^[\w-]{11}$/

/** O código do vídeo em qualquer forma de link do YouTube, ou null. */
export function videoCode(text: string): string | null {
  const raw = text.trim()
  if (CODE.test(raw)) return raw
  // Quem copia o código de incorporar traz o iframe inteiro.
  const link = raw.match(/(?:https?:)?\/\/[^\s"'<>]+/)?.[0] ?? raw
  let url: URL
  try {
    url = new URL(/^https?:/i.test(link) ? link : `https://${link.replace(/^\/\//, '')}`)
  } catch {
    return null
  }
  const host = url.hostname.toLowerCase().replace(/^(www|m|music)\./, '')
  const parts = url.pathname.split('/').filter(Boolean)
  let code: string | null | undefined
  if (host === 'youtu.be') code = parts[0]
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    code = /^(embed|shorts|live|v|e)$/.test(parts[0] ?? '') ? parts[1] : url.searchParams.get('v')
    // Link que passou por uma página de consentimento ou de aviso.
    if (!code) for (const name of ['u', 'q', 'continue']) if (url.searchParams.get(name)) return videoCode(new URL(url.searchParams.get(name)!, 'https://www.youtube.com').href)
  }
  return code && CODE.test(code) ? code : null
}

const enc = encodeURIComponent
export const watchUrl = (id: string) => `https://www.youtube.com/watch?v=${id}`
/** `nocookie` e nada antes do play: o YouTube só sabe da pessoa quando ela pede o vídeo. */
export const embedUrl = (id: string, origin: string) =>
  `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1&rel=0&hl=pt-BR&enablejsapi=1&origin=${enc(origin)}`

const WORD: Record<InstrumentId, string> = { gaita: 'gaita diatônica harmonica cover', flauta: 'flauta doce cover', escaleta: 'escaleta melodica cover' }
export const searchUrl = ({ title, artist }: VideoSong, want: VideoWant) =>
  `https://www.youtube.com/results?search_query=${enc([title, FOLK.test(artist) ? '' : artist, want === 'original' ? '' : WORD[want]].filter(Boolean).join(' '))}`

/** Pergunta ao YouTube se o vídeo existe e pode tocar aqui. Só depois de a pessoa colar um link. */
export async function describe(id: string): Promise<MyVideo | 'blocked' | 'gone'> {
  const r = await fetch(`https://www.youtube.com/oembed?format=json&url=${enc(watchUrl(id))}`, { referrerPolicy: 'no-referrer' })
  if (r.status === 401 || r.status === 403) return 'blocked'
  if (r.status === 400 || r.status === 404) return 'gone'
  if (!r.ok) throw new Error('YouTube ocupado')
  const { title = '', author_name = '', author_url = '' } = (await r.json()) as Record<string, string>
  return { id, title: title.slice(0, 200), channel: author_name.slice(0, 100), channelUrl: /^https:\/\/www\.youtube\.com\/[\w@%./-]+$/.test(author_url) ? author_url : '' }
}

/**
 * Vídeo marcado como errado: guardado junto dos escolhidos, um registro por vídeo.
 * Sem o instrumento na chave, porque um original errado é errado em qualquer um.
 */
export const hiddenKey = ({ title, artist }: VideoSong, id: string) => `errado|${squash(title.replace(NOTE, ''))}|${squash(artist)}|${id}`

export function hiddenIds(saved: Record<string, MyVideo>, song: VideoSong): Set<string> {
  const start = hiddenKey(song, '')
  return new Set(Object.keys(saved).filter((k) => k.startsWith(start)).map((k) => k.slice(start.length)))
}

/** Onde fica guardado o vídeo que a pessoa escolheu para esta música, neste instrumento. */
export const myVideoKey = ({ title, artist }: VideoSong, instrument: InstrumentId) => `${instrument}|${squash(title.replace(NOTE, ''))}|${squash(artist)}`

/** O original que a pessoa escolheu vale em qualquer instrumento, e não ocupa o lugar do vídeo dela. */
export const myOriginalKey = ({ title, artist }: VideoSong) => `original|${squash(title.replace(NOTE, ''))}|${squash(artist)}`

let served: Promise<boolean> | null = null
/** O servidor sabe procurar? Só quando o dono configurou a chave do YouTube. */
export function canSearch(): Promise<boolean> {
  served ??= fetch('/api/videos').then(async (r) => r.ok && ((await r.json()) as { ready?: boolean }).ready === true).catch(() => {
    served = null
    return false
  })
  return served
}

export async function searchVideos({ title, artist }: VideoSong, want: VideoWant): Promise<VideoAnswer> {
  const q = [title.replace(NOTE, ''), FOLK.test(artist) ? '' : artist].filter(Boolean).join(' ').slice(0, 120)
  try {
    const r = await fetch(`/api/videos?${new URLSearchParams({ q, instrument: want })}`)
    return (await r.json()) as VideoAnswer
  } catch {
    return { problem: 'busy' }
  }
}
