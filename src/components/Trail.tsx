import { isBaroque, nameIn } from '../content/barroca.ts'
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { LessonState } from '../coach/progress.ts'
import type { Lesson } from '../content/lessons.ts'
import { songById } from '../content/songs.ts'
import type { Instrument } from '../music/instrument.ts'
import { Icon } from './Icon.tsx'
import { NoteSeal } from './NoteSeal.tsx'
import { Prop } from './Prop.tsx'
import { SongCover } from './SongCover.tsx'

const STATE: Record<LessonState, string> = { open: 'Próxima', ahead: 'Mais à frente', done: 'Feita', mastered: 'Dominada' }
const KIND: Record<Lesson['exercise']['kind'], string> = {
  drill: 'Técnica', song: 'Música', tap: 'Ritmo', jam: 'Tocar livre', read: 'Leitura', breath: 'Respiração',
}

interface Props {
  lessons: Lesson[]
  inst: Instrument
  /** Número da primeira lição deste nível na trilha inteira. */
  first: number
  states: Map<string, LessonState>
  onEnter: (l: Lesson) => void
}

/** O caminho do nível: uma linha que vai e volta pela página, com uma parada por lição. */
export function Trail({ lessons, inst, first, states, onEnter }: Props) {
  const box = useRef<HTMLOListElement>(null)
  const [width, setWidth] = useState(0)
  useLayoutEffect(() => {
    const el = box.current!
    const look = () => setWidth(Math.round(el.clientWidth))
    look()
    const size = new ResizeObserver(look)
    size.observe(el)
    return () => size.disconnect()
  }, [])

  const narrow = width < 620
  const columns = Math.max(1, Math.min(lessons.length, narrow ? 3 : Math.floor(width / 178)))
  const [cell, row, top] = [width / columns, narrow ? 156 : 178, 46]
  const spots = useMemo(() => lessons.map((_, i) => {
    const line = Math.floor(i / columns)
    const k = i % columns
    return { x: ((line % 2 ? columns - 1 - k : k) + 0.5) * cell, y: top + line * row }
  }), [lessons, columns, cell, row, top])

  const path = useMemo(() => {
    const way = (points: typeof spots) => points.map(({ x, y }, i) => {
      const last = points[i - 1]
      if (!last) return `M${x} ${y}`
      if (last.y === y) return `L${x} ${y}`
      // A curva sai pela borda e volta na linha de baixo.
      const out = (x > width / 2 ? 1 : -1) * Math.min(cell * 0.62, row * 0.6)
      return `C${last.x + out} ${last.y} ${x + out} ${y} ${x} ${y}`
    }).join('')
    const walked = lessons.findLastIndex((l) => ['done', 'mastered', 'open'].includes(states.get(l.id)!))
    return { all: way(spots), done: walked > 0 ? way(spots.slice(0, walked + 1)) : '' }
  }, [spots, lessons, states, width, cell, row])

  return (
    <ol className="trail" ref={box} style={{ height: Math.ceil(lessons.length / columns) * row + 4 }}>
      {width > 0 && (
        <svg className="trail-line" width={width} height="100%" aria-hidden="true">
          <path d={path.all} />
          {path.done && <path className="walked" d={path.done} pathLength="1" />}
        </svg>
      )}
      {width > 0 && lessons.map((l, i) => {
        const state = states.get(l.id)!
        const name = KIND[l.exercise.kind]
        const finished = state === 'done' || state === 'mastered'
        return (
          <li key={l.id} style={{ width: cell, translate: `${spots[i]!.x - cell / 2}px ${spots[i]!.y - top}px` }}>
            <button className={`stop ${state}`} onClick={() => onEnter(l)}>
              <span className="stop-mark" aria-hidden="true">
                {l.exercise.kind === 'song' ? <SongCover song={songById(l.exercise.song)} />
                  : l.exercise.kind === 'drill' ? <NoteSeal drill={l.exercise.drill} inst={inst} /> : <Prop of={l.exercise.kind} size="mini" />}
                {finished && <i className="stop-badge ok"><Icon name="check" /></i>}
              </span>
              <strong>{l.title}</strong>
              <small>{first + i}. {state === 'open' ? 'Comece aqui' : name}</small>
              <span className="unseen">. {nameIn(l.goal, isBaroque(inst))}. {STATE[state]}</span>
            </button>
          </li>
        )
      })}
    </ol>
  )
}
