import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { artOf } from '../library/artwork.ts'
import type { Item } from '../library/items.ts'
import { Icon } from './Icon.tsx'
import { SongCover } from './SongCover.tsx'

/** Caixa de discos: folheia arrastando, com a roda ou com as setas. A cor da sala é a da capa da frente. */
export function Crate({ items, first, onOpen, children }: { items: Item[]; first: number; onOpen: (i: Item, from: Element) => void; children: (i: Item) => ReactNode }) {
  const row = useRef<HTMLUListElement>(null)
  const placed = useRef(false)
  const [at, setAt] = useState(first)
  const step = () => {
    const [a, b] = row.current!.children as unknown as [HTMLElement, HTMLElement]
    return b ? b.offsetLeft - a.offsetLeft : 1
  }
  const show = (i: number, behavior: ScrollBehavior = 'smooth') => row.current!.scrollTo({ left: Math.max(0, Math.min(items.length - 1, i)) * step(), behavior })
  // A primeira posição é escolhida antes de pintar; depois disso, quem manda é a pessoa.
  useLayoutEffect(() => {
    if (placed.current || items.length < 2) return
    placed.current = true
    show(first, 'instant')
  })
  // Girar o celular ou mudar a janela muda o tamanho das capas: a da frente continua a mesma.
  const front = useRef(first)
  front.current = at
  useEffect(() => {
    let gap = step()
    const size = new ResizeObserver(() => {
      if (!row.current?.clientWidth || step() === gap) return
      gap = step()
      show(front.current, 'instant')
    })
    size.observe(row.current!)
    const disc = row.current!.firstElementChild
    if (disc) size.observe(disc)
    return () => size.disconnect()
  }, [items.length > 1])
  useEffect(() => {
    const el = row.current!
    let frame = 0
    const look = () => { frame ||= requestAnimationFrame(() => { frame = 0; if (el.offsetParent) setAt(Math.max(0, Math.min(items.length - 1, Math.round(el.scrollLeft / step())))) }) }
    el.addEventListener('scroll', look, { passive: true })
    return () => { el.removeEventListener('scroll', look); cancelAnimationFrame(frame) }
  }, [items])
  const now = items[Math.min(at, items.length - 1)]
  if (!now) return null
  return (
    <section className="crate bleed" aria-label="Escolhidas para hoje" style={{ '--ground': artOf(now.cover()).ground } as React.CSSProperties}>
      <ul
        ref={row} className="crate-row" onKeyDown={(e) => {
          const way = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
          if (!way) return
          e.preventDefault()
          show(at + way)
          ;(row.current!.children[Math.max(0, Math.min(items.length - 1, at + way))]?.firstElementChild as HTMLElement | undefined)?.focus({ preventScroll: true })
        }}
      >
        {items.map((i, n) => (
          <li key={i.id} data-now={i === now || undefined}>
            <button tabIndex={i === now ? 0 : -1} aria-label={i === now ? `Abrir ${i.title}` : `Mostrar ${i.title}`} onClick={(e) => (i === now ? onOpen(i, e.currentTarget) : show(n))}>
              <SongCover song={i.cover()} size="big" />
            </button>
          </li>
        ))}
      </ul>
      <button className="crate-move back" aria-label="Disco anterior" disabled={at === 0} onClick={() => show(at - 1)}><Icon name="next" /></button>
      <button className="crate-move" aria-label="Próximo disco" disabled={at === items.length - 1} onClick={() => show(at + 1)}><Icon name="next" /></button>
      <div className="crate-now">{children(now)}</div>
    </section>
  )
}
