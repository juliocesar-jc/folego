import { voicesOf, type Instrument, type Play } from '../music/instrument.ts'
import { Harmonica } from './Harmonica.tsx'
import { HarpView } from './HarpView.tsx'
import { KeyboardView } from './KeyboardView.tsx'
import { RecorderView } from './RecorderView.tsx'

interface Props {
  inst: Instrument
  /** Notas soando agora. */
  lit?: Play[]
  /** Nota pedida. */
  target?: Play
  /** Versão grande, com a gaita em 3D. */
  big?: boolean
  /** Frase para leitores de tela. */
  say?: string
}

const NOTHING: Play[] = []

/** O instrumento em uso mostrando onde e como tocar. */
export function InstrumentView({ inst, lit = NOTHING, target, big = false, say = '' }: Props) {
  if (inst.id === 'flauta') return <RecorderView system={inst.system} lit={lit} target={target} label={`Flauta doce. ${say}`} />
  const targets = target ? voicesOf(target) : NOTHING
  if (inst.id === 'escaleta') return <KeyboardView keys={inst.keys} lit={lit} targets={targets} label={`Escaleta. ${say}`} />
  const props = {
    letter: inst.harp.label.letter,
    lit: lit.flatMap((p) => p.spot ?? []),
    targets: targets.flatMap((p) => p.spot ?? []),
    label: `Gaita em ${inst.harp.label.name}. ${say}`,
  }
  return big ? <HarpView {...props} /> : <Harmonica {...props} />
}
