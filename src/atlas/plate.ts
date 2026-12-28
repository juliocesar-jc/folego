import type { AtlasNote } from './notes.ts'
import type { Spelled } from './theory.ts'

export interface PlateProps {
  notes: AtlasNote[]
  /** Nota escolhida ou soando. */
  at: number | null
  /** Notas da escala ou do acorde; as outras se apagam. */
  lit: Set<number> | null
  /** As que entram no exercício. */
  path: Set<number> | null
  /** Nome de cada altura no tom em uso. */
  names: Map<number, Spelled> | null
  /** Quem recebe o Tab do teclado: uma parada só para a prancha inteira. */
  tab: number
  onPick: (index: number) => void
}

/** Apagada, no tom, ou parte do que se vai tocar. */
export const toneOf = (i: number, { lit, path }: Pick<PlateProps, 'lit' | 'path'>) => (!lit ? '' : path?.has(i) ? 'in' : lit.has(i) ? 'near' : 'dim')
