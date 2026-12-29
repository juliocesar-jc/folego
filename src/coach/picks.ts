import type { Focus } from './plan.ts'
import type { Block } from './plan.ts'

export type Source = { kind: 'daily' } | { kind: 'silent' } | { kind: 'template'; id: string } | { kind: 'focus'; focus: Focus }
export interface Picked { source: Source; minutes: number; swaps: Record<number, Block>; own: boolean }

/** O que a pessoa montou para hoje em cada instrumento. Vale até o primeiro bloco feito: abrir e desistir não desfaz. */
export const picks = new Map<string, Picked>()
