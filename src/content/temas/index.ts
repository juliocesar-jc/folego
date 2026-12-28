import type { InstrumentId } from '../../music/instrument.ts'
import type { Drill, Lesson, Theme } from '../types.ts'
import { KEYS_THEME_DRILLS, KEYS_THEME_JAMS, KEYS_THEME_LESSONS, KEYS_THEMES } from './escaleta.ts'
import { FLUTE_THEME_DRILLS, FLUTE_THEME_LESSONS, FLUTE_THEMES } from './flauta.ts'
import { HARP_THEME_DRILLS, HARP_THEME_JAMS, HARP_THEME_LESSONS, HARP_THEMES } from './gaita.ts'

export const THEMES: Record<InstrumentId, Theme[]> = { gaita: HARP_THEMES, flauta: FLUTE_THEMES, escaleta: KEYS_THEMES }
/** Só existem dentro de um tema: não contam para o nível nem para a trilha principal. */
export const THEME_LESSONS: Record<InstrumentId, Lesson[]> = { gaita: HARP_THEME_LESSONS, flauta: FLUTE_THEME_LESSONS, escaleta: KEYS_THEME_LESSONS }
export const THEME_DRILLS: Record<InstrumentId, Drill[]> = { gaita: HARP_THEME_DRILLS, flauta: FLUTE_THEME_DRILLS, escaleta: KEYS_THEME_DRILLS }
export { HARP_THEME_JAMS, KEYS_THEME_JAMS }
