/** Telas para onde uma resposta do coach pode levar. */
export const SCREENS = ['laboratorio/bend', 'laboratorio/vibrato', 'laboratorio/articulacao', 'improvisar', 'leitura', 'notas', 'afinador', 'metronomo', 'montar'] as const
export type ScreenId = (typeof SCREENS)[number]

export const TEXT_LIMIT = 600
