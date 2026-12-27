import { useSyncExternalStore } from 'react'
import type { Song } from './music/song.ts'

export interface Playing {
  song: Song
  /** Posição da melodia agora, em tempos. */
  at: () => number
}

let now: Playing | null = null
const listeners = new Set<() => void>()
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => { listeners.delete(l) }
}

/** O que está soando na lista. Fica fora do React para as capas não redesenharem a tela inteira. */
export function setPlaying(next: Playing | null) {
  now = next
  listeners.forEach((l) => l())
}
export const usePlaying = (id: string) => useSyncExternalStore(subscribe, () => (now?.song.id === id ? now : null))
