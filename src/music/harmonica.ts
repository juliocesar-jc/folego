import { freqToMidi, noteName, type NoteName } from './notes.ts'

export type Direction = 'blow' | 'draw'
export type HarpKey = 'G' | 'A' | 'Bb' | 'C' | 'D' | 'E' | 'F'

export interface Spot {
  hole: number
  dir: Direction
  /** Semitons abaixo da nota natural. */
  bend?: number
  /** Overblow (furos 1, 4, 5 e 6) ou overdraw (7, 9 e 10). */
  over?: boolean
}

export interface HarpNote extends Spot {
  midi: number
}

export interface Harp {
  key: HarpKey
  label: NoteName
  flats: boolean
  notes: HarpNote[]
}

// Afinação Richter: semitons acima do furo 1 soprado.
const BLOW = [0, 4, 7, 12, 16, 19, 24, 28, 31, 36]
const DRAW = [2, 7, 11, 14, 17, 21, 23, 26, 29, 33]

const LOWEST_MIDI: Record<HarpKey, number> = { C: 60, D: 62, E: 64, F: 65, G: 55, A: 57, Bb: 58 }

export const HARP_KEYS: HarpKey[] = ['C', 'D', 'E', 'F', 'G', 'A', 'Bb']

export function buildHarp(key: HarpKey): Harp {
  const base = LOWEST_MIDI[key]
  const flats = key === 'F' || key === 'Bb'
  const notes = BLOW.flatMap((blow, i): HarpNote[] => [
    { hole: i + 1, dir: 'blow', midi: base + blow },
    { hole: i + 1, dir: 'draw', midi: base + DRAW[i]! },
  ])
  return { key, flats, label: noteName(base, flats), notes }
}

/** Padrão da internet: 4 é soprar, -4 é aspirar, -3'' é um bend de dois semitons e 6o é overblow. */
export const tab = (n: Spot) => `${n.dir === 'draw' ? '-' : ''}${n.hole}${n.over ? 'o' : "'".repeat(n.bend ?? 0)}`

/** Quantos semitons cada furo permite dobrar. */
const DRAW_BENDS: Record<number, number> = { 1: 1, 2: 2, 3: 3, 4: 1, 6: 1 }
const BLOW_BENDS: Record<number, number> = { 8: 1, 9: 1, 10: 2 }
const OVERBLOWS = [1, 4, 5, 6]
const OVERDRAWS = [7, 9, 10]

export const bendsOf = (hole: number, dir: Direction) => (dir === 'draw' ? DRAW_BENDS : BLOW_BENDS)[hole] ?? 0

export function parseTab(text: string): Spot | null {
  const m = /^([+-]?)(\d{1,2})('{0,3}|o)$/.exec(text.replace('−', '-').replace(/[’´`]/g, "'"))
  const hole = Number(m?.[2])
  if (!m || hole < 1 || hole > 10) return null
  const dir: Direction = m[1] === '-' ? 'draw' : 'blow'
  if (m[3] === 'o') return (dir === 'blow' ? OVERBLOWS : OVERDRAWS).includes(hole) ? { hole, dir, over: true } : null
  const bend = m[3]!.length
  if (bend > bendsOf(hole, dir)) return null
  return bend ? { hole, dir, bend } : { hole, dir }
}

/** Altura da posição na gaita em uso. */
export function midiOn(harp: Harp, spot: Spot): number {
  const [blow, draw] = [harp.notes[(spot.hole - 1) * 2]!, harp.notes[(spot.hole - 1) * 2 + 1]!]
  if (spot.over) return Math.max(blow.midi, draw.midi) + 1
  return (spot.dir === 'blow' ? blow : draw).midi - (spot.bend ?? 0)
}

/** Bends e overblows, na ordem dos furos. */
export function bentNotes(harp: Harp): HarpNote[] {
  const out: HarpNote[] = []
  for (let hole = 1; hole <= 10; hole++) {
    for (const dir of ['draw', 'blow'] as const) {
      for (let bend = 1; bend <= bendsOf(hole, dir); bend++) out.push({ hole, dir, bend, midi: midiOn(harp, { hole, dir, bend }) })
    }
    const over: Spot | null = OVERBLOWS.includes(hole) ? { hole, dir: 'blow', over: true } : OVERDRAWS.includes(hole) ? { hole, dir: 'draw', over: true } : null
    if (over) out.push({ ...over, midi: midiOn(harp, over) })
  }
  return out
}

const MIN_DISTINCT = 5

/**
 * Descobre se as notas ouvidas são de outra gaita. Só responde quando a escolhida
 * não explica pelo menos duas notas e uma única outra explica todas.
 */
export function guessOtherHarp(current: HarpKey, midis: Iterable<number>): HarpKey | null {
  const heard = [...new Set(midis)]
  if (heard.length < MIN_DISTINCT) return null
  const missing = (key: HarpKey) => {
    const own = new Set(buildHarp(key).notes.map((n) => n.midi))
    return heard.filter((m) => !own.has(m)).length
  }
  if (missing(current) < 2) return null
  const fits = HARP_KEYS.filter((key) => missing(key) === 0)
  return fits.length === 1 ? fits[0]! : null
}

export type Match =
  /** `notes` tem dois furos quando a nota é a mesma (2 aspirado e 3 soprado). */
  | { kind: 'note'; midi: number; notes: HarpNote[]; cents: number }
  | { kind: 'bend'; midi: number; from: HarpNote; cents: number }
  /** Overblow ou overdraw. */
  | { kind: 'over'; midi: number; from: HarpNote; cents: number }

export function matchFrequency(harp: Harp, freq: number): Match | null {
  const exact = freqToMidi(freq)
  let nearest = harp.notes[0]!
  for (const n of harp.notes) if (Math.abs(n.midi - exact) < Math.abs(nearest.midi - exact)) nearest = n
  const partner = harp.notes.find((n) => n.hole === nearest.hole && n.dir !== nearest.dir)!
  // Quem começa costuma puxar a nota para baixo nos furos que permitem bend.
  const droop = nearest.midi - partner.midi >= 2 ? 0.7 : 0.5
  if (exact - nearest.midi <= 0.5 && nearest.midi - exact <= droop) {
    return {
      kind: 'note',
      midi: nearest.midi,
      notes: harp.notes.filter((n) => n.midi === nearest.midi),
      cents: Math.round((exact - nearest.midi) * 100),
    }
  }

  // Bend: entre as duas notas do mesmo furo, partindo da mais aguda.
  for (let hole = 1; hole <= 10; hole++) {
    const [blow, draw] = harp.notes.filter((n) => n.hole === hole) as [HarpNote, HarpNote]
    const [low, high] = blow.midi < draw.midi ? [blow, draw] : [draw, blow]
    if (exact > low.midi && exact < high.midi) {
      const midi = Math.round(exact)
      return { kind: 'bend', midi, from: high, cents: Math.round((exact - midi) * 100) }
    }
  }
  const midi = Math.round(exact)
  const over = bentNotes(harp).find((n) => n.over && n.midi === midi)
  return over ? { kind: 'over', midi, from: over, cents: Math.round((exact - midi) * 100) } : null
}
