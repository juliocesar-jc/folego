import { describe, expect, it } from 'vitest'
import { DOUBT } from '../src/audio/melody.ts'
import { writeDown } from '../src/audio/written.ts'
import { SONGS } from '../src/content/songs.ts'
import { notesOf, songOf, type Item } from '../src/library/draft.ts'
import { clip, keepRecording, recordingOf } from '../src/library/recording.ts'
import { confirmNote, doubtful, merge, nextDoubt, retune, split } from '../src/library/review.ts'
import { draftFrom } from '../src/library/sung.ts'
import { CONDITIONS, perform } from './bench/cantar.ts'
import { sing } from './voz.ts'

const note = (midi: number, more: Partial<Item> = {}): Item => ({ midi, beats: 1, sure: 0.95, other: midi + 1, why: 'weak', heard: [0, 1], ...more })
const rest: Item = { midi: null, beats: 0.5 }

describe('conferir a melodia', () => {
  const items = [note(60), note(62, { sure: 0.3, why: 'pitch', heard: [1, 2] }), rest, note(64, { sure: 0.5, beats: 2, heard: [2.5, 4] })]

  it('pula de dúvida em dúvida, dando a volta', () => {
    expect(nextDoubt(items, -1)).toBe(1)
    expect(nextDoubt(items, 1)).toBe(3)
    expect(nextDoubt(items, 3)).toBe(1)
    expect(nextDoubt([note(60)], 0)).toBe(-1)
  })

  it('troca pela segunda altura e um toque a mais desfaz', () => {
    const once = retune(items, 1, 63)
    expect(once[1]).toMatchObject({ midi: 63, other: 62 })
    expect(doubtful(once[1]!)).toBe(false)
    expect(retune(once, 1, once[1]!.other!)[1]).toMatchObject({ midi: 62, other: 63 })
    expect(retune([{ midi: 60, beats: 1, tab: '4' }], 0, 72)[0]).toEqual({ midi: 72, beats: 1 })
    expect(retune(items, 1, 200)).toBe(items)
    expect(confirmNote(items, 1)[1]).toMatchObject({ midi: 62, heard: [1, 2] })
    expect(doubtful(confirmNote(items, 1)[1]!)).toBe(false)
  })

  it('junta levando a pausa do meio e fica com a altura da mais longa', () => {
    const joined = merge(items, 1)
    expect(joined).toHaveLength(2)
    expect(joined[1]).toEqual({ midi: 64, beats: 3.5, other: 65, heard: [1, 4] })
    expect(merge(items, 3)).toBe(items)
  })

  it('divide em quartos de tempo, com o pedaço de gravação de cada uma', () => {
    const cut = split([note(60, { beats: 0.75, heard: [0, 3] })], 0)
    expect(cut.map((i) => i.beats)).toEqual([0.5, 0.25])
    expect(cut.map((i) => i.heard)).toEqual([[0, 2], [2, 3]])
    const short = [note(60, { beats: 0.25 })]
    expect(split(short, 0)).toBe(short)
  })

  it('corta o trecho gravado, sobe o volume e não guarda mais de uma gravação', () => {
    const samples = new Float32Array(2000).fill(0.05)
    keepRecording('a', { samples, rate: 1000 })
    const part = clip(recordingOf('a')!, [0.5, 1])
    expect(part).toHaveLength(600)
    expect(part[0]).toBe(0)
    expect(part.at(-1)).toBe(0)
    expect(part[300]).toBeCloseTo(0.4)
    expect(samples[600]).toBeCloseTo(0.05)
    keepRecording('b', { samples, rate: 1000 })
    expect(recordingOf('a')).toBeNull()
  })

  it('leva a confiança e o trecho até o editor, e nada disso entra na música salva', { timeout: 30_000 }, () => {
    const ode = SONGS.find((s) => s.id === 'ode')!
    const { who, low } = CONDITIONS['desafinada e escorregando']!
    const { sung } = perform(ode, low, 0.02, 3)
    const got = writeDown({ samples: sing(sung.slice(0, 15), who, 24000, 2) as Float32Array<ArrayBuffer>, rate: 24000 })
    for (const n of got.notes) {
      expect(n.sure).toBeGreaterThan(0)
      expect(n.sure).toBeLessThan(1)
      expect(Math.abs(n.other - n.midi)).toBe(1)
    }
    const draft = draftFrom(got, 'Cantada por você', { title: 'Ode', author: '' })
    const pitched = draft.items.filter((i) => i.midi !== null)
    expect(pitched.map((i) => i.heard)).toEqual(got.notes.map((n) => [n.from, n.to]))
    expect(pitched.filter(doubtful)).toHaveLength(got.notes.filter((n) => n.sure < DOUBT).length)
    expect(Object.keys(songOf(draft).notes[0]!).toSorted()).toEqual(['beats', 'midi', 'start'])
    expect(notesOf(draft.items).notes).toHaveLength(got.notes.length)
  })
})
