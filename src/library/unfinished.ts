import type { Draft } from './draft.ts'

const KEY = 'folego:rascunho'

/** A melodia que ficou pela metade. Sobrevive a recarregar, a voltar e a fechar o app. */
export function unfinished(): Draft | null {
  try {
    const draft = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Draft | null
    return draft && Array.isArray(draft.items) && draft.items.length ? draft : null
  } catch {
    return null
  }
}

export function keepDraft(draft: Draft | null) {
  try {
    if (draft?.items.length) localStorage.setItem(KEY, JSON.stringify(draft))
    else localStorage.removeItem(KEY)
  } catch { /* Sem espaço, o rascunho vale só enquanto a tela está aberta. */ }
}
