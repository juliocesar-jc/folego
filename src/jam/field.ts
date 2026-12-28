import { bentNotes } from '../music/harmonica.ts'
import { playOf, range, spotPlay, type Instrument, type Play } from '../music/instrument.ts'
import { chordClasses, type Clima } from './climas.ts'

/** Tudo o que sai do instrumento. Na gaita, os bends só entram para quem já faz; overblow fica de fora. */
export function playable(inst: Instrument, bends: boolean): Play[] {
  if (inst.id === 'gaita') {
    const spots = [...inst.harp.notes, ...(bends ? bentNotes(inst.harp).filter((n) => !n.over) : [])]
    return spots.map(({ midi: _, ...spot }) => spotPlay(inst.harp, spot))
  }
  const [low, high] = range(inst)
  return Array.from({ length: high - low + 1 }, (_, i) => low + i).flatMap((m) => playOf(inst, m) ?? [])
}

export type Role = 'chord' | 'scale' | null

/** O que cada nota é agora: do acorde, da escala ou de fora. */
export function rolesFor(clima: Pick<Clima, 'scale'>, bar: string, tonic: number) {
  const chord = new Set(chordClasses(bar, tonic))
  const scale = new Set(clima.scale.map((s) => (s + tonic) % 12))
  return (midi: number): Role => (chord.has(midi % 12) ? 'chord' : scale.has(midi % 12) ? 'scale' : null)
}
