import { describe, expect, it, vi } from 'vitest'
import { writeDown } from '../src/audio/written.ts'
import { SONGS } from '../src/content/songs.ts'
import { isAudio } from '../src/import/audio.ts'
import { guessRhythm } from '../src/import/rhythm.ts'
import { readText } from '../src/import/text.ts'
import { songOf } from '../src/library/draft.ts'
import { draftFrom, reliable } from '../src/library/sung.ts'
import { CONDITIONS, grade, perform } from './bench/cantar.ts'
import { random } from './synth.ts'
import { sing, type Sing } from './voz.ts'

const RATE = 24000
const ode = SONGS.find((s) => s.id === 'ode')!
const heard = (name: string, click = false) => {
  const { who, low } = CONDITIONS[name]!
  const { sung, beats, beat } = perform(ode, low, 0.02, 3, click)
  const cut = { sung: sung.slice(0, 15), beats: beats.slice(0, 15), beat }
  const samples = sing(cut.sung, who, RATE, 2) as Float32Array<ArrayBuffer>
  return { ...cut, got: writeDown({ samples, rate: RATE, ...(click ? { click: { beat, zero: 0.45, beatsPerBar: 4 } } : {}) }) }
}

// Analisar segundos de voz pesa: num servidor compartilhado, passa dos 5 s de costume.
vi.setConfig({ testTimeout: 30_000 })

describe('cantar', () => {
  for (const name of ['voz limpa, "da"', 'boca fechada, "mm"', 'assobio', 'violão ou piano']) {
    it(`escreve a Ode à Alegria: ${name}`, () => {
      const { sung, beats, got } = heard(name)
      expect(reliable(got)).toBe(true)
      // Uma nota repetida pode se perder: a medida completa, por condição, está em tests/bench/cantar.ts.
      const score = grade(sung, beats, got.notes, got.beats.spots)
      expect(score.pitch).toBe(1)
      expect(score.notes).toBeGreaterThan(0.93)
    })
  }

  it('acha o ritmo, com e sem metrônomo, e entrega uma música pronta', () => {
    for (const click of [false, true]) {
      const { got, beats } = heard('assobio', click)
      const spots = got.beats.spots
      expect(spots.slice(0, 14).map((s, i) => spots[i + 1]!.start - s.start)).toEqual(beats.slice(0, 14).map((b, i) => beats[i + 1]!.start - b.start))
      expect(Math.abs(got.beats.bpm - ode.bpm)).toBeLessThan(5)
      const song = songOf(draftFrom(got, 'Cantada por você', { title: 'Ode', author: '' }))
      expect(song).toMatchObject({ title: 'Ode', own: true, beatsPerBar: 4 })
      expect(song.notes).toHaveLength(15)
    }
  })

  it('não entrega notas de ruído, silêncio ou faixa com banda', () => {
    const rand = random(4)
    const hiss = (gain: number) => Float32Array.from({ length: RATE * 6 }, () => (rand() * 2 - 1) * gain)
    for (const samples of [hiss(0.2), hiss(0.0004)]) expect(reliable(writeDown({ samples, rate: RATE }))).toBe(false)
    const { sung } = perform(ode, 60, 0.02, 1)
    const part = (shift: number, name: string) => sing(sung.slice(0, 15).map((n): Sing => ({ ...n, midi: n.midi + shift })), CONDITIONS[name]!.who, RATE, 9 + shift)
    const parts = [part(0, 'voz, "la"'), part(-5, 'violão ou piano'), part(-9, 'violão ou piano'), part(-24, 'violão ou piano')]
    const band = writeDown({ samples: parts[0]!.map((_, i) => parts.reduce((n, p) => n + (p[i] ?? 0), 0) / 4) as Float32Array<ArrayBuffer>, rate: RATE })
    expect(reliable(band)).toBe(false)
    expect(band.doubt).toBe('mixed')
  })
})

describe('arquivo de áudio', () => {
  const bytes = (text: string) => Uint8Array.from(text, (c) => c.charCodeAt(0))
  it('reconhece pelo conteúdo e não confunde com partitura', () => {
    for (const head of ['RIFF....WAVE', 'ID3.........', 'OggS........', '....ftypM4A ', 'fLaC........', '\xff\xfb..........']) expect(isAudio(bytes(head))).toBe(true)
    for (const head of ['MThd........', 'PK..........', 'X:1\nT:Valsa\n', '<?xml versio', 'RIFF....RMID']) expect(isAudio(bytes(head))).toBe(false)
  })
})

describe('ritmo provisório', () => {
  it('fecha cada linha no compasso e repete o desenho das linhas iguais', () => {
    const { midis, gaps } = readText('4 4 6 6 -6 -6 6\nletra da música aqui\n-5 -5 5 5 -4 -4 4')
    const notes = guessRhythm(midis, gaps)
    expect(notes.map((n) => n.beats)).toEqual([1, 1, 1, 1, 1, 1, 2, 1, 1, 1, 1, 1, 1, 2])
    expect(notes[7]!.start).toBe(8)
  })
  it('respira onde há espaço maior, menos quando o texto todo é espaçado', () => {
    const spaced = readText('4 4 5  -4 4')
    expect(spaced.gaps).toEqual(['none', 'none', 'space', 'none', 'line'])
    expect(guessRhythm(spaced.midis, spaced.gaps).map((n) => n.beats)).toEqual([1, 1, 2, 1, 3])
    const wide = readText('4  4  5  -4')
    expect(guessRhythm(wide.midis, wide.gaps).map((n) => n.beats)).toEqual([1, 1, 1, 1])
  })
  it('divide uma linha enorme em frases', () => {
    const notes = guessRhythm(Array.from({ length: 24 }, () => 72))
    expect(notes).toHaveLength(24)
    expect(notes.at(-1)!.start + notes.at(-1)!.beats).toBe(24)
  })
})
