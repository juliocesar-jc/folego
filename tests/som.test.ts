import { describe, expect, it } from 'vitest'
import TABLE from '../src/assets/som.json'
import { arrangeBand, backingOf, chordNotes, voicing } from '../src/audio/band.ts'
import { delayOf, nearest, type Piece } from '../src/audio/bank.ts'
import { SONGS } from '../src/content/songs.ts'
import { arrange } from '../src/music/arrange.ts'
import { companions, joined, roundOf, secondVoice } from '../src/music/duet.ts'
import { buildHarp } from '../src/music/harmonica.ts'
import type { Instrument } from '../src/music/instrument.ts'
import { sliceBars } from '../src/music/song.ts'
import { fitLines } from '../src/recital/poster.ts'

describe('bancos de som', () => {
  it('cobrem a extensão de cada instrumento sem esticar demais uma gravação', () => {
    const spans = { gaita: [55, 101], flauta: [72, 98], escaleta: [53, 89], violao: [45, 76] } as const
    for (const [id, [low, high]] of Object.entries(spans)) {
      for (let m = low; m <= high; m++) {
        const p = nearest((TABLE as Record<string, Piece[]>)[id]!, m)
        expect(Math.abs(p.midi! - m), `${id} ${m}`).toBeLessThan(6.5)
      }
    }
  })
  it('têm a volta dentro do som e nenhum som por cima do outro', () => {
    for (const pieces of Object.values(TABLE as Record<string, Piece[]>)) {
      pieces.forEach((p, i) => {
        if (p.loop) expect(p.loop[0]! > 0.2 && p.loop[1]! <= p.long && p.loop[1]! - p.loop[0]! > 0.3).toBe(true)
        const next = pieces[i + 1]
        if (next) expect(next.at).toBeGreaterThan(p.at + p.long)
      })
    }
  })
  it('descobrem o atraso que o navegador põe no arquivo', () => {
    const x = new Float32Array(44100)
    x[2205 + 1105] = 0.8
    expect(delayOf(x, 44100)).toBeCloseTo(1105 / 44100, 5)
  })
})

describe('banda', () => {
  it('toca em toda música com harmonia, dentro do tempo e do violão', () => {
    for (const s of SONGS.filter((o) => o.chords.length)) {
      const notes = arrangeBand(s)
      expect(notes.length, s.id).toBeGreaterThan(0)
      notes.forEach((n, i) => {
        expect(n.at >= 0 && n.at < s.beats, s.id).toBe(true)
        if (i) expect(n.at).toBeGreaterThanOrEqual(notes[i - 1]!.at)
        if (n.who === 'baixo') expect(n.midis[0]! >= 33 && n.midis[0]! <= 45).toBe(true)
        if (n.who === 'violao') for (const m of n.midis) expect(m >= 48 && m <= 82).toBe(true)
      })
      // O baixo dá a fundamental no começo de cada acorde.
      const first = notes.find((n) => n.who === 'baixo')!
      const chord = s.chords.find((c) => first.at >= c.start - 0.01 && first.at < c.start + c.beats)!
      expect((first.midis[0]! - chordNotes(chord.name).bass) % 12, s.id).toBeCloseTo(0)
    }
  })
  it('troca de acorde andando pouco', () => {
    let last: number[] = []
    for (const name of ['C', 'F', 'G7', 'Am', 'Dm', 'G7', 'C']) {
      const now = voicing(name, 0, last)
      if (last.length) expect(Math.abs(now[0]! - last[0]!)).toBeLessThanOrEqual(7)
      last = now
    }
  })
})

describe('dueto', () => {
  it('a segunda voz fica abaixo da melodia e combina com o acorde nos tempos fortes', () => {
    let fit = 0
    let strong = 0
    for (const s of SONGS.filter((o) => o.chords.length && roundOf(o.id) === null)) {
      const second = secondVoice(s)
      expect(second.length, s.id).toBe(s.notes.length)
      second.forEach((n, i) => {
        const m = s.notes[i]!
        expect(m.midi - n.midi, s.id).toBeGreaterThanOrEqual(3)
        expect(m.midi - n.midi).toBeLessThanOrEqual(16)
        const chord = s.chords.find((c) => n.start >= c.start - 0.01 && n.start < c.start + c.beats - 0.01)
        if (!chord || n.start % 1 > 0.01 || n.beats < 0.75) return
        strong++
        if (chordNotes(chord.name).tones.some((t) => (t - n.midi) % 12 === 0)) fit++
      })
    }
    expect(fit / strong).toBeGreaterThan(0.9)
  })
  it('respeita as notas que o instrumento tem', () => {
    const white = (m: number) => ![1, 3, 6, 8, 10].includes(m % 12)
    for (const s of SONGS) for (const n of secondVoice(s, white)) if (roundOf(s.id) === null) expect(white(n.midi)).toBe(true)
  })
  it('o cânone entra depois e termina com a música', () => {
    const row = SONGS.find((s) => s.id === 'row')!
    const second = secondVoice(row)
    expect(second[0]!.start).toBe(row.notes[0]!.start + roundOf('row')!)
    expect(second.every((n) => n.start < row.beats)).toBe(true)
  })
  it('o trio soma as notas longas do terceiro instrumento', () => {
    const s = SONGS.find((o) => o.id === 'ode')!
    const voices = companions('gaita', 'melody', { melody: s.notes, second: secondVoice(s), chords: s.chords, chordShift: 0, beats: s.beats }, { second: true, third: true })
    expect(voices.map((v) => v.of)).toEqual(['escaleta', 'flauta'])
    expect(voices[1]!.notes.every((n) => n.midi >= 72 && n.midi <= 96)).toBe(true)
    expect(backingOf({ ...s, voices }, false).every((n) => n.who === 'voz')).toBe(true)
  })
})

describe('tocar a segunda voz', () => {
  const harp = { id: 'gaita', harp: buildHarp('C') } as const
  const all: Instrument[] = [harp, { id: 'flauta', system: 'german' }, { id: 'escaleta', keys: 32 }]
  it('existe em todo instrumento, sem bend, e com quase todas as notas', () => {
    for (const inst of all) {
      const held = SONGS.filter((s) => s.chords.length).map((s) => {
        const mine = arrange(s, inst)
        const j = joined(s, inst, mine, { part: 'second', trio: true })
        for (const n of j.notes) expect(n.spot?.bend ?? 0, `${inst.id} ${s.id}`).toBe(0)
        expect(j.voices!.length).toBe(2)
        // A melodia do app e a voz da pessoa estão no mesmo tom.
        const [melody] = j.voices!
        expect(((melody!.notes[0]!.midi - s.notes[0]!.midi - j.chordShift) % 12 + 12) % 12, `${inst.id} ${s.id}`).toBe(0)
        return j.notes.length / secondVoice(s).length
      })
      expect(held.reduce((a, n) => a + n, 0) / held.length, inst.id).toBeGreaterThan(0.95)
      expect(Math.min(...held), inst.id).toBeGreaterThan(0.6)
    }
  })
  it('o recorte de compassos leva as vozes junto', () => {
    const s = SONGS.find((o) => o.id === 'ode')!
    const j = sliceBars(joined(s, harp, arrange(s, harp), { part: 'melody', trio: false }), 4, 8)
    expect(j.voices![0]!.notes.every((n) => n.start >= 0 && n.start < j.beats)).toBe(true)
  })
})

describe('cartaz', () => {
  it('diminui a letra até o título caber', () => {
    const measure = (t: string, size: number) => t.length * size * 0.6
    const { size, lines } = fitLines(measure, 'Variações sobre um tema muito comprido de compositor esquecido', 912, 104)
    expect(lines.length).toBeLessThanOrEqual(2)
    expect(lines.every((l) => measure(l, size) <= 912)).toBe(true)
    expect(fitLines(measure, 'Ode', 912, 104)).toEqual({ size: 104, lines: ['Ode'] })
  })
})
