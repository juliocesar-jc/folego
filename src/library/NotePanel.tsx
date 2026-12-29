import type { Instrument } from '../music/instrument.ts'
import { usesFlats } from '../music/instrument.ts'
import { noteName } from '../music/notes.ts'
import { Icon } from '../components/Icon.tsx'
import type { Item } from './draft.ts'
import { doubtful, HIGHEST, LOWEST, mergeable, splittable, WHY } from './review.ts'

const AT = { gaita: 'Na gaita', flauta: 'Na flauta', escaleta: 'Na escaleta' }

interface Props {
  inst: Instrument
  items: Item[]
  at: number
  /** A gravação desta música ainda está na memória. */
  recorded: boolean
  onVoice: () => void
  onNote: () => void
  onPitch: (midi: number) => void
  onMerge: () => void
  onSplit: () => void
  onConfirm: () => void
}

/** A nota escolhida de perto: ouvir a própria voz e o instrumento, e corrigir com um toque. */
export function NotePanel({ inst, items, at, recorded, onVoice, onNote, onPitch, onMerge, onSplit, onConfirm }: Props) {
  const it = items[at]!
  const midi = it.midi!
  const name = (m: number) => noteName(m, usesFlats(inst)).name
  const doubt = doubtful(it)
  const steps = [[-1, '− meio tom'], [1, '+ meio tom'], [-12, '− oitava'], [12, '+ oitava']] as const
  return (
    <div className="note-panel" role="group" aria-label="Nota escolhida">
      <p className="note-title" role="status">
        <b>{name(midi)}</b>
        {doubt
          ? <span className="note-why"><i className="doubt-shape" aria-hidden="true">?</i>Conferir: {WHY[it.why ?? 'weak'].toLowerCase()}</span>
          : <span className="hint">Nota {items.slice(0, at + 1).filter((i) => i.midi !== null).length} de {items.filter((i) => i.midi !== null).length}</span>}
      </p>
      <div className="note-row two">
        {it.heard && <button className="quiet" disabled={!recorded} onClick={onVoice}><Icon name="mic" />Minha voz</button>}
        <button className="quiet" onClick={onNote}><Icon name="sound" />{AT[inst.id]}</button>
      </div>
      {it.heard && !recorded && <p className="hint">A gravação não fica guardada: para ouvir sua voz, cante de novo.</p>}
      <div className="note-row nudge">
        {it.other !== undefined && <button className="quiet other" onClick={() => onPitch(it.other!)}><Icon name="swap" />Trocar por {name(it.other)}</button>}
        {steps.map(([by, label]) => <button key={by} className="quiet" disabled={midi + by < LOWEST || midi + by > HIGHEST} onClick={() => onPitch(midi + by)}>{label}</button>)}
      </div>
      <div className="note-row reshape">
        <button className="quiet" disabled={mergeable(items, at) < 0} onClick={onMerge}>Juntar com a próxima</button>
        <button className="quiet" disabled={!splittable(items, at)} onClick={onSplit}>Dividir em duas</button>
        {doubt && <button className="quiet" onClick={onConfirm}><Icon name="check" />Está certa</button>}
      </div>
    </div>
  )
}
