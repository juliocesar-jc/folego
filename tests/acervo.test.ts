import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import { fitOf } from '../src/coach/reach.ts'
import { SKILLS } from '../src/content/lessons.ts'
import { packedSongs } from '../src/content/songs.ts'
import { loadPacked, parseIndex, unpackSong } from '../src/library/acervo.ts'
import { packedItems, pick, readyItems } from '../src/library/items.ts'
import { packNotes, SHARDS, shardOf, unpackNotes } from '../src/library/pack.ts'
import { pagesFor, parsePages, searchPages } from '../src/library/pages.ts'
import { FAMOUS } from '../src/content/famous.ts'
import { artOfKnown } from '../src/library/artwork.ts'
import { loadVideos, videosOf } from '../src/library/videos.ts'
import { fingersFor } from '../src/music/fingers.ts'
import { buildInstrument, INSTRUMENT_IDS } from '../src/music/instrument.ts'

const file = (name: string) => readFileSync(new URL(`../public/${name}`, import.meta.url), 'utf8')
const index = parseIndex(file('acervo/indice.tsv'))
const parts = Array.from({ length: SHARDS }, (_, i) => JSON.parse(file(`acervo/${i}.json`)) as Record<string, Parameters<typeof unpackSong>[1]>)
const gear = { harp: 'C', flute: 'german', keys: 32 } as const
const ALL = INSTRUMENT_IDS.map((id) => buildInstrument(id, gear))

describe('acervo', () => {
  test('são milhares, sem repetir, e cada uma está na parte certa', () => {
    expect(index.length).toBeGreaterThan(15_000)
    expect(new Set(index.map((e) => e.id)).size).toBe(index.length)
    expect(readdirSync(new URL('../public/acervo', import.meta.url))).toHaveLength(SHARDS + 1)
    expect(index.filter((e) => !parts[shardOf(e.id)]![e.id]).map((e) => e.id)).toEqual([])
    expect(parts.reduce((n, p) => n + Object.keys(p).length, 0)).toBe(index.length)
  })
  test('toda música tem autor ou origem, estilo e técnicas que existem', () => {
    const wrong = index.filter((e) => !e.title || !(e.author || e.origin) || !e.style || e.needs.flat().some((n) => !(n in SKILLS)))
    expect(wrong.map((e) => e.title)).toEqual([])
  })
  // Uma em cada oito: o conjunto inteiro já passa por esta conta ao ser gerado.
  test('cabe inteira nos três instrumentos, no nível que a lista promete', () => {
    const wrong: string[] = []
    for (const e of index.filter((_, i) => i % 8 === 0)) {
      const song = unpackSong(e.id, parts[shardOf(e.id)]![e.id]!)
      ALL.forEach((inst, slot) => {
        const { arrangement, level, needs } = fitOf(song, inst)
        if (arrangement.missing || level !== e.levels[slot] || [...needs].sort().join() !== [...e.needs[slot]!].sort().join()) wrong.push(`${e.title} ${inst.id}`)
      })
    }
    expect(wrong).toEqual([])
  }, 60_000)
  test('as brasileiras transcritas têm página de origem única e estão na lista', () => {
    const tunes = readFileSync(new URL('../scripts/acervo/brasileiras.abc', import.meta.url), 'utf8').split(/\n(?=X:)/).slice(1)
    const field = (tune: string, key: string) => tune.match(new RegExp(`^${key}:(.+)$`, 'm'))?.[1]?.trim() ?? ''
    expect(tunes.length).toBeGreaterThanOrEqual(200)
    // A página impressa é o que permite conferir a melodia depois, e dá o id da música.
    expect(tunes.filter((t) => !field(t, 'T') || !/^[a-z]+-/.test(field(t, 'S')) || !/1[89]\d\d/.test(field(t, 'N'))).map((t) => field(t, 'T'))).toEqual([])
    expect(new Set(tunes.map((t) => field(t, 'S'))).size).toBe(tunes.length)
    expect(index.filter((e) => e.style === 'brasileira').length).toBeGreaterThanOrEqual(220)
  })
  test('baixa só as partes pedidas e deixa a música pronta', async () => {
    const asked: string[] = []
    const { id, title } = index[0]!
    await loadPacked([id, 'saints'], async (name) => (asked.push(name), file(`acervo/${name}`)))
    expect(asked).toEqual([`${shardOf(id)}.json`])
    expect(packedSongs().find((s) => s.id === id)!.title).toBe(title)
    await loadPacked([id], async () => { throw new Error('já estava aqui') })
  })
})

test('notas compactadas voltam iguais, com pausas e tercinas', () => {
  const notes = [
    { midi: 60, start: 1, beats: 1 }, { midi: 64, start: 2, beats: 1 / 3 }, { midi: 65, start: 2 + 1 / 3, beats: 1 / 3 }, { midi: 67, start: 4, beats: 2 },
  ]
  unpackNotes(packNotes(notes)).forEach((n, i) => {
    expect(n.midi).toBe(notes[i]!.midi)
    expect(n.start).toBeCloseTo(notes[i]!.start)
    expect(n.beats).toBeCloseTo(notes[i]!.beats)
  })
  expect(() => packNotes([{ midi: 20, start: 0, beats: 1 }])).toThrow('Altura')
})

describe('lista de músicas', () => {
  const items = [...readyItems(ALL[1]!), ...packedItems(index, ALL[1]!)]
  const all = { query: '', style: null, reach: null, sort: 'known' } as const
  const none = new Set<never>()
  test('busca sem acento, por autor e com o título exato primeiro', () => {
    expect(pick(items, { ...all, query: 'ode a alegria' }, none)[0]!.id).toBe('ode')
    expect(pick(items, { ...all, query: 'schubert' }, none).length).toBeGreaterThan(5)
    expect(pick(items, { ...all, query: 'xqzwk' }, none)).toEqual([])
  })
  test('filtra pelo que já dá para tocar e ordena pelas mais fáceis', () => {
    const near = pick(items, { ...all, reach: 'near', sort: 'easy' }, none)
    expect(near.length).toBeGreaterThan(20)
    expect(near.every((i) => i.needs.length === 0)).toBe(true)
    const easy = pick(items, { ...all, sort: 'easy' }, none)
    expect(easy[0]!.level).toBe(1)
    expect(easy.at(-1)!.level).toBe(4)
  })
  test('a revisada do app não aparece duas vezes', () => {
    expect(items.filter((i) => i.title === 'Amazing Grace')).toHaveLength(1)
  })
})

describe('tablaturas em outros sites', () => {
  const pages = parsePages(file('tablaturas.tsv'))
  test('só nome, artista, site e endereço seguro', () => {
    expect(pages.length).toBeGreaterThan(500)
    expect(file('tablaturas.tsv').split('\n').filter(Boolean).every((l) => l.split('\t').length === 4)).toBe(true)
    expect(pages.every((p) => p.url.startsWith('https://') && new URL(p.url).hostname.endsWith(p.site))).toBe(true)
  })
  test('acha a página da música e não mistura artistas', () => {
    expect(pagesFor(pages, 'Love Me Do', 'The Beatles').length).toBeGreaterThan(0)
    expect(pagesFor([{ title: 'Hurt', artist: 'Johnny Cash', site: 'a', url: 'b' }], 'Hurt', 'Christina Aguilera')).toEqual([])
    expect(searchPages(pages, 'love me do', 5)[0]!.title.toLowerCase()).toBe('love me do')
    expect(searchPages(pages, ' ', 5)).toEqual([])
  })
  test('toda famosa em destaque tem vídeo original, e nenhuma capa se repete', async () => {
    await loadVideos(async () => file('videos.tsv'))
    const silent = FAMOUS.filter(([title, artist]) => !videosOf({ title, artist }, 'gaita').some((v) => v.kind === 'original'))
    expect(silent).toEqual([])
    const covers = Map.groupBy(FAMOUS, ([title, artist]) => artOfKnown(title, artist).id)
    expect([...covers.values()].filter((l) => l.length > 1)).toEqual([])
  })
})

test('dedilhado da escaleta segue o que se ensina no teclado', () => {
  const line = (midis: number[]) => fingersFor(midis.map((midi, i) => ({ midi, start: i, beats: 1 }))).join(' ')
  expect(line([60, 62, 64, 65, 67, 69, 71, 72])).toBe('1 2 3 1 2 3 4 5')
  expect(line([72, 71, 69, 67, 65, 64, 62, 60])).toBe('5 4 3 2 1 3 2 1')
  expect(line([])).toBe('')
})

test('na flauta, a música simples começa só com a mão esquerda', async () => {
  const { songById } = await import('../src/content/songs.ts')
  for (const id of ['mary', 'saints', 'jingle']) expect(fitOf(songById(id), ALL[1]!).needs, id).toEqual([])
})
