import type { InstrumentId } from '../music/instrument.ts'
import type { Level } from '../music/song.ts'

export interface Skill {
  name: string
  tip: string
  level: Level
}

export interface Drill {
  id: string
  skill: string
  title: string
  tip: string
  /** "4 -4 5" na gaita, "B5 A5" nos outros. "*1500" pede para sustentar em ms; "@3" sugere o dedo. */
  notes: string
  /** Desvio máximo de afinação, em centésimos de semitom. */
  tolerance?: number
}

export interface Card {
  title: string
  text: string
  /** Notas que o desenho toca para mostrar a ideia. */
  demo?: string
}

export interface Jam {
  /** Acordes por compasso, no modelo em Dó. */
  chords: string
  bpm: number
  /** Notas que combinam com a base inteira. */
  notes: string
  tip: string
}

export type LessonExercise =
  | { kind: 'drill'; drill: string }
  | { kind: 'read' }
  | { kind: 'breath' }
  | { kind: 'tap'; song: string }
  | { kind: 'song'; song: string }
  | { kind: 'jam'; jam: string }

export interface Lesson {
  id: string
  instrument: InstrumentId
  level: Level
  title: string
  goal: string
  cards: Card[]
  /** Conferência do que o microfone não enxerga. */
  checklist: string[]
  exercise: LessonExercise
  source: { name: string; url: string }
  video: string
}

export interface Course {
  levels: { level: Level; name: string; text: string }[]
  lessons: Lesson[]
}
