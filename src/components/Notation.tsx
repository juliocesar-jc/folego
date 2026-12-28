import { useEffect, useRef, useState } from 'react'
import './notation.css'

interface Props {
  abc: string
  /** Frase para quem não vê a pauta. */
  label: string
  /** Índice da nota que soa agora. */
  at?: number | null
  /** Largura do desenho em unidades da pauta: menor deixa as notas maiores. */
  width?: number
}

/** Pauta riscada direto na parede, como giz. O desenhista de notas só é baixado quando uma lição precisa. */
export function Notation({ abc, label, at = null, width = 330 }: Props) {
  const paper = useRef<HTMLDivElement>(null)
  const [state, setState] = useState<'busy' | 'ready' | 'failed'>('busy')
  useEffect(() => {
    let live = true
    import('abcjs').then(({ default: abcjs }) => {
      if (!live || !paper.current) return
      abcjs.renderAbc(paper.current, abc, {
        responsive: 'resize', staffwidth: width, add_classes: true, foregroundColor: 'currentColor',
        paddingtop: 4, paddingbottom: 6, paddingleft: 2, paddingright: 2,
      })
      setState('ready')
    }).catch(() => live && setState('failed'))
    return () => { live = false }
  }, [abc, width])
  useEffect(() => {
    paper.current?.querySelectorAll('.abcjs-note').forEach((n, i) => n.classList.toggle('now', i === at))
  }, [at, state, abc])
  return (
    <div className="notation" data-state={state}>
      <div ref={paper} role="img" aria-label={label} />
      {state === 'failed' && <p role="alert">Não consegui carregar a pauta. Verifique a internet e abra de novo.</p>}
    </div>
  )
}
