import { fitOf } from '../../src/coach/reach.ts'
import { melodyOf, toSong, type Part, type Tune } from '../../src/import/tune.ts'
import { bestShift } from '../../src/music/arrange.ts'
import { buildHarp } from '../../src/music/harmonica.ts'
import { findKey } from '../../src/music/harmonize.ts'
import type { Instrument } from '../../src/music/instrument.ts'
import type { Song, SongNote, Style } from '../../src/music/song.ts'

/** As exigências para uma melodia entrar no acervo. Valem iguais para todas as fontes, inteiras ou em trecho. */

export const THREE: Instrument[] = [
  { id: 'gaita', harp: buildHarp('C') }, { id: 'flauta', system: 'german' }, { id: 'escaleta', keys: 32 },
] as Instrument[]

export interface Raw {
  key: string
  title: string
  author: string
  origin: string
  style: Style
  tune: Tune
  part: Part
  rank: number
  bpm: number
  /** Compassos escolhidos à mão, contando do primeiro com música: [primeiro, último]. */
  bars?: [number, number]
  /** Só valem as notas desta altura para cima: tira o baixo de violão e piano escrito na mesma voz. */
  floor?: number
  /** Aceita o começo da obra, até uma cadência, quando ela inteira não cabe. */
  cut?: boolean
  /** Escolhida à mão: título e autor já conferidos. */
  wanted?: boolean
}
export type Checked = { song: Song; part?: true } | { reason: string }

/** Pausas de acompanhamento viram, no máximo, um compasso. Anda em compassos inteiros, então o tempo forte não muda. */
function squeeze(notes: SongNote[], per: number): SongNote[] {
  let cut = 0
  return notes.map((n, i) => {
    const before = notes[i - 1]
    if (before) cut += Math.max(0, Math.floor((n.start - before.start - before.beats) / per) - (n.start - before.start - before.beats >= 2 * per ? 0 : 1)) * per
    return { ...n, start: n.start - cut }
  })
}

/** Compassos largos demais para ler na tela, partidos ao meio: 4/2 vira dois de 4/4. */
const HALVED: Record<number, number> = { 8: 4, 12: 6, 9: 4.5 }

/** Ritmo mais fino que semicolcheia se perde ao encaixar as notas: conta quanto. */
const lossOf = (all: SongNote[], notes: SongNote[], from: number, to: number) => {
  const inside = new Set(all.filter((n) => n.start >= from - 0.01 && n.start < to - 0.01).map((n) => n.start.toFixed(3))).size
  return 1 - notes.filter((n) => n.start >= from - 0.01 && n.start < to - 0.01).length / Math.max(1, inside)
}

const LONGEST = 420
const spread = (notes: SongNote[]) => {
  const heights = notes.map((n) => n.midi)
  return Math.max(...heights) - Math.min(...heights)
}

/** Uma melodia já recortada: passa em tudo ou diz por que não. */
function judge(notes: SongNote[], per: number, song: Song): Song | string {
  if (notes.length < 14 || notes.length > LONGEST) return 'tamanho'
  const end = notes.at(-1)!.start + notes.at(-1)!.beats
  const beats = Math.ceil(end / per - 0.01) * per
  if (notes.reduce((n, x) => n + x.beats, 0) / beats < 0.5) return 'pausas demais'
  if (new Set(notes.map((n) => n.midi)).size < 4) return 'poucas alturas'
  if (spread(notes) > 26) return 'extensão'
  const own: Song = { ...song, notes, beats }
  // Escrita na posição mais confortável da gaita em Dó, como o resto do catálogo.
  const shift = bestShift(own, THREE[0]!)
  const moved = notes.map((n) => ({ ...n, midi: n.midi + shift }))
  if (moved.some((n) => n.midi < 60 || n.midi > 96)) return 'não cabe na gaita'
  const key = findKey({ notes: moved })
  const { own: _, ...rest } = own
  const done: Song = { ...rest, notes: moved, ...(key.root === 7 && !key.minor ? { cross: true } : {}) }
  return THREE.some((i) => fitOf(done, i).arrangement.missing) ? 'não cabe nos três' : done
}

/**
 * Onde a frase respira. Procura, perto do fim pedido, a nota mais longa ou seguida de pausa, de preferência no repouso do tom,
 * e corta logo depois dela: um trecho nunca termina no meio de uma frase.
 */
function cadence(notes: SongNote[], per: number, bars: number): { count: number; score: number } | null {
  const [low, high] = [(bars - 2) * per, bars * per]
  const mean = notes.reduce((n, x) => n + x.beats, 0) / notes.length
  const key = findKey({ notes })
  let best: { count: number; score: number } | null = null
  notes.forEach((n, i) => {
    const end = n.start + n.beats
    if (end <= low || end > high + 0.01) return
    const next = notes[i + 1]
    const rest = next ? next.start - end : per
    const long = Math.min(4, n.beats / mean) + (rest > 0.2 ? 1 : 0)
    if (long < 1.7) return
    const degree = ((n.midi - key.root) % 12 + 12) % 12
    const strong = Math.abs(n.start % per) < 0.01 ? 0.8 : 0
    const score = long + strong + (degree === 0 ? 2 : degree === 7 || degree === 4 || degree === 3 ? 0.7 : 0)
    if (!best || score > best.score) best = { count: i + 1, score }
  })
  return best
}

/** Tira apojaturas: a nota curtíssima que só enfeita a seguinte sai, e a principal começa no lugar dela. */
function unadorned(notes: SongNote[]): SongNote[] {
  const top = notes.toSorted((a, b) => a.start - b.start || b.midi - a.midi)
  const out: SongNote[] = []
  let from: number | null = null
  top.forEach((n, i) => {
    const next = top.find((x, j) => j > i && x.start > n.start + 0.01)
    if (n.beats <= 0.17 && next && next.start - n.start < 0.17 && next.beats >= n.beats * 2.5) { from ??= n.start; return }
    out.push(from === null ? n : { ...n, start: from, beats: n.beats + n.start - from })
    from = null
  })
  return out
}

const RECOVERABLE = new Set(['tamanho', 'extensão', 'ritmo fino demais', 'não cabe na gaita', 'não cabe nos três', 'pausas demais'])

export function check(given: Raw): Checked {
  const { floor } = given
  const raw = floor ? { ...given, part: { ...given.part, notes: given.part.notes.filter((n) => n.midi >= floor) } } : given
  const first = attempt(raw)
  if (!('reason' in first) || first.reason !== 'ritmo fino demais' || !(raw.cut || raw.bars)) return first
  const part = { ...raw.part, notes: unadorned(raw.part.notes) }
  if (part.notes.length === raw.part.notes.length || part.notes.length < raw.part.notes.length * 0.6) return first
  return attempt({ ...raw, part })
}

function attempt(raw: Raw): Checked {
  const { tune, part } = raw
  const per = HALVED[tune.beatsPerBar] ?? tune.beatsPerBar
  if (![2, 3, 4, 4.5, 6, 1.5].includes(per)) return { reason: 'compasso raro' }
  if ((tune.faults ?? 0) > 0.06) return { reason: 'compassos não fecham' }
  // A conta das notas perdidas usa a parte como veio; o resto, a melodia já limpa.
  const every = melodyOf(part.notes)
  if (every.length < 2) return { reason: 'sem melodia' }
  const lead = Math.floor(every[0]!.start / per + 0.001) * per
  const whole = lossOf(part.notes, every, 0, Infinity)

  const build = (from: number, to: number): Song | null => {
    const notes = part.notes.filter((n) => n.start >= from - 0.01 && n.start < to - 0.01)
    try { return toSong({ ...tune, beatsPerBar: per, title: raw.title, author: raw.author, bpm: raw.bpm, chords: [] }, { ...part, notes }, { id: '', origin: raw.origin }) } catch { return null }
  }
  const finish = (song: Song): Song => ({ ...song, style: raw.style, chords: [], bpm: Math.round(Math.min(168, Math.max(56, raw.bpm))) })

  if (raw.bars) {
    const [from, to] = [lead + (raw.bars[0] - 1) * per, lead + raw.bars[1] * per]
    const song = build(from, to)
    if (!song) return { reason: 'sem melodia' }
    if (lossOf(part.notes, every, from, to) > 0.06) return { reason: 'ritmo fino demais' }
    const done = judge(squeeze(song.notes, per), per, finish(song))
    return typeof done === 'string' ? { reason: done } : { song: done, part: true }
  }

  const song = build(0, Infinity)
  if (!song) return { reason: 'sem melodia' }
  const notes = squeeze(song.notes, per)
  const done = whole > 0.06 ? 'ritmo fino demais' : judge(notes, per, finish(song))
  if (typeof done !== 'string') return { song: done }
  if (!raw.cut || !RECOVERABLE.has(done)) return { reason: done }

  // As frases completas, da mais bem terminada para a menos: vale a primeira que cumpre todas as exigências.
  const ends = new Map<number, number>()
  const total = Math.ceil((notes.at(-1)!.start + notes.at(-1)!.beats) / per - 0.01)
  for (let bars = Math.min(96, total); bars >= 8; bars -= bars > 32 ? 4 : 2) {
    const near = notes.filter((n) => n.start < bars * per + 0.01)
    if (near.length < 28) break
    if (near.length > LONGEST + 40) continue
    const stop = cadence(near, per, bars)
    if (!stop || stop.count < 28 || stop.count > LONGEST || spread(near.slice(0, stop.count)) > 26) continue
    // Entre 24 e 64 compassos é o tamanho bom de estudar; terminar em repouso vale mais que ser comprido.
    const score = stop.score + (bars >= 24 && bars <= 64 ? 3.5 : bars > 64 ? 2.5 : bars >= 16 ? 2 : 0)
    ends.set(stop.count, Math.max(score, ends.get(stop.count) ?? 0))
  }
  for (const [count] of [...ends].toSorted((a, b) => b[1] - a[1]).slice(0, 10)) {
    // A conta usa os compassos do original: a pausa que "squeeze" tira muda só a posição das notas.
    const last = song.notes[count - 1]!
    if (lossOf(part.notes, every, 0, lead + last.start + last.beats) > 0.06) continue
    const made = judge(notes.slice(0, count), per, finish(song))
    if (typeof made !== 'string') return { song: made, part: true }
  }
  return { reason: done }
}
