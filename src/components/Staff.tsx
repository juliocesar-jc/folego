import { useEffect, useMemo, useRef, useState } from 'react'
import { toAbc } from '../music/abc.ts'
import type { Arrangement } from '../music/arrange.ts'
import type { InstrumentId } from '../music/instrument.ts'
import type { Song } from '../music/song.ts'

interface Props {
  song: Song
  arrangement: Arrangement
  inst: InstrumentId
  open: boolean
  onToggle: (open: boolean) => void
}

/** Partitura opcional. O desenhista de notas só é baixado quando alguém abre. */
export function Staff({ song, arrangement, inst, open, onToggle }: Props) {
  const paper = useRef<HTMLDivElement>(null)
  const [failed, setFailed] = useState(false)
  const abc = useMemo(() => (open ? toAbc(song, arrangement, inst) : null), [open, song, arrangement, inst])
  useEffect(() => {
    if (!abc) return
    let live = true
    setFailed(false)
    import('abcjs').then(({ default: abcjs }) => {
      if (live && paper.current) abcjs.renderAbc(paper.current, abc, { responsive: 'resize', staffwidth: 720, paddingtop: 0, paddingbottom: 0, paddingleft: 0, paddingright: 0 })
    }).catch(() => live && setFailed(true))
    return () => {
      live = false
    }
  }, [abc])
  return (
    <section className="card">
      <h2>Partitura</h2>
      <label className="keep"><input type="checkbox" checked={open} onChange={(e) => onToggle(e.target.checked)} /><span>Mostrar a partitura desta e das outras músicas</span></label>
      {open && !abc && <p>O ritmo desta música não cabe em uma partitura simples. Use a tablatura.</p>}
      {failed && <p role="alert">Não consegui carregar o desenho da partitura. Verifique a internet e abra de novo.</p>}
      {abc && <div ref={paper} className="staff" role="img" aria-label={`Partitura de ${song.title}`} />}
      {abc && inst === 'flauta' && <p className="hint">A flauta soprano soa uma oitava acima do que está escrito.</p>}
    </section>
  )
}
