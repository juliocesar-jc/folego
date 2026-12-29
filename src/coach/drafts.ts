import type { Block } from './plan.ts'

/** Treino em montagem. Sobrevive a voltar, a recarregar e a fechar o app. */
export interface WorkoutDraft { from: { id?: string; name: string; blocks: Block[] }; inst: string; name: string; blocks: Block[] }

const KEY = 'folego:montagem'

export function readDraft(): WorkoutDraft | null {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) ?? 'null') as WorkoutDraft | null
    return d && Array.isArray(d.blocks) && Array.isArray(d.from?.blocks) ? d : null
  } catch {
    return null
  }
}

export function keepWorkout(d: WorkoutDraft | null) {
  try {
    if (d) localStorage.setItem(KEY, JSON.stringify(d))
    else localStorage.removeItem(KEY)
  } catch { /* Sem espaço, vale só enquanto a tela está aberta. */ }
}
