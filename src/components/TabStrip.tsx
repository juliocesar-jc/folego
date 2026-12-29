import { useMemo, type Ref } from 'react'
import type { Verdict } from '../practice/rhythm.ts'
import type { PlayNote } from '../music/arrange.ts'

interface Props {
  notes: PlayNote[]
  index: number
  verdicts?: (Verdict | null)[]
  /** Compasso, para as linhas divisórias. */
  beatsPerBar?: number
  bars?: number
  /** Nas músicas com ritmo, quem move a faixa é o relógio. */
  track?: Ref<HTMLOListElement>
}

export const VERDICT: Record<Verdict, { sign: string; name: string }> = {
  ok: { sign: '✓', name: 'certa' },
  off: { sign: '~', name: 'fora do tempo' },
  wrong: { sign: '×', name: 'outra nota' },
  missed: { sign: '–', name: 'não ouvi' },
}

/** Tablatura que corre da direita para a esquerda, com a nota atual sempre no mesmo lugar. */
export function TabStrip({ notes, index, verdicts, beatsPerBar, bars = 0, track }: Props) {
  const at = notes[index]?.start ?? (notes.at(-1)?.start ?? 0) + 1
  // Acordes têm nomes mais longos: “−123”, “Dó maior”.
  const wide = notes.some((n) => n.label.length > 3 || n.sub.includes(' '))
  // A fita estica nas músicas de notas curtas, para o nome caber. Um enfeite isolado conta só em parte.
  const short = useMemo(() => {
    const beats = notes.map((n) => n.beats).sort((a, b) => a - b)
    const usual = beats[Math.floor(notes.length * 0.05)] ?? 1
    return Math.max(beats[0] ?? 1, usual * 0.7)
  }, [notes])
  return (
    <div className={wide ? 'strip wide' : 'strip'} style={{ '--short': short } as React.CSSProperties} role="group" aria-label="Tablatura">
      <span className="playhead" aria-hidden="true" />
      <ol ref={track} className={track ? 'clocked' : ''} style={{ '--at': track ? 0 : at } as React.CSSProperties}>
        {beatsPerBar && Array.from({ length: bars + 1 }, (_, i) => (
          <li key={`bar${i}`} className="barline" aria-hidden="true" style={{ '--start': i * beatsPerBar } as React.CSSProperties} />
        ))}
        {notes.map((n, i) => {
          const verdict = verdicts?.[i]
          const state = verdict ?? (!verdicts && i < index ? 'ok' : i === index ? 'now' : '')
          return (
            <li
              key={i}
              className={`cell ${n.tone} ${state}`}
              aria-current={i === index ? 'step' : undefined}
              style={{ '--start': n.start, '--beats': n.beats, '--letters': Math.max(n.label.length, 2) } as React.CSSProperties}
            >
              <b>{n.label}</b>
              <small>{n.sub}</small>
              {verdict && <i aria-label={VERDICT[verdict].name}>{VERDICT[verdict].sign}</i>}
            </li>
          )
        })}
      </ol>
    </div>
  )
}
