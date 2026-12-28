import { chordKey } from '../audio/chord.ts'
import type { Heard } from '../audio/listener.ts'
import { describeHeard } from '../music/trial.ts'

export interface Step {
  /** Nota, ou a chave do acorde. */
  midi: number
  /** Tempo de som limpo e contínuo para valer, em ms. */
  hold?: number
  /** Desvio máximo de afinação, em centésimos de semitom. */
  tolerance?: number
}

/** Segue uma sequência no passo de quem toca: só avança com a nota certa. */
export interface Follow {
  steps: Step[]
  index: number
  /** Tentativas erradas por nota. */
  wrong: string[][]
  last: Heard | null
  /** Nota que acabou de valer e ainda pode estar soando. */
  holding: number | null
  acceptedAt: number
  /** Quando a nota longa atual começou a soar limpa. */
  since: number | null
  skipped: number
  /** Houve um ataque depois da última nota aceita. */
  fresh: boolean
}

/** O que soou, em um número: a nota, ou a chave do acorde quando ele está completo. */
export function soundOf(h: Heard): number | null {
  if ('midi' in h) return h.midi
  return h.kind === 'chord' && (h.instead || (!h.missing.length && h.extra === null)) ? chordKey(h.midis) : null
}

/** Nota repetida também vale se a pessoa continuar soprando por este tempo. */
const REPEAT_MS = 550
/** Soltar uma nota longa antes disto é só um começo hesitante, não um erro. */
const FALSE_START_MS = 400

export const startFollow = (steps: Step[]): Follow => ({
  steps, index: 0, wrong: steps.map(() => []), last: null, holding: null, acceptedAt: 0, since: null, skipped: 0, fresh: false,
})

export const isDone = (f: Follow) => f.index >= f.steps.length

const accept = (f: Follow, now: number): Follow => ({
  ...f, index: f.index + 1, last: null, holding: f.steps[f.index]!.midi, acceptedAt: now, since: null, fresh: false,
})

const addWrong = (f: Follow, what: string): Follow => ({
  ...f, wrong: f.wrong.map((w, i) => (i === f.index ? [...w, what] : w)),
})

export function skipStep(f: Follow): Follow {
  if (isDone(f)) return f
  // Pular vale zero, como duas tentativas erradas.
  return { ...addWrong(addWrong(f, 'pulada'), 'pulada'), index: f.index + 1, last: null, holding: null, since: null, skipped: f.skipped + 1 }
}

export interface Cue {
  now: number
  heard: Heard
  steady: Heard | null
  /** Novo ataque, mesmo sem trocar de nota. */
  attack: boolean
}

export function follow(f: Follow, { now, heard, steady, attack }: Cue): Follow {
  if (isDone(f)) return f
  // O ataque chega alguns quadros antes de a nota ser reconhecida: fica anotado até lá.
  if (attack) f = { ...f, fresh: true }
  const { midi: want, hold, tolerance = 100 } = f.steps[f.index]!
  const inTune = (h: Heard) => soundOf(h) === want && (!('cents' in h) || Math.abs(h.cents) <= tolerance)
  const sounding = soundOf(heard) !== want || inTune(heard) ? soundOf(heard) : null

  if (f.since !== null && hold) {
    if (sounding === want) return now - f.since >= hold ? accept(f, now) : f
    const dropped = now - f.since >= FALSE_START_MS
    f = { ...(dropped ? addWrong(f, 'soltou antes') : f), since: null }
  }
  if (sounding === want && f.holding === want) {
    if (!f.fresh && now - f.acceptedAt < REPEAT_MS) return f
    return hold ? { ...f, holding: null, since: now, last: null } : accept(f, now)
  }
  if (heard.kind === 'silence' && f.holding !== null) return { ...f, holding: null }
  if (!steady) return f
  const midi = soundOf(steady)
  if (inTune(steady)) return hold ? { ...f, since: now, last: null, holding: null } : accept(f, now)
  if (midi !== null && midi === f.holding) return f
  return { ...addWrong(f, describeHeard(steady)), last: steady, holding: null }
}

/** Quanto da nota longa já soou, de 0 a 1. */
export const holdProgress = (f: Follow, now: number): number => {
  const hold = f.steps[f.index]?.hold
  return hold && f.since !== null ? Math.min(1, (now - f.since) / hold) : 0
}

/** De primeira vale 1; com um erro antes, meio; depois disso, zero. */
export const followPoints = (f: Follow): number[] => f.wrong.map((w) => (w.length === 0 ? 1 : w.length === 1 ? 0.5 : 0))

export function followScore(f: Follow): number {
  return Math.round((100 * followPoints(f).reduce((n, p) => n + p, 0)) / Math.max(1, f.wrong.length))
}
