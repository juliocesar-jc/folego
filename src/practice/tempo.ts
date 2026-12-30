import type { Attempt } from '../coach/progress.ts'
import { playedOn, PASS } from '../coach/progress.ts'
import type { Arrangement } from '../music/arrange.ts'
import { drillById, type Drill } from '../content/lessons.ts'
import type { Instrument, InstrumentId } from '../music/instrument.ts'
import { playsOf, type DrillNote } from '../music/plays.ts'

/** Andamentos do exercício no tempo. Uma nota por batida: já é bastante para pensar na boca e nos dedos. */
export const TEMPOS = [60, 72, 84, 96, 108, 120] as const

/** Os de ritmo começam mais devagar: ali cabe mais de uma nota por batida. */
const SLOWER = [50, ...TEMPOS]
/** Nota mais curta que isto, em segundos, ninguém confere com justiça. */
const SHORTEST = 0.2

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

/** "1", "e", "2"…: a contagem escrita embaixo de cada nota. */
function countOf(start: number, bar: number, pulse?: number): string {
  const at = start % bar
  if (pulse) return String(Math.round(at * 2) + 1)
  return at % 1 < 0.01 ? String(Math.round(at) + 1) : Math.abs((at % 1) - 0.5) < 0.01 ? 'e' : '·'
}

/** O exercício no tempo: com o ritmo escrito, se for de ritmo, ou com uma nota por batida. */
export function pacedOf(drill: Drill, inst: Instrument): (Arrangement & { pulse?: number }) | null {
  const notes = playsOf(inst, drill.notes)
  const { rhythm } = drill
  if (!rhythm) return inTempo(notes)
  const out: Arrangement['notes'] = []
  let at = 0
  for (const t of rhythm.beats.split(' ')) {
    const beats = Number(t.replace('r', ''))
    if (!t.startsWith('r')) out.push({ ...notes[out.length]!, start: at, beats, count: countOf(at, rhythm.bar, rhythm.pulse) })
    at += beats
  }
  return { notes: out, chords: [], beats: at, beatsPerBar: rhythm.bar, chordShift: 0, transposed: 0, missing: 0, ...(rhythm.pulse ? { pulse: rhythm.pulse } : {}) }
}

/** Os degraus de andamento deste exercício, em batidas do pé por minuto. */
export function temposOf(drill: Drill): readonly number[] {
  if (!drill.rhythm) return TEMPOS
  const { beats, pulse = 1 } = drill.rhythm
  const least = Math.min(...beats.split(' ').filter((t) => !t.startsWith('r')).map(Number))
  return SLOWER.filter((t) => (least * 60) / (t * pulse) >= SHORTEST)
}

/** O andamento mais rápido em que este exercício já saiu bem. */
export function bestTempo(drill: string, attempts: Attempt[], inst: InstrumentId): number | null {
  const passed = attempts.filter((a) => a.kind === 'drill' && a.ref === drill && a.tempo && !a.partial && a.score >= PASS && playedOn(a) === inst).map((a) => a.tempo!)
  return passed.length ? Math.max(...passed) : null
}

/** Andamento do próximo treino, ou null enquanto as notas ainda não saem bem no passo da pessoa. */
export function dueTempo(drill: string, attempts: Attempt[], inst: Instrument): number | null {
  const own = drillById(drill)
  // O de ritmo só existe no tempo: não há o que esperar.
  if (own.rhythm) return nextTempo(bestTempo(drill, attempts, inst.id), temposOf(own))
  const ready = attempts.some((a) => a.kind === 'drill' && a.ref === drill && !a.partial && a.score >= PASS && playedOn(a) === inst.id)
  return ready && canPace(drill, inst) ? nextTempo(bestTempo(drill, attempts, inst.id)) : null
}

export const canPace = (drill: string, inst: Instrument) => pacedOf(drillById(drill), inst) !== null

/** O próximo degrau. Quem chegou ao último fica nele. */
export const nextTempo = (best: number | null, steps: readonly number[] = TEMPOS): number => steps.find((t) => t > (best ?? 0)) ?? steps.at(-1)!
