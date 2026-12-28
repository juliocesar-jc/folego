import { INSTRUMENT_IDS, type InstrumentId } from '../music/instrument.ts'
import { KEYS, KEYS_DRILLS, KEYS_JAMS, KEYS_SKILLS } from './escaleta.ts'
import { FLUTE, FLUTE_DRILLS, FLUTE_JAMS, FLUTE_SKILLS } from './flauta.ts'
import { HARP, HARP_DRILLS, HARP_JAMS, HARP_SKILLS } from './gaita.ts'
import { HARP_THEME_JAMS, KEYS_THEME_JAMS, THEME_DRILLS, THEME_LESSONS, THEMES } from './temas/index.ts'
import type { Course, Drill, Jam, Lesson, Skill, Theme } from './types.ts'

export type { Card, Course, Drill, Jam, Lesson, Skill, Theme } from './types.ts'

export type SkillId = keyof typeof HARP_SKILLS | keyof typeof FLUTE_SKILLS | keyof typeof KEYS_SKILLS

const TABLES = { gaita: HARP_SKILLS, flauta: FLUTE_SKILLS, escaleta: KEYS_SKILLS }
export const SKILLS = { ...HARP_SKILLS, ...FLUTE_SKILLS, ...KEYS_SKILLS } as Record<SkillId, Skill>
export const COURSES: Record<InstrumentId, Course> = { gaita: HARP, flauta: FLUTE, escaleta: KEYS }
// Os exercícios dos temas entram no fim: a revisão do dia também passa por eles.
const DRILLS_OF: Record<InstrumentId, Drill[]> = {
  gaita: [...HARP_DRILLS, ...THEME_DRILLS.gaita], flauta: [...FLUTE_DRILLS, ...THEME_DRILLS.flauta], escaleta: [...KEYS_DRILLS, ...THEME_DRILLS.escaleta],
}
const JAMS_OF: Record<InstrumentId, Record<string, Jam>> = {
  gaita: { ...HARP_JAMS, ...HARP_THEME_JAMS }, flauta: FLUTE_JAMS, escaleta: { ...KEYS_JAMS, ...KEYS_THEME_JAMS },
}
const JAMS: Record<string, Jam> = { ...JAMS_OF.gaita, ...JAMS_OF.flauta, ...JAMS_OF.escaleta }

/** Tocar no tempo é uma habilidade só: vale para os três instrumentos. */
export const skillsOf = (inst: InstrumentId): SkillId[] =>
  [...(Object.keys(TABLES[inst]) as SkillId[]), ...(inst === 'gaita' ? [] : ['ritmo' as const])]
export const drillsOf = (inst: InstrumentId): Drill[] => DRILLS_OF[inst]
/** A trilha principal, em ordem. */
export const lessonsOf = (inst: InstrumentId): Lesson[] => COURSES[inst].lessons
/** A principal e as que só existem nos temas. */
export const allLessonsOf = (inst: InstrumentId): Lesson[] => [...COURSES[inst].lessons, ...THEME_LESSONS[inst]]

export const instrumentOfDrill = (id: string): InstrumentId => INSTRUMENT_IDS.find((i) => DRILLS_OF[i].some((d) => d.id === id)) ?? 'gaita'
export const instrumentOfSkill = (id: SkillId): InstrumentId => INSTRUMENT_IDS.find((i) => id in TABLES[i]) ?? 'gaita'
export const drillById = (id: string): Drill => Object.values(DRILLS_OF).flat().find((d) => d.id === id) ?? HARP_DRILLS[0]!
const LESSON = new Map(INSTRUMENT_IDS.flatMap(allLessonsOf).map((l) => [l.id, l]))
export const lessonById = (id: string): Lesson | undefined => LESSON.get(id)

export const themesOf = (inst: InstrumentId): Theme[] => THEMES[inst]
export const themeById = (id: string): Theme | undefined => Object.values(THEMES).flat().find((t) => t.id === id)
export const themeLessons = (t: Theme): Lesson[] => t.lessons.flatMap((id) => LESSON.get(id) ?? [])

const JAM_NAME: Record<string, string> = {
  blues12: 'Blues de 12 compassos', menor: 'Base em tom menor', 'e-acordes': 'Acordes', 'e-tercas': 'Terças', 'e-livre': 'Improviso com cinco notas',
  'g-rapida': 'Blues com mudança rápida', 'g-folk': 'Roda folk', 'g-baiao': 'Baião em Sol', 'f-roda': 'Roda com cinco notas',
  'e-quatro': 'Quatro acordes', 'e-skank': 'Reggae em dois acordes', 'e-dub': 'Dub em Lá menor',
}
export const jamName = (id: string): string => JAM_NAME[id] ?? 'Tocar livre'
export const jamsOf = (inst: InstrumentId): { id: string; name: string }[] => Object.keys(JAMS_OF[inst]).map((id) => ({ id, name: jamName(id) }))
export const jamById = (id: string): Jam => JAMS[id] ?? HARP_JAMS.blues12!
