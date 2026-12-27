import { midiToFreq } from '../src/music/notes.ts'

export interface Tone {
  midi: number
  gain?: number
  cents?: number
}

/** Pseudoaleatório com semente, para os testes serem repetíveis. */
export function random(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x6d2b79f5) >>> 0
    return ((s ^ (s >>> 12)) >>> 0) / 2 ** 32
  }
}

export interface Timbre {
  /** Expoente de queda dos harmônicos: menor é mais brilhante. */
  rolloff: number
  /** Ganho da fundamental: celulares captam menos graves. */
  fundamental: number
  breath: number
}

export const TIMBRES: Record<string, Timbre> = {
  redondo: { rolloff: 1.4, fundamental: 1, breath: 0.01 },
  brilhante: { rolloff: 0.7, fundamental: 1, breath: 0.02 },
  'celular sem graves': { rolloff: 0.9, fundamental: 0.35, breath: 0.03 },
}

/** Som de palheta: harmônicos, leve vibração da afinação e ruído de ar. */
export function reed(tones: Tone[], seconds: number, sampleRate: number, timbre: Timbre, seed = 1): Float32Array {
  const rand = random(seed)
  const out = new Float32Array(Math.round(seconds * sampleRate))
  for (const { midi, gain = 1, cents = 0 } of tones) {
    const freq = midiToFreq(midi + cents / 100)
    const partials = []
    for (let k = 1; k <= 14 && k * freq < sampleRate * 0.45; k++) {
      const amp = k ** -timbre.rolloff * (k === 1 ? timbre.fundamental : 0.6 + 0.8 * rand())
      partials.push({ k, amp, phase: rand() * 2 * Math.PI })
    }
    const norm = Math.hypot(...partials.map((p) => p.amp))
    let angle = 0
    for (let i = 0; i < out.length; i++) {
      const t = i / sampleRate
      angle += (2 * Math.PI * freq * (1 + 0.0015 * Math.sin(2 * Math.PI * 5 * t))) / sampleRate
      let v = 0
      for (const p of partials) v += p.amp * Math.sin(p.k * angle + p.phase)
      out[i]! += (0.12 * gain * v) / norm
    }
  }
  const fade = 0.04 * sampleRate
  for (let i = 0; i < out.length; i++) {
    const env = Math.min(1, i / fade, (out.length - i) / fade)
    out[i] = (out[i]! + (rand() * 2 - 1) * 0.12 * timbre.breath) * env
  }
  return out
}
