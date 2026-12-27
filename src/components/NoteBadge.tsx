import { tab, type HarpNote } from '../music/harmonica.ts'
import { noteName } from '../music/notes.ts'

interface Props {
  note: HarpNote
  flats: boolean
  verb: string
  also?: HarpNote
}

/** A tablatura em destaque, com direção escrita e nome da nota. */
export function NoteBadge({ note, flats, verb, also }: Props) {
  const { name, letter } = noteName(note.midi, flats)
  return (
    <div className={`badge ${note.dir}`}>
      <span className="badge-tab">{tab(note).replace('-', '−')}</span>
      <span className="badge-text">
        <strong>{verb}</strong>
        <span className="badge-note">
          {name} <span className="letter">({letter})</span>
        </span>
        {also && <span className="badge-also">ou {tab(also).replace('-', '−')}, é a mesma nota</span>}
      </span>
    </div>
  )
}
