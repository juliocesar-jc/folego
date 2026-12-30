import type { Voice } from './duet.ts'
import { fingersFor } from './fingers.ts'
import { parseTab } from './harmonica.ts'
import { flatIn, majorOf } from './harmonize.ts'
import { playOf, spotPlay, type Instrument, type Play } from './instrument.ts'
import { noteName } from './notes.ts'
import type { Chord, Song, Style } from './song.ts'

export interface PlayNote extends Play {
  /** A contagem do ritmo, que na fita entra no lugar do segundo nome. */
  count?: string
  /** Em tempos. */
  start: number
  beats: number
}

/** A música pronta para um instrumento, na altura em que vai soar. */
export interface Arrangement {
  notes: PlayNote[]
  chords: Chord[]
  beats: number
  beatsPerBar: number
  /** Decide a levada da banda. */
  style?: Style
  /** Semitons somados aos acordes para acompanhar o instrumento. */
  chordShift: number
  /** Semitons entre o que está escrito e o que se toca, fora oitavas. */
  transposed: number
  /** Notas que não existem no instrumento e ficaram de fora. */
  missing: number
  /** Outros instrumentos que o app toca junto. */
  voices?: Voice[]
}

const MISSING = 60

/** Quanto custa tocar a nota: zero é confortável. */
function effort(inst: Instrument, midi: number, cross: boolean): number {
  const play = playOf(inst, midi, cross)
  // Perder uma nota é pior que qualquer dificuldade. Na gaita, um overblow a cada compasso também não serve.
  if (!play) return inst.id === 'gaita' ? MISSING : 1000
  if (inst.id === 'gaita') {
    const { hole, bend = 0, over } = play.spot!
    if (over) return 14
    if (bend) return (play.tone === 'blow' ? 7 : 3) + bend
    return hole >= 4 && hole <= 7 ? 0 : hole === 3 || hole === 8 ? 0.4 : 0.8
  }
  const black = [1, 3, 6, 8, 10].includes(midi % 12)
  if (inst.id === 'escaleta') return (black ? 0.5 : 0) + (midi < 60 || midi > 79 ? 0.3 : 0)
  // Na flauta, cruzar dedos e o registro agudo custam mais.
  const high = midi >= 94 ? 3 : midi >= 88 ? 0.7 : 0
  return high + (black ? 1 : 0)
}

/** Quanto pesa, por nota da música, precisar de cada técnica ao menos uma vez. Assim o iniciante recebe o tom mais fácil. */
function demands(inst: Instrument, midis: number[]): number {
  if (inst.id === 'gaita') return 0
  const black = midis.some((m) => [1, 3, 6, 8, 10].includes(m % 12)) ? 0.35 : 0
  if (inst.id === 'escaleta') return black
  // De Sol a Ré, a mão esquerda toca sozinha.
  return black + (midis.some((m) => m < 79) ? 0.3 : 0) + (midis.some((m) => m >= 88) ? 0.9 : 0)
}

/** O caminho mais curto entre dois tons, em semitons. */
export const wrap = (n: number) => ((n % 12) + 18) % 12 - 6

/** Melhor transposição para o instrumento. Músicas do catálogo já nascem na posição certa da gaita. */
export function bestShift(song: Pick<Song, 'notes' | 'own' | 'cross'>, inst: Instrument): number {
  const heights = new Map<number, number>()
  for (const n of song.notes) heights.set(n.midi, (heights.get(n.midi) ?? 0) + 1)
  const base = inst.id === 'gaita' ? inst.harp.notes[0]!.midi - 60 : 0
  const cost = (shift: number) => {
    let sum = 0
    for (const [midi, times] of heights) sum += times * effort(inst, midi + shift, song.cross ?? false)
    return sum
  }
  if (inst.id === 'gaita' && (song.notes.every((n) => n.tab) || (!song.own && cost(base) < MISSING))) return base
  let best = base
  let least = Infinity
  for (let shift = base - 36; shift <= base + 36; shift++) {
    // Entre opções parecidas, fica a mais próxima do original. Na gaita o tom não importa: a tablatura é a mesma.
    const change = inst.id === 'gaita' ? 0 : wrap(shift - base) === 0 ? 0 : 0.12 * song.notes.length
    const total = cost(shift) + demands(inst, [...heights.keys()].map((m) => m + shift)) * song.notes.length + change + Math.abs(shift - base) * 0.01
    if (total < least) {
      least = total
      best = shift
    }
  }
  return best
}

export function arrange(song: Song, inst: Instrument): Arrangement {
  const shift = bestShift(song, inst)
  const notes: PlayNote[] = []
  for (const n of song.notes) {
    const spot = inst.id === 'gaita' && n.tab ? parseTab(n.tab) : null
    const play = spot && inst.id === 'gaita' ? spotPlay(inst.harp, spot) : playOf(inst, n.midi + shift, song.cross)
    if (play) notes.push({ ...play, start: n.start, beats: n.beats })
  }
  // O nome segue o tom, como na pauta: em Ré maior é Fá♯, não Sol♭.
  if (inst.id !== 'gaita' && notes.some((n) => /[♯♭]/.test(n.label))) {
    const tonic = majorOf(notes)
    for (const n of notes) ({ name: n.label, letter: n.sub } = noteName(n.midi, flatIn(tonic, n.midi)))
  }
  if (inst.id === 'escaleta') fingersFor(notes).forEach((finger, i) => { notes[i]!.finger = finger })
  return {
    notes, chords: song.chords, beats: song.beats, beatsPerBar: song.beatsPerBar, style: song.style,
    chordShift: wrap(shift), transposed: wrap(shift - (inst.id === 'gaita' ? inst.harp.notes[0]!.midi - 60 : 0)),
    missing: song.notes.length - notes.length,
  }
}
