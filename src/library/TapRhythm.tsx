import { useEffect, useRef, useState } from 'react'
import { evenNotes, fromTaps, guessRhythm } from '../import/rhythm.ts'
import type { Pasted } from '../import/text.ts'
import { noteName } from '../music/notes.ts'
import type { SongNote } from '../music/song.ts'
import { Icon } from '../components/Icon.tsx'
import { itemsOf, type Item } from './draft.ts'

interface Props {
  pasted: Pasted
  onDone: (items: Item[], bpm: number) => void
  /** Abre o instrumento tocando já, com um ritmo suposto. */
  onWatch: (items: Item[], bpm: number) => void
}

/** Andamento do ritmo provisório: confortável para cantar e para acompanhar com os olhos. */
const GUESSED = 96

/** Texto não traz ritmo: a pessoa canta por dentro e bate uma vez por nota. */
export function TapRhythm({ pasted: { midis, tabs, gaps }, onDone, onWatch }: Props) {
  const [taps, setTaps] = useState<number[]>([])
  const finish = useRef(onDone)
  finish.current = onDone
  const name = (i: number) => tabs?.[i]?.replace('-', '−') ?? noteName(midis[i]!).name
  const written = (notes: SongNote[]) => itemsOf(notes.map((n, i) => ({ ...n, ...(tabs?.[i] ? { tab: tabs[i] } : {}) })))
  const deliver = (notes: SongNote[], bpm: number) => finish.current(written(notes), bpm)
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
      <section className="card tint">
        <p>Já dá para ver o instrumento tocando. As notas estão certas; o ritmo é provisório, porque o texto não diz a duração de cada uma.</p>
        <button className="primary" onClick={() => onWatch(written(guessRhythm(midis, gaps)), GUESSED)}><Icon name="eye" />Ver tocando agora</button>
      </section>
      <h2>Quer o ritmo certo?</h2>
      <p>Cante a música por dentro e bata uma vez para cada nota. A duração vem do espaço entre as batidas.</p>
      <ol className="tap-notes" aria-label="Notas">
        {midis.slice(Math.max(0, taps.length - 3), taps.length + 9).map((_, i) => {
          const n = Math.max(0, taps.length - 3) + i
          return <li key={n} className={n < taps.length ? 'done' : n === taps.length ? 'now' : ''}>{name(n)}</li>
        })}
      </ol>
      <button className="pad" onPointerDown={tap} disabled={done}><span>{done ? 'Pronto' : taps.length ? 'Bata' : 'Comece aqui'}</span><small>{taps.length} de {midis.length}</small></button>
      <div className="actions">
        <button className={done ? 'primary' : 'quiet'} disabled={!done} onClick={() => {
          const { notes, bpm } = fromTaps(midis, taps)
          deliver(notes, bpm)
        }}>Usar este ritmo</button>
        <button className="quiet" disabled={!taps.length} onClick={() => setTaps([])}>Bater de novo</button>
        <button className="quiet" onClick={() => deliver(evenNotes(midis), 90)}>Deixar tudo igual e ajustar depois</button>
      </div>
    </section>
  )
}
