import { describe, expect, test } from 'vitest'
import { SONGS, songById } from '../src/content/songs.ts'
import { choicesOf, MOST_SONGS, readBatch, type Failed, type Found, type Source } from '../src/import/batch.ts'
import { rankVoices, topLine } from '../src/import/lead.ts'
import { readMidi } from '../src/import/midi.ts'
import { famousFrom } from '../src/import/names.ts'
import { melodyOf } from '../src/import/tune.ts'
import { readXml } from '../src/import/xml.ts'
import { buildInstrument } from '../src/music/instrument.ts'
import type { Song } from '../src/music/song.ts'
import { band, overlap, writeMidi, type Track } from './bench/banda.ts'
import { zip, type Inside } from './zip.ts'

const inst = buildInstrument('gaita', { harp: 'C', flute: 'german', keys: 32 })
const source = (path: string, data: string | Uint8Array): Source => ({ file: new File([data as BlobPart], path.split('/').at(-1)!), path })
const track = (song: Song, name = 'Melody'): Track => ({ name, program: 73, notes: song.notes })
const midi = (id: string, title = '') => writeMidi([track(songById(id))], { title })
const abc = (n: number, title: string, body = 'cdef|gfed|c4|]') => `X:${n}\nT:${title}\nM:4/4\nL:1/4\nK:C\n${body}\n\n`

async function run(sources: Source[], options: Partial<Parameters<typeof readBatch>[1]> = {}) {
  const out = { found: [] as Found[], failed: [] as Failed[], skipped: 0, full: false, counts: [] as [number, number][] }
  for await (const p of readBatch(sources, { inst, ...options })) {
    if (p.kind === 'found') out.found.push(p.found)
    else if (p.kind === 'failed') out.failed.push(p.failed)
    else if (p.kind === 'skipped') out.skipped += p.files
    else if (p.kind === 'full') out.full = true
    else out.counts.push([p.done, p.total])
  }
  return out
}
const titles = (list: Found[]) => list.map((f) => f.song.title)

describe('trazer muitas de uma vez', () => {
  test('pasta com vários formatos, livro em ABC e zip', async () => {
    const book = abc(1, 'Primeira') + abc(2, 'Sem notas', 'z4|]') + abc(3, 'Terceira', 'gfed|cdef|g4|]')
    const packed = zip([{ name: 'midis/Ode à Alegria.mid', data: midi('ode') }, { name: 'leia-me.pdf', data: 'x' }])
    const out = await run([
      source('Pasta/Saints.mid', midi('saints')), source('Pasta/livro.abc', book), source('Pasta/capa.jpg', 'x'), source('Pasta/tudo.zip', packed),
      source('Pasta/cantiga.txt', 'Cantiga da Roda\n4 4 -4 5\nroda, roda, roda\n5 -4 4'), source('Pasta/.DS_Store', 'x'),
    ])
    expect(titles(out.found)).toEqual(['Saints', 'Primeira', 'Terceira', 'Ode à Alegria', 'Cantiga'])
    expect(out.failed).toEqual([{ path: 'Pasta/livro.abc', why: expect.stringContaining('1 de 3') as string }])
    expect(out.skipped).toBe(2)
    expect(out.found[0]!.song.notes.map((n) => n.midi)).toEqual(songById('saints').notes.map((n) => n.midi))
    expect(out.found[0]!.fit).toMatchObject({ missing: 0, key: 'Dó maior' })
    expect(out.found.at(-1)).toMatchObject({ guessed: true, song: { notes: [{ tab: '4' }, { tab: '4' }, { tab: '-4' }, { tab: '5' }, { tab: '5' }, { tab: '-4' }, { tab: '4' }] } })
    // O progresso nunca volta e termina cheio.
    out.counts.forEach(([done, total], i) => {
      expect(done).toBeLessThanOrEqual(total)
      if (i) expect(done).toBeGreaterThanOrEqual(out.counts[i - 1]![0])
    })
    expect(out.counts.at(-1)![0]).toBe(out.counts.at(-1)![1])
  })
  test('reconhece a música famosa e a mesma melodia em outro tom', async () => {
    const famous = famousFrom(['Help!\tThe Beatles\tLennon\t1965\t'])
    const higher: Track = { ...track(songById('ode')), notes: songById('ode').notes.map((n) => ({ ...n, midi: n.midi + 5 })) }
    const { found } = await run([source('The Beatles - Help.mid', midi('ode', 'untitled')), source('help copia.mid', writeMidi([higher]))], { famous })
    expect(found[0]).toMatchObject({ song: { title: 'Help!', author: 'The Beatles' }, known: { year: 1965 } })
    expect(found[1]!.print).toBe(found[0]!.print)
  })
  test('recomeça sem repetir o que já leu', async () => {
    const sources = [source('a.mid', midi('ode')), source('b.mid', midi('saints'))]
    expect(titles((await run(sources, { skip: new Set(['a.mid']) })).found)).toEqual(['B'])
  })
  test('um livro enorme para no limite e avisa', async () => {
    const out = await run([source('livro.abc', Array.from({ length: MOST_SONGS + 5 }, (_, i) => abc(i + 1, `N ${i}`)).join(''))])
    expect(out.found).toHaveLength(MOST_SONGS)
    expect(out.full).toBe(true)
  }, 30_000)
})

describe('arquivos que não se comportam', () => {
  const first = async (files: Inside[]) => run([source('x.zip', zip(files))])
  test('caminhos que tentam sair da pasta viram só o nome', async () => {
    const { found } = await first([{ name: '../../../../etc/Ode.mid', data: midi('ode') }, { name: 'C:\\Windows\\Saints.mid', data: midi('saints') }, { name: '/tmp/\u202egpj.Largo.mid', data: midi('largo') }])
    expect(found.map((f) => f.path)).toEqual(['x.zip/etc/Ode.mid', 'x.zip/Windows/Saints.mid', 'x.zip/tmp/gpj.Largo.mid'])
  })
  test('nomes com acento gravados pelo Windows', async () => {
    const { found } = await first([{ name: new Uint8Array([0x43, 0x61, 0x6e, 0x87, 0xc6, 0x6f, 0x2e, 0x6d, 0x69, 0x64]), data: midi('ode') }])
    expect(titles(found)).toEqual(['Canção'])
  })
  test('zip que cresce demais, com tamanho verdadeiro ou mentido', async () => {
    const bomb = new Uint8Array(31_000_000)
    const { found, failed } = await first([{ name: 'a.mid', data: bomb }, { name: 'b.mid', data: bomb, says: 100 }, { name: 'ok.mid', data: midi('ode') }])
    expect(found).toHaveLength(1)
    expect(failed.map((f) => f.why)).toEqual(['Grande demais para o app.', 'Grande demais para o app.'])
  })
  test('senha, zip dentro de zip, zip cortado e MIDI estragado', async () => {
    const good = midi('ode')
    const { found, failed } = await run([
      source('a.zip', zip([{ name: 'a.mid', data: good, locked: true }, { name: 'b.zip', data: 'PK' }, { name: '__MACOSX/._a.mid', data: 'x' }])),
      source('cortado.zip', zip([{ name: 'a.mid', data: good }]).slice(0, 200)), source('vazio.zip', ''), source('vazio.mid', ''),
      source('cortado.mid', good.slice(0, 60)), source('foto.mid', new Uint8Array([0xff, 0xd8, 0xff, 0xe0])), source('ok.mid', good),
    ])
    expect(found).toHaveLength(1)
    expect(failed.map((f) => f.path)).toEqual(['a.zip/b.zip', 'cortado.zip', 'vazio.zip', 'a.zip/a.mid', 'vazio.mid', 'cortado.mid', 'foto.mid'])
    for (const f of failed) expect(f.why).toMatch(/^[A-Z].*\.$/)
  })
  test('MIDI trocado ao acaso não trava nem derruba', async () => {
    const good = midi('amazing')
    let seed = 7
    const next = () => (seed = (seed * 16807) % 2147483647)
    const spoiled = Array.from({ length: 300 }, (_, i) => {
      const copy = good.slice()
      for (let k = 0; k < 1 + (i % 6); k++) copy[next() % copy.length] = next() % 256
      return source(`m${i}.mid`, copy)
    })
    const at = performance.now()
    const { found, failed } = await run(spoiled)
    expect(found.length + failed.length).toBe(300)
    expect(performance.now() - at).toBeLessThan(15_000)
    for (const { song } of found) {
      expect(song.beats).toBeLessThan(5000)
      expect(song.notes.every((n) => Number.isFinite(n.start) && n.beats > 0)).toBe(true)
    }
  }, 30_000)
  test('XML incompleto, fundo demais ou com entidades que se multiplicam', () => {
    expect(() => readXml('<a><b></a>')).toThrow('danificada')
    expect(() => readXml('<a')).toThrow('danificada')
    expect(() => readXml('<a>'.repeat(5000))).toThrow('danificada')
    expect(readXml('<!DOCTYPE x [<!ENTITY a "ha"><!ENTITY b "&a;&a;">]><t n="1 &gt; 0">&b;&#233;<![CDATA[<x>]]></t>')).toMatchObject({ name: 't', attrs: { n: '1 > 0' }, text: '&b;é<x>' })
  })
})

describe('achar a melodia', () => {
  const songs = SONGS.filter((s) => s.notes.length > 30)
  const rate = (blind: boolean) => {
    let hits = 0
    songs.forEach((s, i) => {
      const b = band(s, songs[(i * 7 + 3) % songs.length]!, 5_000 + i * 13, blind)
      if (overlap(rankVoices(readMidi(b.file.buffer).parts)[0]!.part.notes, b.truth).recall > 0.9) hits++
    })
    return hits / songs.length
  }
  test('em bandas geradas, com e sem nome nas faixas', () => {
    expect(rate(false)).toBeGreaterThan(0.93)
    expect(rate(true)).toBeGreaterThan(0.88)
  })
  test('a letra do karaokê aponta a faixa cantada', () => {
    const [low, high] = [songById('largo'), songById('susanna')]
    const file = writeMidi([track(high, 'Track 1'), track(low, 'Track 2')], { words: low.notes.map((n) => n.start) })
    expect(rankVoices(readMidi(file.buffer).parts)[0]!.part.name).toBe('Track 2')
  })
  test('a linha de cima de um piano, sem os acordes', () => {
    const { notes, beats } = songById('ode')
    const chords = Array.from({ length: beats }, (_, at) => [48, 52, 55].map((m) => ({ midi: m, start: at, beats: 0.9 }))).flat()
    expect(melodyOf(topLine([...notes, ...chords])).map((n) => n.midi)).toEqual(notes.map((n) => n.midi))
    expect(topLine(notes)).toEqual(notes)
  })
  test('trocar de faixa reabre só aquele arquivo', async () => {
    const file = writeMidi([track(songById('ode'), 'Vocal'), { name: 'Bass', program: 33, notes: songById('largo').notes.map((n) => ({ ...n, midi: n.midi - 36 })) }])
    const sources = [source('x.zip', zip([{ name: 'a/b.mid', data: file }]))]
    const { found } = await run(sources)
    expect(found[0]).toMatchObject({ voice: 'Vocal', voices: 2 })
    const choices = await choicesOf(sources, found[0]!, inst)
    expect(choices.map((c) => c.name)).toEqual(['Vocal', 'Bass'])
    expect(choices[1]!.song.id).toBe(found[0]!.song.id)
    expect(choices[1]!.song.notes).toHaveLength(songById('largo').notes.length)
  })
})
