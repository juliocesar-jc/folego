/** O que vai para a IA e o que volta. Nada de áudio, nome, e-mail ou músicas importadas. */

export interface CoachFacts {
  instrument: 'gaita' | 'flauta' | 'escaleta'
  level: number
  minutes: number
  /** Dias treinados nesta semana e na passada, e a meta. */
  week: { done: number; last: number; goal: number }
  skills: { name: string; state: string; recent: number | null }[]
  misses: { note: string; times: number }[]
  songs: { title: string; best: number | null }[]
}

export interface Option {
  id: string
  name: string
}

export interface Turn {
  me: string
  coach: string
}

export type CoachRequest =
  | { kind: 'question'; text: string; facts: CoachFacts; before: Turn[] }
  | { kind: 'week'; facts: CoachFacts }
  | { kind: 'workout'; text: string; facts: CoachFacts; options: { drill: Option[]; lesson: Option[]; song: Option[]; jam: Option[] } }
  | { kind: 'melody'; text: string; facts: CoachFacts; notes: string[] }

export interface WorkoutIdea {
  name: string
  why: string
  blocks: { kind: 'breath' | 'drill' | 'lesson' | 'song' | 'read' | 'tap' | 'ear' | 'jam'; ref: string | null; mode: 'learn' | 'slow' | 'play' | null; minutes: number }[]
}

export interface MelodyIdea {
  title: string
  why: string
  bpm: number
  beatsPerBar: number
  notes: { note: string; beats: number }[]
}

export type CoachProblem = 'limit' | 'declined' | 'busy' | 'off'
export type CoachAnswer = { text: string } | { workout: WorkoutIdea } | { melody: MelodyIdea } | { problem: CoachProblem }

export const TEXT_LIMIT = 600
/** Teto mensal de gasto, em dólares. */
export const MONTH_CAP = 10
