import { tab, type Harp } from '../music/harmonica.ts'
import { BENDS, dropName, holeName, noteOf, sameSpot, type BendSpot } from './bend.ts'
import type { Marks } from './marks.ts'

interface Props {
  harp: Harp
  chosen: BendSpot
  marks: Marks['bends']
  onChoose: (spot: BendSpot) => void
}

const HOLES = Array.from({ length: 10 }, (_, i) => i + 1)

/** A gaita de frente com os bends que cada furo guarda: os soprados sobem dele, os aspirados descem. Os que já saíram ficam acesos. */
export function HarpMap({ harp, chosen, marks, onChoose }: Props) {
  const won = BENDS.filter((b) => marks[tab(b)]).length
  const cell = (b: BendSpot) => {
    const mark = marks[tab(b)]
    const best = mark ? `, melhor: ${mark.held.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} segundos` : ''
    return (
      <button key={tab(b)} className={mark ? 'has' : ''} aria-pressed={sameSpot(b, chosen)} onClick={() => onChoose(b)}
        aria-label={`${holeName(b)}, ${dropName(b.bend)} abaixo, ${noteOf(harp, b)}${best}`}>{noteOf(harp, b)}</button>
    )
  }
  return (
    <section className="harp-map" aria-label="Mapa dos bends">
      <p><strong>{won}</strong> de {BENDS.length} bends</p>
      <ol>
        {HOLES.map((hole) => {
          const of = (dir: 'blow' | 'draw') => BENDS.filter((b) => b.hole === hole && b.dir === dir)
          return (
            <li key={hole} data-at={chosen.hole === hole}>
              <div className="up">{of('blow').toReversed().map(cell)}</div>
              <span aria-hidden="true">{hole}</span>
              <div className="down">{of('draw').map(cell)}</div>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
