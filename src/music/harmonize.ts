import type { Chord, Song, SongNote } from './song.ts'

const MAJOR = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88]
const MINOR = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17]
const NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']

export interface Key {
  root: number
  minor: boolean
}

/** Tom mais provável, comparando as notas com os perfis de Krumhansl. */
export function findKey(song: Pick<Song, 'notes'>): Key {
  const weight = new Array<number>(12).fill(0)
  for (const n of song.notes) weight[n.midi % 12]! += Math.min(2, n.beats)
  const last = song.notes.at(-1)
  // A última nota quase sempre é a casa da música.
  if (last) weight[last.midi % 12]! += 2
  const total = weight.reduce((a, b) => a + b, 0)
  const mean = total / 12
  let best: Key & { fit: number } = { root: 0, minor: false, fit: -Infinity }
  for (const minor of [false, true]) {
    const profile = minor ? MINOR : MAJOR
    const scale = minor ? [0, 2, 3, 5, 7, 8, 10, 11] : [0, 2, 4, 5, 7, 9, 11]
    const average = profile.reduce((a, b) => a + b, 0) / 12
    for (let root = 0; root < 12; root++) {
      let top = 0
      let left = 0
      let right = 0
      for (let i = 0; i < 12; i++) {
        const a = weight[(i + root) % 12]! - mean
        const b = profile[i]! - average
        top += a * b
        left += a * a
        right += b * b
      }
      // Nota fora da escala pesa contra: uma escala de Dó que para no Si não vira Sol maior.
      const outside = weight.reduce((n, w, i) => (scale.includes((i - root + 12) % 12) ? n : n + w), 0) / (total || 1)
      const fit = top / Math.sqrt(left * right || 1) - outside
      if (fit > best.fit) best = { root, minor, fit }
    }
  }
  return { root: best.root, minor: best.minor }
}

interface Option {
  name: string
  tones: number[]
  prior: number
}

function options({ root, minor }: Key): Option[] {
  const at = (step: number, kind: '' | 'm' | '7', prior: number): Option => ({
    name: NAMES[(root + step) % 12]! + kind,
    tones: [0, kind === 'm' ? 3 : 4, 7, ...(kind === '7' ? [10] : [])].map((t) => (root + step + t) % 12),
    prior,
  })
  return minor
    ? [at(0, 'm', 0.5), at(7, '7', 0.2), at(5, 'm', 0.15), at(3, '', 0), at(10, '', 0), at(8, '', 0)]
    : [at(0, '', 0.5), at(7, '7', 0.25), at(5, '', 0.2), at(9, 'm', 0), at(2, 'm', -0.1)]
}

/** Acompanhamento simples: em cada compasso, o acorde do tom que mais combina com a melodia. */
export function harmonize(song: Pick<Song, 'notes' | 'beats' | 'beatsPerBar'>): Chord[] {
  const choices = options(findKey(song))
  const per = song.beatsPerBar
  const chords: Chord[] = []
  for (let start = 0; start < song.beats - 0.01; start += per) {
    const inside = song.notes.filter((n) => n.start < start + per && n.start + n.beats > start)
    if (!inside.length) {
      if (chords.length) chords.push({ ...chords.at(-1)!, start })
      continue
    }
    const last = start + per >= song.beats - 0.01
    const total = inside.reduce((n, x) => n + x.beats, 0)
    const fit = (o: Option) => {
      let sum = o.prior * 0.4 + (last && o === choices[0] ? 1 : 0) + (chords.at(-1)?.name === o.name ? 0.05 : 0)
      for (const n of inside) sum += ((o.tones.includes(n.midi % 12) ? 1 : -0.6) * n.beats * (n.start - start < 0.01 ? 1.5 : 1)) / total
      return sum
    }
    const best = choices.toSorted((a, b) => fit(b) - fit(a))[0]!
    chords.push({ name: best.name, start, beats: per })
  }
  return chords
}

/** Sustenidos (positivos) ou bemóis (negativos) da armadura de cada tom maior. */
export const SIGNATURE = [0, -5, 2, -3, 4, -1, 6, 1, -4, 3, -2, 5]

/**
 * Bemol ou sustenido para uma nota de fora da armadura. A sétima levantada do menor é sempre sustenido:
 * em Sol menor é Fá sustenido, e Sol bemol diria outra coisa a quem lê. Em Dó, só o Si desce.
 */
export function flatIn(tonic: number, midi: number): boolean {
  const count = SIGNATURE[tonic]!
  const step = (((midi - tonic) % 12) + 12) % 12
  return count < 0 ? step !== 8 : count === 0 && step === 10
}

/** O tom maior que divide a armadura com a música, na altura em que ela é tocada. */
export function majorOf(notes: SongNote[]): number {
  const { root, minor } = findKey({ notes })
  return (root + (minor ? 3 : 0)) % 12
}
