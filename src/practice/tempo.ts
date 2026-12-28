import type { Attempt } from '../coach/progress.ts'
import { playedOn, PASS } from '../coach/progress.ts'
import type { Arrangement } from '../music/arrange.ts'
import { drillById } from '../content/lessons.ts'
import type { Instrument, InstrumentId } from '../music/instrument.ts'
import { playsOf, type DrillNote } from '../music/plays.ts'

/** Andamentos do exercício no tempo. Uma nota por batida: já é bastante para pensar na boca e nos dedos. */
export const TEMPOS = [60, 72, 84, 96, 108, 120] as const

const BAR = 4
/** Com menos notas que isto não dá para separar o atraso do aparelho do ritmo de quem toca. */
const FEW = 8
/** Uma respiração a cada tantas batidas: no exercício livre a pessoa para quando quer, aqui não. */
const PHRASE = 8

/**
 * O exercício escrito no tempo: uma nota por batida, a nota longa dura o que pedia, e a cada
 * dois compassos sobra uma batida para respirar. Null quando não dá para conferir o ritmo.
 */
export function inTempo(notes: DrillNote[]): Arrangement | null {
  // O acorde é ouvido inteiro ou nada: não tem um instante de entrada para comparar com o clique.
  if (!notes.length || notes.some((n) => n.chord || n.spot?.over)) return null
  const all = [...notes]
  while (all.length < FEW) all.push(...notes)
  const out: Arrangement['notes'] = []
  let at = 0
  for (const n of all) {
    const beats = n.hold ? Math.max(1, Math.min(PHRASE - 1, Math.round(n.hold / 1000))) : 1
    // A nota não atravessa a respiração: se não cabe na frase, começa a próxima.
    if ((at % PHRASE) + beats > PHRASE - 1) at = Math.ceil((at + 1) / PHRASE) * PHRASE
    const { hold: _, ...play } = n
    out.push({ ...play, start: at, beats })
    at += beats
  }
  return { notes: out, chords: [], beats: Math.ceil(at / BAR) * BAR, beatsPerBar: BAR, chordShift: 0, transposed: 0, missing: 0 }
}

/** O andamento mais rápido em que este exercício já saiu bem. */
export function bestTempo(drill: string, attempts: Attempt[], inst: InstrumentId): number | null {
  const passed = attempts.filter((a) => a.kind === 'drill' && a.ref === drill && a.tempo && !a.partial && a.score >= PASS && playedOn(a) === inst).map((a) => a.tempo!)
  return passed.length ? Math.max(...passed) : null
}

/** Andamento do próximo treino, ou null enquanto as notas ainda não saem bem no passo da pessoa. */
export function dueTempo(drill: string, attempts: Attempt[], inst: Instrument): number | null {
  const ready = attempts.some((a) => a.kind === 'drill' && a.ref === drill && !a.partial && a.score >= PASS && playedOn(a) === inst.id)
  return ready && canPace(drill, inst) ? nextTempo(bestTempo(drill, attempts, inst.id)) : null
}

export const canPace = (drill: string, inst: Instrument) => inTempo(playsOf(inst, drillById(drill).notes)) !== null

/** O próximo degrau. Quem chegou ao último fica nele. */
export const nextTempo = (best: number | null): number => TEMPOS.find((t) => t > (best ?? 0)) ?? TEMPOS.at(-1)!
