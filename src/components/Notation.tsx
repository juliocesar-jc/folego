import { useEffect, useRef, useState } from 'react'
import type { Verdict } from '../practice/rhythm.ts'
import './notation.css'

interface Props {
  abc: string
  /** Frase para quem não vê a pauta. */
  label: string
  /** Índice da nota que soa agora. */
  at?: number | null
  /** Largura do desenho em unidades da pauta: menor deixa as notas maiores. */
  width?: number
  /** Nota por nota, como saiu: as que não saíram certas ganham um anel. */
  marks?: (Verdict | null)[]
}

/** Pauta riscada direto na parede, como giz. O desenhista de notas só é baixado quando uma lição precisa. */
export function Notation({ abc, label, at = null, width = 330, marks }: Props) {
  const paper = useRef<HTMLDivElement>(null)
  const [state, setState] = useState<'busy' | 'ready' | 'failed'>('busy')
  /** Cada desenho novo apaga o anterior, com a nota acesa e os anéis: eles voltam por cima. */
  const [drawn, setDrawn] = useState(0)
  useEffect(() => {
    let live = true
    import('abcjs').then(({ default: abcjs }) => {
      if (!live || !paper.current) return
      abcjs.renderAbc(paper.current, abc, {
        responsive: 'resize', staffwidth: width, add_classes: true, foregroundColor: 'currentColor',
        paddingtop: 4, paddingbottom: 6, paddingleft: 2, paddingright: 2,
      })
      setState('ready')
      setDrawn((n) => n + 1)
    }).catch(() => live && setState('failed'))
    return () => { live = false }
  }, [abc, width])
  useEffect(() => {
    paper.current?.querySelectorAll('.abcjs-note').forEach((n, i) => n.classList.toggle('now', i === at))
  }, [at, drawn])
  useEffect(() => {
    if (!marks || state !== 'ready') return
    const rings = [...paper.current!.querySelectorAll<SVGGElement>('.abcjs-note')].flatMap((note, i) => {
      const mark = marks[i]
      const head = note.querySelector<SVGGraphicsElement>('.abcjs-notehead')
      if (!mark || mark === 'ok' || !head) return []
      const box = head.getBBox()
      const ring = document.createElementNS('http://www.w3.org/2000/svg', 'circle')
      ring.setAttribute('class', `note-ring ${mark}`)
      ring.setAttribute('cx', String(box.x + box.width / 2))
      ring.setAttribute('cy', String(box.y + box.height / 2))
      ring.setAttribute('r', '9')
      note.append(ring)
      return [ring]
    })
    return () => rings.forEach((r) => r.remove())
  }, [marks, state, drawn])
  return (
    <div className="notation" data-state={state}>
      <div ref={paper} role="img" aria-label={label} />
      {state === 'failed' && <p role="alert">Não consegui carregar a pauta. Verifique a internet e abra de novo.</p>}
    </div>
  )
}
