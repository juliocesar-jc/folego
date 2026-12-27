import type { SongNote } from '../music/song.ts'
import type { Gap } from './text.ts'

/** Andamento do ritmo provisório: confortável para cantar e para acompanhar com os olhos. */
export const GUESSED = 96

const SHAPES = [0.25, 1 / 3, 0.5, 2 / 3, 0.75, 1, 1.5, 2, 3, 4]

export const nearest = (ratio: number) => SHAPES.reduce((a, b) => (Math.abs(Math.log(b / ratio)) < Math.abs(Math.log(a / ratio)) ? b : a))

/**
 * Descobre a pulsação de quem bateu o ritmo: a que deixa as durações
 * mais perto de figuras simples, preferindo andamentos comuns.
 */
export function findBeat(gaps: number[]): number {
  let best = 0.6
  let least = Infinity
  for (let beat = 0.33; beat <= 1.1; beat += 0.01) {
    let cost = 0.35 * Math.abs(Math.log2(beat / 0.6)) * gaps.length
    for (const g of gaps) {
      const shape = nearest(g / beat)
      const simple = shape === 1 ? 0 : shape === 0.5 || shape === 2 ? 0.05 : shape === 1.5 || shape === 4 || shape === 3 ? 0.12 : 0.3
      cost += 6 * Math.abs(Math.log2(g / beat / shape)) + simple
    }
    if (cost < least) {
      least = cost
      best = beat
    }
  }
  return best
}

/** Junta alturas e batidas em segundos numa melodia escrita. */
export function fromTaps(midis: number[], taps: number[], lastBeats = 2): { notes: SongNote[]; bpm: number } {
  const gaps = taps.slice(1).map((t, i) => Math.max(0.08, t - taps[i]!))
  const beat = gaps.length ? findBeat(gaps) : 0.6
  let at = 0
  const notes = midis.slice(0, taps.length).map((midi, i) => {
    const beats = i < gaps.length ? nearest(gaps[i]! / beat) : lastBeats
    const note = { midi, start: at, beats }
    at += beats
    return note
  })
  return { notes, bpm: Math.round(60 / beat) }
}

/** Sem batidas: todas as notas com a mesma duração. */
export const evenNotes = (midis: number[]): SongNote[] => midis.map((midi, i) => ({ midi, start: i, beats: 1 }))

const BAR = 4

/**
 * Um ritmo de partida para tablatura sem ritmo nenhum. Cada linha do texto costuma ser uma frase cantada:
 * notas iguais, um respiro onde há espaço maior e a última nota segurando até fechar o compasso.
 * Linhas do mesmo tamanho saem com o mesmo desenho, como as frases de uma canção.
 */
export function guessRhythm(midis: number[], gaps: Gap[] = []): SongNote[] {
  const lines: number[][] = [[]]
  midis.forEach((_, i) => {
    lines.at(-1)!.push(i)
    if (gaps[i] === 'line' && i < midis.length - 1) lines.push([])
  })
  // Tudo numa linha só não conta nada sobre as frases: oito notas é o tamanho mais comum.
  const phrases = lines.flatMap((l) => (l.length <= 20 ? [l] : Array.from({ length: Math.ceil(l.length / 8) }, (_, k) => l.slice(k * 8, k * 8 + 8))))
  const notes: SongNote[] = []
  let at = 0
  for (const phrase of phrases) {
    const step = phrase.length > 9 ? 0.5 : 1
    const start = at
    // Quem separa todas as notas com espaço maior não quis dizer nada com isso.
    const breathes = phrase.filter((n) => gaps[n] === 'space').length <= phrase.length / 2
    phrase.forEach((n, k) => {
      const beats = k === phrase.length - 1 ? Math.ceil((at - start + step) / BAR) * BAR - (at - start) : breathes && gaps[n] === 'space' ? step * 2 : step
      notes.push({ midi: midis[n]!, start: at, beats })
      at += beats
    })
  }
  return notes
}
