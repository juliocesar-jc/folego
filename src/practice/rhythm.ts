import type { Heard } from '../audio/listener.ts'

/** Tempo entre o som sair e o app entender a nota, em segundos. */
export const LATENCY = 0.11
const ON_TIME = 0.22
/** Com metrônomo rápido, a folga fixa seria quase meia batida. O app acha a entrada da nota com uns 20 ms de variação. */
export const tightFor = (beat: number) => Math.min(ON_TIME, Math.max(0.1, beat * 0.2))
const EARLY = 0.2
/** Desvio, em centésimos de semitom, que ainda soa afinado. */
const IN_TUNE = 30

export type Verdict = 'ok' | 'off' | 'wrong' | 'missed'
/** O que houve com uma nota que saiu na altura certa. `over`: continuou soando dentro da pausa. */
export type Detail = 'early' | 'late' | 'joined' | 'cut' | 'over'

/** Só se cobra a duração de quem dura: abaixo disto, soltar antes é articulação. Em segundos. */
const LONG = 0.9
/** A nota longa vale até aqui: o resto é o ar da próxima frase. */
const KEPT = 0.6
/** Silêncio curto demais para conferir, e quanto o som pode avançar sobre ele. Em segundos. */
const REST = 0.45
const SPILL = 0.3
/** Quanto sobra da nota cortada, ou que invadiu a pausa. */
const SHORT = 0.7

export interface Timed {
  midi: number
  /** Em segundos. */
  from: number
  to: number
}

interface Track extends Timed {
  first: number | null
  /** Até quando a nota certa soou. */
  last: number
  /** Até quando algum som seguiu na pausa depois dela. */
  spill: number
  held: number
  other: boolean
  /** Soou no mesmo sopro da nota igual anterior, sem separar. */
  joined: boolean
  /** Começo do sopro em que a nota soou. */
  breath: number | null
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
  /** O som de agora e desde quando ele dura. */
  private run = { midi: -1, since: 0, seen: 0 }
  readonly lag: number

  private window: number

  constructor(notes: Timed[], lag: number, window: number) {
    this.lag = lag
    this.window = window
    this.tracks = notes.map((n) => ({ ...n, first: null, last: 0, spill: 0, held: 0, other: false, joined: false, breath: null, clean: 0, rough: 0, verdict: null }))
  }

  push(now: number, heard: Heard, attack: boolean): void {
    const t = now - LATENCY - this.lag
    const step = Math.min(0.1, Math.max(0, t - this.last))
    this.last = t
    const midi = 'midi' in heard ? heard.midi : null
    if (midi !== null) {
      // Um quadro perdido no meio da nota não é uma entrada nova.
      if (attack || midi !== this.run.midi || t - this.run.seen > 0.05) this.run = { midi, since: t, seen: t }
      this.run.seen = t
    }
    // O mesmo sopro que segue soando depois da hora, onde estava escrito silêncio.
    const past = this.tracks[this.open - 1]
    if (past && midi === past.midi && this.run.since < past.to) {
      const next = this.tracks[this.open]?.from ?? Infinity
      if (next - past.to >= REST && t < next - EARLY) past.spill = t - past.to
    }
    for (let i = this.open; i < this.tracks.length; i++) {
      const n = this.tracks[i]!
      if (t < n.from - EARLY) break
      const before = this.tracks[i - 1]
      // Nota repetida: o som da anterior não pode valer como entrada adiantada.
      const early = before?.midi === n.midi ? 0.04 : EARLY
      if (t >= n.from - early && t <= n.to + 0.12) {
        if (midi === n.midi) {
          // A entrada é quando o som começou, mesmo antes da janela: cortar no limite faria todo adiantado parecer no tempo.
          if (before?.midi === n.midi && before.breath !== null && this.run.since <= before.breath) n.joined = true
          else n.first ??= this.run.since
          n.breath ??= this.run.since
          n.held += step
          n.last = t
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

  /** Como a nota de altura certa saiu, quando não foi do jeito escrito. */
  detail(i: number, rests: boolean): Detail | null {
    const n = this.tracks[i]!
    const verdict = n.verdict ?? this.judge(n)
    if (verdict === 'off') return n.first === null ? 'joined' : n.first < n.from ? 'early' : 'late'
    if (verdict !== 'ok') return null
    const long = n.to - n.from
    if (long >= LONG && n.last - n.from < long * KEPT) return 'cut'
    return rests && n.spill > SPILL ? 'over' : null
  }

  private judge(n: Track): Verdict {
    if (n.first !== null && n.held >= Math.min(0.12, (n.to - n.from) * 0.3)) {
      return Math.abs(n.first - n.from) <= this.window ? 'ok' : 'off'
    }
    // Duas notas iguais num sopro só soam como uma nota longa: a altura está certa, a entrada não existiu.
    if (n.joined && n.held >= Math.min(0.12, (n.to - n.from) * 0.3)) return 'off'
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

  /** `ended`: a música acabou, e a última nota vale mesmo sem ter dado tempo de passar por ela. */
  details(rests: boolean, ended: boolean): (Detail | null)[] {
    return this.tracks.map((t, i) => (ended || t.verdict ? this.detail(i, rests) : null))
  }

  finish(): Verdict[] {
    return this.tracks.map((t) => t.verdict ?? this.judge(t))
  }

  /** Quanto as entradas combinam com o relógio: 1 por nota exatamente no tempo. */
  get fit(): number {
    return this.tracks.reduce((sum, n) => (n.first === null || this.judge(n) === 'missed' ? sum : sum + Math.max(0, 1 - Math.abs(n.first - n.from) / this.window)), 0)
  }

  get joined(): number {
    return this.tracks.filter((n) => n.joined && n.first === null).length
  }

  /** Parte das notas que entrou junto deste atraso. O atraso do aparelho é sempre o mesmo; o de quem se perde, não. */
  get steady(): number {
    const entries = this.tracks.filter((n) => n.first !== null)
    return entries.length ? entries.filter((n) => Math.abs(n.first! - n.from) <= SAME).length / entries.length : 0
  }

  get onTime(): number {
    return this.finish().filter((v) => v === 'ok').length
  }
}

/** Atraso extra que ainda parece ser do aparelho, e não da pessoa. */
const LAG: [number, number] = [-0.06, 0.4]
/** Com menos notas certas que isto, não dá para separar aparelho de pessoa. */
const ENOUGH = 8
/** Quanto a mão de uma pessoa varia em volta do mesmo atraso, em segundos. */
const SAME = 0.1

/**
 * Avalia ao vivo com o atraso já conhecido do aparelho. No fim, procura o atraso
 * que melhor explica todas as entradas juntas: celular e fone Bluetooth variam
 * muito, e um atraso igual em todas as notas não é erro de ritmo.
 */
export class RhythmGrader {
  private pass: Pass
  private frames: [number, Heard, boolean][] = []
  private notes: Timed[]

  private window: number

  constructor(notes: Timed[], lag = 0, window = ON_TIME) {
    this.notes = notes
    this.window = window
    this.pass = new Pass(notes, lag, window)
  }

  /** `attack`: o som cresceu de novo neste quadro, mesmo sem chegar ao silêncio. */
  push(now: number, heard: Heard, attack = false): void {
    this.frames.push([now, heard, attack])
    this.pass.push(now, heard, attack)
  }

  get verdicts(): (Verdict | null)[] {
    return this.pass.verdicts
  }

  /** O que houve com cada nota já conferida. `rests`: cobrar também o silêncio das pausas. */
  details(rests = false, ended = false): (Detail | null)[] {
    return this.pass.details(rests, ended)
  }

  /** Quantas notas iguais saíram emendadas na anterior. */
  get joined(): number {
    return this.pass.joined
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
      const pass = new Pass(this.notes, lag, this.window)
      for (const [now, heard, attack] of this.frames) pass.push(now, heard, attack)
      // Só troca se combinar melhor de verdade, para não ficar oscilando.
      if (pass.fit > best.fit * 1.03) best = pass
    }
    // Precisa valer para a maioria das notas: acertos soltos aparecem em qualquer atraso.
    if (best !== this.pass && best.steady <= 0.5) return this.pass.finish()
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
export const pointsOf = (v: Verdict, strict: boolean, detail?: Detail | null) => (v === 'ok' ? (strict && (detail === 'cut' || detail === 'over') ? SHORT : 1) : v === 'off' ? (strict ? 0.5 : 1) : 0)

/** Nos níveis 0 e 1 o tempo aparece, mas não tira pontos. Do 4 em diante, a limpeza vale um quinto da nota. */
export function rhythmScore(verdicts: Verdict[], strict: boolean, cleanliness = 1, details: (Detail | null)[] = []): number {
  if (verdicts.length === 0) return 0
  const points = verdicts.reduce((n, v, i) => n + pointsOf(v, strict, details[i]), 0)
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
