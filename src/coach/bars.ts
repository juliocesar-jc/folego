import type { InstrumentId } from '../music/instrument.ts'
import { PASS, playedOn, type Attempt, type BarMarks } from './progress.ts'

/** Quantas tentativas recentes pintam cada compasso, e quanto pesa cada uma: a de agora vale mais. */
const WEIGHTS = [3, 2, 1]
/** Um compasso sozinho é curto demais para estudar: o trecho sugerido tem dois. */
const PART = 2

/** Junta os pontos de cada nota, de 0 a 1, no compasso em que ela começa. */
export function markBars(starts: number[], points: number[], beatsPerBar: number, bars: number, from = 0): BarMarks {
  const sums = Array.from({ length: bars }, () => ({ points: 0, notes: 0 }))
  starts.forEach((start, i) => {
    const bar = sums[Math.min(bars - 1, Math.floor(start / beatsPerBar + 0.01))]
    if (!bar) return
    bar.points += points[i] ?? 0
    bar.notes++
  })
  return { from, marks: sums.map((b) => (b.notes ? Math.round((100 * b.points) / b.notes) : null)) }
}

/** Precisão recente de cada compasso, de 0 a 100. null é compasso que ainda não foi tocado, ou que só tem pausa. */
export function barReport(id: string, attempts: Attempt[], inst: InstrumentId, total: number): (number | null)[] {
  const recent = attempts.filter((a) => a.kind === 'song' && a.ref === id && a.bars && playedOn(a) === inst).toSorted((a, b) => b.at - a.at)
  const sums = Array.from({ length: total }, () => ({ value: 0, weight: 0, seen: 0 }))
  for (const { bars } of recent) {
    bars!.marks.forEach((mark, i) => {
      const bar = sums[bars!.from + i]
      const weight = bar && WEIGHTS[bar.seen]
      if (mark === null || !weight) return
      bar.value += mark * weight
      bar.weight += weight
      bar.seen++
    })
  }
  return sums.map((b) => (b.weight ? Math.round(b.value / b.weight) : null))
}

/** Média de um trecho, ou null quando nada dele foi tocado. */
export function meanOf(marks: (number | null)[], [from, to]: [number, number]): number | null {
  const known = marks.slice(from, to).filter((m) => m !== null)
  return known.length ? Math.round(known.reduce((n, m) => n + m, 0) / known.length) : null
}

/** O trecho que mais pede treino. null quando não há dado, ou quando tudo já passa. */
export function hardestPart(marks: (number | null)[], size = PART): [number, number] | null {
  let worst: { part: [number, number]; sum: number } | null = null
  const width = Math.min(size, marks.length)
  for (let from = 0; from + width <= marks.length; from++) {
    const part: [number, number] = [from, from + width]
    const known = marks.slice(...part).filter((m) => m !== null)
    // O pior compasso manda: uma média alta esconderia um tropeço ao lado de um acerto.
    if (!known.some((m) => m < PASS)) continue
    const sum = known.reduce((n, m) => n + m, 0) / known.length + Math.min(...known) * 0.5
    if (!worst || sum < worst.sum) worst = { part, sum }
  }
  return worst?.part ?? null
}

/** "compasso 5" ou "compassos 5 e 6", contando do 1. */
export function barsName([from, to]: [number, number]): string {
  if (to - from === 1) return `compasso ${to}`
  return `compassos ${from + 1} ${to - from === 2 ? 'e' : 'a'} ${to}`
}
