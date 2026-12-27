// @vitest-environment jsdom
import { Blob as NodeBlob } from 'node:buffer'
import { deflateRawSync } from 'node:zlib'
import { describe, expect, test } from 'vitest'
import type { Heard } from '../src/audio/listener.ts'
import { fitOf } from '../src/coach/reach.ts'
import { songById } from '../src/content/songs.ts'
import { readAnyText, readFile } from '../src/import/file.ts'
import { fromTaps } from '../src/import/rhythm.ts'
import { ImportError, rankParts, toSong, type Tune } from '../src/import/tune.ts'
import { draftOf, itemsOf, songOf } from '../src/library/draft.ts'
import { Transcriber } from '../src/library/transcriber.ts'
import { buildHarp } from '../src/music/harmonica.ts'
import { buildInstrument } from '../src/music/instrument.ts'

// O Blob do jsdom não tem stream(), que todo navegador tem.
globalThis.Blob = NodeBlob as unknown as typeof Blob

const gear = { harp: 'C', flute: 'german', keys: 32 } as const
const make = (tune: Tune) => toSong(tune, rankParts(tune.parts)[0]!, { id: 'x', origin: 'teste' })
const midis = (tune: Tune) => make(tune).notes.map((n) => n.midi)

/** MIDI de uma trilha: 480 pulsos por semínima. */
function midi(notes: [midi: number, beats: number][]): Uint8Array {
  const events: number[] = [0, 0xff, 0x51, 3, 0x07, 0xa1, 0x20]
  const vlq = (n: number) => (n < 128 ? [n] : [0x80 | (n >> 7), n & 127])
  for (const [m, b] of notes) events.push(0, 0x90, m, 80, ...vlq(b * 480), 0x80, m, 0)
  events.push(0, 0xff, 0x2f, 0)
  const u32 = (n: number) => [n >>> 24, (n >> 16) & 255, (n >> 8) & 255, n & 255]
  return new Uint8Array([...'MThd'].map((c) => c.charCodeAt(0)).concat(u32(6), [0, 0, 0, 1, 1, 0xe0], [...'MTrk'].map((c) => c.charCodeAt(0)), u32(events.length), events))
}

const step = (s: string, octave: number, duration: number, extra = '') =>
  `<note><pitch><step>${s}</step><octave>${octave}</octave></pitch><duration>${duration}</duration>${extra}</note>`
const XML = `<?xml version="1.0"?><!DOCTYPE score-partwise SYSTEM "x.dtd"><score-partwise><work><work-title>Teste</work-title></work>
<part-list><score-part id="P1"><part-name>Voz</part-name></score-part></part-list><part id="P1">
<measure number="1"><attributes><divisions>2</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>${step('C', 5, 2)}${step('D', 5, 2)}${step('E', 5, 4)}</measure>
<measure number="2">${step('G', 5, 4)}<note><rest/><duration>2</duration></note>${step('C', 5, 2)}</measure></part></score-partwise>`

/** ZIP com um arquivo comprimido e outro sem compressão. */
function zip(files: [string, string, boolean][]): Uint8Array {
  const chunks: Buffer[] = []
  const central: Buffer[] = []
  let at = 0
  for (const [name, text, packed] of files) {
    const raw = Buffer.from(text)
    const body = packed ? deflateRawSync(raw) : raw
    const local = Buffer.alloc(30)
    local.writeUInt32LE(0x04034b50, 0)
    local.writeUInt16LE(packed ? 8 : 0, 8)
    local.writeUInt32LE(body.length, 18)
    local.writeUInt32LE(raw.length, 22)
    local.writeUInt16LE(name.length, 26)
    const dir = Buffer.alloc(46)
    dir.writeUInt32LE(0x02014b50, 0)
    dir.writeUInt16LE(packed ? 8 : 0, 10)
    dir.writeUInt32LE(body.length, 20)
    dir.writeUInt32LE(raw.length, 24)
    dir.writeUInt16LE(name.length, 28)
    dir.writeUInt32LE(at, 42)
    chunks.push(local, Buffer.from(name), body)
    central.push(dir, Buffer.from(name))
    at += 30 + name.length + body.length
  }
  const size = central.reduce((n, b) => n + b.length, 0)
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0)
  end.writeUInt16LE(files.length, 8)
  end.writeUInt16LE(files.length, 10)
  end.writeUInt32LE(size, 12)
  end.writeUInt32LE(at, 16)
  return new Uint8Array(Buffer.concat([...chunks, ...central, end]))
}
const file = (data: Uint8Array | string, name: string) => new File([data as BlobPart], name)

describe('arquivos', () => {
  test('MIDI: notas, tempo e nome do arquivo', async () => {
    const out = await readFile(file(midi([[72, 1], [74, 1], [76, 2], [79, 1]]), 'minha.mid'))
    expect(out.kind).toBe('tune')
    if (out.kind !== 'tune') return
    expect(out.tune).toMatchObject({ bpm: 120, title: 'minha' })
    expect(make(out.tune).notes.map((n) => [n.midi, n.start, n.beats])).toEqual([[72, 0, 1], [74, 1, 1], [76, 2, 2], [79, 4, 1]])
  })
  test('MusicXML e MXL dão a mesma melodia', async () => {
    const container = '<container><rootfiles><rootfile full-path="partitura.xml"/></rootfiles></container>'
    for (const f of [file(XML, 'a.musicxml'), file(zip([['META-INF/container.xml', container, false], ['partitura.xml', XML, true]]), 'a.mxl')]) {
      const out = await readFile(f)
      if (out.kind !== 'tune') throw new Error('esperava partitura')
      expect(out.tune.title).toBe('Teste')
      expect(make(out.tune).notes.map((n) => [n.midi, n.start, n.beats])).toEqual([[72, 0, 1], [74, 1, 1], [76, 2, 2], [79, 4, 2], [72, 7, 1]])
    }
  })
  test('ABC colado ou em arquivo', async () => {
    const abc = 'X:1\nT:Escala\nM:4/4\nL:1/4\nK:G\ncdef|g4|]\n'
    const out = readAnyText(abc)
    if (out.kind !== 'tune') throw new Error('esperava ABC')
    expect(midis(out.tune)).toEqual([72, 74, 76, 78, 79])
    expect((await readFile(file(abc, 'a.abc'))).kind).toBe('tune')
  })
  test('formato desconhecido, vazio ou truncado vira mensagem, não tela quebrada', async () => {
    await expect(readFile(file('<html></html>', 'a.html'))).rejects.toBeInstanceOf(ImportError)
    await expect(readFile(file('só a letra da música', 'a.txt'))).rejects.toBeInstanceOf(ImportError)
    await expect(readFile(file(midi([[72, 1], [74, 1]]).slice(0, 30), 'a.mid'))).rejects.toThrow()
    await expect(readFile(file(zip([['nada.txt', 'x', false]]), 'a.mxl'))).rejects.toThrow()
  })
})

describe('texto colado', () => {
  const read = (t: string) => {
    const out = readAnyText(t)
    if (out.kind !== 'text') throw new Error('esperava texto')
    return out.pasted
  }
  test('tablatura no meio da letra, em vários jeitos de escrever', () => {
    const p = read("4 -4 5\nCai cai balão\n(6) 5- 4B 3''")
    expect(p.tabs).toEqual(['4', '-4', '5', '6', '-5', '4'])
    expect(p.ignored).toEqual(["3''"])
    expect(read("-3'' -2 6").tabs).toEqual(["-3''", '-2', '6'])
  })
  test('nomes de notas em português e em cifra', () => {
    expect(read('Dó Ré Mi Fá Sol').midis).toEqual([72, 74, 76, 77, 79])
    expect(read('C D E F# G').midis).toEqual([72, 74, 76, 78, 79])
    expect(read('Sol Lá Si Dó').midis).toEqual([67, 69, 71, 72])
  })
  test('a posição escolhida na tablatura não é trocada por outra igual', () => {
    const p = read('-2 3 -2')
    const song = songOf({ id: 'x', title: '', author: '', origin: '', bpm: 90, beatsPerBar: 4, items: p.midis.map((midi, i) => ({ midi, beats: 1, tab: p.tabs![i]! })) })
    expect(fitOf(song, buildInstrument('gaita', gear)).arrangement.notes.map((n) => n.label)).toEqual(['−2', '3', '−2'])
    expect(fitOf(song, buildInstrument('flauta', gear)).arrangement.missing).toBe(0)
  })
  test('batidas viram figuras mesmo com a mão imprecisa', () => {
    const ideal = [0, 0.5, 1, 2, 3, 3.5, 4, 6]
    const taps = ideal.map((b, i) => b * 0.55 + [0, 0.02, -0.02, 0.03, -0.01, 0.02, 0, -0.03][i]!)
    const { notes, bpm } = fromTaps(ideal.map(() => 72), taps)
    expect(notes.map((n) => n.start)).toEqual(ideal)
    expect(Math.abs(bpm - 109)).toBeLessThan(8)
  })
})

test('editar e salvar sem mexer não muda a música', () => {
  for (const id of ['saints', 'ode', 'largo', 'greensleeves', 'teresinha']) {
    const song = songById(id)
    const again = songOf(draftOf(song))
    expect(again.notes.length, id).toBe(song.notes.length)
    again.notes.forEach((n, i) => {
      expect(n.midi).toBe(song.notes[i]!.midi)
      expect(n.start).toBeCloseTo(song.notes[i]!.start, 4)
    })
    expect(again.beats).toBe(song.beats)
  }
})

describe('transcrição', () => {
  const harp = buildHarp('D')
  const inst = buildInstrument('gaita', { ...gear, harp: 'D' })
  const heard = (hole: number, dir: 'blow' | 'draw'): Heard => {
    const { midi: m } = harp.notes.find((n) => n.hole === hole && n.dir === dir)!
    return { kind: 'note', midi: m, cents: 0, notes: harp.notes.filter((n) => n.midi === m) }
  }
  test('anota o que foi tocado na gaita em Ré como tablatura, com ritmo e pausa', () => {
    const t = new Transcriber(inst)
    // 4 (1) −4 (1) 5 (1), pausa (1), 5 repetido (2), em 100 bpm.
    const plan: [Heard | null, number][] = [[heard(4, 'blow'), 1], [heard(4, 'draw'), 1], [heard(5, 'blow'), 1], [null, 1], [heard(5, 'blow'), 1], [heard(5, 'blow'), 2]]
    let now = 5
    for (const [h, beats] of plan) {
      const end = now + beats * 0.6
      for (let first = true; now < end; now += 1 / 60, first = false) t.push(h ?? { kind: 'silence' }, Boolean(h) && first, now)
    }
    const { items, bpm } = t.finish(now)
    expect(items.map((i) => [i.tab ?? null, i.beats])).toEqual([['4', 1], ['-4', 1], ['5', 1], [null, 1], ['5', 1], ['5', 2]])
    expect(items[0]!.midi).toBe(72)
    expect(Math.abs(bpm - 100)).toBeLessThan(8)
  })
  test('passagens curtas não viram nota', () => {
    const t = new Transcriber(inst)
    for (let i = 0; i < 60; i++) t.push(i >= 28 && i < 31 ? heard(5, 'draw') : i < 28 ? heard(4, 'blow') : heard(5, 'blow'), false, i / 60)
    expect(t.finish(1).items.map((i) => i.tab)).toEqual(['4', '5'])
  })
})

test('pausas entram na lista de edição', () => {
  expect(itemsOf([{ midi: 72, start: 1, beats: 1 }, { midi: 74, start: 3, beats: 1 }])).toEqual([{ midi: null, beats: 1 }, { midi: 72, beats: 1 }, { midi: null, beats: 1 }, { midi: 74, beats: 1 }])
})
