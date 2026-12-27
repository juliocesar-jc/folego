import { buildHarp, type HarpKey, type HarpNote } from '../../src/music/harmonica.ts'
import { midiToFreq } from '../../src/music/notes.ts'
import { random } from '../synth.ts'

/** Condições de um microfone e uma sala de verdade, sorteadas a cada nota. */
export interface Condition {
  /** Corte de graves do microfone, em Hz (queda de 12 dB por oitava). */
  micCut: number
  /** Relação entre o som e o ruído de fundo, em dB. */
  snr: number
  /** Volume do furo vizinho que vaza, em dB (muito negativo: nenhum). */
  leak: number
  reverb: number
  /** Zumbido da rede elétrica e ventoinha. */
  hum: boolean
}

export const CONDITIONS: Record<string, Condition> = {
  'sala calma': { micCut: 80, snr: 40, leak: -60, reverb: 0.1, hum: false },
  'microfone sem graves': { micCut: 500, snr: 35, leak: -60, reverb: 0.2, hum: false },
  'sala com ruído e zumbido': { micCut: 150, snr: 18, leak: -60, reverb: 0.25, hum: true },
  'vizinho vazando': { micCut: 250, snr: 30, leak: -17, reverb: 0.2, hum: false },
  'vizinho vazando mais': { micCut: 250, snr: 30, leak: -12, reverb: 0.2, hum: false },
  'ruído forte': { micCut: 300, snr: 10, leak: -60, reverb: 0.3, hum: true },
  'dois furos de verdade': { micCut: 250, snr: 30, leak: -3, reverb: 0.2, hum: false },
  'tudo junto': { micCut: 400, snr: 20, leak: -18, reverb: 0.35, hum: true },
}

export function scene(key: HarpKey, note: HarpNote, c: Condition, seed: number, rate = 48000, seconds = 0.7) {
  const near = buildHarp(key).notes.filter((m) => m.dir === note.dir && Math.abs(m.hole - note.hole) === 1)
  return room('palheta', note.midi, near.map((m) => m.midi), c, seed, rate, seconds)
}

/** Uma nota em uma sala. `near` são as vizinhas que podem vazar. */
export function room(timbre: 'palheta' | 'flauta', midi: number, near: number[], c: Condition, seed: number, rate = 48000, seconds = 0.7) {
  const rand = random(seed)
  const n = Math.round(seconds * rate)
  const out = new Float32Array(n)
  const cut = (f: number) => 1 / (1 + (c.micCut / f) ** 2)

  const add = (midi: number, gain: number) => {
    // Iniciante costuma puxar a afinação para baixo; o ataque também começa grave.
    const cents = -35 + 55 * rand()
    const f0 = midiToFreq(midi + cents / 100)
    // Palheta livre: os primeiros harmônicos têm força parecida, com vales sorteados.
    const roll = 0.5 + 0.9 * rand()
    const partials = Array.from({ length: 24 }, (_, i) => i + 1)
      .filter((k) => k * f0 < Math.min(rate / 2, 14000))
      // Flauta: quase só a fundamental, com um pouco do 2º e do 3º harmônicos.
      .map((k) => ({ k, a: (timbre === 'flauta' ? (k === 1 ? 1 : k ** -2.2 * 2 * rand()) : k ** -roll * (0.25 + 1.2 * rand())) * cut(k * f0), p: rand() * 6.283 }))
    const norm = Math.hypot(...partials.map((p) => p.a)) || 1
    let angle = 0
    for (let i = 0; i < n; i++) {
      const t = i / rate
      const drift = 1 - 0.012 * Math.exp(-t / 0.05) + 0.002 * Math.sin(6.283 * 5.5 * t)
      angle += (6.283185 * f0 * drift) / rate
      const env = Math.min(1, t / 0.05, (seconds - t) / 0.05) * (1 + 0.15 * Math.sin(6.283 * 5.5 * t))
      let v = 0
      for (const p of partials) v += p.a * Math.sin(p.k * angle + p.p)
      out[i]! += (gain * env * v) / norm
    }
  }
  add(midi, 1)
  if (c.leak > -50 && near.length) add(near[Math.floor(rand() * near.length)]!, 10 ** (c.leak / 20))

  // Sala: alguns ecos curtos.
  for (const ms of [23, 37, 61, 89]) {
    const d = Math.round((ms / 1000) * rate)
    for (let i = n - 1; i >= d; i--) out[i]! += c.reverb * out[i - d]! * (ms % 2 ? -1 : 1) * 0.6
  }
  const amp = 10 ** (-c.snr / 20)
  let brown = 0
  for (let i = 0; i < n; i++) {
    const white = rand() * 2 - 1
    brown = 0.97 * brown + 0.25 * white
    let hiss = amp * (0.6 * white + brown)
    if (c.hum) for (const [h, a] of [[120, 1], [180, 0.7], [240, 0.5]] as const) hiss += amp * a * Math.sin((6.283185 * h * i) / rate)
    out[i] = 0.05 * (out[i]! + hiss)
  }
  return out
}
