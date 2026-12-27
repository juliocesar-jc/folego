import { midiToFreq } from '../src/music/notes.ts'
import { random } from './synth.ts'

/** Uma nota a cantar: altura e tempo em segundos. */
export interface Sing {
  midi: number
  from: number
  to: number
}

export interface Singer {
  /** Fonte: "voz" tem formantes, "assobio" é quase um seno, "corda" decai. */
  kind: 'voz' | 'assobio' | 'corda'
  /** Sílaba que separa as notas: "da" corta, "la" só abaixa, "mm" quase não separa. */
  syllable: 'da' | 'la' | 'mm'
  /** Vibrato, em cents para cada lado. */
  vibrato: number
  /** Segundos deslizando de uma nota para a outra. */
  glide: number
  /** Afinação de quem canta: desvio fixo, erro por nota e o quanto escorrega até o fim, em cents. */
  tuning: number
  error: number
  drift: number
  /** Ruído de fundo e de sopro, relativos à voz. */
  noise: number
  breath: number
  /** Segundos de reverberação. Zero é sem sala. */
  room: number
  /** Celular: corta graves e agudos. */
  phone: boolean
  /** De 0 a 1: volume e altura tremem, sílabas saem com força desigual, o fim da nota cai. */
  human: number
}

export const CLEAN: Singer = { kind: 'voz', syllable: 'da', vibrato: 0, glide: 0.04, tuning: 0, error: 0, drift: 0, noise: 0.002, breath: 0.02, room: 0, phone: false, human: 0 }

/** Formantes de cinco vogais, em Hz. */
const VOWELS = [[750, 1200, 2600], [500, 900, 2500], [450, 1900, 2600], [320, 800, 2400], [300, 2200, 2900]]

/** Voz sintética: pulso glotal com formantes, vibrato, deslize, consoante, sopro, sala e microfone de celular. */
export function sing(notes: Sing[], who: Singer, rate: number, seed = 1): Float32Array {
  const rand = random(seed)
  const gauss = () => Math.sqrt(-2 * Math.log(rand() + 1e-9)) * Math.cos(2 * Math.PI * rand())
  const total = notes.at(-1)!.to + 0.6
  const out = new Float32Array(Math.round(total * rate))
  const pitch = notes.map((n, i) => n.midi + (who.tuning + gauss() * who.error + (who.drift * i) / Math.max(1, notes.length - 1)) / 100)
  const vowels = notes.map(() => VOWELS[Math.floor(rand() * VOWELS.length)]!)
  const rateV = 5 + rand() * 1.4
  const phaseV = rand() * 6
  const phases = Array.from({ length: 40 }, () => rand() * 2 * Math.PI)
  // Cada nota sai de um jeito: força da sílaba, entrada de baixo e queda no fim.
  const attack = notes.map(() => 1 - who.human * 0.75 * rand())
  const scoop = notes.map(() => 1 + who.human * (rand() * 1.6 - 0.8))
  const fall = notes.map(() => who.human * Math.max(0, rand() * 2 - 1) * 1.2)
  // Gente de verdade ataca até um semitom e meio abaixo e leva até 0,2 s para chegar (medido em gravação amadora CC0).
  const slow = notes.map(() => (rand() < 0.35 ? 0.08 + 0.12 * rand() : 0))
  const under = notes.map(() => 0.6 + 0.9 * rand())
  const force = notes.map(() => 10 ** ((who.human * gauss() * 2) / 20))
  let flutter = 0
  let shake = 0
  let phase = 0
  let wander = 0
  let air = 0
  let amp = 0
  let k = 0
  for (let i = 0; i < out.length; i++) {
    const t = i / rate
    while (k < notes.length - 1 && t >= notes[k + 1]!.from - who.glide / 2) k++
    const n = notes[k]!
    const into = t - n.from
    const joined = k > 0 && n.from - notes[k - 1]!.to < 0.12
    // Deslize vindo da nota anterior; depois de um silêncio, a voz entra de baixo.
    let midi = pitch[k]!
    const start = joined ? pitch[k - 1]! : pitch[k]! - (who.kind === 'corda' ? 0 : 1.1 * scoop[k]!)
    const x = Math.min(1, Math.max(0, (into + who.glide / 2) / Math.max(0.001, who.glide + (joined ? 0 : 0.03))))
    midi = start + (midi - start) * (x * x * (3 - 2 * x))
    wander += (gauss() * 0.02 - wander) * 0.002
    const deep = Math.min(1, Math.max(0, (into - 0.18) / 0.2))
    midi += wander * 8 + (who.vibrato / 100) * deep * Math.sin(2 * Math.PI * rateV * t + phaseV)
    if (who.kind !== 'corda') {
      if (slow[k]! && into < slow[k]! && n.to - n.from > 0.25) midi -= who.human * under[k]! * (1 - Math.max(0, into) / slow[k]!) ** 0.6
      midi -= fall[k]! * Math.min(1, Math.max(0, (t - n.to + 0.09) / 0.09))
      flutter += (gauss() - flutter) * (14 / rate) * 6.28
      shake += (gauss() - shake) * (5 / rate) * 6.28
      midi += who.human * flutter * 3.4
    }
    const freq = midiToFreq(midi)
    phase += freq / rate
    let target = t >= n.from && t < n.to ? 1 : 0
    let burst = 0
    if (who.kind !== 'corda') {
      const hit = attack[k]!
      if (who.syllable === 'da' && into > -0.045 * hit && into < 0) target = 0
      if (who.syllable === 'da' && into > -0.02 && into < 0.012) burst = 0.35 * hit
      if (who.syllable === 'la' && into > -0.03 && into < 0.035) target *= 1 - 0.62 * hit
      if (who.syllable === 'mm' && into > -0.03 && into < 0.02) target *= 1 - 0.55 * hit
      target *= (0.75 + 0.25 * Math.min(1, into / 0.1)) * force[k]! * (1 + who.human * Math.max(-0.5, Math.min(0.6, shake * 9)))
    } else target = t >= n.from ? Math.exp(-into * 2.2) : 0
    amp += (target - amp) * (1 - Math.exp(-1 / (rate * (who.kind === 'corda' ? 0.004 : 0.012))))
    air += (rand() * 2 - 1 - air) * 0.5
    let v = 0
    if (amp > 1e-4) {
      if (who.kind === 'assobio') v = Math.sin(2 * Math.PI * phase) + 0.04 * Math.sin(4 * Math.PI * phase)
      else {
        const [f1, f2, f3] = who.syllable === 'mm' ? [280, 1100, 2300] : (vowels[k]! as [number, number, number])
        const dull = who.kind === 'corda' ? 1.3 : who.syllable === 'mm' ? 1.7 : 1
        let norm = 0
        for (let h = 1; h <= 30 && h * freq < Math.min(6500, rate * 0.45); h++) {
          const f = h * freq
          const ring = who.kind === 'corda' ? 1 : 0.12 + 1 / (1 + ((f - f1!) / 110) ** 2) + 0.6 / (1 + ((f - f2!) / 140) ** 2) + 0.3 / (1 + ((f - f3!) / 200) ** 2)
          const a = h ** -dull * ring
          v += a * Math.sin(2 * Math.PI * h * phase + phases[h]!)
          norm += a * a
        }
        // Vogal muda o volume também: na voz de verdade a normalização é só parcial.
        v /= Math.sqrt(norm / 2) ** (1 - 0.4 * who.human) * 1.4
      }
    }
    out[i] = 0.16 * (amp * (v + who.breath * 3 * air) + burst * (rand() * 2 - 1)) + 0.16 * who.noise * (rand() * 2 - 1) * 1.7
  }
  // Respiração antes das frases.
  for (let i = 1; i < notes.length; i++) {
    const gap = notes[i]!.from - notes[i - 1]!.to
    if (gap < 0.25 || who.breath < 0.03) continue
    const [a, b] = [notes[i - 1]!.to + gap * 0.25, notes[i]!.from - gap * 0.15].map((t) => Math.round(t * rate)) as [number, number]
    let s = 0
    for (let j = a; j < b; j++) {
      s += ((rand() * 2 - 1) - s) * 0.35
      out[j]! += 0.16 * 0.25 * s * Math.sin((Math.PI * (j - a)) / (b - a))
    }
  }
  if (who.room > 0) roomy(out, who.room, rate, rand)
  if (who.phone) phoneMic(out, rate)
  return out
}

/** Sala: ecos exponenciais com atrasos primos, de perda igual à do tempo pedido. */
function roomy(out: Float32Array, seconds: number, rate: number, rand: () => number) {
  const wet = new Float32Array(out.length)
  for (const ms of [23.1, 29.7, 37.3, 41.9, 53.3, 61.7]) {
    const lag = Math.round((ms * (0.95 + rand() * 0.1) * rate) / 1000)
    const keep = 10 ** ((-3 * lag) / rate / seconds)
    const line = new Float32Array(out.length)
    let dull = 0
    for (let i = 0; i < out.length; i++) {
      const old = i >= lag ? line[i - lag]! : 0
      dull += (old - dull) * 0.6
      line[i] = out[i]! + dull * keep
      wet[i]! += i >= lag ? old * 0.13 : 0
    }
  }
  for (let i = 0; i < out.length; i++) out[i]! += wet[i]!
}

function phoneMic(out: Float32Array, rate: number) {
  const hp = Math.exp((-2 * Math.PI * 280) / rate)
  const lp = 1 - Math.exp((-2 * Math.PI * 5000) / rate)
  let last = 0, high = 0, low = 0
  for (let i = 0; i < out.length; i++) {
    high = hp * (high + out[i]! - last)
    last = out[i]!
    low += (high - low) * lp
    out[i] = Math.max(-0.5, Math.min(0.5, low * 1.6))
  }
}
