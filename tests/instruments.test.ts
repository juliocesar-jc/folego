import { describe, expect, it, test } from 'vitest'
import { measure } from './bench/sopro.ts'
import { Listener } from '../src/audio/listener.ts'
import { ask, correct } from '../src/coach/feedback.ts'
import { distance, fitOf, knownSkills } from '../src/coach/reach.ts'
import { songById } from '../src/content/songs.ts'
import { spotPlay, buildInstrument, matchNote, playOf, range } from '../src/music/instrument.ts'
import { midiToFreq } from '../src/music/notes.ts'
import { describeFingering, fingering, FLUTE_HIGH, FLUTE_LOW } from '../src/music/recorder.ts'
import { noise, play } from './play.ts'
import { reed, TIMBRES, type Timbre } from './synth.ts'

const gear = { harp: 'C', flute: 'german', keys: 37 } as const
const flute = buildInstrument('flauta', gear)
const keys = buildInstrument('escaleta', gear)
const harp = buildInstrument('gaita', gear)

describe('reconhecimento', () => {
  // A flauta tem quase só a fundamental, com bastante ar.
  const AIR: Record<string, Timbre> = { suave: { rolloff: 2.6, fundamental: 1, breath: 0.05 }, cheia: { rolloff: 1.8, fundamental: 1, breath: 0.03 } }
  for (const [inst, timbres] of [[flute, AIR], [keys, TIMBRES]] as const) {
    for (const [name, timbre] of Object.entries(timbres)) {
      it(`${inst.id}: todas as notas (${name})`, () => {
        const wrong: string[] = []
        const [low, high] = range(inst)
        for (let midi = low; midi <= high; midi++) {
          const cents = [-25, 0, 20][midi % 3]!
          const heard = play(new Listener(inst, noise), reed([{ midi, cents }], 0.45, 48000, timbre, midi), 48000)
          if (heard.length !== 1 || !('midi' in heard[0]!) || heard[0].midi !== midi) wrong.push(`${midi}: ${JSON.stringify(heard)}`)
        }
        expect(wrong).toEqual([])
      }, 60_000)
    }
  }
  it('fora da extensão não vira nota', () => {
    expect(matchNote(flute, midiToFreq(60))).toBeNull()
    expect(matchNote(keys, midiToFreq(100))).toBeNull()
  })
})

test('digitação: toda a extensão, nas duas flautas', () => {
  for (const system of ['german', 'baroque'] as const) for (let m = FLUTE_LOW; m <= FLUTE_HIGH; m++) {
    // O Dó sustenido mais agudo não existe na tabela de iniciantes.
    const f = fingering(system, m)
    if (f) expect(f.length).toBe(8)
  }
  // O Fá grave é o que separa as duas: na germânica basta seguir a escala.
  expect(fingering('german', 77)).toEqual([1, 1, 1, 1, 1, 0, 0, 0])
  expect(fingering('baroque', 77)).toEqual([1, 1, 1, 1, 1, 0, 1, 1])
  expect(describeFingering(fingering('german', 83)!)).toMatch(/polegar/i)
})

describe('correções', () => {
  const at = (inst: typeof flute | typeof keys | typeof harp, midi: number, cents = 0) => ({ ...matchNote(inst, midiToFreq(midi))!, cents })
  test('flauta: oitava errada fala do sopro ou do polegar', () => {
    expect(correct(flute, at(flute, 91), playOf(flute, 79)!)).toMatch(/Sopre mais leve/)
    expect(correct(flute, at(flute, 76), playOf(flute, 88)!)).toMatch(/fresta no polegar/)
    expect(correct(flute, at(flute, 81), playOf(flute, 79)!)).toMatch(/Ouvi Lá\. Algum furo está aberto/)
  })
  test('escaleta: diz para que lado ir', () => {
    expect(correct(keys, at(keys, 62), playOf(keys, 60)!)).toBe('Ouvi Ré. Dó fica para a esquerda.')
  })
  test('gaita: bend curto e bend demais', () => {
    if (harp.id !== 'gaita') return
    const want = spotPlay(harp.harp, { hole: 3, dir: 'draw', bend: 2 })
    expect(ask(harp, want)).toBe('Aspire no 3 e desça um tom.')
    expect(correct(harp, at(harp, 70), want)).toMatch(/Desceu pouco/)
    expect(correct(harp, at(harp, 68), want)).toMatch(/Desceu demais/)
    expect(correct(harp, at(harp, 69, 40), want)).toMatch(/um pouco alta/)
  })
})

describe('alcance', () => {
  test('a técnica que falta separa os grupos', () => {
    expect(fitOf(songById('mary'), harp).needs).toEqual([])
    expect(distance([], new Set())).toBe('near')
    expect(distance(['bends'], new Set())).toBe('step')
    expect(distance(['bends'], new Set(['bends']))).toBe('near')
    expect(distance(['bends', 'saltos'], new Set())).toBe('far')
  })
  test('só conta o que foi feito inteiro e bem', () => {
    const a = { id: '1', at: 0, day: '2026-12-24', kind: 'drill', ref: 'x', skill: 'bends', misses: [] } as const
    expect(knownSkills([{ ...a, score: 60, misses: [] }, { ...a, score: 95, partial: true, misses: [] }]).size).toBe(0)
    expect([...knownSkills([{ ...a, score: 90, misses: [] }])]).toEqual(['bends'])
  })
})

test.each(['sala com ruído e zumbido', 'ruído forte'])('flauta e escaleta são ouvidas em %s', (room) => {
  expect(measure({ id: 'flauta', system: 'german' }, room, 1).misses).toEqual([])
  expect(measure({ id: 'escaleta', keys: 37 }, room, 1).misses).toEqual([])
})
