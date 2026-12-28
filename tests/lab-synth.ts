import { midiToFreq } from '../src/music/notes.ts'
import { random, TIMBRES, type Timbre } from './synth.ts'

export interface Shape {
  seconds: number
  /** Altura e força em cada instante. */
  midi: (t: number) => number
  gain?: (t: number) => number
  timbre?: Timbre
  /** Ruído da sala, relativo à nota: 0,05 é uma sala com ventilador. */
  noise?: number
  /** Segundos de reverberação. */
  echo?: number
  /** Horas em que o clique do metrônomo vaza da caixa de som. */
  clicks?: number[]
  click?: number
  seed?: number
}

/** Palheta com altura e força desenhadas à mão, para saber de antemão o que a medida tem de dizer. */
export function shaped(rate: number, { seconds, midi, gain = () => 1, timbre = TIMBRES['celular sem graves']!, noise = 0.01, echo = 0, clicks = [], click = 0.5, seed = 1 }: Shape): Float32Array {
  const rand = random(seed)
  const out = new Float32Array(Math.round(seconds * rate))
  const parts = Array.from({ length: 12 }, (_, i) => ({ k: i + 1, amp: (i + 1) ** -timbre.rolloff * (i ? 0.6 + 0.8 * rand() : timbre.fundamental), phase: rand() * 6.28 }))
  const norm = Math.hypot(...parts.map((p) => p.amp))
  let angle = 0
  let brown = 0
  for (let i = 0; i < out.length; i++) {
    const t = i / rate
    const hz = midiToFreq(midi(t))
    angle += (2 * Math.PI * hz) / rate
    const force = gain(t)
    let v = 0
    if (force > 0) for (const p of parts) if (p.k * hz < rate * 0.45) v += p.amp * Math.sin(p.k * angle + p.phase)
    // Ruído de sala: mais grave que agudo, com um fio de zumbido da rede.
    brown += (rand() * 2 - 1 - brown) * 0.2
    out[i] = 0.12 * ((force * v) / norm + force * timbre.breath * (rand() * 2 - 1) + noise * (2.4 * brown + 0.5 * (rand() * 2 - 1) + 0.6 * Math.sin(2 * Math.PI * 60 * t)))
  }
  for (const at of clicks) {
    for (let i = 0; i < 0.05 * rate; i++) {
      const j = Math.round(at * rate) + i
      const t = i / rate
      if (j >= 0 && j < out.length) out[j]! += 0.12 * click * Math.exp(-t * 110) * (Math.sin(2 * Math.PI * 1300 * t) + 0.5 * Math.sin(2 * Math.PI * 2730 * t) + 0.4 * (rand() * 2 - 1))
    }
  }
  if (echo) {
    const dry = out.slice()
    for (const ms of [23.1, 29.7, 37.3, 41.9]) {
      const lag = Math.round((ms / 1000) * rate)
      const keep = 10 ** ((-3 * lag) / rate / echo)
      const line = new Float32Array(out.length)
      for (let i = lag; i < out.length; i++) {
        line[i] = (dry[i - lag]! + line[i - lag]!) * keep
        out[i]! += line[i]! * 0.12
      }
    }
  }
  return out
}

/** Notas repetidas: cada uma começa na hora dada e soa por `long` segundos. A língua sobe rápido e desce rápido. */
export function tongued(starts: number[], long: number | ((i: number) => number), force: (i: number) => number = () => 1, floor = 0): (t: number) => number {
  const size = (i: number) => (typeof long === 'number' ? long : long(i))
  return (t) => {
    let v = 0
    starts.forEach((s, i) => {
      const [up, down] = [(t - s) / 0.012, (s + size(i) - t) / 0.014]
      if (up > 0 && down > 0) v = Math.max(v, force(i) * Math.min(1, up, down))
    })
    const [first, last] = [starts[0]!, starts.at(-1)! + size(starts.length - 1)]
    // Língua macia: o ar não chega a parar entre as notas.
    return t > first && t < last ? Math.max(v, floor) : v
  }
}
