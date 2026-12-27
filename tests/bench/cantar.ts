// Quanto o app acerta ao escrever uma melodia cantada. Uso: node tests/bench/cantar.ts [quantas] [ajuste|prova] [filtro]
// As melodias saem do app e do acervo livre. "ajuste" foi usado para regular o motor; "prova" são outras músicas.
import { readFileSync } from 'node:fs'
import { findBeats, onClick } from '../../src/audio/beats.ts'
import { hear } from '../../src/audio/melody.ts'
import { SONGS } from '../../src/content/songs.ts'
import { parseIndex, unpackSong } from '../../src/library/acervo.ts'
import { shardOf } from '../../src/library/pack.ts'
import type { Song } from '../../src/music/song.ts'
import { random } from '../synth.ts'
import { CLEAN, sing, type Sing, type Singer } from '../voz.ts'

const VOICE: Singer = { ...CLEAN, vibrato: 25, glide: 0.07, tuning: -35, error: 12, noise: 0.01, breath: 0.04, human: 1 }
export const CONDITIONS: Record<string, { who: Singer; sway: number; low: number; click?: boolean }> = {
  'voz limpa, "da"': { who: VOICE, sway: 0.02, low: 52 },
  'voz, "la"': { who: { ...VOICE, syllable: 'la', tuning: 42 }, sway: 0.02, low: 60 },
  'boca fechada, "mm"': { who: { ...VOICE, syllable: 'mm', tuning: 20 }, sway: 0.02, low: 50 },
  'vibrato largo': { who: { ...VOICE, vibrato: 70, tuning: 30 }, sway: 0.02, low: 60 },
  'glissando longo': { who: { ...VOICE, glide: 0.16, syllable: 'la' }, sway: 0.02, low: 55 },
  'desafinada e escorregando': { who: { ...VOICE, error: 28, drift: -90, tuning: 10 }, sway: 0.03, low: 55 },
  'ritmo solto': { who: VOICE, sway: 0.07, low: 55 },
  'sala com eco': { who: { ...VOICE, room: 0.6 }, sway: 0.02, low: 57 },
  'celular com ruído': { who: { ...VOICE, phone: true, noise: 0.07, breath: 0.08 }, sway: 0.03, low: 50 },
  'tudo junto': { who: { ...VOICE, syllable: 'la', vibrato: 45, glide: 0.1, error: 22, drift: 50, room: 0.4, phone: true, noise: 0.05 }, sway: 0.04, low: 55 },
  'com metrônomo': { who: VOICE, sway: 0.02, low: 55, click: true },
  assobio: { who: { ...VOICE, kind: 'assobio', syllable: 'la', breath: 0.12, vibrato: 15, glide: 0.09 }, sway: 0.02, low: 81 },
  'violão ou piano': { who: { ...VOICE, kind: 'corda', vibrato: 0, glide: 0, error: 3, tuning: 5, room: 0.3, human: 0 }, sway: 0.02, low: 55 },
}

/** O motor reduz tudo para perto disto; cantar já nesta taxa deixa a medição quatro vezes mais rápida. */
const RATE = 24000
const file = (name: string) => readFileSync(new URL(`../../public/acervo/${name}`, import.meta.url), 'utf8')

/** Melodias cantáveis: até 48 notas do começo, âmbito de até uma oitava e meia, sem correria. */
export function melodies(set: 'ajuste' | 'prova', count: number): Song[] {
  const fit = (s: Song) => {
    const notes = s.notes.slice(0, 48)
    const midis = notes.map((n) => n.midi)
    const fast = notes.filter((n) => (n.beats * 60) / s.bpm < 0.16).length
    return notes.length >= 16 && Math.max(...midis) - Math.min(...midis) <= 17 && fast === 0
  }
  const packed = parseIndex(file('indice.tsv')).filter((e) => /Hymnal|OpenScore|PDMX/.test(e.origin) && e.levels[2] <= 3)
  const own = SONGS.filter(fit)
  const out: Song[] = []
  const skip = set === 'ajuste' ? 0 : 1
  for (let i = skip; out.length < Math.ceil(count / 2) && i < own.length; i += 5) out.push(own[i]!)
  for (let i = 3 + skip * 11; out.length < count && i < packed.length; i += 37) {
    const e = packed[i]!
    const s = unpackSong(e.id, JSON.parse(file(`${shardOf(e.id)}.json`))[e.id])
    if (fit(s)) out.push(s)
  }
  return out
}

/** Uma pessoa cantando: o andamento oscila e cada ataque erra um pouco. */
export function perform(song: Song, low: number, sway: number, seed: number, click = false): { sung: Sing[]; beats: { start: number; beats: number }[]; beat: number } {
  const rand = random(seed)
  const notes = song.notes.slice(0, 48)
  const bottom = Math.min(...notes.map((n) => n.midi))
  const beat = 60 / song.bpm
  let pace = 1
  let at = 0.5
  let last = notes[0]!.start
  const starts = notes.map((n) => {
    at += (n.start - last) * beat * pace
    last = n.start
    // Com metrônomo a pessoa erra cada nota, mas não sai do andamento.
    if (!click) pace += (rand() * 2 - 1) * sway * 0.6 + (1 - pace) * 0.25
    return at + (rand() + rand() - 1) * Math.min(0.07, 0.025 + sway)
  })
  const sung = notes.map((n, i) => {
    const full = n.beats * beat
    const room = i + 1 < notes.length ? starts[i + 1]! - starts[i]! : full
    return { midi: n.midi - bottom + low, from: starts[i]!, to: starts[i]! + Math.min(room, full) * (0.9 + 0.08 * rand()) }
  })
  return { sung, beats: notes, beat }
}

export interface Score {
  /** Notas achadas no lugar e na altura certa, já descontando as inventadas (F1). */
  notes: number
  /** Entre as achadas, quantas com a altura certa. */
  pitch: number
  /** Durações certas entre notas vizinhas, aceitando o dobro ou a metade do andamento. */
  rhythm: number
  perfect: boolean
}

export function grade(sung: Sing[], beats: { start: number }[], got: { midi: number; from: number }[], spots: { start: number }[]): Score {
  const pairs: [number, number][] = []
  let j = 0
  sung.forEach((n, i) => {
    while (j < got.length && got[j]!.from < n.from - 0.13) j++
    if (j < got.length && Math.abs(got[j]!.from - n.from) <= 0.13) pairs.push([i, j++])
  })
  const shifts = new Map<number, number>()
  for (const [i, k] of pairs) shifts.set(got[k]!.midi - sung[i]!.midi, (shifts.get(got[k]!.midi - sung[i]!.midi) ?? 0) + 1)
  const shift = [...shifts].toSorted((a, b) => b[1] - a[1])[0]?.[0] ?? 0
  const right = pairs.filter(([i, k]) => got[k]!.midi - sung[i]!.midi === shift).length
  const steps = pairs.slice(1).flatMap(([i, k], n) => {
    const [a, b] = pairs[n]!
    return i - a === 1 ? [[beats[i]!.start - beats[a]!.start, k - b === 1 ? spots[k]!.start - spots[b]!.start : -1] as const] : []
  })
  const fits = [0.5, 1, 2].map((f) => steps.filter(([want, have]) => Math.abs(have * f - want) < 0.06).length)
  const notes = (2 * right) / (sung.length + got.length || 1)
  return { notes, pitch: right / Math.max(1, pairs.length), rhythm: Math.max(...fits) / (sung.length - 1), perfect: notes > 0.999 && Math.max(...fits) === sung.length - 1 }
}

if (process.argv[1]?.endsWith('cantar.ts')) {
  const [count = '12', set = 'ajuste', only = ''] = process.argv.slice(2)
  const songs = melodies(set as 'ajuste', Number(count))
  if (!only) console.log(`${songs.length} melodias (${set})\n${'condição'.padEnd(28)}notas  altura  ritmo  inteiras  confiança`)
  const verbose = process.argv.includes('-v')
  for (const [name, { who, sway, low, click }] of Object.entries(CONDITIONS)) {
    if (only && only !== '-v' && !name.includes(only)) continue
    const all = songs.map((song, s) => {
      const { sung, beats, beat } = perform(song, low, sway, s * 7 + 1, click)
      const { notes, trust } = hear(sing(sung, who, RATE, s + 1), RATE)
      const got = click ? onClick(notes, beat, sung[0]!.from - 0.05 - (beats[0]!.start % 1) * beat, song.beatsPerBar) : findBeats(notes)
      const score = { ...grade(sung, beats, notes, got.spots), trust }
      if (verbose) console.log(`   ${song.title.slice(0, 34).padEnd(36)} ${sung.length}/${notes.length} ${(100 * score.notes).toFixed(0)} ${(100 * score.rhythm).toFixed(0)} bpm ${song.bpm}/${got.bpm} per ${song.beatsPerBar}/${got.beatsPerBar} ${trust.toFixed(2)}`)
      return score
    })
    const mean = (get: (s: (typeof all)[number]) => number) => `${((100 * all.reduce((n, s) => n + get(s), 0)) / all.length).toFixed(1)}`.padStart(5)
    console.log(`${name.padEnd(28)}${mean((s) => s.notes)}  ${mean((s) => s.pitch)}  ${mean((s) => s.rhythm)}  ${mean((s) => Number(s.perfect))}   ${mean((s) => s.trust)}`)
  }
}
