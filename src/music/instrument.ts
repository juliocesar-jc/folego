import { bentNotes, buildHarp, matchFrequency, midiOn, tab, type Harp, type HarpKey, type Match, type Spot } from './harmonica.ts'
import { freqToMidi, midiToFreq, noteName } from './notes.ts'
import { fingering, FLUTE_HIGH, FLUTE_LOW, type FluteSystem } from './recorder.ts'

export type InstrumentId = 'gaita' | 'flauta' | 'escaleta'
export type MelodicaKeys = 32 | 37

export type Instrument =
  | { id: 'gaita'; harp: Harp }
  | { id: 'flauta'; system: FluteSystem }
  | { id: 'escaleta'; keys: MelodicaKeys }

export const INSTRUMENTS: Record<InstrumentId, { name: string; the: string; on: string; verb: string }> = {
  gaita: { name: 'Gaita', the: 'a gaita', on: 'na gaita', verb: 'tablatura' },
  flauta: { name: 'Flauta doce', the: 'a flauta', on: 'na flauta', verb: 'digitação' },
  escaleta: { name: 'Escaleta', the: 'a escaleta', on: 'na escaleta', verb: 'teclas' },
}
export const INSTRUMENT_IDS = Object.keys(INSTRUMENTS) as InstrumentId[]

/** Fá grave das escaletas de 32 e 37 teclas. */
export const KEYS_LOW = 53

export interface Gear {
  harp: HarpKey
  flute: FluteSystem
  keys: MelodicaKeys
}

export function buildInstrument(id: InstrumentId, gear: Gear): Instrument {
  if (id === 'gaita') return { id, harp: buildHarp(gear.harp) }
  if (id === 'flauta') return { id, system: gear.flute }
  return { id, keys: gear.keys }
}

/** Um jeito de tocar uma nota: o que aparece na tablatura e o que o microfone espera ouvir. */
export interface Play {
  midi: number
  /** "-4" na gaita; "Si" nos outros. */
  label: string
  /** Nome da nota na gaita; letra da cifra nos outros. */
  sub: string
  tone: 'blow' | 'draw' | 'note'
  spot?: Spot
  /** Dedo sugerido na escaleta, de 1 (polegar) a 5. */
  finger?: number
  /** Várias notas ao mesmo tempo: `midi` é a mais grave, e aqui estão todas. */
  chord?: Play[]
}

/** Todas as notas de um jeito de tocar, sejam uma ou várias. */
export const voicesOf = (p: Play): Play[] => p.chord ?? [p]

export const usesFlats = (inst: Instrument) => (inst.id === 'gaita' ? inst.harp.flats : inst.id === 'flauta')

/** Quanto acima do furo 1 a nota pede bemol: segunda, terça, sexta e sétima menores. O resto é da escala da gaita, ou a quarta aumentada, que é sustenido. */
const FLAT_STEPS = [1, 3, 8, 10]
/** Bend e overblow levam o nome que as lições usam: Si bemol e Fá sustenido na gaita em Dó, Fá sustenido no 3 da gaita em Lá. */
export const flatOn = (harp: Harp, spot: Spot, midi: number) => harp.flats || ((!!spot.bend || !!spot.over) && FLAT_STEPS.includes((midi - harp.notes[0]!.midi + 48) % 12))

export function spotPlay(harp: Harp, spot: Spot): Play {
  const midi = midiOn(harp, spot)
  return { midi, label: tab(spot).replace('-', '−'), sub: noteName(midi, flatOn(harp, spot, midi)).name, tone: spot.dir, spot }
}

export function range(inst: Instrument): [low: number, high: number] {
  if (inst.id === 'gaita') return [inst.harp.notes[0]!.midi, inst.harp.notes[18]!.midi]
  if (inst.id === 'flauta') return [FLUTE_LOW, FLUTE_HIGH]
  return [KEYS_LOW, KEYS_LOW + inst.keys - 1]
}

/** Como tocar uma altura. `cross` prefere o 2 aspirado ao 3 soprado, como no blues. */
export function playOf(inst: Instrument, midi: number, cross = false): Play | null {
  if (inst.id === 'gaita') {
    const same = inst.harp.notes.filter((n) => n.midi === midi)
    const natural = same.find((n) => n.dir === (cross ? 'draw' : 'blow')) ?? same[0]
    const spot = natural ?? bentNotes(inst.harp).find((n) => n.midi === midi)
    if (!spot) return null
    const { midi: _, ...position } = spot
    return spotPlay(inst.harp, position)
  }
  const [low, high] = range(inst)
  if (midi < low || midi > high || (inst.id === 'flauta' && !fingering(inst.system, midi))) return null
  const { name, letter } = noteName(midi, usesFlats(inst))
  return { midi, label: name, sub: letter, tone: 'note' }
}

/** Faixa de busca do ouvinte, com folga para a afinação. */
export function rangeHz(inst: Instrument): [number, number] {
  if (inst.id === 'gaita') return [180, 3300]
  const [low, high] = range(inst)
  return [midiToFreq(low - 0.8), midiToFreq(high + 0.8)]
}

export function matchNote(inst: Instrument, freq: number): Match | null {
  if (inst.id === 'gaita') return matchFrequency(inst.harp, freq)
  const exact = freqToMidi(freq)
  const midi = Math.round(exact)
  const [low, high] = range(inst)
  if (midi < low || midi > high) return null
  return { kind: 'note', midi, notes: [], cents: Math.round((exact - midi) * 100) }
}

export const instrumentLabel = (inst: Instrument) =>
  inst.id === 'gaita' ? `Gaita em ${inst.harp.label.name}` : inst.id === 'flauta' ? 'Flauta doce' : `Escaleta de ${inst.keys} teclas`
