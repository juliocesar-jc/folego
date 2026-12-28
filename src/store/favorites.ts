import { useCallback, useMemo } from 'react'
import type { Favorite } from './db.ts'
import { FAVORITES_LIMIT, favoriteKey as keyOf } from './merge.ts'
import { useStore } from './store.tsx'

export type Fav = Omit<Favorite, 'at'>

/** Qualquer música pode ser favorita: do app, do acervo, trazida pela pessoa ou só conhecida de nome. */
export function useFavorites() {
  const { settings: { favorites, wishes }, set } = useStore()
  const list = useMemo<Favorite[]>(() => favorites ?? wishes.map((w) => ({ ...w, at: 0 })), [favorites, wishes])
  const keys = useMemo(() => new Set(list.map(keyOf)), [list])
  const has = useCallback((f: Fav) => keys.has(keyOf(f)), [keys])
  const toggle = useCallback((f: Fav) => {
    const key = keyOf(f)
    set({ favorites: keys.has(key) ? list.filter((o) => keyOf(o) !== key) : [{ ...f, at: Date.now() }, ...list].slice(0, FAVORITES_LIMIT) })
  }, [keys, list, set])
  return { list, has, toggle }
}
