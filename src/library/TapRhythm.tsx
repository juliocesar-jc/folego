import { useEffect, useRef, useState } from 'react'
import { evenNotes, fromTaps } from '../import/rhythm.ts'
import type { Pasted } from '../import/text.ts'
import { noteName } from '../music/notes.ts'
import { itemsOf, type Item } from './draft.ts'

interface Props {
  pasted: Pasted
  onDone: (items: Item[], bpm: number) => void
}

/** Texto não traz ritmo: a pessoa canta por dentro e bate uma vez por nota. */
export function TapRhythm({ pasted: { midis, tabs }, onDone }: Props) {
  const [taps, setTaps] = useState<number[]>([])
  const finish = useRef(onDone)
  finish.current = onDone
  const name = (i: number) => tabs?.[i]?.replace('-', '−') ?? noteName(midis[i]!).name
  const deliver = (notes: ReturnType<typeof evenNotes>, bpm: number) =>
    finish.current(itemsOf(notes.map((n, i) => ({ ...n, ...(tabs?.[i] ? { tab: tabs[i] } : {}) }))), bpm)
  const tap = () => setTaps((t) => (t.length < midis.length ? [...t, performance.now() / 1000] : t))
  const done = taps.length === midis.length

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat) return
      e.preventDefault()
      tap()
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  })

  return (
    <section className="tapper">
      <h1>Agora, o ritmo</h1>
      <p>Cante a música por dentro e bata uma vez para cada nota. São {midis.length}. A duração vem do espaço entre as batidas.</p>
      <ol className="tap-notes" aria-label="Notas">
        {midis.slice(Math.max(0, taps.length - 3), taps.length + 9).map((_, i) => {
          const n = Math.max(0, taps.length - 3) + i
          return <li key={n} className={n < taps.length ? 'done' : n === taps.length ? 'now' : ''}>{name(n)}</li>
        })}
      </ol>
      <button className="pad" onPointerDown={tap} disabled={done}><span>{done ? 'Pronto' : taps.length ? 'Bata' : 'Comece aqui'}</span><small>{taps.length} de {midis.length}</small></button>
      <div className="actions">
        <button className="primary" disabled={!done} onClick={() => {
          const { notes, bpm } = fromTaps(midis, taps)
          deliver(notes, bpm)
        }}>Usar este ritmo</button>
        <button className="quiet" disabled={!taps.length} onClick={() => setTaps([])}>Bater de novo</button>
        <button className="quiet" onClick={() => deliver(evenNotes(midis), 90)}>Deixar tudo igual e ajustar depois</button>
      </div>
    </section>
  )
}
