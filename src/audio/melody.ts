import { HOP, contour, gateOf, type Frame } from './contour.ts'

/** Uma nota cantada, já em semitom inteiro, com o tempo em segundos. */
export interface Sung {
  midi: number
  from: number
  to: number
}

/** O que a pessoa deve conferir numa nota incerta. */
export type Why = 'pitch' | 'split' | 'short' | 'weak'

/** Uma nota escutada, com o quanto dá para confiar nela. */
export interface Noted extends Sung {
  /** De 0 a 1. Abaixo de `DOUBT`, a tela pede para conferir. */
  sure: number
  /** A segunda altura mais provável. */
  other: number
  why: Why
}

/**
 * Com este corte, uma nota em cada cinco fica para conferir. Em vozes reais que não regularam o motor,
 * uma nota marcada está errada quase o dobro das vezes de uma não marcada: ajuda, mas não vê todo erro.
 */
export const DOUBT = 0.85

interface Rough {
  /** Altura medida, com fração. */
  pitch: number
  from: number
  to: number
  /** Quanto o som ficou perto da altura: 0 é péssimo, 1 é ótimo. */
  steady: number
  clarity: number
}

/** Por que não dá para confiar na leitura. */
export type Doubt = 'silence' | 'short' | 'mixed' | 'unsteady'

export interface Heard {
  notes: Noted[]
  /** De 0 a 1. Abaixo de 0,5 é melhor não entregar. */
  trust: number
  doubt: Doubt | null
  /** Desvio da afinação em relação ao Lá 440, em cents. */
  tuning: number
  /** Maior ou relativa menor mais provável: 0 é Dó. */
  key: number
}

const median = (v: number[]) => v.toSorted((a, b) => a - b)[v.length >> 1] ?? 0

const SHORTEST = 0.075
/** Custo de mudar de nota, em unidades de um quadro fora do lugar. */
const CHANGE = 12

/** Estados por semitom: a nota de quem desafina cai entre as teclas. */
const FINE = 3

/**
 * Corta o contorno em notas. Cada terço de semitom é um estado; ficar é de graça, trocar custa,
 * então vibrato, entrada de baixo para cima e deslize não viram notas.
 */
export function segment(frames: Frame[]): { state: number; from: number; to: number }[] {
  const heard = frames.flatMap((f) => (f.midi === null ? [] : [f.midi]))
  if (!heard.length) return []
  const low = Math.floor(Math.min(...heard)) - 1
  const size = (Math.ceil(Math.max(...heard)) - low + 2) * FINE
  const REST = size
  let cost = new Float64Array(size + 1).fill(4)
  cost[REST] = 0
  const back: Int16Array[] = []
  for (const f of frames) {
    let best = 0
    for (let s = 1; s <= size; s++) if (cost[s]! < cost[best]!) best = s
    const next = new Float64Array(size + 1)
    const row = new Int16Array(size + 1)
    for (let s = 0; s <= size; s++) {
      const move = cost[best]! + (s === REST ? 1.5 : best === REST ? 4 : CHANGE)
      const stay = cost[s]! <= move
      row[s] = stay ? s : best
      const own = f.midi === null ? (s === REST ? 0 : 0.7) : s === REST ? 1.3 : Math.min(2, 1.6 * (f.midi - low - s / FINE) ** 2)
      next[s] = (stay ? cost[s]! : move) + own
    }
    back.push(row)
    cost = next
  }
  let s = cost.indexOf(Math.min(...cost))
  const path = new Int16Array(frames.length)
  for (let i = frames.length - 1; i >= 0; i--) {
    path[i] = s
    s = back[i]![s]!
  }
  const out: { state: number; from: number; to: number }[] = []
  for (let i = 0; i < path.length; i++) {
    const last = out.at(-1)
    if (last && path[i] === path[i - 1]) last.to = i + 1
    else out.push({ state: path[i]!, from: i, to: i + 1 })
  }
  return out.filter((n) => n.state !== REST)
}

export interface Dip {
  at: number
  /** Onde o som volta. */
  on: number
  signs: number[]
}

/** Vales de volume dentro de uma nota, com os sinais que separam sílaba nova de tremor da voz. */
export function dipsOf(frames: Frame[], from: number, to: number): Dip[] {
  const level = Float64Array.from({ length: to - from }, (_, i) => 20 * Math.log10(frames[from + i]!.level + 1e-6))
  const db = (i: number) => level[Math.max(0, Math.min(level.length - 1, i - from))]!
  const soft = (i: number) => (db(i - 1) + db(i) * 2 + db(i + 1)) / 4
  const usual = median(frames.slice(from, to).map((f) => 1 - f.clarity))
  const middle = median([...level])
  const out: Dip[] = []
  for (let i = from + 5; i < to - 5; i++) {
    const here = soft(i)
    if (here > soft(i - 1) || here > soft(i + 1)) continue
    const side = (reach: number, way: number) => {
      let top = -Infinity
      for (let k = 2; k <= reach; k++) if (i + k * way >= from && i + k * way < to) top = Math.max(top, soft(i + k * way))
      return top - here
    }
    const [left, right] = [side(6, -1), side(6, 1)]
    const rough = Math.max(...[-2, -1, 0, 1, 2].map((k) => 1 - frames[i + k]!.clarity)) - usual
    const gone = [-2, -1, 0, 1, 2].filter((k) => frames[i + k]!.midi === null).length
    const tone = (a: number, b: number) => {
      let sum = 0
      for (let k = a; k <= b; k++) sum += Math.log(frames[Math.max(from, Math.min(to - 1, i + k))]!.bright + 1e-3)
      return sum / (b - a + 1)
    }
    const mouth = Math.abs(tone(4, 8) - tone(-8, -4))
    let on = i
    while (on < to - 1 && soft(on) < here + 0.4 * right) on++
    out.push({ at: i, on, signs: [Math.min(20, Math.min(left, right)), Math.min(12, side(4, 1)), Math.max(0, Math.min(0.5, rough)), gone / 5, Math.min(1.5, mouth), Math.max(-6, Math.min(12, middle - here))] })
  }
  return out
}

/** Pesos ajustados por regressão logística em vozes sintéticas (tests/bench/cantar.ts, conjunto "ajuste"). */
const SIGNS = [-0.26, 0.71, 15.5, 1.7, 7.2, 0.37]
const BIAS = -7.7
/** Corda dedilhada e piano só perdem volume: qualquer subida, em dB, é nota nova. */
const PLUCK = 2.3

/** O som só decai depois de cada ataque? Voz e sopro sobem e descem o tempo todo. */
const decays = (frames: Frame[]) => {
  const steps = frames.slice(1).flatMap((f, i) => (f.midi !== null && frames[i]!.midi !== null ? [f.level < frames[i]!.level] : []))
  return steps.filter(Boolean).length > steps.length * 0.72
}

/** A mesma nota cantada de novo: o volume afunda e volta, ou a voz some por um instante. */
function strikes(frames: Frame[], from: number, to: number, plucked: boolean): number[] {
  const cuts: number[] = []
  let last = from
  for (const { at, on, signs } of dipsOf(frames, from, to)) {
    const fresh = signs.reduce((n, x, i) => n + x * SIGNS[i]!, BIAS) > 0 || (plucked && signs[1]! > PLUCK)
    if (at - last < 7 || !fresh) continue
    cuts.push(on)
    last = on
  }
  return cuts
}

function measure(frames: Frame[], from: number, to: number): Rough | null {
  const span = to - from
  // O começo desliza e o fim cai: a altura de verdade está no meio.
  const inner = frames.slice(from + Math.floor(span * 0.15), to - Math.floor(span * 0.15))
  const pitches = inner.flatMap((f) => (f.midi === null ? [] : [f.midi]))
  if (!pitches.length) return null
  const pitch = median(pitches)
  const near = pitches.filter((p) => Math.abs(p - pitch) < 0.6).length / inner.length
  return { pitch, from: from * HOP, to: to * HOP, steady: near, clarity: inner.reduce((n, f) => n + f.clarity, 0) / inner.length }
}

const MAJOR = [0, 2, 4, 5, 7, 9, 11]

const GRID = 0.05
/** Semitons que a referência pode andar para cada lado, ao longo da música. */
const ROAM = 2

/**
 * Arredonda para semitons. Procura junto o tom e a referência de afinação, que pode escorregar devagar:
 * quem canta sozinho não parte do Lá 440 e costuma cair um pouco até o fim.
 */
function snapPitches(notes: Rough[]) {
  const size = Math.round((2 * ROAM) / GRID) + 1
  const weights = notes.map((n) => Math.min(0.6, n.to - n.from) * (0.3 + n.steady))
  const choose = (x: number, scale: boolean[]): [number, number] => {
    const [a, b] = [Math.floor(x), Math.floor(x) + 1]
    // Fora do tom só com a altura bem clara: quem desafina erra para o vizinho.
    const price = (m: number) => Math.min(4, ((x - m) / 0.27) ** 2) + (scale[((m % 12) + 12) % 12] ? 0 : 1.3)
    return price(a) <= price(b) ? [a, price(a)] : [b, price(b)]
  }
  let best: { cost: number; key: number; path: number[] } = { cost: Infinity, key: 0, path: [] }
  for (let key = 0; key < 12; key++) {
    const scale = Array.from({ length: 12 }, (_, i) => MAJOR.includes((i - key + 12) % 12))
    let cost = Float64Array.from({ length: size }, (_, i) => (Math.abs(i * GRID - ROAM) <= 0.5 ? 0 : Infinity))
    const back: Int16Array[] = []
    notes.forEach((n, i) => {
      const next = new Float64Array(size).fill(Infinity)
      const row = new Int16Array(size)
      for (let s = 0; s < size; s++) {
        for (let d = -3; d <= 3; d++) {
          const from = s + d
          if (from < 0 || from >= size) continue
          const c = cost[from]! + (d === 0 ? 0 : 0.1 + 0.25 * d * d)
          if (c < next[s]!) {
            next[s] = c
            row[s] = from
          }
        }
        next[s]! += choose(n.pitch - (s * GRID - ROAM), scale)[1] * weights[i]!
      }
      back.push(row)
      cost = next
    })
    const least = Math.min(...cost)
    if (least >= best.cost - 1e-9) continue
    const path: number[] = []
    let s = cost.indexOf(least)
    for (let i = notes.length - 1; i >= 0; i--) {
      path[i] = s
      s = back[i]![s]!
    }
    best = { cost: least, key, path }
  }
  const scale = Array.from({ length: 12 }, (_, i) => MAJOR.includes((i - best.key + 12) % 12))
  const offsets = best.path.map((s) => s * GRID - ROAM)
  /** A altura na afinação da pessoa, a nota escolhida, a segunda e o quanto a escolhida ganhou. */
  const picks = notes.map((n, i) => {
    const x = n.pitch - offsets[i]!
    const [midi, price] = choose(x, scale)
    const other = x >= midi ? midi + 1 : midi - 1
    const rival = Math.min(4, ((x - other) / 0.27) ** 2) + (scale[((other % 12) + 12) % 12] ? 0 : 1.3)
    return { midi, other, lead: Math.max(-4, Math.min(4, rival - price)) }
  })
  return { picks, tuning: Math.round((offsets.reduce((a, b) => a + b, 0) / notes.length) * 100), key: best.key }
}

/**
 * Confiança de cada nota: regressão logística sobre a metade ímpar do Vocadito, conferida na metade par.
 * O alvo era a nota estar no lugar e na altura que os dois anotadores escreveram.
 */
function judge(frames: Frame[], notes: Rough[], picks: { midi: number; other: number; lead: number }[]): Noted[] {
  return notes.map((n, i) => {
    const [from, to] = [Math.round(n.from / HOP), Math.round(n.to / HOP)]
    const { midi, other, lead } = picks[i]!
    const sorted = frames.slice(from, to).flatMap((f) => (f.midi === null ? [] : [f.midi])).toSorted((a, b) => a - b)
    const spread = Math.min(2, sorted.length ? sorted[(sorted.length * 3) >> 2]! - sorted[sorted.length >> 2]! : 0)
    const leap = Math.min(12, Math.max(i ? Math.abs(midi - picks[i - 1]!.midi) : 0, i + 1 < picks.length ? Math.abs(picks[i + 1]!.midi - midi) : 0)) / 12
    const touching = Number(i > 0 && n.from - notes[i - 1]!.to < 0.02) + Number(i + 1 < notes.length && notes[i + 1]!.from - n.to < 0.02)
    // O vale de volume que mais se pareceu com uma sílaba nova, sem chegar a cortar.
    const dip = Math.max(-10, ...dipsOf(frames, from, to).map((d) => d.signs.reduce((q, v, j) => q + v * SIGNS[j]!, BIAS))) / 5
    const z = 0.72 + 0.2 * lead + n.steady + 0.83 * n.clarity + 0.43 * Math.log(n.to - n.from) - 1.06 * spread - 1.11 * leap - 0.88 * touching - 0.44 * dip
    const why: Why = dip > -0.3 ? 'split' : n.to - n.from < 0.15 ? 'short' : lead < 1 || spread > 0.7 ? 'pitch' : 'weak'
    return { midi, from: n.from, to: n.to, sure: 1 / (1 + Math.exp(-z)), other, why }
  })
}

/** Contorno em notas. Também serve para o desenho ao vivo e para os testes. */
export function notesFrom(frames: Frame[]): Heard {
  const voiced = frames.filter((f) => f.midi !== null)
  const nothing = (doubt: Doubt): Heard => ({ notes: [], trust: 0, doubt, tuning: 0, key: 0 })
  // Numa banda há muito som e quase nenhum trecho com uma altura só.
  const gate = gateOf(frames.map((f) => f.level)) * 1.5
  const sounding = frames.filter((f) => f.level > gate).length
  const single = voiced.length / Math.max(1, sounding)
  const crowd = sounding * HOP > 3 && single < 0.3
  if (voiced.length < 15) return nothing(crowd ? 'mixed' : 'silence')
  const rough: Rough[] = []
  const plucked = decays(frames)
  for (const { from, to } of segment(frames)) {
    const cuts = [from, ...strikes(frames, from, to, plucked), to]
    for (let i = 0; i + 1 < cuts.length; i++) {
      const n = measure(frames, cuts[i]!, cuts[i + 1]!)
      if (n && n.to - n.from >= SHORTEST) rough.push(n)
    }
  }
  // Afinação escorregando pode partir uma nota longa em duas vizinhas: junta quando não houve ataque.
  const loudness = (n: Rough) => median(frames.slice(Math.round(n.from / HOP), Math.round(n.to / HOP)).map((f) => f.level))
  /** Quantos semitons a altura andou dentro do trecho. */
  const slide = (n: Rough) => {
    const p = frames.slice(Math.round(n.from / HOP), Math.round(n.to / HOP)).flatMap((f) => (f.midi === null ? [] : [f.midi]))
    return p.length < 4 ? 0 : Math.abs(p.at(-2)! - p[1]!)
  }
  const joined: Rough[] = []
  for (const n of rough) {
    const last = joined.at(-1)
    if (last && n.from - last.to < 0.015 && Math.abs(n.pitch - last.pitch) < 0.55) {
      const [a, b] = [last.to - last.from, n.to - n.from]
      const cut = Math.round(n.from / HOP)
      const dip = Math.min(...frames.slice(Math.max(0, cut - 3), cut + 3).map((f) => f.level))
      const loud = Math.max(...frames.slice(Math.max(0, cut - 10), cut + 10).map((f) => f.level))
      if (dip > loud * 0.6) {
        joined[joined.length - 1] = { ...last, to: n.to, pitch: (last.pitch * a + n.pitch * b) / (a + b), steady: Math.min(last.steady, n.steady) }
        continue
      }
    }
    // A voz cai ao soltar a nota, ou escorrega até a próxima: esse rabo curto não é nota nova.
    if (last && n.from - last.to < 0.015 && n.to - n.from < 0.15 && last.to - last.from > 0.15 && Math.abs(n.pitch - last.pitch) < 2.5 && ((slide(n) > 0.9 && !plucked && n.to - n.from < 0.12) || (n.to - n.from < 0.13 && Math.abs(n.pitch - last.pitch) < 1.5 && loudness(n) < loudness(last) * 0.75))) {
      joined[joined.length - 1] = { ...last, to: n.to }
      continue
    }
    joined.push(n)
  }
  // Entrada de baixo para cima: a voz ataca um pouco abaixo e sobe até a nota. O começo conta, a altura não.
  /** Nenhuma consoante nem queda de volume na emenda: é a mesma sílaba. */
  const tied = (at: number) => {
    const i = Math.round(at / HOP)
    const near = frames.slice(Math.max(0, i - 3), i + 4)
    const peak = (part: Frame[]) => Math.max(0, ...part.map((f) => f.level))
    return near.every((f) => f.midi !== null) && Math.min(...near.map((f) => f.level)) > 0.65 * Math.min(peak(frames.slice(Math.max(0, i - 8), i)), peak(frames.slice(i, i + 8)))
  }
  const scoops = new Set<Rough>()
  const settled: Rough[] = []
  joined.forEach((n, i) => {
    const next = joined[i + 1]
    const before = settled.at(-1)
    const span = n.to - n.from
    const waiting = before && before.to === n.from && scoops.has(before) ? before : null
    if (waiting) {
      settled[settled.length - 1] = { ...n, from: waiting.from }
      return
    }
    const p = frames.slice(Math.round(n.from / HOP), Math.round(n.to / HOP)).flatMap((f) => (f.midi === null ? [] : [f.midi]))
    const [a, b, end] = [p[p.length >> 2] ?? 0, p[(p.length * 3) >> 2] ?? 0, p.at(-1) ?? 0]
    const up = next ? next.pitch - n.pitch : 0
    const touching = next !== undefined && next.from - n.to < 0.025
    const rising = (span < 0.17 && end - Math.min(...p) > 0.25) || (span < 0.25 && b - a > 0.4)
    const rest = next ? next.to - next.from : 0
    const ornament = up > 0.4 && up < 2.8 && rest > span * 1.2 && (rising || (span < 0.26 && rest > span * 2.2 && tied(n.to)))
    // Oitava errada por um instante, no ataque.
    const slip = Math.abs(Math.abs(up) - 12) < 0.7 && span < 0.25
    if (!plucked && touching && (ornament || slip)) {
      const scoop = { ...n, to: next.from }
      scoops.add(scoop)
      settled.push(scoop)
      return
    }
    // Sobra de ar no fim da frase, colada na nota e seguida de silêncio.
    const quiet = !next || next.from - n.to > 0.1
    if (!plucked && before && quiet && span < 0.15 && n.from - before.to < 0.015 && Math.abs(n.pitch - before.pitch) < 1.5) return
    settled.push(n)
  })
  if (settled.length < 2) return nothing(crowd ? 'mixed' : settled.length ? 'short' : 'silence')

  const { picks, tuning, key } = snapPitches(settled)
  const notes = judge(frames, settled, picks)
  // Confiança: som que se repete, altura parada, poucas migalhas e saltos cantáveis.
  const seconds = settled.reduce((n, x) => n + x.to - x.from, 0)
  const mean = (get: (n: Rough) => number) => settled.reduce((n, x) => n + get(x) * (x.to - x.from), 0) / seconds
  const crumbs = settled.filter((n) => n.to - n.from < 0.13).length / settled.length
  const wild = notes.slice(1).filter((n, i) => Math.abs(n.midi - notes[i]!.midi) > 9).length / (notes.length - 1)
  const covered = seconds / (voiced.length * HOP)
  const clear = mean((n) => n.clarity)
  const ramp = (x: number, a: number, b: number) => Math.max(0, Math.min(1, (x - a) / (b - a)))
  const mixed = Math.min(ramp(clear, 0.6, 0.86), 1 - ramp(wild, 0.08, 0.4), ramp(single, 0.3, 0.75))
  const unsteady = Math.min(ramp(mean((n) => n.steady), 0.45, 0.8), 1 - ramp(crumbs, 0.2, 0.65), ramp(covered, 0.45, 0.8))
  const trust = Math.min(mixed, unsteady)
  return { notes, trust, doubt: trust >= 0.5 ? null : mixed <= unsteady ? 'mixed' : 'unsteady', tuning, key }
}

/** Escuta uma gravação inteira. */
export const hear = (samples: Float32Array, rate: number, onStep?: (done: number) => void): Heard => notesFrom(contour(samples, rate, onStep))
