import { describe, expect, test } from 'vitest'
import { chordKey } from '../src/audio/chord.ts'
import type { Heard } from '../src/audio/listener.ts'
import { ask, correct } from '../src/coach/feedback.ts'
import { drillsOf } from '../src/content/lessons.ts'
import { chordOf } from '../src/music/chords.ts'
import type { Instrument } from '../src/music/instrument.ts'
import { playsOf } from '../src/music/plays.ts'
import { follow, startFollow } from '../src/practice/follow.ts'
import { INSTRUMENTS, measure } from './bench/acordes.ts'

const [escaleta, ...harps] = INSTRUMENTS as [Instrument, ...Instrument[]]
const heard = (midis: number[], more: Partial<Extract<Heard, { kind: 'chord' }>> = {}): Heard => ({ kind: 'chord', midis, missing: [], extra: null, ...more })

describe('ouvir acordes', () => {
  // As sete gaitas, uma a uma, ficam no banco de medidas. Aqui, a mais grave, a do meio e a mais aguda.
  test.each([escaleta, harps[0]!, harps[3]!, harps.at(-1)!].map((i) => [i.id === 'gaita' ? `gaita ${i.harp.key}` : i.id, i] as const))('%s', (_, inst) => {
    for (const room of ['sala calma', 'microfone sem graves']) {
      const { rates, misses } = measure(inst, room, 1)
      expect(rates.certo, misses.join('\n')).toBe(1)
      expect(rates.falta, misses.join('\n')).toBe(1)
    }
  }, 90_000)
})

describe('acordes no treino', () => {
  const plays = (inst: Instrument) => playsOf(inst, drillsOf(inst.id).find((d) => d.notes.includes('+'))!.notes)

  test('o exercício só avança com o acorde completo', () => {
    const [first] = plays(harps[0]!)
    const midis = first!.chord!.map((p) => p.midi)
    const cue = (h: Heard) => ({ now: 1000, heard: h, steady: h, attack: true })
    const start = startFollow([{ midi: chordKey(midis) }, { midi: 1 }])
    expect(follow(start, cue(heard(midis))).index).toBe(1)
    const short = follow(start, cue(heard(midis, { missing: [midis[0]!] })))
    expect([short.index, short.wrong[0]!.length]).toEqual([0, 1])
    expect(follow(start, cue(heard(midis, { extra: midis[0]! - 5 }))).index).toBe(0)
  })
  test('diz qual nota faltou ou sobrou', () => {
    const harp = harps[0]!
    const [first] = plays(harp)
    const midis = first!.chord!.map((p) => p.midi)
    expect(ask(harp, first!)).toMatch(/ao mesmo tempo/)
    expect(correct(harp, heard(midis, { missing: [midis[0]!] }), first!)).toMatch(/^Faltou o \d/)
    expect(correct(harp, heard(midis, { extra: midis[0]! - 5 }), first!)).toMatch(/furo a mais/)
    expect(correct(escaleta, heard([60, 64, 67], { missing: [64] }), playsOf(escaleta, 'C4+E4+G4')[0]!)).toMatch(/^Faltou .*Mi/)
  })
  test('nomes', () => {
    expect(chordOf([60, 64, 67])).toEqual({ name: 'Dó maior', letter: 'C' })
    expect(chordOf([64, 67, 72])!.letter).toBe('C')
    expect(chordOf([57, 60, 64])!.letter).toBe('Am')
    expect(chordOf([60, 61, 62])).toBeNull()
  })
})
