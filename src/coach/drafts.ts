import type { Block } from './plan.ts'

interface From { id?: string; name: string; blocks: Block[] }
/** Treino em montagem. Sobrevive a voltar, a recarregar e a fechar o app. */
export interface WorkoutDraft { from: From; inst: string; name: string; blocks: Block[] }

const KEY = 'folego:montagem'
const MOST = 6

function all(): WorkoutDraft[] {
  try {
    // Antes havia lugar para um só, guardado sem lista.
    const kept = [JSON.parse(localStorage.getItem(KEY) ?? '[]')].flat() as (WorkoutDraft | null)[]
    return kept.filter((d): d is WorkoutDraft => !!d && Array.isArray(d.blocks) && Array.isArray(d.from?.blocks))
  } catch {
    return []
  }
}
function write(list: WorkoutDraft[]) {
  try {
    if (list.length) localStorage.setItem(KEY, JSON.stringify(list.slice(0, MOST)))
    else localStorage.removeItem(KEY)
  } catch { /* Sem espaço, vale só enquanto a tela está aberta. */ }
}
/** O mesmo treino, no mesmo instrumento, a partir do mesmo ponto. */
const same = (d: WorkoutDraft, inst: string, from: From) => d.inst === inst && d.from.id === from.id && JSON.stringify(d.from.blocks) === JSON.stringify(from.blocks)

/** A montagem deste treino ou, sem dizer qual, a última mexida neste instrumento. */
export const readDraft = (inst: string, from?: From | null): WorkoutDraft | null => all().find((d) => (from ? same(d, inst, from) : d.inst === inst)) ?? null

/** Cada treino tem a própria montagem: abrir um não apaga a de outro. */
export const keepWorkout = (d: WorkoutDraft) => write([d, ...all().filter((o) => !same(o, d.inst, d.from))])
export const dropWorkout = (inst: string, from: From) => write(all().filter((o) => !same(o, inst, from)))
