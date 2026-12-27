import { INSTRUMENT_IDS, type InstrumentId } from '../music/instrument.ts'
import { KEYS, KEYS_DRILLS, KEYS_JAMS, KEYS_SKILLS } from './escaleta.ts'
import { FLUTE, FLUTE_DRILLS, FLUTE_SKILLS } from './flauta.ts'
import { HARP, HARP_DRILLS, HARP_JAMS, HARP_SKILLS } from './gaita.ts'
import type { Course, Drill, Jam, Lesson, Skill } from './types.ts'

export type { Card, Course, Drill, Jam, Lesson, Skill } from './types.ts'

export type SkillId = keyof typeof HARP_SKILLS | keyof typeof FLUTE_SKILLS | keyof typeof KEYS_SKILLS

const TABLES = { gaita: HARP_SKILLS, flauta: FLUTE_SKILLS, escaleta: KEYS_SKILLS }
export const SKILLS = { ...HARP_SKILLS, ...FLUTE_SKILLS, ...KEYS_SKILLS } as Record<SkillId, Skill>
export const COURSES: Record<InstrumentId, Course> = { gaita: HARP, flauta: FLUTE, escaleta: KEYS }
const DRILLS_OF: Record<InstrumentId, Drill[]> = { gaita: HARP_DRILLS, flauta: FLUTE_DRILLS, escaleta: KEYS_DRILLS }
const JAMS: Record<string, Jam> = { ...HARP_JAMS, ...KEYS_JAMS }

/** Tocar no tempo é uma habilidade só: vale para os três instrumentos. */
export const skillsOf = (inst: InstrumentId): SkillId[] =>
  [...(Object.keys(TABLES[inst]) as SkillId[]), ...(inst === 'gaita' ? [] : ['ritmo' as const])]
export const drillsOf = (inst: InstrumentId): Drill[] => DRILLS_OF[inst]
export const lessonsOf = (inst: InstrumentId): Lesson[] => COURSES[inst].lessons

export const instrumentOfDrill = (id: string): InstrumentId => INSTRUMENT_IDS.find((i) => DRILLS_OF[i].some((d) => d.id === id)) ?? 'gaita'
export const instrumentOfSkill = (id: SkillId): InstrumentId => INSTRUMENT_IDS.find((i) => id in TABLES[i]) ?? 'gaita'
export const drillById = (id: string): Drill => Object.values(DRILLS_OF).flat().find((d) => d.id === id) ?? HARP_DRILLS[0]!
export const lessonById = (id: string): Lesson | undefined => INSTRUMENT_IDS.flatMap(lessonsOf).find((l) => l.id === id)
const JAM_NAME: Record<string, string> = {
  blues12: 'Blues de 12 compassos', menor: 'Base em tom menor', 'e-acordes': 'Acordes', 'e-tercas': 'Terças', 'e-livre': 'Improviso com cinco notas',
}
export const jamName = (id: string): string => JAM_NAME[id] ?? 'Tocar livre'
export const jamsOf = (inst: InstrumentId): { id: string; name: string }[] =>
  Object.keys(inst === 'gaita' ? HARP_JAMS : inst === 'escaleta' ? KEYS_JAMS : {}).map((id) => ({ id, name: jamName(id) }))
export const jamById = (id: string): Jam => JAMS[id] ?? HARP_JAMS.blues12!
