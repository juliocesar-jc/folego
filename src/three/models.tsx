import type { Instrument, Play } from '../music/instrument.ts'
import { voicesOf } from '../music/instrument.ts'
import { fingering } from '../music/recorder.ts'
import { FluteModel } from './FluteModel.tsx'
import { HarpModel } from './HarpModel.tsx'
import { preload } from './load.ts'
import { MelodicaModel } from './MelodicaModel.tsx'

export interface ModelProps {
  inst: Instrument
  lit: Play[]
  target?: Play
  /** Posição a manter entre uma nota e outra: na flauta os dedos não levantam para articular. */
  held?: Play
  /** Nota que vem logo em seguida: as mãos se adiantam. */
  next?: Play
  /** Mostra quem toca, além do instrumento. */
  player?: boolean
  label: string
  onSlow: () => void
}

const spots = (p?: Play) => (p ? voicesOf(p).flatMap((n) => n.spot ?? []) : [])

/** Um pedaço só do app: baixa na primeira vez que um instrumento 3D aparece. */
export default function Model({ inst, lit, target, held, next, player = false, label, onSlow }: ModelProps) {
  if (inst.id === 'gaita') {
    preload('gaita', player)
    return <HarpModel letter={inst.harp.label.letter} lit={lit.flatMap((p) => p.spot ?? [])} targets={spots(target)} next={spots(next ?? held)} player={player} label={label} onSlow={onSlow} />
  }
  if (inst.id === 'flauta') {
    preload('flauta', true)
    const shown = target ?? held ?? lit[0]
    return (
      <FluteModel
        shape={shown ? fingering(inst.system, shown.midi) : null} next={next ? fingering(inst.system, next.midi) : null}
        sounding={lit.length > 0} right={player || (!!target && lit.some((p) => p.midi === target.midi))} asking={target?.label} label={label} onSlow={onSlow}
      />
    )
  }
  preload(inst.keys === 37 ? 'escaleta-37' : 'escaleta', true)
  return (
    <MelodicaModel
      keys={inst.keys} lit={lit} targets={target ? voicesOf(target) : held && !lit.length ? voicesOf(held) : []} next={next && voicesOf(next)}
      asking={target?.label} player={player} label={label} onSlow={onSlow}
    />
  )
}
