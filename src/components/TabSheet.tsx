import type { Arrangement } from '../music/arrange.ts'
import type { InstrumentId } from '../music/instrument.ts'
import { barsOf } from '../music/song.ts'

/** Tablatura completa, para ler ou decorar longe do microfone. */
export function TabSheet({ arrangement, inst }: { arrangement: Arrangement; inst: InstrumentId }) {
  const { notes, beatsPerBar } = arrangement
  return (
    <section className="card">
      <h2>{inst === 'gaita' ? 'Tablatura' : 'Notas'}</h2>
      <p className="hint">
        {inst === 'gaita' && <><span className="key blow">4</span> soprar <span className="key draw">−4</span> aspirar. Um risco depois do número pede bend. </>}
        Cada quadro é um compasso.
      </p>
      <ol className="sheet-music">
        {Array.from({ length: barsOf(arrangement) }, (_, bar) => {
          const from = bar * beatsPerBar
          const inside = notes.filter((n) => n.start >= from - 0.01 && n.start < from + beatsPerBar - 0.01)
          return (
            <li key={bar} style={{ '--n': Math.max(2, inside.length) } as React.CSSProperties}>
              {inside.length === 0 && <span className="hint">pausa</span>}
              {inside.map((n) => (
                <span key={n.start} className={`sheet-note ${n.tone}`} style={{ flexGrow: n.beats }}><b>{n.label}</b><small>{n.sub}</small></span>
              ))}
            </li>
          )
        })}
      </ol>
    </section>
  )
}
