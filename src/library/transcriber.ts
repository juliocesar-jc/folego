import type { Heard } from '../audio/listener.ts'
import { findBeat, nearest } from '../import/rhythm.ts'
import { tab } from '../music/harmonica.ts'
import type { Instrument } from '../music/instrument.ts'
import type { Item } from './draft.ts'

interface Sung {
  midi: number
  tab?: string
  from: number
  to: number
}

/** Mais curto que isto é passagem entre notas, não nota. */
const SHORTEST = 0.09

/** Anota o que a pessoa toca. Recebe um quadro por vez, em segundos. */
export class Transcriber {
  readonly notes: Sung[] = []
  private open: Sung | null = null
  private inst: Instrument
  private shift: number

  constructor(inst: Instrument) {
    this.inst = inst
    // As músicas ficam escritas para a gaita em Dó, qualquer que seja a usada.
    this.shift = inst.id === 'gaita' ? 60 - inst.harp.notes[0]!.midi : 0
  }

  push(heard: Heard, attack: boolean, at: number): void {
    const midi = 'midi' in heard ? heard.midi + this.shift : null
    if (this.open && (midi !== this.open.midi || attack)) this.close(at)
    if (midi !== null && !this.open) this.open = { midi, from: at, to: at, ...this.tabOf(heard) }
    if (this.open) this.open.to = at
  }

  private tabOf(heard: Heard): { tab?: string } {
    if (this.inst.id !== 'gaita' || !('midi' in heard)) return {}
    if (heard.kind === 'note') {
      // A mesma nota no 2 aspirado e no 3 soprado: fica a do furo mais próximo da anterior.
      const last = this.notes.at(-1)?.tab?.startsWith('-') ? 'draw' : 'blow'
      return { tab: tab(heard.notes.find((n) => n.dir === last) ?? heard.notes[0]!) }
    }
    const { hole, dir } = heard.from
    if (heard.kind === 'over') return { tab: tab({ hole, dir, over: true }) }
    return { tab: tab({ hole, dir, bend: heard.from.midi - heard.midi }) }
  }

  private close(at: number): void {
    const note = this.open!
    this.open = null
    note.to = at
    if (at - note.from >= SHORTEST) this.notes.push(note)
  }

  /** Fecha a última nota e transforma segundos em figuras. */
  finish(at: number): { items: Item[]; bpm: number } {
    if (this.open) this.close(at)
    const { notes } = this
    if (notes.length < 2) return { items: notes.map(({ midi, tab: t }) => ({ midi, beats: 1, ...(t ? { tab: t } : {}) })), bpm: 90 }
    const gaps = notes.slice(1).map((n, i) => n.from - notes[i]!.from)
    const beat = findBeat(gaps)
    const items = notes.flatMap((n, i): Item[] => {
      const base = { midi: n.midi, ...(n.tab ? { tab: n.tab } : {}) }
      const sounding = nearest((n.to - n.from) / beat)
      if (i === notes.length - 1) return [{ ...base, beats: Math.max(1, sounding) }]
      const whole = nearest(gaps[i]! / beat)
      // Só vira pausa quando o silêncio é claro: respirar entre notas é normal.
      return whole - sounding >= 0.5 && sounding <= whole * 0.6 ? [{ ...base, beats: sounding }, { midi: null, beats: whole - sounding }] : [{ ...base, beats: whole }]
    })
    return { items, bpm: Math.round(60 / beat) }
  }
}
