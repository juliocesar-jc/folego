import { tightFor, type Verdict } from '../practice/rhythm.ts'
import type { Played } from './events.ts'

/** Uma nota da pergunta, em segundos desde a cabeça do compasso. */
export interface Asked {
  midi: number
  from: number
  to: number
}

export interface Answer {
  verdicts: Verdict[]
  /** Nota tocada que respondeu a cada uma da pergunta. */
  matched: (number | null)[]
  score: number
  /** Atraso igual em todas as notas: do aparelho, ou de quem entrou depois. Não tira ponto. */
  offset: number
  /** Notas a mais. */
  extra: number
  /** A resposta veio uma oitava acima (12) ou abaixo (−12). */
  octave: number
}

const LAG: [number, number] = [-0.25, 0.5]
/** Trocar uma nota por outra custa menos que perder uma e sobrar outra. */
const [SWAP, SKIP, MORE] = [1, 0.75, 0.55]

/** O melhor emparelhamento entre o que era e o que veio, na ordem. */
function align(asked: Asked[], played: Played[], octave: number): { cost: number; pairs: (number | null)[] } {
  const [n, m] = [asked.length, played.length]
  const cost = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_, j) => (i ? i * SKIP : j * MORE)))
  const swap = (i: number, j: number) => {
    const late = Math.min(1, Math.abs(played[j]!.from - asked[i]!.from))
    return (played[j]!.midi - octave === asked[i]!.midi ? 0 : SWAP) + late * 0.2
  }
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) cost[i]![j] = Math.min(cost[i - 1]![j - 1]! + swap(i - 1, j - 1), cost[i - 1]![j]! + SKIP, cost[i]![j - 1]! + MORE)
  const pairs: (number | null)[] = asked.map(() => null)
  for (let i = n, j = m; i > 0 && j > 0;) {
    if (Math.abs(cost[i]![j]! - cost[i - 1]![j - 1]! - swap(i - 1, j - 1)) < 1e-9) pairs[--i] = --j
    else if (Math.abs(cost[i]![j]! - cost[i - 1]![j]! - SKIP) < 1e-9) i--
    else j--
  }
  return { cost: cost[n]![m]!, pairs }
}

const middle = (list: number[]) => list.toSorted((a, b) => a - b)[list.length >> 1] ?? 0

/**
 * Compara a resposta com a pergunta. A oitava é livre, e um atraso igual em todas as notas não conta:
 * o que vale é a melodia e, com `strict`, a distância entre as notas.
 */
export function gradeAnswer(asked: Asked[], played: Played[], beat: number, strict: boolean): Answer {
  let best = { cost: Infinity, pairs: [] as (number | null)[], octave: 0 }
  for (const octave of [0, 12, -12]) {
    const found = align(asked, played, octave)
    if (found.cost < best.cost - 1e-9) best = { ...found, octave }
  }
  const { pairs, octave } = best
  const hit = pairs.map((j, i) => j !== null && played[j]!.midi - octave === asked[i]!.midi)
  const delays = pairs.flatMap((j, i) => (hit[i] ? [played[j!]!.from - asked[i]!.from] : []))
  const offset = Math.max(LAG[0], Math.min(LAG[1], middle(delays)))
  // Responder de ouvido pede um pouco mais de folga do que ler no metrônomo.
  const window = tightFor(beat) * 1.25
  const verdicts = pairs.map((j, i): Verdict => (j === null ? 'missed' : !hit[i] ? 'wrong' : Math.abs(played[j]!.from - asked[i]!.from - offset) <= window ? 'ok' : 'off'))
  const extra = played.length - pairs.filter((j) => j !== null).length
  const points = verdicts.reduce((n, v) => n + (v === 'ok' ? 1 : v === 'off' ? (strict ? 0.6 : 1) : 0), 0)
  // Uma nota a mais é procura, não erro: só pesa quando viram muitas.
  return { verdicts, matched: pairs, score: Math.round((100 * points) / (asked.length + Math.max(0, extra - 1) * 0.5)), offset, extra, octave }
}

export interface OwnAnswer {
  notes: number
  /** Quantas eram da escala. */
  inside: number
  /** Terminou em uma nota de repouso. */
  rested: boolean
  good: boolean
}

/** Resposta do jeito da pessoa: vale o que cabe no compasso e na escala. */
export function judgeOwn(played: Played[], tonic: number, steps: number[], rests: number[]): OwnAnswer {
  const degree = (n: Played) => (((n.midi - tonic) % 12) + 12) % 12
  const inside = played.filter((n) => steps.includes(degree(n))).length
  const last = played.at(-1)
  return { notes: played.length, inside, rested: !!last && rests.includes(degree(last)), good: played.length >= 2 && inside >= played.length * 0.75 }
}

/** Nota que faz a frase valer. */
export const GOOD = 75
const RISE = 3
const FALL = 2

export interface Climb {
  level: number
  /** Boas ou fracas em seguida: positivo ou negativo. */
  run: number
}

/** Três boas seguidas sobem um nível; duas fracas descem. O jogo se ajusta sem ninguém mexer. */
export function climb({ level, run }: Climb, good: boolean, top: number): Climb {
  const next = good ? Math.max(0, run) + 1 : Math.min(0, run) - 1
  if (next >= RISE && level < top) return { level: level + 1, run: 0 }
  if (next <= -FALL && level > 1) return { level: level - 1, run: 0 }
  return { level, run: Math.max(-FALL, Math.min(RISE, next)) }
}
