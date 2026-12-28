import { midiToFreq } from '../music/notes.ts'
import type { InstrumentId } from '../music/instrument.ts'

/** Até aqui, em centésimos de semitom, o ouvido aceita como afinado. */
export const IN_TUNE = 10
/** Quanto do som entra em cada medida. */
export const SPAN = 8192

/**
 * Altura exata de um som cuja nota já se sabe. O espectro acha a nota; para a agulha é preciso mais:
 * compara o som com ele mesmo muitos ciclos depois, onde um erro pequeno já virou uma distância grande.
 */
export function refine(samples: Float32Array, rate: number, hz: number): number | null {
  let guess = hz
  // Ciclos demais e o vibrato desencontra os harmônicos nas notas agudas.
  const longest = Math.min(samples.length * 0.45, (40 * rate) / hz)
  for (const share of [0.08, 0.3, 1]) {
    const cycles = Math.max(1, Math.floor((longest * share * guess) / rate))
    const middle = (cycles * rate) / guess
    // Meio ciclo para cada lado seria outra nota; na primeira volta a busca é a mais larga.
    const reach = Math.max(2, Math.ceil(Math.min((rate / guess) * 0.4, middle * 0.03)))
    const [low, high] = [Math.floor(middle) - reach, Math.ceil(middle) + reach]
    const size = samples.length - high - 2
    if (low < 2 || size < 256) return null
    let energy = 0
    for (let i = 0; i < size; i++) energy += samples[i]! ** 2
    if (energy < 1e-7) return null
    const match = (lag: number) => {
      let sum = 0
      let other = 0
      for (let i = 0; i < size; i++) {
        sum += samples[i]! * samples[i + lag]!
        other += samples[i + lag]! ** 2
      }
      return sum / Math.sqrt(energy * other + 1e-12)
    }
    let best = low
    const scores: number[] = []
    for (let lag = low; lag <= high; lag++) {
      scores.push(match(lag))
      if (scores.at(-1)! > scores[best - low]!) best = lag
    }
    const [a, b, c] = [scores[best - low - 1] ?? match(best - 1), scores[best - low]!, scores[best - low + 1] ?? match(best + 1)]
    if (b < 0.5) return null
    const bend = a - 2 * b + c
    const peak = best + (bend < 0 ? (0.5 * (a - c)) / bend : 0)
    guess = (cycles * rate) / peak
  }
  return guess
}

/** Distância até a nota, em centésimos de semitom, com o Lá em `a4`. */
export const centsFrom = (hz: number, midi: number, a4 = 440) => 1200 * Math.log2(hz / ((midiToFreq(midi) * a4) / 440))

/** Leituras que passam pela agulha antes de ela se mover: um quadro torto não aparece. */
const HELD = 7

/** Agulha com peso: segue a leitura do meio e para sem tremer. */
export class Needle {
  private recent: number[] = []
  private note: number | null = null
  private speed = 0
  /** Onde está agora, em centésimos de semitom. */
  value = 0

  /** Nota nova: a agulha parte de onde estava, mas esquece as leituras da nota anterior. */
  push(midi: number, cents: number) {
    if (midi !== this.note) this.recent = []
    this.note = midi
    this.recent = [...this.recent.slice(1 - HELD), Math.max(-60, Math.min(60, cents))]
  }

  /** A leitura do meio, que é a que se escreve. */
  get reading(): number | null {
    return this.recent.length ? this.recent.toSorted((a, b) => a - b)[this.recent.length >> 1]! : null
  }

  /** Avança a mola. `target` diferente da leitura serve para voltar ao centro no silêncio. */
  step(seconds: number, target = this.reading ?? 0): number {
    const stiff = 190
    // Passos curtos: com a tela lenta, a mola não pode disparar.
    for (let left = Math.min(0.1, seconds); left > 0; left -= 0.008) {
      const dt = Math.min(0.008, left)
      this.speed += (stiff * (target - this.value) - 2 * Math.sqrt(stiff) * this.speed) * dt
      this.value += this.speed * dt
    }
    return this.value
  }
}

export type Pitch = 'low' | 'high' | 'ok'
export const pitchOf = (cents: number): Pitch => (Math.abs(cents) <= IN_TUNE ? 'ok' : cents < 0 ? 'low' : 'high')

/** Palheta livre desce quando o ar aperta; na flauta é o contrário. */
const ADVICE: Record<InstrumentId, Record<'low' | 'high', string>> = {
  gaita: { low: 'Baixa. Relaxe a boca e use menos ar.', high: 'Alta. Encha um pouco mais o sopro.' },
  flauta: { low: 'Baixa. Sopre um pouco mais firme.', high: 'Alta. Alivie o sopro.' },
  escaleta: { low: 'Baixa. Use menos ar.', high: 'Alta. Encha um pouco mais o sopro.' },
}
export const advice = (inst: InstrumentId, pitch: Pitch) => (pitch === 'ok' ? 'Afinada.' : ADVICE[inst][pitch])

/** Um ponto do traço: quando, e quanto a nota estava fora. */
export interface TracePoint {
  at: number
  cents: number
}

export interface LongNote {
  midi: number
  from: number
  /** Última vez em que soou. */
  to: number
  trace: TracePoint[]
}

/** Uma falha de leitura mais curta que isto não termina a nota. */
const GAP = 0.25
/** O ataque sempre passa da altura: não conta para a firmeza. */
const ATTACK = 0.35

/** Acompanha uma nota só. Devolve a que está soando e, quando ela acaba, a que terminou. Tempo em segundos. */
export function hold(note: LongNote | null, now: number, midi: number | null, cents: number): { note: LongNote | null; ended: LongNote | null } {
  if (note && (midi === note.midi || midi === null) && now - note.to <= GAP) {
    return { note: midi === null ? note : { ...note, to: now, trace: [...note.trace, { at: now, cents }] }, ended: null }
  }
  return { note: midi === null ? null : { midi, from: now, to: now, trace: [{ at: now, cents }] }, ended: note }
}

export const lengthOf = (n: LongNote) => n.to - n.from

/** Quanto a nota balançou em volta da altura dela, em centésimos de semitom: metade do vão em que passou quase todo o tempo. */
export function wobble(n: LongNote): number | null {
  const steady = n.trace.filter((p) => p.at - n.from > ATTACK).map((p) => p.cents).sort((a, b) => a - b)
  if (steady.length < 8) return null
  const at = (share: number) => steady[Math.round((steady.length - 1) * share)]!
  return Math.round((at(0.95) - at(0.05)) / 2)
}

/** Altura em torno da qual a nota se firmou, no primeiro segundo. O traço mede a firmeza do sopro, não a afinação do instrumento. */
export function centreOf(n: LongNote): number {
  const early = n.trace.filter((p) => p.at - n.from <= ATTACK + 0.8)
  const settled = early.filter((p) => p.at - n.from > ATTACK)
  const list = (settled.length ? settled : early).map((p) => p.cents).sort((a, b) => a - b)
  return list[list.length >> 1] ?? 0
}

/** O que dizer da nota que terminou. */
export function verdictOf(seconds: number, swing: number | null): string {
  if (swing === null || seconds < 2) return 'Curta. Encha a barriga de ar e tente de novo.'
  if (swing <= 5) return 'Firme como um fio.'
  if (swing <= 12) return 'Quase lisa. Solte o ar sempre igual.'
  return 'Balançou. Menos força e mais apoio na barriga.'
}
