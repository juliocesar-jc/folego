import type { Badge } from '../coach/badges.ts'
import { Medal } from './Medal.tsx'

/** Vitrine de medalhas: as ganhas em esmalte, as outras em gesso, com quanto falta. */
export function Medals({ list }: { list: Badge[] }) {
  return (
    <ul className="medals" tabIndex={0} aria-label="Medalhas">
      {list.map((b) => {
        const got = b.have >= b.need
        return (
          <li key={b.id} className={got ? 'got' : ''}>
            <Medal of={b.id} got={got} />
            <strong>{b.name}</strong>
            <small>{b.text}{got && <span className="unseen">. Conquistada</span>}</small>
            {!got && b.need > 1 && <span className="medal-due"><i style={{ '--part': b.have / b.need } as React.CSSProperties} />{b.have} de {b.need}</span>}
          </li>
        )
      })}
    </ul>
  )
}
