import type { Instrument, Play } from '../music/instrument.ts'
import { voicesOf } from '../music/instrument.ts'
import { fingering } from '../music/recorder.ts'
import { FluteModel } from './FluteModel.tsx'
import { HarpModel } from './HarpModel.tsx'
import { MelodicaModel } from './MelodicaModel.tsx'

export interface ModelProps {
  inst: Instrument
  lit: Play[]
  target?: Play
  /** Posição a manter entre uma nota e outra: na flauta os dedos não levantam para articular. */
  held?: Play
  /** Mostra quem toca, além do instrumento. */
  player?: boolean
  label: string
  onSlow: () => void
}

/** Um pedaço só do app: baixa na primeira vez que um instrumento 3D aparece. */
export default function Model({ inst, lit, target, held, player = false, label, onSlow }: ModelProps) {
  if (inst.id === 'gaita') {
    return <HarpModel letter={inst.harp.label.letter} lit={lit.flatMap((p) => p.spot ?? [])} targets={target && voicesOf(target).flatMap((p) => p.spot ?? [])} player={player} label={label} onSlow={onSlow} />
  }
  if (inst.id === 'flauta') {
    const shown = target ?? held ?? lit[0]
    return (
      <FluteModel shape={shown ? fingering(inst.system, shown.midi) : null} sounding={lit.length > 0} right={player || (!!target && lit.some((p) => p.midi === target.midi))} label={label} onSlow={onSlow} />
    )
  }
  return <MelodicaModel keys={inst.keys} lit={lit} targets={target ? voicesOf(target) : held && !lit.length ? voicesOf(held) : []} label={label} onSlow={onSlow} />
}
