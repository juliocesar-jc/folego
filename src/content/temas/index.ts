import type { InstrumentId } from '../../music/instrument.ts'
import type { Drill, Lesson, Theme } from '../types.ts'
import { KEYS_THEME_DRILLS, KEYS_THEME_JAMS, KEYS_THEME_LESSONS, KEYS_THEMES } from './escaleta.ts'
import { FLUTE_THEME_DRILLS, FLUTE_THEME_LESSONS, FLUTE_THEMES } from './flauta.ts'
import { HARP_THEME_DRILLS, HARP_THEME_JAMS, HARP_THEME_LESSONS, HARP_THEMES } from './gaita.ts'
import { RHYTHM_DRILLS, RHYTHM_LESSONS, RHYTHM_THEME } from './ritmo.ts'

export const THEMES: Record<InstrumentId, Theme[]> = { gaita: [RHYTHM_THEME('gaita'), ...HARP_THEMES], flauta: [RHYTHM_THEME('flauta'), ...FLUTE_THEMES], escaleta: [RHYTHM_THEME('escaleta'), ...KEYS_THEMES] }
/** Só existem dentro de um tema: não contam para o nível nem para a trilha principal. */
export const THEME_LESSONS: Record<InstrumentId, Lesson[]> = { gaita: [...HARP_THEME_LESSONS, ...RHYTHM_LESSONS('gaita')], flauta: [...FLUTE_THEME_LESSONS, ...RHYTHM_LESSONS('flauta')], escaleta: [...KEYS_THEME_LESSONS, ...RHYTHM_LESSONS('escaleta')] }
export const THEME_DRILLS: Record<InstrumentId, Drill[]> = { gaita: [...HARP_THEME_DRILLS, ...RHYTHM_DRILLS('gaita')], flauta: [...FLUTE_THEME_DRILLS, ...RHYTHM_DRILLS('flauta')], escaleta: [...KEYS_THEME_DRILLS, ...RHYTHM_DRILLS('escaleta')] }
export { HARP_THEME_JAMS, KEYS_THEME_JAMS }
