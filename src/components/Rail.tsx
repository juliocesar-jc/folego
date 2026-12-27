import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Icon } from './Icon.tsx'

/** Prateleira que corre de lado. No computador ganha botões, porque lá ninguém arrasta. */
export function Rail({ children, label, wide = false }: { children: ReactNode; label: string; wide?: boolean }) {
  const list = useRef<HTMLUListElement>(null)
  const [ends, setEnds] = useState({ start: true, end: false })
  useEffect(() => {
    const el = list.current!
    const look = () => {
      const start = el.scrollLeft < 8
      const end = el.scrollLeft + el.clientWidth > el.scrollWidth - 8
      setEnds((o) => (o.start === start && o.end === end ? o : { start, end }))
    }
    el.addEventListener('scroll', look, { passive: true })
    // Já avisa uma vez ao começar, depois do layout: medir antes obrigaria o navegador a calcular a página duas vezes.
    const size = new ResizeObserver(look)
    size.observe(el)
    return () => {
      el.removeEventListener('scroll', look)
      size.disconnect()
    }
  }, [])
  const move = (way: 1 | -1) => list.current?.scrollBy({ left: way * list.current.clientWidth * 0.86, behavior: 'smooth' })
  return (
    <div className="rail">
      <ul ref={list} className={`shelf ${wide ? 'wide' : ''}`} aria-label={label}>{children}</ul>
      <button className="rail-move back" aria-label={`Voltar em ${label}`} hidden={ends.start} onClick={() => move(-1)}><Icon name="next" /></button>
      <button className="rail-move" aria-label={`Avançar em ${label}`} hidden={ends.end} onClick={() => move(1)}><Icon name="next" /></button>
    </div>
  )
}
