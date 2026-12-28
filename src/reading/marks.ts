import type { Verdict } from '../practice/rhythm.ts'

/** O que fica desenhado sobre cada nota depois da leitura. */
export type Mark = Verdict | null

/** Sem relógio não existe fora do tempo: ali o meio ponto é a nota que saiu na segunda tentativa. */
export const markOf = (points: number): Verdict => (points === 1 ? 'ok' : points === 0.5 ? 'off' : 'wrong')
