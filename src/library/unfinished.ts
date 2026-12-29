import type { Draft } from './draft.ts'

const KEY = 'folego:rascunho'
const MOST = 6

function all(): Draft[] {
  try {
    // Antes havia lugar para um só, guardado sem lista.
    const kept = [JSON.parse(localStorage.getItem(KEY) ?? '[]')].flat() as (Draft | null)[]
    return kept.filter((d): d is Draft => !!d && Array.isArray(d.items) && d.items.length > 0)
  } catch {
    return []
  }
}
function write(list: Draft[]) {
  try {
    if (list.length) localStorage.setItem(KEY, JSON.stringify(list.slice(0, MOST)))
    else localStorage.removeItem(KEY)
  } catch { /* Sem espaço, o rascunho vale só enquanto a tela está aberta. */ }
}

/** A melodia que ficou pela metade, a mais recente ou a pedida. Sobrevive a recarregar, a voltar e a fechar o app. */
export const unfinished = (id?: string): Draft | null => all().find((d) => !id || d.id === id) ?? null

/** Cada melodia tem o próprio rascunho: mexer em uma não apaga a outra. */
export const keepDraft = (draft: Draft) => write([...(draft.items.length ? [draft] : []), ...all().filter((d) => d.id !== draft.id)])
export const dropDraft = (id: string) => write(all().filter((d) => d.id !== id))
