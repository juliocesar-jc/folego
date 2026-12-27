import { barsOf, type Chord, type Song, type SongNote } from '../music/song.ts'
import { harmonize } from '../music/harmonize.ts'

/** Uma voz do arquivo. Pode ter notas simultâneas até virar melodia. */
export interface Part {
  name: string
  notes: SongNote[]
  /** Timbre, de 0 a 127, quando o arquivo diz. */
  program?: number
  /** Força média, de 0 a 127. */
  loud?: number
  /** Quanto da letra da música cai nas notas desta voz, de 0 a 1. */
  sung?: number
}

/** O que sai de qualquer arquivo, antes de virar música do app. */
export interface Tune {
  title: string
  author: string
  /** Quem canta ou toca, quando o arquivo diz à parte de quem compôs. */
  artist?: string
  bpm: number
  /** Em semínimas: 6/8 vale 3. */
  beatsPerBar: number
  /** Semínimas por batida do metrônomo, quando não é 1. */
  pulse?: number
  parts: Part[]
  chords: Chord[]
  /** Fração de compassos com duração errada, quando o formato tem barras: serve para conferir a transcrição. */
  faults?: number
}

export class ImportError extends Error {}

/** Encaixa em semicolcheias ou tercinas, o que estiver mais perto. */
export function snap(beats: number): number {
  const quarter = Math.round(beats * 4) / 4
  const third = Math.round(beats * 3) / 3
  return Math.abs(beats - quarter) <= Math.abs(beats - third) + 0.02 ? quarter : third
}

/** Fica com a nota mais aguda de cada ataque e corta sobreposições: os três instrumentos tocam uma voz. */
export function melodyOf(notes: SongNote[]): SongNote[] {
  const sorted = notes.map((n) => ({ ...n, start: snap(n.start) })).toSorted((a, b) => a.start - b.start || b.midi - a.midi)
  const top = sorted.filter((n, i) => i === 0 || n.start > sorted[i - 1]!.start + 0.01)
  return top.map((n, i) => {
    const next = top[i + 1]
    const room = next ? next.start - n.start : Infinity
    const length = Math.min(room, Math.max(0.25, snap(n.beats)))
    // Arquivos de MIDI encurtam um pouco cada nota: a sobra pequena não é pausa.
    return { ...n, beats: room - length <= 0.26 ? room : length }
  })
}

/** Vozes candidatas a melodia: mais aguda e com uma nota por vez vem primeiro. */
export function rankParts(parts: Part[]): Part[] {
  const score = (p: Part) => {
    const single = melodyOf(p.notes)
    const average = single.reduce((n, x) => n + x.midi, 0) / Math.max(1, single.length)
    const crowded = p.notes.length / Math.max(1, single.length)
    return average - 25 * (crowded - 1) + (/melod|vo[cz]|lead|flaut|flute|sopran|violin/i.test(p.name) ? 12 : 0)
  }
  return parts.filter((p) => p.notes.length > 2).toSorted((a, b) => score(b) - score(a))
}

const MAX_NOTES = 1200
/** Meia hora de música. Um arquivo estragado pode dizer que uma nota fica a milhões de tempos do começo. */
const LONGEST = 4000

/** Tira compassos vazios do começo e completa o último. */
export function toSong(tune: Tune, part: Part, extra: Pick<Song, 'id' | 'origin'>): Song {
  let notes = melodyOf(part.notes).slice(0, MAX_NOTES)
  if (notes.length < 2) throw new ImportError('Não encontrei uma melodia neste arquivo.')
  const per = tune.beatsPerBar >= 0.5 && tune.beatsPerBar <= 24 ? tune.beatsPerBar : 4
  const lead = Math.floor(notes[0]!.start / per + 0.001) * per
  notes = notes.map((n) => ({ ...n, start: n.start - lead, beats: Math.min(n.beats, 64) })).filter((n) => n.start < LONGEST)
  const end = Math.max(...notes.map((n) => n.start + n.beats))
  const beats = barsOf({ beats: end, beatsPerBar: per }) * per
  const chords = tune.chords.map((c) => ({ ...c, start: c.start - lead })).filter((c) => c.start >= 0 && c.start < beats)
  const song: Song = {
    ...extra, title: tune.title.trim() || 'Sem título', author: tune.author.trim() || 'Autor não informado',
    style: 'propria', bpm: Math.round(Math.min(220, Math.max(40, tune.bpm || 100))), beatsPerBar: per,
    ...(tune.pulse ? { pulse: tune.pulse } : {}), notes, chords, beats, own: true,
  }
  return chords.length ? song : { ...song, chords: harmonize(song) }
}
