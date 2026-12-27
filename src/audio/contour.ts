/**
 * Contorno de altura de uma voz só: canto, assobio ou qualquer instrumento melódico, de 65 a 4200 Hz.
 * Método pYIN (Mauch e Dixon, 2014), escrito do zero: cada quadro dá várias alturas possíveis,
 * e o caminho mais provável entre os quadros desfaz erros de oitava e ruído de consoante.
 */
export const LOW_HZ = 65
export const HIGH_HZ = 4200
/** Segundos entre quadros. */
export const HOP = 0.01
const SPAN = 0.032

export interface Frame {
  /** Altura em semitons MIDI, com fração; null quando não há voz. */
  midi: number | null
  /** Volume RMS. */
  level: number
  /** De 0 a 1: quanto o som se repete. Perto de 1 é nota limpa. */
  clarity: number
  /** Quanto o som tem de agudo: muda quando a boca muda de forma. */
  bright: number
}

export interface Guess {
  midi: number
  p: number
}

export interface Look {
  guesses: Guess[]
  level: number
  clarity: number
  bright: number
}

export interface Prepared {
  samples: Float32Array
  rate: number
}

/** Reduz a taxa para perto de 24 kHz, com filtro, e tira o ronco grave. Metade dos pontos, um quarto da conta. */
export function prepare(input: Float32Array, rate: number): Prepared {
  const factor = Math.max(1, Math.round(rate / 24000))
  let samples: Float32Array
  if (factor === 1) samples = Float32Array.from(input)
  else {
    const half = factor * 8
    const taps = Float32Array.from({ length: half * 2 + 1 }, (_, i) => {
      const x = (i - half) / factor
      const sinc = x === 0 ? 1 : Math.sin(Math.PI * x * 0.9) / (Math.PI * x * 0.9)
      return sinc * (0.5 + 0.5 * Math.cos((Math.PI * (i - half)) / (half + 1)))
    })
    const sum = taps.reduce((a, b) => a + b, 0)
    samples = new Float32Array(Math.floor(input.length / factor))
    for (let i = 0; i < samples.length; i++) {
      let v = 0
      const at = i * factor - half
      for (let k = Math.max(0, -at); k < taps.length && at + k < input.length; k++) v += input[at + k]! * taps[k]!
      samples[i] = v / sum
    }
  }
  const out = rate / factor
  const keep = Math.exp((-2 * Math.PI * 55) / out)
  let last = 0
  let low = 0
  for (let i = 0; i < samples.length; i++) {
    const x = samples[i]!
    low = keep * (low + x - last)
    last = x
    samples[i] = low
  }
  return { samples, rate: out }
}

/** Peso acumulado dos limiares do YIN: distribuição beta(2, 18), média 0,1. */
const TRUST = (() => {
  const cdf = new Float32Array(101)
  let sum = 0
  for (let i = 1; i <= 100; i++) {
    const x = (i - 0.5) / 100
    sum += x * (1 - x) ** 17
    cdf[i] = sum
  }
  return cdf.map((v) => v / sum)
})()
const trust = (d: number) => {
  const x = Math.max(0, Math.min(1, d)) * 100
  const i = Math.floor(x)
  return i >= 100 ? 1 : TRUST[i]! + (TRUST[i + 1]! - TRUST[i]!) * (x - i)
}

/** Amostras que um quadro precisa, a partir do seu começo. */
export const reach = (rate: number) => Math.round(SPAN * rate) + Math.ceil(rate / LOW_HZ) + 2

/** Alturas possíveis de um quadro que começa em `from`. */
export function lookAt({ samples, rate }: Prepared, from: number, scratch: Float64Array = new Float64Array(Math.ceil(rate / LOW_HZ) + 2)): Look {
  const size = Math.round(SPAN * rate)
  const top = Math.ceil(rate / LOW_HZ)
  const first = Math.max(2, Math.floor(rate / HIGH_HZ))
  let power = 0
  for (let i = 0; i < size; i++) power += samples[from + i]! ** 2
  const level = Math.sqrt(power / size)
  if (level < 1e-5) return { guesses: [], level, clarity: 0, bright: 0 }

  const diff = scratch
  let sum = 0
  const raw = new Float64Array(top + 2)
  for (let lag = 1; lag <= top + 1; lag++) {
    let d = 0
    for (let i = 0; i < size; i++) {
      const v = samples[from + i]! - samples[from + i + lag]!
      d += v * v
    }
    raw[lag] = d
    sum += d
    diff[lag] = sum > 0 ? (d * lag) / sum : 1
  }

  const guesses: Guess[] = []
  let before = 1
  let least = 1
  let deepest: { lag: number; d: number } | null = null
  const refined = (lag: number, row: Float64Array): [number, number] => {
    const [a, b, c] = [row[lag - 1]!, row[lag]!, row[lag + 1]!]
    const bend = a - 2 * b + c
    const shift = bend > 0 ? Math.max(-0.5, Math.min(0.5, (0.5 * (a - c)) / bend)) : 0
    return [lag + shift, Math.max(0, b - 0.25 * (a - c) * shift)]
  }
  const note = (lag: number) => {
    // Vários períodos dão uma medida mais fina: num assobio, um período tem só meia dúzia de amostras.
    let period = lag
    for (let k = 2; k <= 6 && k * period < top; k++) {
      const near = Math.round(k * period)
      let at = near
      for (const x of [near - 1, near + 1]) if (x > 1 && x <= top && raw[x]! < raw[at]!) at = x
      if (at <= 1 || at > top || raw[at - 1]! < raw[at]! || raw[at + 1]! < raw[at]!) break
      period = refined(at, raw)[0] / k
    }
    return 69 + 12 * Math.log2(rate / period / 440)
  }
  for (let lag = first; lag <= top; lag++) {
    if (diff[lag]! > diff[lag - 1]! || diff[lag]! >= diff[lag + 1]!) continue
    const [at, d] = refined(lag, diff)
    if (!deepest || d < deepest.d) deepest = { lag: at, d }
    if (d < before) {
      const p = trust(before) - trust(d)
      if (p > 0.01) guesses.push({ midi: note(at), p })
      before = d
    }
    least = Math.min(least, d)
  }
  // Nada passou no limiar: o melhor palpite ainda vale um pouco, para não furar uma nota rouca.
  if (deepest && before > 0) {
    const extra = 0.02 * trust(before)
    const midi = note(deepest.lag)
    const same = guesses.find((g) => Math.abs(g.midi - midi) < 0.3)
    if (same) same.p += extra
    else guesses.push({ midi, p: extra })
  }
  return { guesses, level, clarity: Math.max(0, 1 - least), bright: Math.sqrt(raw[1]! / power) }
}

/** Volume abaixo do qual é só o ambiente. */
export function gateOf(levels: number[]): number {
  const sorted = levels.toSorted((a, b) => a - b)
  const at = (q: number) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))] ?? 0
  const loud = at(0.95)
  // Quem canta sem parar não deixa silêncio para medir: por isso o teto.
  return Math.min(Math.max(at(0.08) * 2.2, loud * 0.025), loud * 0.12)
}

const TURN = 2.2
/** Trocar de altura custa pouco num deslize e muito num salto, que costuma ser erro de oitava. */
const leap = (a: number, b: number) => {
  const d = Math.abs(a - b)
  return d < 0.4 ? 0.3 * d : Math.min(7, 0.8 * d + (d > 3 ? 1.5 : 0))
}

/** O caminho mais provável por todos os quadros. */
export function track(looks: Look[], gate = gateOf(looks.map((l) => l.level))): Frame[] {
  interface Node { midi: number | null; cost: number; from: number }
  const rows: Node[][] = []
  let last: Node[] = [{ midi: null, cost: 0, from: 0 }]
  for (const { guesses, level } of looks) {
    const quiet = level < gate
    const heard = quiet ? 0 : guesses.reduce((n, g) => n + g.p, 0)
    const row: Node[] = []
    const add = (midi: number | null, own: number) => {
      let best = Infinity
      let from = 0
      last.forEach((n, i) => {
        const move = n.midi === null ? (midi === null ? 0 : TURN) : midi === null ? TURN : leap(n.midi, midi)
        if (n.cost + move < best) {
          best = n.cost + move
          from = i
        }
      })
      row.push({ midi, cost: best + own, from })
    }
    add(null, -Math.log(Math.max(0.03, 1 - 0.95 * heard)))
    if (!quiet) for (const g of guesses) add(g.midi, -Math.log(g.p + 1e-4))
    rows.push(row)
    last = row
  }
  const frames: Frame[] = looks.map(({ level, clarity, bright }) => ({ midi: null, level, clarity, bright }))
  let at = last.reduce((b, n, i) => (n.cost < last[b]!.cost ? i : b), 0)
  for (let i = rows.length - 1; i >= 0; i--) {
    const node = rows[i]![at]!
    frames[i]!.midi = node.midi
    at = node.from
  }
  return frames
}

/** Todos os quadros de uma gravação. */
export function contour(input: Float32Array, rate: number, onStep?: (done: number) => void): Frame[] {
  const ready = prepare(input, rate)
  const need = reach(ready.rate)
  const padded = new Float32Array(ready.samples.length + need)
  padded.set(ready.samples)
  const sound = { samples: padded, rate: ready.rate }
  const scratch = new Float64Array(Math.ceil(ready.rate / LOW_HZ) + 2)
  const count = Math.floor(ready.samples.length / (HOP * ready.rate))
  const looks: Look[] = []
  for (let i = 0; i < count; i++) {
    looks.push(lookAt(sound, Math.round(i * HOP * ready.rate), scratch))
    if (onStep && i % 200 === 0) onStep(i / count)
  }
  return track(looks)
}
