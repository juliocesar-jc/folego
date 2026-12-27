import { useCallback, useMemo } from 'react'
import { plain } from '../text.ts'
import type { Favorite } from './db.ts'
import { useStore } from './store.tsx'

const LIMIT = 500
export type Fav = Omit<Favorite, 'at'>
const keyOf = ({ id, title, artist }: Fav) => id ?? plain(`${title}|${artist}`).replace(/[^\p{L}\p{N}|]/gu, '')

/** Qualquer música pode ser favorita: do app, do acervo, trazida pela pessoa ou só conhecida de nome. */
export function useFavorites() {
  const { settings: { favorites, wishes }, set } = useStore()
  const list = useMemo<Favorite[]>(() => favorites ?? wishes.map((w) => ({ ...w, at: 0 })), [favorites, wishes])
  const keys = useMemo(() => new Set(list.map(keyOf)), [list])
  const has = useCallback((f: Fav) => keys.has(keyOf(f)), [keys])
  const toggle = useCallback((f: Fav) => {
    const key = keyOf(f)
    set({ favorites: keys.has(key) ? list.filter((o) => keyOf(o) !== key) : [{ ...f, at: Date.now() }, ...list].slice(0, LIMIT) })
  }, [keys, list, set])
  return { list, has, toggle }
}
