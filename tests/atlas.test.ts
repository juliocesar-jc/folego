import { describe, expect, it } from 'vitest'
import { arpeggio, fitScale, harpChordLine, harpChords, harpsFor, howTo, keyboardChord, notesOf, PITCHES, scaleLine } from '../src/atlas/notes.ts'
import { CHORDS, lineOf, positionOf, QUALITIES, scaleById, SCALES, spell, spellSteps, tonicOf } from '../src/atlas/theory.ts'
import { chordOf } from '../src/music/chords.ts'
import { bentNotes, buildHarp, HARP_KEYS, type HarpKey } from '../src/music/harmonica.ts'
import { playOf, range, type Instrument } from '../src/music/instrument.ts'
import { fingering } from '../src/music/recorder.ts'

const flute = (system: 'german' | 'baroque'): Instrument => ({ id: 'flauta', system })
const keys = (n: 32 | 37): Instrument => ({ id: 'escaleta', keys: n })
const harp = (key: HarpKey) => ({ id: 'gaita', harp: buildHarp(key) }) as const
const EVERY: Instrument[] = [...HARP_KEYS.map(harp), flute('german'), flute('baroque'), keys(32), keys(37)]
const names = (root: number, id: string) => spellSteps(root, scaleById(id)).map((s) => s.name).join(' ')

describe('nomes das notas', () => {
  it('cada grau tem a sua letra', () => {
    expect(names(67, 'maior')).toBe('Sol Lá Si Dó Ré Mi Fá♯')
    expect(names(65, 'maior')).toBe('Fá Sol Lá Si♭ Dó Ré Mi')
    expect(names(66, 'maior')).toBe('Fá♯ Sol♯ Lá♯ Si Dó♯ Ré♯ Mi♯')
    expect(names(69, 'harmonica')).toBe('Lá Si Dó Ré Mi Fá Sol♯')
    expect(names(69, 'blues')).toBe('Lá Dó Ré Mi♭ Mi Sol')
    expect(names(62, 'dorico')).toBe('Ré Mi Fá Sol Lá Si Dó')
  })
  it('sem dobrado sustenido, e o som é sempre o da escala', () => {
    for (const s of SCALES) for (const pc of PITCHES) {
      const got = spellSteps(60 + pc, s)
      expect(got.map((n) => n.midi - 60 - pc)).toEqual(s.steps.map(([, up]) => up))
      for (const n of got) {
        expect(Math.abs(n.sign)).toBeLessThanOrEqual(1)
        expect(n.place % 7).toBe(n.letter)
        // A altura escrita e a que soa são a mesma.
        expect(Math.floor(n.place / 7) * 12 + [0, 2, 4, 5, 7, 9, 11][n.letter]! + n.sign).toBe(n.midi)
      }
      if (s.steps.length === 7 && s.id !== 'harmonica' && s.id !== 'melodica') expect(new Set(got.map((n) => n.letter)).size, `${pc} ${s.id}`).toBe(7)
    }
    expect(tonicOf(3, 0).name).toBe('Mi♭')
    expect(tonicOf(1, 3).name).toBe('Dó♯')
  })
  it('acha a linha da pauta', () => {
    expect(lineOf(spell(64, false), false)).toBe(0)
    expect(lineOf(spell(77, false), false)).toBe(8)
    // O Sol da flauta soa em Sol 5 e se escreve na segunda linha.
    expect(lineOf(spell(79, true), true)).toBe(2)
  })
})

describe('todas as notas do instrumento', () => {
  it('em ordem, sem faltar nenhuma, e cada uma diz como se tira', () => {
    for (const inst of EVERY) {
      const all = notesOf(inst)
      const [low, high] = range(inst)
      expect(all[0]!.play.midi).toBe(low)
      // Na gaita, o overdraw do 10 passa meio tom da última nota natural.
      expect(all.at(-1)!.play.midi - high).toBe(inst.id === 'gaita' ? 1 : 0)
      for (let i = 1; i < all.length; i++) expect(all[i]!.play.midi).toBeGreaterThanOrEqual(all[i - 1]!.play.midi)
      for (const n of all) {
        expect(howTo(inst, n.play).length).toBeGreaterThan(5)
        expect(n.spelled.midi).toBe(n.play.midi)
      }
    }
    expect(notesOf(flute('german'))).toHaveLength(27)
    expect(notesOf(keys(37))).toHaveLength(37)
    expect(notesOf(harp('C'))).toHaveLength(20 + bentNotes(buildHarp('C')).length)
  })
})

describe('escalas', () => {
  it('toda escala sobe uma oitava e desce em qualquer tom da flauta e da escaleta', () => {
    for (const inst of EVERY.filter((i) => i.id !== 'gaita')) for (const s of SCALES) for (const pc of PITCHES) {
      const { notes, spelled } = scaleLine(inst, pc, s)
      expect(notes).toHaveLength(s.steps.length * 2 + 1)
      expect(notes.map((n) => n.midi)).toEqual(spelled.map((x) => x.midi))
      expect(notes[0]!.midi % 12).toBe(pc)
      expect(notes[s.steps.length]!.midi).toBe(notes[0]!.midi + 12)
      expect(notes.map((n) => n.label)).toEqual(spelled.map((x) => x.name))
      for (const n of notes) {
        if (inst.id === 'flauta') expect(fingering(inst.system, n.midi)).not.toBeNull()
        else expect(n.finger).toBeGreaterThan(0)
      }
    }
  })
  it('a gaita sabe a posição', () => {
    expect(positionOf(0, 0)).toBe(1)
    expect(positionOf(0, 7)).toBe(2)
    expect(positionOf(0, 2)).toBe(3)
    expect(positionOf(9, 4)).toBe(2)
    expect(positionOf(0, 5)).toBe(12)
  })
  it('a mais fácil vem primeiro', () => {
    const first = (pc: number, id: string) => { const f = harpsFor(pc, scaleById(id))[0]!; return [f.harp.key, f.position, f.needs] }
    expect(first(0, 'maior')).toEqual(['C', 1, 'nada'])
    expect(first(7, 'maior')).toEqual(['G', 1, 'nada'])
    expect(first(2, 'dorico')).toEqual(['C', 3, 'nada'])
    expect(fitScale('C', 0, scaleById('maior'))!.plays.map((p) => p.label).join(' ')).toBe('4 −4 5 −5 6 −6 −7 7')
    // O blues de sempre: segunda posição, começando no 2 aspirado.
    expect(fitScale('C', 7, scaleById('blues'))!.plays.map((p) => p.label).join(' ')).toBe("−2 −3' 4 −4' −4 −5 6")
  })
  it('toda escala, em qualquer tom, sai em alguma gaita, e toda nota existe nela', () => {
    for (const s of SCALES) for (const pc of PITCHES) {
      const fits = harpsFor(pc, s)
      expect(fits.length, `${pc} ${s.id}`).toBeGreaterThan(0)
      for (const f of fits) for (const p of f.plays) expect(playOf({ id: 'gaita', harp: f.harp }, p.midi)).not.toBeNull()
      expect(fits.map((f) => f.cost)).toEqual(fits.map((f) => f.cost).toSorted((a, b) => a - b))
    }
  })
})

describe('acordes', () => {
  it('a gaita em Dó tem os que tem', () => {
    const all = harpChords(buildHarp('C'))
    expect(all.map((c) => c.id).sort()).toEqual(['blow-C', 'draw-Bdim', 'draw-Dm', 'draw-G', 'draw-G7'])
    expect(all.find((c) => c.id === 'draw-G')!.places).toEqual([[1, 3], [2, 4]])
    expect(all.find((c) => c.id === 'draw-Dm')!.places).toEqual([[4, 6], [8, 10]])
    expect(all.find((c) => c.id === 'draw-G7')!.places).toEqual([[2, 5]])
    const line = harpChordLine(harp('C'), all.find((c) => c.id === 'draw-Dm')!, 0)
    expect(line.notes.map((n) => n.label)).toEqual(['−4', '−5', '−6', '−456'])
    expect(line.notes.at(-1)!.chord).toHaveLength(3)
  })
  it('as outras seis gaitas têm os mesmos, transpostos', () => {
    for (const key of HARP_KEYS) expect(harpChords(buildHarp(key)).map((c) => c.places)).toEqual(harpChords(buildHarp('C')).map((c) => c.places))
  })
  it('escaleta e flauta: doze tons, três tipos, com o nome certo', () => {
    for (const pc of PITCHES) for (const q of QUALITIES) {
      const { notes, spelled } = keyboardChord(keys(32), pc, q)
      const chord = notes.at(-1)!
      expect(chordOf(chord.chord!.map((v) => v.midi), spelled.some((s) => s.sign < 0))!.letter.replace(/^[A-G][♯♭]?/, '')).toBe(CHORDS[q].sign)
      expect(chord.chord!.map((v) => v.finger)).toEqual(q === 'setima' ? [1, 2, 3, 5] : [1, 3, 5])
      expect(chord.chord!.every((v) => v.midi >= 53 && v.midi <= 84)).toBe(true)
      const arp = arpeggio(flute('german'), pc, q).notes
      expect(arp.every((n) => fingering('german', n.midi))).toBe(true)
      expect(arp).toHaveLength(q === 'setima' ? 9 : 7)
    }
  })
})
