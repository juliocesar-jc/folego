import type { Heard } from '../audio/listener.ts'

/** Uma nota tocada, na unidade de tempo de quem ouviu. */
export interface Played {
  midi: number
  from: number
  to: number
}

export const midiOf = (h: Heard): number | null => (h.kind === 'note' || h.kind === 'bend' || h.kind === 'over' ? h.midi : null)

/** Falha mais curta que isto no meio da nota é do ouvido do app, não da pessoa. */
const GAP = 0.09
/** Som mais curto que isto é a passagem de uma nota para outra. */
const SHORT = 0.07
/** O ataque chega um pouco depois do começo da nota: logo de cara, não é outra. */
const FRESH = 0.13

/** Junta a leitura de cada quadro em notas com começo e fim, em segundos. */
export class Notebook {
  readonly notes: Played[] = []
  private now: Played | null = null

  /** Devolve a nota que está soando, se houver. */
  push(t: number, midi: number | null, attack = false): Played | null {
    const n = this.now
    if (midi === null) {
      if (n && t - n.to > GAP) this.close()
      return this.now
    }
    if (n && midi === n.midi && !(attack && t - n.from > FRESH) && t - n.to <= GAP) {
      n.to = t
      return n
    }
    this.close()
    this.now = { midi, from: t, to: t }
    return this.now
  }

  close() {
    if (this.now && this.now.to - this.now.from >= SHORT) this.notes.push(this.now)
    this.now = null
  }

  get sounding(): Played | null {
    return this.now
  }
}
