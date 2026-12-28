import type { Play } from '../music/instrument.ts'
import type { AtlasNote } from './notes.ts'
import { toneOf, type PlateProps } from './plate.ts'

const isBlack = (midi: number) => [1, 3, 6, 8, 10].includes(midi % 12)

/** Lugar de cada tecla, medido em teclas brancas a partir da esquerda. */
export function keyPlaces(midis: number[]): { left: number; width: number; black: boolean }[] {
  let white = 0
  return midis.map((m) => (isBlack(m) ? { left: white - 0.32, width: 0.64, black: true } : { left: white++, width: 1, black: false }))
}

/** O teclado inteiro, com o nome gravado em cada tecla e o dedo de quem está na escala ou no acorde. */
export function KeyPlate({ notes, at, lit, path, names, onPick, tab, fingers }: PlateProps & { fingers: Map<number, Play> | null }) {
  const places = keyPlaces(notes.map((n) => n.play.midi))
  const whites = places.filter((p) => !p.black).length
  const key = (n: AtlasNote, i: number) => {
    const { left, width, black } = places[i]!
    const name = names?.get(n.play.midi % 12) ?? n.spelled
    const finger = fingers?.get(n.play.midi)?.finger
    return (
      <button key={n.play.midi} id={`nota-${i}`} tabIndex={i === tab ? 0 : -1} aria-pressed={i === at} aria-label={`${name.name}${finger ? `, dedo ${finger}` : ''}`}
        className={`ivory ${black ? 'black' : 'white'} ${toneOf(i, { lit, path })}`}
        style={{ left: `${(left / whites) * 100}%`, width: `${(width / whites) * 100}%` }} onClick={() => onPick(i)}>
        {finger && <i>{finger}</i>}
        <strong>{black ? <>{name.name.slice(0, -1)}<sup>{name.name.at(-1)}</sup></> : name.name}</strong>
      </button>
    )
  }
  return (
    <div className="key-plate" role="group" aria-label="Teclas" style={{ '--whites': whites } as React.CSSProperties}>
      <div className="key-bed">
        {notes.map((n, i) => !places[i]!.black && key(n, i))}
        {notes.map((n, i) => places[i]!.black && key(n, i))}
      </div>
    </div>
  )
}
