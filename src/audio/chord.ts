import { midiToFreq } from '../music/notes.ts'
import { bestVoice, type Peak } from './spectrum.ts'

/** O dobro da janela de uma nota: separa vozes graves que ficam a 40 Hz uma da outra. */
export const CHORD_WINDOW = 8192
/** Meio semitom com folga: quem começa costuma puxar a afinação para baixo. */
const SAME = 0.55
/** Voz mais fraca que isto, em relação à mais forte, conta como ausente. */
const WEAK_DB = 24
/** Fundamental forte assim basta sozinha, quando o ruído cobre o resto. */
const STRONG_DB = 14
const HARMONICS = 6
/** Energia mínima de uma nota intrusa, em relação ao acorde. */
const INTRUDER = 0.05

const apart = (a: number, b: number) => Math.abs(12 * Math.log2(a / b))

/** Harmônicos que só esta nota produz: os que coincidem com outra do acorde não provam nada. */
function ownHarmonics(midi: number, chord: number[]): { freq: number; k: number }[] {
  const own = Array.from({ length: HARMONICS }, (_, i) => ({ freq: midiToFreq(midi) * (i + 1), k: i + 1 }))
  const others = chord.filter((m) => m !== midi).flatMap((m) => Array.from({ length: 12 }, (_, i) => midiToFreq(m) * (i + 1)))
  return own.filter(({ freq }) => others.every((o) => apart(freq, o) > 0.9))
}

export interface ChordCheck {
  heard: number[]
  missing: number[]
  /** Nota fora do acorde soando junto. */
  extra: number | null
}

/**
 * Confere um acorde conhecido, em vez de adivinhar qualquer combinação: cada nota
 * precisa mostrar harmônicos próprios, e o que sobra não pode formar outra nota.
 */
export function checkChord(peaks: Peak[], chord: number[], binHz: number, range: [number, number]): ChordCheck {
  const loudest = Math.max(-Infinity, ...peaks.map((p) => p.db))
  const at = (f: number) => peaks.find((p) => apart(p.freq, f) < SAME && p.db > loudest - WEAK_DB)
  const heard = chord.filter((midi) => {
    const own = ownHarmonics(midi, chord)
    // Uma oitava não tem harmônico próprio: basta a fundamental.
    if (!own.length) return at(midiToFreq(midi)) !== undefined
    const found = own.flatMap(({ freq, k }) => { const p = at(freq); return p ? [{ k, db: p.db }] : [] })
    // Só harmônicos pares poderiam vir da mesma nota uma oitava acima: é preciso um ímpar.
    if (!found.some((h) => h.k % 2)) return false
    return found.length >= Math.min(2, own.length) || (found[0]!.k === 1 && found[0]!.db > loudest - STRONG_DB)
  })

  const known = chord.flatMap((m) => Array.from({ length: 24 }, (_, i) => midiToFreq(m) * (i + 1)))
  const low = peaks.filter((p) => p.freq < 3500)
  const rest = low.filter((p) => known.every((f) => Math.abs(p.freq - f) > Math.max(binHz * 1.5, f * 0.033)))
  const energy = (list: Peak[]) => list.reduce((n, p) => n + 10 ** (p.db / 10), 0)
  const voice = rest.length ? bestVoice(rest, binHz, range) : null
  const exact = voice ? 69 + 12 * Math.log2(voice.freq / 440) : 0
  // Quem entra sem querer é um dedo ou furo vizinho. Longe do acorde, é zumbido ou ruído da sala.
  const close = exact > Math.min(...chord) - 4.5 && exact < Math.max(...chord) + 4.5
  // O mesmo acorde uma oitava abaixo também não é o pedido.
  const under = chord.some((m) => Math.abs(m - 12 - exact) < 0.6) && exact < Math.min(...chord)
  const intruder = voice !== null && (close || under) && voice.score > 0.14 && voice.energy > INTRUDER * energy(low)
  return { heard, missing: chord.filter((m) => !heard.includes(m)), extra: intruder ? Math.round(exact) : null }
}

/** Um número por acorde, para comparar como se compara uma nota. */
export const chordKey = (midis: number[]) => midis.toSorted((a, b) => a - b).reduce((n, m) => n * 128 + m, 1)
