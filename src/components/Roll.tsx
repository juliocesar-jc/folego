import { useEffect, useRef, useState, type ReactNode } from 'react'

const ROW = 72
const EXTRA = 8

/** Lista comprida: só as linhas perto da janela existem na página, e a rolagem continua a normal. */
export function Roll<T extends { id: string }>({ items, children, label }: { items: T[]; children: (item: T) => ReactNode; label: string }) {
  const box = useRef<HTMLUListElement>(null)
  const [view, setView] = useState({ from: 0, to: 20, columns: 1 })
  useEffect(() => {
    let frame = 0
    const look = () => {
      frame = 0
      const el = box.current
      if (!el) return
      const { top, width } = el.getBoundingClientRect()
      const columns = Math.max(1, Math.floor((width + 32) / 420))
      const from = Math.max(0, Math.floor(-top / ROW) - EXTRA) * columns
      const to = (Math.ceil((innerHeight - top) / ROW) + EXTRA) * columns
      setView((v) => (v.from === from && v.to === to && v.columns === columns ? v : { from, to, columns }))
    }
    const later = () => { frame ||= requestAnimationFrame(look) }
    look()
    addEventListener('scroll', later, { passive: true })
    const size = new ResizeObserver(later)
    size.observe(box.current!)
    return () => {
      removeEventListener('scroll', later)
      size.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [])
  const { from, to, columns } = view
  const width = `calc((100% - ${(columns - 1) * 2}rem) / ${columns})`
  return (
    <ul ref={box} className="roll" aria-label={label} style={{ height: Math.ceil(items.length / columns) * ROW }}>
      {items.slice(from, to).map((item, k) => {
        const i = from + k
        const column = i % columns
        return (
          <li key={item.id} aria-setsize={items.length} aria-posinset={i + 1} style={{ width, translate: `calc(${column} * (100% + 2rem)) ${Math.floor(i / columns) * ROW}px` }}>
            {children(item)}
          </li>
        )
      })}
    </ul>
  )
}
