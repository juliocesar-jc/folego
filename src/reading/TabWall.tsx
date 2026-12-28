import type { Phrase } from './phrase.ts'
import type { Mark } from './marks.ts'

interface Props {
  phrase: Phrase
  label: string
  at: number | null
  marks?: Mark[] | undefined
  /** Compassos por linha: dois na parede larga, um na alta. */
  perLine: 1 | 2
}

/** Nota curta não pode ficar estreita demais para o seu número. */
const room = (beats: number) => Math.max(0.62, beats)

/** A frase em furos: o traço embaixo de cada número tem o tamanho da nota. */
export function TabWall({ phrase: { notes, beatsPerBar }, label, at, marks, perLine }: Props) {
  // As pausas também ocupam lugar, senão o olho perde o tempo.
  const bars = Array.from({ length: 4 }, (_, b) => {
    const inside = notes.flatMap((n, i) => (Math.floor(n.start / beatsPerBar) === b ? [{ n, i }] : []))
    const cells: { beats: number; i: number | null }[] = []
    let time = b * beatsPerBar
    for (const { n, i } of inside) {
      if (n.start > time) cells.push({ beats: n.start - time, i: null })
      cells.push({ beats: n.beats, i })
      time = n.start + n.beats
    }
    const left = (b + 1) * beatsPerBar - time
    if (left > 0.01) cells.push({ beats: left, i: null })
    return cells
  })
  const lines = perLine === 2 ? [bars.slice(0, 2), bars.slice(2)] : bars.map((b) => [b])
  // O número é do tamanho que a célula mais apertada aguenta.
  const widest = Math.max(...lines.map((l) => l.flat().reduce((s, c) => s + room(c.beats), 0)))
  const tight = Math.min(...bars.flat().map((c) => (c.i === null ? 9 : room(c.beats) / (notes[c.i]!.label.length > 2 ? 2.3 : notes[c.i]!.label.length > 1 ? 1.6 : 0.9))))
  return (
    <div className="tab-wall" role="img" aria-label={label} style={{ '--fit': `${((tight / widest) * 94).toFixed(2)}cqw` } as React.CSSProperties} data-lines={lines.length}>
      {lines.map((line, l) => (
        <div className="tab-line" key={l}>
          {line.map((cells, b) => (
            <div className="tab-bar" key={b} style={{ flexGrow: cells.reduce((s, c) => s + room(c.beats), 0) }}>
              {cells.map(({ beats, i }, k) => (i === null
                ? <span key={k} className="tab-cell rest" style={{ flexGrow: room(beats) }}><i /></span>
                : (
                  <span key={k} className={`tab-cell ${notes[i]!.tone} ${i === at ? 'now' : ''} ${marks?.[i] ?? ''}`} style={{ flexGrow: room(beats) }}>
                    <b>{notes[i]!.label}</b><i />
                  </span>
                )))}
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}
