import { HOP, LOW_HZ, lookAt, prepare, reach } from '../audio/contour.ts'

/** Um instante da voz: a altura contínua, sem arredondar para nota nenhuma, e o volume. */
export interface Point {
  /** Segundos. */
  at: number
  /** Semitons MIDI com fração; null quando não há nota. */
  midi: number | null
  /** Volume RMS. */
  level: number
}

/** O volume medido mais de perto, para ver a língua cortar o ar. */
export interface Puff {
  at: number
  level: number
}

/** Segundos entre medidas finas de volume. */
export const PUFF = 0.005
/** Curta o bastante para não borrar um toque de língua, longa o bastante para um Fá grave não tremer. */
const PUFF_SPAN = 0.012
/** O filtro de graves precisa deste tanto de som para se acertar, em segundos. */
const SETTLE = 0.025
/** Certeza mínima de que o som se repete. Abaixo disto é sopro, consoante ou sala. */
const SURE = 0.16
/** Uma falha mais curta que isto não faz a voz esquecer onde estava. */
const MEMORY = 0.09

export class VoiceLine {
  /** Só alturas aqui dentro interessam. O bend procura perto do furo; o resto, no instrumento inteiro. */
  range: [low: number, high: number]
  private rate: number
  private factor: number
  private gate: number
  private zero: number
  private raw = new Float32Array(0)
  /** Posição da primeira amostra guardada, desde o começo. */
  private from = 0
  private frame = 0
  private puff = 0
  private last: { at: number; midi: number } | null = null

  /** `zero` é a hora da primeira amostra. */
  constructor(rate: number, gate: number, range: [number, number], zero = 0) {
    this.rate = rate
    this.factor = Math.max(1, Math.round(rate / 24000))
    this.gate = gate
    this.range = range
    this.zero = zero
  }

  /** Recebe o som na ordem, em pedaços de qualquer tamanho. Devolve o que já deu para medir. */
  push(block: Float32Array): { points: Point[]; puffs: Puff[] } {
    const joined = new Float32Array(this.raw.length + block.length)
    joined.set(this.raw)
    joined.set(block, this.raw.length)
    this.raw = joined
    const out = this.rate / this.factor
    const need = reach(out)
    const base = this.from / this.factor
    // As últimas amostras ainda esperam o fim do filtro.
    const ready = base + Math.floor(joined.length / this.factor) - 8
    const points: Point[] = []
    const puffs: Puff[] = []
    const frameAt = () => Math.round(this.frame * HOP * out)
    const puffAt = () => Math.round(this.puff * PUFF * out)
    const wide = Math.round(PUFF_SPAN * out)
    if (frameAt() + need <= ready || puffAt() + wide <= ready) {
      const sound = prepare(joined, this.rate)
      const scratch = new Float64Array(Math.ceil(out / LOW_HZ) + 2)
      for (; frameAt() + need <= ready; this.frame++) {
        const look = lookAt(sound, frameAt() - base, scratch)
        const at = frameAt() / out + 0.016
        points.push({ at: this.zero + at, midi: this.choose(look.guesses, look.level, at), level: look.level })
      }
      for (; puffAt() + wide <= ready; this.puff++) {
        const s = puffAt() - base
        let sum = 0
        for (let i = s; i < s + wide; i++) sum += sound.samples[i]! ** 2
        puffs.push({ at: this.zero + puffAt() / out + PUFF_SPAN / 2, level: Math.sqrt(sum / wide) })
      }
    }
    const keep = Math.max(this.from, (Math.min(frameAt(), puffAt()) - Math.round(SETTLE * out)) * this.factor)
    this.raw = joined.slice(keep - this.from)
    this.from = keep
    return { points, puffs }
  }

  /** A altura mais provável, com preferência por continuar de onde estava: um salto de oitava costuma ser erro. */
  private choose(guesses: { midi: number; p: number }[], level: number, at: number): number | null {
    if (this.last && at - this.last.at > MEMORY) this.last = null
    if (level < this.gate) return null
    let best: { midi: number; p: number } | null = null
    let top = 0
    for (const g of guesses) {
      if (g.midi < this.range[0] || g.midi > this.range[1]) continue
      const score = g.p + (this.last && Math.abs(g.midi - this.last.midi) < 1.2 ? 0.35 : 0)
      if (score > top) [top, best] = [score, g]
    }
    if (!best || best.p < SURE) return null
    this.last = { at, midi: best.midi }
    return best.midi
  }
}

/** O volume em decibéis. */
export const db = (level: number) => 20 * Math.log10(Math.max(level, 1e-6))

/** Silêncio mais longo que isto acaba a nota, em segundos. */
export const REST = 0.28

/** Junta os instantes de um fôlego só e avisa quando ele acaba. */
export class Breath {
  /** O fôlego de agora. Vazio no silêncio. */
  points: Point[] = []
  private heardAt = 0

  /** Devolve o fôlego que terminou, sem o silêncio do fim. */
  push(p: Point): Point[] | null {
    if (p.midi !== null) this.heardAt = p.at
    else if (!this.points.length) return null
    this.points.push(p)
    if (p.midi !== null || p.at - this.heardAt < REST) return null
    const done = this.points.slice(0, this.points.findLastIndex((q) => q.midi !== null) + 1)
    this.points = []
    return done
  }

  clear() {
    this.points = []
  }
}

/** O valor do meio. */
export const middle = (list: number[]): number => list.toSorted((a, b) => a - b)[list.length >> 1] ?? 0
export const mean = (list: number[]): number => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : 0)
/** Quanto os valores se espalham em volta da média. */
export const spread = (list: number[]): number => {
  const m = mean(list)
  return Math.sqrt(mean(list.map((v) => (v - m) ** 2)))
}
