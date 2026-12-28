import { HARP_KEYS, type HarpKey } from '../music/harmonica.ts'
import { QUALITIES, SCALES, type Quality } from './theory.ts'

/** O que a pessoa estava consultando, para a prancha abrir onde ficou. */
export interface Setup {
  tonic: number
  scale: string
  root: number
  quality: Quality
  /** Gaita da prancha. Sem escolha, é a que está nos ajustes. */
  harp: HarpKey | null
  harpChord: number
  place: number
}

const KEY = 'folego:notas'
export const START: Setup = { tonic: 0, scale: 'maior', root: 0, quality: 'maior', harp: null, harpChord: 0, place: 0 }
const small = (n: unknown, below: number) => Number.isInteger(n) && (n as number) >= 0 && (n as number) < below

/** Só aceita o que ainda existe: uma gravação de outra versão não pode travar a tela. */
export function parseSetup(text: string | null): Setup {
  try {
    const s = JSON.parse(text ?? 'null') as Setup | null
    if (s && small(s.tonic, 12) && small(s.root, 12) && small(s.harpChord, 12) && small(s.place, 12) && SCALES.some((x) => x.id === s.scale)
      && QUALITIES.includes(s.quality) && (s.harp === null || HARP_KEYS.includes(s.harp))) return s
  } catch { /* Gravação estragada: começa do padrão. */ }
  return START
}

export function readSetup(): Setup {
  try { return parseSetup(localStorage.getItem(KEY)) } catch { return START }
}
export function writeSetup(s: Setup) {
  try { localStorage.setItem(KEY, JSON.stringify(s)) } catch { /* Sem espaço, só não lembra. */ }
}
