import type { InstrumentId } from '../../music/instrument.ts'
import type { Level } from '../../music/song.ts'
import type { Card, Drill, Lesson, LessonExercise } from '../types.ts'

type Source = Lesson['source']
/** O quarto campo desenha a demonstração na pauta: compasso e tom, como "3/4 G". */
type CardRow = [title: string, text: string, demo?: string, staff?: string]
/** Uma lição em uma linha: nível, id, título, objetivo, cartões, exercício, fonte, busca de vídeo e conferência. */
export type LessonRow = [level: Level, id: string, title: string, goal: string, cards: CardRow[], exercise: string, source: Source, video: string, checklist?: string[]]

const card = ([title, text, demo, staff]: CardRow): Card => ({ title, text, ...(demo ? { demo } : {}), ...(staff ? { staff } : {}) })

/** "drill:id", "song:id", "tap:id", "jam:id", "read", "read:G5 A5" (ler na pauta) ou "breath". */
function exercise(text: string): LessonExercise {
  const [kind, ref = ''] = text.split(':') as [string, string?]
  switch (kind) {
    case 'drill': return { kind, drill: ref }
    case 'song': return { kind, song: ref }
    case 'tap': return { kind, song: ref }
    case 'jam': return { kind, jam: ref }
    case 'read': return ref ? { kind, notes: ref } : { kind }
    default: return { kind: 'breath' }
  }
}

export const lessons = (instrument: InstrumentId, rows: LessonRow[]): Lesson[] =>
  rows.map(([level, id, title, goal, cards, what, source, video, checklist = []]) => ({
    id, instrument, level, title, goal, cards: cards.map(card), checklist, exercise: exercise(what), source, video,
  }))

export type DrillRow = [id: string, skill: string, title: string, tip: string, notes: string]
export const drills = (rows: DrillRow[]): Drill[] => rows.map(([id, skill, title, tip, notes]) => ({ id, skill, title, tip, notes }))

/** As novas entram depois das que já existiam em cada nível, para ninguém perder o ponto em que está. */
export const byLevel = (list: Lesson[]): Lesson[] => list.toSorted((a, b) => a.level - b.level)
