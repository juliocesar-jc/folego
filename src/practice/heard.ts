import type { Heard } from '../audio/listener.ts'
import { playOf, spotPlay, voicesOf, type Instrument, type Play } from '../music/instrument.ts'

/** Só muda quando a tela precisa mudar, para não redesenhar a cada quadro. */
export const heardKey = (h: Heard) =>
  h.kind === 'chord' ? `chord${h.midis}:${h.missing}:${h.extra}` : h.kind === 'two' ? `two${h.dir}${h.holes[0]}` : 'midi' in h ? `${h.kind}${h.midi}:${Math.round(h.cents / 5)}` : h.kind

/** O que acender no desenho. */
export function heardPlays(inst: Instrument, h: Heard, steps: Play[] = []): Play[] {
  if (h.kind === 'chord') {
    // O mesmo Sol sai soprando o 3 ou aspirando o 2: quem decide é o acorde do exercício.
    const all = steps.flatMap(voicesOf)
    const extra = h.extra === null ? null : playOf(inst, h.extra)
    return [...h.midis.flatMap((m) => all.find((p) => p.midi === m) ?? []), ...(extra ? [extra] : [])]
  }
  if (inst.id === 'gaita') {
    if (h.kind === 'two') return h.holes.map((hole) => spotPlay(inst.harp, { hole, dir: h.dir }))
    if (h.kind === 'note') return h.notes.map((n) => spotPlay(inst.harp, { hole: n.hole, dir: n.dir }))
    if (h.kind === 'bend' || h.kind === 'over') return [spotPlay(inst.harp, { hole: h.from.hole, dir: h.from.dir })]
    return []
  }
  const play = 'midi' in h ? playOf(inst, h.midi) : null
  return play ? [play] : []
}
