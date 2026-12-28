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
  /** O que já foi medido no Laboratório, em À primeira vista e em Improvisar. */
  marks: string[]
}

export interface Option {
  id: string
  name: string
}

/** Uma lição do app, para a resposta partir dela. */
export interface CoachLesson {
  id: string
  title: string
  level: number
  text: string
}

/** Telas para onde uma resposta pode levar. A descrição é o que a IA lê. */
export const SCREENS = {
  'laboratorio/bend': 'mede ao vivo se cada bend chega na nota (só gaita)',
  'laboratorio/vibrato': 'mede a velocidade e a regularidade do vibrato',
  'laboratorio/articulacao': 'mede se as notas separadas pela língua saem iguais e no tempo',
  improvisar: 'uma banda toca sem fim e as notas que combinam acendem; também tem pergunta e resposta',
  leitura: 'uma frase nova por vez, para ler partitura ou tablatura à primeira vista',
  notas: 'todas as notas, escalas e acordes do instrumento, com som',
  afinador: 'mostra se a nota está alta ou baixa e cronometra a nota longa',
  metronomo: 'metrônomo de 30 a 240, com acento e subdivisão',
} as const
export type ScreenId = keyof typeof SCREENS

export interface Turn {
  me: string
  coach: string
}

export type CoachRequest =
  | { kind: 'question'; text: string; facts: CoachFacts; before: Turn[]; lessons: CoachLesson[] }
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
export type CoachAnswer = { text: string; lesson?: string | null; screen?: ScreenId | null } | { workout: WorkoutIdea } | { melody: MelodyIdea } | { problem: CoachProblem }

export const TEXT_LIMIT = 600
/** Teto mensal de gasto, em dólares. */
export const MONTH_CAP = 10
