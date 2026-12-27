interface Plan {
  window: Float64Array
  order: Uint32Array
  cos: Float64Array
  sin: Float64Array
  re: Float64Array
  im: Float64Array
}

const plans = new Map<number, Plan>()

function planFor(n: number): Plan {
  let plan = plans.get(n)
  if (plan) return plan
  const bits = Math.log2(n)
  if (!Number.isInteger(bits)) throw new Error('O tamanho da janela precisa ser potência de 2')
  plan = {
    window: Float64Array.from({ length: n }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n)),
    order: new Uint32Array(n),
    cos: Float64Array.from({ length: n / 2 }, (_, i) => Math.cos((2 * Math.PI * i) / n)),
    sin: Float64Array.from({ length: n / 2 }, (_, i) => -Math.sin((2 * Math.PI * i) / n)),
    re: new Float64Array(n),
    im: new Float64Array(n),
  }
  for (let i = 1; i < n; i++) plan.order[i] = (plan.order[i >> 1]! >> 1) | (i & 1 ? n >> 1 : 0)
  plans.set(n, plan)
  return plan
}

/** Magnitude em dB de uma janela de tamanho potência de 2 (FFT radix-2). */
export function spectrumDb(samples: Float32Array): Float32Array {
  const n = samples.length
  const { window, order, cos, sin, re, im } = planFor(n)
  for (let i = 0; i < n; i++) re[order[i]!] = samples[i]! * window[i]!
  im.fill(0)
  for (let half = 1; half < n; half *= 2) {
    const stride = n / (half * 2)
    for (let start = 0; start < n; start += half * 2) {
      for (let k = 0; k < half; k++) {
        const wRe = cos[k * stride]!
        const wIm = sin[k * stride]!
        const a = start + k
        const b = a + half
        const oRe = re[b]! * wRe - im[b]! * wIm
        const oIm = re[b]! * wIm + im[b]! * wRe
        re[b] = re[a]! - oRe
        im[b] = im[a]! - oIm
        re[a] = re[a]! + oRe
        im[a] = im[a]! + oIm
      }
    }
  }
  const db = new Float32Array(n / 2)
  for (let i = 0; i < db.length; i++) db[i] = 10 * Math.log10(re[i]! ** 2 + im[i]! ** 2 + 1e-12)
  return db
}

export interface Peak {
  freq: number
  db: number
}

/** Picos que se destacam do ruído, do mais grave ao mais agudo. */
export function findPeaks(db: Float32Array, sampleRate: number): Peak[] {
  const binHz = sampleRate / (db.length * 2)
  const band = db.subarray(Math.ceil(120 / binHz), Math.floor(8000 / binHz))
  const median = band.toSorted()[band.length >> 1]!
  let loudest = -Infinity
  for (const v of band) if (v > loudest) loudest = v
  const floor = Math.max(median + 22, loudest - 45)

  const peaks: Peak[] = []
  for (let i = Math.ceil(120 / binHz); i < db.length - 1; i++) {
    const [left, mid, right] = [db[i - 1]!, db[i]!, db[i + 1]!]
    if (mid <= floor || mid < left || mid <= right) continue
    // Interpolação parabólica: precisão melhor que a largura de uma faixa.
    const shift = (0.5 * (left - right)) / (left - 2 * mid + right)
    peaks.push({ freq: (i + shift) * binHz, db: mid })
  }
  return peaks
}

/** Peso de cada harmônico ao conferir se a nota candidata existe mesmo. */
const HARMONIC_WEIGHT = [1, 0.7, 0.5, 0.4, 0.3]
/** A nota mais grave das 7 gaitas é o Sol de 196 Hz; a folga cobre a afinação. */
const HARP_HZ: [number, number] = [180, 3300]

export interface Voice {
  freq: number
  /** De 0 a 1: quanto do som esta nota explica e quantos harmônicos dela aparecem. */
  score: number
  /** Energia dos harmônicos desta nota. */
  energy: number
}

const power = (p: Peak) => 10 ** (p.db / 10)
// Compressão: um harmônico muito forte não pode decidir sozinho.
const loudness = (p: Peak) => 10 ** (p.db / 40)

/** Harmônicos mais fracos que isto, em dB, podem ser só ruído. */
const FAINT_DB = 30

function rate(freq: number, peaks: Peak[], total: number, loudest: number, binHz: number): Voice {
  const found = HARMONIC_WEIGHT.map(() => false)
  let explained = 0
  let energy = 0
  let fundamental = 0
  let all = 0
  let sum = 0
  let weight = 0
  for (const p of peaks) {
    all += power(p)
    const k = Math.round(p.freq / freq)
    if (k < 1 || Math.abs(p.freq - k * freq) > Math.max(binHz * 0.6, k * freq * 0.012)) continue
    explained += loudness(p)
    energy += power(p)
    if (k === 1) fundamental += power(p)
    if (k <= found.length && p.db > loudest - FAINT_DB) found[k - 1] = true
    sum += (p.freq / k) * loudness(p) * k
    weight += loudness(p) * k
  }
  let support = 0
  let possible = 0
  HARMONIC_WEIGHT.forEach((w, i) => {
    if (freq * (i + 1) > 8000) return
    possible += w
    if (found[i]) support += w
  })
  // Notas agudas e suaves quase não têm harmônicos: aí basta a fundamental dominar.
  const presence = Math.max(support / possible, (0.9 * fundamental) / all)
  return { freq: weight ? sum / weight : freq, score: (explained / total) * presence, energy }
}

/**
 * Nota que melhor explica os picos. As candidatas saem dos próprios picos
 * (cada um pode ser do 1º ao 5º harmônico), então funciona mesmo com
 * graves cortados pelo microfone, ruído e um furo vizinho soando fraco.
 */
export function bestVoice(peaks: Peak[], binHz: number, [low, high] = HARP_HZ): Voice | null {
  const total = peaks.reduce((n, p) => n + loudness(p), 0)
  const strongest = peaks.toSorted((a, b) => b.db - a.db).slice(0, 6)
  const loudest = strongest[0]?.db ?? 0
  let best: Voice | null = null
  for (const p of strongest) {
    for (const k of [1, 2, 3, 4, 5]) {
      const freq = p.freq / k
      if (freq < low || freq > high) continue
      const voice = rate(freq, peaks, total, loudest, binHz)
      if (!best || voice.score > best.score) best = voice
    }
  }
  return best
}

/** Segunda nota, procurada no que a primeira não explica. */
export function secondVoice(first: Voice, peaks: Peak[], binHz: number): Voice | null {
  const rest = peaks.filter((p) => {
    const k = Math.max(1, Math.round(p.freq / first.freq))
    return Math.abs(p.freq - k * first.freq) > Math.max(binHz * 0.6, k * first.freq * 0.012)
  })
  return rest.length ? bestVoice(rest, binHz) : null
}
