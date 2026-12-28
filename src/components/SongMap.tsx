import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { barsName } from '../coach/bars.ts'
import type { Arrangement } from '../music/arrange.ts'
import { usePlaying } from '../playing.ts'
import './song-map.css'

type Part = [number, number]

interface Props {
  /** Notas já na altura do instrumento. */
  song: Pick<Arrangement, 'notes' | 'beatsPerBar'>
  /** Precisão de cada compasso mostrado, de 0 a 100. null é compasso ainda sem nota. */
  marks: (number | null)[]
  /** Número do primeiro compasso mostrado, menos um: o resultado de um trecho não começa no 1. */
  from?: number
  /** O trecho mais difícil, contado do primeiro compasso mostrado. */
  hard?: Part | null
}

interface PickerProps extends Props {
  id: string
  value: Part | null
  onChange: (part: Part | null) => void
}

/** Largura mínima de um compasso: o dedo precisa acertar nele. */
const NARROW = 40
const LANES = 9

interface Slice { left: number; width: number; lane: number }

/** A melodia cortada em compassos. Nota que atravessa a barra continua no compasso seguinte. */
function slicesOf({ notes, beatsPerBar }: Props['song'], count: number): Slice[][] {
  const midis = notes.map((n) => n.midi)
  const [low, high] = [Math.min(...midis), Math.max(...midis)]
  const bars: Slice[][] = Array.from({ length: count }, () => [])
  for (const n of notes) {
    const end = n.start + n.beats
    for (let bar = Math.floor(n.start / beatsPerBar + 0.01); bar * beatsPerBar < end - 0.01; bar++) {
      const zero = bar * beatsPerBar
      const start = Math.max(zero, n.start)
      bars[bar]?.push({
        left: (start - zero) / beatsPerBar, width: (Math.min(end, zero + beatsPerBar) - start) / beatsPerBar,
        lane: high === low ? 0.5 : (n.midi - low) / (high - low),
      })
    }
  }
  return bars
}

function Notes({ of }: { of: Slice[] }) {
  return <span className="map-notes">{of.map((n, i) => <i key={i} style={{ left: `${n.left * 100}%`, width: `${n.width * 100}%`, '--lane': Math.round(n.lane * (LANES - 1)) } as React.CSSProperties} />)}</span>
}

/** Quantos compassos cabem em uma linha. Quando não cabem todos, quebra de quatro em quatro, como em partitura. */
function useColumns(count: number) {
  const box = useRef<HTMLDivElement>(null)
  const [columns, setColumns] = useState(8)
  useEffect(() => {
    const size = new ResizeObserver(([entry]) => {
      const room = Math.max(4, Math.floor(entry!.contentRect.width / NARROW))
      setColumns(count <= room ? count : Math.floor(room / 4) * 4)
    })
    size.observe(box.current!)
    return () => size.disconnect()
  }, [count])
  return { box, columns }
}

/** Um compasso é um copo: enche até a nota da pessoa, na mesma escala dos anéis. */
function Bar({ notes, mark, number, hard }: { notes: Slice[]; mark: number | null; number?: number; hard: boolean }) {
  return (
    <>
      {hard ? <span className="map-hard" aria-hidden="true">Mais difícil</span> : number !== undefined && <span className="map-number" aria-hidden="true">{number}</span>}
      <span className={`map-cup ${mark === null ? 'unknown' : ''}`} style={{ '--mark': `${mark ?? 0}%` } as React.CSSProperties} aria-hidden="true">
        <Notes of={notes} />
      </span>
    </>
  )
}

const say = (bar: number, mark: number | null) => `Compasso ${bar + 1}, ${mark === null ? 'ainda sem nota' : `precisão ${mark}`}`
/** A etiqueta do trecho difícil é mais larga que um compasso: o número do vizinho sairia por baixo dela. */
const numbered = (i: number, bar: number, columns: number, hard?: Part | null) => (i === 0 || i % columns === 0 || bar % 4 === 0) && !(hard && i > hard[0] && i < hard[1] && i % columns !== 0)

/** O mapa do resultado: só para olhar. */
export function SongMap({ song, marks, from = 0, hard }: Props) {
  const { box, columns } = useColumns(marks.length)
  const bars = useMemo(() => slicesOf(song, marks.length), [song, marks.length])
  return (
    <div className="song-map still" ref={box} role="img" style={{ '--columns': columns } as React.CSSProperties}
      aria-label={`Precisão por compasso. ${marks.map((m, i) => (m === null ? '' : `${from + i + 1}: ${m}`)).filter(Boolean).join(', ')}.`}>
      {marks.map((mark, i) => (
        <span key={i} className={`map-bar ${hard && i >= hard[0] && i < hard[1] ? 'worst' : ''}`}>
          <Bar notes={bars[i]!} mark={mark} number={numbered(i, from + i, columns, hard) ? from + i + 1 : undefined} hard={hard?.[0] === i} />
        </span>
      ))}
    </div>
  )
}

/** A melodia inteira, compasso por compasso. Tocar escolhe um; arrastar escolhe vários. */
export function SongMapPicker({ id, song, marks, hard, value, onChange }: PickerProps) {
  const { box, columns } = useColumns(marks.length)
  const bars = useMemo(() => slicesOf(song, marks.length), [song, marks.length])
  const base = useId()
  const [cursor, setCursor] = useState(0)
  /** De onde a seleção cresce, no teclado e com Shift. */
  const anchor = useRef(0)
  const drag = useRef<{ from: number; before: Part | null; moved: boolean; mouse: boolean } | null>(null)
  const span = (a: number, b: number): Part => [Math.min(a, b), Math.max(a, b) + 1]
  const barAt = (e: React.PointerEvent) => {
    const bar = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-bar]')
    return bar && box.current?.contains(bar) ? Number(bar.dataset.bar) : null
  }
  /** Tocar de novo no compasso já escolhido volta para a música inteira. */
  const pick = (bar: number) => onChange(value?.[0] === bar && value[1] === bar + 1 ? null : [bar, bar + 1])

  const down = (e: React.PointerEvent) => {
    const bar = barAt(e)
    if (bar === null || e.button !== 0) return
    setCursor(bar)
    if (e.shiftKey && value) return onChange(span(anchor.current, bar))
    anchor.current = bar
    drag.current = { from: bar, before: value, moved: false, mouse: e.pointerType === 'mouse' }
    // Sem isto, soltar o dedo fora do mapa deixaria o gesto preso no meio.
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const move = (e: React.PointerEvent) => {
    const d = drag.current
    const bar = d && barAt(e)
    if (!d || bar === null || (bar === d.from && !d.moved)) return
    d.moved = true
    setCursor(bar!)
    onChange(span(d.from, bar!))
  }
  const up = () => {
    const d = drag.current
    drag.current = null
    if (d && !d.moved) pick(d.from)
  }
  // O dedo desceu para rolar a página: a escolha de antes volta.
  const cancel = () => {
    const d = drag.current
    drag.current = null
    if (d?.moved) onChange(d.before)
  }
  const key = (e: React.KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: columns, ArrowUp: -columns, Home: -marks.length, End: marks.length }[e.key]
    if (step !== undefined) {
      const to = Math.max(0, Math.min(marks.length - 1, cursor + step))
      setCursor(to)
      if (e.shiftKey) onChange(span(anchor.current, to))
      else anchor.current = to
    } else if (e.key === 'Enter' || e.key === ' ') pick(cursor)
    else if (e.key === 'Escape' && value) onChange(null)
    else return
    e.preventDefault()
  }

  const live = usePlaying(id)
  useEffect(() => {
    if (!live) return
    let frame = 0
    let last: HTMLElement | undefined
    const tick = () => {
      const at = live.at() / song.beatsPerBar
      const bar = box.current?.children[Math.floor(at)] as HTMLElement | undefined
      if (bar !== last) last?.classList.remove('sounding')
      bar?.classList.add('sounding')
      bar?.style.setProperty('--now', (at % 1).toFixed(3))
      last = bar
      frame = requestAnimationFrame(tick)
    }
    tick()
    return () => {
      cancelAnimationFrame(frame)
      last?.classList.remove('sounding')
    }
  }, [live, song.beatsPerBar, box])

  return (
    <div className={`song-map ${value ? 'chosen' : ''}`} ref={box} role="listbox" aria-multiselectable="true" tabIndex={0} aria-label="Compassos da música"
      aria-activedescendant={`${base}${cursor}`} style={{ '--columns': columns } as React.CSSProperties}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel} onKeyDown={key}>
      {marks.map((mark, i) => {
        const on = !!value && i >= value[0] && i < value[1]
        return (
          <span key={i} id={`${base}${i}`} data-bar={i} role="option" aria-selected={on} aria-label={say(i, mark)}
            className={`map-bar ${on ? 'on' : ''} ${on && i === value[0] ? 'first' : ''} ${on && i === value[1] - 1 ? 'last' : ''} ${hard && i >= hard[0] && i < hard[1] ? 'worst' : ''} ${i === cursor ? 'cursor' : ''}`}>
            <Bar notes={bars[i]!} mark={mark} number={numbered(i, i, columns, value ? null : hard) ? i + 1 : undefined} hard={!value && hard?.[0] === i} />
            {mark !== null && <span className="map-score" aria-hidden="true">{mark}</span>}
          </span>
        )
      })}
      <span className="unseen" role="presentation">{value ? barsName(value) : ''}</span>
    </div>
  )
}
