import { addPacked, hasPacked } from '../content/songs.ts'
import { harmonize } from '../music/harmonize.ts'
import type { InstrumentId } from '../music/instrument.ts'
import { INSTRUMENT_IDS } from '../music/instrument.ts'
import type { Level, Song } from '../music/song.ts'
import { indexed } from '../text.ts'
import { isPacked, PACK_STYLES, SHARDS, shardOf, unpackNotes, type Entry } from './pack.ts'
import { fetchSaved, JSON_TYPE, TABLE } from './saved.ts'

/** Muda junto com os arquivos de public/acervo, para o aparelho baixar os novos. */
const VERSION = 8
const STORE = 'folego-acervo'
type Read = (name: string) => Promise<string>
const address = (name: string) => `/acervo/${name}?v=${VERSION}`
const download: Read = (name) => fetchSaved(address(name), STORE, name.endsWith('.json') ? JSON_TYPE : TABLE)

export interface Listed extends Entry {
  /** Título, autor, origem e outros nomes sem acentos, para a busca. */
  text: string
}

export function parseIndex(file: string): Listed[] {
  const [head = '', ...lines] = file.split('\n')
  const skills = head.split(' ')
  const needs = (letters: string) => [...letters].map((c) => skills[c.charCodeAt(0) - 97]!)
  return lines.filter(Boolean).map((line) => {
    const [id, title, author, origin, style, per, bars, levels, a, b, c, also = ''] = line.split('\t') as [string, string, string, string, string, string, string, string, string, string, string, string]
    return {
      id, title, author, origin, style: PACK_STYLES[Number(style)]!, beatsPerBar: Number(per), bars: Number(bars),
      levels: [...levels].map(Number) as [Level, Level, Level], needs: [needs(a), needs(b), needs(c)], also,
      text: ` ${indexed(`${title} ${author} ${origin} ${also}`)}`,
    }
  })
}

let index: Promise<Listed[]> | null = null
export function loadAcervo(read: Read = download): Promise<Listed[]> {
  index ??= read('indice.tsv').then(parseIndex).catch((e: unknown) => {
    index = null
    throw e
  })
  return index
}

type Row = [title: string, author: string, origin: string, style: number, bpm: number, beatsPerBar: number, pulse: number, cross: number, beats: number, notes: string]

export function unpackSong(id: string, [title, author, origin, style, bpm, beatsPerBar, pulse, cross, beats, notes]: Row): Song {
  const song: Song = {
    id, title, author, origin, style: PACK_STYLES[style]!, bpm, beatsPerBar, beats, notes: unpackNotes(notes), chords: [],
    ...(pulse ? { pulse } : {}), ...(cross ? { cross: true } : {}),
  }
  return { ...song, chords: harmonize(song) }
}

/** Traz as melodias pedidas para a memória. As telas depois as acham pelo id, como qualquer outra. */
export async function loadPacked(ids: string[], read: Read = download): Promise<void> {
  const wanted = Map.groupBy(new Set(ids.filter((id) => isPacked(id) && !hasPacked(id))), shardOf)
  await Promise.all([...wanted].map(async ([part, list]) => {
    const rows = JSON.parse(await read(`${part}.json`)) as Record<string, Row>
    addPacked(list.flatMap((id) => (rows[id] ? [unpackSong(id, rows[id])] : [])))
  }))
}

const WHOLE = 'folego:acervo-inteiro'
/** Esta versão do acervo já foi toda baixada neste aparelho. */
export const hasAll = () => localStorage.getItem(WHOLE) === String(VERSION)

/** Guarda o acervo inteiro, para treinar sem internet. */
export async function saveAll(onStep: (done: number) => void): Promise<void> {
  await loadAcervo()
  let done = 0
  const parts = Array.from({ length: SHARDS }, (_, i) => i)
  await Promise.all(Array.from({ length: 6 }, async () => {
    for (let part = parts.pop(); part !== undefined; part = parts.pop()) {
      await download(`${part}.json`)
      onStep(++done / SHARDS)
    }
  }))
  // Sem espaço, o arquivo chega mas não fica: só vale dizer que está tudo aqui se estiver mesmo.
  const cache = await caches.open(STORE)
  const kept = await Promise.all(['indice.tsv', ...Array.from({ length: SHARDS }, (_, i) => `${i}.json`)].map((name) => cache.match(address(name))))
  if (!kept.every(Boolean)) throw new Error('Faltou espaço para guardar o acervo')
  localStorage.setItem(WHOLE, String(VERSION))
}

export const slotOf = (inst: InstrumentId) => INSTRUMENT_IDS.indexOf(inst)
