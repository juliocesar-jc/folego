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
  /** O exercício é de ritmo e só existe no tempo. `beats` dá a duração de cada nota, com "r1" nas pausas. */
  rhythm?: { beats: string; bar: number; pulse?: number }
}

export interface Card {
  title: string
  text: string
  /** Notas que o desenho toca para mostrar a ideia. "*300" é a duração em ms (600 é uma batida) e "z*300" é silêncio. */
  demo?: string
  /** Desenha a demonstração na pauta, com compasso e tom: "4/4 C" ou "6/8 C". */
  staff?: string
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
  /** Com `notes`, a pergunta vem escrita na pauta e só usa essas notas. */
  | { kind: 'read'; notes?: string }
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
  /** null: conselho de estudo do próprio app, sem uma página que o sustente. */
  source: { name: string; url: string } | null
  video: string
}

export interface Course {
  levels: { level: Level; name: string; text: string }[]
  lessons: Lesson[]
}

/** Um curso curto escolhido pelo que a pessoa quer tocar, ao lado da trilha principal. */
export interface Theme {
  id: string
  instrument: InstrumentId
  name: string
  /** O que se toca aqui, em uma frase. */
  text: string
  /** A partir de que nível da trilha principal faz sentido começar. */
  level: Level
  /** Obra de src/content/art.ts. */
  art: string
  /** De 6 a 10 lições, em ordem. Podem vir da trilha principal. */
  lessons: string[]
  /** O que a pessoa sabe fazer no fim. */
  able: string[]
  /** Músicas que ficam ao alcance depois do curso. */
  songs: string[]
}
