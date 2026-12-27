import { useCallback, useEffect, useSyncExternalStore } from 'react'
import { loadAcervo, type Listed } from '../library/acervo.ts'
import { packedItems, type Item } from '../library/items.ts'
import type { Instrument } from '../music/instrument.ts'

/** O acervo aberto fica aqui, fora das telas: voltar para Músicas não pode recomeçar do vazio. */
let listed: Listed[] | 'broken' | null = null
let asked = false
const listeners = new Set<() => void>()
const tell = (value: typeof listed) => {
  listed = value
  listeners.forEach((l) => l())
}

export function askCollection() {
  if (asked) return
  asked = true
  loadAcervo().then(tell, () => {
    asked = false
    tell('broken')
  })
}

export function useCollection() {
  const value = useSyncExternalStore((l) => {
    listeners.add(l)
    return () => { listeners.delete(l) }
  }, () => listed)
  useEffect(askCollection, [])
  const retry = useCallback(() => {
    tell(null)
    askCollection()
  }, [])
  return { listed: Array.isArray(value) ? value : null, broken: value === 'broken', retry }
}

const items = new Map<string, Item[]>()
/** As linhas do acervo no instrumento escolhido, montadas uma vez só. */
export function itemsOf(list: Listed[], inst: Instrument): Item[] {
  const old = items.get(inst.id)
  if (old) return old
  const made = packedItems(list, inst)
  items.set(inst.id, made)
  return made
}
