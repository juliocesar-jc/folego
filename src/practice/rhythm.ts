import type { Heard } from '../audio/listener.ts'

/** Tempo entre o som sair e o app entender a nota, em segundos. */
export const LATENCY = 0.11
const ON_TIME = 0.22
const EARLY = 0.2
/** Desvio, em centésimos de semitom, que ainda soa afinado. */
const IN_TUNE = 30

export type Verdict = 'ok' | 'off' | 'wrong' | 'missed'

export interface Timed {
  midi: number
  /** Em segundos. */
  from: number
  to: number
}

interface Track extends Timed {
  first: number | null
  held: number
  other: boolean
  /** Quadros certos e quadros desafinados ou com vizinho junto. */
  clean: number
  rough: number
  verdict: Verdict | null
}

/** Uma conferência das notas contra o relógio, supondo um certo atraso do aparelho. */
class Pass {
  private tracks: Track[]
  private last = 0
  /** Primeira nota ainda sem resultado. */
  private open = 0
  readonly lag: number

  constructor(notes: Timed[], lag: number) {
    this.lag = lag
    this.tracks = notes.map((n) => ({ ...n, first: null, held: 0, other: false, clean: 0, rough: 0, verdict: null }))
  }

  push(now: number, heard: Heard): void {
    const t = now - LATENCY - this.lag
    const step = Math.min(0.1, Math.max(0, t - this.last))
    this.last = t
    const midi = 'midi' in heard ? heard.midi : null
    for (let i = this.open; i < this.tracks.length; i++) {
      const n = this.tracks[i]!
      if (t < n.from - EARLY) break
      const before = this.tracks[i - 1]
      // Nota repetida: o som da anterior não pode valer como entrada adiantada.
      const early = before?.midi === n.midi ? 0.04 : EARLY
      if (t >= n.from - early && t <= n.to + 0.12) {
        if (midi === n.midi) {
          n.first ??= t
          n.held += step
          if (Math.abs((heard as { cents: number }).cents) <= IN_TUNE) n.clean += step
          else n.rough += step
        } else if (heard.kind !== 'silence' && heard.kind !== 'unclear' && t > n.from + 0.1 && t < n.to) {
          n.other = true
          if (heard.kind === 'two') n.rough += step
        }
      } else if (t > n.to + 0.12) {
        n.verdict = this.judge(n)
        if (i === this.open) this.open++
      }
    }
  }

  private judge(n: Track): Verdict {
    if (n.first !== null && n.held >= Math.min(0.12, (n.to - n.from) * 0.3)) {
      return Math.abs(n.first - n.from) <= ON_TIME ? 'ok' : 'off'
    }
    return n.other ? 'wrong' : 'missed'
  }

  get verdicts(): (Verdict | null)[] {
    return this.tracks.map((t) => t.verdict)
  }

  /** Parte do som que saiu afinada e sem furo vizinho, de 0 a 1. */
  get cleanliness(): number {
    const sum = (key: 'clean' | 'rough') => this.tracks.reduce((n, t) => n + t[key], 0)
    const total = sum('clean') + sum('rough')
    return total ? sum('clean') / total : 1
  }

  finish(): Verdict[] {
    return this.tracks.map((t) => t.verdict ?? this.judge(t))
  }

  /** Quanto as entradas combinam com o relógio: 1 por nota exatamente no tempo. */
  get fit(): number {
    return this.tracks.reduce((sum, n) => (n.first === null || this.judge(n) === 'missed' ? sum : sum + Math.max(0, 1 - Math.abs(n.first - n.from) / ON_TIME)), 0)
  }

  get onTime(): number {
    return this.finish().filter((v) => v === 'ok').length
  }
}

/** Atraso extra que ainda parece ser do aparelho, e não da pessoa. */
const LAG: [number, number] = [-0.06, 0.4]
/** Com menos notas certas que isto, não dá para separar aparelho de pessoa. */
const ENOUGH = 8

/**
 * Avalia ao vivo com o atraso já conhecido do aparelho. No fim, procura o atraso
 * que melhor explica todas as entradas juntas: celular e fone Bluetooth variam
 * muito, e um atraso igual em todas as notas não é erro de ritmo.
 */
export class RhythmGrader {
  private pass: Pass
  private frames: [number, Heard][] = []
  private notes: Timed[]

  constructor(notes: Timed[], lag = 0) {
    this.notes = notes
    this.pass = new Pass(notes, lag)
  }

  push(now: number, heard: Heard): void {
    this.frames.push([now, heard])
    this.pass.push(now, heard)
  }

  get verdicts(): (Verdict | null)[] {
    return this.pass.verdicts
  }

  get cleanliness(): number {
    return this.pass.cleanliness
  }

  /** Atraso do aparelho, para a próxima música já começar certa. */
  get lag(): number {
    return this.pass.lag
  }

  finish(): Verdict[] {
    let best = this.pass
    for (let lag = LAG[0]; lag <= LAG[1]; lag += 0.02) {
      const pass = new Pass(this.notes, lag)
      for (const [now, heard] of this.frames) pass.push(now, heard)
      // Só troca se combinar melhor de verdade, para não ficar oscilando.
      if (pass.fit > best.fit * 1.03) best = pass
    }
    // Precisa valer para a maioria das notas: acertos soltos aparecem em qualquer atraso.
    if (best.onTime >= Math.max(ENOUGH, this.notes.length * 0.6, this.pass.onTime)) this.pass = best
    return this.pass.finish()
  }
}

/**
 * Confere os toques na tela. Quem bate sempre um pouco antes ou depois está no ritmo:
 * costuma ser o atraso do fone, ou o jeito natural de antecipar a batida.
 */
export function judgeTaps(offsets: (number | null)[], tolerance: number): Verdict[] {
  const hit = offsets.filter((o) => o !== null).sort((a, b) => a - b)
  const middle = hit.length >= ENOUGH ? Math.max(-0.15, Math.min(0.15, hit[hit.length >> 1]!)) : 0
  return offsets.map((o) => (o === null ? 'missed' : Math.min(Math.abs(o), Math.abs(o - middle)) <= tolerance ? 'ok' : 'off'))
}

/** Quanto vale cada nota, de 0 a 1. */
export const pointsOf = (v: Verdict, strict: boolean) => (v === 'ok' ? 1 : v === 'off' ? (strict ? 0.5 : 1) : 0)

/** Nos níveis 0 e 1 o tempo aparece, mas não tira pontos. Do 4 em diante, a limpeza vale um quinto da nota. */
export function rhythmScore(verdicts: Verdict[], strict: boolean, cleanliness = 1): number {
  if (verdicts.length === 0) return 0
  const points = verdicts.reduce((n, v) => n + pointsOf(v, strict), 0)
  return Math.round((100 * points * (0.8 + 0.2 * cleanliness)) / verdicts.length)
}

/** Dois compassos com mais erros, para treinar só o trecho difícil. */
export function hardestBars(starts: number[], verdicts: Verdict[], beatsPerBar: number, bars: number): [number, number] {
  let worst: [number, number] = [0, Math.min(2, bars)]
  let most = -1
  for (let bar = 0; bar + 2 <= bars; bar++) {
    const bad = starts.filter((s, i) => {
      const at = Math.floor(s / beatsPerBar)
      return at >= bar && at < bar + 2 && verdicts[i] !== 'ok' && verdicts[i] !== 'off'
    }).length
    if (bad > most) {
      most = bad
      worst = [bar, bar + 2]
    }
  }
  return worst
}
